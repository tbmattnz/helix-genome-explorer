import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import { markLookUsed, resetZoom, view3d, zoomBy } from "./view3d";

const STEP = 1.18;

/**
 * Pointer, wheel and key input for a 3D view: drag to look around, two-finger pinch or the scroll wheel (trackpad
 * pinch arrives as a wheel too) to zoom, + and - keys to zoom, 0 to reset. onDrag gets the movement since the drag
 * began; onReset also puts the view's own look-around back.
 */
export function useViewInput({ onDragStart, onDrag, onKey, onReset }: {
  onDragStart: () => void; onDrag: (dx: number, dy: number) => void; onKey?: (e: KeyboardEvent<HTMLDivElement>) => boolean; onReset: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pinch = useRef<{ d: number; z: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const d = Math.max(-60, Math.min(60, e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY));
      zoomBy(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0025)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const dist = () => { const [a, b] = [...pts.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button, a, input, [role=dialog]")) return;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2) { pinch.current = { d: dist(), z: view3d.target }; drag.current = null; }
    else if (pts.current.size === 1) { drag.current = { x: e.clientX, y: e.clientY }; onDragStart(); }
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pts.current.has(e.pointerId)) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pts.current.size >= 2) {
      view3d.target = Math.max(view3d.min, Math.min(view3d.max, pinch.current.z * (dist() / pinch.current.d)));
      markLookUsed();
    } else if (drag.current) {
      const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
      onDrag(dx, dy);
      if (Math.hypot(dx, dy) > 6) markLookUsed();
    }
  };
  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size < 2) pinch.current = null;
    if (pts.current.size === 0) drag.current = null;
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const k = e.key;
    if (k === "+" || k === "=") zoomBy(STEP);
    else if (k === "-" || k === "_") zoomBy(1 / STEP);
    else if (k === "0") { resetZoom(); onReset(); }
    else if (onKey?.(e)) { if (k.startsWith("Arrow")) markLookUsed(); }
    else return;
    e.preventDefault();
  };
  return { ref, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onKeyDown } };
}

export { STEP as ZOOM_STEP };
