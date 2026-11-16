"use client";

import { Component, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  /** Optional label for screen readers / debugging, e.g. "CPI trend chart". */
  label?: string;
};

type State = { hasError: boolean };

// Wraps charts and the map so a render exception in one section shows a
// contained fallback instead of blanking the whole dashboard. Error
// boundaries must be class components - React has no hook equivalent.
export default class ChartErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: unknown): void {
    // Surface to the console for debugging without crashing the page.
    console.error("Chart section failed to render:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="border border-ink/10 bg-surface px-4 py-8 text-center"
        >
          <p className="text-sm text-muted">
            {this.props.label ?? "This chart"} could not be displayed.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 inline-flex min-h-[44px] items-center text-xs text-muted underline hover:text-ink"
          >
            Try again
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
