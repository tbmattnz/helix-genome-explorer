import { useLayoutEffect, useRef, useState } from "react";
import type { Inset } from "./ExperimentScene";

/**
 * Experiment layout: on a wide view a card sits over one side and the 3D scene frames its cells in the part left
 * free (inset, as fractions of the view); on a narrow one the card goes above or below the view instead.
 * cardKey changes whenever a card appears, disappears or moves.
 */
export function useCardInset(cardKey: string) {
  const wrapRef = useRef<HTMLDivElement>(null), viewRef = useRef<HTMLDivElement>(null), cardRef = useRef<HTMLDivElement>(null), keyRef = useRef<HTMLParagraphElement>(null);
  const [wide, setWide] = useState(true);
  const [inset, setInset] = useState<Inset>({ left: 0, right: 0, top: 0, bottom: 0 });
  useLayoutEffect(() => {
    const measure = () => {
      const w = wrapRef.current, v = viewRef.current;
      if (!w || !v) return;
      const isWide = w.clientWidth >= 760;
      setWide((o) => (o === isWide ? o : isWide));
      const vr = v.getBoundingClientRect();
      if (vr.width < 10 || vr.height < 10) return;
      const next: Inset = { left: 0, right: 0, top: 0, bottom: 0 };
      const c = cardRef.current?.getBoundingClientRect();
      if (c && isWide && cardRef.current && v.contains(cardRef.current)) {
        if (c.left - vr.left < vr.width / 2) next.left = Math.min(0.6, (c.right - vr.left + 16) / vr.width);
        else next.right = Math.min(0.6, (vr.right - c.left + 16) / vr.width);
      }
      const k = keyRef.current?.getBoundingClientRect();
      if (k) next.bottom = Math.min(0.3, (vr.bottom - k.top + 8) / vr.height);
      setInset((o) => (Math.abs(o.left - next.left) + Math.abs(o.right - next.right) + Math.abs(o.bottom - next.bottom) + Math.abs(o.top - next.top) < 0.005 ? o : next));
    };
    measure();
    const ro = new ResizeObserver(measure);
    for (const el of [wrapRef.current, viewRef.current, cardRef.current, keyRef.current]) if (el) ro.observe(el);
    return () => ro.disconnect();
  }, [cardKey]);
  return { wrapRef, viewRef, cardRef, keyRef, wide, inset };
}

/** Where the camera goes so the box (x0..x1, y0..y1) fills the free part of the view. */
export function fitView(box: { x0: number; x1: number; y0: number; y1: number }, inset: Inset, aspect: number, fovDeg: number, minDist: number) {
  const tan = Math.tan((fovDeg * Math.PI) / 360);
  // 8% spare on every side of the free part, so perspective and the slow camera drift never push anything to an edge.
  const wf = Math.max(0.3, 1 - inset.left - inset.right) * 0.92, hf = Math.max(0.3, 1 - inset.top - inset.bottom) * 0.92;
  const W = box.x1 - box.x0, H = box.y1 - box.y0;
  const dist = Math.max(minDist, H / (hf * 2 * tan), W / (wf * 2 * tan * aspect));
  const vh = 2 * dist * tan, vw = vh * aspect;
  return { dist, x: (box.x0 + box.x1) / 2 - ((inset.left - inset.right) / 2) * vw, y: (box.y0 + box.y1) / 2 - ((inset.bottom - inset.top) / 2) * vh };
}
