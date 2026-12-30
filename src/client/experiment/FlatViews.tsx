import { CENTROMERE, CHROMATIDS, LENGTH, cellGroups, type CellGroup, type Frame, type CellResult } from "../../shared/cellDivision";

const ends = (g: CellGroup): [number, number][] => (g.d < 1e-3 ? [[g.cx, g.cy]] : [[g.cx - g.ax * g.d, g.cy - g.ay * g.d], [g.cx + g.ax * g.d, g.cy + g.ay * g.d]]);

// Flat drawings of the experiment, used when a computer cannot show 3D, and for the small result pictures.
// Warm pieces are solid; cool pieces are striped, so the two parents never differ by colour alone.
export function StripeDefs() {
  return (
    <defs>
      <pattern id="x-stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <rect width="6" height="6" className="x-cool" />
        <rect width="2.5" height="6" className="x-stripe" />
      </pattern>
    </defs>
  );
}

/** The whole frame, seen flat (model units: about 7 across, 5.5 high), in the part of the view no card covers. */
export function FrameSvg({ frame, inset }: { frame: Frame; inset?: { left: number; right: number; top: number; bottom: number } }) {
  const S = 60;
  const i = inset ?? { left: 0, right: 0, top: 0, bottom: 0 };
  const VW = 480 / Math.max(0.3, 1 - i.left - i.right), VH = 360 / Math.max(0.3, 1 - i.top - i.bottom);
  return (
    <svg viewBox={`${-240 - i.left * VW} ${-180 - i.top * VH} ${VW} ${VH}`} className="h-full w-full" role="img" aria-label={`Model cell division: ${frame.stage.name}`} data-testid="experiment-flat">
      <StripeDefs />
      {/* A dividing cell is one outline that narrows in the middle: outlines first, then the fills over them. */}
      <g className="x-cells">
        {cellGroups(frame).flatMap((g, i) => ends(g).map((e, k) => <circle key={`o${i}-${k}`} cx={e[0] * S} cy={-e[1] * S} r={g.R * S} className="x-cell-rim" />))}
        {cellGroups(frame).flatMap((g, i) => ends(g).map((e, k) => <circle key={`f${i}-${k}`} cx={e[0] * S} cy={-e[1] * S} r={g.R * S - 1.5} className="x-cell-fill" />))}
      </g>
      {frame.poses.map((p, id) => {
        if (p.shown < 0.05) return null;
        const L = LENGTH[CHROMATIDS[id].pair] * p.len * S;
        const dx = Math.cos(p.angle), dy = -Math.sin(p.angle);
        const x0 = p.x * S - dx * CENTROMERE * L, y0 = -p.y * S - dy * CENTROMERE * L;
        return frame.pieces[id].map((pc, k) => (
          <line key={`${id}-${k}`} x1={x0 + dx * pc.from * L} y1={y0 + dy * pc.from * L} x2={x0 + dx * pc.to * L} y2={y0 + dy * pc.to * L}
            strokeWidth={9 * p.thick} strokeLinecap="round" className={pc.parent === "warm" ? "x-line-warm" : "x-line-cool"} />
        ));
      })}
    </svg>
  );
}

/** One new cell as a small picture: a circle with its chromosomes as bars (long or short; warm solid, cool striped). */
export function CellPicture({ cell, label, large = false }: { cell: CellResult; label: string; large?: boolean }) {
  const n = cell.chromosomes.length;
  return (
    <figure className="flex flex-col items-center gap-1">
      <svg viewBox="0 0 100 100" className={large ? "x-cell-large" : "h-20 w-20"} role="img" aria-label={`${label}: ${n} chromosomes. ${cell.words}`}>
        <StripeDefs />
        <circle cx="50" cy="50" r="46" className="x-cell" />
        {cell.chromosomes.map((c, i) => {
          const w = c.pair === "long" ? 56 : 34;
          const y = 50 + (i - (n - 1) / 2) * (n > 2 ? 15 : 22) - 5;
          const x = 50 - w / 2;
          return (
            <g key={i}>
              {c.pieces.map((pc, k) => <rect key={k} x={x + pc.from * w} y={y} width={(pc.to - pc.from) * w} height="10" className={pc.parent === "warm" ? "x-warm" : "x-cool-fill"} />)}
              <rect x={x} y={y} width={w} height="10" rx="5" className="x-outline" />
            </g>
          );
        })}
      </svg>
      <figcaption className={large ? "text-lg font-semibold text-j-text" : "text-xs text-j-muted"}>{label}</figcaption>
    </figure>
  );
}
