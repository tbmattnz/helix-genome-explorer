# Data provenance and reuse

Terms checked against provider sources on 16 November 2026. Two protein structure files were added in version 2.0.0; their licence statements were not rechecked online for this version. The seven JSON files retain their original source, coordinate and transformation notes. Original upstream download dates and generator scripts were not included in the app export. `data-manifest.json` records SHA-256 hashes of the distributed snapshots.

| Source | Used for | Terms and evidence |
|---|---|---|
| GRCh38/hg38, Genome Reference Consortium via UCSC | Chromosome lengths and DNA sequences for selected regions | UCSC permits public and commercial reuse of table and file data, subject to source-specific exceptions. The hg38 assembly README lists no additional reuse restriction. [UCSC data terms](https://genome.ucsc.edu/license/), [hg38 README](https://hgdownload.soe.ucsc.edu/goldenPath/hg38/bigZips/README.txt). No liftOver chains or restricted clinical tracks are included. |
| UCSC hg38 cytoBand | Chromosome bands and centromere locations | Same UCSC data-use terms. [Source directory](https://hgdownload.soe.ucsc.edu/goldenPath/hg38/database/). |
| GENCODE release 46 / Ensembl 112 | Gene coordinates, coding parts, proteins and density counts | Provider policy permits use without restrictions; this is not labelled MIT or CC0 here. [Release 46](https://www.gencodegenes.org/human/release_46.html), [official UCSC GENCODE policy](https://github.com/ucscGenomeBrowser/kent/blob/master/src/hg/makeDb/trackDb/wgEncodeGencodeCredits1.shared.html). Inputs: basic annotation GTF and protein translations FASTA. |
| HGNC | Approved full gene names | CC0. Attribution recommended. [HGNC licence](https://www.genenames.org/about/license/). Input: hgnc_complete_set.txt; exact retrieval date unavailable. |
| gnomAD v4, API dataset gnomad_r4 | Eleven variants' positions, alleles and aggregate counts | Primary exome/genome data are CC0. [Official terms](https://gnomad.broadinstitute.org/policies), [policy source](https://github.com/broadinstitute/gnomad-browser/blob/main/browser/about/policies/terms.md). Restricted annotations such as SpliceAI are not included. Respect the provider's no-reidentification policy. Effects are calculated locally from the reference sequence and coding intervals. |
| Protein Data Bank entry 1KX5 | `nucleosome-1kx5.json`: atom positions of a nucleosome, drawn at the Packed DNA stop | CC0 1.0. Credit the authors: Davey CA, Sargent DF, Luger K, Maeder AW, Richmond TJ (2002) J Mol Biol 319:1097-1113, [doi:10.1016/S0022-2836(02)00386-8](https://doi.org/10.1016/S0022-2836%2802%2900386-8). [Entry](https://www.rcsb.org/structure/1KX5). |
| Protein Data Bank entry 2HBS | `haemoglobin-s-2hbs.json`: atom positions of two touching haemoglobin S molecules, drawn at the Haemoglobin stop | CC0 1.0. Credit the authors: Harrington DJ, Adachi K, Royer WE Jr (1997) J Mol Biol 272:398-407, [doi:10.1006/jmbi.1997.1253](https://doi.org/10.1006/jmbi.1997.1253). [Entry](https://www.rcsb.org/structure/2HBS). |

Please acknowledge Genome Reference Consortium, UCSC Genome Browser, GENCODE, HGNC, gnomAD, the Protein Data Bank and the structures' authors when reusing this work. This tool includes data from gnomAD v4; no finer release is inferred from the export. These organisations do not endorse HELIX.

## Transformations and conventions

- All genomic intervals are zero-based, start-inclusive and end-exclusive. Length is end minus start.
- Gene density places full-extent gene midpoints into 1,000,000-base bins. Search records describe the canonical transcript, so some bin assignments differ.
- The map contains chromosomes 1–22, X and Y. Shared X/Y genes are listed twice; readthrough records and mitochondrial genes are excluded.
- Region DNA is on the forward strand. Negative-strand coding sequence is reverse-complemented before translation; coding includes the stop signal.
- Variant reference letters are checked against the region; protein effects are derived from those letters. No clinical significance database is imported.
- The structure files keep heavy atoms only (water left out; ions also left out of 1KX5), grouped by chain and residue, in angstroms, moved so the middle is at 0,0,0. Coordinates are not changed otherwise.
- The haemoglobin file and the app's haemoglobin labels count amino acids as textbooks do, without the start methionine; `variants.json` counts it as 1.
- The cell nucleus, the packed chromosome, the red blood cell and both experiments are models, not measured data. The app says so on screen.
- Tours are authored teaching examples built around this snapshot. They must be rechecked if the data change.

## Curriculum wording

The Home screen quotes one Australian Curriculum: Science content description, AC9S10U01. The words are unchanged; HELIX turns some of them into links. They are not covered by the MIT licence. ACARA asks for this attribution ([its terms](https://www.australiancurriculum.edu.au/copyright-and-terms-of-use)):

> © Australian Curriculum, Assessment and Reporting Authority (ACARA) 2010 to present, unless otherwise indicated. This material was downloaded from the Australian Curriculum website (https://www.australiancurriculum.edu.au) (Website) (accessed 30 December 2026) and was not modified. The material is licensed under CC BY 4.0 Attribution 4.0 International Deed (https://creativecommons.org/licenses/by/4.0/). Version updates are tracked in the 'Curriculum version history' section on the 'About the Australian Curriculum' page (https://www.australiancurriculum.edu.au/help/f-10-curriculum-overview/version-history) of the Australian Curriculum website.
>
> ACARA does not endorse any product that uses the Australian Curriculum or make any representations as to the quality of such products. Any product that uses material published on this website should not be taken to be affiliated with ACARA or have the sponsorship or approval of ACARA. It is up to each person to make their own assessment of the product, taking into account matters including, but not limited to, the version number and the degree to which the materials align with the content descriptions and achievement standards (where relevant). Where there is a claim of alignment, it is important to check that the materials align with the content descriptions and achievement standards (endorsed by all education Ministers), not the elaborations (examples provided by ACARA).

## What the MIT licence covers

Teacher's Buddy's original application code, authored descriptions, tour text and documentation are MIT licensed. Upstream scientific records and third-party packages retain the terms above and their software notices. This separation avoids implying that publishing a derived JSON file changes its sources' licensing.

The AI-generated recordings in `voice/` are not MIT licensed; see `voice/NOTICE.md`.
