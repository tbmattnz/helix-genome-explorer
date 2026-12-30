// The 3D view's zoom and look-around for every scene (story, both experiments), outside React so it can change
// every frame. The journey keeps its own look-around in flight.yaw / flight.pitch; the experiments use yaw and pitch here.
export const view3d = {
  zoom: 1,
  target: 1,
  min: 0.7,
  max: 2.5,
  yaw: 0,
  pitch: 0,
};

const used = new Set<() => void>();
let usedOnce = false;
/** Someone dragged, zoomed or used the look or zoom keys: the hint can go. */
export function markLookUsed() {
  if (usedOnce) return;
  usedOnce = true;
  used.forEach((f) => f());
}
export function onLookUsed(f: () => void) {
  used.add(f);
  return () => { used.delete(f); };
}
export const lookUsed = () => usedOnce;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function setZoomLimits(min: number, max: number) {
  view3d.min = min; view3d.max = max;
  view3d.target = clamp(view3d.target, min, max);
}
export function zoomBy(f: number) {
  view3d.target = clamp(view3d.target * f, view3d.min, view3d.max);
  markLookUsed();
}
/** Back to the scene's own view: no zoom, looking straight ahead. */
export function resetZoom() { view3d.target = 1; view3d.yaw = 0; view3d.pitch = 0; }
/** A new stop or a new scene: start at its own view straight away. */
export function snapView() { view3d.target = 1; view3d.zoom = 1; view3d.yaw = 0; view3d.pitch = 0; }
