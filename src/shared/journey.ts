// The 3D journey: stop texts, sources, flight maths and the DNA models. Pure: no React, no three.js.
// Facts and sizes are from the sources listed in JOURNEY_SOURCES; genome numbers come from the data files.
import type { Chromosome } from "./genome";
import type { Region, RegionGene } from "./regions";
import { codonsFor, codingStartBp, letterAt, aaInfo } from "./protein";
import { textbookCounting } from "./numbering";

export const STOPS = ["nucleus", "chromosome", "packed", "helix", "letters", "change", "haemoglobin", "cell"] as const;
export type StopId = (typeof STOPS)[number];
export const LAST_STOP = STOPS.length - 1;
/** Every gene with letters ends here; HBB goes on into the stops that show why one letter matters. */
export const LETTERS_STOP = 4;
export const CHANGE_STOP = 5;
export const HB_STOP = 6;
export const CELL_STOP = 7;
/** The bar's words at the red blood cell stop, as the teacher wrote them. */
export const CELL_SHORT = "Long fibres bend the cell, so it can block small blood vessels.";
/** Stops that are a model, not measured data: the bar says so. */
export const MODEL_STOPS = [CELL_STOP];
/** The bar's words at the haemoglobin stop, as the teacher wrote them. */
export const HB_SHORT = "Without oxygen, the changed haemoglobin sticks to its neighbours.";
/** At these stops the journey waits for the student (it never flies on by itself). */
export const WAIT_STOPS = [CHANGE_STOP];

export type ChangeWords = { before: string; after: string; aaBefore: string; aaAfter: string; fullBefore: string; fullAfter: string; afterCountingStart: string };

export type StopText = { id: StopId; name: string; short: string; sentence: string; extra: string | null; scale: string; simplified: string; sources: string[] };

export type JourneyFocus = { chr: string; gene: string; fullName: string | null; strand: string | null };
export const DEFAULT_FOCUS: JourneyFocus = { chr: "11", gene: "HBB", fullName: null, strand: "-" };

export type NucInfo = { atoms: number } | { missing: string } | null;

function packedSimplified(nuc: NucInfo): string {
  const tail = "The same bead is repeated along the fibre, and the DNA between beads is a model; real beads pack less evenly.";
  if (nuc && "atoms" in nuc) {
    return `Each bead is drawn from the real positions of ${nuc.atoms.toLocaleString("en-AU")} atoms in the published structure PDB 1KX5: the backbone of each of the eight histone proteins and of both DNA strands is drawn as a smooth tube, not as single atoms. ${tail}`;
  }
  const why = nuc && "missing" in nuc ? `${nuc.missing}, so each` : "Each";
  return `${why} bead is built from the measurements of the published structure PDB 1KX5: about 1.7 turns of DNA around eight histone proteins, drawn as smooth tubes and lobes. ${tail}`;
}

export type HbInfo = { atoms: number; pdb: string } | null;

