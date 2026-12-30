import { create } from "zustand";
import { SMALL_FAMILY, START_PARENTS, browserRandom, makeChildren, type Child, type Pair } from "../../../shared/inheritance";

// The Inheritance experiment, for this visit only: the choices, the prediction and the results are never scored,
// saved or sent. Every egg or sperm cell is chosen by the browser's own random numbers.
export type Guess = Record<Pair, number>;
export type RunSize = 4 | 100 | 1000;

type State = {
  parents: [Pair, Pair];
  guess: Guess;
  started: boolean;
  size: RunSize;
  children: Child[];
  pos: number; // how far the run has got, in children (2.5 = halfway through the third child)
  playing: boolean;
  runs: number;
  smallDone: boolean; // the first family of 4 has been seen (then 100 and 1,000 are offered)
  setParent: (i: 0 | 1, p: Pair) => void;
  setGuess: (p: Pair, n: number) => void;
  run: (size: RunSize) => void;
  setPos: (n: number) => void;
  setPlaying: (v: boolean) => void;
  change: () => void;
};

const random = browserRandom();

export const useInheritance = create<State>((set, get) => ({
  parents: [...START_PARENTS],
  guess: { AA: 0, AS: 0, SS: 0 },
  started: false,
  size: SMALL_FAMILY,
  children: [],
  pos: 0,
  playing: false,
  runs: 0,
  smallDone: false,
  setParent: (i, p) => { const parents = [...get().parents] as [Pair, Pair]; parents[i] = p; set({ parents, started: false, children: [], pos: 0, playing: false, smallDone: false }); },
  setGuess: (p, n) => set({ guess: { ...get().guess, [p]: Math.max(0, Math.min(SMALL_FAMILY, n)) } }),
  /** A new run of chance: every child's egg and sperm cell chosen afresh. */
  run: (size) => {
    const s = get();
    set({ started: true, size, children: makeChildren(s.parents[0], s.parents[1], size, random), pos: 0, playing: true, runs: s.runs + 1 });
  },
  setPos: (n) => {
    const s = get();
    const v = Math.max(0, Math.min(s.children.length, n));
    const done = v >= s.children.length;
    set({ pos: v, playing: done ? false : s.playing, smallDone: s.smallDone || (done && s.size === SMALL_FAMILY) });
  },
  setPlaying: (playing) => set({ playing }),
  /** Back to choosing parents and predicting. */
  change: () => set({ started: false, children: [], pos: 0, playing: false }),
}));

export const reached = (s: { pos: number; children: Child[] }) => Math.min(s.children.length, Math.floor(s.pos + 1e-6));
export const finished = (s: { pos: number; children: Child[] }) => s.children.length > 0 && s.pos >= s.children.length;
