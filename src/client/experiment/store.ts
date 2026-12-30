import { create } from "zustand";
import { buildRun, resultOf, type Run, type RunKind, type RunResult } from "../../shared/cellDivision";

// The Cell division experiment, for this visit only: predictions and results are never scored, saved or sent.
export type Prediction = { cells: number | null; chromosomes: number | null };
export type Tab = RunKind | "compare";

type State = {
  tab: Tab;
  runs: Record<RunKind, Run>;
  results: Record<RunKind, RunResult>;
  t: Record<RunKind, number>;
  started: Record<RunKind, boolean>;
  finished: Record<RunKind, boolean>;
  predictions: Record<RunKind, Prediction>;
  meiosisRuns: number;
  seed: number;
  previousMeiosis: RunResult | null;
  playing: boolean;
  setTab: (t: Tab) => void;
  predict: (k: RunKind, p: Partial<Prediction>) => void;
  start: (k: RunKind) => void;
  setT: (k: RunKind, t: number) => void;
  setPlaying: (v: boolean) => void;
  again: () => void;
};

const first = { mitosis: buildRun("mitosis", 1), meiosis: buildRun("meiosis", 1) };

export const useExperiment = create<State>((set, get) => ({
  tab: "mitosis",
  runs: first,
  results: { mitosis: resultOf(first.mitosis), meiosis: resultOf(first.meiosis) },
  t: { mitosis: 0, meiosis: 0 },
  started: { mitosis: false, meiosis: false },
  finished: { mitosis: false, meiosis: false },
  predictions: { mitosis: { cells: null, chromosomes: null }, meiosis: { cells: null, chromosomes: null } },
  meiosisRuns: 1,
  seed: 1,
  previousMeiosis: null,
  playing: false,
  setTab: (tab) => set({ tab, playing: false }),
  predict: (k, p) => set({ predictions: { ...get().predictions, [k]: { ...get().predictions[k], ...p } } }),
  start: (k) => set({ started: { ...get().started, [k]: true }, playing: true }),
  setT: (k, t) => {
    const s = get();
    const v = Math.max(0, Math.min(1, t));
    const done = v >= 0.985;
    set({ t: { ...s.t, [k]: v }, finished: done && !s.finished[k] ? { ...s.finished, [k]: true } : s.finished });
  },
  setPlaying: (playing) => set({ playing }),
  /** Meiosis again: a new run of chance (crossing over, which way each pair faces, which copy goes where). */
  again: () => {
    const s = get();
    // A new run of chance that gives a mix you can see is different (another cell order, side or swapped piece).
    const before = s.results.meiosis.cells.map((c) => c.words).join("/");
    let seed = s.seed + 1, run = buildRun("meiosis", seed), res = resultOf(run);
    for (let i = 0; i < 40 && res.cells.map((c) => c.words).join("/") === before; i++) { seed++; run = buildRun("meiosis", seed); res = resultOf(run); }
    set({ seed, meiosisRuns: s.meiosisRuns + 1, previousMeiosis: s.results.meiosis, runs: { ...s.runs, meiosis: run }, results: { ...s.results, meiosis: res }, t: { ...s.t, meiosis: 0 }, finished: { ...s.finished, meiosis: s.finished.meiosis }, playing: true });
  },
}));
