/**
 * EarlierNotice.tsx — shown once after the first run copied the data of an earlier install (core/src/migrate.js).
 * The earlier folder is kept; the owner can close the notice or remove that folder (a typed phrase).
 */
import { useEffect, useState } from "react";
import type { MigrationInfo } from "../../../../shared/contract.ts";
import { call, errMsg } from "../lib/bridge.ts";
import { TypedConfirm } from "../ui/Guard.tsx";

const PHRASE = "REMOVE EARLIER COPY";

export function EarlierNotice() {
  const [m, setM] = useState<MigrationInfo | null>(null);
  const [asking, setAsking] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => { call("sys.migration.status").then(setM).catch(() => setM(null)); }, []);
  if (!m?.copied || m.notice !== "pending") return null;
  const close = () => call("sys.migration.dismiss").then(setM).catch((e) => setErr(errMsg(e)));
  return (
    <div className="earlier-notice" role="status">
      <div className="earlier-text">
        <b>Your data is here.</b> Ghost copied your settings, memory, trades and keys from an earlier install
        in <span className="mono">{m.from}</span>. That folder was not changed and is still there.
        {m.store?.failed?.length ? <> Some keys stay where they were and are read from there: {m.store.failed.join(", ")}.</> : null}
        {err ? <span className="neg"> {err}</span> : null}
      </div>
      <div className="earlier-actions">
        <button className="btn sm" onClick={close}>OK</button>
        <button className="btn sm ghost" onClick={() => setAsking(true)}>Remove the earlier copy…</button>
      </div>
      {asking ? (
        <TypedConfirm phrase={PHRASE} title="Remove the earlier copy" action="Remove" onCancel={() => setAsking(false)}
          onConfirm={async () => { try { setM(await call("sys.migration.removeEarlier", { confirm: PHRASE })); setAsking(false); } catch (e) { setErr(errMsg(e)); setAsking(false); } }}>
          This deletes the folder the data was copied from, and its keychain items when Ghost no longer reads them. Ghost's own copy stays.
        </TypedConfirm>
      ) : null}
    </div>
  );
}
