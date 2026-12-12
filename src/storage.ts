import type { Device } from "./types.js";
const db = new Promise<IDBDatabase>((resolve, reject) => {
  const open = indexedDB.open("statelens", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("profiles", { keyPath: "id" });
  open.onsuccess = () => resolve(open.result);
  open.onerror = () => reject(open.error);
});
export async function all(): Promise<Device[]> {
  const database = await db;
  return new Promise((resolve, reject) => {
    const req = database.transaction("profiles").objectStore("profiles").getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export async function save(d: Device, remove = false) {
  const database = await db;
  return new Promise<void>((resolve, reject) => {
    const tx = database.transaction("profiles", "readwrite");
    const store = tx.objectStore("profiles");
    if (remove) store.delete(d.id);
    else store.put(d);
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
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
