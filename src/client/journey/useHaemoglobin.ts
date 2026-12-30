import { useEffect, useSyncExternalStore } from "react";
import { loadDataFile } from "../overviewLoader";
import { HB_FILE, parseHaemoglobin, type HbModel } from "../../shared/haemoglobin";

// Loads haemoglobin-s-2hbs.json once, the first time the HBB journey needs it.
type S = { status: "idle" | "loading" | "ready" | "error"; model: HbModel | null; error: string | null };
let state: S = { status: "idle", model: null, error: null };
const subs = new Set<() => void>();
const set = (s: S) => { state = s; subs.forEach((f) => f()); };

function request() {
  if (state.status !== "idle") return;
  set({ status: "loading", model: null, error: null });
  loadDataFile(HB_FILE)
    .then((raw) => {
      const r = parseHaemoglobin(raw);
      set(r.ok ? { status: "ready", model: r.model, error: null } : { status: "error", model: null, error: r.error });
    })
    .catch((e: unknown) => {
      const msg = e instanceof Error ? e.message : String(e);
      set({ status: "error", model: null, error: /not found|404|not stored/i.test(msg) ? `${HB_FILE} is not in this release` : msg });
    });
}

export function useHaemoglobin(enabled: boolean): S {
  useEffect(() => { if (enabled) request(); }, [enabled]);
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
}
