// The Inheritance experiment: one gene, HBB, with two versions, A (the common one) and S (the sickle cell one).
// Two made-up parents each carry two versions. Each egg or sperm cell carries one of a parent's two versions, by
// chance; one from each parent join, and the child has that pair. Pure: no React, no three.js.

export type Allele = "A" | "S";
export type Pair = "AA" | "AS" | "SS";
export const PAIRS_HBB: Pair[] = ["AA", "AS", "SS"];
export const START_PARENTS: [Pair, Pair] = ["AS", "AS"];
export const SMALL_FAMILY = 4;
export const BIG_RUNS = [100, 1000] as const;

/** A parent's two versions, in a fixed order (the two kinds of egg or sperm cell it can make). */
export const allelesOf = (p: Pair): [Allele, Allele] => [p[0] as Allele, p[1] as Allele];
/** Two versions as a pair, always written A before S. */
export const pairOf = (a: Allele, b: Allele): Pair => (a === b ? (a === "A" ? "AA" : "SS") : "AS");

export type Child = { from1: 0 | 1; from2: 0 | 1; a1: Allele; a2: Allele; pair: Pair };

/**
 * One child: each parent gives one of its two versions, each with an even chance (random() below 0.5 picks the first).
 * random must return a number in [0, 1): the app passes the browser's own random source, the checks a seeded one.
 */
export function makeChild(p1: Pair, p2: Pair, random: () => number): Child {
  const from1 = (random() < 0.5 ? 0 : 1) as 0 | 1, from2 = (random() < 0.5 ? 0 : 1) as 0 | 1;
  const a1 = allelesOf(p1)[from1], a2 = allelesOf(p2)[from2];
  return { from1, from2, a1, a2, pair: pairOf(a1, a2) };
}
export const makeChildren = (p1: Pair, p2: Pair, n: number, random: () => number) => Array.from({ length: n }, () => makeChild(p1, p2, random));

export type Counts = Record<Pair, number>;
export function countPairs(children: Child[], upTo = children.length): Counts {
  const c: Counts = { AA: 0, AS: 0, SS: 0 };
  for (let i = 0; i < Math.min(upTo, children.length); i++) c[children[i].pair]++;
  return c;
}

/** The Punnett square: rows are Parent 1's two versions, columns Parent 2's; each box is one of four equal chances. */
export function punnett(p1: Pair, p2: Pair) {
  const rows = allelesOf(p1), cols = allelesOf(p2);
  const boxes = rows.map((a) => cols.map((b) => pairOf(a, b)));
  const expected: Counts = { AA: 0, AS: 0, SS: 0 };
  for (const r of boxes) for (const x of r) expected[x] += 1;
  return { rows, cols, boxes, expected }; // expected: out of 4
}

export const share = (n: number, of: number) => (of > 0 ? n / of : 0);
export const percent = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** A random source from the browser's own cryptographic random numbers (real chance, never a fixed pattern). */
export function browserRandom(): () => number {
  const buf = new Uint32Array(256);
  let i = buf.length;
  return () => {
    if (i >= buf.length) { globalThis.crypto.getRandomValues(buf); i = 0; }
    return buf[i++] / 4294967296;
  };
}

/** Checks (seeded): each parent gives each version half the time, and big runs come close to the Punnett square. */
export function inheritanceCheck(random: () => number) {
  const n = 20000;
  const kids = makeChildren("AS", "AS", n, random);
  const c = countPairs(kids);
  const first1 = kids.filter((k) => k.from1 === 0).length / n, first2 = kids.filter((k) => k.from2 === 0).length / n;
  const p = punnett("AS", "AS");
  const off = Math.max(...PAIRS_HBB.map((x) => Math.abs(c[x] / n - p.expected[x] / 4)));
  const fixed = [["AA", "AA"], ["SS", "SS"], ["AA", "SS"]].every(([a, b]) => countPairs(makeChildren(a as Pair, b as Pair, 200, random))[pairOf(a[0] as Allele, b[0] as Allele)] === 200);
  const squares = { "AS x AS": p.expected, "AA x AS": punnett("AA", "AS").expected, "AS x SS": punnett("AS", "SS").expected, "AA x SS": punnett("AA", "SS").expected };
  return { firstVersionShare: [Math.round(first1 * 1000) / 1000, Math.round(first2 * 1000) / 1000], farthestFromSquare: Math.round(off * 1000) / 1000, fixedWhenNoChoice: fixed, squares };
}
