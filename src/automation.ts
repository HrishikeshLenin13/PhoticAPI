import type { Rule, Observation } from "./types.js";
import { fires } from "./model.js";
export class RuleClock {
  private holds = new Map<string, { since: number; last: number }>();
  reset() {
    this.holds.clear();
  }
  check(rule: Rule, event: Observation, now: number, peer?: Observation) {
    if (event.region_id !== rule.region || !rule.enabled || event.event_type === "rule.fired")
      return false;
    if (
      rule.peer &&
      (!peer ||
        peer.device_id !== rule.peer.device ||
        peer.region_id !== rule.peer.region ||
        peer.event_type !== "signal.observed" ||
        !peer.match.reliable ||
        peer.match.label !== rule.peer.label ||
        now - Date.parse(peer.timestamp) > 3000 ||
        Date.parse(peer.timestamp) > now)
    ) {
      this.holds.delete(rule.id);
      return false;
    }
    if (!rule.hold) return fires(rule, event, now);
    if (event.event_type !== "signal.observed") return false;
    if (!fires({ ...rule, last: 0, cooldown: 0 }, event, now)) {
      this.holds.delete(rule.id);
      return false;
    }
    const prev = this.holds.get(rule.id);
    const since = prev && now - prev.last < 2200 ? prev.since : now;
    this.holds.set(rule.id, { since, last: now });
    return now - since >= rule.hold * 1000 && fires(rule, event, now);
  }
}