export function stopTexts(f: JourneyFocus, nuc: NucInfo = null, ch: ChangeWords | null = null, hb: HbInfo = null): StopText[] {
  const g = f.gene;
  const lettersSentence = g === "HBB"
    ? "You are between the real letters of HBB, a gene for haemoglobin, which carries oxygen in blood."
    : `You are between the real letters of ${g}${f.fullName ? `, ${f.fullName}` : ""}.`;
  return [
    {
      id: "nucleus", name: "Nucleus",
      short: `Inside the nucleus, 46 loose chromosomes surround you; chromosome ${f.chr} glows.`,
      sentence: "Inside the nucleus, 46 chromosomes lie loose and tangled, like long threads around you.",
      extra: `The two glowing threads are the two copies of chromosome ${f.chr}.`,
      scale: "A human cell nucleus is about 6 micrometres across (typically 5 to 10).",
      simplified: "Each chromosome is drawn as one fine fibre that keeps to its own region of the nucleus. The computer places the fibres and regions; they are not measured positions, and real fibres are far longer and finer.",
      sources: ["nucleus-wiki", "nucleus-bionumbers", "cremer-2010"],
    },
    {
      id: "chromosome", name: `Chromosome ${f.chr}`,
      short: `Chromosome ${f.chr} packs tight into two matching copies joined in the middle.`,
      sentence: `Chromosome ${f.chr} comes forward and packs tight into its familiar shape: two matching copies joined in the middle.`,
      extra: "Chromosomes only pack this tightly when a cell divides.",
      scale: "Each of the two copies is about 0.5 to 0.7 micrometres wide.",
      simplified: "The bands are real, from HELIX's data, and the length follows the chromosome's letter count. The smooth surface is simplified.",
      sources: ["chromatid-size", "genome-data"],
    },
    {
      id: "packed", name: "Packed DNA",
      short: "DNA winds round histone proteins, about 147 letters round each bead.",
      sentence: "Loosen the chromosome and you find DNA wound around proteins called histones, about 147 letters around each bead.",
      extra: null,
      scale: "Each bead is about 11 nanometres across.",
      simplified: packedSimplified(nuc),
      sources: nuc && "atoms" in nuc ? ["nucleosome-file", "pdb-1kx5", "davey-2002", "cutter-2015"] : ["pdb-1kx5", "davey-2002", "cutter-2015"],
    },
    {
      id: "helix", name: "Double helix",
      short: "DNA is a right-handed double helix with a wide groove and a narrow one.",
      sentence: "Fly along the groove: DNA is a right-handed double helix, turning once about every 10.5 letters, with a wide groove and a narrow one.",
      extra: "The wide groove is about 2.2 nanometres across, the narrow one about 1.2.",
      scale: "The helix is about 2 nanometres wide.",
      simplified: `A model built from the measured shape of DNA, carrying the real letters of ${g}. Each backbone is a smooth ribbon and each pair of letters a two-coloured block; single atoms are not shown.`,
      sources: ["watson-crick-1953", "wang-1979", "double-helix-wiki", "grooves"],
    },
    {
      id: "letters", name: "The letters",
      short: `These are real letters of ${g}, in the direction the gene is read.`,
      sentence: lettersSentence,
      extra: f.strand === "-"
        ? `${g} is read from the opposite strand, so these letters are shown in the direction the gene is read.`
        : `${g} is read along this strand, in the direction shown.`,
      scale: "Each pair of letters sits about 0.34 nanometres from the next.",
      simplified: "The letters are real, from HELIX's data. Each letter is a coloured block with its letter written on it.",
      sources: g === "HBB" ? ["hbb", "genome-data", "double-helix-wiki"] : ["genome-data", "double-helix-wiki"],
    },
    {
      id: "change", name: "One letter changes",
      short: ch ? `One pair of letters can differ: on the strand being read, ${ch.before} becomes ${ch.after}.` : "One pair of letters can differ between people.",
      sentence: ch
        ? `In some people one pair of letters in ${g} is different. On the strand being read, ${ch.before} becomes ${ch.after}, so ${ch.aaBefore} (${ch.fullBefore}) becomes ${ch.aaAfter} (${ch.fullAfter}).`
        : "In some people one pair of letters in this gene is different.",
      extra: ch
        ? `People who have two copies of this change have sickle cell disease. People who have one copy have sickle cell trait and are usually well. ${ch.aaAfter} is also written as ${ch.afterCountingStart} when the start amino acid is counted.`
        : null,
      scale: "Each pair of letters sits about 0.34 nanometres from the next.",
      simplified: "The letters and the change are real, from HELIX's data files gene-regions.json and variants.json (the sickle cell change, rs334). The helix is a model built from measured sizes.",
      sources: ["variant-data", "genome-data", "nhlbi-trait", "hbb", "hbs-numbering"],
    },
    {
      id: "haemoglobin", name: "Haemoglobin",
      short: HB_SHORT,
      sentence: `HBB holds the instructions for the beta chains of haemoglobin, the protein that carries oxygen in red blood cells. Each molecule has two alpha and two beta chains, and each chain holds a haem group that carries oxygen. In the changed haemoglobin, ${ch?.aaAfter ?? "Val 6"} of one molecule fits against a pocket of its neighbour.`,
      extra: null,
      scale: "One haemoglobin molecule is about 5 nanometres across.",
      simplified: hb
        ? `Drawn from the positions of ${hb.atoms.toLocaleString("en-AU")} atoms in the published structure PDB ${hb.pdb}, two molecules of the changed haemoglobin touching. Each chain's backbone is a smooth ribbon and single atoms are shown only where the two molecules touch.`
        : "Drawn from the published structure PDB 2HBS.",
      sources: ["hb-file", "pdb-2hbs", "harrington-1997", "hbb", "hb-size", "nhlbi-causes"],
    },
    {
      id: "cell", name: "Red blood cell",
      short: CELL_SHORT,
      sentence: "Without oxygen, the changed haemoglobin molecules join into long, stiff fibres inside the red blood cell. The fibres bend the round, flexible cell into a curved sickle shape, which can block small blood vessels.",
      extra: null,
      scale: "A red blood cell is about 7.5 micrometres across: roughly 1,500 haemoglobin molecules side by side.",
      simplified: "This stop is a model, not measured data. The number of fibres, their paths and the cell's shapes are drawn to show the idea; real cells hold many more fibres and sickle in many different shapes.",
      sources: ["nhlbi-causes", "hbb", "harrington-1997", "rbc-size", "hb-size"],
    },
  ];
}

