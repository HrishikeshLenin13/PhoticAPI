import type { Device, Observation, Source } from "./types.js";
export class Publisher {
  private readonly key = crypto.randomUUID();
  private readonly pending: { body: string; notify: boolean; changes: number }[] = [];
  private outstanding = 0;
  private active?: Promise<void>;
  private closed = false;
  private get headers() {
    return { "Content-Type": "application/json", "X-StateLens-Feed": this.key };
  }
  constructor(
    private device: Device,
    private preview: boolean,
    private onError: (reason: string) => void,
    private onReceipt: (failed: number) => void,
    private dispatch = () => "",
  ) {}
  send(events: Observation[], source: Source | null, monitoring: boolean) {
    if (this.closed) return;
    this.outstanding += events.filter((e) => e.event_type === "state.changed").length;
    const { id, name, category, rules, regions } = this.device;
    const metadata = regions.map(({ id, name, x, y, w, h, mode, unit, examples }) => ({
      id,
      name,
      x,
      y,
      w,
      h,
      mode,
      unit,
      labels: [...new Set(examples.filter((e) => !e.held).map((e) => e.label))],
    }));
    const actions = new Set(rules.filter((r) => r.action === "webhook").map((r) => r.id));
    // Serialize while source and metadata still correspond to this batch.
    for (let start = 0; start < Math.max(1, events.length); start += 48) {
      const slice = events.slice(start, start + 48);
      if (this.pending.length >= 16) {
        this.onError("Local sharing fell behind. Event history remains in this tab.");
        return;
      }
      const webhooks = this.preview
        ? []
        : slice.filter((e) => e.rule_id && actions.has(e.rule_id)).map((e) => e.id);
      this.pending.push({
        changes: slice.filter((e) => e.event_type === "state.changed").length,
        notify: !!webhooks.length,
        body: JSON.stringify({
          id,
          name,
          category,
          source,
          monitoring,
          regions: metadata,
          preview: this.preview,
          events: slice,
          webhooks,
        }),
      });
    }
    this.active ??= this.drain();
  }
  ready() {
    return this.active;
  }
  private async drain() {
    try {
      while (this.pending.length && !this.closed) {
        const { body, notify, changes } = this.pending.shift()!;
        const code = notify ? this.dispatch() : "";
        const response = await fetch("/sync", {
          method: "POST",
          headers: code ? { ...this.headers, "X-StateLens-Dispatch": code } : this.headers,
          body,
          redirect: "error",
          signal: AbortSignal.timeout(8500),
        });
        if (!response.ok) throw Error();
        const receipt = await response.json();
        this.outstanding -= changes;
        if (!this.closed) this.onReceipt(receipt.failed);
      }
    } catch {
      if (!this.closed)
        this.onError("Sharing stopped. Check the companion and retry after the previous feed expires.");
    } finally {
      this.active = undefined;
    }
  }
  async readPreview() {
    if (!this.preview || this.closed) throw Error();
    const path = "/devices/" + this.device.id + "/events?limit=1";
    const response = await fetch(path, { headers: this.headers, signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw Error();
    const [event] = await response.json();
    return { event: event as Observation | undefined, path, status: response.status };
  }
  close() {
    if (this.closed) return 0;
    this.closed = true;
    this.pending.length = 0;
    void fetch("/sync", {
      method: "POST",
      headers: this.headers,
      body: JSON.stringify({ id: this.device.id, remove: true }),
      keepalive: true,
    }).catch(() => {});
    return this.outstanding;
  }
}
