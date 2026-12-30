import { MinusIcon, PlusIcon, PlayIcon } from "lucide-react";
import { PAIRS_HBB, SMALL_FAMILY, type Pair } from "../../../shared/inheritance";
import { jbtn } from "../../journey/Hud";
import { useInheritance } from "./store";

const WORD: Record<Pair, string> = { AA: "two A versions", AS: "one A and one S", SS: "two S versions" };

/** Before a run: choose the two made-up parents, then predict how 4 children will turn out (never scored or saved). */
export function SetupPanel({ big }: { big: boolean }) {
  const s = useInheritance();
  const total = PAIRS_HBB.reduce((n, p) => n + s.guess[p], 0);
  const ready = total === SMALL_FAMILY;
  return (
    <section className={`rounded-lg border border-j-line-strong bg-j-panel-solid p-4 text-j-text shadow-xl ${big ? "text-lg" : "text-sm"}`} aria-labelledby="inh-setup-h" data-testid="inherit-setup">
      <h2 id="inh-setup-h" className={`font-semibold ${big ? "text-xl" : "text-base"}`}>Choose two parents, then predict</h2>
      <p className="mt-1 text-j-muted">One gene, HBB, has two versions here: A, the common one, and S, the sickle cell one. Each made-up parent has two.</p>
      {([0, 1] as const).map((i) => (
        <fieldset key={i} className="mt-3">
          <legend className="font-semibold">Parent {i + 1}</legend>
          <div className="mt-1.5 flex flex-wrap gap-2" role="group" aria-label={`Parent ${i + 1}`}>
            {PAIRS_HBB.map((p) => (
              <button key={p} className={`${jbtn} min-w-14 font-mono ${s.parents[i] === p ? "j-stop-on border-j-accent font-bold" : ""}`} aria-pressed={s.parents[i] === p}
                aria-label={`Parent ${i + 1}: ${p}, ${WORD[p]}`} onClick={() => s.setParent(i, p)} data-testid={`parent${i + 1}-${p}`}>{p}</button>
            ))}
          </div>
        </fieldset>
      ))}
      <fieldset className="mt-4">
        <legend className="font-semibold">Of 4 children, how many will be each pair?</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {PAIRS_HBB.map((p) => (
            <div key={p} className="flex flex-col items-center gap-1 rounded-md border border-j-line p-2">
              <span className="font-mono text-lg font-bold" id={`guess-${p}`}>{p}</span>
              <div className="flex items-center gap-1">
                <button className={`${jbtn} px-2`} aria-label={`One fewer ${p}`} disabled={s.guess[p] <= 0} onClick={() => s.setGuess(p, s.guess[p] - 1)} data-testid={`guess-${p}-minus`}><MinusIcon size={14} aria-hidden="true" /></button>
                <output className="w-6 text-center text-lg font-semibold" aria-labelledby={`guess-${p}`} aria-live="polite" data-testid={`guess-${p}`}>{s.guess[p]}</output>
                <button className={`${jbtn} px-2`} aria-label={`One more ${p}`} disabled={s.guess[p] >= SMALL_FAMILY || total >= SMALL_FAMILY} onClick={() => s.setGuess(p, s.guess[p] + 1)} data-testid={`guess-${p}-plus`}><PlusIcon size={14} aria-hidden="true" /></button>
              </div>
            </div>
          ))}
        </div>
        <p className={`mt-2 ${ready ? "text-j-accent-strong" : "text-j-muted"}`} aria-live="polite" data-testid="guess-total">{ready ? "That makes 4 children." : `That makes ${total} of 4 children.`}</p>
      </fieldset>
      <p className="mt-2 text-j-muted">Your guess is just for you: it is not marked or saved.</p>
      <button className={`${jbtn} mt-3 border-j-accent`} disabled={!ready} onClick={() => s.run(4)} data-testid="inherit-run">
        <PlayIcon size={16} aria-hidden="true" /> Run 4 children
      </button>
    </section>
  );
}
