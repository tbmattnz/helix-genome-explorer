import { Component, type ReactNode } from "react";

/** If the 3D scene cannot start (no WebGL, lost graphics), say so and offer the flat map instead of a blank screen. */
export class SceneBoundary extends Component<{ children: ReactNode; onFlat: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex h-full items-start justify-center px-6 pt-48" role="alert" data-testid="journey-failed">
        <p className="max-w-md text-center text-j-text">
          The 3D scene could not start on this computer.{" "}
          <button className="j-live" onClick={this.props.onFlat}>Open the flat map</button> to see the same genome.
        </p>
      </div>
    );
  }
}
