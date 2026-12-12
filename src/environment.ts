// The static build supplies a single-file fixture with no local services.
export const standalone = document.documentElement.hasAttribute("data-standalone");
export async function savedEvidence() {
  if (standalone) return JSON.parse(document.getElementById("savedEvidence")!.textContent!);
  const response = await fetch("/evidence", { signal: AbortSignal.timeout(5000) });
  if (!response.ok) throw Error("Saved evidence unavailable");
  return response.json();
}
