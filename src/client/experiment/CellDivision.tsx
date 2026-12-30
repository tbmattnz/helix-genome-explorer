import { useEffect, useState, type ReactNode } from "react";
import { useCardInset } from "./useCardInset";
import { ChevronLeftIcon, ChevronRightIcon, PauseIcon, PlayIcon, SkipBackIcon } from "lucide-react";
import type { Genome } from "../../shared/genome";
import { frameAt, type RunKind } from "../../shared/cellDivision";
import { jbtn } from "../journey/Hud";
import { useJourney } from "../journey/store";
import { SceneBoundary } from "../journey/SceneBoundary";
import { ExperimentScene } from "./ExperimentScene";
import { FrameSvg } from "./FlatViews";
import { PredictPanel, RUN_NAME } from "./PredictPanel";
import { ResultPanel } from "./ResultPanel";
import { ComparePanel } from "./ComparePanel";
import { useExperiment, type Tab } from "./store";
import { useNav } from "../nav";
import { Scene3DFrame } from "../view3d/Scene3DFrame";

const DURATION: Record<RunKind, number> = { mitosis: 32, meiosis: 48 }; // seconds for a whole run at normal speed
const CALM_STEP = 2.6; // calm motion: one stage at a time, this many seconds each

/** Plays the run: smoothly, or (calm motion) one stage at a time. Runs without 3D too. */
function usePlayer(kind: RunKind | null) {
  useEffect(() => {
    if (!kind) return;
    let raf = 0, last = performance.now(), wait = 0;
    const f = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      const s = useExperiment.getState();
      if (s.playing) {
        const t = s.t[kind];
        if (useJourney.getState().calm) {
          wait += dt;
          if (wait >= CALM_STEP) {
            wait = 0;
            const next = s.runs[kind].stages.find((x) => x.at > t + 1e-4);
            s.setT(kind, next ? next.at : 1);
          }
        } else s.setT(kind, t + dt / DURATION[kind]);
        if (useExperiment.getState().t[kind] >= 1) s.setPlaying(false);
      } else wait = 0;
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [kind]);
}

export function CellDivision({ genome, big, gl, backLabel, onBack }: { genome: Genome; big: boolean; gl: boolean; backLabel: string; onBack: () => void }) {
  const s = useExperiment();
  void genome;
  const kind: RunKind | null = s.tab === "compare" ? null : s.tab;
  const setWhere = useNav((x) => x.setWhere);
  useEffect(() => { setWhere(`Experiments: Cell division, ${s.tab === "compare" ? "Compare" : RUN_NAME[s.tab]}`); }, [s.tab, setWhere]);
  usePlayer(kind);
  const [hideResult, setHideResult] = useState(false);
  const txt = big ? "text-lg" : "text-sm";
  useEffect(() => { setHideResult(false); }, [s.tab]);

  const frame = kind ? frameAt(s.runs[kind], s.t[kind]) : null;

  const tabs: { id: Tab; label: string; disabled?: string }[] = [
    { id: "mitosis", label: "Mitosis" }, { id: "meiosis", label: "Meiosis" },
    { id: "compare", label: "Compare", disabled: s.finished.mitosis && s.finished.meiosis ? undefined : "Finish both runs to compare them" },
  ];
  const stages = kind ? s.runs[kind].stages : [];
  const stageIdx = frame ? stages.findIndex((x) => x.name === frame.stage.name) : -1;
  const goStage = (d: number) => { if (!kind) return; const i = Math.max(0, Math.min(stages.length - 1, stageIdx + d)); s.setPlaying(false); s.setT(kind, i === stages.length - 1 ? 1 : stages[i].at + 0.001); };
  const started = kind ? s.started[kind] : false;

  // Cards sit beside the cells: on a wide view over one side (and the cells are framed in the part left free),
  // on a narrow one above or below the view.
  const showPredict = !!kind && !started;
  const showResult = !!kind && started && s.finished[kind] && !hideResult;
  const [wideNow, setWideNow] = useState(true);
  const { wrapRef, viewRef, cardRef, keyRef, wide, inset } = useCardInset(`${s.tab}:${showPredict}:${showResult}:${wideNow}`);
  useEffect(() => { setWideNow(wide); }, [wide]);

  const card: ReactNode = kind && showPredict ? <PredictPanel kind={kind} big={big} /> : kind && showResult ? <ResultPanel kind={kind} big={big} onHide={() => setHideResult(true)} /> : null;
  const cardBox = (where: "over" | "flow") => (card ? (
    <div ref={cardRef} data-testid="experiment-card" className={where === "flow" ? "relative z-30 px-2 py-2" : `absolute top-3 z-30 max-h-[calc(100%-1.5rem)] overflow-y-auto ${showPredict ? "left-3 w-[min(26rem,40%)]" : "right-3 w-[min(30rem,42%)]"}`}>{card}</div>
  ) : null);

  return (
    <div className="journey experiment relative flex flex-1 flex-col bg-j-bg text-j-text" data-testid="experiment">
      <div className="relative z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-j-line bg-j-panel-solid px-3 py-1.5 sm:px-5 lg:flex-nowrap" data-testid="experiment-top">
        <h1 className="sr-only" data-back={backLabel}>Cell division</h1>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Runs">
          {tabs.map((t) => (
            <button key={t.id} role="tab" aria-selected={s.tab === t.id} disabled={!!t.disabled} title={t.disabled} aria-describedby={t.disabled ? "compare-why" : undefined}
              className={`${jbtn} ${s.tab === t.id ? "j-stop-on border-j-accent font-semibold" : ""}`} onClick={() => { s.setTab(t.id); }} data-testid={`tab-${t.id}`}>{t.label}</button>
          ))}
        </div>
        {tabs[2].disabled ? <span id="compare-why" className="sr-only">{tabs[2].disabled}.</span> : null}
      </div>

      <div ref={wrapRef} className="relative flex min-h-0 flex-1 flex-col">
        {kind && frame ? (
          <>
            {!wide && showPredict ? cardBox("flow") : null}
            <div ref={viewRef} className="relative min-h-[18rem] flex-1 overflow-hidden" data-testid="experiment-view">
              <div className="absolute inset-0">
                {gl ? <Scene3DFrame big={big} label="3D model cell."><SceneBoundary onFlat={onBack}><ExperimentScene kind={kind} inset={inset} /></SceneBoundary></Scene3DFrame> : <div className="flex h-full items-center justify-center p-2"><FrameSvg frame={frame} inset={inset} /></div>}
              </div>
              <p ref={keyRef} className={`absolute bottom-2 left-3 z-20 max-w-md rounded-md border border-j-line bg-j-panel px-3 py-1.5 text-j-muted ${big ? "text-base" : "text-xs"}`} data-testid="experiment-key">
                <span className="x-key-warm" aria-hidden="true" /> Warm, solid: from one parent. <span className="x-key-cool" aria-hidden="true" /> Cool, banded: from the other. A model, not measured data.
              </p>
              {wide ? cardBox("over") : null}
              {started && s.finished[kind] && hideResult ? (
                <button className={`${jbtn} absolute right-3 top-3 z-30`} onClick={() => setHideResult(false)} data-testid="show-result">Show result</button>
              ) : null}
            </div>
            {!wide && showResult ? cardBox("flow") : null}
          </>
        ) : <ComparePanel big={big} />}
      </div>

      {kind && frame ? (
        <div className={`relative z-30 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-j-line bg-j-panel-solid px-3 py-2 sm:px-5 ${txt}`} data-testid="experiment-bar">
          {s.playing
            ? <button className={jbtn} onClick={() => s.setPlaying(false)} data-testid="exp-pause"><PauseIcon size={16} aria-hidden="true" /> Pause</button>
            : <button className={jbtn} disabled={!started} onClick={() => { if (s.t[kind] >= 1) s.setT(kind, 0); s.setPlaying(true); }} data-testid="exp-play"><PlayIcon size={16} aria-hidden="true" /> Play</button>}
          <button className={jbtn} disabled={!started} onClick={() => { s.setPlaying(false); s.setT(kind, 0); }} aria-label="Back to the start" data-testid="exp-restart"><SkipBackIcon size={16} aria-hidden="true" /></button>
          <button className={jbtn} disabled={!started || stageIdx <= 0} onClick={() => goStage(-1)} aria-label="Previous stage" data-testid="exp-prev"><ChevronLeftIcon size={16} aria-hidden="true" /></button>
          <button className={jbtn} disabled={!started || stageIdx >= stages.length - 1} onClick={() => goStage(1)} aria-label="Next stage" data-testid="exp-next"><ChevronRightIcon size={16} aria-hidden="true" /></button>
          <label className="flex min-w-48 flex-1 basis-56 items-center gap-2">
            <span className="sr-only">Move through {RUN_NAME[kind].toLowerCase()}</span>
            <input type="range" min={0} max={1000} step={1} value={Math.round(s.t[kind] * 1000)} disabled={!started}
              onChange={(e) => { s.setPlaying(false); s.setT(kind, Number(e.target.value) / 1000); }}
              aria-valuetext={frame.stage.name} className="j-range w-full" data-testid="exp-slider" />
          </label>
          <p className="min-w-0 flex-1 basis-72" aria-live="polite" data-testid="exp-stage">
            {started ? <><strong data-testid="exp-stage-name">{frame.stage.name}.</strong> {frame.stage.text}</> : <span className="text-j-muted">Make your prediction to start {RUN_NAME[kind].toLowerCase()}.</span>}
          </p>
        </div>
      ) : null}
    </div>
  );
}
