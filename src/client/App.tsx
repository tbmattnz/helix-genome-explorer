import { useEffect, useLayoutEffect, useState } from "react";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { HomeIcon, MoreHorizontalIcon, BookOpenIcon, CheckIcon, InfoIcon, WindIcon } from "lucide-react";
import { StartScreen } from "./StartScreen";
import { ClassDisplayToggle } from "./ClassDisplayToggle";
import { goHome, useNav } from "./nav";
import { useJourney } from "./journey/store";

/** One line beside Home that always says where you are. */
function WhereLine() {
  const ready = useNav((s) => s.ready);
  const where = useNav((s) => s.where);
  if (!ready) return null;
  return (
    <p className="order-last min-w-0 basis-full truncate text-sm font-medium text-text sm:order-none sm:basis-auto sm:flex-1" aria-live="polite" data-testid="where" title={where}>
      <span className="sr-only">You are here: </span>{where}
    </p>
  );
}

/** Home, at the top left of every screen: one press, no question. */
function HomeButton() {
  const ready = useNav((s) => s.ready);
  const onHome = useNav((s) => s.screen === "home");
  if (!ready) return <span className="text-sm font-semibold tracking-[0.3em] text-accent-strong">HELIX</span>;
  return (
    <button onClick={goHome} data-testid="home-button" aria-current={onHome ? "page" : undefined}
      className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-md border border-divider-strong px-3 py-2 text-sm font-semibold text-text hover:bg-surface-muted">
      <HomeIcon size={18} aria-hidden="true" /> Home
    </button>
  );
}

const item = "flex min-h-10 cursor-pointer items-center gap-3 rounded px-3 py-2 text-sm text-j-text outline-none data-[highlighted]:bg-j-accent-soft data-[disabled]:cursor-not-allowed data-[disabled]:text-j-disabled";

/** More: Sources, Calm motion and the About page. */
function MoreMenu() {
  const ready = useNav((s) => s.ready);
  const calm = useJourney((s) => s.calm);
  const setCalm = useJourney((s) => s.setCalm);
  return (
    <Menu.Root>
      <Menu.Trigger data-testid="more-menu" aria-label="More"
        className="inline-flex min-h-10 items-center gap-2 rounded-md border border-divider-strong px-3 py-2 text-sm text-text hover:bg-surface-muted">
        <MoreHorizontalIcon size={18} aria-hidden="true" /> <span className="hidden sm:inline">More</span>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} collisionPadding={8} className="more-menu z-50 min-w-64 rounded-lg border border-j-line-strong bg-j-panel-solid p-1 text-j-text shadow-2xl" data-testid="more-content">
          <Menu.Item className={item} disabled={!ready} onSelect={() => useNav.setState({ sourcesOpen: true })} data-testid="more-sources">
            <BookOpenIcon size={16} aria-hidden="true" /> Sources
          </Menu.Item>
          <Menu.CheckboxItem className={item} checked={calm} onCheckedChange={setCalm} onSelect={(e) => e.preventDefault()} data-testid="calm-toggle">
            <WindIcon size={16} aria-hidden="true" /> <span className="flex-1">Calm motion</span>
            <span className="text-j-muted">{calm ? "On" : "Off"}</span>
            <Menu.ItemIndicator><CheckIcon size={16} aria-hidden="true" /></Menu.ItemIndicator>
          </Menu.CheckboxItem>
          <Menu.Separator className="my-1 h-px bg-j-line" />
          <Menu.Item className={item} asChild data-testid="more-about">
            <a href="./about.html"><InfoIcon size={16} aria-hidden="true" /> About, reuse and data notes</a>
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** Shown on Home and the flat map; the story and experiments use the whole screen (More has the same link). */
function Footer() {
  const shown = useNav((s) => !s.ready || s.screen === "home" || s.screen === "flat");
  if (!shown) return null;
  return (
    <footer className="app-top border-t border-divider px-5 py-4 text-center text-sm text-text-muted">
      A classroom genome explorer from Teacher's Buddy. Draft teaching examples for educator review. Reference data for learning; not a diagnostic tool.
      {" "}<a className="underline" href="./about.html">Source, reuse and data notes</a>
    </footer>
  );
}

export function App() {
  const [classDisplay, setClassDisplay] = useState(false);
  const screen = useNav((s) => s.screen);
  // Every screen starts at the top, wherever the last one was scrolled to.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, [screen]);
  // Class display scales every rem-based size (text, buttons, spacing) for a projector.
  useEffect(() => {
    document.documentElement.classList.toggle("class-display", classDisplay);
    return () => document.documentElement.classList.remove("class-display");
  }, [classDisplay]);

  return (
    <div className="flex min-h-screen flex-col">
      <header className="app-top border-b border-divider bg-surface">
        <div className="app-top-inner mx-auto flex max-w-screen-2xl flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2 sm:px-6">
          <HomeButton />
          <WhereLine />
          <div className="ml-auto flex items-center gap-2">
            <ClassDisplayToggle on={classDisplay} onChange={setClassDisplay} />
            <MoreMenu />
          </div>
        </div>
      </header>
      <main className="flex flex-1 flex-col">
        <StartScreen big={classDisplay} />
      </main>
      <Footer />
    </div>
  );
}
