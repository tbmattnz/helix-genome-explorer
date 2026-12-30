import { create } from "zustand";
import { DEFAULT_FOCUS, LAST_STOP, WAIT_STOPS, flyStep, type JourneyFocus } from "../../shared/journey";

export type Guess = "yes" | "no" | "unsure";

// Flight state. The position p changes every frame, so it lives in a plain object (flight) read by the scene;
// React state only changes at stops, on controls, or about ten times a second for the HUD.
export const flight = {
  p: 0,
  target: 0,
  route: [] as number[],
  playing: false,
  dwell: 0,
  yaw: 0,
  pitch: 0,
  drift: 0,
};

type State = {
  started: boolean;
  focus: JourneyFocus;
  maxStop: number;
  notice: string | null;
  calm: boolean;
  hud: { p: number; playing: boolean; stop: number };
  // The "Will one letter matter?" answer and the letter switch: for this visit only, never scored, saved or sent.
  guess: Guess | null;
  switched: boolean;
  setGuess: (g: Guess) => void;
  setSwitched: (v: boolean) => void;
  // Haemoglobin stop: 1 one molecule, 0 the second coming in, 2 both touching (labels follow it).
  hbPhase: 0 | 1 | 2;
  setHbPhase: (v: 0 | 1 | 2) => void;
  // Red blood cell stop: 1 fibres joining, 0 pulling back, 2 the cell, 3 the cell bent (labels follow it).
  cellPhase: 0 | 1 | 2 | 3;
  setCellPhase: (v: 0 | 1 | 2 | 3) => void;
  setFocus: (f: JourneyFocus, maxStop: number, notice: string | null) => void;
  setMaxStop: (n: number, notice: string | null) => void;
  setCalm: (v: boolean) => void;
  start: () => void;
  tick: () => void;
};

const reduced = typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export const useJourney = create<State>((set, get) => ({
  started: false,
  focus: DEFAULT_FOCUS,
  maxStop: LAST_STOP,
  notice: null,
  calm: reduced,
  hud: { p: 0, playing: false, stop: 0 },
  guess: null,
  switched: false,
  setGuess: (guess) => set({ guess }),
  setSwitched: (switched) => set({ switched }),
  hbPhase: 1,
  setHbPhase: (hbPhase) => set({ hbPhase }),
  cellPhase: 1,
  setCellPhase: (cellPhase) => set({ cellPhase }),
  setFocus: (focus, maxStop, notice) => set({ focus, maxStop, notice, guess: null, switched: false }),
  setMaxStop: (maxStop, notice) => set({ maxStop, notice }),
  setCalm: (calm) => set({ calm }),
  start: () => { set({ started: true }); play(); },
  tick: () => {
    const h = get().hud;
    const stop = Math.round(flight.p);
    if (Math.abs(h.p - flight.p) > 0.004 || h.playing !== flight.playing || h.stop !== stop) set({ hud: { p: flight.p, playing: flight.playing, stop } });
  },
}));

const max = () => useJourney.getState().maxStop;

/** Fly to a stop. From deep in the journey to another chromosome, it first flies back out. */
export function flyTo(stop: number, via: number[] = []) {
  const s = Math.max(0, Math.min(max(), stop));
  flight.route = [...via, s];
  flight.target = flight.route.shift()!;
  flight.playing = false;
}
/** Jump without flying (scrubber, calm motion). */
export function jumpTo(p: number) {
  const v = Math.max(0, Math.min(max(), p));
  flight.p = v; flight.target = v; flight.route = []; flight.playing = false;
  useJourney.getState().tick();
}
export function play() {
  if (flight.p >= max() - 1e-3) { flight.p = Math.min(flight.p, max()); }
  flight.playing = true;
  flight.dwell = 0;
  if (Math.abs(flight.target - flight.p) < 1e-3) flight.target = Math.min(max(), Math.floor(flight.p + 1e-3) + 1);
}
export function pause() {
  flight.playing = false;
  flight.route = [];
  flight.target = flight.p;
}
export function nextStop() { flyTo(Math.floor(Math.max(flight.p, flight.target) + 1e-3) + 1); }
export function prevStop() { flyTo(Math.ceil(flight.p - 1e-3) - 1); }
export function recentre() { flight.yaw = 0; flight.pitch = 0; }

/** One step of the flight (called every animation frame by the journey, with or without the 3D canvas). */
export function stepFlight(raw: number) {
  const dt = Math.min(raw, 0.1);
  const { calm, maxStop, tick } = useJourney.getState();
  const arrived = Math.abs(flight.target - flight.p) < 1e-3;
  if (arrived && flight.route.length) flight.target = flight.route.shift()!;
  // The flight stops at every stop and waits for Next: it never carries on by itself.
  else if (arrived && flight.playing) flight.playing = false;
  void WAIT_STOPS; void maxStop;
  flight.p = flyStep(flight.p, flight.target, dt, calm ? 2.5 : 0.3);
  tick();
}
