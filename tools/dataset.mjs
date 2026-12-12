import { readFile, writeFile } from "node:fs/promises";
import { extractTemporal, temporalEnabled } from "../dist/personal/temporal.js";

// Offline only. The participant is responsible for independently identifying recordings,
// adjudicating labels and assigning splits before running this command.
export function partitions(manifest) {
  const mapping = new Map(),
    splits = new Map();
  for (const { session, recording, split } of manifest) {
    if (
      typeof session !== "string" ||
      !session.trim() ||
      typeof recording !== "string" ||
      !recording.trim() ||
      !["train", "validation", "test"].includes(split) ||
      mapping.has(session)
    )
      throw Error("Invalid or duplicate session");
    if (splits.has(recording) && splits.get(recording) !== split) throw Error("Recording spans splits");
    mapping.set(session, recording);
    splits.set(recording, split);
  }
  return { mapping, splits };
}
// Explicitly adjudicated negative examples teach the interpreter to return null.
// Never infer this from a name such as "unknown", which could be a valid device label.
export function negatives(manifest, region) {
  const ids = new Set();
  for (const { session, split, unknownExamples = [] } of manifest) {
    if (!Array.isArray(unknownExamples)) throw Error("Expected a list of reviewed negatives");
    for (const id of unknownExamples) {
      const e = region.examples.find((x) => x.id === id && x.recording === session);
      if (split !== "train" || !e || e.held || ids.has(id)) throw Error("Invalid training negative");
      ids.add(id);
    }
  }
  return ids;
}
export function instruction(e, useTiming = false) {
  if (useTiming && !temporalEnabled) throw Error("Profile requires the participant timing module");
  const features = useTiming ? extractTemporal(e.samples) : null;
  const evidence = {
    conditions: e.conditions,
    source: e.source,
    features,
    sequence: e.samples.map((s) => [
      Math.round(s.t - e.samples[0].t),
      ...s.rgb.map(Math.round),
      Math.round(s.mean),
    ]),
  };
  return (
    "Return only JSON with key state from [elapsed_ms,red,green,blue,luma] samples. Use null for unknown. " +
    JSON.stringify(evidence)
  );
}
export function rows(profile, manifest, regionId) {
  const { mapping, splits } = partitions(manifest);
  if (profile.regions.length > 1 && !regionId) throw Error("Choose one region ID for this dataset");
  const result = [];
  for (const region of profile.regions) {
    if (regionId && region.id !== regionId) continue;
    const unknowns = negatives(manifest, region);
    for (const e of region.examples) {
      if (e.source === "synthetic") continue;
      const recording = mapping.get(e.recording);
      if (!recording) throw Error("Unassigned recording");
      if (splits.get(recording) !== "train") continue;
      if (e.held) throw Error("Held-out example assigned to training");
      if (!e.conditions.trim() || !e.label.trim() || !e.samples.length)
        throw Error("Review training labels and conditions");
      result.push({
        instruction: instruction(e, profile.timing),
        response: JSON.stringify({ state: unknowns.has(e.id) ? null : e.label }),
      });
    }
  }
  if (!result.length) throw Error("No eligible training rows");
  return result;
}
if (import.meta.main) {
  const [profile, manifest, dest, regionId] = process.argv.slice(2);
  if (!dest) throw Error("Expected profile.json manifest.json train.jsonl");
  const load = async (path) => JSON.parse(await readFile(path, "utf8"));
  const out = rows(await load(profile), await load(manifest), regionId);
  await writeFile(dest, out.map((row) => JSON.stringify(row)).join("\n") + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  console.log(out.length, "local training rows. No upload performed.");
}
