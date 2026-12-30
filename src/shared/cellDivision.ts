// The Cell division experiment: a model cell with four chromosomes in two pairs (a long pair and a short pair; in each
// pair one chromosome came from each parent, drawn warm and cool). Mitosis and meiosis as keyframes along t (0 to 1),
// so a slider can move back and forth through them. Pure: no React, no three.js. Same seed, same run.
import { rng } from "./journey";

export type RunKind = "mitosis" | "meiosis";
export type Parent = "warm" | "cool";
export type PairId = "long" | "short";

export const PAIRS: PairId[] = ["long", "short"];
export const PARENTS: Parent[] = ["warm", "cool"];
export const LENGTH: Record<PairId, number> = { long: 1.3, short: 0.8 };
export const CENTROMERE = 0.38; // where the copies are joined, as a share of the length from one end
export const MODEL_CHROMOSOMES = 4;
export const HUMAN_BODY_CELL = 46;
export const HUMAN_EGG_OR_SPERM = 23;

/** One chromatid: a pair, the parent it came from, which copy (0 or 1). Indexed pair*4 + parent*2 + copy. */
export type Chromatid = { id: number; pair: PairId; parent: Parent; copy: 0 | 1 };
export const CHROMATIDS: Chromatid[] = PAIRS.flatMap((pair) => PARENTS.flatMap((parent) => ([0, 1] as const).map((copy) => ({ pair, parent, copy }))))
  .map((c, id) => ({ id, ...c }));
const idOf = (pair: PairId, parent: Parent, copy: 0 | 1) => PAIRS.indexOf(pair) * 4 + PARENTS.indexOf(parent) * 2 + copy;

/** A piece of a chromatid from share a to b of its length, from one parent. */
export type Piece = { from: number; to: number; parent: Parent };
/** Where a chromatid is: its join point (x, y, z), its direction (angle in the picture), length and thickness. */
export type Pose = { x: number; y: number; z: number; angle: number; len: number; thick: number; shown: number };
export type CellShape = { x: number; y: number; r: number; shown: number };
export type Stage = { at: number; name: string; text: string };

export type Run = {
  kind: RunKind; seed: number;
  keys: { t: number; poses: Pose[]; cells: CellShape[] }[];
  stages: Stage[];
  crossAt: number; // t when the pieces swap (meiosis), or 2 (never)
  crossed: Piece[][]; // pieces of each chromatid after crossing over
};

const whole = (parent: Parent): Piece[] => [{ from: 0, to: 1, parent }];

// ---- Stage names and one sentence each (see Sources in the app) ----
export const MITOSIS_STAGES: Stage[] = [
  { at: 0, name: "Interphase", text: "A body cell with four chromosomes: a long pair and a short pair. In each pair, one came from each parent." },
  { at: 0.08, name: "Interphase: copying", text: "Each chromosome is copied. The two copies stay joined in the middle." },
  { at: 0.26, name: "Prophase", text: "The copied chromosomes coil up and become short and thick." },
  { at: 0.42, name: "Metaphase", text: "The chromosomes line up one by one across the middle of the cell." },
  { at: 0.58, name: "Anaphase", text: "The two copies of each chromosome are pulled apart, to opposite ends of the cell." },
  { at: 0.76, name: "Telophase and cytokinesis", text: "The cell pinches in two around the two sets of chromosomes." },
  { at: 0.95, name: "Two new cells", text: "Two new cells, each with four chromosomes: the same as the first cell." },
];
export const MEIOSIS_STAGES: Stage[] = [
  { at: 0, name: "Interphase", text: "A body cell with four chromosomes: a long pair and a short pair. In each pair, one came from each parent." },
  { at: 0.05, name: "Interphase: copying", text: "Each chromosome is copied once. The two copies stay joined in the middle." },
  { at: 0.15, name: "Prophase I: pairs line up", text: "Each chromosome lines up beside its partner: the long pair together, the short pair together." },
  { at: 0.25, name: "Prophase I: crossing over", text: "Partner chromosomes swap matching pieces, so the copies are no longer all the same." },
  { at: 0.35, name: "Metaphase I", text: "The pairs line up across the middle. Which partner faces which side is down to chance." },
  { at: 0.45, name: "Anaphase I", text: "The partners in each pair are pulled apart. The two copies of each chromosome stay joined." },
  { at: 0.53, name: "Telophase I", text: "The cell divides: two cells, each with one chromosome from each pair." },
  { at: 0.65, name: "Metaphase II", text: "In each of the two cells, the chromosomes line up across the middle." },
  { at: 0.78, name: "Anaphase II", text: "The two copies of each chromosome are pulled apart." },
  { at: 0.9, name: "Telophase II", text: "Each of the two cells divides again." },
  { at: 0.98, name: "Four new cells", text: "Four new cells, each with two chromosomes: one from each pair. Each cell has a different mix." },
];

