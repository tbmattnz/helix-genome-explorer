import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { countPairs, PAIRS_HBB, type Allele, type Child, type Pair } from "../../../shared/inheritance";
import { cssColor, cssValue, glowTexture } from "../../journey/colors";
import { useJourney } from "../../journey/store";
import { Haze, membraneMaterial, type Inset } from "../ExperimentScene";
import { fitView } from "../useCardInset";
import { barHeight, BOX, CHILD_R, COLUMN_BASE, COLUMN_X, GAMETE_R, MEET, PARENT_AT, PARENT_R, childMoment, gameteAt, lettersOf, nameAt } from "./layout";
import { finished, reached, useInheritance } from "./store";
import { view3d } from "../../view3d/view3d";
import { ZoomFov } from "../../view3d/ZoomFov";

// The Inheritance experiment in 3D, in the same hazy world as the flight. Two large soft parent cells, each with its
// two versions of HBB; below each, the two kinds of egg or sperm cell it can make, one version each. For every child,
// the egg or sperm cell chosen by chance lights up, a copy drifts to the middle, the two join, and the child's pair of
// letters appears. The children gather in three columns: AA, AS and SS.
const FOV = 40;

const tex = new Map<string, THREE.CanvasTexture>();
/** A letter (or pair of letters) in its colour on a dark tile: A and S differ in shape and colour. */
function letterTile(text: string) {
  const hit = tex.get(text);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = 128 * text.length; cv.height = 128;
  const g = cv.getContext("2d")!;
  g.font = "700 96px ui-monospace, Menlo, Consolas, monospace";
  g.textAlign = "center"; g.textBaseline = "middle";
  [...text].forEach((ch, i) => { g.fillStyle = cssValue(ch === "A" ? "allele-a" : "allele-s"); g.fillText(ch, 64 + i * 128, 70); });
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  tex.set(text, t);
  return t;
}
/** A name drawn in the scene itself (so it always shows, with its cell): light text on a dark tile. */
function nameTile(text: string) {
  const key = `name:${text}`;
  const hit = tex.get(key);
  if (hit) return hit;
  const cv = document.createElement("canvas");
  cv.width = 512; cv.height = 128;
  const g = cv.getContext("2d")!;
  g.fillStyle = cssValue("name-tile");
  g.strokeStyle = cssValue("name-edge");
  g.lineWidth = 4;
  g.beginPath(); g.roundRect(60, 14, 392, 100, 16); g.fill(); g.stroke();
  g.fillStyle = cssValue("name-ink");
  g.font = "700 64px system-ui, 'Segoe UI', Arial, sans-serif";
  g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  tex.set(key, t);
  return t;
}
function ParentName({ i }: { i: 0 | 1 }) {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: nameTile(`Parent ${i + 1}`), transparent: true, depthTest: false, toneMapped: false, fog: false }), [i]);
  const [x, y] = nameAt(i);
  return <sprite material={mat} position={[x, y, 0]} scale={[1.6, 0.4, 1]} renderOrder={8} />;
}

const mats = new Map<string, THREE.SpriteMaterial>();
const newSprite = (text: string) => new THREE.SpriteMaterial({ map: letterTile(text), transparent: true, depthTest: false, toneMapped: false });
/** Shared, never changed: one per text. */
const spriteMat = (text: string) => { let m = mats.get(text); if (!m) { m = newSprite(text); mats.set(text, m); } return m; };

