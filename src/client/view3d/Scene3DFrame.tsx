import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { LookHint } from "./LookHint";
import { ZoomControls } from "./ZoomControls";
import { useViewInput } from "./useViewInput";
import { setZoomLimits, snapView, view3d } from "./view3d";

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const YAW = 0.6, PITCH = 0.4;

/**
 * The frame round an experiment's 3D view: drag or the arrow keys turn the view a little round the cells, scroll,
 * pinch or + and - zoom, 0 or Reset view goes back. The first-time hint and the zoom buttons sit on top.
 */
export function Scene3DFrame({ children, big, label }: { children: ReactNode; big: boolean; label: string }) {
  const look0 = useRef({ yaw: 0, pitch: 0 });
  useEffect(() => { setZoomLimits(0.7, 2.5); snapView(); }, []);
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowLeft") view3d.yaw = clamp(view3d.yaw + 0.06, -YAW, YAW);
    else if (e.key === "ArrowRight") view3d.yaw = clamp(view3d.yaw - 0.06, -YAW, YAW);
    else if (e.key === "ArrowUp") view3d.pitch = clamp(view3d.pitch - 0.05, -PITCH, PITCH);
    else if (e.key === "ArrowDown") view3d.pitch = clamp(view3d.pitch + 0.05, -PITCH, PITCH);
    else return false;
    return true;
  };
  const input = useViewInput({
    onDragStart: () => { look0.current = { yaw: view3d.yaw, pitch: view3d.pitch }; },
    onDrag: (dx, dy) => { view3d.yaw = clamp(look0.current.yaw - dx * 0.004, -YAW, YAW); view3d.pitch = clamp(look0.current.pitch + dy * 0.003, -PITCH, PITCH); },
    onKey, onReset: () => undefined,
  });
  return (
    <div ref={input.ref} {...input.handlers} tabIndex={0} role="group" aria-label={`${label} Drag or use the arrow keys to look around. Scroll, pinch, or the plus and minus keys zoom; 0 resets the view.`}
      className="absolute inset-0 touch-none" data-testid="scene-frame">
      {children}
      <LookHint big={big} />
      <ZoomControls onReset={() => undefined} big={big} />
    </div>
  );
}
