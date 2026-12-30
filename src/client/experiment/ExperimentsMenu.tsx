import * as Menu from "@radix-ui/react-dropdown-menu";
import { FlaskConicalIcon, ChevronDownIcon } from "lucide-react";

/** The Experiments button: a short menu of experiments (Cell division first). */
export function ExperimentsMenu({ className, onPick }: { className: string; onPick: (id: "cell-division" | "inheritance") => void }) {
  return (
    <Menu.Root>
      <Menu.Trigger className={className} data-testid="experiments-button">
        <FlaskConicalIcon size={16} aria-hidden="true" /> Experiments <ChevronDownIcon size={14} aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content align="end" sideOffset={6} className="z-50 min-w-56 rounded-md border border-j-line-strong bg-j-panel-solid p-1 text-j-text shadow-xl">
          <Menu.Item className="cursor-pointer rounded px-3 py-2 outline-none data-[highlighted]:bg-j-accent-soft" onSelect={() => onPick("cell-division")} data-testid="experiment-cell-division">
            <span className="font-semibold">Cell division</span>
            <span className="block text-xs text-j-muted">Mitosis and meiosis in a model cell</span>
          </Menu.Item>
          <Menu.Item className="cursor-pointer rounded px-3 py-2 outline-none data-[highlighted]:bg-j-accent-soft" onSelect={() => onPick("inheritance")} data-testid="experiment-inheritance">
            <span className="font-semibold">Inheritance</span>
            <span className="block text-xs text-j-muted">One gene, HBB: two parents and their children</span>
          </Menu.Item>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}
