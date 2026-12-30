// Where each fact in the Cell division experiment comes from (checked pages; see the app's Sources).
export type ExpSource = { id: string; text: string; url: string; supports: string };

export const EXPERIMENT_SOURCES: ExpSource[] = [
  { id: "nhgri-mitosis", text: "National Human Genome Research Institute. Mitosis. Talking Glossary of Genomic and Genetic Terms.", url: "https://www.genome.gov/genetics-glossary/Mitosis",
    supports: "A cell copies each chromosome, then gives one copy to each of two new cells, which have the same chromosomes." },
  { id: "nhgri-meiosis", text: "National Human Genome Research Institute. Meiosis. Talking Glossary of Genomic and Genetic Terms.", url: "https://www.genome.gov/genetics-glossary/Meiosis",
    supports: "Two rounds of division make four cells with one set of chromosomes, the egg or sperm. Humans have 46 chromosomes in almost every cell; each egg or sperm has 23." },
  { id: "openstax-cell-cycle", text: "OpenStax. (2018). Biology for AP Courses 2e, 10.2 The cell cycle. OpenStax, Rice University. CC BY 4.0.", url: "https://openstax.org/books/biology-ap-courses-2e/pages/10-2-the-cell-cycle",
    supports: "Chromosomes are copied in interphase (S phase); mitosis runs through prophase, metaphase, anaphase and telophase, then cytokinesis, giving two genetically identical cells; mitosis is used for growth and tissue repair." },
  { id: "openstax-meiosis", text: "OpenStax. (2018). Biology 2e, Chapter 11 summary: 11.1 The process of meiosis. OpenStax, Rice University. CC BY 4.0.", url: "https://openstax.org/books/biology-2e/pages/11-chapter-summary",
    supports: "DNA is copied once before meiosis; partner chromosomes pair and cross over, swapping matching pieces; how the pairs line up at metaphase I is random; two divisions give four cells with half the chromosomes, all genetically different, used for sexual reproduction." },
];

/** Sources for the Inheritance experiment (checked pages; see the app's Sources). */
export const INHERITANCE_SOURCES: ExpSource[] = [
  { id: "cdc-trait", text: "Centers for Disease Control and Prevention. What you should know about sickle cell trait (fact sheet CS252247-A).", url: "https://www.cdc.gov/sickle-cell/media/files/factsheet_sickle_cell_trait.pdf",
    supports: "Everyone has two genes for beta-globin, one from each parent. One sickle cell version and one usual version is sickle cell trait: not a mild form of the disease, usually no symptoms. If both parents have the trait, each child has a 1 in 4 chance of sickle cell anaemia, 1 in 2 of the trait, and 1 in 4 of neither." },
  { id: "nhlbi-trait", text: "National Heart, Lung, and Blood Institute. Sickle cell trait.", url: "https://www.nhlbi.nih.gov/health/sickle-cell-disease/sickle-cell-trait",
    supports: "Sickle cell trait is one copy of the sickle cell gene from one parent; most people with the trait have no symptoms. Sickle cell disease is two copies, or one with another changed haemoglobin gene." },
  { id: "medlineplus-scd", text: "MedlinePlus Genetics. Sickle cell disease. National Library of Medicine.", url: "https://medlineplus.gov/genetics/condition/sickle-cell-disease",
    supports: "Two copies of the version that makes haemoglobin S is sickle cell anaemia (HbSS), the most common form. Other forms come from S with another HBB version, such as haemoglobin C (HbSC) or beta thalassaemia (HbS beta thalassaemia). The pattern is autosomal recessive." },
  { id: "medlineplus-chances", text: "MedlinePlus Genetics. If a genetic disorder runs in my family, what are the chances that my children will have the condition? National Library of Medicine.", url: "https://medlineplus.gov/genetics/understanding/inheritance/riskassessment",
    supports: "For two carriers, the chances are 25%, 50% and 25% with each pregnancy, and they apply to each child afresh." },
];

/** One sentence per run for the comparison: what the new cells are for, and whether they match. */
export const COMPARE_SENTENCE = {
  mitosis: "Two new body cells, for growth and repair: they match the first cell and each other.",
  meiosis: "Four cells with half the chromosomes, for making egg or sperm cells in sexual reproduction: no two match.",
};
