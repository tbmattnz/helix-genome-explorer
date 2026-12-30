import { create } from "zustand";
import type { Gene } from "../shared/genes";
import { DEFAULT_FOCUS, LAST_STOP, LETTERS_STOP } from "../shared/journey";
import { jumpTo, pause, recentre, useJourney } from "./journey/store";
import { useExperiment } from "./experiment/store";
import type { ExperimentLink } from "../shared/journey";
import { listenOff } from "./listen/store";

// Where HELIX is: Home, the 3D story (or a searched gene), an experiment, or the flat map (and its tours).
// One store, so the top bar's Home button and "where am I" line work on every screen.
export type Screen = "home" | "journey" | "flat" | "experiment";
export type ExperimentId = "cell-division" | "inheritance";

type Nav = {
  screen: Screen;
  experiment: ExperimentId;
  /** The story (HBB from the nucleus) or a gene found with the search. */
  mode: "story" | "gene";
  /** The one line beside Home that says where you are. */
  where: string;
  /** True once genome-overview.json is in (before that there is no Home to go to). */
  ready: boolean;
  pendingGene: Gene | null;
  pendingTour: string | null;
  /** A stop to show once the story's data is in (Carry on). */
  pendingStop: number | null;
  sourcesOpen: boolean;
  setWhere: (where: string) => void;
};

export const useNav = create<Nav>((set) => ({
  screen: "home",
  experiment: "cell-division",
  mode: "story",
  where: "Home",
  ready: false,
  pendingGene: null,
  pendingTour: null,
  pendingStop: null,
  sourcesOpen: false,
  setWhere: (where) => set((s) => (s.where === where ? s : { where })),
}));

/** Back to Home, from anywhere, with no question asked. */
export function goHome() {
  listenOff();
  pause();
  useNav.setState({ screen: "home", pendingGene: null, pendingTour: null, pendingStop: null });
}

/** The story: HBB from the nucleus, at a stop (0 is the start). */
export function openStory(stop = 0) {
  const j = useJourney.getState();
  if (j.focus.gene !== DEFAULT_FOCUS.gene || j.focus.chr !== DEFAULT_FOCUS.chr) j.setFocus(DEFAULT_FOCUS, LAST_STOP, null);
  useJourney.setState({ started: true });
  recentre();
  // The letters need gene-regions.json first; deeper stops follow once their data is in (see pendingStop).
  jumpTo(Math.min(stop, LETTERS_STOP));
  useNav.setState({ screen: "journey", mode: "story", pendingGene: null, pendingStop: stop > 0 ? stop : null });
}

/** A gene found with the search: the journey flies to its chromosome. */
export function openGene(g: Gene) {
  useJourney.setState({ started: true });
  useNav.setState({ screen: "journey", mode: "gene", pendingGene: g, pendingStop: null });
}

export function openExperiment(to: ExperimentLink | ExperimentId = "cell-division") {
  pause();
  if (to === "inheritance") useNav.setState({ experiment: "inheritance", screen: "experiment" });
  else {
    if (to === "mitosis" || to === "meiosis") useExperiment.getState().setTab(to);
    useNav.setState({ experiment: "cell-division", screen: "experiment" });
  }
}

export function openFlat() { pause(); useNav.setState({ screen: "flat" }); }
export function openTour(id: string) { pause(); useNav.setState({ screen: "flat", pendingTour: id }); }
