import { useState, type ReactNode } from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronLeftIcon, ChevronRightIcon, PlayIcon, InfoIcon, XIcon, HomeIcon, FlaskConicalIcon } from "lucide-react";
import { goHome, useNav } from "../nav";
import { Captions, ListenControls } from "../listen/ListenControls";
import { stopAuto } from "../listen/store";
import { storyLine } from "../listen/recordings";
import { HAS_RECORDINGS } from "../listen/voiceFiles";
import { stopCaption } from "../../shared/narration";
import { LookHint } from "../view3d/LookHint";
import { ZoomControls } from "../view3d/ZoomControls";
import type { Genome } from "../../shared/genome";
import type { Gene } from "../../shared/genes";
import { CHANGE_STOP, JOURNEY_SOURCES, LAST_STOP, LETTERS_STOP, MODEL_STOPS, type StopText } from "../../shared/journey";
import type { ChangeView } from "../../shared/sickle";
import { ChangePanel } from "./ChangePanel";
import { flyTo, nextStop, prevStop, recentre, useJourney } from "./store";

export const jbtn = "pointer-events-auto inline-flex min-h-10 items-center justify-center gap-2 rounded-md border border-j-line-strong bg-j-panel px-3 py-2 text-sm text-j-text hover:bg-j-panel-hover disabled:cursor-not-allowed disabled:border-dashed disabled:border-j-line disabled:text-j-disabled";

