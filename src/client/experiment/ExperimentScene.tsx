import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CENTROMERE, CHROMATIDS, LENGTH, PAIRS, PARENTS, cellGroups, frameAt, spindleAt, type CellGroup, type Frame, type RunKind } from "../../shared/cellDivision";
import { cssColor, glowTexture } from "../journey/colors";
import { hazeTexture } from "../journey/Surround";
import { useJourney } from "../journey/store";
import { useExperiment } from "./store";
import { view3d } from "../view3d/view3d";
import { ZoomFov } from "../view3d/ZoomFov";

// The experiment in 3D, in the same world as the flight: the student is close beside a large, soft, see-through cell
// in blue-green haze. Each chromosome is a soft, rounded, slightly bent body (warm and plain from one parent, cool and
// banded from the other), copies joined at a narrow waist, the centromere. Fine spindle fibres pull them. A dividing
// cell is one surface that narrows in the middle and pinches in two. Everything is read from the model each frame.

/** Parts of the view a card covers (fractions of the view), so the cells are framed in the part left free. */
export type Inset = { left: number; right: number; top: number; bottom: number };
const NO_INSET: Inset = { left: 0, right: 0, top: 0, bottom: 0 };
const FOV = 42;

// ---- Chromatids: a bent capsule with a waist at the centromere, rings packed toward the round ends ----
const RINGS = 34, AROUND = 14;
const ringAt = (i: number) => (1 - Math.cos((Math.PI * i) / (RINGS - 1))) / 2;
function gridIndex(rows: number, cols: number, wrap: boolean) {
  const idx: number[] = [];
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < (wrap ? cols : cols - 1); j++) {
    const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = (i + 1) * cols + j, d = (i + 1) * cols + ((j + 1) % cols);
    idx.push(a, c, b, b, c, d);
  }
  return idx;
}
function chromatidGeometry() {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(RINGS * AROUND * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(RINGS * AROUND * 3), 3));
  g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(RINGS * AROUND * 3), 3));
  g.setIndex(gridIndex(RINGS, AROUND, true));
  return g;
}

type Cols = { warm: THREE.Color; cool: THREE.Color; band: THREE.Color; glow: THREE.Color };
const tmpC = new THREE.Color();
function shapeChromatid(g: THREE.BufferGeometry, id: number, f: Frame, cols: Cols) {
  const p = f.poses[id], c = CHROMATIDS[id];
  const pos = g.getAttribute("position") as THREE.BufferAttribute, col = g.getAttribute("color") as THREE.BufferAttribute;
  const L = LENGTH[c.pair] * p.len;
  const R = 0.12 * p.thick * Math.min(1, p.shown * 1.4);
  const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
  const px = -dy, py = dx; // across the body, in the picture
  // Sister copies bow away from each other; loose (uncoiled) chromosomes bend more.
  const bend = (c.copy ? 1 : -1) * (0.06 + 0.22 * Math.max(0, 1 - p.thick));
  const sx = p.x - dx * CENTROMERE * L, sy = p.y - dy * CENTROMERE * L;
  const pieces = f.pieces[id];
  const glow = pieces.length > 1 ? f.crossing : 0;
  let k = 0;
  for (let i = 0; i < RINGS; i++) {
    const a = ringAt(i);
    const along = a * L;
    // A gentle curve away from the sister copy, zero at the centromere (where the copies touch).
    const bow = bend * L * 4 * (a - CENTROMERE) ** 2;
    const cx = sx + dx * along + px * bow, cy = sy + dy * along + py * bow;
    const dBow = bend * 8 * (a - CENTROMERE);
    let tx = dx + px * dBow, ty = dy + py * dBow;
    const tl = Math.hypot(tx, ty); tx /= tl; ty /= tl;
    const bx = -ty, by = tx;
    const e = Math.min(along, L - along);
    const cap = e >= R ? 1 : Math.sqrt(Math.max(0, 1 - (1 - e / R) ** 2));
    const waist = 1 - 0.3 * Math.exp(-(((a - CENTROMERE) / 0.06) ** 2));
    const r = R * cap * waist;
    const piece = pieces.find((q) => a >= q.from - 1e-6 && a <= q.to + 1e-6) ?? pieces[0];
    if (piece.parent === "warm") tmpC.copy(cols.warm);
    else tmpC.copy(Math.floor(along / 0.085) % 2 ? cols.band : cols.cool);
    if (glow > 0) tmpC.lerp(cols.glow, glow * 0.7);
    for (let j = 0; j < AROUND; j++, k++) {
      const ph = (2 * Math.PI * j) / AROUND;
      pos.setXYZ(k, cx + bx * r * Math.cos(ph), cy + by * r * Math.cos(ph), p.z + r * Math.sin(ph));
      col.setXYZ(k, tmpC.r, tmpC.g, tmpC.b);
    }
  }
  pos.needsUpdate = true; col.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}

