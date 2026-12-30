// The nucleosome from nucleosome-1kx5.json (PDB 1KX5 heavy atoms, in angstroms). Pure: no React, no three.js.
// Follows the file's notes: atoms are [element, atom name, x, y, z] by residue; coordinates are centred, not changed.
// HELIX turns them into nanometres in one bead frame: the DNA superhelix axis is +y, the middle of the DNA (the dyad)
// lies along +z, and the DNA enters at the bottom and leaves at the top.

export type P3 = [number, number, number];
export const NUCLEOSOME_FILE = "nucleosome-1kx5.json";

export type NucModel = {
  title: string; pdb: string; citation: string; licence: string; atoms: number;
  strands: P3[][];               // two DNA backbones, one point (C4') per letter
  rungs: [P3, P3][];             // each letter and its partner (C1' to C1')
  histones: { name: string; pieces: P3[][] }[];  // eight protein backbones (CA), split where residues are missing
  entry: { at: P3; out: P3; pair: [P3, P3] };    // where the DNA comes in (pair middle), the direction pointing away from the bead, and the two backbone ends
  exit: { at: P3; out: P3; pair: [P3, P3] };
};

type Raw = { title?: unknown; pdb?: unknown; citation?: unknown; licence?: unknown; chains?: unknown };
type RawRes = { n?: unknown; name?: unknown; atoms?: unknown };

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: P3, b: P3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: P3) => Math.hypot(a[0], a[1], a[2]);
const norm = (a: P3): P3 => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mid = (a: P3, b: P3): P3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** Eigenvector of a symmetric 3x3 matrix with the smallest eigenvalue (Jacobi rotations). */
export function smallestAxis(m: number[][]): P3 {
  const a = m.map((r) => [...r]);
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 50; sweep++) {
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) < 1e-12) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) {
        const akp = a[k][p], akq = a[k][q];
        a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p][k], aqk = a[q][k];
        a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k][p], vkq = v[k][q];
        v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq;
      }
    }
  }
  let best = 0;
  for (let i = 1; i < 3; i++) if (a[i][i] < a[best][best]) best = i;
  return norm([v[0][best], v[1][best], v[2][best]]);
}

function atomOf(res: RawRes, name: string): P3 | null {
  if (!Array.isArray(res.atoms)) return null;
  for (const at of res.atoms) {
    if (Array.isArray(at) && at[1] === name && [at[2], at[3], at[4]].every((x) => typeof x === "number")) return [at[2], at[3], at[4]];
  }
  return null;
}