export function stageAt(run: Run, t: number): Stage {
  let s = run.stages[0];
  for (const x of run.stages) if (t >= x.at - 1e-6) s = x;
  return s;
}

// ---- Poses ----
const P = (x: number, y: number, angle: number, len = 1, thick = 1, shown = 1, z = 0): Pose => ({ x, y, z, angle, len, thick, shown });
const V = Math.PI / 2; // upright

/** Loose, long and thin, inside a cell centred at (cx, cy) of radius r (the same layout every time, for calm viewing). */
function loose(c: Chromatid, cx: number, cy: number, r: number, copied: boolean): Pose {
  const slots: Record<string, [number, number, number]> = {
    "long-warm": [-0.45, 0.35, 0.5], "long-cool": [0.4, -0.3, -0.6], "short-warm": [0.35, 0.5, 2.1], "short-cool": [-0.4, -0.45, 1.2],
  };
  // A small new cell (end of meiosis) holds one of each pair: long above, short below, never touching.
  if (r < 1.3) {
    const long = c.pair === "long";
    return P(cx + (long ? -0.08 : 0.12), cy + (long ? 0.28 : -0.32), long ? 0.22 : -0.3, 0.62, 0.7, 1, 0);
  }
  const [sx, sy, a] = slots[`${c.pair}-${c.parent}`];
  const k = r / 2.2;
  const side = copied ? (c.copy ? 0.07 : -0.07) : 0;
  return P(cx + sx * k * 2 - Math.sin(a) * side, cy + sy * k * 2 + Math.cos(a) * side, a + (copied ? (c.copy ? 0.12 : -0.12) : 0), 1.25 * Math.max(0.6, k), 0.6, copied || c.copy === 0 ? 1 : 0, (c.parent === "warm" ? 0.15 : -0.15));
}

const SHORT = 0.6, THICK = 1.3; // coiled up: shorter and thicker

/**
 * Copied chromosome as an X: the two copies side by side, tilted a little apart, around a join point (x, y).
 * side chooses which copy sits on which side (+1: copy 1 on the positive side).
 */
function xShape(c: Chromatid, x: number, y: number, angle: number, gap = 0.035, spread = 0.2, side = 1): Pose {
  const s = (c.copy ? 1 : -1) * side;
  return P(x - Math.sin(angle) * gap * s, y + Math.cos(angle) * gap * s, angle + spread * s, SHORT, THICK);
}

const ONE_CELL: CellShape[] = [{ x: 0, y: 0, r: 2.2, shown: 1 }, { x: 0, y: 0, r: 2.2, shown: 0 }, { x: 0, y: 0, r: 2.2, shown: 0 }, { x: 0, y: 0, r: 2.2, shown: 0 }];

