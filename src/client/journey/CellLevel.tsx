import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { CELL_STOP, rng, smoothstep } from "../../shared/journey";
import { cssColor } from "./colors";
import { flight, useJourney } from "./store";
import { Level } from "./Level";

// Stop 8, the red blood cell: a MODEL, not measured data. First loose haemoglobin molecules join end to end into a few
// long twisted fibres (each fibre seven double strands of molecules, the double strand as in PDB 2HBS). Then the view
// pulls back: the fibres fill a red blood cell and bend the round, flexible disc into a curved sickle shape, while
// other round cells drift past in their own lanes.
const FIBRES = 3, STRANDS = 7, PER_STRAND = 16, SPACING = 6.4; // nanometres
const CLOSE = 0.085; // screen units per nanometre for the close-up of the fibres
const CELL = 0.55; // screen units per micrometre for the cell
const R_CELL = 3.75; // micrometres (about 7.5 across)
const WRAP = 64; // micrometres: round cells drift this far before coming round again (out of view)

/** Timeline at the stop (seconds since arriving): join, pull back, bend. */
export function cellTimeline(t: number, calm: boolean) {
  if (calm) return { join: t > 0.4 ? 1 : 0, back: t > 3 ? 1 : 0, bend: t > 3 ? 1 : 0 };
  return { join: smoothstep(0.3, 4.2, t), back: smoothstep(4.6, 7.8, t), bend: smoothstep(7.4, 10.8, t) };
}

// Biconcave disc in the x-y plane, thickness along z (micrometres): a smooth model of a resting red blood cell.
// The outline runs along the bottom face, up the rim and back over the top, so every face looks outward.
function discProfile(): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const N = 28;
  const half = (r: number) => { const p = Math.min(1, r / R_CELL); return Math.sqrt(Math.max(0, 1 - p * p)) * (0.25 + 1.9 * p * p - 1.05 * p ** 4); };
  for (let i = 0; i <= N; i++) { const r = (R_CELL * i) / N; pts.push(new THREE.Vector2(Math.max(r, 1e-3), -half(r))); }
  for (let i = N; i >= 0; i--) { const r = (R_CELL * i) / N; pts.push(new THREE.Vector2(Math.max(r, 1e-3), half(r))); }
  return pts;
}
export function discGeometry() {
  const g = new THREE.LatheGeometry(discProfile(), 56);
  g.rotateX(Math.PI / 2); // lathe axis y becomes z: the disc faces the student
  g.computeVertexNormals();
  return g;
}

/** Bend a point of the round cell into the sickle shape (m from 0 round to 1 sickle). Micrometres. */
function sickle(p: THREE.Vector3, m: number, out: THREE.Vector3) {
  let x = p.x * (1 + 0.75 * m), y = p.y * (1 - 0.55 * m);
  const z = p.z * (1 - 0.25 * m);
  const xm = R_CELL * (1 + 0.75 * m);
  y *= 1 - 0.65 * m * Math.min(1, (x / xm) ** 2); // pointed ends
  if (m < 0.01) return out.set(x, y, z);
  const Rb = 5.2 / m;
  const th = x / Rb;
  x = (Rb - y) * Math.sin(th);
  y = Rb - (Rb - y) * Math.cos(th) - Rb * (1 - Math.cos(xm / Rb)) * 0.5;
  return out.set(x, y, z);
}

/** Molecules in the close-up: where each sits in its fibre, where it floats before joining, and when it joins. */
export function buildFibres() {
  const rand = rng(85);
  const axes = [{ y: 34, z: -10, tilt: 0.1 }, { y: 0, z: 6, tilt: -0.05 }, { y: -34, z: -18, tilt: 0.14 }];
  const out: { slot: THREE.Vector3; start: THREE.Vector3; at: number }[] = [];
  const half = (PER_STRAND * SPACING) / 2;
  axes.forEach((a, f) => {
    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a.tilt);
    for (let j = 0; j < STRANDS; j++) for (let i = 0; i < PER_STRAND; i++) for (const s of [0, 1]) {
      const x = (i - PER_STRAND / 2 + 0.5) * SPACING + s * SPACING * 0.5;
      const twist = (x / half) * (Math.PI / 2) + f; // each fibre turns a quarter round along its length
      const rj = j === 0 ? 0 : 6.6, aj = (j * Math.PI) / 3 + twist;
      const b = x * 0.05 + s * Math.PI;
      const local = new THREE.Vector3(x, rj * Math.cos(aj) + 3.1 * Math.cos(b) + 5 * Math.sin(x / 38 + f), rj * Math.sin(aj) + 3.1 * Math.sin(b));
      const slot = local.applyQuaternion(rot).add(new THREE.Vector3(0, a.y, a.z));
      const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
      const start = slot.clone().addScaledVector(dir, 14 + rand() * 22);
      // Fibres grow from the middle toward both ends: molecules join end to end.
      out.push({ slot, start, at: Math.min(0.8, (Math.abs(x) / half) * 0.72 + rand() * 0.08) });
    }
  });
  return out;
}

