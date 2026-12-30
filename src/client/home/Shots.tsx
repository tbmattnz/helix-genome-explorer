import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import type { Genome } from "../../shared/genome";
import { cssColor } from "../journey/colors";
import { NucleusBody } from "../journey/NucleusLevel";
import { CellModel, Haze } from "../experiment/ExperimentScene";
import { InheritWorld } from "../experiment/inheritance/InheritScene";

// The pictures on Home are taken from each choice's own 3D scene: drawn once in a hidden view when Home first opens,
// kept for this visit, then the hidden view is removed. On a computer without 3D there are no pictures (Home shows
// flat drawings instead).
export type ShotId = "story" | "cell" | "inherit";
const ORDER: ShotId[] = ["story", "cell", "inherit"];
const shots: Partial<Record<ShotId, string>> = {};
let failed = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
let version = 0;

export function useShots() {
  useSyncExternalStore((cb) => { subs.add(cb); return () => { subs.delete(cb); }; }, () => version);
  return { ...shots };
}

function Setup({ id }: { id: ShotId }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  useEffect(() => {
    camera.fov = id === "story" ? 50 : id === "cell" ? 42 : 40;
    camera.updateProjectionMatrix();
    if (id === "story") { camera.position.set(0, 0, 10); camera.lookAt(0, 0, 0); }
  }, [camera, id]);
  return null;
}

function Shooter({ genome }: { genome: Genome }) {
  const gl = useThree((s) => s.gl);
  const [i, setI] = useState(() => ORDER.findIndex((k) => !shots[k]));
  const frames = useRef(0);
  const id = ORDER[i];
  useFrame(() => {
    if (!id) return;
    frames.current++;
    // The canvas holds the previous frame's picture: wait a few frames for the scene to settle.
    if (frames.current < 10) return;
    try { shots[id] = gl.domElement.toDataURL("image/jpeg", 0.82); } catch { failed = true; }
    version++; emit();
    frames.current = 0;
    setI((n) => n + 1);
  });
  if (!id) return null;
  return (
    <>
      <Setup id={id} />
      <color attach="background" args={[cssColor("fog")]} />
      <hemisphereLight args={[cssColor("sky"), cssColor("ground"), 1.1]} />
      <directionalLight position={[3, 5, 8]} intensity={1.4} color={cssColor("light")} />
      {id === "story" ? (
        <>
          <fog attach="fog" args={[cssColor("fog"), 5, 30]} />
          <group scale={3.6}><NucleusBody genome={genome} chr="11" /></group>
        </>
      ) : id === "cell" ? (
        <>
          <fog attach="fog" args={[cssColor("fog"), 9, 40]} />
          <Haze />
          <CellModel kind="mitosis" fixedT={0.72} />
        </>
      ) : (
        <>
          <fog attach="fog" args={[cssColor("fog"), 10, 40]} />
          <Haze />
          <InheritWorld inset={{ left: 0, right: 0, top: 0, bottom: 0 }} />
        </>
      )}
    </>
  );
}

/** A hidden view that draws each picture once, then removes itself. */
export function ShotMaker({ genome, gl }: { genome: Genome; gl: boolean }) {
  const shotsNow = useShots();
  const done = failed || ORDER.every((k) => shotsNow[k]);
  if (!gl || done) return null;
  return (
    <div className="pointer-events-none fixed left-0 top-0 -z-10 h-[360px] w-[640px] opacity-0" aria-hidden="true">
      <Canvas dpr={1} gl={{ preserveDrawingBuffer: true, antialias: true }} camera={{ position: [0, 0, 10], fov: 50, near: 0.05, far: 300 }}>
        <Shooter genome={genome} />
      </Canvas>
    </div>
  );
}
