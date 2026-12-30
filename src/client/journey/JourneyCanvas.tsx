import { useRef } from "react";
import { ZoomFov } from "../view3d/ZoomFov";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import type { Chromosome, Genome } from "../../shared/genome";
import type { HelixLetter, LetterCodon } from "../../shared/journey";
import type { NucModel } from "../../shared/nucleosome";
import { cssColor } from "./colors";
import { flight } from "./store";
import { NucleusLevel } from "./NucleusLevel";
import { ChromosomeLevel } from "./ChromosomeLevel";
import { PackedLevel } from "./PackedLevel";
import { HelixLevel, LettersLevel } from "./HelixLevels";
import { Surround } from "./Surround";
import { ChangeLevel } from "./ChangeLevel";
import type { ChangeView } from "../../shared/sickle";
import type { HbModel } from "../../shared/haemoglobin";
import { HaemoglobinLevel } from "./HaemoglobinLevel";
import { CellLevel } from "./CellLevel";

const perf = { frames: 0, since: 0, fps: 0 };

/** Moves along the journey and points the camera; the only place the flight position changes. */
function Rig() {
  const camera = useThree((s) => s.camera);
  const look = useRef({ yaw: 0, pitch: 0 });
  useFrame((_, raw) => {
    // Looking around eases a little, so Reset view and a new stop turn back smoothly.
    const k = 1 - Math.exp(-Math.min(raw, 0.1) * 14);
    look.current.yaw += (flight.yaw - look.current.yaw) * k;
    look.current.pitch += (flight.pitch - look.current.pitch) * k;
    camera.rotation.set(look.current.pitch, look.current.yaw, 0, "YXZ");
    perf.frames++; perf.since += raw;
    if (perf.since > 1) { perf.fps = perf.frames / perf.since; perf.frames = 0; perf.since = 0; }
  });
  return null;
}

// How far you can see into the haze at each stop (near, far, in screen units): far enough at packed DNA to see
// the fibre's next beads, and along the helix into the distance.
const FOG: [number, number][] = [[5, 30], [5, 30], [12, 80], [8, 55], [6, 45], [6, 40], [7, 40], [9, 40]];

function FogRig() {
  const scene = useThree((s) => s.scene);
  useFrame(() => {
    const f = scene.fog as THREE.Fog | null;
    if (!f) return;
    const k = Math.max(0, Math.min(FOG.length - 1, flight.p));
    const i = Math.min(FOG.length - 2, Math.floor(k)), t = k - i;
    f.near = FOG[i][0] + (FOG[i + 1][0] - FOG[i][0]) * t;
    f.far = FOG[i][1] + (FOG[i + 1][1] - FOG[i][1]) * t;
  });
  return null;
}

function Atmosphere() {
  return (
    <>
      <color attach="background" args={[cssColor("fog")]} />
      <fog attach="fog" args={[cssColor("fog"), 5, 30]} />
      <hemisphereLight args={[cssColor("sky"), cssColor("ground"), 0.9]} />
      <directionalLight position={[5, 7, 9]} intensity={1.5} color={cssColor("light")} />
      <pointLight position={[-6, -3, 6]} intensity={14} distance={30} color={cssColor("rim")} />
      <pointLight position={[3, 2, 4]} intensity={6} distance={18} color={cssColor("light")} />
    </>
  );
}

export type SceneProps = {
  genome: Genome; chromosome: Chromosome | null; gene: string; genePos: { startBp: number; endBp: number } | null;
  stretch: HelixLetter[]; letters: HelixLetter[]; codons: LetterCodon[]; nucleosome: NucModel | null;
  change: ChangeView | null; changeIndex: number | null; haemoglobin: HbModel | null;
};

export function JourneyCanvas(p: SceneProps) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0, 10], fov: 50, near: 0.02, far: 220 }} gl={{ antialias: true, powerPreference: "high-performance" }} data-testid="journey-canvas">
      <Atmosphere />
      <Rig />
      <ZoomFov base={50} />
      <FogRig />
      <Surround />
      <NucleusLevel genome={p.genome} chr={p.chromosome?.name ?? "11"} />
      {p.chromosome ? <ChromosomeLevel c={p.chromosome} gene={p.gene} genePos={p.genePos} /> : null}
      <PackedLevel model={p.nucleosome} />
      <HelixLevel letters={p.stretch} />
      <LettersLevel letters={p.letters} codons={p.codons} gene={p.gene} stretch={p.stretch} focusIndex={p.change ? p.changeIndex : null} />
      {p.change ? <ChangeLevel view={p.change} stretch={p.stretch} /> : null}
      {p.change && p.haemoglobin ? <HaemoglobinLevel model={p.haemoglobin} /> : null}
      {p.change && p.haemoglobin ? <CellLevel /> : null}
    </Canvas>
  );
}
