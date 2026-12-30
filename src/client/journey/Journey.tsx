import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { Genome } from "../../shared/genome";
import type { Gene } from "../../shared/genes";
import { regionForGene } from "../../shared/regions";
import { CELL_STOP, CHANGE_STOP, LAST_STOP, LETTERS_STOP, STOPS, geneLetters, geneStretch, stopTexts } from "../../shared/journey";
import { SICKLE_GENE, SICKLE_VARIANT, buildChange } from "../../shared/sickle";
import { requestRegions, useRegions } from "../map/useRegions";
import { useVariants } from "../map/useVariants";
import { useHaemoglobin } from "./useHaemoglobin";
import { HB_FILE } from "../../shared/haemoglobin";
import { useGenes } from "../map/useGenes";
import { JourneyCanvas } from "./JourneyCanvas";
import { Hud } from "./Hud";
import { flight, flyTo, jumpTo, nextStop, prevStop, recentre, stepFlight, useJourney } from "./store";
import { setZoomLimits, view3d } from "../view3d/view3d";
import { useViewInput } from "../view3d/useViewInput";
import { stopAuto } from "../listen/store";

/** Zoom limits per stop: [furthest out, furthest in], as multiples of the stop's own view. */
const ZOOM_LIMITS: [number, number][] = [[0.7, 2.5], [0.7, 2.5], [0.75, 2], [0.75, 2.2], [0.75, 1.8], [0.75, 2], [0.75, 1.8], [0.7, 2.2]];
import { SceneBoundary } from "./SceneBoundary";
import { useNucleosome } from "./useNucleosome";
import { save as saveBrowser } from "../browserStore";
import { lastStorySave } from "../home/storyProgress";
import { useNav } from "../nav";
import { STORY_KEY, type StoryProgress } from "../home/storyProgress";

export type GeneRef = { name: string; chr: string; fullName?: string | null; strand?: string | null };

function useNarrow() {
  const [n, setN] = useState(() => window.innerWidth < 640);
  useEffect(() => { const f = () => setN(window.innerWidth < 640); window.addEventListener("resize", f); return () => window.removeEventListener("resize", f); }, []);
  return n;
}

