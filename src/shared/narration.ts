// What Listen says. Pure: no React. Every word comes from text HELIX already shows: for a story stop, the sentence in
// the bottom bar and one or two sentences from that stop's "About this view"; for a tour step, its text on screen.
import type { StopId, StopText } from "./journey";

/** Split into sentences (ends at . ! or ? followed by a space and a capital or digit). */
export function sentences(s: string | null): string[] {
  if (!s) return [];
  return s.split(/(?<=[.!?])\s+(?=[A-Z0-9])/).map((x) => x.trim()).filter(Boolean);
}

type Field = "sentence" | "extra" | "scale" | "simplified";
/** Which About sentences follow the bar's sentence at each stop: [field, sentence numbers]. */
const PICKS: Record<StopId, [Field, number[]][]> = {
  nucleus: [["extra", [0]], ["scale", [0]]],
  chromosome: [["extra", [0]], ["scale", [0]]],
  packed: [["scale", [0]]],
  helix: [["extra", [0]], ["scale", [0]]],
  letters: [["sentence", [0]], ["extra", [0]]],
  change: [["extra", [0, 1]]],
  haemoglobin: [["sentence", [0]], ["scale", [0]]],
  cell: [["sentence", [0]], ["simplified", [0]]],
};

/** The caption for a story stop: exactly the words read aloud. */
export function stopCaption(t: StopText): string {
  const out = [t.short.trim()];
  for (const [f, idx] of PICKS[t.id]) {
    const ss = sentences(t[f]);
    for (const i of idx) if (ss[i] && !out.includes(ss[i])) out.push(ss[i]);
  }
  return out.join(" ");
}

/** A tour step's caption: its text on screen as one paragraph, then its "Ask the class" question when it has one. */
export function tourCaption(text: string, question: string | null = null): string {
  const body = text.replace(/\s*\n+\s*/g, " ").trim();
  return question ? `${body} Ask the class: ${question.trim()}` : body;
}

/**
 * The same words as the voice is given them: gene names and codons spelled out as letters (H B B, G A G), so they
 * are said as letters. Nothing else changes.
 */
export function speechText(caption: string): string {
  return caption
    .replace(/\b([A-Z][a-z]{2})(\d+)([A-Z][a-z]{2})\b/g, "$1 $2 $3")
    .replace(/\bgnomAD\b/g, "gnome A D")
    .replace(/\b[A-Z]{2,}\d*\b/g, (m) => m.split("").join(" "));
}
