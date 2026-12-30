import { Canvas } from "@react-three/fiber";
import type { Genome } from "../../shared/genome";
import { cssColor } from "../journey/colors";
import { NucleusBody } from "../journey/NucleusLevel";

/** Home's background: the nucleus threads, turning slowly (still in calm motion), behind a soft dark veil. */
export function HomeBackdrop({ genome }: { genome: Genome }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true" data-testid="home-backdrop">
      <Canvas dpr={[1, 1.25]} camera={{ position: [0, 0, 10], fov: 55, near: 0.05, far: 120 }} gl={{ antialias: true }}>
        <color attach="background" args={[cssColor("fog")]} />
        <fog attach="fog" args={[cssColor("fog"), 5, 30]} />
        <hemisphereLight args={[cssColor("sky"), cssColor("ground"), 0.9]} />
        <directionalLight position={[5, 7, 9]} intensity={1.4} color={cssColor("light")} />
        <group scale={3.6}><NucleusBody genome={genome} chr="11" spin /></group>
      </Canvas>
      <div className="home-veil absolute inset-0" />
    </div>
  );
}