function Cell({ at, r, letters, glow = 0, size }: { at: [number, number]; r: number; letters: string; glow?: number; size: number }) {
  const mat = useMemo(membraneMaterial, []);
  const halo = useMemo(() => new THREE.SpriteMaterial({ map: glowTexture(), color: cssColor("marker"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }), []);
  const letter = useMemo(() => spriteMat(letters), [letters]);
  halo.opacity = 0.75 * glow;
  return (
    <group position={[at[0], at[1], 0]}>
      <mesh material={mat} renderOrder={3}><sphereGeometry args={[r, 40, 28]} /></mesh>
      <sprite material={halo} scale={[r * 3.2, r * 3.2, 1]} renderOrder={2} />
      <sprite material={letter} scale={[size * letters.length, size, 1]} renderOrder={6} />
    </group>
  );
}

/** Moving cells for the current moment (driven every frame, outside React). */
function Moving() {
  const g1 = useRef<THREE.Group>(null!), g2 = useRef<THREE.Group>(null!), child = useRef<THREE.Group>(null!);
  const mats = useMemo(() => ({ m1: membraneMaterial(), m2: membraneMaterial(), mc: membraneMaterial() }), []);
  const own = useMemo(() => ({ l1: newSprite("A"), l2: newSprite("A"), lc: newSprite("AA") }), []);
  const latch = useRef<{ i: number; c: Child | null; t0: number }>({ i: -1, c: null, t0: 0 });
  const lit = useRef<(THREE.SpriteMaterial | null)[]>([]);
  useFrame((st) => {
    const s = useInheritance.getState();
    const n = reached(s), done = finished(s);
    let c: Child | null = null, u = 0;
    if (s.started && !done && s.children.length) {
      if (s.size === 4) { c = s.children[n]; u = s.pos - n; if (useJourney.getState().calm) u = 0.95; }
      else {
        // A big run: one pair at a time drifts in quickly, showing a child the run has just reached.
        const time = st.clock.elapsedTime, period = useJourney.getState().calm ? 0.9 : 0.55;
        if (latch.current.c === null || time - latch.current.t0 >= period) latch.current = { i: n, c: s.children[n] ?? null, t0: time };
        c = latch.current.c; u = 0.3 + 0.7 * Math.min(1, (time - latch.current.t0) / period);
      }
    }
    const show = !!c;
    g1.current.visible = g2.current.visible = child.current.visible = show;
    if (!c) { lit.current.forEach((m) => m && (m.opacity = 0)); return; }
    const m = childMoment(c, u);
    g1.current.position.set(m.p1[0], m.p1[1], 0.3); g2.current.position.set(m.p2[0], m.p2[1], 0.3);
    g1.current.visible = g2.current.visible = m.join < 0.98 && m.pick > 0.3;
    const sc = 1 - 0.4 * m.join;
    g1.current.scale.setScalar(sc); g2.current.scale.setScalar(sc);
    own.l1.map = letterTile(c.a1); own.l2.map = letterTile(c.a2);
    child.current.visible = m.join > 0.02;
    child.current.scale.setScalar(0.6 + 0.4 * m.join);
    own.lc.map = letterTile(c.pair);
    own.lc.opacity = m.join;
    // Light up the two egg or sperm cells chosen by chance.
    lit.current.forEach((mat, k) => { if (!mat) return; const parent = k < 2 ? 0 : 1, which = k % 2; mat.opacity = 0.8 * m.pick * ((parent === 0 ? c!.from1 : c!.from2) === which ? 1 : 0); });
  });
  const halo = (k: number) => {
    const [x, y] = gameteAt(k < 2 ? 0 : 1, (k % 2) as 0 | 1);
    return <sprite key={k} position={[x, y, -0.05]} scale={[GAMETE_R * 3.4, GAMETE_R * 3.4, 1]} renderOrder={2}
      material={(lit.current[k] ??= new THREE.SpriteMaterial({ map: glowTexture(), color: cssColor("marker"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }))} />;
  };
  return (
    <group>
      {[0, 1, 2, 3].map(halo)}
      <group ref={g1} visible={false}><mesh material={mats.m1} renderOrder={4}><sphereGeometry args={[GAMETE_R, 32, 22]} /></mesh><sprite material={own.l1} scale={[0.42, 0.42, 1]} renderOrder={7} /></group>
      <group ref={g2} visible={false}><mesh material={mats.m2} renderOrder={4}><sphereGeometry args={[GAMETE_R, 32, 22]} /></mesh><sprite material={own.l2} scale={[0.42, 0.42, 1]} renderOrder={7} /></group>
      <group ref={child} position={[MEET[0], MEET[1], 0]} visible={false}><mesh material={mats.mc} renderOrder={4}><sphereGeometry args={[CHILD_R, 36, 26]} /></mesh><sprite material={own.lc} scale={[1.0, 0.5, 1]} renderOrder={7} /></group>
    </group>
  );
}

// Every name and number in this scene is drawn in the scene itself, like the parent names. Page-layer labels over
// the 3D view were the ones that went missing (Parent 1 before, the AA pile name after), all on the left half of the
// view where the cards and the key sit; drawn in the scene, they always show with what they name.
function PileName({ text, position }: { text: string; position: [number, number, number] }) {
  const mat = useMemo(() => new THREE.SpriteMaterial({ map: nameTile(text), transparent: true, depthTest: false, toneMapped: false, fog: false }), [text]);
  return <sprite material={mat} position={position} scale={[1.3, 0.325, 1]} renderOrder={8} />;
}
/** A number that changes during a run: one small canvas, redrawn only when the number changes. */
function CountLabel({ value, position }: { value: string; position: [number, number, number] }) {
  const t = useMemo(() => {
    const cv = document.createElement("canvas");
    cv.width = 256; cv.height = 64;
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return { cv, tex, mat: new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false, fog: false }) };
  }, []);
  useEffect(() => {
    const g = t.cv.getContext("2d")!;
    g.clearRect(0, 0, 256, 64);
    g.fillStyle = cssValue("name-ink");
    g.font = "700 46px system-ui, 'Segoe UI', Arial, sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(value, 128, 34);
    t.tex.needsUpdate = true;
  }, [value, t]);
  return <sprite material={t.mat} position={position} scale={[1.0, 0.25, 1]} renderOrder={8} />;
}

