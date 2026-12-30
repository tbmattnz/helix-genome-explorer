import { RotateCcwIcon } from "lucide-react";
import { countPairs, PAIRS_HBB, percent, punnett, share, type Allele } from "../../../shared/inheritance";
import { jbtn } from "../../journey/Hud";
import { finished, reached, useInheritance, type RunSize } from "./store";

const fmt = (n: number) => n.toLocaleString("en-AU");
export const CHANCE_SENTENCE = "Each child is a new chance, so small families often differ from the pattern, and large numbers come close to it.";
const L = ({ a }: { a: Allele }) => <span className={a === "A" ? "i-text-a" : "i-text-s"}>{a}</span>;

/** The Punnett square: Parent 1's two versions down the side, Parent 2's across the top; four equal chances. */
function Punnett() {
  const parents = useInheritance((s) => s.parents);
  const p = punnett(parents[0], parents[1]);
  return (
    <table className="i-punnett" data-testid="punnett">
      <caption className="mb-1 text-left text-xs font-semibold uppercase tracking-wider text-j-muted">Punnett square</caption>
      <thead>
        <tr><td className="text-xs text-j-muted">P1 \ P2</td>{p.cols.map((a, j) => <th key={j} scope="col"><L a={a} /></th>)}</tr>
      </thead>
      <tbody>
        {p.rows.map((a, i) => (
          <tr key={i}><th scope="row"><L a={a} /></th>{p.boxes[i].map((x, j) => <td key={j} className="i-box" data-testid="punnett-box"><L a={x[0] as Allele} /><L a={x[1] as Allele} /></td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

/** After a run: the Punnett square beside the expected and actual share of each pair. Not marked or saved. */
export function InheritResults({ big, onHide }: { big: boolean; onHide: () => void }) {
  const s = useInheritance();
  const n = reached(s);
  const counts = countPairs(s.children, n);
  const exp = punnett(s.parents[0], s.parents[1]).expected;
  const small = s.size === 4;
  return (
    <section className={`rounded-lg border border-j-line-strong bg-j-panel-solid text-j-text shadow-xl ${big ? "p-3 text-base" : "p-4 text-sm"}`} aria-labelledby="inh-res-h" data-testid="inherit-results">
      <div className="flex items-start gap-3">
        <h2 id="inh-res-h" className={`flex-1 font-semibold ${big ? "text-lg" : "text-base"}`}>{fmt(s.children.length)} children of Parent 1 ({s.parents[0]}) and Parent 2 ({s.parents[1]})</h2>
        <button className={jbtn} onClick={onHide} data-testid="inherit-hide">Hide</button>
      </div>
      <div className={`${big ? "mt-2 gap-3" : "mt-3 gap-4"} grid sm:grid-cols-[auto_1fr]`}>
        <Punnett />
        <table className="w-full border-collapse text-left" data-testid="inherit-table">
          <thead>
            <tr className="border-b border-j-line-strong">
              <th scope="col" className="py-1 pr-2">Pair</th>
              <th scope="col" className="py-1 pr-2">Expected</th>
              <th scope="col" className="py-1 pr-2">This run</th>
              {small ? <th scope="col" className="py-1">You said</th> : null}
            </tr>
          </thead>
          <tbody>
            {PAIRS_HBB.map((p) => (
              <tr key={p} className="border-b border-j-line">
                <th scope="row" className="py-1.5 pr-2 font-mono text-base font-bold">{p}</th>
                <td className="py-1.5 pr-2" data-testid={`expected-${p}`}>{exp[p]} of 4 ({percent(exp[p] / 4)})</td>
                <td className="py-1.5 pr-2" data-testid={`actual-${p}`}>{fmt(counts[p])} ({percent(share(counts[p], n))})</td>
                {small ? <td className="py-1.5">{s.guess[p]}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2" data-testid="chance-sentence">{CHANCE_SENTENCE}</p>
    </section>
  );
}

/** Run again, or another size: in the bottom bar, so they are always in view (never cut off below the card). */
export function RunChoices() {
  const s = useInheritance();
  if (!s.started || !finished(s)) return null;
  const again = (size: RunSize) => s.run(size);
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Run again" data-testid="inherit-run-choices">
      <button className={`${jbtn} border-j-accent`} onClick={() => again(s.size)} data-testid="inherit-again"><RotateCcwIcon size={16} aria-hidden="true" /> Run {fmt(s.size)} again</button>
      {s.smallDone ? ([4, 100, 1000] as const).filter((x) => x !== s.size).map((x) => (
        <button key={x} className={jbtn} onClick={() => again(x)} data-testid={`inherit-run-${x}`}>Run {fmt(x)} children</button>
      )) : null}
    </div>
  );
}
