import { allelesOf, punnett, type Child, type Pair } from "../../../shared/inheritance";

// One layout for the 3D scene and the flat drawing (units: the 3D scene's; the flat drawing multiplies by 100).
export const PARENT_AT: [number, number][] = [[-3, 1.7], [3, 1.7]];
export const PARENT_R = 0.95;
export const GAMETE_R = 0.36;
export const gameteAt = (parent: 0 | 1, which: 0 | 1): [number, number] => [PARENT_AT[parent][0] + (which ? 0.5 : -0.5), PARENT_AT[parent][1] - 1.5];
export const MEET: [number, number] = [0, 0.35];
export const CHILD_R = 0.55;
export const COLUMN_X: Record<Pair, number> = { AA: -1.7, AS: 0, SS: 1.7 };
export const COLUMN_BASE = -2.75;
export const COLUMN_H = 2.1;
/** Everything the scene shows, parent names included, with room to spare at the sides. */
export const BOX = { x0: -4.6, x1: 4.6, y0: -3.4, y1: 3.3 };
/** Where each parent's name sits, above its cell. */
export const nameAt = (i: 0 | 1): [number, number] => [PARENT_AT[i][0], PARENT_AT[i][1] + PARENT_R + 0.32];

export const CHILD_S = 2.8; // seconds for each of the 4 children
export const BIG_S: Record<number, number> = { 100: 7, 1000: 9 };

const ease = (u: number) => u * u * (3 - 2 * u);
const clamp = (u: number) => Math.max(0, Math.min(1, u));

/**
 * Where the current child is in its moment: chosen (its parents' egg or sperm cells light up), drifting together,
 * joined (the pair appears). u is 0 to 1 through one child.
 */
export function childMoment(c: Child, u: number) {
  const pick = clamp(u / 0.25), drift = ease(clamp((u - 0.25) / 0.45)), join = ease(clamp((u - 0.7) / 0.2));
  const g1 = gameteAt(0, c.from1), g2 = gameteAt(1, c.from2);
  const towards = (g: [number, number], side: number): [number, number] => [g[0] + (MEET[0] + side * GAMETE_R * 0.9 * (1 - join) - g[0]) * drift, g[1] + (MEET[1] - g[1]) * drift];
  return { pick, drift, join, p1: towards(g1, -1), p2: towards(g2, 1) };
}

export const lettersOf = (p: Pair) => allelesOf(p);

/** Bar height for a big run: the tallest of the expected and actual shares fills the column. */
export function barHeight(counts: Record<Pair, number>, p: Pair, parents: [Pair, Pair]) {
  const total = counts.AA + counts.AS + counts.SS;
  if (!total) return 0;
  const exp = punnett(parents[0], parents[1]).expected;
  const top = Math.max(...(["AA", "AS", "SS"] as Pair[]).map((x) => Math.max(counts[x] / total, exp[x] / 4)));
  return (counts[p] / total / top) * COLUMN_H;
}
