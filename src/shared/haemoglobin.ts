// Reading haemoglobin-s-2hbs.json (PDB 2HBS: two haemoglobin S molecules touching), following its notes:
// atoms and haem = [element, atom name, x, y, z] in angstroms, centred on the middle; n uses the traditional
// numbering without the start amino acid, so the changed amino acid is VAL 6 in every beta chain.
// Pure: no React, no three.js. Output in nanometres.
export const HB_FILE = "haemoglobin-s-2hbs.json";
/** The contact the stop shows: Val 6 of chain H against Phe 85 and Leu 88 of chain B (all listed in the file's contact). */
export const HB_CONTACT = { chain: "H", n: 6, partnerChain: "B", partners: [85, 88] };

export type P3 = [number, number, number];
export type HbChain = { id: string; molecule: 1 | 2; kind: "alpha" | "beta"; trace: P3[]; haem: P3[]; haemCentre: P3 | null };
export type HbResidue = { chain: string; n: number; name: string; side: P3[]; ca: P3 };
export type HbModel = {
  chains: HbChain[]; atoms: number; centres: [P3, P3]; contactPoint: P3;
  changed: HbResidue; partners: HbResidue[]; citation: string; licence: string; pdb: string;
};
export type HbResult = { ok: true; model: HbModel } | { ok: false; error: string };

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const nm = (a: unknown[]): P3 | null => {
  const [x, y, z] = [a[2], a[3], a[4]];
  return typeof x === "number" && typeof y === "number" && typeof z === "number" ? [x / 10, y / 10, z / 10] : null;
};
const mean = (ps: P3[]): P3 => {
  const s: P3 = [0, 0, 0];
  for (const p of ps) { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }
  return [s[0] / ps.length, s[1] / ps.length, s[2] / ps.length];
};
const BACKBONE = new Set(["N", "C", "O", "OXT"]);
const THREE: Record<string, string> = { VAL: "Val", PHE: "Phe", LEU: "Leu", ALA: "Ala", ASP: "Asp", THR: "Thr", GLU: "Glu" };
export const residueName = (r: HbResidue) => `${THREE[r.name] ?? r.name} ${r.n}`;

export function parseHaemoglobin(raw: unknown, file = HB_FILE): HbResult {
  if (!isObj(raw)) return { ok: false, error: `${file} is not a JSON object` };
  if (raw.units !== "angstrom") return { ok: false, error: `${file} units is not "angstrom"` };
  if (!Array.isArray(raw.chains) || raw.chains.length === 0) return { ok: false, error: `${file} has no chains list` };
  const chains: HbChain[] = [];
  const residues = new Map<string, HbResidue>();
  let atoms = 0;
  for (const c of raw.chains) {
    if (!isObj(c) || typeof c.id !== "string" || !Array.isArray(c.residues)) return { ok: false, error: `${file} has a chain without an id or residues` };
    if (c.molecule !== 1 && c.molecule !== 2) return { ok: false, error: `${file} chain ${c.id} molecule is not 1 or 2` };
    if (c.kind !== "alpha" && c.kind !== "beta") return { ok: false, error: `${file} chain ${c.id} kind is not alpha or beta` };
    const trace: P3[] = [];
    for (const r of c.residues) {
      if (!isObj(r) || typeof r.n !== "number" || !Array.isArray(r.atoms)) return { ok: false, error: `${file} chain ${c.id} has a residue without n or atoms` };
      let ca: P3 | null = null;
      const side: P3[] = [];
      for (const a of r.atoms) {
        if (!Array.isArray(a)) continue;
        const p = nm(a);
        if (!p) continue;
        atoms++;
        if (a[1] === "CA") ca = p;
        if (!BACKBONE.has(String(a[1]))) side.push(p);
      }
      if (ca) {
        trace.push(ca);
        residues.set(`${c.id}:${r.n}`, { chain: c.id, n: r.n, name: String(r.name ?? ""), side, ca });
      }
    }
    if (trace.length < 4) return { ok: false, error: `${file} chain ${c.id} has too few backbone atoms` };
    const haem: P3[] = [];
    if (Array.isArray(c.haem)) for (const a of c.haem) { if (Array.isArray(a)) { const p = nm(a); if (p) { haem.push(p); atoms++; } } }
    chains.push({ id: c.id, molecule: c.molecule, kind: c.kind, trace, haem, haemCentre: haem.length ? mean(haem) : null });
  }
  for (const m of [1, 2] as const) {
    const mine = chains.filter((c) => c.molecule === m);
    if (mine.filter((c) => c.kind === "alpha").length !== 2 || mine.filter((c) => c.kind === "beta").length !== 2) return { ok: false, error: `${file} molecule ${m} does not have two alpha and two beta chains` };
  }
  const changed = residues.get(`${HB_CONTACT.chain}:${HB_CONTACT.n}`);
  if (!changed || changed.name !== "VAL") return { ok: false, error: `${file} chain ${HB_CONTACT.chain} has no VAL ${HB_CONTACT.n}` };
  const listed = Array.isArray(raw.contact) ? raw.contact.filter(isObj) : [];
  const partners: HbResidue[] = [];
  for (const n of HB_CONTACT.partners) {
    if (!listed.some((x) => x.chain === HB_CONTACT.chain && x.n === HB_CONTACT.n && x.touches_chain === HB_CONTACT.partnerChain && x.touches_n === n)) {
      return { ok: false, error: `${file} contact does not list chain ${HB_CONTACT.partnerChain} ${n} touching ${HB_CONTACT.chain} ${HB_CONTACT.n}` };
    }
    const r = residues.get(`${HB_CONTACT.partnerChain}:${n}`);
    if (!r) return { ok: false, error: `${file} chain ${HB_CONTACT.partnerChain} has no residue ${n}` };
    partners.push(r);
  }
  const centres = [1, 2].map((m) => mean(chains.filter((c) => c.molecule === m).flatMap((c) => c.trace))) as [P3, P3];
  const contactPoint = mean([...changed.side, ...partners.flatMap((p) => p.side)]);
  return {
    ok: true,
    model: {
      chains, atoms, centres, contactPoint, changed, partners,
      citation: typeof raw.citation === "string" ? raw.citation : "", licence: typeof raw.licence === "string" ? raw.licence : "",
      pdb: typeof raw.pdb === "string" ? raw.pdb : "2HBS",
    },
  };
}
