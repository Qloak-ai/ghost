/**
 * preload.ts — the only bridge between the sandboxed UI and the main process:
 *   window.ghost.call(method, params?)  → Promise<result>, rejects with {code, message}
 *   window.ghost.on(topicPrefix, fn)    → unsubscribe()
 *   window.ghost.status()               → {connected, daemon, demo, note?}
 *   window.ghost.openUrl(url)           → true when an https link was handed to the browser
 * Nothing else is exposed: no ipcRenderer, no Node, no generic send.
 */
import { contextBridge, ipcRenderer } from "electron";

type Evt = { event: string; data: unknown; ts: number; seq: number };
const listeners = new Map<number, { prefix: string; fn: (e: Evt) => void }>();
let nextId = 1;

ipcRenderer.on("qloak:evts", (_e, batch: Evt[]) => {
  if (!Array.isArray(batch)) return;
  for (const evt of batch) {
    if (!evt || typeof evt.event !== "string") continue;
    for (const l of listeners.values()) {
      if (l.prefix === "*" || evt.event.startsWith(l.prefix)) {
        try { l.fn(evt); } catch (err) { console.error("ghost.on listener", err); }
      }
    }
  }
});

contextBridge.exposeInMainWorld("ghost", {
  async call(method: string, params?: Record<string, unknown>) {
    const r = await ipcRenderer.invoke("qloak:call", String(method), params ?? {});
    if (r && r.ok) return r.result;
    throw { code: r?.error?.code || "E_INTERNAL", message: r?.error?.message || "call failed" };
  },
  on(prefix: string, fn: (e: Evt) => void) {
    if (typeof fn !== "function") throw new TypeError("listener must be a function");
    const id = nextId++;
    listeners.set(id, { prefix: String(prefix), fn });
    return () => { listeners.delete(id); };
  },
  status() {
    return ipcRenderer.invoke("qloak:status");
  },
  openUrl(url: string) {
    return ipcRenderer.invoke("qloak:open-url", String(url));
  },
});
