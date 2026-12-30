import { EXPERIMENT_SOURCES, INHERITANCE_SOURCES } from "../../shared/experimentSources";

/** Sources for the Inheritance experiment, each with the facts it supports. */
export function InheritanceSources() {
  return (
    <section aria-labelledby="isrc-h">
      <h3 id="isrc-h" className="mb-3 font-semibold text-text">Sources for the Inheritance experiment</h3>
      <ol className="list-decimal space-y-3 pl-5 text-text" data-testid="inheritance-sources">
        {INHERITANCE_SOURCES.map((s) => (
          <li key={s.id}>
            {s.text}{" "}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-accent-strong underline underline-offset-2">{s.url}</a>
            <span className="block text-text-muted">Used for: {s.supports}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-text-muted">The experiment is a model of one gene: the parents are made up, and every egg or sperm cell is chosen by the browser's own random numbers.</p>
    </section>
  );
}

/** Sources for the Cell division experiment, each with the facts it supports. */
export function ExperimentSources() {
  return (
    <>
    <section aria-labelledby="xsrc-h">
      <h3 id="xsrc-h" className="mb-3 font-semibold text-text">Sources for the Cell division experiment</h3>
      <ol className="list-decimal space-y-3 pl-5 text-text" data-testid="experiment-sources">
        {EXPERIMENT_SOURCES.map((s) => (
          <li key={s.id}>
            {s.text}{" "}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="break-all text-accent-strong underline underline-offset-2">{s.url}</a>
            <span className="block text-text-muted">Used for: {s.supports}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-text-muted">The experiment is a model, not measured data: its cell has four chromosomes (two pairs), one crossing over per pair, and simplified shapes. The stages are names for one smooth process.</p>
    </section>
    <InheritanceSources />
    </>
  );
}
