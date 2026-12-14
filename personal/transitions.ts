import type { Machine } from "../src/types.js";

const MIN_CONFIRMATIONS = 3;
const MIN_CONFIRMATION_MS = 200;
const MAX_GAP_MS = 1000;
const UNKNOWN_TIMEOUT_MS = 1000;

export function createMachine(): Machine {
  let current: string | null = null;
  let initialized = false;

  let candidate: string | null = null;
  let candidateCount = 0;
  let candidateSince: number | null = null;

  let unknownSince: number | null = null;
  let lastTimestamp: number | null = null;

  function resetCandidate() {
    candidate = null;
    candidateCount = 0;
    candidateSince = null;
  }

  return (observation, t) => {
    if (!Number.isFinite(t)) return null;

    const label = observation.label?.trim() || null;

    const admissible =
      observation.reliable &&
      label !== null &&
      !observation.anomaly;

    // Ignore duplicate timestamps and reset after a backward clock jump.
    if (lastTimestamp !== null && t <= lastTimestamp) {
      if (t === lastTimestamp) return null;

      current = null;
      initialized = false;
      unknownSince = null;
      resetCandidate();
      lastTimestamp = t;
      return null;
    }

    // Invalidate the confirmed state after a long interruption.
    if (
      lastTimestamp !== null &&
      t - lastTimestamp > MAX_GAP_MS
    ) {
      resetCandidate();
      unknownSince = null;
      lastTimestamp = t;

      if (current !== null) {
        const previous = current;
        current = null;

        return {
          previous,
          current: null,
          at: t,
        };
      }
    }

    lastTimestamp = t;

    // Unknown, unreliable, or anomalous observations cannot confirm a state.
    if (!admissible) {
      resetCandidate();

      if (!initialized || current === null) return null;

      if (unknownSince === null) {
        unknownSince = t;
      }

      if (t - unknownSince >= UNKNOWN_TIMEOUT_MS) {
        const previous = current;
        current = null;
        unknownSince = null;

        return {
          previous,
          current: null,
          at: t,
        };
      }

      return null;
    }

    unknownSince = null;

    // The first reliable observation establishes the initial state.
    if (!initialized) {
      current = label;
      initialized = true;
      resetCandidate();
      return null;
    }

    // Returning to the confirmed state cancels a pending transition.
    if (label === current) {
      resetCandidate();
      return null;
    }

    // Start or continue tracking a possible new state.
    if (candidate !== label) {
      candidate = label;
      candidateCount = 1;
      candidateSince = t;
      return null;
    }

    candidateCount++;

    const elapsed = t - (candidateSince ?? t);

    // Require enough consecutive observations and elapsed time.
    if (
      candidateCount < MIN_CONFIRMATIONS ||
      elapsed < MIN_CONFIRMATION_MS
    ) {
      return null;
    }

    // Confirm the transition exactly once.
    const previous = current;
    current = label;
    resetCandidate();

    return {
      previous,
      current,
      at: t,
    };
  };
}