export function JourneySources() {
  return (
    <section aria-labelledby="jsrc-h">
      <h3 id="jsrc-h" className="mb-3 font-semibold text-text">Sources for the 3D journey</h3>
      <ol className="list-decimal space-y-2 pl-5 text-text" data-testid="journey-sources">
        {JOURNEY_SOURCES.map((s) => (
          <li key={s.id}>
            {s.text}{" "}
            {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-accent-strong underline underline-offset-2">{s.url}</a> : null}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-text-muted">The beads at stop 3 are drawn from the atom positions of PDB 1KX5 in HELIX's data file nucleosome-1kx5.json (public domain, CC0 1.0). When that file is not present, HELIX draws them from the structure's published measurements instead. The DNA helix is a model built from measured sizes.</p>
      <p className="mt-2 text-text-muted">For HBB the journey goes on. One letter changes uses the sickle cell change (rs334) in variants.json. Haemoglobin is drawn from the atom positions of PDB 2HBS in HELIX's data file haemoglobin-s-2hbs.json (public domain, CC0 1.0). The red blood cell is a model, not measured data.</p>
    </section>
  );
}

/** Scale, the full description and what is simplified: opened from the bar, so the scene stays clear. */
function AboutView({ t, k, big, total }: { t: StopText; k: number; big: boolean; total: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger className={jbtn} data-testid="about-view" aria-label={`About this view: ${t.name}`}>
        <InfoIcon size={16} aria-hidden="true" /><span className="hidden sm:inline">About this view</span><span className="sm:hidden">About</span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content side="top" align="end" sideOffset={10} collisionPadding={12}
          className={`j-pop z-50 w-[min(28rem,calc(100vw-1.5rem))] max-h-[min(60vh,32rem)] overflow-y-auto rounded-lg border border-j-line-strong bg-j-panel-solid p-4 text-j-text shadow-2xl ${big ? "text-lg" : "text-sm"}`}
          data-testid="stop-panel">
          <div className="flex items-start gap-3">
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-j-muted">Stop {k + 1} of {total}</p>
              <h2 className={`mt-1 font-semibold ${big ? "text-2xl" : "text-lg"}`}>{t.name}</h2>
            </div>
            <Popover.Close className="rounded-md p-2 text-j-muted hover:bg-j-panel-hover hover:text-j-text" aria-label="Close About this view"><XIcon size={18} aria-hidden="true" /></Popover.Close>
          </div>
          <p className="mt-2" data-testid="stop-sentence">{t.sentence}{t.extra ? ` ${t.extra}` : ""}</p>
          <h3 className="mt-3 font-semibold">Scale</h3>
          <p className="text-j-accent-strong" data-testid="stop-scale">{t.scale}</p>
          <h3 className="mt-3 font-semibold">Simplified</h3>
          <p className="text-j-muted" data-testid="stop-simplified">{t.simplified}</p>
          <p className="mt-3 text-xs text-j-muted">Where each fact comes from is listed in Sources.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/**
 * The journey's frame: top bar, the 3D scene, bottom bar. The scene sits between the two bars (never under them), so
 * its labels always stay above the bottom bar, also with Class display's larger bars.
 */
export function Hud({ genome, big, texts, onPick, onFlat, scene, change, onExperiment }: { genome: Genome; big: boolean; texts: StopText[]; onPick: (g: Gene) => void; onFlat: () => void; scene: ReactNode; change: ChangeView | null; onExperiment: (to?: "mitosis" | "meiosis" | "inheritance" | "cell-division") => void }) {
  const { started, maxStop, notice, start, hud } = useJourney();
  const mode = useNav((s) => s.mode);
  void genome; void onPick; void onFlat;
  // Every gene shows its five stops; HBB shows the stops of its ending too.
  const shown = texts.slice(0, Math.max(LETTERS_STOP, maxStop) + 1);
  const k = Math.max(0, Math.min(LAST_STOP, hud.stop));
  const t = texts[k];
  const moving = Math.abs(hud.p - hud.stop) > 0.02;
  const goingTo = texts[Math.min(LAST_STOP, hud.p > hud.stop ? hud.stop + 1 : hud.stop)];
  const txt = big ? "text-lg" : "text-sm";
  return (
    <div className="absolute inset-0 flex flex-col">
      {/* Search, Experiments, Flat map and the curriculum words live on Home; Sources and Calm motion in More. */}
      <div className="relative min-h-0 flex-1 overflow-hidden" data-testid="journey-view">
        {scene}
        {started ? <LookHint big={big} /> : null}
        {started && mode === "story" ? <Captions big={big} className="absolute inset-x-3 bottom-16" /> : null}
        {started ? <ZoomControls onReset={recentre} big={big} /> : null}
        {notice ? (
          <p role="status" className={`absolute left-3 top-2 z-30 mr-3 max-w-xl rounded-md border border-j-marker bg-j-panel-solid px-3 py-2 text-j-text sm:left-5 ${txt}`} data-testid="journey-notice">{notice}</p>
        ) : null}
        {started && change && k === CHANGE_STOP && !moving ? <ChangePanel view={change} big={big} /> : null}
        {started && MODEL_STOPS.includes(k) ? (
          <p className={`absolute right-3 top-2 z-30 rounded-md border-2 border-dashed border-j-marker bg-j-panel-solid px-3 py-1.5 font-semibold text-j-text sm:right-5 ${txt}`} data-testid="model-badge">
            Model, not measured data
          </p>
        ) : null}
        {!started ? (
          <div className="absolute inset-x-0 bottom-10 z-30 mx-auto flex max-w-md flex-col items-center gap-3 px-4 text-center">
            <p className={`text-j-text ${big ? "text-xl" : "text-base"}`}>A flight from a cell nucleus down to single letters of DNA.</p>
            <button onClick={start} data-testid="fly-in" className={`inline-flex min-h-12 items-center gap-2 rounded-full bg-j-accent px-8 py-3 font-semibold text-j-on-accent hover:bg-j-accent-strong ${big ? "text-xl" : "text-lg"}`}>
              <PlayIcon size={20} aria-hidden="true" /> Fly in
            </button>
          </div>
        ) : null}
      </div>

      {started ? (
        <div className={`relative z-30 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-j-line bg-j-panel-solid px-3 py-2 sm:px-5 ${txt}`} data-testid="journey-bar">
          <button className={jbtn} onClick={() => { stopAuto(); prevStop(); }} disabled={hud.p <= 0.001} data-testid="journey-back"><ChevronLeftIcon size={16} aria-hidden="true" /> Previous</button>
          {k < maxStop || moving ? (
            <button className={`${jbtn} border-j-accent font-semibold`} onClick={() => { stopAuto(); nextStop(); }} disabled={moving || k >= maxStop} data-testid="journey-next">
              Next: {texts[Math.min(maxStop, k + 1)].name} <ChevronRightIcon size={16} aria-hidden="true" />
            </button>
          ) : (
            <>
              <button className={`${jbtn} border-j-accent font-semibold`} onClick={() => { stopAuto(); goHome(); }} data-testid="journey-end-home"><HomeIcon size={16} aria-hidden="true" /> Home</button>
              {change && k === LAST_STOP ? (
                <button className={jbtn} onClick={() => onExperiment("inheritance")} data-testid="journey-try-inheritance"><FlaskConicalIcon size={16} aria-hidden="true" /> Try the Inheritance experiment</button>
              ) : null}
            </>
          )}
          {HAS_RECORDINGS && mode === "story" ? (
            <ListenControls line={storyLine(k, stopCaption(t))} settled={!moving && Math.abs(hud.p - k) < 0.02} question={k === CHANGE_STOP}
              canAdvance={k < maxStop} onAdvance={nextStop} btnClass={jbtn} place="story" big={big} />
          ) : null}
          <ol className="flex flex-wrap items-center gap-0.5" aria-label={`The ${shown.length} stops`} data-testid="journey-marker">
            {shown.map((s, i) => (
              <li key={s.id}>
                <button onClick={() => { stopAuto(); flyTo(i); }} disabled={i > maxStop} aria-current={i === k ? "step" : undefined}
                  className={`j-stop flex min-h-10 items-center gap-1.5 rounded-md px-2 ${i === k ? "j-stop-on text-j-text" : "text-j-muted hover:bg-j-panel-hover"} disabled:cursor-not-allowed disabled:text-j-disabled`}
                  aria-label={`Stop ${i + 1}: ${s.name}${i > maxStop ? " (not available for this gene)" : ""}`} data-testid={`stop-${i}`}>
                  <span className="j-dot" aria-hidden="true" />
                  <span className={i === k ? "whitespace-nowrap font-semibold" : "hidden whitespace-nowrap 2xl:inline"} data-testid={i === k ? "stop-name" : undefined}>{s.name}</span>
                </button>
              </li>
            ))}
          </ol>
          <p className="min-w-0 flex-1 basis-64 text-j-text" aria-live="polite" data-testid="stop-short">
            {moving ? <span className="text-j-muted">Flying to {goingTo.name}</span> : t.short}
          </p>
          <AboutView t={t} k={k} big={big} total={shown.length} />
        </div>
      ) : null}
    </div>
  );
}