function mitosis(seed: number): Run {
  const rows: Record<string, number> = { "long-warm": 1.35, "long-cool": 0.45, "short-warm": -0.45, "short-cool": -1.3 };
  // Moving to a pole, the join point leads and the arms trail behind.
  const trail = (c: Chromatid) => (c.copy === 0 ? 0 : Math.PI);
  const at = (fn: (c: Chromatid) => Pose) => CHROMATIDS.map(fn);
  const left = (c: Chromatid) => (c.copy === 0 ? -1 : 1);
  const two = (x: number, r: number): CellShape[] => [{ x: -x, y: 0, r, shown: 1 }, { x, y: 0, r, shown: 1 }, { x: -x, y: 0, r, shown: 0 }, { x, y: 0, r, shown: 0 }];
  const keys = [
    { t: 0, poses: at((c) => loose(c, 0, 0, 2.2, false)), cells: ONE_CELL },
    { t: 0.18, poses: at((c) => loose(c, 0, 0, 2.2, true)), cells: ONE_CELL },
    { t: 0.34, poses: at((c) => { const l = loose(c, 0, 0, 2.2, true); return { ...xShape(c, l.x * 0.7, l.y * 0.7, l.angle - (c.copy ? 0.12 : -0.12)), z: l.z }; }), cells: ONE_CELL },
    { t: 0.5, poses: at((c) => xShape(c, 0, rows[`${c.pair}-${c.parent}`], V, 0.03, 0.2)), cells: ONE_CELL },
    { t: 0.68, poses: at((c) => P(1.45 * left(c), rows[`${c.pair}-${c.parent}`] * 0.9, trail(c), SHORT, THICK)), cells: [{ x: -0.35, y: 0, r: 2.15, shown: 1 }, { x: 0.35, y: 0, r: 2.15, shown: 1 }, ONE_CELL[2], ONE_CELL[3]] },
    { t: 0.84, poses: at((c) => P(2.0 * left(c), rows[`${c.pair}-${c.parent}`] * 0.7, trail(c) + 0.3 * left(c), SHORT, THICK)), cells: two(1.15, 1.75) },
    { t: 1, poses: at((c) => ({ ...loose({ ...c, copy: 0 }, 2.45 * left(c), 0, 1.6, false), shown: 1 })), cells: two(2.45, 1.6) },
  ];
  return { kind: "mitosis", seed, keys, stages: MITOSIS_STAGES, crossAt: 2, crossed: CHROMATIDS.map((c) => whole(c.parent)) };
}

