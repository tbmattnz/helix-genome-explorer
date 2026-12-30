import type { RunKind } from "../../shared/cellDivision";
import { COMPARE_SENTENCE } from "../../shared/experimentSources";
import { RUN_NAME } from "./PredictPanel";
import { ResultCells, SCALE_NOTE, resultWords } from "./ResultPanel";
import { useExperiment } from "./store";

/** Compare: both results side by side, filling the screen, large enough to read from the back of a room. */
export function ComparePanel({ big }: { big: boolean }) {
  const s = useExperiment();
  const both = s.finished.mitosis && s.finished.meiosis;
  if (!both) {
    return (
      <div className={`mx-auto my-auto max-w-xl p-6 text-center text-j-muted ${big ? "text-xl" : "text-lg"}`} data-testid="compare-panel">
        Finish both runs, mitosis and meiosis, to compare them here.
      </div>
    );
  }
  const card = (k: RunKind) => {
    const p = s.predictions[k];
    return (
      <section key={k} className="flex flex-1 flex-col rounded-lg border border-j-line-strong bg-j-panel-solid p-5 lg:p-8" aria-labelledby={`cmp-${k}`} data-testid={`compare-${k}`}>
        <h2 id={`cmp-${k}`} className="text-3xl font-semibold lg:text-4xl">{RUN_NAME[k]}</h2>
        <p className="mt-2 text-xl font-semibold text-j-accent-strong lg:text-2xl">{resultWords(s.results[k])}</p>
        <div className="flex flex-1 items-center justify-center py-4"><ResultCells r={s.results[k]} large /></div>
        <p className="text-xl leading-snug lg:text-2xl" data-testid={`compare-sentence-${k}`}>{COMPARE_SENTENCE[k]}</p>
        <p className="mt-2 text-base text-j-muted lg:text-lg">Your prediction: {p.cells ?? "?"} new cells, {p.chromosomes ?? "?"} chromosomes in each.</p>
      </section>
    );
  };
  return (
    <div className={`flex flex-1 flex-col overflow-y-auto p-3 sm:p-5 ${big ? "text-lg" : ""}`} data-testid="compare-panel">
      <div className="flex flex-1 flex-col gap-4 md:flex-row">{card("mitosis")}{card("meiosis")}</div>
      <p className="mt-3 text-center text-lg text-j-muted lg:text-xl" data-testid="compare-scale">{SCALE_NOTE}</p>
    </div>
  );
}