export type JourneySource = { id: string; text: string; url: string };
export const JOURNEY_SOURCES: JourneySource[] = [
  { id: "curriculum", text: "Queensland Curriculum & Assessment Authority. (2023). Year 10 Science: Australian Curriculum v9.0, achievement standard aligned to content descriptions (AC9S10U01).", url: "https://www.qcaa.qld.edu.au/downloads/aciqv9/science/curriculum/ac9_science_yr10_as_cd_alignment.pdf" },
  { id: "nucleus-wiki", text: "Cell nucleus. (n.d.). In Wikipedia. Human cell nuclei are about six micrometres across.", url: "https://en.wikipedia.org/wiki/Cell_nucleus" },
  { id: "nucleus-bionumbers", text: "BioNumbers. Diameter of a typical mammalian nucleus, 5 to 10 micrometres (BNID 109953), citing Li, G. W., & Xie, X. S. (2011), Nature, 475, 308-315.", url: "https://bionumbers.hms.harvard.edu/bionumber.aspx?s=n&v=1&id=109953" },
  { id: "cremer-2010", text: "Cremer, T., & Cremer, M. (2010). Chromosome territories. Cold Spring Harbor Perspectives in Biology, 2(3), a003889. Each chromosome occupies its own region of the nucleus.", url: "https://doi.org/10.1101/cshperspect.a003889" },
  { id: "chromatid-size", text: "Goyal, M., & Goyal, R. (2026). The metaphase chromatin unit: A novel unit of higher-order chromosome organization in human mitotic cells. PLOS One, 21(11), e0361508. Chromatids about 500 to 700 nm wide; length L = 0.0329 x Mb + 0.043 micrometres.", url: "https://doi.org/10.1371/journal.pone.0361508" },
  { id: "pdb-1kx5", text: "PDB 1KX5: X-ray structure of the nucleosome core particle, NCP147, at 1.9 A resolution. wwPDB, CC0 1.0. Credit to its authors, Davey, Sargent, Luger, Maeder and Richmond.", url: "https://doi.org/10.2210/pdb1kx5/pdb" },
  { id: "nucleosome-file", text: "HELIX data file nucleosome-1kx5.json: heavy-atom positions of PDB 1KX5 by chain and residue, in angstroms, water and ions left out. PDB data files are public domain (CC0 1.0). Its citation: Davey et al. (2002), below.", url: "https://www.rcsb.org/structure/1KX5" },
  { id: "davey-2002", text: "Davey, C. A., Sargent, D. F., Luger, K., Maeder, A. W., & Richmond, T. J. (2002). Solvent mediated interactions in the structure of the nucleosome core particle at 1.9 A resolution. Journal of Molecular Biology, 319(5), 1097-1113.", url: "https://doi.org/10.1016/s0022-2836(02)00386-8" },
  { id: "cutter-2015", text: "Cutter, A. R., & Hayes, J. J. (2015). A brief review of nucleosome structure. FEBS Letters, 589(20PartA), 2914-2922. 147 base pairs in about 1.75 left-handed turns; a disc about 11 nm across and 5.5 nm high.", url: "https://doi.org/10.1016/j.febslet.2015.05.016" },
  { id: "watson-crick-1953", text: "Watson, J. D., & Crick, F. H. C. (1953). Molecular structure of nucleic acids: A structure for deoxyribose nucleic acid. Nature, 171(4356), 737-738.", url: "https://doi.org/10.1038/171737a0" },
  { id: "wang-1979", text: "Wang, J. C. (1979). Helical repeat of DNA in solution. Proceedings of the National Academy of Sciences, 76(1), 200-203. About 10.4 letters per turn in solution.", url: "https://doi.org/10.1073/pnas.76.1.200" },
  { id: "double-helix-wiki", text: "Nucleic acid double helix. (n.d.). In Wikipedia. B-DNA: right-handed, 10.4 to 10.5 base pairs per turn, about 23.7 A wide, 3.32 A rise per base pair.", url: "https://en.wikipedia.org/wiki/Nucleic_acid_double_helix" },
  { id: "grooves", text: "Bruker. Application note AN142: Imaging of the DNA double helix with PeakForce Tapping mode AFM. Major and minor grooves about 2.2 nm and 1.2 nm wide.", url: "https://www.bruker.com/en/products-and-solutions/microscopes/materials-afm/resource-library/an-142-imaging-of-the-dna-double-helix-with-peakforce-tapping-mode-atomic-force-microscopy.html" },
  { id: "hbb", text: "MedlinePlus Genetics. HBB gene: beta-globin is part of haemoglobin, which carries oxygen in red blood cells; haemoglobin has two beta-globin and two alpha-globin subunits, each bound to a haem that can hold one oxygen molecule. In sickle cell anaemia, valine replaces glutamic acid at position 6 of beta-globin (Glu6Val), and the changed subunits stick together into long, rigid molecules that bend red blood cells into a sickle shape and can block small blood vessels.", url: "https://medlineplus.gov/genetics/gene/hbb" },
  { id: "hb-file", text: "HELIX data file haemoglobin-s-2hbs.json: heavy-atom positions of PDB 2HBS (two molecules of haemoglobin S touching at the changed amino acid), by chain and residue, in angstroms, water left out. PDB data files are public domain (CC0 1.0).", url: "https://www.rcsb.org/structure/2HBS" },
  { id: "pdb-2hbs", text: "PDB 2HBS: The high resolution crystal structure of deoxyhemoglobin S, at 2.05 A resolution. wwPDB, CC0 1.0. Credit to its authors, Harrington, Adachi and Royer.", url: "https://www.rcsb.org/structure/2HBS" },
  { id: "harrington-1997", text: "Harrington, D. J., Adachi, K., & Royer, W. E. (1997). The high resolution crystal structure of deoxyhemoglobin S. Journal of Molecular Biology, 272(3), 398-407. Without oxygen, the changed valine fits a pocket on a neighbouring molecule; double strands of molecules are the building block of the sickle cell fibre.", url: "https://doi.org/10.1006/jmbi.1997.1253" },
  { id: "hb-size", text: "BioNumbers. Haemoglobin concentration in red blood cells (BNID 100936): a single haemoglobin molecule is about 5 nm across.", url: "https://bionumbers.hms.harvard.edu/bionumber.aspx?id=100936&ver=5" },
  { id: "nhlbi-causes", text: "National Heart, Lung, and Blood Institute. Sickle cell disease: causes and risk factors. Under low oxygen, haemoglobin S forms stiff strands that change the shape of the red blood cell; sickled cells are not flexible and can block or slow blood flow.", url: "https://www.nhlbi.nih.gov/health/sickle-cell-disease/causes" },
  { id: "nhlbi-trait", text: "National Heart, Lung, and Blood Institute. Sickle cell trait: people with sickle cell disease have two copies of the sickle cell gene (or one with another changed haemoglobin gene); people with one copy have sickle cell trait and usually have no symptoms.", url: "https://www.nhlbi.nih.gov/health/sickle-cell-disease/sickle-cell-trait" },
  { id: "rbc-size", text: "Giri, A., & Tamgadge, S. (2025). Red blood cells in health and disease. Journal of Microscopy and Ultrastructure, 13(3), 130-136. A red blood cell is a biconcave disc about 7.5 micrometres across and 2 to 3 micrometres thick.", url: "https://doi.org/10.4103/jmau.jmau_70_23" },
  { id: "hbs-numbering", text: "MRC Holland. SALSA MLPA Probemix P102 HBB, product description: the HbS change written c.20A>T; p.Glu6Val.", url: "https://www.mrcholland.com/products/39381/Product%20Description%20P102-D1%20HBB-v06.pdf" },
  { id: "variant-data", text: "HELIX data file variants.json: the sickle cell change (rs334) in HBB, its letters and its effect on the protein, checked against gene-regions.json.", url: "" },
  { id: "genome-data", text: "HELIX data files: genome-overview.json, genes.json and gene-regions.json. Their own sources are listed in the genome Sources below.", url: "" },
];

