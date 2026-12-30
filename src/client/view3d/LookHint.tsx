import { useEffect, useState } from "react";
import { useBrowserValue } from "../browserStore";
import { lookUsed, onLookUsed } from "./view3d";

/**
 * Shown the first time someone opens a 3D view on this device; it goes as soon as they drag or zoom (or use the
 * look or zoom keys), and does not come back on this device.
 */
export function LookHint({ big }: { big: boolean }) {
  const [seen, setSeen, { loaded }] = useBrowserValue<boolean>("helix-look-hint", false);
  const [gone, setGone] = useState(lookUsed());
  useEffect(() => onLookUsed(() => { setGone(true); setSeen(true); }), [setSeen]);
  if (!loaded || seen || gone) return null;
  return (
    <p role="status" className={`look-hint pointer-events-none absolute left-1/2 top-3 z-30 -translate-x-1/2 rounded-full border border-j-line-strong bg-j-panel-solid px-4 py-2 text-center text-j-text shadow-xl ${big ? "text-lg" : "text-sm"}`} data-testid="look-hint">
      Drag to look around. Scroll or pinch to zoom.
      <span className="sr-only"> With the keyboard: the arrow keys look around, plus and minus zoom, and 0 resets the view.</span>
    </p>
  );
}
