import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { HB_STOP, smoothstep } from "../../shared/journey";
import { residueName, type HbModel, type P3 } from "../../shared/haemoglobin";
import { cssColor, glowTexture } from "./colors";
import { merged, paint, tube } from "./beadGeometry";
import { flight, useJourney } from "./store";
import { Level } from "./Level";

// Stop 7, haemoglobin (sizes in nanometres), from the atoms of PDB 2HBS. First one molecule: its four chains as smooth
// ribbons (alpha and beta in two quiet colours) and its four haem groups glowing red. Then the second molecule comes
// in and the view moves close, until Val 6 of chain H and Phe 85 and Leu 88 of chain B fill the middle of the view,
// drawn brightly, while the rest of both molecules fades back (and anything between them and the student is cut away).
const v = (p: P3) => new THREE.Vector3(p[0], p[1], p[2]);
const SLIDE_NM = 9;
const VIEW_H = 2 * 10 * Math.tan((25 * Math.PI) / 180); // view height at the stop's centre (camera 10 away, fov 50)
const CONTACT_SHARE = 0.42; // the contact fills about this much of the view's height
const FRONT_MAX = 6.5; // nothing comes nearer the camera than this (screen units; the camera is 10 away)
const CUT_NM = 1.3; // close up, everything more than this in front of the contact is cut away

function balls(ps: P3[], r: number, c: THREE.Color, seg = 20) {
  return merged(ps.map((p) => { const g = new THREE.SphereGeometry(r, seg, Math.round(seg * 0.75)); g.translate(p[0], p[1], p[2]); return paint(g, c); }));
}
/** One smooth ball, shared by every haem atom (drawn as instances, so smooth balls stay light on a laptop). */
export const HAEM_BALL = { r: 0.075, seg: 12 };

/** A CA trace eased four times (a quarter each side), so the ribbon bends smoothly instead of at every amino acid. */
export function smooth(trace: P3[]): THREE.Vector3[] {
  let pts = trace.map(v);
  for (let k = 0; k < 4; k++) {
    pts = pts.map((p, i) => (i === 0 || i === pts.length - 1 ? p.clone() : p.clone().multiplyScalar(0.5).addScaledVector(pts[i - 1], 0.25).addScaledVector(pts[i + 1], 0.25)));
  }
  return pts;
}
const mean = (ps: P3[]) => v(ps.reduce((a, b) => [a[0] + b[0] / ps.length, a[1] + b[1] / ps.length, a[2] + b[2] / ps.length], [0, 0, 0] as P3));

export function buildHb(m: HbModel) {
  const alpha = cssColor("hb-alpha"), beta = cssColor("hb-beta");
  const mol = (k: 1 | 2) => merged(m.chains.filter((c) => c.molecule === k).map((c) => tube(smooth(c.trace), 4, 0.17, 8, c.kind === "alpha" ? alpha : beta)));
  const haemOf = (k: 1 | 2) => m.chains.filter((c) => c.molecule === k);
  // Every haem group on its own (so the one beside the contact can fade back on its own).
  const haemGroups = m.chains.filter((c) => c.haem.length && c.haemCentre).map((c) => ({ chain: c.id, molecule: c.molecule, atoms: c.haem, centre: c.haemCentre! }));
  // Turn the pair so the line between the two molecules runs across the view and the contact faces the student.
  const c1 = v(m.centres[0]), c2 = v(m.centres[1]), cp = v(m.contactPoint);
  const u = c2.clone().sub(c1).normalize();
  const w = cp.clone().sub(c1); w.addScaledVector(u, -w.dot(u)).normalize();
  const y = new THREE.Vector3().crossVectors(w, u);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(u, y, w)).invert();
  const turned = (p: THREE.Vector3) => p.clone().applyQuaternion(q);
  const cpT = turned(cp);
  // How far each molecule reaches toward the student, in front of the contact (turned frame, nanometres).
  const reach = (k: 1 | 2) => Math.max(...m.chains.filter((c) => c.molecule === k).flatMap((c) => c.trace.map((p) => turned(v(p)).z - cpT.z)));
  // The contact atoms, and their size across the view (turned frame).
  const valAtoms = m.changed.side, pocketAtoms = m.partners.flatMap((p) => p.side);
  const all = [...valAtoms, ...pocketAtoms].map((p) => turned(v(p)));
  const span = Math.max(Math.max(...all.map((p) => p.x)) - Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.y)) - Math.min(...all.map((p) => p.y)));
  // One label each side: Val 6 on the right, Phe 85 and Leu 88 on the left. Each line ends on an atom of its own
  // residues that is well clear (across the view) of the other residues' atoms, so it never lands on the wrong colour.
  const valRight = true;
  const flat = (atoms: P3[]) => atoms.map((p) => turned(v(p)));
  const valF = flat(valAtoms), pocketF = flat(pocketAtoms);
  const clearOf = (p: THREE.Vector3, others: THREE.Vector3[]) => Math.min(...others.map((o) => Math.hypot(p.x - o.x, p.y - o.y)));
  const pick = (atoms: P3[], mine: THREE.Vector3[], others: THREE.Vector3[], dir: 1 | -1) => {
    let best = 0, score = -Infinity;
    mine.forEach((p, i) => { const s = clearOf(p, others) + 0.35 * dir * p.x + (p.z - cpT.z) * 0.15; if (s > score) { score = s; best = i; } });
    return atoms[best];
  };
  const valAnchor = pick(valAtoms, valF, pocketF, 1), pocketAnchor = pick(pocketAtoms, pocketF, valF, -1);
  // Close up, the haem group nearest the contact fades back (and any group in front of the cut is hidden).
  const nearContact = haemGroups.reduce((b, h, i) => (v(h.centre).distanceTo(cp) < v(haemGroups[b].centre).distanceTo(cp) ? i : b), 0);
  // The first label touches a haem group of molecule 1 that is least hidden by the chains in front of it: its line ends
  // on that group's middle atom (the iron), and that group is drawn on top while the label shows.
  const chainsF = m.chains.filter((c) => c.molecule === 1).flatMap((c) => c.trace.map((p) => turned(v(p))));
  const hidden = (h: (typeof haemGroups)[number]) => { const c = turned(v(h.centre)); return chainsF.filter((p) => p.z > c.z + 0.2 && Math.hypot(p.x - c.x, p.y - c.y) < 0.45).length; };
  const labelled = haemGroups.map((h, i) => ({ h, i })).filter((x) => x.h.molecule === 1).sort((a, b) => hidden(a.h) - hidden(b.h))[0] ?? null;
  const iron = labelled ? labelled.h.atoms.reduce((b, p) => (v(p).distanceTo(v(labelled.h.centre)) < v(b).distanceTo(v(labelled.h.centre)) ? p : b), labelled.h.atoms[0]) : null;
  return {
    mol1: mol(1), mol2: mol(2), haemGroups, nearContact, labelled: labelled?.i ?? -1, nearHaem: iron,
    hiddenness: haemGroups.map(hidden),
    val: balls(valAtoms, 0.15, cssColor("marker")), partners: balls(pocketAtoms, 0.15, cssColor("hb-partner")),
    q, u, w, cp, c1T: turned(c1), cpT, reach1: reach(1), reach2: reach(2), span,
    valRight, valAnchor, pocketAnchor,
    anchorClear: { val: clearOf(turned(v(valAnchor)), pocketF), pocket: clearOf(turned(v(pocketAnchor)), valF) },
  };
}
export type HbBuilt = ReturnType<typeof buildHb>;