export function Journey({ genome, big, gene, onGene, onFlat, onExperiment }: { genome: Genome; big: boolean; gene: GeneRef | null; onGene: (g: GeneRef) => void; onFlat: () => void; onExperiment: (to?: "mitosis" | "meiosis" | "inheritance" | "cell-division") => void }) {
  const { focus, started, maxStop, setFocus, setMaxStop, start } = useJourney();
  const stop = useJourney((s) => s.hud.stop);
  const regions = useRegions(started || !!gene);
  const genes = useGenes(false);
  const nuc = useNucleosome(started);
  const narrow = useNarrow();
  const dive = useRef(false);

  // The flight clock: one step per animation frame, paused when the tab is hidden.
  useEffect(() => {
    let raf = 0, last = performance.now();
    const f = (now: number) => { stepFlight((now - last) / 1000); last = now; raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, []);

  // A gene chosen on the flat map: show it here on its chromosome.
  useEffect(() => {
    if (!gene || (gene.name === focus.gene && gene.chr === focus.chr)) return;
    setFocus({ chr: gene.chr, gene: gene.name, fullName: gene.fullName ?? null, strand: gene.strand ?? null }, LAST_STOP, null);
    useJourney.setState({ started: true });
    jumpTo(1);
  }, [gene?.name, gene?.chr]); // eslint-disable-line react-hooks/exhaustive-deps

  const region = regionForGene(regions.set, focus.gene, focus.chr);
  const rg = region?.genes.find((g) => g.name === focus.gene) ?? null;
  const fromIndex = genes.index?.byChr[focus.chr]?.genes.find((g) => g.name === focus.gene) ?? null;
  const genePos = rg ?? fromIndex;
  const built = useMemo(() => (region && rg ? { ...geneLetters(region, rg, narrow ? 4 : 7), stretch: geneStretch(region, rg, 200) } : { letters: [], codons: [], stretch: [] }), [region, rg, narrow]);
  const strand = rg?.strand ?? focus.strand;

  // HBB goes on past its letters, to show why one letter matters (the sickle cell change in variants.json).
  const isSickleGene = focus.gene === SICKLE_GENE;
  const variants = useVariants(started && isSickleGene);
  const change = useMemo(() => {
    if (!isSickleGene || !region || !rg || variants.status !== "ready" || !variants.set) return null;
    return buildChange(region, rg, variants.set.variants.find((v) => v.id === SICKLE_VARIANT && v.gene === focus.gene));
  }, [isSickleGene, region, rg, variants.status, variants.set, focus.gene]);
  const changeView = change?.ok ? change.view : null;
  const hb = useHaemoglobin(!!changeView);
  const stretchIndex = changeView ? built.stretch.findIndex((l) => l.pos === changeView.letters[changeView.at].pos) : -1;

  const texts = stopTexts({ ...focus, strand, fullName: rg?.fullName ?? focus.fullName },
    nuc.status === "ready" && nuc.model ? { atoms: nuc.model.atoms } : nuc.status === "error" ? { missing: nuc.error ?? "" } : null,
    changeView ? { before: changeView.codonBefore, after: changeView.codonAfter, aaBefore: changeView.aaBefore, aaAfter: changeView.aaAfter, fullBefore: changeView.fullBefore, fullAfter: changeView.fullAfter, afterCountingStart: changeView.aaAfterCountingStart } : null,
    hb.model ? { atoms: hb.model.atoms, pdb: hb.model.pdb } : null);

  // How deep this gene can go: to its letters when HELIX has them, otherwise its chromosome.
  useEffect(() => {
    let m = LETTERS_STOP, note: string | null = null;
    if (regions.status === "ready") {
      if (!rg || built.letters.length === 0) { m = 1; note = `HELIX has no letters for ${focus.gene}, so the journey stops at its chromosome.`; }
    } else if (regions.status === "error") { m = 1; note = `The letters cannot be shown (${regions.error}), so the journey stops at the chromosome.`; }
    if (m === LETTERS_STOP && isSickleGene) {
      if (changeView && stretchIndex >= 0) {
        m = Math.min(LAST_STOP, CHANGE_STOP);
        if (hb.status === "ready") m = Math.min(LAST_STOP, CELL_STOP);
        else if (hb.status === "error") note = `The haemoglobin stop needs ${hb.error === `${HB_FILE} is not in this release` ? `${HB_FILE}, which is not in this release` : `${HB_FILE} (${hb.error})`}, so the journey ends at One letter changes.`;
      }
      else if (variants.status === "error") note = `The ending about one changed letter needs ${variants.error === "variants.json is unavailable in this release." ? "variants.json, which is not in this release" : `variants.json (${variants.error})`}, so the journey ends at the letters.`;
      else if (change && !change.ok) note = `${change.error}, so the journey ends at the letters.`;
    }
    setMaxStop(m, note);
    if (flight.target > m) flyTo(m);
    flight.route = flight.route.filter((s) => s <= m);
    if (dive.current && regions.status !== "loading" && regions.status !== "idle") {
      dive.current = false;
      if (m >= LETTERS_STOP) flight.route.push(LETTERS_STOP);
    }
  }, [regions.status, rg, built.letters.length, focus.gene, variants.status, change, stretchIndex, hb.status]); // eslint-disable-line react-hooks/exhaustive-deps

  // A gene found on Home: fly to its chromosome and wait there (Next goes on, one stop at a time).
  const pickGene = (g: Gene) => {
    setFocus({ chr: g.chr, gene: g.name, fullName: g.fullName, strand: g.strand }, LAST_STOP, null);
    useJourney.setState({ started: true });
    requestRegions();
    if (flight.p > 1.01 && g.chr !== focus.chr) flyTo(1, [0]); else flyTo(1);
    onGene({ name: g.name, chr: g.chr, fullName: g.fullName, strand: g.strand });
  };
  useEffect(() => {
    if (!useJourney.getState().started) useJourney.setState({ started: true });
    const g = useNav.getState().pendingGene;
    if (g) { useNav.setState({ pendingGene: null }); pickGene(g); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Carry on: once the story's data is in, go to the stop where the student left off.
  const loadingMore = regions.status === "idle" || regions.status === "loading"
    || (isSickleGene && (variants.status === "idle" || variants.status === "loading" || (!!changeView && (hb.status === "idle" || hb.status === "loading"))));
  useEffect(() => {
    const want = useNav.getState().pendingStop;
    if (want === null) return;
    if (maxStop >= want || !loadingMore) { useNav.setState({ pendingStop: null }); jumpTo(Math.min(want, maxStop)); }
  }, [maxStop, loadingMore]);

  // The story remembers the last stop reached, in this browser only.
  const mode = useNav((s) => s.mode);
  const hudP = useJourney((s) => s.hud.p);
  const arrived = Math.abs(hudP - stop) < 0.02;
  useEffect(() => {
    if (!started || !arrived || mode !== "story" || useNav.getState().pendingStop !== null) return;
    const value: StoryProgress = { stop };
    lastStorySave.value = value;
    void Promise.resolve(saveBrowser(STORY_KEY, value)).then((ok) => { lastStorySave.ok = !!ok; }, () => { lastStorySave.ok = false; });
  }, [stop, arrived, started, mode]);

  // Look around by dragging, or with the arrow keys.
  const look0 = useRef({ yaw: 0, pitch: 0 });
  const onKey = (e: KeyboardEvent<HTMLDivElement>): boolean => {
    const k = e.key;
    if (k === "ArrowLeft") flight.yaw = Math.min(1.1, flight.yaw + 0.08);
    else if (k === "ArrowRight") flight.yaw = Math.max(-1.1, flight.yaw - 0.08);
    else if (k === "ArrowUp") flight.pitch = Math.min(0.7, flight.pitch + 0.06);
    else if (k === "ArrowDown") flight.pitch = Math.max(-0.7, flight.pitch - 0.06);
    else if (k === " ") { stopAuto(); if (!started) start(); else nextStop(); }
    else if (k === "PageDown" || k === "]") { stopAuto(); nextStop(); }
    else if (k === "PageUp" || k === "[") { stopAuto(); prevStop(); }
    else if (k === "Home") { stopAuto(); flyTo(0); }
    else if (k === "r" || k === "R") recentre();
    else return false;
    return true;
  };
  // Drag (or the arrow keys) to look around; scroll, pinch or + and - to zoom; 0 or Reset view goes back.
  const input = useViewInput({
    onDragStart: () => { look0.current = { yaw: flight.yaw, pitch: flight.pitch }; },
    onDrag: (dx, dy) => {
      flight.yaw = Math.max(-1.1, Math.min(1.1, look0.current.yaw + dx * 0.004));
      flight.pitch = Math.max(-0.7, Math.min(0.7, look0.current.pitch + dy * 0.004));
    },
    onKey, onReset: recentre,
  });
  // Each stop has its own zoom limits (never so close that the view goes inside its object, never so far that it is
  // lost), and going to a new stop returns to that stop's own view.
  useEffect(() => {
    const [a, b] = ZOOM_LIMITS[Math.max(0, Math.min(LAST_STOP, stop))];
    setZoomLimits(a, b);
    view3d.target = 1;
    recentre();
  }, [stop]);

  // Where am I: the story, or a gene found with the search, with the stop number and name.
  const setWhere = useNav((s) => s.setWhere);
  const totalStops = mode === "story" && loadingMore ? STOPS.length : Math.max(LETTERS_STOP, maxStop) + 1;
  const k = Math.max(0, Math.min(LAST_STOP, stop));
  useEffect(() => {
    const at = `stop ${k + 1} of ${totalStops}: ${texts[k].name}`;
    setWhere(mode === "story" ? `The story, ${at}` : `Gene: ${focus.gene}, ${at}`);
  });

  const chromosome = genome.chromosomes.find((c) => c.name === focus.chr) ?? null;
  return (
    <div className="journey relative flex-1 overflow-hidden bg-j-bg" data-testid="journey">
      <Hud genome={genome} big={big} texts={texts} change={changeView} onPick={pickGene} onExperiment={onExperiment} onFlat={onFlat} scene={
        <div
          className="absolute inset-0 touch-none"
          tabIndex={0}
          role="group"
          aria-label="3D journey. Drag or use the arrow keys to look around. Scroll, pinch, or the plus and minus keys zoom; 0 resets the view. Space or Page Down goes to the next stop, Page Up to the previous one."
          data-testid="journey-scene"
          ref={input.ref} {...input.handlers}
        >
          <SceneBoundary onFlat={onFlat}>
            <JourneyCanvas genome={genome} chromosome={chromosome} gene={focus.gene} genePos={genePos ? { startBp: genePos.startBp, endBp: genePos.endBp } : null}
              stretch={built.stretch} letters={built.letters} codons={built.codons} nucleosome={nuc.model}
              change={changeView} changeIndex={stretchIndex >= 0 ? stretchIndex : null} haemoglobin={hb.model} />
          </SceneBoundary>
        </div>
      } />
    </div>
  );
}
