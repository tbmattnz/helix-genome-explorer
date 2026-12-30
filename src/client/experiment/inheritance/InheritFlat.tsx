import { useRef } from "react";
import { countPairs, PAIRS_HBB, type Allele, type Child, type Pair } from "../../../shared/inheritance";
import { barHeight, CHILD_R, COLUMN_BASE, COLUMN_X, GAMETE_R, MEET, PARENT_AT, PARENT_R, childMoment, gameteAt, lettersOf } from "./layout";
import { finished, reached, useInheritance } from "./store";

// The flat drawing of the Inheritance experiment (computers without 3D). Same layout as the 3D scene.
const S = 100;
const X = (x: number) => x * S, Y = (y: number) => -y * S;

function Letter({ a, x, y, size }: { a: Allele; x: number; y: number; size: number }) {
  return <text x={x} y={y} className={a === "A" ? "i-letter-a" : "i-letter-s"} fontSize={size} textAnchor="middle" dominantBaseline="central">{a}</text>;
}

export function InheritFlat({ inset }: { inset: { left: number; right: number; top: number; bottom: number } }) {
  const s = useInheritance();
  const n = reached(s), done = finished(s);
  const counts = countPairs(s.children, n);
  // A big run: one pair at a time drifts in quickly, showing a child the run has just reached.
  const latch = useRef<{ c: Child | null; t0: number }>({ c: null, t0: 0 });
  const now = performance.now() / 1000;
  let cur: Child | null = null, u = 0;
  if (s.started && !done && s.children.length) {
    if (s.size === 4) { cur = s.children[Math.min(n, s.children.length - 1)]; u = s.pos - n; }
    else {
      if (!latch.current.c || now - latch.current.t0 >= 0.55) latch.current = { c: s.children[n] ?? null, t0: now };
      cur = latch.current.c; u = 0.3 + 0.7 * Math.min(1, (now - latch.current.t0) / 0.55);
    }
  }
  const m = cur ? childMoment(cur, u) : null;
  const VW = 900 / Math.max(0.3, 1 - inset.left - inset.right), VH = 640 / Math.max(0.3, 1 - inset.top - inset.bottom);
  const big = s.size !== 4;
  return (
    <svg viewBox={`${-450 - inset.left * VW} ${-300 - inset.top * VH} ${VW} ${VH}`} className="h-full w-full" role="img" aria-label="Two parent cells, their egg or sperm cells, and the children so far in three columns" data-testid="inherit-flat">
      {([0, 1] as const).map((i) => (
        <g key={i}>
          <circle cx={X(PARENT_AT[i][0])} cy={Y(PARENT_AT[i][1])} r={PARENT_R * S} className="i-cell" />
          <text x={X(PARENT_AT[i][0])} y={Y(PARENT_AT[i][1] + PARENT_R) - 14} className="i-caption" textAnchor="middle">Parent {i + 1}</text>
          {lettersOf(s.parents[i]).map((a, k) => <Letter key={k} a={a} x={X(PARENT_AT[i][0]) + (k ? 26 : -26)} y={Y(PARENT_AT[i][1])} size={46} />)}
          {lettersOf(s.parents[i]).map((a, k) => {
            const [gx, gy] = gameteAt(i, k as 0 | 1);
            const lit = m && (i === 0 ? cur!.from1 : cur!.from2) === k ? m.pick : 0;
            return (
              <g key={`g${k}`}>
                <circle cx={X(gx)} cy={Y(gy)} r={GAMETE_R * S} className={lit > 0.5 ? "i-gamete i-gamete-on" : "i-gamete"} />
                <Letter a={a} x={X(gx)} y={Y(gy)} size={30} />
              </g>
            );
          })}
        </g>
      ))}
      {m && cur ? (
        <g>
          {m.join < 1 ? <>
            <circle cx={X(m.p1[0])} cy={Y(m.p1[1])} r={GAMETE_R * S} className="i-gamete i-gamete-on" /><Letter a={cur.a1} x={X(m.p1[0])} y={Y(m.p1[1])} size={30} />
            <circle cx={X(m.p2[0])} cy={Y(m.p2[1])} r={GAMETE_R * S} className="i-gamete i-gamete-on" /><Letter a={cur.a2} x={X(m.p2[0])} y={Y(m.p2[1])} size={30} />
          </> : null}
          {m.join > 0 ? <>
            <circle cx={X(MEET[0])} cy={Y(MEET[1])} r={CHILD_R * S * (0.7 + 0.3 * m.join)} className="i-cell" />
            <Letter a={cur.pair[0] as Allele} x={X(MEET[0]) - 18} y={Y(MEET[1])} size={40} /><Letter a={cur.pair[1] as Allele} x={X(MEET[0]) + 18} y={Y(MEET[1])} size={40} />
          </> : null}
        </g>
      ) : null}
      {PAIRS_HBB.map((p: Pair) => {
        const x = X(COLUMN_X[p]), base = Y(COLUMN_BASE);
        const h = big ? barHeight(counts, p, s.parents) * S : 0;
        return (
          <g key={p}>
            {big ? <rect x={x - 45} y={base - h} width={90} height={h} className={`i-bar-${p.toLowerCase()}`} /> : Array.from({ length: counts[p] }, (_, k) => (
              <g key={k}><circle cx={x} cy={base - 26 - k * 50} r={22} className="i-cell" /><text x={x} y={base - 26 - k * 50} className="i-mini" textAnchor="middle" dominantBaseline="central">{p}</text></g>
            ))}
            <line x1={x - 60} x2={x + 60} y1={base} y2={base} className="i-axis" />
            <text x={x} y={base + 28} className="i-column-label" textAnchor="middle">{p}</text>
            <text x={x} y={base - (big ? h : counts[p] * 50) - 14} className="i-caption" textAnchor="middle">{counts[p]}</text>
          </g>
        );
      })}
    </svg>
  );
}
