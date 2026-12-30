import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { BDNA, partner, type HelixLetter } from "../../shared/journey";
import { baseColor, cssColor } from "./colors";

const TWIST = (2 * Math.PI) / BDNA.lettersPerTurn;
const MINOR = (BDNA.minorGrooveDeg * Math.PI) / 180;

/** Where the double helix arrives: its axis just below the line of flight (screen units, the stop's centre at 0, 0). */
export const HELIX_AXIS_X = 0, HELIX_AXIS_Y = -1.35;
/** At rest it turns to run through the middle of the view, this many radians from straight ahead (seen slightly from the side). */
export const HELIX_SIDE_ANGLE = 0.49;

/** Where letter i sits: angle of the reading strand and height along the axis (z). */
export const helixAt = (i: number) => ({ th: i * TWIST, z: i * BDNA.riseNm });

/**
 * A smooth flat ribbon winding round the z axis at radius r (one backbone). Its flat face looks outward, and it has a
 * little thickness so it reads from every side. Angle th0 offsets the second strand.
 */
function ribbon(n: number, th0: number, r = BDNA.radiusNm, width = 0.38, thick = 0.13, perLetter = 6): THREE.BufferGeometry {
  // A flattened round tube: an oval cross-section with shared vertices, so the shading is smooth (no flat faces),
  // closed at both ends by a rounded dome.
  const steps = Math.max(2, (n - 1) * perLetter);
  const SEG = 10;
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const hw = width / 2, ht = thick / 2;
  const frame = (i: number) => {
    const th = i * TWIST + th0, z = i * BDNA.riseNm;
    const out = new THREE.Vector3(Math.cos(th), Math.sin(th), 0);
    const tan = new THREE.Vector3(-Math.sin(th) * r * TWIST, Math.cos(th) * r * TWIST, BDNA.riseNm).normalize();
    const across = new THREE.Vector3().crossVectors(out, tan).normalize();
    return { c: new THREE.Vector3(Math.cos(th) * r, Math.sin(th) * r, z), out, across, tan };
  };
  const ring = (f: ReturnType<typeof frame>, shrink: number, push: number) => {
    for (let k = 0; k < SEG; k++) {
      const a = (k / SEG) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      const p = f.c.clone().addScaledVector(f.across, ca * hw * shrink).addScaledVector(f.out, sa * ht * shrink).addScaledVector(f.tan, push);
      const nv = f.across.clone().multiplyScalar(ca / hw).addScaledVector(f.out, sa / ht).normalize()
        .multiplyScalar(shrink).addScaledVector(f.tan, Math.sign(push) * Math.sqrt(Math.max(0, 1 - shrink * shrink))).normalize();
      pos.push(p.x, p.y, p.z); nor.push(nv.x, nv.y, nv.z);
    }
  };
  const rings: number[] = [];
  const addRing = (f: ReturnType<typeof frame>, shrink = 1, push = 0) => { rings.push(pos.length / 3); ring(f, shrink, push); };
  const f0 = frame(0), f1 = frame(steps / perLetter);
  for (const t of [0.35, 0.72, 0.93]) addRing(f0, t, -Math.sqrt(1 - t * t) * hw);
  for (let s = 0; s <= steps; s++) addRing(frame(s / perLetter));
  for (const t of [0.93, 0.72, 0.35]) addRing(f1, t, Math.sqrt(1 - t * t) * hw);
  for (let j = 0; j < rings.length - 1; j++) {
    const a = rings[j], b = rings[j + 1];
    for (let k = 0; k < SEG; k++) {
      const k2 = (k + 1) % SEG;
      idx.push(a + k, b + k, b + k2, a + k, b + k2, a + k2);
    }
  }
  // Close the tip of each dome with a fan.
  const tip = (f: ReturnType<typeof frame>, dir: number, ringStart: number, flip: boolean) => {
    const t = pos.length / 3;
    const p = f.c.clone().addScaledVector(f.tan, dir * hw);
    pos.push(p.x, p.y, p.z); nor.push(f.tan.x * dir, f.tan.y * dir, f.tan.z * dir);
    for (let k = 0; k < SEG; k++) { const k2 = (k + 1) % SEG; if (flip) idx.push(t, ringStart + k2, ringStart + k); else idx.push(t, ringStart + k, ringStart + k2); }
  };
  tip(f0, -1, rings[0], false);
  tip(f1, 1, rings[rings.length - 1], true);
  // Every triangle faces outward (the same way as its normals), so the lit side is the outside you see.
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  for (let t = 0; t < idx.length; t += 3) {
    const [i, j, k] = [idx[t], idx[t + 1], idx[t + 2]];
    A.fromArray(pos, i * 3); B.fromArray(pos, j * 3); C.fromArray(pos, k * 3);
    const face = B.sub(A).cross(C.sub(A));
    N.set(nor[i * 3] + nor[j * 3] + nor[k * 3], nor[i * 3 + 1] + nor[j * 3 + 1] + nor[k * 3 + 1], nor[i * 3 + 2] + nor[j * 3 + 2] + nor[k * 3 + 2]);
    if (face.dot(N) < 0) { idx[t + 1] = k; idx[t + 2] = j; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/**
 * A right-handed B-DNA model along +z: two smooth backbone ribbons and a two-coloured block per pair of letters.
 * The second strand sits 144 degrees round from the first, which leaves a narrow and a wide groove.
 * With showBases false, only the backbones are drawn (the letters stop draws its own letter blocks).
 */
export function HelixModel({ letters, showBases = true }: { letters: HelixLetter[]; showBases?: boolean }) {
  const n = Math.max(2, letters.length);
  const geo = useMemo(() => ({ a: ribbon(n, 0), b: ribbon(n, MINOR) }), [n]);
  const mats = useMemo(() => ({
    // Pale silver-blue, with a little light of their own so they stay pale in the haze.
    a: new THREE.MeshStandardMaterial({ color: cssColor("backbone"), emissive: cssColor("backbone"), emissiveIntensity: 0.22, roughness: 0.32, metalness: 0.1 }),
    b: new THREE.MeshStandardMaterial({ color: cssColor("backbone-2"), emissive: cssColor("backbone-2"), emissiveIntensity: 0.22, roughness: 0.32, metalness: 0.1 }),
    base: new THREE.MeshStandardMaterial({ roughness: 0.5 }),
  }), []);
  const bases = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const im = bases.current;
    if (!im) return;
    const m = new THREE.Matrix4();
    const x = new THREE.Vector3(1, 0, 0);
    for (let i = 0; i < n; i++) {
      const { th, z } = helixAt(i);
      const a = new THREE.Vector3(0.9 * Math.cos(th), 0.9 * Math.sin(th), z);
      const b = new THREE.Vector3(0.9 * Math.cos(th + MINOR), 0.9 * Math.sin(th + MINOR), z);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      const halves: [THREE.Vector3, THREE.Vector3, string][] = [
        [a, mid, letters[i]?.base ?? "N"],
        [mid, b, partner(letters[i]?.base ?? "N")],
      ];
      halves.forEach(([s, e, base], k) => {
        const d = e.clone().sub(s);
        const q = new THREE.Quaternion().setFromUnitVectors(x, d.clone().normalize());
        m.compose(s.clone().add(e).multiplyScalar(0.5), q, new THREE.Vector3(d.length() * 0.96, 0.4, 0.13));
        im.setMatrixAt(i * 2 + k, m);
        im.setColorAt(i * 2 + k, baseColor(base));
      });
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
  }, [letters, n, showBases]);
  return (
    <group>
      <mesh geometry={geo.a} material={mats.a} />
      <mesh geometry={geo.b} material={mats.b} />
      {showBases ? (
        <instancedMesh ref={bases} args={[undefined, mats.base, n * 2]} frustumCulled={false}><boxGeometry args={[1, 1, 1]} /></instancedMesh>
      ) : null}
    </group>
  );
}

export const ribbonGeometry = (n: number) => ribbon(n, 0);

/** Angle (radians) at the middle of the wide and narrow grooves for letter i. */
export const grooveAngles = (i: number) => {
  const { th } = helixAt(i);
  return { narrow: th + MINOR / 2, wide: th + MINOR + (2 * Math.PI - MINOR) / 2 };
};
