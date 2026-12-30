import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon, XIcon } from "lucide-react";
import { questionText, type Tour } from "../../shared/tourPlay";
import { btnSecondary } from "../ui";
import { ListenControls } from "../listen/ListenControls";
import { stopAuto, useListen } from "../listen/store";
import { tourLine } from "../listen/recordings";
import { HAS_RECORDINGS } from "../listen/voiceFiles";
import { tourCaption } from "../../shared/narration";

type Props = {
  tour: Tour; step: number; notice: string | null; waiting: boolean; big: boolean; focusKey: number;
  onBack: () => void; onNext: () => void; onReturn: () => void; onEnd: () => void;
  /** Play all the way: the next step (never past the last). */
  onAdvance: () => void;
};

/**
 * The tour panel. Fixed on screen while the app moves to each step's target: on the right on wide
 * screens, along the top of the page on narrow ones. Escape anywhere ends the tour (handled by the explorer).
 */
const Icon = ({ children }: { children: ReactNode }) => <span className="hidden min-[760px]:inline-flex" aria-hidden="true">{children}</span>;
const Wide = ({ children }: { children: ReactNode }) => <span className="hidden min-[760px]:inline">{children}</span>;

export function TourPanel({ tour, step, notice, waiting, big, focusKey, onBack, onNext, onReturn, onEnd, onAdvance }: Props) {
  const s = tour.steps[step];
  const n = tour.steps.length;
  const last = step === n - 1;
  const title = useRef<HTMLHeadingElement>(null);
  // Focus the step title once the step's view is in place (after the views' own focus moves).
  useEffect(() => {
    if (waiting) return;
    const t = window.setTimeout(() => title.current?.focus({ preventScroll: true }), 80);
    return () => window.clearTimeout(t);
  }, [focusKey, waiting]);
  const q = questionText(s.question);
  // While Listen is on, the step text and its question are the captions: exactly the words being read.
  const listening = useListen((x) => x.on);
  const reading = useListen((x) => x.speakingKey === `tour-${tour.id}-${step}`);
  const device = useListen((x) => x.on && x.source === "device");
  const capText = listening && big ? "text-xl leading-snug" : "";
  // At least 16px on phones; larger in Class display (whose root size is already 125% or 150%).
  const txt = big ? "text-lg" : "text-base";
  const small = big ? "text-base" : "text-base sm:text-sm";
  // Panel buttons: the secondary style, at the panel's text size (16px or more on phones).
  const btn = btnSecondary.replace("text-sm", big ? "text-lg" : "text-base").replace("px-4", "px-1 min-[760px]:px-3").replace("gap-2", "gap-1 min-[760px]:gap-2");
  return (
    <aside
      aria-label="Guided tour"
      data-testid="tour-panel"
      className={`tour-panel z-20 flex flex-col gap-2 border-divider-strong bg-surface p-4 shadow-lg sm:gap-3 sm:p-5 ${txt}`}
    >
      <p className={`hidden font-semibold text-text-muted min-[760px]:block ${small}`}>Guided tour: {tour.title}</p>
      <p className="font-semibold text-accent-strong" aria-live="polite" data-testid="tour-step-count">Step {step + 1} of {n}<span className="font-normal text-text-muted min-[760px]:hidden">, {tour.title}</span></p>
      <h2 ref={title} tabIndex={-1} data-testid="tour-step-title" className={`font-semibold text-text ${big ? "text-2xl" : "text-lg"}`}>{s.title}</h2>
      <div className={`tour-body flex flex-col gap-3 overflow-auto ${listening ? "tour-captions" : ""}`} data-testid={listening ? "captions" : undefined}>
        {listening ? (
          <p className={`font-semibold uppercase tracking-wider text-accent-strong ${big ? "text-base" : "text-xs"}`} data-testid="reading-marker">
            {reading ? "Reading aloud: these words" : "Listen is on: these are the words it reads"}
          </p>
        ) : null}
        {device ? <p className={`text-text-muted ${big ? "text-base" : "text-xs"}`} data-testid="caption-device">The recording could not load, so this device's own voice is reading.</p> : null}
        <p className={`whitespace-pre-line text-text ${capText}`} data-testid="tour-step-text">{s.text}</p>
        {notice ? <p role="status" className="border-l-2 border-danger pl-3 text-danger" data-testid="tour-notice">{notice}</p> : null}
        {waiting ? <p role="status" className="animate-pulse text-text-muted" data-testid="tour-waiting">Loading this step's view</p> : null}
        {q ? (
          <section aria-labelledby="ask-h" className="rounded-md border border-divider-strong bg-surface-muted p-3" data-testid="tour-question">
            <h3 id="ask-h" className={`font-semibold text-text-muted ${small}`}>Ask the class</h3>
            <p className={`mt-1 text-text ${capText}`}>{q}</p>
          </section>
        ) : null}
      </div>
      {HAS_RECORDINGS ? (
        <div className="flex flex-wrap gap-1.5 border-t border-divider pt-2 min-[760px]:gap-2 min-[760px]:pt-3" data-testid="tour-listen">
          <ListenControls line={tourLine(tour.id, step, tourCaption(s.text, q))} settled={!waiting} question={!!q} canAdvance={!last}
            onAdvance={onAdvance} btnClass={btn} place="tour" big={big} />
        </div>
      ) : null}
      {/* Phones: one row of four short labels so the step text keeps its room; wide screens: two rows, full labels. */}
      <div className="grid grid-cols-4 gap-1.5 border-t border-divider pt-2 min-[760px]:grid-cols-2 min-[760px]:gap-2 min-[760px]:pt-3">
        <button className={btn} onClick={() => { stopAuto(); onBack(); }} disabled={step === 0} data-testid="tour-back" aria-label="Back to the previous step"><Icon><ChevronLeftIcon size={18} /></Icon> Back</button>
        <button className={btn} onClick={() => { stopAuto(); onNext(); }} data-testid="tour-next" aria-label={last ? "Finish the tour" : "Next step"}>{last ? "Finish" : "Next"} <Icon><ChevronRightIcon size={18} /></Icon></button>
        <button className={btn} onClick={onReturn} data-testid="tour-return" aria-label="Return to this step: show this step's view again"><Icon><RotateCcwIcon size={18} /></Icon> Return<Wide> to this step</Wide></button>
        <button className={btn} onClick={onEnd} data-testid="tour-end" aria-label="End tour (Escape)"><Icon><XIcon size={18} /></Icon> End<Wide> tour</Wide></button>
      </div>
    </aside>
  );
}
