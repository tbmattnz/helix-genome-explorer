import { useMemo, useRef } from "react";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Line2 } from "three/addons/lines/Line2.js";
import { LineGeometry } from "three/addons/lines/LineGeometry.js";
import { LineMaterial } from "three/addons/lines/LineMaterial.js";
import type { Genome } from "../../shared/genome";
import { rng, smoothstep } from "../../shared/journey";
import { cssColor } from "./colors";
import { flight, useJourney } from "./store";
import { Level, type V3 } from "./Level";

const R = 3; // nucleus radius in micrometres (about 6 across)
const TERRITORY_COLOURS = 8;
export const FOCUS_CENTRE: V3 = [0.55, 0.15, 0.6];

type Fibre = { pts: number[]; colour: THREE.Color; focus: boolean };

/** One smooth fibre wandering inside its own region (a chromosome territory), with no corners. */
function fibre(rand: () => number, c: V3, rT: number, ctrl: number): number[] {
  const pts: THREE.Vector3[] = [];
  const p = new THREE.Vector3(c[0] + (rand() - 0.5) * rT, c[1] + (rand() - 0.5) * rT, c[2] + (rand() - 0.5) * rT);
  const dir = new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize();
  const centre = new THREE.Vector3(...c);
  const step = rT * 0.16;
  for (let i = 0; i < ctrl; i++) {
    pts.push(p.clone());
    dir.x += (rand() - 0.5) * 0.9; dir.y += (rand() - 0.5) * 0.9; dir.z += (rand() - 0.5) * 0.9;
    const off = p.clone().sub(centre);
    const d = off.length();
    if (d > rT * 0.7) dir.addScaledVector(off, -(d - rT * 0.7) / (rT * 0.3) * 1.2 / Math.max(d, 1e-6));
    dir.normalize();
    p.addScaledVector(dir, step);
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const out: number[] = [];
  for (const v of curve.getPoints(ctrl * 7)) out.push(v.x, v.y, v.z);
  return out;
}

/** 46 chromosomes: two copies of each of 1 to 22, plus X and Y, each a fine fibre in its own region. */
function buildFibres(genome: Genome, chr: string) {
  const rand = rng(46);
  const list = genome.chromosomes;
  const maxLen = Math.max(...list.map((c) => c.lengthBp));
  const centres: { c: V3; r: number }[] = [];
  const fibres: Fibre[] = [];
  let focusPt: V3 = FOCUS_CENTRE;
  const place = (rT: number): V3 => {
    let best: V3 = [0, 0, 0], bestGap = -Infinity;
    for (let tries = 0; tries < 60; tries++) {
      const v: V3 = [(rand() * 2 - 1) * 2.5, (rand() * 2 - 1) * 2.5, (rand() * 2 - 1) * 2.5];
      if (Math.hypot(...v) + rT > R * 0.92) continue;
      const gap = Math.min(9, ...centres.map((o) => Math.hypot(v[0] - o.c[0], v[1] - o.c[1], v[2] - o.c[2]) - o.r - rT));
      if (gap > bestGap) { best = v; bestGap = gap; }
      if (gap > 0.05) break;
    }
    return best;
  };
  list.forEach((c, idx) => {
    const copies = c.name === "X" || c.name === "Y" ? 1 : 2;
    const f = c.lengthBp / maxLen;
    const rT = 0.38 + 0.42 * Math.cbrt(f);
    const colour = cssColor(`territory-${(idx % TERRITORY_COLOURS) + 1}`);
    for (let k = 0; k < copies; k++) {
      const isFocus = c.name === chr;
      const centre = isFocus && k === 0 ? FOCUS_CENTRE : place(rT);
      centres.push({ c: centre, r: rT });
      const pts = fibre(rand, centre, rT, Math.round(50 + 110 * f));
      fibres.push({ pts, colour, focus: isFocus });
      if (isFocus && k === 0) focusPt = centre;
    }
  });
  return { fibres, focus: focusPt };
}

// LineGeometry draws one polyline; its parent class takes separate segments, so every fibre fits in one draw call.
const segmentsProto = Object.getPrototypeOf(LineGeometry.prototype) as { setPositions(a: number[]): void; setColors(a: number[]): void };
function segments(fibres: Fibre[], tint: (f: Fibre, t: number) => THREE.Color) {
  const pos: number[] = [], col: number[] = [];
  for (const f of fibres) {
    const n = f.pts.length / 3;
    for (let i = 0; i < n - 1; i++) {
      pos.push(f.pts[i * 3], f.pts[i * 3 + 1], f.pts[i * 3 + 2], f.pts[i * 3 + 3], f.pts[i * 3 + 4], f.pts[i * 3 + 5]);
      const a = tint(f, i / n), b = tint(f, (i + 1) / n);
      col.push(a.r, a.g, a.b, b.r, b.g, b.b);
    }
  }
  const geo = new LineGeometry();
  segmentsProto.setPositions.call(geo, pos);
  segmentsProto.setColors.call(geo, col);
  return geo;
}

/** Line widths in screen pixels: the focus chromosome is twice as thick as the others, with a faint glow just round it. */
export const FIBRE_PX = 1.25, FOCUS_PX = 2.5, GLOW_PX = 6;

/**
 * The nucleus threads on their own (no journey level round them): used by the journey's first stop, by the Home
 * screen's moving background (spin) and by its picture of the story.
 */
export function NucleusBody({ genome, chr, spin = false }: { genome: Genome; chr: string; spin?: boolean }) {
  const built = useMemo(() => {
    const { fibres, focus } = buildFibres(genome, chr);
    const rest = fibres.filter((f) => !f.focus);
    const hi = fibres.filter((f) => f.focus);
    const shade = new THREE.Color();
    const restGeo = segments(rest, (f, t) => shade.copy(f.colour).multiplyScalar(0.8 + 0.35 * Math.sin(t * 40)));
    const hiColour = cssColor("thread-hi");
    return { restGeo, hiGeo: segments(hi, () => hiColour), focus };
  }, [genome, chr]);

  const mats = useMemo(() => {
    const rest = new LineMaterial({ linewidth: FIBRE_PX, vertexColors: true, transparent: true, worldUnits: false });
    rest.fog = true; rest.userData.base = 0.85;
    // Drawn with normal blending (not added light), so overlapping segment ends never show as bright dots.
    const core = new LineMaterial({ linewidth: FOCUS_PX, vertexColors: true, transparent: true, worldUnits: false });
    core.fog = true; core.userData.base = 1;
    const glow = new LineMaterial({ linewidth: GLOW_PX, color: cssColor("thread-glow").getHex(), transparent: true, worldUnits: false, depthWrite: false });
    glow.depthFunc = THREE.LessDepth;
    glow.fog = true; glow.userData.base = 0.14; glow.userData.rest = 0.14; glow.userData.keepDepth = true;
    const env = new THREE.MeshStandardMaterial({ color: cssColor("envelope"), side: THREE.BackSide, roughness: 0.9, metalness: 0 });
    env.userData.base = 0.3;
    // Opacities for use without a journey level (which otherwise sets them every frame).
    for (const m of [rest, core, glow, env]) { m.transparent = true; m.opacity = m.userData.base as number; }
    glow.depthWrite = false; env.depthWrite = false;
    return { rest, core, glow, env };
  }, []);

  const restLine = useMemo(() => new Line2(built.restGeo, mats.rest), [built, mats]);
  const glowLine = useMemo(() => { const l = new Line2(built.hiGeo, mats.glow); l.renderOrder = 2; return l; }, [built, mats]);
  const coreLine = useMemo(() => { const l = new Line2(built.hiGeo, mats.core); l.renderOrder = 3; return l; }, [built, mats]);
  const drift = useRef<THREE.Group>(null!);
  const calm = useJourney((s) => s.calm);

  useFrame((state) => {
    const g = drift.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const amp = calm ? 0 : spin ? 1 : 1 - smoothstep(0, 0.3, flight.p);
    g.rotation.set(Math.sin(t * 0.037) * 0.018 * amp, Math.sin(t * 0.05) * 0.03 * amp + (spin && !calm ? t * 0.012 : 0), 0);
    const pulse = calm ? 1 : 0.88 + 0.12 * Math.sin(t * 0.8);
    mats.glow.userData.base = (mats.glow.userData.rest as number) * pulse;
    if (spin) mats.glow.opacity = mats.glow.userData.base as number;
  });

  return (
    <>
      <group ref={drift}>
        <primitive object={restLine} />
        <primitive object={glowLine} />
        <primitive object={coreLine} />
      </group>
      <mesh material={mats.env}><sphereGeometry args={[R, 64, 40]} /></mesh>
    </>
  );
}

export function NucleusLevel({ genome, chr }: { genome: Genome; chr: string }) {
  const focusPt = useMemo(() => buildFibres(genome, chr).focus, [genome, chr]);
  const built = { focus: focusPt };
  const stop = useJourney((s) => s.hud.stop);
  const started = useJourney((s) => s.started);
  return (
    <Level k={0} rest={3.6} centre={[0, 0, 0]} focus={built.focus}>
      <NucleusBody genome={genome} chr={chr} />
      {stop === 0 && started ? (
        <Html position={[built.focus[0] + 0.45, built.focus[1] + 0.75, built.focus[2]]} className="j-label" zIndexRange={[20, 0]}>
          <span data-testid="label-focus-chromosome">Chromosome {chr}, two copies</span>
        </Html>
      ) : null}
    </Level>
  );
}