function meiosis(seed: number): Run {
  const rand = rng(seed * 7919 + 13);
  // Chance, new each run: where each pair crosses over and which copies swap, which way each pair faces in
  // metaphase I, and which copy goes which way in anaphase II.
  const cross = PAIRS.map(() => ({ at: [0.55, 0.7, 0.85][Math.floor(rand() * 3)], warmCopy: (rand() < 0.5 ? 0 : 1) as 0 | 1, coolCopy: (rand() < 0.5 ? 0 : 1) as 0 | 1 }));
  const face = PAIRS.map(() => (rand() < 0.5 ? -1 : 1)); // the side the warm partner goes to in meiosis I
  const up = CHROMATIDS.map(() => (rand() < 0.5 ? 1 : -1));
  const upOf = (c: Chromatid) => { const other = up[idOf(c.pair, c.parent, c.copy === 0 ? 1 : 0)]; return c.copy === 0 ? up[c.id] : -other; };
  const crossed = CHROMATIDS.map((c) => {
    const k = cross[PAIRS.indexOf(c.pair)];
    const swaps = (c.parent === "warm" && c.copy === k.warmCopy) || (c.parent === "cool" && c.copy === k.coolCopy);
    if (!swaps) return whole(c.parent);
    const other: Parent = c.parent === "warm" ? "cool" : "warm";
    return [{ from: 0, to: k.at, parent: c.parent }, { from: k.at, to: 1, parent: other }];
  });
  const at = (fn: (c: Chromatid) => Pose) => CHROMATIDS.map(fn);
  const pairY = (c: Chromatid) => (c.pair === "long" ? 0.75 : -0.8);
  const sideI = (c: Chromatid) => face[PAIRS.indexOf(c.pair)] * (c.parent === "warm" ? 1 : -1);
  const CX = 2.3;
  const two = (x: number, r: number): CellShape[] => [{ x: -x, y: 0, r, shown: 1 }, { x, y: 0, r, shown: 1 }, { x: -x, y: 0, r, shown: 0 }, { x, y: 0, r, shown: 0 }];
  const four = (y: number, r: number): CellShape[] => [{ x: -CX, y: -y, r, shown: 1 }, { x: CX, y: -y, r, shown: 1 }, { x: -CX, y, r, shown: 1 }, { x: CX, y, r, shown: 1 }];
  const rowII = (c: Chromatid) => (c.pair === "long" ? -0.45 : 0.45);
  const keys = [
    { t: 0, poses: at((c) => loose(c, 0, 0, 2.2, false)), cells: ONE_CELL },
    { t: 0.1, poses: at((c) => loose(c, 0, 0, 2.2, true)), cells: ONE_CELL },
    { t: 0.2, poses: at((c) => xShape(c, (c.parent === "warm" ? -0.3 : 0.3) + (c.pair === "long" ? -0.55 : 0.6), pairY(c), V, 0.035, 0.08)), cells: ONE_CELL },
    { t: 0.3, poses: at((c) => xShape(c, (c.parent === "warm" ? -0.17 : 0.17) + (c.pair === "long" ? -0.55 : 0.6), pairY(c), V, 0.03, 0.1)), cells: ONE_CELL },
    { t: 0.4, poses: at((c) => xShape(c, sideI(c) * 0.3, pairY(c), V, 0.035, 0.1)), cells: ONE_CELL },
    { t: 0.5, poses: at((c) => xShape(c, sideI(c) * 1.45, pairY(c) * 0.85, V, 0.035, 0.14)), cells: [{ x: -0.35, y: 0, r: 2.15, shown: 1 }, { x: 0.35, y: 0, r: 2.15, shown: 1 }, ONE_CELL[2], ONE_CELL[3]] },
    { t: 0.6, poses: at((c) => xShape(c, sideI(c) * CX + (c.pair === "long" ? -0.25 : 0.25), pairY(c) * 0.6, V * 0.8, 0.035, 0.16)), cells: two(CX, 1.5) },
    { t: 0.72, poses: at((c) => xShape(c, sideI(c) * CX + rowII(c), 0, 0, 0.035, 0.1, upOf(c) * (c.copy ? 1 : -1))), cells: two(CX, 1.5) },
    { t: 0.84, poses: at((c) => P(sideI(c) * CX + rowII(c), upOf(c) * 0.95, upOf(c) > 0 ? -V : V, SHORT, THICK)), cells: four(0.55, 1.25) },
    { t: 1, poses: at((c) => ({ ...loose({ ...c, copy: 0 }, sideI(c) * CX, upOf(c) * 1.5, 1.05, false), shown: 1, z: 0 })), cells: four(1.5, 1.05) },
  ];
  return { kind: "meiosis", seed, keys, stages: MEIOSIS_STAGES, crossAt: 0.27, crossed };
}

export function buildRun(kind: RunKind, seed = 1): Run {
  return kind === "mitosis" ? mitosis(seed) : meiosis(seed);
}

const ease = (u: number) => u * u * (3 - 2 * u);
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

export type Frame = { t: number; stage: Stage; poses: Pose[]; cells: CellShape[]; pieces: Piece[][]; crossing: number };