/** Words in the curriculum line that open an experiment (a Cell division run, or Inheritance). */
export type ExperimentLink = "meiosis" | "mitosis" | "inheritance";

// ---- Curriculum strip (exact words of AC9S10U01; some words are live) ----
export const CURRICULUM = {
  label: "Australian Curriculum: Science, Year 10",
  code: "AC9S10U01",
  parts: [
    { t: "explain the role of " },
    { t: "meiosis", exp: "meiosis" },
    { t: " and " },
    { t: "mitosis", exp: "mitosis" },
    { t: " and the function of " },
    { t: "chromosomes", stop: 1 },
    { t: ", " },
    { t: "DNA", stop: 3 },
    { t: " and " },
    { t: "genes", stop: 4 },
    { t: " in heredity and predict patterns of Mendelian " },
    { t: "inheritance", exp: "inheritance" },
  ] as { t: string; stop?: number; exp?: ExperimentLink }[],
};

// ---- Flight ----
export const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
/** How much bigger a level grows as you fly from it into the next (the default). */
export const ZOOM = 14;
/** Scale of the packed DNA stop at rest (screen units per nanometre); the helix stop is 1 per nanometre. */
export const PACKED_REST = 0.42;
/** Growth from each level into the next: from packed DNA it is exactly the helix's own scale, so the DNA strand grows into the helix. */
/** From "One letter changes" on, the view pulls back (below 1): from the letters out to a whole protein, then a cell. */
export const ZOOMS = [ZOOM, ZOOM, 1 / PACKED_REST, 1.8, 2.4, 1 / 3, 1 / 6];
/** When a level fades in (on the way to it) and out (on the way past it), as parts of the flight between stops. */
const FADE_IN: [number, number][] = [[0.35, 0.8], [0.35, 0.8], [0.62, 0.92], [0.35, 0.8], [0.35, 0.7], [0.42, 0.85], [0.45, 0.88], [0.45, 0.88]];
const FADE_OUT: [number, number][] = [[0.45, 0.9], [0.25, 0.58], [0.45, 0.9], [0.05, 0.35], [0.05, 0.4], [0.05, 0.42], [0.45, 0.9]];
export type LevelState = { opacity: number; scale: number; pivot: number };

