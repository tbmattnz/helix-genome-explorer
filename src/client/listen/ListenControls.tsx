import { useEffect, useRef } from "react";
import { PauseIcon, Volume2Icon, FastForwardIcon } from "lucide-react";
import { ensureAudio, listenOff, speak, stopVoice, useListen, type Line } from "./store";

type Props = {
  line: Line | null;
  /** The view has arrived and settled (the flight has stopped; a tour step's view is in place). */
  settled: boolean;
  /** This stop or step asks the class something: Play all the way always waits here. */
  question: boolean;
  canAdvance: boolean;
  onAdvance: () => void;
  btnClass: string;
  place: "story" | "tour";
  big: boolean;
};

/**
 * Listen and Play all the way, beside Previous and Next. Nothing plays until Listen is pressed. Listen stays on, so
 * each stop is read when it is reached, until Pause turns it off.
 */
export function ListenControls({ line, settled, question, canAdvance, onAdvance, btnClass, place, big }: Props) {
  const { on, auto, doneKey, speakingKey, status } = useListen();
  const spoken = useRef<string | null>(null);
  const key = line?.key ?? null;

  // Turned off when this screen closes (Home, End tour).
  useEffect(() => () => listenOff(), []);

  // A new stop or step: stop the old words at once, read the new ones when the view has settled.
  useEffect(() => {
    if (spoken.current !== key) { if (spoken.current !== null) stopVoice(); spoken.current = null; }
    if (!on || !line || !settled || spoken.current === key) return;
    spoken.current = key;
    speak(line);
  }, [on, key, settled]); // eslint-disable-line react-hooks/exhaustive-deps

  // Play all the way: go on once the voice has finished and the view has settled; stop at a question or the end.
  useEffect(() => {
    if (!on || !auto || !line || doneKey !== line.key || !settled) return;
    if (question) { useListen.setState({ auto: false, status: "Play all the way stopped at a question. Press Next when the class is ready." }); return; }
    if (!canAdvance) { useListen.setState({ auto: false, status: place === "story" ? "The end of the story." : "The end of the tour." }); return; }
    const t = window.setTimeout(onAdvance, 1200);
    return () => window.clearTimeout(t);
  }, [on, auto, doneKey, key, settled, question, canAdvance]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = () => {
    if (on) { listenOff(); return; }
    ensureAudio();
    useListen.setState({ on: true, status: "Listen is on." });
    if (line && settled) { spoken.current = line.key; speak(line); }
  };
  const toggleAuto = () => {
    const next = !auto;
    useListen.setState({ auto: next, status: next ? "Play all the way is on." : "Play all the way is off." });
  };
  const speaking = !!speakingKey;
  return (
    <>
      <button className={btnClass} onClick={toggle} data-testid="listen-toggle"
        aria-label={on ? "Pause: stop reading aloud" : "Listen: read this aloud"}>
        {on ? <PauseIcon size={big ? 20 : 16} aria-hidden="true" /> : <Volume2Icon size={big ? 20 : 16} aria-hidden="true" />}
        {on ? "Pause" : "Listen"}
      </button>
      {on ? (
        <button className={`${btnClass} ${auto ? "j-stop-on border-j-accent font-semibold" : ""}`} onClick={toggleAuto} aria-pressed={auto} data-testid="listen-auto">
          <FastForwardIcon size={big ? 20 : 16} aria-hidden="true" /> Play all the way
        </button>
      ) : null}
      <span className="sr-only" role="status" aria-live="polite" data-testid="listen-status" data-speaking={speaking ? "yes" : "no"}>{status}</span>
    </>
  );
}

/** The exact words being read, large on Class display. Shown only while Listen is on. */
export function Captions({ big, className }: { big: boolean; className: string }) {
  const { on, caption, source } = useListen();
  if (!on || !caption) return null;
  return (
    <div className={`pointer-events-none z-30 ${className}`} data-testid="captions">
      <div className="captions mx-auto max-w-4xl rounded-lg border border-j-line-strong bg-j-panel-solid px-4 py-3 text-j-text shadow-2xl">
        <p className="sr-only">Captions:</p>
        <p className={big ? "text-2xl leading-snug" : "text-base leading-relaxed"} data-testid="caption-text">{caption}</p>
        {source === "device" ? <p className={`mt-1 text-j-muted ${big ? "text-base" : "text-xs"}`} data-testid="caption-device">The recording could not load, so this device's own voice is reading.</p> : null}
        {source === "none" ? <p className={`mt-1 text-j-muted ${big ? "text-base" : "text-xs"}`}>This device cannot read aloud, so only the words are shown.</p> : null}
      </div>
    </div>
  );
}
