import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useJourney } from "../journey/store";
import { view3d } from "./view3d";

/**
 * Zoom by narrowing the camera's field of view: the camera never moves, so it can never pass through anything,
 * labels stay pinned to their points, and the stop never changes. Calm motion zooms in steps without easing.
 */
export function ZoomFov({ base }: { base: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useFrame((_, dt) => {
    const calm = useJourney.getState().calm;
    const k = calm ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 9);
    view3d.zoom += (view3d.target - view3d.zoom) * k;
    if (Math.abs(view3d.zoom - view3d.target) < 1e-4) view3d.zoom = view3d.target;
    const fov = base / view3d.zoom;
    if (Math.abs(camera.fov - fov) > 1e-4) { camera.fov = fov; camera.updateProjectionMatrix(); }
  });
  return null;
}