/** Read the file. Returns a plain-language reason naming the field when something needed is missing. */
export function parseNucleosome(raw: unknown): { ok: true; model: NucModel } | { ok: false; error: string } {
  const f = NUCLEOSOME_FILE;
  if (!raw || typeof raw !== "object") return { ok: false, error: `${f} is not an object.` };
  const d = raw as Raw;
  if (!Array.isArray(d.chains)) return { ok: false, error: `${f} has no chains list.` };
  type Ch = { id: string; kind: string; name: string; residues: RawRes[] };
  const chains: Ch[] = [];
  for (const [i, c] of (d.chains as unknown[]).entries()) {
    const ch = c as Partial<Ch>;
    if (!ch || typeof ch.kind !== "string" || !Array.isArray(ch.residues)) return { ok: false, error: `${f} chain ${i + 1} has no kind or residues.` };
    chains.push({ id: String(ch.id ?? i + 1), kind: ch.kind, name: String(ch.name ?? ch.id ?? ""), residues: ch.residues as RawRes[] });
  }
  const dna = chains.filter((c) => c.kind === "dna");
  const prot = chains.filter((c) => c.kind === "protein");
  if (dna.length !== 2) return { ok: false, error: `${f} should have 2 DNA chains; it has ${dna.length}.` };
  if (prot.length === 0) return { ok: false, error: `${f} has no protein chains.` };
  let atoms = 0;
  for (const c of chains) for (const r of c.residues) atoms += Array.isArray(r.atoms) ? r.atoms.length : 0;

  const bb = dna.map((c) => c.residues.map((r) => atomOf(r, "C4'")).filter((p): p is P3 => !!p));
  const c1 = dna.map((c) => c.residues.map((r) => atomOf(r, "C1'")));
  if (bb[0].length < 20 || bb[1].length < 20) return { ok: false, error: `${f} DNA chains have too few C4' atoms.` };

  // Frame: centre of the DNA, superhelix axis (least spread), dyad toward the middle letter of strand 1.
  const all = [...bb[0], ...bb[1]];
  const c: P3 = [0, 0, 0];
  for (const p of all) { c[0] += p[0] / all.length; c[1] += p[1] / all.length; c[2] += p[2] / all.length; }
  const cov = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of all) { const q = sub(p, c); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) cov[i][j] += q[i] * q[j]; }
  let y = smallestAxis(cov);
  if (dot(sub(bb[0][bb[0].length - 1], bb[0][0]), y) < 0) y = [-y[0], -y[1], -y[2]];
  const m0 = sub(bb[0][Math.floor(bb[0].length / 2)], c);
  const z = norm(sub(m0, [y[0] * dot(m0, y), y[1] * dot(m0, y), y[2] * dot(m0, y)]));
  const x = cross(y, z);
  const loc = (p: P3): P3 => { const q = sub(p, c); return [dot(q, x) / 10, dot(q, y) / 10, dot(q, z) / 10]; };

  const strands = bb.map((s) => s.map(loc));
  // Pair each letter of strand 1 with the nearest letter of strand 2.
  const rungs: [P3, P3][] = [];
  const partnerIdx: number[] = [];
  c1[0].forEach((a) => {
    if (!a) { partnerIdx.push(-1); return; }
    let best = -1, bd = Infinity;
    c1[1].forEach((b, j) => { if (b) { const dd = len(sub(a, b)); if (dd < bd) { bd = dd; best = j; } } });
    partnerIdx.push(best);
    if (best >= 0 && bd < 13) rungs.push([loc(a), loc(c1[1][best]!)]);
  });
  const pairMid = (i: number): P3 | null => {
    const a = atomOf(dna[0].residues[i], "C4'"), j = partnerIdx[i];
    const b = j >= 0 ? atomOf(dna[1].residues[j], "C4'") : null;
    return a && b ? loc(mid(a, b)) : null;
  };
  const n = dna[0].residues.length;
  const e0 = pairMid(0), e4 = pairMid(4), x0 = pairMid(n - 1), x4 = pairMid(n - 5);
  if (!e0 || !e4 || !x0 || !x4) return { ok: false, error: `${f} DNA ends are missing atoms.` };
  const pairEnds = (i: number): [P3, P3] => [loc(atomOf(dna[0].residues[i], "C4'")!), loc(atomOf(dna[1].residues[partnerIdx[i]], "C4'")!)];

  const histones = prot.map((ch) => {
    const pieces: P3[][] = [];
    let cur: P3[] = [];
    let prev: P3 | null = null;
    for (const r of ch.residues) {
      const a = atomOf(r, "CA");
      if (!a) continue;
      if (prev && len(sub(a, prev)) > 4.5 && cur.length) { if (cur.length > 2) pieces.push(cur); cur = []; }
      cur.push(loc(a)); prev = a;
    }
    if (cur.length > 2) pieces.push(cur);
    return { name: ch.name, pieces };
  });

  return {
    ok: true,
    model: {
      title: String(d.title ?? "Nucleosome core particle"), pdb: String(d.pdb ?? "1KX5"),
      citation: String(d.citation ?? ""), licence: String(d.licence ?? ""), atoms,
      strands, rungs, histones,
      entry: { at: e0, out: norm(sub(e0, e4)), pair: pairEnds(0) },
      exit: { at: x0, out: norm(sub(x0, x4)), pair: pairEnds(n - 1) },
    },
  };
}

/** Histone colour key for a chain name (H3, H4, H2A, H2B). */
export const histoneKind = (name: string) => {
  const k = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return ["h3", "h4", "h2a", "h2b"].includes(k) ? k : "h3";
};