/** The run at t (0 to 1): every chromatid's pose and pieces, every cell, and the stage name. */
export function frameAt(run: Run, t: number): Frame {
  const tt = Math.max(0, Math.min(1, t));
  let k = 0;
  while (k < run.keys.length - 2 && tt > run.keys[k + 1].t) k++;
  const A = run.keys[k], B = run.keys[k + 1];
  const u = ease(Math.max(0, Math.min(1, (tt - A.t) / (B.t - A.t))));
  const poses = A.poses.map((p, i) => {
    const q = B.poses[i];
    return { x: mix(p.x, q.x, u), y: mix(p.y, q.y, u), z: mix(p.z, q.z, u), angle: mix(p.angle, q.angle, u), len: mix(p.len, q.len, u), thick: mix(p.thick, q.thick, u), shown: mix(p.shown, q.shown, u) };
  });
  const cells = A.cells.map((c, i) => {
    const d = B.cells[i];
    return { x: mix(c.x, d.x, u), y: mix(c.y, d.y, u), r: mix(c.r, d.r, u), shown: mix(c.shown, d.shown, u) };
  });
  const pieces = tt >= run.crossAt ? run.crossed : CHROMATIDS.map((c) => whole(c.parent));
  // A short glow on the swapping pieces around the moment they swap.
  const crossing = run.crossAt <= 1 ? Math.max(0, 1 - Math.abs(tt - run.crossAt) / 0.04) : 0;
  return { t: tt, stage: stageAt(run, tt), poses, cells, pieces, crossing };
}

// ---- Cell outlines and spindles (for drawing) ----
/**
 * A cell, or a cell dividing in two: centre, axis (unit, the way it divides), sphere radius R, half the distance
 * between the two new centres (d, 0 for one round cell) and the neck radius where it pinches (R when not pinching,
 * 0 when it has pinched through). A dividing cell is one surface that narrows in the middle, never two overlapping cells.
 */
export type CellGroup = { cx: number; cy: number; ax: number; ay: number; R: number; d: number; neck: number; shown: number; cells: number[] };

export function cellGroups(f: Frame): CellGroup[] {
  const present = f.cells.map((c, i) => ({ ...c, i })).filter((c) => c.shown > 0.02);
  const used = new Set<number>();
  const out: CellGroup[] = [];
  for (const a of present) {
    if (used.has(a.i)) continue;
    used.add(a.i);
    let best: (typeof present)[number] | null = null, bd = Infinity;
    for (const b of present) {
      if (used.has(b.i)) continue;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < a.r + b.r && d < bd) { bd = d; best = b; }
    }
    if (!best) { out.push({ cx: a.x, cy: a.y, ax: 1, ay: 0, R: a.r, d: 0, neck: a.r, shown: a.shown, cells: [a.i] }); continue; }
    used.add(best.i);
    const R = (a.r + best.r) / 2;
    const ax = bd > 1e-4 ? (best.x - a.x) / bd : 1, ay = bd > 1e-4 ? (best.y - a.y) / bd : 0;
    const neck = R * Math.pow(Math.max(0, 1 - bd / (1.96 * R)), 0.6);
    out.push({ cx: (a.x + best.x) / 2, cy: (a.y + best.y) / 2, ax, ay, R, d: bd / 2, neck, shown: Math.max(a.shown, best.shown), cells: [a.i, best.i] });
  }
  return out;
}

/** When the spindle is there (t from, to): one in mitosis; one in meiosis I, then one in each cell in meiosis II. */
export const SPINDLES: Record<RunKind, { from: number; to: number }[]> = {
  mitosis: [{ from: 0.3, to: 0.8 }],
  meiosis: [{ from: 0.3, to: 0.56 }, { from: 0.64, to: 0.9 }],
};
export type Fibre = { a: [number, number, number]; b: [number, number, number] };
export type Spindle = { strength: number; poles: [number, number][]; fibres: Fibre[]; polar: { p: [number, number]; q: [number, number]; group: CellGroup }[] };

