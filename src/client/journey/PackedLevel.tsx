import { useLayoutEffect, useMemo, useRef } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { PACKED_REST, rng } from "../../shared/journey";
import type { NucModel } from "../../shared/nucleosome";
import { cssColor } from "./colors";
import { useJourney } from "./store";
import { Level, type V3 } from "./Level";
import { beadFromMeasurements, beadFromModel, merged, tube, type Bead, type End } from "./beadGeometry";

// Packed DNA (sizes in nanometres). One gently curving fibre: the student stops beside one whole bead (at the centre),
// seen nearly face on so the DNA wound round it shows; the fibre runs on past it into the haze, with a short stretch of
// DNA between beads. The flight then follows the DNA leaving this bead: it straightens into the line straight ahead
// (point LINE), where the double helix takes over.
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const LINE = new THREE.Vector3(10, -2, -8);
const AHEAD = 7;
const PREV = new THREE.Vector3(-6, 9, 16);
const FEATURED_AXIS = new THREE.Vector3(0.25, 0.35, 1).normalize();

type Placed = { pos: THREE.Vector3; q: THREE.Quaternion; near: boolean };

function orient(bead: Bead, axis: THREE.Vector3, toPrev: THREE.Vector3 | null, toNext: THREE.Vector3 | null) {
  const qa = new THREE.Quaternion().setFromUnitVectors(Y, axis);
  let best = qa, score = -Infinity;
  for (let i = 0; i < 72; i++) {
    const q = new THREE.Quaternion().setFromAxisAngle(axis, (i * Math.PI) / 36).multiply(qa);
    const s = (toNext ? bead.exit.out.clone().applyQuaternion(q).dot(toNext) : 0) + (toPrev ? bead.entry.out.clone().applyQuaternion(q).dot(toPrev) : 0);
    if (s > score) { score = s; best = q; }
  }
  return best;
}

const endAt = (e: End, b: Placed): End => {
  const w = (p: THREE.Vector3) => p.clone().applyQuaternion(b.q).add(b.pos);
  return { at: w(e.at), out: e.out.clone().applyQuaternion(b.q), pair: [w(e.pair[0]), w(e.pair[1])] };
};

function place(bead: Bead): Placed[] {
  const rand = rng(1147);
  const centres = [PREV.clone(), new THREE.Vector3(0, 0, 0)];
  for (let j = 1; j <= 7; j++) centres.push(new THREE.Vector3(16 + 4.5 * j + 4 * Math.sin(j * 1.1), -1 + 4 * Math.sin(j * 0.8 + 0.5), -12 - 20 * j));
  return centres.map((pos, i) => {
    const prev = centres[i - 1], next = centres[i + 1];
    const toPrev = prev ? prev.clone().sub(pos).normalize() : null;
    const toNext = i === 1 ? LINE.clone().sub(pos).normalize() : next ? next.clone().sub(pos).normalize() : null;
    let axis = FEATURED_AXIS;
    if (i !== 1) {
      const along = (next ?? pos).clone().sub(prev ?? pos).normalize();
      axis = new THREE.Vector3().crossVectors(along, new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5)).normalize();
    }
    // Smooth beads: the one you stop beside and the next one along. The one before is off screen above you.
    return { pos, q: orient(bead, axis, toPrev, toNext), near: i === 1 || i === 2 };
  });
}