/** Level k at journey position p: growing in from the previous focus, at rest, or growing past you into the next. */
export function levelState(p: number, k: number): LevelState | null {
  const d = p - k;
  if (d <= -1 || d >= 1) return null;
  if (d < 0) {
    const [a, b] = FADE_IN[k] ?? FADE_IN[0];
    return { opacity: smoothstep(a, b, d + 1), scale: Math.pow(ZOOMS[k - 1] ?? ZOOM, d), pivot: 0 };
  }
  const [a, b] = FADE_OUT[k] ?? FADE_OUT[0];
  return { opacity: 1 - smoothstep(a, b, d), scale: Math.pow(ZOOMS[k] ?? ZOOM, d), pivot: smoothstep(0, 0.4, d) };
}

/** One flight step toward the target, eased near the end. Returns the new position. */
export function flyStep(p: number, target: number, dt: number, speed: number): number {
  const d = target - p;
  if (Math.abs(d) < 1e-4) return target;
  const v = speed * (0.25 + 0.75 * Math.min(1, Math.abs(d) * 2.5));
  const step = Math.sign(d) * Math.min(Math.abs(d), v * dt);
  return p + step;
}

export function rng(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- Chromosome size (doi:10.1371/journal.pone.0361508: L um = 0.0329 x Mb + 0.043) ----
export const metaphaseLengthUm = (lengthBp: number) => 0.0329 * (lengthBp / 1e6) + 0.043;
export const CHROMATID_WIDTH_UM = 0.6; // within the measured 0.5 to 0.7

/** The band a position falls in, for labels like 11p15.4. */
export function bandAt(c: Chromosome, bp: number): string | null {
  const b = c.bands.find((x) => bp >= x.startBp && bp < x.endBp);
  return b ? `${c.name}${b.name}` : null;
}

// ---- Nucleosome (measurements of PDB 1KX5: doi:10.1016/s0022-2836(02)00386-8 and doi:10.1016/j.febslet.2015.05.016) ----
export const NUCLEOSOME = { letters: 147, turns: 1.7, radiusNm: 4.18, riseNmPerTurn: 3.0, discNm: 11, heightNm: 5.5 };

// ---- B-DNA model ----
export const BDNA = { riseNm: 0.34, lettersPerTurn: 10.5, radiusNm: 1.0, minorGrooveDeg: 144 };

const SWAP: Record<string, string> = { A: "T", T: "A", C: "G", G: "C" };
export const partner = (b: string) => SWAP[b] ?? "N";

export type HelixLetter = { base: string; pos: number };
export type LetterCodon = { index: number; label: string; from: number; to: number };

/**
 * The first codons of a gene, in the order the gene is read, while their letters sit side by side on the DNA
 * (no intron inside). Letters are the gene's own strand (swapped for "-" genes), so they read like the protein.
 */
export function geneLetters(r: Region, g: RegionGene, maxCodons = 7): { letters: HelixLetter[]; codons: LetterCodon[] } {
  const codons = codonsFor(r, g);
  const letters: HelixLetter[] = [];
  const out: LetterCodon[] = [];
  for (const c of codons) {
    if (out.length >= maxCodons || !c.bases || c.parts.length > 1) break;
    const last = letters[letters.length - 1];
    if (last && Math.abs(c.positions[0] - last.pos) !== 1) break;
    const from = letters.length;
    c.positions.forEach((p, i) => letters.push({ base: c.bases![i], pos: p }));
    const info = c.aa ? aaInfo(c.aa) : null;
    const n = textbookCounting(g.name) ? c.index - 1 : c.index;
    const label = !info ? "?" : c.stop ? "Stop" : c.index === 1 && c.aa === "M" ? `${info.three}, start` : `${info.three} ${n}`;
    out.push({ index: c.index, label, from, to: letters.length - 1 });
  }
  return { letters, codons: out };
}

/** A run of real letters from the start of coding, in the direction the gene is read (for the helix stop). */
export function geneStretch(r: Region, g: RegionGene, n: number): HelixLetter[] {
  const cs = codingStartBp(g);
  if (cs === null) return [];
  const minus = g.strand === "-";
  const out: HelixLetter[] = [];
  for (let i = 0; i < n; i++) {
    const p = minus ? cs - i : cs + i;
    const l = letterAt(r, p);
    if (!l) break;
    out.push({ base: minus ? partner(l) : l, pos: p });
  }
  return out;
}