/** The spindle at t: two poles per cell, and a fibre from a pole to each chromosome's centromere, pulling it that way. */
export function spindleAt(run: Run, t: number): Spindle {
  const w = SPINDLES[run.kind].find((x) => t >= x.from && t <= x.to);
  if (!w) return { strength: 0, poles: [], fibres: [], polar: [] };
  const ramp = (u: number) => Math.max(0, Math.min(1, u));
  const strength = Math.min(ramp((t - w.from) / 0.04), ramp((w.to - t) / 0.04));
  const f = frameAt(run, t), later = frameAt(run, w.to);
  const groups = cellGroups(f);
  const out: Spindle = { strength, poles: [], fibres: [], polar: [] };
  const members = groups.map(() => [] as number[]);
  f.poses.forEach((p, id) => {
    if (p.shown < 0.5) return;
    let best = 0, d = Infinity;
    groups.forEach((g, j) => { const e = Math.hypot(p.x - g.cx, p.y - g.cy); if (e < d) { d = e; best = j; } });
    members[best].push(id);
  });
  groups.forEach((g, j) => {
    let ax = g.ax, ay = g.ay;
    if (g.cells.length === 1) {
      // Not pinching yet: the spindle lies the way the chromosomes are about to move.
      let far = 0;
      for (const id of members[j]) {
        const dx = later.poses[id].x - g.cx, dy = later.poses[id].y - g.cy, l = Math.hypot(dx, dy);
        if (l > far) { far = l; ax = dx / l; ay = dy / l; }
      }
    }
    const reach = g.d + g.R * 0.82;
    const P: [number, number] = [g.cx - ax * reach, g.cy - ay * reach], Q: [number, number] = [g.cx + ax * reach, g.cy + ay * reach];
    out.poles.push(P, Q);
    out.polar.push({ p: P, q: Q, group: g });
    for (const id of members[j]) {
      const p = f.poses[id];
      const side = (later.poses[id].x - g.cx) * ax + (later.poses[id].y - g.cy) * ay >= 0 ? Q : P;
      out.fibres.push({ a: [side[0], side[1], 0], b: [p.x, p.y, p.z] });
    }
  });
  return out;
}

/** Drawing check: dividing cells never overlap other cells, and every chromosome stays inside a cell. */
export function shapeCheck(run: Run) {
  let overlaps = 0, outside = 0, worstOutside = 0;
  for (let t = 0; t <= 1.0001; t += 0.005) {
    const f = frameAt(run, t), gs = cellGroups(f);
    for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) {
      const a = gs[i], b = gs[j];
      // Each group's far ends; two groups overlap if any of their round ends overlap.
      const ends = (g: CellGroup) => [[g.cx - g.ax * g.d, g.cy - g.ay * g.d], [g.cx + g.ax * g.d, g.cy + g.ay * g.d]];
      for (const p of ends(a)) for (const q of ends(b)) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < a.R + b.R - 0.02) { overlaps++; }
    }
    f.poses.forEach((p, id) => {
      if (p.shown < 0.5) return;
      const L = LENGTH[CHROMATIDS[id].pair] * p.len;
      const dx = Math.cos(p.angle), dy = Math.sin(p.angle);
      for (const u of [-CENTROMERE, 1 - CENTROMERE]) {
        const x = p.x + dx * u * L, y = p.y + dy * u * L;
        let inside = Infinity;
        for (const g of gs) for (const s of [-1, 0, 1]) {
          const cx = g.cx + g.ax * g.d * s, cy = g.cy + g.ay * g.d * s;
          inside = Math.min(inside, Math.hypot(x - cx, y - cy) - g.R);
        }
        if (inside > 0) { outside++; worstOutside = Math.max(worstOutside, inside); }
      }
    });
  }
  return { overlaps, chromosomeEndsOutside: outside, worstOutside: Math.round(worstOutside * 100) / 100 };
}

/**
 * The science the model must keep, checked over many runs: how often chromosomes are copied, how many divisions,
 * cells and chromosomes per cell, and whether the new cells match the first cell or all differ.
 */
