import { useEffect, useState, type ReactNode } from "react";
import { PauseIcon, PlayIcon, Settings2Icon } from "lucide-react";
import type { Genome } from "../../../shared/genome";
import { countPairs } from "../../../shared/inheritance";
import { jbtn } from "../../journey/Hud";
import { useJourney } from "../../journey/store";
import { SceneBoundary } from "../../journey/SceneBoundary";
import { InheritFacts } from "./InheritFacts";
import { useCardInset } from "../useCardInset";
import { BIG_S, CHILD_S } from "./layout";
import { InheritFlat } from "./InheritFlat";
import { InheritResults } from "./InheritResults";
import { SetupPanel } from "./SetupPanel";
import { finished, reached, useInheritance } from "./store";
import { RunChoices } from "./InheritResults";
import { useNav } from "../../nav";
import { Scene3DFrame } from "../../view3d/Scene3DFrame";

const fmt = (n: number) => n.toLocaleString("en-AU");

/** Plays the run: each of 4 children in turn, or 100 and 1,000 faster. Calm motion steps without drifting. */
function usePlayer() {
  useEffect(() => {
    let raf = 0, last = performance.now(), wait = 0;
    const f = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const s = useInheritance.getState();
      if (s.playing && s.children.length) {
        const n = s.children.length;
        const calm = useJourney.getState().calm;
        if (s.size === 4) {
          if (calm) { wait += dt; if (wait >= CHILD_S * 0.8) { wait = 0; s.setPos(Math.floor(s.pos + 1e-6) + 1); } }
          else s.setPos(s.pos + dt / CHILD_S);
        } else {
          const step = n / (BIG_S[n] ?? 8);
          if (calm) { wait += dt; if (wait >= 0.9) { wait = 0; s.setPos(Math.min(n, s.pos + n / 10)); } }
          else s.setPos(s.pos + dt * step);
        }
      } else wait = 0;
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, []);
}

export function Inheritance({ genome, big, gl, backLabel, onBack, scene }: { genome: Genome; big: boolean; gl: boolean; backLabel: string; onBack: () => void; scene?: (inset: { left: number; right: number; top: number; bottom: number }) => ReactNode }) {
  const s = useInheritance();
  void genome;
  usePlayer();
  const [hide, setHide] = useState(false);
  const done = finished(s), n = reached(s);
  const setWhere = useNav((x) => x.setWhere);
  useEffect(() => { setWhere("Experiments: Inheritance"); }, [setWhere]);
  useEffect(() => { setHide(false); }, [done, s.runs]); // eslint-disable-line react-hooks/exhaustive-deps
  const showSetup = !s.started, showResults = s.started && done && !hide;
  const [wideNow, setWideNow] = useState(true);
  const { wrapRef, viewRef, cardRef, keyRef, wide, inset } = useCardInset(`${showSetup}:${showResults}:${wideNow}`);
  useEffect(() => { setWideNow(wide); }, [wide]);

  const card: ReactNode = showSetup ? <SetupPanel big={big} /> : showResults ? <InheritResults big={big} onHide={() => setHide(true)} /> : null;
  const cardBox = (where: "over" | "flow") => (card ? (
    <div ref={cardRef} data-testid="experiment-card" className={where === "flow" ? "relative z-30 px-2 py-2" : `absolute top-3 z-30 max-h-[calc(100%-1.5rem)] overflow-y-auto ${showSetup ? "left-3 w-[min(25rem,40%)]" : "right-3 w-[min(38rem,48%)]"}`}>{card}</div>
  ) : null);
  const cur = s.started && !done ? s.children[Math.min(n, s.children.length - 1)] : null;
  const status = !s.started ? "Choose the parents and make your prediction to start."
    : s.size === 4 && cur ? `Child ${n + 1} of 4: ${cur.a1} from Parent 1 and ${cur.a2} from Parent 2 make ${cur.pair}.`
    : !done ? `Children so far: ${fmt(n)} of ${fmt(s.size)}.`
    : `All ${fmt(s.size)} children: ${("AA AS SS".split(" ") as ("AA" | "AS" | "SS")[]).map((p) => `${fmt(countPairs(s.children)[p])} ${p}`).join(", ")}.`;

  return (
    <div className="journey experiment relative flex flex-1 flex-col bg-j-bg text-j-text" data-testid="inheritance">
      <h1 className="sr-only" data-back={backLabel}>Inheritance: one gene, HBB</h1>
      <div ref={wrapRef} className="relative flex min-h-0 flex-1 flex-col">
        {!wide && showSetup ? cardBox("flow") : null}
        <div ref={viewRef} className="relative min-h-[20rem] flex-1 overflow-hidden" data-testid="experiment-view">
          <div className="absolute inset-0">
            {gl && scene ? <Scene3DFrame big={big} label="3D parent cells and their children."><SceneBoundary onFlat={onBack}>{scene(inset)}</SceneBoundary></Scene3DFrame> : <div className="flex h-full items-center justify-center p-2"><InheritFlat inset={inset} /></div>}
          </div>
          <p ref={keyRef} className={`absolute bottom-2 left-3 z-20 max-w-md rounded-md border border-j-line bg-j-panel px-3 py-1.5 text-j-muted ${big ? "text-base" : "text-xs"}`} data-testid="experiment-key">
            Made-up parents. Each egg or sperm cell carries one version, chosen by chance. A model of one gene only.
          </p>
          {wide ? cardBox("over") : null}
          {s.started && done && hide ? <button className={`${jbtn} absolute right-3 top-3 z-30`} onClick={() => setHide(false)} data-testid="inherit-show">Show results</button> : null}
        </div>
        {!wide && showResults ? cardBox("flow") : null}
      </div>
      <div className={`relative z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-j-line bg-j-panel-solid px-3 py-2 sm:px-5 ${big ? "text-lg" : "text-sm"}`} data-testid="experiment-bar">
        {s.playing
          ? <button className={jbtn} onClick={() => s.setPlaying(false)} data-testid="inherit-pause"><PauseIcon size={16} aria-hidden="true" /> Pause</button>
          : <button className={jbtn} disabled={!s.started || done} onClick={() => s.setPlaying(true)} data-testid="inherit-play"><PlayIcon size={16} aria-hidden="true" /> Play</button>}
        <button className={jbtn} disabled={!s.started} onClick={() => s.change()} data-testid="inherit-change"><Settings2Icon size={16} aria-hidden="true" /> Change parents</button>
        <RunChoices />
        <InheritFacts big={big} />
        <p className="min-w-0 flex-1 basis-72" aria-live="polite" data-testid="inherit-status">{status}</p>
      </div>
    </div>
  );
}
