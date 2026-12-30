// The sickle cell change at the end of the HBB journey, read from HELIX's data: the HBB letters in gene-regions.json
// and the variant rs334 in variants.json (meta.notes: for a "-" strand gene the change reads as the complementary
// letter in the gene's own direction). Pure: no React, no three.js.
import type { Region, RegionGene } from "./regions";
import { aaInfo, codonsFor, type Codon } from "./protein";
import { applyVariant, type Variant } from "./variantView";
import { textbookCounting } from "./numbering";

export const SICKLE_GENE = "HBB";
export const SICKLE_VARIANT = "rs334";

export type ChangeLetter = { base: string; changedBase: string; pos: number; changed: boolean };
export type ChangeCodon = { index: number; from: number; to: number; before: string; after: string; changed: boolean };
export type ChangeView = {
  letters: ChangeLetter[]; // three codons in reading order, the changed one in the middle
  codons: ChangeCodon[];
  at: number; // index in letters of the changed letter
  codonBefore: string; codonAfter: string; // e.g. GAG, GTG (strand being read)
  aaBefore: string; aaAfter: string; // e.g. Glu 6, Val 6
  fullBefore: string; fullAfter: string; // glutamic acid, valine
  number: number; dataNumber: number; // 6 as textbooks count it; 7 counting the start amino acid
  aaAfterCountingStart: string; // e.g. Val 7
  variantId: string;
};
export type ChangeResult = { ok: true; view: ChangeView } | { ok: false; error: string };

const whole = (c: Codon | undefined) => !!c && !!c.bases && c.parts.length === 1;

export function buildChange(r: Region, g: RegionGene, v: Variant | null | undefined): ChangeResult {
  if (!v) return { ok: false, error: `variants.json has no ${SICKLE_VARIANT}, the sickle cell change` };
  if (v.kind !== "one letter changed" || v.endBp - v.startBp !== 1) return { ok: false, error: `${v.id} in variants.json is not a change of one letter` };
  const ref = codonsFor(r, g);
  const alt = applyVariant(r, g, v).codons;
  const k = ref.findIndex((c) => c.positions.includes(v.startBp));
  if (k < 1 || k + 1 >= ref.length) return { ok: false, error: `${v.id} does not lie inside the coding letters of ${g.name}` };
  const three = [ref[k - 1], ref[k], ref[k + 1]];
  if (!three.every(whole)) return { ok: false, error: `The letters around ${v.id} are split by an intron, so the change cannot be shown` };
  for (let i = 1; i < 3; i++) if (Math.abs(three[i].positions[0] - three[i - 1].positions[2]) !== 1) return { ok: false, error: `The letters around ${v.id} are not side by side` };
  const altOf = (c: Codon) => alt.find((a) => a.index === c.index);
  const t = textbookCounting(g.name);
  const num = (c: Codon) => (t ? c.index - 1 : c.index);
  const name = (aa: string | null, n: number) => (aa ? `${aaInfo(aa).three} ${n}` : "?");
  const letters: ChangeLetter[] = [];
  const codons: ChangeCodon[] = [];
  for (const c of three) {
    const a = altOf(c);
    if (!a?.bases) return { ok: false, error: `${v.id} could not be applied to the letters of ${g.name}` };
    const from = letters.length;
    c.positions.forEach((p, i) => letters.push({ base: c.bases![i], changedBase: a.bases![i], pos: p, changed: c.bases![i] !== a.bases![i] }));
    codons.push({ index: c.index, from, to: letters.length - 1, before: name(c.aa, num(c)), after: name(a.aa, num(c)), changed: c.aa !== a.aa });
  }
  const at = letters.findIndex((l) => l.changed);
  const mid = three[1], midAlt = altOf(mid)!;
  if (at < 0 || !mid.aa || !midAlt.aa || mid.aa === midAlt.aa) return { ok: false, error: `${v.id} does not change an amino acid of ${g.name}` };
  return {
    ok: true,
    view: {
      letters, codons, at,
      codonBefore: mid.bases!, codonAfter: midAlt.bases!,
      aaBefore: name(mid.aa, num(mid)), aaAfter: name(midAlt.aa, num(mid)),
      fullBefore: aaInfo(mid.aa).full.toLowerCase(), fullAfter: aaInfo(midAlt.aa).full.toLowerCase(),
      number: num(mid), dataNumber: mid.index, variantId: v.id,
      aaAfterCountingStart: name(midAlt.aa, mid.index),
    },
  };
}