// ---- Cell surface: one lathe that is a ball, or a ball narrowing in the middle as it pinches into two ----
const CAP = 18, NECK = 26, AROUND_CELL = 48;
const PROFILE = 2 * (CAP + 1) + (NECK - 1);
function profile(R: number, d: number, neck: number): [number, number][] {
  const pts: [number, number][] = [];
  const dd = Math.max(d, 1e-3);
  for (let i = 0; i <= CAP; i++) { const th = (Math.PI / 2) * (i / CAP); pts.push([R * Math.sin(th), -(dd + R * Math.cos(th))]); }
  for (let i = 1; i < NECK; i++) {
    const h = -dd + (2 * dd * i) / NECK;
    const u = Math.abs(h) / dd;
    pts.push([neck + (R - neck) * Math.sin((Math.PI / 2) * u), h]);
  }
  for (let i = CAP; i >= 0; i--) { const th = (Math.PI / 2) * (i / CAP); pts.push([R * Math.sin(th), dd + R * Math.cos(th)]); }
  return pts;
}
function cellGeometry() {
  const g = new THREE.LatheGeometry(profile(1, 0, 1).map(([x, y]) => new THREE.Vector2(x, y)), AROUND_CELL);
  g.deleteAttribute("uv");
  return g;
}
function shapeCell(g: THREE.BufferGeometry, grp: CellGroup) {
  const pts = profile(grp.R, grp.d, grp.neck);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  let k = 0;
  for (let i = 0; i <= AROUND_CELL; i++) {
    const phi = (i / AROUND_CELL) * Math.PI * 2;
    for (let j = 0; j < PROFILE; j++, k++) pos.setXYZ(k, pts[j][0] * Math.sin(phi), pts[j][1], pts[j][0] * Math.cos(phi));
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
}
export function membraneMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: cssColor("cell") }, uRim: { value: cssColor("cell-rim") }, uOpacity: { value: 1 } },
    vertexShader: `varying vec3 vN; varying vec3 vV;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform vec3 uRim; uniform float uOpacity; varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 n = normalize(vN);
        float f = 1.0 - abs(dot(n, normalize(vV)));
        float rim = pow(f, 2.4);
        float lit = 0.6 + 0.4 * max(dot(n, normalize(vec3(0.35, 0.6, 0.7))), 0.0);
        gl_FragColor = vec4(mix(uColor * lit, uRim, rim * 0.85), (0.06 + 0.5 * rim) * uOpacity);
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
}

// ---- Spindle fibres: fine lines, a fan between the poles and one from a pole to each centromere ----
const FIBRE_SEG = 10, MAX_FIBRES = 8 + 4 * 6;
function curve(out: number[], a: [number, number, number], b: [number, number, number], bowX: number, bowY: number) {
  for (let s = 0; s < FIBRE_SEG; s++) {
    for (const u of [s / FIBRE_SEG, (s + 1) / FIBRE_SEG]) {
      const w = Math.sin(Math.PI * u);
      out.push(a[0] + (b[0] - a[0]) * u + bowX * w, a[1] + (b[1] - a[1]) * u + bowY * w, a[2] + (b[2] - a[2]) * u);
    }
  }
}

/** The cells and chromosomes, read from the run at its current point (or at fixedT, for Home's picture). */
export function CellModel({ kind, inset = NO_INSET, fixedT }: { kind: RunKind; inset?: Inset; fixedT?: number }) {
  return <Model kind={kind} inset={inset} fixedT={fixedT} />;
}

function Model({ kind, inset, fixedT }: { kind: RunKind; inset: Inset; fixedT?: number }) {
  const cols = useMemo<Cols>(() => ({ warm: cssColor("chr-warm"), cool: cssColor("chr-cool"), band: cssColor("chr-stripe"), glow: cssColor("chr-glow") }), []);
  const chromatids = useMemo(() => CHROMATIDS.map(() => chromatidGeometry()), []);
  const chrMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 }), []);
  const cells = useMemo(() => [0, 1, 2, 3].map(() => cellGeometry()), []);
  const cellMats = useMemo(() => [0, 1, 2, 3].map(() => membraneMaterial()), []);
  const cellRefs = useRef<(THREE.Mesh | null)[]>([]);
  const chrRefs = useRef<(THREE.Mesh | null)[]>([]);
  const bead = useMemo(() => new THREE.SphereGeometry(1, 20, 14), []);
  const beadMat = useMemo(() => new THREE.MeshStandardMaterial({ color: cssColor("centromere"), roughness: 0.45 }), []);
  const beadRefs = useRef<(THREE.Mesh | null)[]>([]);
  const fibreGeo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_FIBRES * FIBRE_SEG * 6), 3)); return g; }, []);
  const fibreMat = useMemo(() => new THREE.LineBasicMaterial({ color: cssColor("cell-rim"), transparent: true, opacity: 0.5, depthWrite: false }), []);
  const poleGeo = useMemo(() => new THREE.SphereGeometry(0.05, 12, 8), []);
  const poleRefs = useRef<(THREE.Mesh | null)[]>([]);
  const last = useRef("");
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const rig = useRef({ x: 0, y: 0, dist: 7, ready: false });

  useFrame((st, dt) => {
    const s = useExperiment.getState();
    const calm = useJourney.getState().calm;
    const run = s.runs[kind], t = fixedT ?? s.t[kind];
    const key = `${kind}:${run.seed}:${t.toFixed(4)}`;
    const f = frameAt(run, t);
    const groups = cellGroups(f);
    if (key !== last.current) {
      last.current = key;
      f.poses.forEach((p, id) => {
        const m = chrRefs.current[id];
        if (!m) return;
        m.visible = p.shown > 0.03;
        if (m.visible) shapeChromatid(chromatids[id], id, f, cols);
      });
      // A small soft bead where the two copies of a chromosome are still joined.
      let bi = 0;
      for (const pair of PAIRS) for (const parent of PARENTS) {
        const i0 = CHROMATIDS.findIndex((c) => c.pair === pair && c.parent === parent && c.copy === 0);
        const p0 = f.poses[i0], p1 = f.poses[i0 + 1];
        const joined = p0.shown > 0.5 && p1.shown > 0.5 && Math.hypot(p0.x - p1.x, p0.y - p1.y) < 0.16;
        const b = beadRefs.current[bi++];
        if (!b) continue;
        b.visible = joined;
        b.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2);
        b.scale.setScalar(0.085 * p0.thick);
      }
      cellRefs.current.forEach((m, i) => {
        const g = groups[i];
        if (!m) return;
        m.visible = !!g;
        if (!g) return;
        shapeCell(cells[i], g);
        m.position.set(g.cx, g.cy, 0);
        m.rotation.set(0, 0, Math.atan2(-g.ax, g.ay));
        m.scale.set(1, 1, 1);
        (cellMats[i].uniforms.uOpacity as { value: number }).value = Math.min(1, g.shown * 1.5);
      });
      // Spindle fibres.
      const sp = spindleAt(run, t);
      const arr: number[] = [];
      for (const fb of sp.fibres) curve(arr, fb.a, fb.b, 0, 0);
      for (const pl of sp.polar) {
        const ax = pl.q[0] - pl.p[0], ay = pl.q[1] - pl.p[1], l = Math.hypot(ax, ay) || 1;
        for (const k of [-0.75, -0.45, -0.18, 0.18, 0.45, 0.75]) curve(arr, [pl.p[0], pl.p[1], k * 0.25], [pl.q[0], pl.q[1], -k * 0.25], (-ay / l) * k * pl.group.R * 0.8, (ax / l) * k * pl.group.R * 0.8);
      }
      const pa = fibreGeo.getAttribute("position") as THREE.BufferAttribute;
      (pa.array as Float32Array).fill(0);
      (pa.array as Float32Array).set(arr.slice(0, pa.array.length));
      pa.needsUpdate = true;
      fibreGeo.setDrawRange(0, Math.min(arr.length, pa.array.length) / 3);
      fibreGeo.computeBoundingSphere();
      fibreMat.opacity = 0.55 * sp.strength;
      poleRefs.current.forEach((m, i) => { if (!m) return; const p = sp.poles[i]; m.visible = !!p && sp.strength > 0.02; if (p) m.position.set(p[0], p[1], 0); });
    }
    // Camera: close beside the cells, framing all of them in the part of the view no card covers; a slow drift.
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const g of groups) {
      const ex = Math.abs(g.ax) * (g.d + g.R) + Math.abs(g.ay) * g.R, ey = Math.abs(g.ay) * (g.d + g.R) + Math.abs(g.ax) * g.R;
      x0 = Math.min(x0, g.cx - ex); x1 = Math.max(x1, g.cx + ex); y0 = Math.min(y0, g.cy - ey); y1 = Math.max(y1, g.cy + ey);
    }
    if (!groups.length) { x0 = -2.2; x1 = 2.2; y0 = -2.2; y1 = 2.2; }
    const aspect = size.width / Math.max(1, size.height);
    const tan = Math.tan((FOV * Math.PI) / 360);
    const wf = Math.max(0.3, 1 - inset.left - inset.right), hf = Math.max(0.3, 1 - inset.top - inset.bottom);
    const W = x1 - x0 + 0.5, H = y1 - y0 + 0.5;
    const dist = Math.max(4.6, H / (hf * 2 * tan), W / (wf * 2 * tan * aspect));
    const vh = 2 * dist * tan, vw = vh * aspect;
    const tx = (x0 + x1) / 2 - ((inset.left - inset.right) / 2) * vw, ty = (y0 + y1) / 2 - ((inset.bottom - inset.top) / 2) * vh;
    const r = rig.current;
    const k = r.ready ? 1 - Math.exp(-Math.min(dt, 0.1) * (calm ? 1.5 : 1.1)) : 1;
    r.ready = true;
    r.x += (tx - r.x) * k; r.y += (ty - r.y) * k; r.dist += (dist - r.dist) * k;
    const time = st.clock.elapsedTime;
    const yaw = (calm ? 0 : Math.sin(time * 0.07) * 0.11) + view3d.yaw, pitch = (calm ? -0.05 : -0.05 + Math.sin(time * 0.05) * 0.04) + view3d.pitch;
    camera.position.set(r.x + Math.sin(yaw) * r.dist, r.y + Math.sin(pitch) * r.dist, Math.cos(yaw) * r.dist);
    camera.lookAt(r.x, r.y, 0);
  });

  return (
    <group>
      {CHROMATIDS.map((c) => <mesh key={c.id} ref={(el) => { chrRefs.current[c.id] = el; }} geometry={chromatids[c.id]} material={chrMat} frustumCulled={false} />)}
      {[0, 1, 2, 3].map((i) => <mesh key={`b${i}`} ref={(el) => { beadRefs.current[i] = el; }} geometry={bead} material={beadMat} visible={false} />)}
      <lineSegments geometry={fibreGeo} material={fibreMat} frustumCulled={false} renderOrder={1} />
      {Array.from({ length: 8 }, (_, i) => <mesh key={`p${i}`} ref={(el) => { poleRefs.current[i] = el; }} geometry={poleGeo} material={fibreMat} visible={false} />)}
      {[0, 1, 2, 3].map((i) => <mesh key={`c${i}`} ref={(el) => { cellRefs.current[i] = el; }} geometry={cells[i]} material={cellMats[i]} renderOrder={3} visible={false} />)}
    </group>
  );
}

/** Haze all round, and a few soft specks drifting slowly in it (still in calm motion). */
export function Haze() {
  const haze = useMemo(() => new THREE.MeshBasicMaterial({ map: hazeTexture(), side: THREE.BackSide, fog: false, depthWrite: false }), []);
  const specks = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(90 * 3);
    let seed = 7;
    const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 90; i++) { a[i * 3] = (rand() - 0.5) * 30; a[i * 3 + 1] = (rand() - 0.5) * 18; a[i * 3 + 2] = -3 - rand() * 18; }
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, []);
  const mat = useMemo(() => new THREE.PointsMaterial({ map: glowTexture(), color: cssColor("cell-rim"), size: 0.35, transparent: true, opacity: 0.28, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const pts = useRef<THREE.Points>(null!);
  useFrame((st) => { if (!useJourney.getState().calm) { pts.current.position.x = Math.sin(st.clock.elapsedTime * 0.03) * 1.5; pts.current.position.y = Math.cos(st.clock.elapsedTime * 0.025) * 0.8; } });
  return (
    <>
      <mesh material={haze} renderOrder={-10}><sphereGeometry args={[120, 32, 16]} /></mesh>
      <points ref={pts} geometry={specks} material={mat} />
    </>
  );
}

export function ExperimentScene({ kind, inset = NO_INSET }: { kind: RunKind; inset?: Inset }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 7], fov: FOV, near: 0.1, far: 300 }} gl={{ antialias: true }} data-testid="experiment-canvas">
      <color attach="background" args={[cssColor("fog")]} />
      <fog attach="fog" args={[cssColor("fog"), 9, 40]} />
      <hemisphereLight args={[cssColor("sky"), cssColor("ground"), 1.1]} />
      <directionalLight position={[3, 5, 8]} intensity={1.3} color={cssColor("light")} />
      <pointLight position={[-5, -3, 5]} intensity={8} distance={30} color={cssColor("rim")} />
      <Haze />
      <Model kind={kind} inset={inset} />
      <ZoomFov base={FOV} />
    </Canvas>
  );
}
