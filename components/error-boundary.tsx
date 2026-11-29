"use client";

import { Component, type ReactNode } from "react";

/** A white screen helps nobody. Show the actual failure instead. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: "" };

  static getDerivedStateFromError(error: unknown) {
    return { error: error instanceof Error ? error.message : String(error) };
  }

  render() {
    if (this.state.error) {
      return (
        <main className="pt-7">
          <h1 className="font-display text-[28px]">Synesis could not start.</h1>
          <p className="mt-3 text-[13px] text-accent">{this.state.error}</p>
        </main>
      );
    }
    return this.props.children;
  }
}