/**
 * Where the view is at step s (0 one molecule, 1 close on the contact): its centre, scale (screen units per nanometre),
 * how far in front of the contact things are cut away, and how near the camera the nearest part comes.
 */
export function hbPose(b: HbBuilt, s: number, rest: number) {
  const centre = b.c1T.clone().lerp(b.cpT, smoothstep(0, 0.6, s));
  const cut = THREE.MathUtils.lerp(20, CUT_NM, smoothstep(0, 0.55, s));
  const target = (CONTACT_SHARE * VIEW_H) / Math.max(0.3, b.span);
  let scale = rest + (target - rest) * smoothstep(0.25, 1, s);
  // Never let anything come nearer than FRONT_MAX: the nearest part is the cut, or the molecules' own front.
  const front = Math.min(cut, Math.max(b.reach1, b.reach2)) + (b.cpT.z - centre.z);
  if (front > 0) scale = Math.min(scale, FRONT_MAX / front);
  return { centre, scale, cut, nearest: front * scale };
}

export function HaemoglobinLevel({ model }: { model: HbModel }) {
  const viewport = useThree((s) => s.viewport);
  const gl = useThree((s) => s.gl);
  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  const b = useMemo(() => buildHb(model), [model]);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6), []);
  const mats = useMemo(() => {
    const chain = () => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, clippingPlanes: [plane], side: THREE.DoubleSide }); m.userData.base = 1; return m; };
    const haem = () => new THREE.MeshStandardMaterial({ color: cssColor("haem"), emissive: cssColor("haem"), emissiveIntensity: 0.6, roughness: 0.35, clippingPlanes: [plane] });
    const glow = () => {
      const m = new THREE.SpriteMaterial({ map: glowTexture(), color: cssColor("haem-glow"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
      m.userData.base = 0.85; m.userData.keepDepth = true;
      return m;
    };
    const mark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: cssColor("marker"), emissiveIntensity: 0.45 });
    const partner = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, emissive: cssColor("hb-partner"), emissiveIntensity: 0.25 });
    return { one: chain(), two: chain(), haems: b.haemGroups.map(haem), glows: b.haemGroups.map(glow), mark, partner };
  }, [plane, b]);
  const ball = useMemo(() => new THREE.SphereGeometry(HAEM_BALL.r, HAEM_BALL.seg, Math.round(HAEM_BALL.seg * 0.75)), []);
  const haemRefs = useRef<(THREE.InstancedMesh | null)[]>([]);
  useEffect(() => {
    const mtx = new THREE.Matrix4();
    b.haemGroups.forEach((h, i) => {
      const im = haemRefs.current[i];
      if (!im) return;
      h.atoms.forEach((p, k) => { mtx.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(k, mtx); });
      im.instanceMatrix.needsUpdate = true;
    });
  }, [b]);
  const rest = Math.min((viewport.width * 0.42) / 6.5, (viewport.height * 0.62) / 6.5);

  const frame = useRef<THREE.Group>(null!);
  const second = useRef<THREE.Group>(null!);
  const cutAt = useRef<THREE.Object3D>(null!);
  const since = useRef(0);
  const stop = useJourney((s) => s.hud.stop);
  const labels = useJourney((s) => s.hbPhase);
  const setLabels = useJourney((s) => s.setHbPhase);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    const calm = useJourney.getState().calm;
    const here = Math.abs(flight.p - HB_STOP) < 0.02;
    since.current = here ? since.current + Math.min(dt, 0.1) : 0;
    // Before arriving: one molecule. At the stop: after a moment the second comes in and the view moves close.
    const s = flight.p < HB_STOP - 0.02 ? 0 : flight.p > HB_STOP + 0.02 ? 1 : calm ? (since.current > 1.2 ? 1 : 0) : smoothstep(1.2, 6, since.current);
    const shown = calm ? s : smoothstep(0, 0.25, s);
    mats.mark.userData.base = shown;
    // The rest of both molecules fades back as the view closes in on the contact; the haem groups fade back too
    // (the one beside the contact most of all), so Val 6 and Phe 85 and Leu 88 are the only bright things.
    const f = smoothstep(0.45, 0.95, s);
    const back = 1 - 0.72 * f;
    mats.one.userData.base = back; mats.two.userData.base = shown * back;
    const onTop = labels === 1;
    b.haemGroups.forEach((h, i) => {
      const own = h.molecule === 2 ? shown : 1;
      const near = i === b.nearContact;
      mats.haems[i].userData.base = own * (1 - (near ? 0.93 : 0.8) * f);
      mats.glows[i].userData.base = own * 0.85 * (1 - (near ? 1 : 0.75) * f);
      const top = onTop && i === b.labelled;
      if (mats.haems[i].depthTest === top) { mats.haems[i].depthTest = !top; mats.haems[i].needsUpdate = true; }
    });
    second.current.visible = shown > 0.01;
    second.current.position.copy(b.u).multiplyScalar(SLIDE_NM * (1 - smoothstep(0, 0.45, s)));
    const pose = hbPose(b, s, rest);
    const zoom = pose.scale / rest;
    frame.current.scale.setScalar(zoom);
    frame.current.position.copy(pose.centre).multiplyScalar(-zoom);
    // Cut away whatever lies more than pose.cut in front of the contact (world z, facing the camera).
    cutAt.current.position.copy(b.cp).addScaledVector(b.w, pose.cut);
    cutAt.current.getWorldPosition(tmp);
    plane.constant = s < 0.02 ? 1e6 : tmp.z;
    const next = s > 0.97 ? 2 : s < 0.03 ? 1 : 0;
    if (next !== labels) setLabels(next);
  });

  const show = stop === HB_STOP;
  const side = (right: boolean) => (right ? "j-pointer-right" : "j-pointer-left");
  const haemOf = (k: 1 | 2) => b.haemGroups.map((h, i) => (h.molecule !== k ? null : (
    <group key={i}>
      <instancedMesh ref={(el) => { haemRefs.current[i] = el; }} args={[ball, mats.haems[i], h.atoms.length]} renderOrder={i === b.labelled ? 9 : 0} />
      <sprite material={mats.glows[i]} position={h.centre} scale={[1.6, 1.6, 1]} renderOrder={6} />
    </group>
  )));
  return (
    <Level k={HB_STOP} rest={rest} centre={[0, 0, 0]} focus={[0, 0, 0]}>
      <group ref={frame}>
        <group quaternion={b.q}>
          <object3D ref={cutAt} />
          <mesh geometry={b.mol1} material={mats.one} />
          {haemOf(1)}
          <mesh geometry={b.partners} material={mats.partner} renderOrder={8} />
          <group ref={second}>
            <mesh geometry={b.mol2} material={mats.two} />
            {haemOf(2)}
            <mesh geometry={b.val} material={mats.mark} renderOrder={8} />
            {show && labels === 2 ? (
              <Html position={model.changed.side.length ? b.valAnchor : model.changed.ca} className={side(b.valRight)} zIndexRange={[20, 0]}>
                <span className="j-tag-marker" data-testid="label-val6">{residueName(model.changed)}, chain {model.changed.chain} (changed)</span>
              </Html>
            ) : null}
          </group>
          {show && labels === 1 && b.nearHaem ? (
            <Html position={b.nearHaem} className="j-pointer" zIndexRange={[20, 0]}><span data-testid="label-haem">Haem group: holds oxygen</span></Html>
          ) : null}
          {show && labels === 2 ? (
            <Html position={b.pocketAnchor} className={`${side(!b.valRight)} j-pointer-long`} zIndexRange={[20, 0]}>
              <span data-testid="label-partners">{model.partners.map(residueName).join(" and ")}, chain {model.partners[0].chain}</span>
            </Html>
          ) : null}
        </group>
      </group>
    </Level>
  );
}