/** The three columns: the 4 children as small cells, or bars for 100 and 1,000. Counts above them. */
function Columns() {
  const s = useInheritance();
  const n = reached(s);
  const counts = countPairs(s.children, n);
  const big = s.size !== 4;
  const barMats = useMemo(() => ({ AA: new THREE.MeshStandardMaterial({ color: cssColor("allele-a"), roughness: 0.5 }), AS: new THREE.MeshStandardMaterial({ color: cssColor("cell-rim"), roughness: 0.5 }), SS: new THREE.MeshStandardMaterial({ color: cssColor("allele-s"), roughness: 0.5 }) }), []);
  const mini = useMemo(membraneMaterial, []);
  return (
    <group>
      {PAIRS_HBB.map((p: Pair) => {
        const x = COLUMN_X[p];
        const h = big ? barHeight(counts, p, s.parents) : 0;
        return (
          <group key={p}>
            {big ? (h > 0.001 ? <mesh position={[x, COLUMN_BASE + h / 2, 0]} material={barMats[p]}><boxGeometry args={[0.8, h, 0.5]} /></mesh> : null)
              : Array.from({ length: counts[p] }, (_, k) => (
                <group key={k} position={[x, COLUMN_BASE + 0.3 + k * 0.56, 0]}>
                  <mesh material={mini} renderOrder={3}><sphereGeometry args={[0.25, 24, 16]} /></mesh>
                  <sprite material={spriteMat(p)} scale={[0.4, 0.2, 1]} renderOrder={6} />
                </group>
              ))}
            <mesh position={[x, COLUMN_BASE - 0.02, 0]} material={barMats.AS}><boxGeometry args={[1.2, 0.03, 0.03]} /></mesh>
            <PileName text={p} position={[x, COLUMN_BASE - 0.3, 0]} />
            <CountLabel value={counts[p].toLocaleString("en-AU")} position={[x, COLUMN_BASE + (big ? h : counts[p] * 0.56) + 0.25, 0]} />
          </group>
        );
      })}
    </group>
  );
}

/** The parents, their egg or sperm cells and the children's columns (also used for Home's picture). */
export function InheritWorld({ inset }: { inset: Inset }) {
  return <World inset={inset} />;
}

function World({ inset }: { inset: Inset }) {
  const parents = useInheritance((s) => s.parents);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const rig = useRef({ x: 0, y: 0, dist: 8, ready: false });
  useFrame((st, dt) => {
    const calm = useJourney.getState().calm;
    const v = fitView({ x0: BOX.x0, x1: BOX.x1, y0: BOX.y0, y1: BOX.y1 }, inset, size.width / Math.max(1, size.height), FOV, 5);
    const r = rig.current, k = r.ready ? 1 - Math.exp(-Math.min(dt, 0.1) * 1.4) : 1;
    r.ready = true;
    r.x += (v.x - r.x) * k; r.y += (v.y - r.y) * k; r.dist += (v.dist - r.dist) * k;
    const time = st.clock.elapsedTime;
    const yaw = (calm ? 0 : Math.sin(time * 0.06) * 0.05) + view3d.yaw, pitch = (calm ? 0 : Math.sin(time * 0.045) * 0.025) + view3d.pitch;
    camera.position.set(r.x + Math.sin(yaw) * r.dist, r.y + Math.sin(pitch) * r.dist, Math.cos(yaw) * r.dist);
    camera.lookAt(r.x, r.y, 0);
  });
  return (
    <group>
      {([0, 1] as const).map((i) => (
        <group key={i}>
          <Cell at={PARENT_AT[i]} r={PARENT_R} letters={parents[i]} size={0.62} />
          <ParentName i={i} />
          {lettersOf(parents[i]).map((a: Allele, k) => <Cell key={k} at={gameteAt(i, k as 0 | 1)} r={GAMETE_R} letters={a} size={0.42} />)}
        </group>
      ))}
      <Moving />
      <Columns />
    </group>
  );
}

export function InheritScene({ inset }: { inset: Inset }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 8], fov: FOV, near: 0.1, far: 300 }} gl={{ antialias: true }} data-testid="inherit-canvas">
      <color attach="background" args={[cssColor("fog")]} />
      <fog attach="fog" args={[cssColor("fog"), 10, 40]} />
      <hemisphereLight args={[cssColor("sky"), cssColor("ground"), 1.1]} />
      <directionalLight position={[3, 5, 8]} intensity={1.3} color={cssColor("light")} />
      <Haze />
      <World inset={inset} />
      <ZoomFov base={FOV} />
    </Canvas>
  );
}