/** The other round cells: each keeps to its own lane (lanes are far enough apart that no two cells ever touch). */
export const OTHER_CELLS = [
  { y: -8.8, z: -9, v: 0.35, phase: 0, rx: 0.35, ry: 0.2 },
  { y: -8.8, z: -9, v: 0.35, phase: 22, rx: -0.3, ry: 0.4 },
  { y: 10.5, z: -15, v: 0.26, phase: 8, rx: 0.45, ry: -0.2 },
  { y: 10.5, z: -15, v: 0.26, phase: 38, rx: -0.2, ry: 0.3 },
  { y: 1, z: -24, v: 0.2, phase: 30, rx: 0.5, ry: 0.1 },
];
export function otherCellAt(i: number, time: number, calm: boolean) {
  const o = OTHER_CELLS[i];
  const x = calm ? ((o.phase * 37) % WRAP) - WRAP / 2 : (((time * o.v * 4 + o.phase) % WRAP) + WRAP) % WRAP - WRAP / 2;
  return new THREE.Vector3(x, o.y, o.z);
}
/** The labelled round cell stays still in view (upper left), so its label always has a cell to point at. */
export const anchorCell = (aspect: number) => new THREE.Vector3(-Math.min(9, 6.2 * aspect), 6.4, -6);

const segmentsProto = Object.getPrototypeOf(LineGeometry.prototype) as { setPositions(a: number[]): void };

