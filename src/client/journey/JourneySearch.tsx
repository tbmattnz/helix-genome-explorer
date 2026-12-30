import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { SearchIcon } from "lucide-react";
import { searchGenes, type Gene } from "../../shared/genes";
import { requestGenes, useGenes } from "../map/useGenes";

/** Find a gene in the 3D journey: a combobox over genes.json (loaded the first time the box is used). */
export function JourneySearch({ onPick, big, wide = false }: { onPick: (g: Gene) => void; big: boolean; wide?: boolean }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const genes = useGenes(false);
  const input = useRef<HTMLInputElement>(null);
  const res = genes.index && q.trim() ? searchGenes(genes.index, q, 8) : { matches: [], total: 0 };
  useEffect(() => setActive(0), [q]);
  const choose = (g: Gene) => { onPick(g); setQ(g.name); setOpen(false); input.current?.blur(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowDown") { setOpen(true); setActive((a) => Math.min(res.matches.length - 1, a + 1)); e.preventDefault(); }
    else if (e.key === "ArrowUp") { setActive((a) => Math.max(0, a - 1)); e.preventDefault(); }
    else if (e.key === "Enter" && res.matches[active]) { choose(res.matches[active]); e.preventDefault(); }
    else if (e.key === "Escape") { setOpen(false); }
    e.stopPropagation();
  };
  const showList = open && q.trim().length > 0;
  return (
    <div className={`relative w-full ${wide ? "sm:max-w-xl" : "sm:w-72"}`}>
      <label htmlFor="j-search" className="sr-only">Find a gene and fly to it</label>
      <div className="flex items-center gap-2 rounded-md border border-j-line-strong bg-j-panel px-3">
        <SearchIcon size={16} className="text-j-muted" />
        <input
          ref={input} id="j-search" data-testid="journey-search" role="combobox" aria-expanded={showList} aria-controls="j-search-list"
          aria-autocomplete="list" aria-activedescendant={showList && res.matches[active] ? `j-opt-${active}` : undefined}
          value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => { requestGenes(); setOpen(true); }}
          onBlur={() => setTimeout(() => setOpen(false), 150)} onKeyDown={onKey}
          placeholder="Find a gene, for example CFTR"
          className={`min-h-10 w-full bg-transparent text-j-text placeholder:text-j-muted focus:outline-none ${big ? "text-lg" : "text-sm"}`}
        />
      </div>
      {showList ? (
        <ul id="j-search-list" role="listbox" aria-label="Matching genes" className="absolute left-0 right-0 z-30 mt-1 max-h-72 overflow-auto rounded-md border border-j-line-strong bg-j-panel-solid py-1 shadow-xl">
          {genes.status === "loading" || genes.status === "idle" ? <li className="px-3 py-2 text-j-muted" role="status">Loading genes</li> : null}
          {genes.status === "error" ? <li className="px-3 py-2 text-j-danger" role="alert">{genes.error}</li> : null}
          {genes.status === "ready" && res.matches.length === 0 ? <li className="px-3 py-2 text-j-muted">No gene matches {q.trim()}</li> : null}
          {res.matches.map((g, i) => (
            <li key={`${g.chr}-${g.name}-${g.startBp}`} id={`j-opt-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); choose(g); }} data-testid={`journey-option-${g.name}`}
              className={`cursor-pointer px-3 py-2 ${i === active ? "bg-j-accent-soft text-j-text" : "text-j-text"}`}>
              <span className="font-semibold">{g.name}</span>
              <span className="text-j-muted"> chromosome {g.chr}{g.fullName ? `, ${g.fullName}` : ""}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
