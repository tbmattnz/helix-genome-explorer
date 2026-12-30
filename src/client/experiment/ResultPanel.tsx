import { RotateCcwIcon } from "lucide-react";
import { HUMAN_BODY_CELL, HUMAN_EGG_OR_SPERM, MODEL_CHROMOSOMES, type RunKind, type RunResult } from "../../shared/cellDivision";
import { jbtn } from "../journey/Hud";
import { CellPicture } from "./FlatViews";
import { RUN_NAME } from "./PredictPanel";
import { useExperiment } from "./store";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** What the run made in this model, in words (also used by Compare). */
export function resultWords(r: RunResult) {
  return `${plural(r.cells.length, "new cell", "new cells")}, ${plural(r.perCell, "chromosome", "chromosomes")} in each`;
}
export const SCALE_NOTE = `The model has ${MODEL_CHROMOSOMES} chromosomes. A human body cell has ${HUMAN_BODY_CELL}, so human egg and sperm cells have ${HUMAN_EGG_OR_SPERM}.`;

export function ResultCells({ r, large = false }: { r: RunResult; large?: boolean }) {
  return (
    <div className={`flex flex-wrap ${large ? "justify-center gap-6" : "gap-3"}`} data-testid={`result-cells-${r.kind}`}>
      {r.cells.map((c, i) => <CellPicture key={i} cell={c} label={`Cell ${i + 1}`} large={large} />)}
    </div>
  );
}

/** After a run: the student's prediction beside the result (side by side, not marked). */
export function ResultPanel({ kind, big, onHide }: { kind: RunKind; big: boolean; onHide: () => void }) {
  const p = useExperiment((s) => s.predictions[kind]);
  const r = useExperiment((s) => s.results[kind]);
  const again = useExperiment((s) => s.again);
  const n = useExperiment((s) => s.meiosisRuns);
  const prev = useExperiment((s) => s.previousMeiosis);
  return (
    <section className={`rounded-lg border border-j-line-strong bg-j-panel-solid p-4 text-j-text shadow-xl ${big ? "text-lg" : "text-sm"}`} aria-labelledby="result-h" data-testid="result-panel">
      <div className="flex items-start gap-3">
        <h2 id="result-h" className={`flex-1 font-semibold ${big ? "text-xl" : "text-base"}`}>{RUN_NAME[kind]}: your prediction and the result</h2>
        <button className={jbtn} onClick={onHide} data-testid="hide-result">Hide</button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="rounded-md border border-j-line p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-j-muted">Your prediction</p>
          <p className="mt-1" data-testid="prediction-words">{p.cells !== null && p.chromosomes !== null ? `${plural(p.cells, "new cell", "new cells")}, ${plural(p.chromosomes, "chromosome", "chromosomes")} in each` : "No prediction made"}</p>
        </div>
        <div className="rounded-md border border-j-accent p-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-j-muted">Result in this model</p>
          <p className="mt-1" data-testid="result-words">{resultWords(r)}</p>
        </div>
      </div>
      <div className="mt-3"><ResultCells r={r} /></div>
      <p className="mt-3" data-testid="result-sentence">
        {kind === "mitosis"
          ? "Each new cell has the same four chromosomes as the first cell."
          : r.allDifferent
            ? "Each new cell has half the chromosomes, one from each pair, and every cell has a different mix."
            : "Each new cell has half the chromosomes, one from each pair."}
      </p>
      {kind === "meiosis" && prev ? (
        <p className="mt-2" data-testid="mix-changed">
          Run {n}: a different mix from your last run, because crossing over and the way each pair lines up happen by chance.
        </p>
      ) : null}
      <p className="mt-2 text-j-muted" data-testid="scale-note">{SCALE_NOTE}</p>
      {kind === "meiosis" ? (
        <button className={`${jbtn} mt-3`} onClick={() => again()} data-testid="meiosis-again">
          <RotateCcwIcon size={16} aria-hidden="true" /> Run meiosis again for a new mix
        </button>
      ) : null}
    </section>
  );
}