export function CellLevel() {
  const viewport = useThree((s) => s.viewport);
  const close = useMemo(buildFibres, []);
  const bead = useMemo(() => new THREE.IcosahedronGeometry(2.5, 1), []);
  const mats = useMemo(() => {
    const bead = new THREE.MeshStandardMaterial({ color: cssColor("hb-beta"), roughness: 0.5, emissive: cssColor("hb-beta"), emissiveIntensity: 0.12 });
    const lit = { color: cssColor("rbc"), roughness: 0.55, emissive: cssColor("rbc"), emissiveIntensity: 0.2, side: THREE.DoubleSide } as const;
    const cell = new THREE.MeshStandardMaterial({ ...lit, transparent: true, depthWrite: false });
    cell.userData.base = 0.82; cell.userData.keepDepth = true;
    const other = new THREE.MeshStandardMaterial({ ...lit });
    const fibre = new LineMaterial({ linewidth: 1.6, color: cssColor("rbc-fibre").getHex(), transparent: true, worldUnits: false, depthTest: false });
    fibre.userData.keepDepth = true;
    return { bead, cell, other, fibre };
  }, []);
  const beads = useRef<THREE.InstancedMesh>(null!);
  const lastJoin = useRef(-1);

  // The cell, its fibres (lines bent with it) and the other round cells.
  const disc = useMemo(discGeometry, []);
  const home = useMemo(() => Float32Array.from(disc.getAttribute("position").array as Float32Array), [disc]);
  const shape = useMemo(() => disc.clone(), [disc]);
  const fibreLines = useMemo(() => {
    const rand = rng(7);
    return Array.from({ length: 9 }, () => {
      const y = (rand() - 0.5) * 2.6, z = (rand() - 0.5) * 0.9, len = 0.55 + rand() * 0.35;
      return Array.from({ length: 30 }, (_, i) => new THREE.Vector3(((i / 29) * 2 - 1) * R_CELL * len, y * (1 - 0.3 * Math.abs((i / 29) * 2 - 1)), z));
    });
  }, []);
  const fibreGeo = useMemo(() => new LineGeometry(), []);
  const fibreLine = useMemo(() => { const l = new Line2(fibreGeo, mats.fibre); l.renderOrder = 5; return l; }, [fibreGeo, mats]);
  const otherRefs = useRef<(THREE.Mesh | null)[]>([]);
  const anchor = anchorCell(viewport.aspect);

  const closeGrp = useRef<THREE.Group>(null!);
  const cellGrp = useRef<THREE.Group>(null!);
  const since = useRef(0);
  const lastBend = useRef(-1);
  const phase = useJourney((s) => s.cellPhase);
  const setPhase = useJourney((s) => s.setCellPhase);
  const stop = useJourney((s) => s.hud.stop);
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), m: new THREE.Matrix4() }), []);

  useFrame((st, dt) => {
    const calm = useJourney.getState().calm;
    const here = Math.abs(flight.p - CELL_STOP) < 0.02;
    since.current = here ? since.current + Math.min(dt, 0.1) : flight.p > CELL_STOP ? 99 : 0;
    const t = cellTimeline(since.current, calm);
    const time = st.clock.elapsedTime;
    // Loose molecules float, then each moves into its place in a fibre (only while that changes).
    if (t.join !== lastJoin.current || (t.join < 1 && !calm)) {
      lastJoin.current = t.join;
      close.forEach((c, i) => {
        const k = smoothstep(c.at, c.at + 0.2, t.join);
        tmp.a.copy(c.start).lerp(c.slot, k);
        if (k < 1 && !calm) tmp.a.y += Math.sin(time * 0.9 + i) * 1.2 * (1 - k);
        tmp.m.makeTranslation(tmp.a.x, tmp.a.y, tmp.a.z);
        beads.current.setMatrixAt(i, tmp.m);
      });
      beads.current.instanceMatrix.needsUpdate = true;
    }
    // Pulling back: the fibres shrink away and fade; the cell comes in from large.
    const back = t.back;
    closeGrp.current.scale.setScalar(CLOSE * Math.pow(1 / 30, back));
    mats.bead.userData.base = 1 - smoothstep(0.35, 0.8, back);
    closeGrp.current.visible = back < 0.8;
    cellGrp.current.scale.setScalar(CELL * Math.pow(12, 1 - back));
    cellGrp.current.visible = back > 0.2;
    const cf = smoothstep(0.2, 0.7, back);
    mats.cell.userData.base = 0.82 * cf; mats.other.userData.base = cf; mats.fibre.userData.base = cf;
    // Bending: move every point of the cell and its fibres (only while the shape changes).
    const m = Math.round(t.bend * 100) / 100;
    if (m !== lastBend.current) {
      lastBend.current = m;
      const pos = shape.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < pos.count; i++) { sickle(tmp.a.set(home[i * 3], home[i * 3 + 1], home[i * 3 + 2]), m, tmp.b); pos.setXYZ(i, tmp.b.x, tmp.b.y, tmp.b.z); }
      pos.needsUpdate = true;
      shape.computeVertexNormals();
      const segs: number[] = [];
      const grow = Math.min(1, 0.25 + m);
      for (const line of fibreLines) {
        const n = Math.max(2, Math.round(line.length * grow));
        const off = Math.floor((line.length - n) / 2);
        for (let i = off; i < off + n - 1; i++) {
          sickle(line[i], m, tmp.a); sickle(line[i + 1], m, tmp.b);
          segs.push(tmp.a.x, tmp.a.y, tmp.a.z, tmp.b.x, tmp.b.y, tmp.b.z);
        }
      }
      segmentsProto.setPositions.call(fibreGeo, segs);
    }
    // Other round cells drift past in their lanes (still in calm motion).
    OTHER_CELLS.forEach((o, i) => {
      const mesh = otherRefs.current[i];
      if (!mesh) return;
      mesh.position.copy(otherCellAt(i, time, calm));
      mesh.rotation.set(o.rx, o.ry, calm ? 0 : time * 0.1);
    });
    const next = back < 0.05 ? 1 : t.bend > 0.97 ? 3 : back > 0.95 ? 2 : 0;
    if (next !== phase) setPhase(next);
  });

  const show = stop === CELL_STOP;
  return (
    <Level k={CELL_STOP} rest={1} centre={[0, 0, 0]} focus={[0, 0, 0]}>
      <group ref={closeGrp}>
        <instancedMesh ref={beads} args={[bead, mats.bead, close.length]} frustumCulled={false} />
        {show && phase === 1 ? (
          <Html position={[0, 47, -10]} className="j-pointer" zIndexRange={[20, 0]}><span data-testid="label-fibres">Haemoglobin molecules joining end to end into long fibres</span></Html>
        ) : null}
      </group>
      <group ref={cellGrp} visible={false}>
        <mesh geometry={shape} material={mats.cell} renderOrder={4} />
        <primitive object={fibreLine} />
        {OTHER_CELLS.map((_, i) => (
          <mesh key={i} ref={(el) => { otherRefs.current[i] = el; }} geometry={disc} material={mats.other} />
        ))}
        <mesh geometry={disc} material={mats.other} position={anchor} rotation={[0.25, 0.3, 0]} />
        {show && phase === 3 ? (
          <>
            <Html position={[anchor.x, anchor.y + 2.2, anchor.z + 0.8]} className="j-pointer" zIndexRange={[20, 0]}><span data-testid="label-round-cell">A round red blood cell</span></Html>
            <Html position={[0, -2.4, 1]} className="j-pointer-up" zIndexRange={[20, 0]}><span data-testid="label-sickled">Red blood cell bent by the fibres</span></Html>
          </>
        ) : null}
      </group>
    </Level>
  );
}
