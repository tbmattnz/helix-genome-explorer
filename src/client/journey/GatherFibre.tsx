import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { CHROMATID_WIDTH_UM, rng, smoothstep } from "../../shared/journey";
import { cssColor } from "./colors";
import { flight } from "./store";

const segmentsProto = Object.getPrototypeOf(LineGeometry.prototype) as { setPositions(a: number[] | Float32Array): void };
const PER = 1400; // points per chromatid

/** How far chromosome k's fibre has gathered into its packed shape (0 loose, 1 packed) at journey position p. */
export const gatherAt = (p: number) => smoothstep(0.4, 0.95, p);

/**
 * The chromosome's own fibre: loose (as in the nucleus) before it arrives, then gathering into a tight coil on the
 * surface of its two chromatids. Surface opacity follows it, so the banded shape forms from the fibre.
 */
export function GatherFibre({ L, yc, onGather }: { L: number; yc: number; onGather: (m: number) => void }) {
  const r0 = CHROMATID_WIDTH_UM / 2;
  const built = useMemo(() => {
    const rand = rng(1111);
    const packed: number[] = [];
    const turns = L / 0.045;
    for (const side of [-1, 1]) {
      for (let i = 0; i < PER; i++) {
        const t = i / (PER - 1);
        const y = side < 0 ? L / 2 - t * L : -L / 2 + t * L;
        let r = r0 * (1 - 0.5 * Math.exp(-(((y - yc) / (0.045 * L)) ** 2)));
        const e = L / 2 - Math.abs(y);
        if (e < r0) r *= Math.sqrt(Math.max(0, 1 - ((r0 - e) / r0) ** 2));
        const a = t * turns * Math.PI * 2;
        const cx = side * (r0 * 0.92 + 0.045 * Math.abs(y - yc));
        packed.push(cx + Math.cos(a) * r * 1.02, y, Math.sin(a) * r * 1.02);
      }
    }
    const n = packed.length / 3;
    const loose: number[] = [];
    const p = new THREE.Vector3(0, L * 0.3, 0);
    const dir = new THREE.Vector3(0, -1, 0);
    const lim = L * 0.38;
    for (let i = 0; i < n; i++) {
      loose.push(p.x, p.y, p.z);
      dir.x += (rand() - 0.5) * 0.5; dir.y += (rand() - 0.5) * 0.5; dir.z += (rand() - 0.5) * 0.5;
      const d = p.length();
      if (d > lim) dir.addScaledVector(p, -0.4 / d);
      dir.normalize();
      p.addScaledVector(dir, L * 0.006);
    }
    const toSeg = (a: number[]) => {
      const s = new Float32Array((n - 1) * 6);
      for (let i = 0; i < n - 1; i++) s.set(a.slice(i * 3, i * 3 + 6), i * 6);
      return s;
    };
    const geo = new LineGeometry();
    const segL = toSeg(loose), segP = toSeg(packed);
    segmentsProto.setPositions.call(geo, segL);
    return { geo, segL, segP };
  }, [L, yc, r0]);
  const mat = useMemo(() => {
    const m = new LineMaterial({ linewidth: 1.6, color: cssColor("thread-hi"), transparent: true, worldUnits: false });
    m.fog = true; m.blending = THREE.AdditiveBlending; m.userData.base = 1;
    return m;
  }, []);
  const line = useMemo(() => { const l = new Line2(built.geo, mat); l.frustumCulled = false; return l; }, [built, mat]);
  const last = useMemo(() => ({ m: -1 }), []);
  useFrame(() => {
    const m = gatherAt(flight.p);
    // Once packed, the fibre has become the surface: it fades out completely, so both copies look the same.
    mat.userData.base = 1 - smoothstep(0.7, 0.97, m);
    onGather(m);
    if (Math.abs(m - last.m) < 1e-4) return;
    last.m = m;
    const attr = built.geo.getAttribute("instanceStart") as THREE.InterleavedBufferAttribute;
    const arr = attr.data.array as Float32Array;
    const e = m * m * (3 - 2 * m);
    for (let i = 0; i < arr.length; i++) arr[i] = built.segL[i] + (built.segP[i] - built.segL[i]) * e;
    attr.data.needsUpdate = true;
  });
  return <primitive object={line} />;
}
