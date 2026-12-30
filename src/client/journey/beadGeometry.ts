import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { NUCLEOSOME } from "../../shared/journey";
import { histoneKind, type NucModel, type P3 } from "../../shared/nucleosome";
import { cssColor } from "./colors";

// Geometry for one bead (sizes in nanometres) in two levels of detail: smooth for the beads near the student, lighter
// (but still smooth and closed) for beads far off in the haze. Every tube has round caps, so no open ends show.
export type End = { at: THREE.Vector3; out: THREE.Vector3; pair: [THREE.Vector3, THREE.Vector3] };
export type Bead = { hi: THREE.BufferGeometry; lo: THREE.BufferGeometry; entry: End; exit: End };

const v = (p: P3) => new THREE.Vector3(p[0], p[1], p[2]);

export function paint(g: THREE.BufferGeometry, c: THREE.Color) {
  if (g.getAttribute("uv")) g.deleteAttribute("uv");
  if (g.getAttribute("normal") === undefined) g.computeVertexNormals();
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

function cap(p: THREE.Vector3, r: number, seg: number, c: THREE.Color) {
  const g = new THREE.SphereGeometry(r, seg, Math.max(4, Math.round(seg * 0.75)));
  g.translate(p.x, p.y, p.z);
  return paint(g, c);
}

/** A smooth closed tube through the points: many segments, round cross-section, a round cap on each end. */
export function tube(pts: THREE.Vector3[], perPt: number, radius: number, radial: number, c: THREE.Color): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.5);
  const body = paint(new THREE.TubeGeometry(curve, Math.max(4, Math.round(pts.length * perPt)), radius, radial, false), c);
  return merged([body, cap(pts[0], radius, radial, c), cap(pts[pts.length - 1], radius, radial, c)]);
}

const every = <T,>(a: T[], k: number) => a.filter((_, i) => i % k === 0 || i === a.length - 1);

export function merged(parts: THREE.BufferGeometry[]) {
  const g = mergeGeometries(parts, false) ?? new THREE.BufferGeometry();
  parts.forEach((p) => p.dispose());
  return g;
}

const end = (e: { at: P3; out: P3; pair: [P3, P3] }): End => ({ at: v(e.at), out: v(e.out), pair: [v(e.pair[0]), v(e.pair[1])] });

/** A bead from the real structure: each histone's backbone and both DNA backbones as smooth tubes, plus letter pairs. */
export function beadFromModel(m: NucModel): Bead {
  const dna = cssColor("dna"), rung = cssColor("backbone");
  const make = (hi: boolean) => {
    const parts: THREE.BufferGeometry[] = [];
    for (const h of m.histones) {
      const col = cssColor(`histone-${histoneKind(h.name)}`);
      for (const piece of h.pieces) parts.push(tube(every(piece, hi ? 1 : 3).map(v), hi ? 2 : 2.4, hi ? 0.4 : 0.48, hi ? 7 : 5, col));
    }
    for (const s of m.strands) parts.push(tube(every(s, hi ? 1 : 2).map(v), 2.5, 0.26, hi ? 7 : 5, dna));
    if (hi) {
      for (const [a, b] of m.rungs) {
        const A = v(a), B = v(b), d = B.clone().sub(A);
        const g = new THREE.CylinderGeometry(0.11, 0.11, d.length(), 5, 1, false);
        g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()));
        g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
        parts.push(paint(g, rung));
      }
    }
    return merged(parts);
  };
  return { hi: make(true), lo: make(false), entry: end(m.entry), exit: end(m.exit) };
}

/** Without the structure file: about 1.7 turns of DNA round eight histone lobes, from the published measurements. */
function superhelix(t: number): THREE.Vector3 {
  const { turns, radiusNm, riseNmPerTurn } = NUCLEOSOME;
  const th = 2 * Math.PI * turns * t;
  return new THREE.Vector3(-radiusNm * Math.sin(th), riseNmPerTurn * turns * (t - 0.5), radiusNm * Math.cos(th));
}
export function beadFromMeasurements(): Bead {
  const kinds = ["h3", "h4", "h2a", "h2b"];
  const make = (hi: boolean) => {
    const pts = Array.from({ length: 49 }, (_, i) => superhelix(i / 48));
    const parts = [tube(pts, hi ? 5 : 3, 1, hi ? 12 : 8, cssColor("dna"))];
    for (let layer = 0; layer < 2; layer++) for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + (layer ? Math.PI / 4 : 0);
      const g = new THREE.SphereGeometry(1, hi ? 18 : 12, hi ? 14 : 9);
      g.scale(1.75, 1.3, 1.75);
      g.translate(2.2 * Math.cos(a), layer ? 1.25 : -1.25, 2.2 * Math.sin(a));
      parts.push(paint(g, cssColor(`histone-${kinds[(j + layer * 2) % 4]}`)));
    }
    return merged(parts);
  };
  const ends = (t0: number, t1: number): End => {
    const at = superhelix(t0), out = at.clone().sub(superhelix(t1)).normalize();
    const side = new THREE.Vector3().crossVectors(out, at).normalize().multiplyScalar(0.9);
    return { at, out, pair: [at.clone().add(side), at.clone().sub(side)] };
  };
  return { hi: make(true), lo: make(false), entry: ends(0, 0.03), exit: ends(1, 0.97) };
}
