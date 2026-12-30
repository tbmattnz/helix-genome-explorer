import { create } from "zustand";
import { speechText } from "../../shared/narration";

/** One line to read: a key for its stop or step, the exact words (the caption), and its recording when it has one. */
export type Line = { key: string; caption: string; src: string | null };

type S = {
  /** Listen is on: each stop or step is read when it is reached, until it is turned off. */
  on: boolean;
  /** Play all the way: go on by itself when the voice has finished and the view has settled. */
  auto: boolean;
  speakingKey: string | null;
  doneKey: string | null;
  caption: string | null;
  source: "recording" | "device" | "none" | null;
  /** One short line for screen readers. */
  status: string;
};

export const useListen = create<S>(() => ({ on: false, auto: false, speakingKey: null, doneKey: null, caption: null, source: null, status: "" }));
const set = (p: Partial<S>) => useListen.setState(p);

let audio: HTMLAudioElement | null = null;
let gen = 0;

/** Made in the click on Listen, so the browser lets this page play sound from then on. */
export function ensureAudio() { if (!audio && typeof Audio !== "undefined") audio = new Audio(); }

export function stopVoice() {
  gen++;
  if (audio) { audio.onended = null; audio.onerror = null; audio.pause(); }
  try { window.speechSynthesis?.cancel(); } catch { /* no device voice */ }
  set({ speakingKey: null });
}

/** The device's own voice: only when a recording cannot load (or the line has none). */
function deviceVoice(line: Line, my: number, done: () => void) {
  const ss = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (!ss || typeof SpeechSynthesisUtterance === "undefined") { set({ source: "none" }); done(); return; }
  set({ source: "device" });
  const u = new SpeechSynthesisUtterance(speechText(line.caption));
  const voices = ss.getVoices();
  const v = voices.find((x) => x.lang === "en-AU") ?? voices.find((x) => x.lang.startsWith("en"));
  if (v) u.voice = v;
  u.lang = v?.lang ?? "en-AU";
  u.rate = 0.92;
  u.onend = () => { if (my === gen) done(); };
  u.onerror = () => { if (my === gen) done(); };
  ss.speak(u);
}

export function speak(line: Line) {
  stopVoice();
  const my = ++gen;
  set({ speakingKey: line.key, doneKey: null, caption: line.caption, source: line.src ? "recording" : "device", status: "Reading aloud." });
  const done = () => { if (my !== gen) return; set({ speakingKey: null, doneKey: line.key, status: "Finished reading." }); };
  if (!line.src) { deviceVoice(line, my, done); return; }
  ensureAudio();
  if (!audio) { deviceVoice(line, my, done); return; }
  const a = audio;
  a.onended = () => { if (my === gen) done(); };
  a.onerror = () => { if (my === gen) deviceVoice(line, my, done); };
  a.src = line.src;
  a.currentTime = 0;
  a.play().catch(() => { if (my === gen) deviceVoice(line, my, done); });
}

export function listenOff() {
  stopVoice();
  set({ on: false, auto: false, caption: null, doneKey: null, source: null, status: "Listen is off." });
}
/** Previous, Next, a stop button, Home and Pause all stop Play all the way at once. */
export function stopAuto() { if (useListen.getState().auto) set({ auto: false }); }
