import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import { CELL_STOP, HB_STOP, LAST_STOP, rng, smoothstep } from "../../shared/journey";
import { cssColor, cssValue } from "./colors";
import { flight, useJourney } from "./store";

// The space around the student at every stop: fine fibres in haze that stream past as you fly, so every stop feels
// like the same place at a different size. Two copies of the field tile along the flight so it never runs out.
const LEN = 70;
const PER_STOP = 52;
const segmentsProto = Object.getPrototypeOf(LineGeometry.prototype) as { setPositions(a: number[]): void; setColors(a: number[]): void };

function buildField() {
  const rand = rng(2718);
  const pos: number[] = [], col: number[] = [];
  for (let f = 0; f < 110; f++) {
    const a = rand() * Math.PI * 2;
    const r = 3.2 + rand() * 13;
    const p = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.8, -rand() * LEN);
    const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
    const ctrl: THREE.Vector3[] = [];
    for (let i = 0; i < 26; i++) {
      ctrl.push(p.clone());
      dir.x += (rand() - 0.5) * 0.7; dir.y += (rand() - 0.5) * 0.7; dir.z += (rand() - 0.5) * 0.7;
      const rr = Math.hypot(p.x, p.y);
      if (rr < 3) { dir.x += (p.x / rr) * 0.5; dir.y += (p.y / rr) * 0.5; }
      dir.normalize();
      p.addScaledVector(dir, 0.55);
    }
    const pts = new THREE.CatmullRomCurve3(ctrl, false, "centripetal").getPoints(26 * 6);
    const shade = 0.55 + rand() * 0.45;
    for (let i = 0; i < pts.length - 1; i++) {
      pos.push(pts[i].x, pts[i].y, pts[i].z, pts[i + 1].x, pts[i + 1].y, pts[i + 1].z);
      const s = shade * (0.8 + 0.2 * Math.sin(i * 0.3));
      col.push(s, s, s, s, s, s);
    }
  }
  const geo = new LineGeometry();
  segmentsProto.setPositions.call(geo, pos);
  segmentsProto.setColors.call(geo, col);
  return geo;
}

export function hazeTexture() {
  const cv = document.createElement("canvas");
  cv.width = 8; cv.height = 256;
  const g = cv.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, cssValue("haze-top"));
  grad.addColorStop(0.5, cssValue("haze-mid"));
  grad.addColorStop(1, cssValue("haze-low"));
  g.fillStyle = grad;
  g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft lining of a blood vessel: long pale cells side by side, blurred, so the wall is only a hint behind the cells. */
function vesselTexture() {
  const cv = document.createElement("canvas");
  cv.width = 256; cv.height = 256;
  const g = cv.getContext("2d")!;
  g.fillStyle = cssValue("vessel");
  g.fillRect(0, 0, 256, 256);
  const rand = rng(404);
  g.filter = "blur(6px)";
  for (let i = 0; i < 46; i++) {
    g.fillStyle = cssValue(rand() > 0.5 ? "vessel-light" : "vessel-dark");
    g.globalAlpha = 0.35 + rand() * 0.3;
    g.beginPath();
    g.ellipse(rand() * 256, rand() * 256, 30 + rand() * 26, 8 + rand() * 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 6);
  return t;
}

export function Surround() {
  const geo = useMemo(buildField, []);
  const mat = useMemo(() => {
    const m = new LineMaterial({ linewidth: 1.1, vertexColors: true, transparent: true, worldUnits: false, opacity: 0.55 });
    m.fog = true; m.depthWrite = false;
    return m;
  }, []);
  const lines = useMemo(() => [new Line2(geo, mat), new Line2(geo, mat)], [geo, mat]);
  const tints = useMemo(() => Array.from({ length: LAST_STOP + 1 }, (_, i) => cssColor(`surround-${i}`)), []);
  const haze = useMemo(() => new THREE.MeshBasicMaterial({ map: hazeTexture(), side: THREE.BackSide, fog: false, depthWrite: false }), []);
  const vessel = useMemo(() => new THREE.MeshStandardMaterial({ map: vesselTexture(), side: THREE.BackSide, roughness: 0.9, transparent: true, opacity: 0, depthWrite: false }), []);
  const vesselRef = useRef<THREE.Mesh>(null!);
  const drift = useRef(0);
  useFrame((_, dt) => {
    // Red blood cells have no nucleus, so no DNA fibres at Haemoglobin and Red blood cell: only haze there,
    // and at Red blood cell a hint of the blood vessel's wall.
    const fibres = 1 - smoothstep(HB_STOP - 0.8, HB_STOP - 0.25, flight.p);
    mat.opacity = 0.55 * fibres;
    lines[0].visible = lines[1].visible = fibres > 0.01;
    vessel.opacity = 0.7 * smoothstep(CELL_STOP - 0.6, CELL_STOP - 0.1, flight.p);
    vesselRef.current.visible = vessel.opacity > 0.01;
    if (!useJourney.getState().calm && vessel.map) vessel.map.offset.x += Math.min(dt, 0.1) * 0.004;
    if (!useJourney.getState().calm) drift.current += Math.min(dt, 0.1) * 0.35;
    const off = (((flight.p * PER_STOP + drift.current) % LEN) + LEN) % LEN;
    lines[0].position.z = off;
    lines[1].position.z = off - LEN;
    const k = Math.max(0, Math.min(LAST_STOP, flight.p));
    const i = Math.min(LAST_STOP - 1, Math.floor(k));
    mat.color.copy(tints[i]).lerp(tints[i + 1], k - i);
  });
  return (
    <group>
      <mesh material={haze} renderOrder={-10}><sphereGeometry args={[150, 32, 16]} /></mesh>
      <mesh ref={vesselRef} material={vessel} position={[0, 0, -4]} rotation={[0, 0, Math.PI / 2]} renderOrder={-5} visible={false}>
        <cylinderGeometry args={[26, 26, 160, 48, 1, true]} />
      </mesh>
      <primitive object={lines[0]} />
      <primitive object={lines[1]} />
    </group>
  );
}
