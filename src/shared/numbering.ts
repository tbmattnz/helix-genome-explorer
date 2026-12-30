// Amino acid numbers as textbooks give them. For the haemoglobin genes, textbooks count from the amino acid
// after the start methionine (the sickle cell change is Glu6Val; MRC Holland P102 HBB: c.20A>T; p.Glu6Val),
// while HELIX's data (variants.json meta.notes) counts the methionine as 1.
import { aaInfo } from "./protein";

export const TEXTBOOK_GENES = new Set(["HBB", "HBD", "HBG1", "HBG2", "HBA1", "HBA2"]);
export const textbookCounting = (gene: string) => TEXTBOOK_GENES.has(gene);

const FULL_TO_ONE: Record<string, string> = {};
for (const one of "ACDEFGHIKLMNPQRSTVWYU") FULL_TO_ONE[aaInfo(one).full.toLowerCase()] = one;
export const threeFromFull = (full: string) => {
  const one = FULL_TO_ONE[full.toLowerCase()];
  return one ? aaInfo(one).three : full;
};

export const databaseNote = (dataPosition: number) =>
  `Counted as textbooks do, from the amino acid after the start signal. Some databases count from the start signal and call this ${dataPosition}.`;

type Effect = { type?: unknown; position?: unknown; from?: unknown; to?: unknown } | null | undefined;

/** Effect text in textbook numbers for the haemoglobin genes; null for every other case (use the usual text). */
export function textbookEffect(gene: string, effect: Effect): { text: string; note: string } | null {
  if (!effect || !textbookCounting(gene) || effect.type !== "amino acid changed") return null;
  const p = effect.position, from = effect.from, to = effect.to;
  if (typeof p !== "number" || p < 2 || typeof from !== "string" || typeof to !== "string") return null;
  const n = p - 1;
  return {
    text: `Amino acid ${n} changes from ${from} to ${to} (${threeFromFull(from)}${n}${threeFromFull(to)}).`,
    note: databaseNote(p),
  };
}

/** Title for the amino acid panel. */
export function aminoTitle(gene: string, index: number, full: string, total: number, isStartMet: boolean): { title: string; note: string | null } {
  const f = (v: number) => v.toLocaleString("en");
  if (!textbookCounting(gene)) return { title: `${full}, ${f(index)} of ${f(total)}`, note: null };
  if (isStartMet) return { title: `${full}, the start signal`, note: "Textbooks do not count it, because it is removed from the finished protein. Some databases count it as 1." };
  return { title: `${full}, amino acid ${f(index - 1)} of ${f(total - 1)}`, note: databaseNote(index) };
}
