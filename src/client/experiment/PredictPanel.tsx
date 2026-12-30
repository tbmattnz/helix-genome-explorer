import { PlayIcon } from "lucide-react";
import type { RunKind } from "../../shared/cellDivision";
import { jbtn } from "../journey/Hud";
import { useExperiment } from "./store";

const CELLS = [1, 2, 4, 8];
const CHROMOSOMES = [1, 2, 4, 8];
export const RUN_NAME: Record<RunKind, string> = { mitosis: "Mitosis", meiosis: "Meiosis" };

function Choices({ label, id, options, value, onPick, unit }: { label: string; id: string; options: number[]; value: number | null; onPick: (n: number) => void; unit: string }) {
  return (
    <fieldset className="mt-3">
      <legend id={id} className="font-semibold">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby={id}>
        {options.map((n) => (
          <button key={n} className={`${jbtn} min-w-12 ${value === n ? "j-stop-on border-j-accent" : ""}`} aria-pressed={value === n} aria-label={`${n} ${unit}`} onClick={() => onPick(n)} data-testid={`${id}-${n}`}>{n}</button>
        ))}
      </div>
    </fieldset>
  );
}

/** Before a run: the student predicts (never scored or saved), then starts it. */
export function PredictPanel({ kind, big }: { kind: RunKind; big: boolean }) {
  const p = useExperiment((s) => s.predictions[kind]);
  const predict = useExperiment((s) => s.predict);
  const start = useExperiment((s) => s.start);
  const ready = p.cells !== null && p.chromosomes !== null;
  return (
    <section className={`rounded-lg border border-j-line-strong bg-j-panel-solid p-4 text-j-text shadow-xl ${big ? "text-lg" : "text-sm"}`} aria-labelledby="predict-h" data-testid="predict-panel">
      <h2 id="predict-h" className={`font-semibold ${big ? "text-xl" : "text-base"}`}>Predict first: {RUN_NAME[kind].toLowerCase()}</h2>
      <p className="mt-1 text-j-muted">This model cell has four chromosomes. Your guess is just for you: it is not marked or saved.</p>
      <Choices label="How many new cells will there be?" id={`${kind}-cells`} options={CELLS} value={p.cells} onPick={(n) => predict(kind, { cells: n })} unit="new cells" />
      <Choices label="How many chromosomes will each new cell have?" id={`${kind}-chromosomes`} options={CHROMOSOMES} value={p.chromosomes} onPick={(n) => predict(kind, { chromosomes: n })} unit="chromosomes in each new cell" />
      <button className={`${jbtn} mt-4 border-j-accent`} disabled={!ready} onClick={() => start(kind)} data-testid="run-start">
        <PlayIcon size={16} aria-hidden="true" /> Run {RUN_NAME[kind].toLowerCase()}
      </button>
      {!ready ? <p className="mt-2 text-j-muted">Choose both answers to start.</p> : null}
    </section>
  );
}
