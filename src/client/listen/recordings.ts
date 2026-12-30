import { voiceFile } from "./voiceFiles";
import type { Line } from "./store";

// The recorded lines (voice/*.mp3): AI-generated speech, recorded once while building. Each recording keeps the exact
// words it was made from: when the words on screen no longer match (a data file was changed), HELIX reads the new
// words with the device's own voice instead of playing an out-of-date recording.
type Rec = { caption: string; src: string | null };

export const STORY_RECORDINGS: Rec[] = [
  { caption: "Inside the nucleus, 46 loose chromosomes surround you; chromosome 11 glows. The two glowing threads are the two copies of chromosome 11. A human cell nucleus is about 6 micrometres across (typically 5 to 10).", src: voiceFile("story-0.mp3") },
  { caption: "Chromosome 11 packs tight into two matching copies joined in the middle. Chromosomes only pack this tightly when a cell divides. Each of the two copies is about 0.5 to 0.7 micrometres wide.", src: voiceFile("story-1.mp3") },
  { caption: "DNA winds round histone proteins, about 147 letters round each bead. Each bead is about 11 nanometres across.", src: voiceFile("story-2.mp3") },
  { caption: "DNA is a right-handed double helix with a wide groove and a narrow one. The wide groove is about 2.2 nanometres across, the narrow one about 1.2. The helix is about 2 nanometres wide.", src: voiceFile("story-3.mp3") },
  { caption: "These are real letters of HBB, in the direction the gene is read. You are between the real letters of HBB, a gene for haemoglobin, which carries oxygen in blood. HBB is read from the opposite strand, so these letters are shown in the direction the gene is read.", src: voiceFile("story-4.mp3") },
  { caption: "One pair of letters can differ: on the strand being read, GAG becomes GTG. People who have two copies of this change have sickle cell disease. People who have one copy have sickle cell trait and are usually well.", src: voiceFile("story-5.mp3") },
  { caption: "Without oxygen, the changed haemoglobin sticks to its neighbours. HBB holds the instructions for the beta chains of haemoglobin, the protein that carries oxygen in red blood cells. One haemoglobin molecule is about 5 nanometres across.", src: voiceFile("story-6.mp3") },
  { caption: "Long fibres bend the cell, so it can block small blood vessels. Without oxygen, the changed haemoglobin molecules join into long, stiff fibres inside the red blood cell. This stop is a model, not measured data.", src: voiceFile("story-7.mp3") },
];

export const TOUR_RECORDINGS: Record<string, Rec[]> = {
  "chromosome-to-protein": [
    { caption: "These are the 24 different human chromosomes, drawn to scale. Together they hold 3,088,269,832 letters of DNA and 19,398 protein-coding genes. The bars beside each chromosome show where the genes are. Ask the class: Which chromosomes look crowded with genes for their size, and which look nearly empty?", src: voiceFile("tour-c2p-0.mp3") },
    { caption: "Chromosome 11 has 135,086,622 letters and 1,280 protein-coding genes. The genes are not spread evenly. Some stretches are packed with them and others have very few.", src: voiceFile("tour-c2p-1.mp3") },
    { caption: "This is HBB, the gene for beta-globin, part of the haemoglobin that carries oxygen in your blood. It is 1,608 letters long. On a chromosome of 135,086,622 letters, that is a very small target. Ask the class: If chromosome 11 were a road 135 kilometres long, about how long would HBB be?", src: voiceFile("tour-c2p-2.mp3") },
    { caption: "Up close, HBB is in pieces. The boxes are its 3 exons, and the thin lines between them are introns, which are cut out before the protein is made. Its neighbour HBD is built the same way. Both genes are read from right to left.", src: voiceFile("tour-c2p-3.mp3") },
    { caption: "Here are the DNA letters where the coding part of HBB begins. Read in threes in the gene's direction, each group of three letters stands for one amino acid. The first is always methionine. The whole protein is 147 amino acids long. Ask the class: Only 444 of the gene's 1,608 letters are coding. What fraction is that, and what is the rest for?", src: voiceFile("tour-c2p-4.mp3") },
  ],
  "one-letter": [
    { caption: "HBB carries the instructions for beta-globin. Two markers sit above the gene. Each one marks a place where some people's DNA differs from the reference by one letter.", src: voiceFile("tour-one-0.mp3") },
    { caption: "This is the sickle cell change. At position 5,227,001 the reference has T and this version has A. Nothing else in the gene is different.", src: voiceFile("tour-one-1.mp3") },
    { caption: "With the variant version showing, amino acid 6 is valine where the reference has glutamic acid (textbooks call this change Glu6Val; the app's letters count the starting methionine as 1, so it sits at the 7th codon). That one swap changes how haemoglobin molecules stick together when oxygen is low. Ask the class: The protein has 147 amino acids. Why can changing just one of them matter so much?", src: voiceFile("tour-one-2.mp3") },
    { caption: "A different change, one letter along, alters the same amino acid in another way. Here amino acid 6 becomes lysine (Glu6Lys). The result is a version of haemoglobin called haemoglobin C.", src: voiceFile("tour-one-3.mp3") },
    { caption: "Among the people in gnomAD, about 1 in 380 gene copies carries the sickle cell change. It is much more common in places where malaria has been common, because people with one copy are partly protected against malaria. Ask the class: People with two copies have sickle cell disease. How can a version that causes disease stay common in some parts of the world?", src: voiceFile("tour-one-4.mp3") },
  ],
  "three-kinds-of-change": [
    { caption: "This change is not in a coding part of any gene. It lies in an intron of MCM6, 13,907 letters before the coding part of LCT begins, and no protein changes. It sits in a switch that controls LCT, and people with this version usually keep making lactase, the enzyme that digests milk sugar, as adults. Ask the class: How can a change alter what a body does without altering any protein?", src: voiceFile("tour-three-0.mp3") },
    { caption: "In ACTN3, one changed letter turns the code for arginine into a stop signal. The protein ends after 576 of its 901 amino acids. Among the people in gnomAD, 43.9% of gene copies carry this version, and people with two copies are healthy. Ask the class: What does it tell you about a protein if many healthy people make none of it?", src: voiceFile("tour-three-1.mp3") },
    { caption: "In CFTR, three letters are missing in this version. The reading in threes carries on unbroken, but one amino acid, phenylalanine at position 508, is left out of a protein that is 1,480 amino acids long. People with two copies of this version have cystic fibrosis. Ask the class: Why does losing three letters do less damage to the reading than losing one or two would?", src: voiceFile("tour-three-2.mp3") },
    { caption: "You have seen a change that alters no protein, a change that removes more than a third of one, and a change that removes a single amino acid. The size of a change in the DNA does not tell you the size of its effect on a person. Ask the class: Which of the three changes alters its protein most? Which matters most for health? Are those the same?", src: voiceFile("tour-three-3.mp3") },
  ],
};

export function storyLine(stop: number, caption: string): Line {
  const r = STORY_RECORDINGS[stop];
  return { key: `story-${stop}`, caption, src: r && r.caption === caption ? r.src : null };
}
export function tourLine(tourId: string, step: number, caption: string): Line {
  const r = TOUR_RECORDINGS[tourId]?.[step];
  return { key: `tour-${tourId}-${step}`, caption, src: r && r.caption === caption ? r.src : null };
}
