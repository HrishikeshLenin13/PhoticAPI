import { readFile } from "node:fs/promises";
// The offline artifact and local server must present exactly the same saved results.
export async function evidence() {
  const [historical, comparison, light, holdout, replay] = await Promise.all(
    ["STRESS", "RECOVERY", "LIGHT", "PHOTIC-LIGHT", "PHOTIC-REPLAY"].map(async (name) =>
      JSON.parse(await readFile("docs/" + name + ".json", "utf8")),
    ),
  );
  if ([historical, comparison, light, holdout, replay].some((r) => r.source !== "synthetic"))
    throw Error("Expected synthetic evidence");
  return { ...historical, phase4: comparison.phase4, light, holdout, replay };
}
