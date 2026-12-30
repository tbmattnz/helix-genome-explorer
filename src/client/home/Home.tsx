import { useEffect, useMemo, type ReactNode } from "react";
import { useBrowserValue } from "../browserStore";
import { BoxIcon, MapIcon, PlayIcon, RotateCcwIcon, RouteIcon } from "lucide-react";
import type { Genome } from "../../shared/genome";
import { CURRICULUM, DEFAULT_FOCUS, LAST_STOP, STOPS, stopTexts } from "../../shared/journey";
import { buildRun, frameAt } from "../../shared/cellDivision";
import { JourneySearch } from "../journey/JourneySearch";
import { jbtn } from "../journey/Hud";
import { FrameSvg } from "../experiment/FlatViews";
import { InheritFlat } from "../experiment/inheritance/InheritFlat";
import { requestTours, useTours } from "../map/useTours";
import { openExperiment, openFlat, openGene, openStory, openTour, useNav } from "../nav";
import { HomeBackdrop } from "./HomeBackdrop";
import { ShotMaker, useShots, type ShotId } from "./Shots";
import { STORY_KEY, lastStorySave, partFinished, type StoryProgress } from "./storyProgress";

const STOP_NAMES = stopTexts(DEFAULT_FOCUS).map((t) => t.name);
const NO_INSET = { left: 0, right: 0, top: 0, bottom: 0 };

function Picture({ id, shot, gl, label }: { id: ShotId; shot: string | undefined; gl: boolean; label: string }) {
  const cellFrame = useMemo(() => frameAt(buildRun("mitosis", 1), 0.72), []);
  if (shot) return <img src={shot} alt={label} className="home-pic" data-testid={`home-pic-${id}`} />;
  // Without 3D (or while the picture is being drawn): the same scene drawn flat, or a quiet placeholder.
  return (
    <div className="home-pic home-pic-flat" role="img" aria-label={label} data-testid={`home-pic-${id}`}>
      {id === "cell" ? <FrameSvg frame={cellFrame} inset={NO_INSET} />
        : id === "inherit" ? <InheritFlat inset={NO_INSET} />
        : <span className={`home-pic-icon flex h-full items-center justify-center text-j-muted ${gl ? "animate-pulse" : ""}`}><BoxIcon size={40} aria-hidden="true" /></span>}
    </div>
  );
}

function Choice({ title, sub, pic, children, testId }: { title: string; sub: string; pic: ReactNode; children: ReactNode; testId: string }) {
  return (
    <li className="home-card flex flex-col overflow-hidden rounded-xl border border-j-line-strong bg-j-panel-solid" data-testid={testId}>
      {pic}
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h2 className="text-lg font-semibold text-j-text">{title}</h2>
        <p className="text-sm text-j-muted">{sub}</p>
        <div className="mt-auto flex flex-wrap gap-2 pt-3">{children}</div>
      </div>
    </li>
  );
}

