/** Class display: one button, its state shown by the switch position and the On/Off word, never by colour alone. */
export function ClassDisplayToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" aria-pressed={on} aria-label="Class display" data-testid="class-display" onClick={() => onChange(!on)}
      className="inline-flex min-h-10 items-center gap-2 rounded-md border border-divider-strong px-3 py-2 text-sm text-text hover:bg-surface-muted">
      <span className="hidden sm:inline">Class display</span><span className="sm:hidden">Class</span>
      <span className={`cd-switch ${on ? "cd-on" : ""}`} aria-hidden="true"><span className="cd-thumb" /></span>
      <span className="w-6 text-left font-medium text-text-muted" aria-hidden="true">{on ? "On" : "Off"}</span>
    </button>
  );
}
