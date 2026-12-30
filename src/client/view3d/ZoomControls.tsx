import { useEffect, useState } from "react";
import { MinusIcon, PlusIcon, RotateCcwIcon } from "lucide-react";
import { jbtn } from "../journey/Hud";
import { resetZoom, view3d, zoomBy } from "./view3d";
import { ZOOM_STEP } from "./useViewInput";

/** Zoom in, zoom out and Reset view, at the bottom right of every 3D view. */
export function ZoomControls({ onReset, big }: { onReset: () => void; big: boolean }) {
  const [z, setZ] = useState({ t: view3d.target, min: view3d.min, max: view3d.max });
  useEffect(() => {
    const id = setInterval(() => setZ((o) => (o.t === view3d.target && o.min === view3d.min && o.max === view3d.max ? o : { t: view3d.target, min: view3d.min, max: view3d.max })), 150);
    return () => clearInterval(id);
  }, []);
  const btn = `${jbtn} ${big ? "min-h-12 min-w-12" : "min-w-10"} px-2`;
  return (
    <div className="absolute bottom-3 right-3 z-30 flex items-center gap-1.5" role="group" aria-label="Zoom" data-testid="zoom-controls">
      <button className={btn} onClick={() => zoomBy(ZOOM_STEP)} disabled={z.t >= z.max - 1e-3} aria-label="Zoom in" title="Zoom in (+)" data-testid="zoom-in"><PlusIcon size={18} aria-hidden="true" /></button>
      <button className={btn} onClick={() => zoomBy(1 / ZOOM_STEP)} disabled={z.t <= z.min + 1e-3} aria-label="Zoom out" title="Zoom out (-)" data-testid="zoom-out"><MinusIcon size={18} aria-hidden="true" /></button>
      <button className={`${jbtn} ${big ? "min-h-12" : ""}`} onClick={() => { resetZoom(); onReset(); }} title="Reset view (0)" data-testid="zoom-reset"><RotateCcwIcon size={16} aria-hidden="true" /> Reset view</button>
    </div>
  );
}
