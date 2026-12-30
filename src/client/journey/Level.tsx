import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { levelState } from "../../shared/journey";
import { flight } from "./store";

export type V3 = [number, number, number];

/**
 * One depth of the journey. At rest the level's centre sits in front of the camera; flying on, it grows past you
 * around its focus point (where the next level waits), and the next level grows out of that point.
 */
export function Level({ k, rest, centre, focus, children }: { k: number; rest: number; centre: V3; focus: V3 | { current: V3 }; children: ReactNode }) {
  const g = useRef<THREE.Group>(null!);
  useFrame(() => {
    const grp = g.current;
    if (!grp) return;
    const st = levelState(flight.p, k);
    if (!st || st.opacity < 0.002) { grp.visible = false; return; }
    grp.visible = true;
    const s = rest * st.scale;
    const f = Array.isArray(focus) ? focus : focus.current;
    const px = centre[0] + (f[0] - centre[0]) * st.pivot;
    const py = centre[1] + (f[1] - centre[1]) * st.pivot;
    const pz = centre[2] + (f[2] - centre[2]) * st.pivot;
    grp.scale.setScalar(s);
    grp.position.set(-px * s, -py * s, -pz * s);
    grp.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (!m) return;
      for (const mat of Array.isArray(m) ? m : [m]) {
        const base = (mat.userData.base as number | undefined) ?? 1;
        mat.transparent = true;
        mat.opacity = base * st.opacity;
        if (!mat.userData.keepDepth) mat.depthWrite = base >= 1 && st.opacity > 0.97;
      }
    });
  });
  return <group ref={g} visible={false}>{children}</group>;
}

/** True while the journey rests at (or very near) this stop: labels show only then. */
export const atStop = (stop: number, k: number) => stop === k;