/** Two backbones twisting along a path (one turn about every 3.4 nm), starting and ending exactly on the beads' own strand ends. */
function strandsAlong(curve: THREE.Curve<THREE.Vector3>, a: End, b: End, fine: boolean) {
  const L = curve.getLength();
  const N = Math.max(16, Math.ceil(L * 3));
  const P = curve.getSpacedPoints(N);
  const T = P.map((_, i) => P[Math.min(N, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
  const Nn: THREE.Vector3[] = [];
  let n = new THREE.Vector3().crossVectors(T[0], Math.abs(T[0].y) < 0.9 ? Y : X).normalize();
  for (let i = 0; i <= N; i++) { n = n.sub(T[i].clone().multiplyScalar(n.dot(T[i]))).normalize(); Nn.push(n.clone()); }
  const B = Nn.map((v, i) => new THREE.Vector3().crossVectors(T[i], v));
  const polar = (q: THREE.Vector3, i: number) => {
    const d = q.clone().sub(P[i]);
    return { r: Math.hypot(d.dot(Nn[i]), d.dot(B[i])), phi: Math.atan2(d.dot(B[i]), d.dot(Nn[i])), t: d.dot(T[i]) };
  };
  const wrap = (x: number) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
  const a0 = polar(a.pair[0], 0), b0 = polar(a.pair[1], 0), a1 = polar(b.pair[0], N), b1 = polar(b.pair[1], N);
  const w = (2 * Math.PI) / 3.4;
  const corr = wrap(a1.phi - (a0.phi + w * L));
  const d0 = wrap(b0.phi - a0.phi), dd = wrap(wrap(b1.phi - a1.phi) - d0);
  const sA: THREE.Vector3[] = [], sB: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const pa = a0.phi + w * f * L + corr * f, pb = pa + d0 + dd * f;
    const at = (r: number, ph: number, t: number) => P[i].clone().addScaledVector(Nn[i], r * Math.cos(ph)).addScaledVector(B[i], r * Math.sin(ph)).addScaledVector(T[i], t);
    sA.push(at(a0.r + (a1.r - a0.r) * f, pa, a0.t + (a1.t - a0.t) * f));
    sB.push(at(b0.r + (b1.r - b0.r) * f, pb, b0.t + (b1.t - b0.t) * f));
  }
  const c = cssColor("dna");
  return [tube(sA, 1.2, 0.26, fine ? 7 : 5, c), tube(sB, 1.2, 0.26, fine ? 7 : 5, c)];
}

export function buildPacked(model: NucModel | null) { return build(model); }

function build(model: NucModel | null) {
  const bead = model ? beadFromModel(model) : beadFromMeasurements();
  const beads = place(bead);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < beads.length - 1; i++) {
    const a = endAt(bead.exit, beads[i]), b = endAt(bead.entry, beads[i + 1]);
    const k = a.at.distanceTo(b.at) * 0.35;
    let curve: THREE.Curve<THREE.Vector3>;
    if (i === 1) {
      // From the stopped-at bead: bend into the line straight ahead, run along it, then on to the next bead.
      const line2 = LINE.clone().add(new THREE.Vector3(0, 0, -AHEAD));
      const path = new THREE.CurvePath<THREE.Vector3>();
      path.add(new THREE.CubicBezierCurve3(a.at, a.at.clone().addScaledVector(a.out, 4), LINE.clone().add(new THREE.Vector3(0, 0, 5)), LINE.clone()));
      path.add(new THREE.LineCurve3(LINE.clone(), line2));
      path.add(new THREE.CubicBezierCurve3(line2, line2.clone().add(new THREE.Vector3(0, 0, -6)), b.at.clone().addScaledVector(b.out, 6), b.at));
      curve = path;
    } else {
      curve = new THREE.CubicBezierCurve3(a.at, a.at.clone().addScaledVector(a.out, k), b.at.clone().addScaledVector(b.out, k), b.at);
    }
    parts.push(...strandsAlong(curve, a, b, i === 1 || i === 2));
  }
  const focus: V3 = [LINE.x, LINE.y + 1.35, LINE.z];
  return { bead, beads, linkers: merged(parts), focus };
}

export function PackedLevel({ model }: { model: NucModel | null }) {
  const b = useMemo(() => build(model), [model]);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0 }), []);
  const split = useMemo(() => {
    const m = (p: Placed) => new THREE.Matrix4().compose(p.pos, p.q, new THREE.Vector3(1, 1, 1));
    return { near: b.beads.filter((p) => p.near).map(m), far: b.beads.filter((p) => !p.near).map(m) };
  }, [b]);
  const nearRef = useRef<THREE.InstancedMesh>(null!);
  const farRef = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    split.near.forEach((m, i) => nearRef.current.setMatrixAt(i, m));
    split.far.forEach((m, i) => farRef.current.setMatrixAt(i, m));
    nearRef.current.instanceMatrix.needsUpdate = true;
    farRef.current.instanceMatrix.needsUpdate = true;
  }, [split]);
  const stop = useJourney((s) => s.hud.stop);
  return (
    <Level k={2} rest={PACKED_REST} centre={[0, 0, 0]} focus={b.focus}>
      <instancedMesh key={`n${model ? 1 : 0}`} ref={nearRef} args={[b.bead.hi, mat, split.near.length]} frustumCulled={false} />
      <instancedMesh key={`f${model ? 1 : 0}`} ref={farRef} args={[b.bead.lo, mat, split.far.length]} frustumCulled={false} />
      <mesh geometry={b.linkers} material={mat} />
      {stop === 2 ? (
        <>
          <Html position={[0, 8.5, 0]} className="j-label" zIndexRange={[20, 0]} center>
            <span>DNA, about 147 letters around each bead</span>
          </Html>
          <Html position={[-9, -7, 0]} className="j-label" zIndexRange={[20, 0]} center>
            <span>Histones: eight proteins in each core</span>
          </Html>
        </>
      ) : null}
    </Level>
  );
}
