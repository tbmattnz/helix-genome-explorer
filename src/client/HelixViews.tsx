import { useEffect, useState } from "react";
import { CellDivision } from "./experiment/CellDivision";
import { Inheritance } from "./experiment/inheritance/Inheritance";
import { InheritScene } from "./experiment/inheritance/InheritScene";
import type { Genome } from "../shared/genome";
import { GenomeExplorer } from "./map/GenomeExplorer";
import { Journey, type GeneRef } from "./journey/Journey";
import { useJourney } from "./journey/store";
import { Home } from "./home/Home";
import { goHome, openExperiment, openFlat, useNav, type Screen } from "./nav";
import { SourcesDialog } from "./map/SourcesDialog";
import { JourneySources } from "./journey/Hud";
import { ExperimentSources } from "./experiment/ExperimentSources";

function webglOk(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch { return false; }
}
const GL = typeof document !== "undefined" && webglOk();

/** HELIX opens on Home; the story, the experiments and the flat map (with its tours) open from there. */
export function HelixViews({ genome, big }: { genome: Genome; big: boolean }) {
  const screen = useNav((s) => s.screen);
  const which = useNav((s) => s.experiment);
  useEffect(() => { useNav.setState({ ready: true }); return () => useNav.setState({ ready: false }); }, []);
  const [gene, setGene] = useState<GeneRef | null>(null);
  const focus = useJourney((s) => s.focus);
  const started = useJourney((s) => s.started);
  return (
    <>
      <Screens screen={screen} which={which} genome={genome} big={big} gene={gene} setGene={setGene} focus={focus} started={started} />
      <AllSources genome={genome} big={big} />
    </>
  );
}

/** Sources for everything in HELIX, opened from More in the top bar. */
function AllSources({ genome, big }: { genome: Genome; big: boolean }) {
  const open = useNav((s) => s.sourcesOpen);
  return <SourcesDialog genome={genome} big={big} open={open} onOpenChange={(v) => useNav.setState({ sourcesOpen: v })} hideTrigger extra={<><JourneySources /><ExperimentSources /></>} />;
}

function Screens({ screen, which, genome, big, gene, setGene, focus, started }: {
  screen: Screen; which: "cell-division" | "inheritance"; genome: Genome; big: boolean; gene: GeneRef | null;
  setGene: (g: GeneRef | null) => void; focus: { gene: string; chr: string }; started: boolean;
}) {
  if (screen === "home") return <Home genome={genome} big={big} gl={GL} />;
  if (screen === "experiment") {
    const backLabel = "Back to Home";
    return which === "inheritance"
      ? <Inheritance genome={genome} big={big} gl={GL} backLabel={backLabel} onBack={goHome} scene={(inset) => <InheritScene inset={inset} />} />
      : <CellDivision genome={genome} big={big} gl={GL} backLabel={backLabel} onBack={goHome} />;
  }
  if (screen === "journey") {
    return <Journey genome={genome} big={big} gene={gene} onGene={setGene} onExperiment={openExperiment} onFlat={() => { if (started) setGene({ name: focus.gene, chr: focus.chr }); openFlat(); }} />;
  }
  return (
    <div className="flex flex-1 flex-col" data-testid="flat-view">
      {GL ? null : (
        <p className={`mx-auto w-full max-w-screen-2xl px-5 pt-3 text-text-muted sm:px-8 ${big ? "text-lg" : "text-sm"}`} role="status">This computer cannot show the 3D story, so the flat map is the way in.</p>
      )}
      <GenomeExplorer genome={genome} big={big} focusGene={gene} onSelectedGene={(g) => setGene({ name: g.name, chr: g.chr, fullName: g.fullName, strand: g.strand })} />
    </div>
  );
}
