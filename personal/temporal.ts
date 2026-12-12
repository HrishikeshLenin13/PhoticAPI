import type { Sample, Temporal } from "../src/types.js";
/** Human-owned. See docs/BUILD_YOUR_CORE.md. Return null to abstain during warmup. */
export const temporalEnabled: boolean = false;
export function extractTemporal(_window: readonly Sample[]): Temporal | null {
  return null;
}
