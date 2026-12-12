import { restoreStored } from "./profiles.js";
import type { Device, Observation } from "./types.js";

const db = new Promise<IDBDatabase>((resolve, reject) => {
  const open = indexedDB.open("statelens", 2);
  open.onupgradeneeded = () => {
    if (!open.result.objectStoreNames.contains("profiles"))
      open.result.createObjectStore("profiles", { keyPath: "id" });
    open.result.createObjectStore("history");
  };
  open.onblocked = () => reject(Error("Close older StateLens windows and reload."));
  open.onsuccess = () => {
    open.result.onversionchange = () => open.result.close();
    resolve(open.result);
  };
  open.onerror = () => reject(open.error);
});
export async function all(onInvalid?: () => void): Promise<Device[]> {
  const database = await db;
  return new Promise((resolve, reject) => {
    const tx = database.transaction(["profiles", "history"]);
    const profiles = tx.objectStore("profiles").getAll();
    const history = tx.objectStore("history").getAll();
    tx.onabort = () => reject(tx.error);
    tx.oncomplete = () => {
      const grouped = new Map<string, Observation[]>(),
        devices = [];
      for (const event of history.result) {
        if (!event || typeof event.device_id !== "string") continue;
        const list = grouped.get(event.device_id) ?? [];
        list.push(event);
        grouped.set(event.device_id, list);
      }
      for (const raw of profiles.result) {
        try {
          // Version 1 kept history inline. Its first write migrates atomically.
          raw.events = grouped.get(raw.id)?.reverse() ?? raw.events;
          devices.push(restoreStored(raw));
        } catch {
          onInvalid?.();
        }
      }
      resolve(devices);
    };
  });
}

// Each transaction writes the profile and the new events together. A fresh
// object or a cleared log starts a new sequence without reusing stale offsets.
const cursors = new WeakMap<Device, { head: string; next: number }>();
const pending = new WeakMap<Device, Promise<void>>();
export function save(d: Device, remove = false) {
  const work = (pending.get(d) ?? Promise.resolve())
    .catch(() => {})
    .then(async () => {
      const database = await db;
      await new Promise<void>((resolve, reject) => {
        const tx = database.transaction(["profiles", "history"], "readwrite");
        const profiles = tx.objectStore("profiles"),
          history = tx.objectStore("history");
        const cursor = cursors.get(d);
        const added = cursor ? d.events.findIndex((e) => e.id === cursor.head) : -1;
        let next = cursor?.next ?? 0;
        if (remove || added < 0) {
          history.delete(IDBKeyRange.bound([d.id, 0], [d.id, Number.MAX_SAFE_INTEGER]));
          next = 0;
        }
        if (remove) profiles.delete(d.id);
        else {
          profiles.put({ ...d, events: [] });
          for (let i = (added < 0 ? d.events.length : added) - 1; i >= 0; i--)
            history.put(d.events[i], [d.id, next++]);
          if (next > 2000) history.delete(IDBKeyRange.bound([d.id, 0], [d.id, next - 2001]));
        }
        const head = d.events[0]?.id;
        tx.oncomplete = () => {
          if (!remove && head) cursors.set(d, { head, next });
          else cursors.delete(d);
          resolve();
        };
        tx.onabort = () => reject(tx.error);
      });
    });
  pending.set(d, work);
  return work;
}
// Avoid two local studios overwriting a profile with independent snapshots.
export async function exclusive(id: string): Promise<(() => void) | null> {
  if (!navigator.locks) return () => {};
  return new Promise((resolve, reject) => {
    // Another window may still be releasing this profile during a route change.
    // Queue briefly, but never grant a second writer or block navigation indefinitely.
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 400);
    void navigator.locks
      .request("statelens-profile-" + id, { signal: controller.signal }, async () => {
        clearTimeout(timer);
        await new Promise<void>((release) => resolve(release));
      })
      .catch((error: unknown) => {
        clearTimeout(timer);
        if (controller.signal.aborted) resolve(null);
        else reject(error);
      });
  });
}