export function scienceCheck(seeds = 40) {
  const count = (run: Run) => {
    const cellsShown = run.keys.map((k) => k.cells.filter((c) => c.shown > 0.5).length);
    let divisions = 0;
    for (let i = 1; i < cellsShown.length; i++) if (cellsShown[i] > cellsShown[i - 1]) divisions++;
    const copiesShown = run.keys.map((k) => k.poses.filter((p) => p.shown > 0.5).length);
    let copyings = 0;
    for (let i = 1; i < copiesShown.length; i++) if (copiesShown[i] > copiesShown[i - 1]) copyings++;
    return { divisions, copyings };
  };
  const mi = buildRun("mitosis", 1), miR = resultOf(mi);
  const me = Array.from({ length: seeds }, (_, i) => buildRun("meiosis", i + 1));
  const meR = me.map(resultOf);
  const onePerPair = meR.every((r) => r.cells.every((c) => c.chromosomes.map((x) => x.pair).sort().join() === "long,short"));
  const mixes = new Set(meR.map((r) => r.cells.map((c) => c.words).join("/")));
  return {
    mitosis: { ...count(mi), cells: miR.cells.length, perCell: miR.perCell, matchStart: miR.matchStart },
    meiosis: {
      ...count(me[0]), cells: meR[0].cells.length, perCell: meR[0].perCell,
      allDifferentEveryRun: meR.every((r) => r.allDifferent && r.cells.length === 4 && r.perCell === 2),
      onePerPairEveryRun: onePerPair, differentMixes: mixes.size, runs: seeds,
    },
  };
}

// ---- Results ----
export type CellResult = { chromosomes: { pair: PairId; pieces: Piece[] }[]; signature: string; words: string };
export type RunResult = { kind: RunKind; cells: CellResult[]; perCell: number; allDifferent: boolean; matchStart: boolean };

const describePiece = (pieces: Piece[]) => {
  const main = pieces[0].parent;
  const other = pieces.length > 1 ? pieces[pieces.length - 1].parent : null;
  const word = (p: Parent) => (p === "warm" ? "warm, plain" : "cool, striped");
  return other && other !== main ? `${word(main)} with a ${other === "warm" ? "warm" : "cool"} end` : word(main);
};
const sig = (pieces: Piece[]) => pieces.map((p) => `${p.parent}:${p.from.toFixed(3)}-${p.to.toFixed(3)}`).join("|");

/** The new cells at the end of the run: which chromosomes each holds (each chromatid goes to the nearest cell). */
export function resultOf(run: Run): RunResult {
  const end = frameAt(run, 1);
  const live = end.cells.map((c, i) => ({ ...c, i })).filter((c) => c.shown > 0.5);
  const groups = live.map(() => [] as number[]);
  end.poses.forEach((p, id) => {
    if (p.shown < 0.5) return;
    let best = 0, d = Infinity;
    live.forEach((c, j) => { const e = Math.hypot(p.x - c.x, p.y - c.y); if (e < d) { d = e; best = j; } });
    groups[best].push(id);
  });
  const cells: CellResult[] = groups.map((ids) => {
    const chromosomes = ids.map((id) => ({ pair: CHROMATIDS[id].pair, pieces: end.pieces[id] }))
      .sort((a, b) => PAIRS.indexOf(a.pair) - PAIRS.indexOf(b.pair) || sig(a.pieces).localeCompare(sig(b.pieces)));
    return {
      chromosomes,
      signature: chromosomes.map((c) => `${c.pair}=${sig(c.pieces)}`).join(";"),
      words: chromosomes.map((c) => `${c.pair}: ${describePiece(c.pieces)}`).join("; "),
    };
  });
  const startSig = PAIRS.flatMap((pair) => PARENTS.map((parent) => `${pair}=${sig(whole(parent))}`)).sort().join(";");
  const per = cells.length ? cells[0].chromosomes.length : 0;
  return {
    kind: run.kind, cells, perCell: per,
    allDifferent: new Set(cells.map((c) => c.signature)).size === cells.length,
    matchStart: cells.every((c) => c.signature.split(";").sort().join(";") === startSig),
  };
}
