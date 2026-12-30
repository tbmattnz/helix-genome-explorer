import { useEffect, useSyncExternalStore } from "react";
import { loadDataFile } from "../overviewLoader";
import { NUCLEOSOME_FILE, parseNucleosome, type NucModel } from "../../shared/nucleosome";

// Loads nucleosome-1kx5.json once, the first time the journey needs it.
type S = { status: "idle" | "loading" | "ready" | "error"; model: NucModel | null; error: string | null };
let state: S = { status: "idle", model: null, error: null };
const subs = new Set<() => void>();
const set = (s: S) => { state = s; subs.forEach((f) => f()); };

function request() {
  if (state.status !== "idle") return;
  set({ status: "loading", model: null, error: null });
  loadDataFile(NUCLEOSOME_FILE)
    .then((raw) => {
      const r = parseNucleosome(raw);
      set(r.ok ? { status: "ready", model: r.model, error: null } : { status: "error", model: null, error: r.error });
    })
    .catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      set({ status: "error", model: null, error: /not found|404/i.test(msg) ? `${NUCLEOSOME_FILE} is not in this release` : msg });
    });
}

export function useNucleosome(enabled: boolean): S {
  useEffect(() => { if (enabled) request(); }, [enabled]);
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}
