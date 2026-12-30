import * as Popover from "@radix-ui/react-popover";
import { InfoIcon, XIcon } from "lucide-react";
import { jbtn } from "../../journey/Hud";

// What each pair of HBB versions means, in respectful words, with its source. Never asks about anyone's own family
// or health.
export const PAIR_FACTS = [
  { pair: "AA", text: "Two A versions: no sickle cell version.", src: 1 },
  { pair: "AS", text: "One A and one S: sickle cell trait. People with the trait are usually well; it is not a mild form of the disease.", src: 1 },
  { pair: "SS", text: "Two S versions: sickle cell disease (sickle cell anaemia, its most common form).", src: 3 },
] as const;
export const OTHER_VERSIONS = "Sickle cell disease can also come from S together with some other versions of HBB, such as the one for haemoglobin C or one for beta thalassaemia. This model leaves those out.";
export const EACH_CHILD = "Everyone has two copies of HBB, one from each parent, and the chances apply to each child afresh.";

export function InheritFacts({ big }: { big: boolean }) {
  return (
    <Popover.Root>
      <Popover.Trigger className={jbtn} data-testid="inherit-facts"><InfoIcon size={16} aria-hidden="true" /> About A and S</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content align="end" sideOffset={8} collisionPadding={12} className={`j-pop z-50 w-[min(30rem,calc(100vw-1.5rem))] rounded-lg border border-j-line-strong bg-j-panel-solid p-4 text-j-text shadow-2xl ${big ? "text-lg" : "text-sm"}`} data-testid="inherit-facts-panel">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-semibold">What each pair means</h2>
            <Popover.Close className={`${jbtn} px-2`} aria-label="Close"><XIcon size={16} aria-hidden="true" /></Popover.Close>
          </div>
          <dl className="mt-2 space-y-2">
            {PAIR_FACTS.map((f) => (
              <div key={f.pair} className="grid grid-cols-[3rem_1fr] gap-2">
                <dt className="font-mono text-base font-bold">{f.pair}</dt>
                <dd>{f.text} <sup className="text-j-muted">[{f.src}]</sup></dd>
              </div>
            ))}
          </dl>
          <p className="mt-3">{OTHER_VERSIONS} <sup className="text-j-muted">[3]</sup></p>
          <p className="mt-2">{EACH_CHILD} <sup className="text-j-muted">[1, 4]</sup></p>
          <p className="mt-2 text-j-muted">The parents here are made up. Numbers in brackets point to Sources for the Inheritance experiment.</p>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
