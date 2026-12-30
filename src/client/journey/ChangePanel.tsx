import type { ChangeView } from "../../shared/sickle";
import { useJourney, type Guess } from "./store";
import { jbtn } from "./Hud";

const CHOICES: [Guess, string][] = [["yes", "Yes"], ["no", "No"], ["unsure", "Not sure"]];

/**
 * "One letter changes": first a question (Yes, No, Not sure; never scored, saved or sent), then the switch that
 * changes one pair of letters and shows what happens to the amino acid.
 */
export function ChangePanel({ view, big }: { view: ChangeView; big: boolean }) {
  const { guess, switched, setGuess, setSwitched } = useJourney();
  const txt = big ? "text-lg" : "text-sm";
  const toggle = () => setSwitched(!switched);
  return (
    <section className={`absolute bottom-3 left-3 z-30 mr-3 max-w-md rounded-lg border border-j-line-strong bg-j-panel-solid p-3 text-j-text shadow-xl sm:left-5 ${txt}`}
      aria-labelledby="change-q" data-testid="change-panel">
      <p id="change-q" className="font-semibold">Will one letter matter?</p>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-labelledby="change-q">
        {CHOICES.map(([g, label]) => (
          <button key={g} className={`${jbtn} ${guess === g ? "j-stop-on" : ""}`} aria-pressed={guess === g} onClick={() => setGuess(g)} data-testid={`guess-${g}`}>{label}</button>
        ))}
      </div>
      {guess ? (
        <div className="mt-3 border-t border-j-line pt-3">
          <p className="text-j-muted">Now switch the pair of letters and see what happens.</p>
          <button className={`${jbtn} mt-2 border-j-marker`} aria-pressed={switched} onClick={toggle} data-testid="switch-letter">
            {switched ? `Switch back to ${view.codonBefore}` : `Switch ${view.codonBefore} to ${view.codonAfter}`}
          </button>
          <p className="mt-2" aria-live="polite" data-testid="change-result">
            {switched
              ? <>On the strand being read, <strong>{view.codonBefore}</strong> became <strong>{view.codonAfter}</strong>, so <strong>{view.aaBefore}</strong> ({view.fullBefore}) became <strong>{view.aaAfter}</strong> ({view.fullAfter}).</>
              : <><strong>{view.codonBefore}</strong> spells <strong>{view.aaBefore}</strong> ({view.fullBefore}).</>}
          </p>
        </div>
      ) : null}
    </section>
  );
}
