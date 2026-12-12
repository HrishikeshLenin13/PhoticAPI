import { readFile, writeFile } from "node:fs/promises";
// Expose identifiers for review. All grouping and evaluation choices belong to the participant.
export function inventory(profile) {
  return profile.regions.map((r) => ({
    region: r.id,
    name: r.name,
    mode: r.mode,
    examples: r.examples.map((e) => ({
      session: e.recording,
      example: e.id,
      source: e.source,
      held: e.held === true,
      label: e.label,
      conditions: e.conditions,
      created: e.created,
      frames: e.samples.length,
      firstMs: e.samples[0].t,
      lastMs: e.samples.at(-1).t,
    })),
  }));
}
if (import.meta.main) {
  const [source, dest] = process.argv.slice(2);
  if (!dest) throw Error("Expected profile.json inventory.json");
  await writeFile(dest, JSON.stringify(inventory(JSON.parse(await readFile(source, "utf8"))), null, 2), {
    flag: "wx",
    mode: 0o600,
  });
  console.log("Saved local review index. No labels, partitions or trials assigned.");
}
