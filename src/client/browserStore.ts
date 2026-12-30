import { useCallback, useEffect, useState } from "react";

// Small values kept in this browser only (localStorage). Nothing is sent anywhere.
const PREFIX = "helix:";

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(PREFIX + key);
    return raw === null ? null : (JSON.parse(raw) as T);
  } catch { return null; }
}

/** False when the browser will not keep it (storage blocked or full); the value then lasts for this visit only. */
export async function save(key: string, value: unknown): Promise<boolean> {
  try { window.localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch { return false; }
}

export function useBrowserValue<T>(key: string, initial: T): [T, (value: T) => void, { loaded: boolean }] {
  const [value, setValue] = useState<T>(initial);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const kept = read<T>(key);
    if (kept !== null) setValue(kept);
    setLoaded(true);
  }, [key]);
  const set = useCallback((next: T) => { setValue(next); void save(key, next); }, [key]);
  return [value, set, { loaded }];
}
