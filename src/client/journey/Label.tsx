import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import type { ComponentProps } from "react";

/**
 * A text label in the 3D scene. Html sets itself up again when the canvas connects its events, and the
 * first set-up then wipes the second one's words. So labels wait until the canvas is connected.
 */
export function Label(props: ComponentProps<typeof Html>) {
  const connected = useThree((s) => Boolean(s.events.connected));
  return connected ? <Html {...props} /> : null;
}