export function Home({ genome, big, gl }: { genome: Genome; big: boolean; gl: boolean }) {
  const shots = useShots();
  const tours = useTours(true);
  const [kept, setKept, { loaded }] = useBrowserValue<StoryProgress>(STORY_KEY, null);
  // This visit's own last stop wins (the browser copy can lag by a moment, or be unavailable in some embeds).
  const story = lastStorySave.value ?? (loaded ? kept : null);
  const setStory = (v: StoryProgress) => { lastStorySave.value = v; setKept(v); };
  const carry = partFinished(story);
  const setWhere = useNav((s) => s.setWhere);
  useEffect(() => { setWhere("Home"); }, [setWhere]);
  const txt = big ? "text-lg" : "text-sm";
  const primary = "pointer-events-auto inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-j-accent px-4 py-2 font-semibold text-j-on-accent hover:bg-j-accent-strong";

  return (
    <div className="journey home relative flex flex-1 flex-col overflow-y-auto bg-j-bg text-j-text" data-testid="home">
      {gl ? <HomeBackdrop genome={genome} /> : null}
      <ShotMaker genome={genome} gl={gl} />
      <div className={`relative z-10 mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-8 sm:py-8 ${txt}`}>
        <header className="flex flex-col gap-1">
          <h1 className={`font-light tracking-[0.3em] text-j-text ${big ? "text-4xl" : "text-3xl"}`}>HELIX</h1>
          <p className="text-j-muted">A classroom genome explorer. Choose where to start.</p>
        </header>

        <p className={`home-panel rounded-lg border border-j-line px-4 py-3 text-j-muted ${big ? "text-lg" : "text-sm"}`} data-testid="curriculum-strip">
          <span className="font-semibold text-j-text">{CURRICULUM.code}:</span>{" "}
          {CURRICULUM.parts.map((p, i) => p.exp ? (
            <button key={i} className="j-live" onClick={() => openExperiment(p.exp)} data-testid={`live-${p.t}`}
              aria-label={`${p.t}: open the ${p.exp === "inheritance" ? "Inheritance" : "Cell division"} experiment`}>{p.t}</button>
          ) : p.stop === undefined ? <span key={i}>{p.t}</span> : (
            <button key={i} className="j-live" onClick={() => openStory(p.stop!)} data-testid={`live-${p.t.toLowerCase()}`}
              aria-label={`${p.t}: open the story at ${STOP_NAMES[Math.min(p.stop!, LAST_STOP)]}`}>{p.t}</button>
          ))}
          <span className="sr-only"> ({CURRICULUM.label})</span>
        </p>

        <section aria-labelledby="home-search-h" className="flex flex-col gap-2">
          <h2 id="home-search-h" className="font-semibold text-j-text">Find a gene</h2>
          <JourneySearch onPick={openGene} big={big} wide />
        </section>

        <section aria-labelledby="home-choices-h">
          <h2 id="home-choices-h" className="sr-only">Choices</h2>
          <ul className="grid gap-4 md:grid-cols-3">
            <Choice title="The story: from a cell to sickle cell" sub={`${STOPS.length} stops, from a nucleus down to one letter of DNA and the red blood cell it changes.`} testId="home-story"
              pic={<Picture id="story" shot={shots.story} gl={gl} label="The nucleus at the start of the story, with chromosome 11 glowing" />}>
              {carry && story ? (
                <>
                  <button className={primary} onClick={() => openStory(story.stop)} data-testid="home-story-carry"><PlayIcon size={16} aria-hidden="true" /> Carry on from stop {story.stop + 1}</button>
                  <button className={jbtn} onClick={() => { setStory(null); openStory(0); }} data-testid="home-story-start"><RotateCcwIcon size={16} aria-hidden="true" /> Start again</button>
                </>
              ) : (
                <button className={primary} onClick={() => openStory(0)} data-testid="home-story-start"><PlayIcon size={16} aria-hidden="true" /> Start the story</button>
              )}
            </Choice>
            <Choice title="Cell division" sub="An experiment: predict, then watch mitosis and meiosis in a model cell." testId="home-cell"
              pic={<Picture id="cell" shot={shots.cell} gl={gl} label="A model cell dividing in two" />}>
              <button className={primary} onClick={() => openExperiment("cell-division")} data-testid="home-cell-division"><PlayIcon size={16} aria-hidden="true" /> Open Cell division</button>
            </Choice>
            <Choice title="Inheritance" sub="An experiment: one gene, HBB. Two parents, and their children by chance." testId="home-inherit"
              pic={<Picture id="inherit" shot={shots.inherit} gl={gl} label="Two parent cells and the egg or sperm cells they can make" />}>
              <button className={primary} onClick={() => openExperiment("inheritance")} data-testid="home-inheritance"><PlayIcon size={16} aria-hidden="true" /> Open Inheritance</button>
            </Choice>
          </ul>
        </section>

        <section aria-labelledby="home-tours-h" className="home-panel rounded-xl border border-j-line p-4">
          <h2 id="home-tours-h" className="font-semibold text-j-text">Guided tours</h2>
          <p className="text-j-muted">Step-by-step walks through the flat map, to show a class.</p>
          <div className="mt-3" aria-live="polite">
            {tours.status === "ready" && tours.set ? (
              <ul className="grid gap-2 sm:grid-cols-3" data-testid="home-tours">
                {tours.set.tours.map((t) => (
                  <li key={t.id}>
                    <button className={`${jbtn} h-full w-full justify-start text-left`} onClick={() => openTour(t.id)} data-testid={`home-tour-${t.id}`}>
                      <RouteIcon size={16} aria-hidden="true" className="shrink-0" />
                      <span className="flex flex-col"><span className="font-semibold">{t.title}</span><span className="text-xs text-j-muted">{t.steps.length} steps</span></span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : tours.status === "error" ? (
              <p role="alert" className="flex flex-wrap items-center gap-3 text-j-danger">Guided tours are not available: {tours.error} <button className={jbtn} onClick={requestTours}>Retry</button></p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-3" aria-busy="true"><p className="sr-only" role="status">Loading guided tours</p>{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-md bg-j-panel" />)}</div>
            )}
          </div>
          <div className="mt-4 border-t border-j-line pt-4">
            <button className={jbtn} onClick={() => openFlat()} data-testid="home-flat"><MapIcon size={16} aria-hidden="true" /> Flat map: every chromosome, gene and region</button>
          </div>
        </section>
        {gl ? null : <p className="text-j-muted" role="status" data-testid="no-3d">This computer cannot show 3D, so the story and experiments are drawn flat where they can be.</p>}
      </div>
    </div>
  );
}
