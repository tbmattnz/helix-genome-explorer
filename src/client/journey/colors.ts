import * as THREE from "three";

// 3D colours come from the named CSS variables in styles.css (:root --j-*), never from code.
const cache = new Map<string, THREE.Color>();
export function cssColor(name: string): THREE.Color {
  const hit = cache.get(name);
  if (hit) return hit;
  const v = getComputedStyle(document.documentElement).getPropertyValue(`--j-${name}`).trim();
  const c = new THREE.Color(v || "gray");
  cache.set(name, c);
  return c;
}
export const cssValue = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--j-${name}`).trim();
/** A soft round glow (white in the middle, fading to nothing at the edge), tinted by the material colour. */
let glow: THREE.CanvasTexture | null = null;
export function glowTexture() {
  if (glow) return glow;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 128;
  const g = cv.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.6, "rgba(255,255,255,0.12)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  glow = new THREE.CanvasTexture(cv);
  return glow;
}
export const baseColor = (b: string) => cssColor(`base-${"ACGT".includes(b) ? b.toLowerCase() : "n"}`);
