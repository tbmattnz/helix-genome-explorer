import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { BDNA, type HelixLetter } from "../../shared/journey";
import { HELIX_AXIS_X, HELIX_AXIS_Y, HELIX_SIDE_ANGLE, HelixModel, grooveAngles } from "./HelixModel";
import { flight, useJourney } from "./store";
import { Level, type V3 } from "./Level";

// The double helix arrives lying along the line of flight, just below it (where the DNA leaving the bead runs, so that
// strand grows straight into it). As you arrive it turns to run through the middle of the view, slightly from the side,
// so the coloured letter pairs show between the two backbones. Nothing passes through the camera (at z = 10).
export { HELIX_AXIS_X, HELIX_AXIS_Y };
const CAM_Z = 10, Z0 = -60;
const A = HELIX_SIDE_ANGLE;
const TWIST = (2 * Math.PI) / BDNA.lettersPerTurn;
const MAX_DRIFT = 12;
// Turn the model so the middle of the wide groove faces the student. Arriving, the student is above the axis; at rest,
// beside it (angle pi in the turned frame), at the axis point nearest them.
const PHASE_ARRIVE = Math.atan2(-HELIX_AXIS_Y, -HELIX_AXIS_X) - grooveAngles((CAM_Z - Z0) / BDNA.riseNm).wide;
const NEAR_Z = CAM_Z * Math.cos(A);
const PHASE_REST = Math.PI - grooveAngles((NEAR_Z - Z0) / BDNA.riseNm).wide;
const wrap = (x: number) => x - 2 * Math.PI * Math.round(x / (2 * Math.PI));
/** How far through the turn from arriving (1) to rest (0). */
export const arriveT = (p: number) => (p < 3 ? 1 - THREE.MathUtils.smoothstep(p, 2.72, 3) : 0);

/** A spot in the middle of a groove (turned frame), facing the student and a little up, so its label can point at it. */
export function grooveSpot(which: "wide" | "narrow", from: number): V3 {
  const want = Math.PI - 0.75;
  let best: V3 = [0, 1, from], score = -Infinity;
  for (let z = from; z > from - 3.6; z -= 0.02) {
    const a = grooveAngles((z - Z0) / BDNA.riseNm)[which] + PHASE_REST;
    const s = Math.cos(wrap(a - want));
    if (s > score) { score = s; best = [0.92 * Math.cos(a), 0.92 * Math.sin(a), z]; }
  }
  return best;
}
export const GROOVE_SPOTS = { wide: grooveSpot("wide", NEAR_Z - 0.6), narrow: grooveSpot("narrow", NEAR_Z - 4.4) };

/** Stop 4: the helix runs through the middle of the view, turning slowly as a screw along its wide groove. */
export function HelixLevel({ letters }: { letters: HelixLetter[] }) {
  const shown = letters.length >= 20 ? letters : Array.from({ length: 200 }, () => ({ base: "N", pos: 0 }));
  const pose = useRef<THREE.Group>(null!);
  const screw = useRef<THREE.Group>(null!);
  const focus: V3 = [0, 0, 0];
  const spots = useMemo(() => GROOVE_SPOTS, []);
  useFrame((_, dt) => {
    const calm = useJourney.getState().calm;
    const resting = Math.abs(flight.p - 3) < 0.02;
    if (resting && !calm) flight.drift = Math.min(MAX_DRIFT, flight.drift + dt * 0.3);
    else if (!resting) flight.drift = Math.max(0, flight.drift - dt * 6);
    const t = arriveT(flight.p);
    if (pose.current) { pose.current.position.set(HELIX_AXIS_X * t, HELIX_AXIS_Y * t, 0); pose.current.rotation.set(0, A * (1 - t), 0); }
    const phase = PHASE_REST + wrap(PHASE_ARRIVE - PHASE_REST) * t;
    const d = flight.drift;
    if (screw.current) { screw.current.position.z = d; screw.current.rotation.z = phase + (d / BDNA.riseNm) * TWIST; }
  });
  const stop = useJourney((s) => s.hud.stop);
  return (
    <Level k={3} rest={1} centre={[0, 0, 0]} focus={focus}>
      <group ref={pose}>
        <group position={[0, 0, Z0]}>
          <group ref={screw}>
            <HelixModel letters={shown} />
          </group>
        </group>
        {stop === 3 ? (
          <>
            <Html position={spots.wide} className="j-pointer" zIndexRange={[20, 0]}><span data-testid="label-wide-groove">Wide groove</span></Html>
            <Html position={spots.narrow} className="j-pointer" zIndexRange={[20, 0]}><span>Narrow groove</span></Html>
          </>
        ) : null}
      </group>
    </Level>
  );
}

export { LettersLevel } from "./LettersLevel";
