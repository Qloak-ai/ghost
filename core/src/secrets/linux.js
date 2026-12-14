/**
 * secrets/linux.js — secrets in the desktop keyring on Linux (GNOME Keyring, KWallet's Secret
 * Service, KeePassXC…), through libsecret's `secret-tool`. Attributes service=<word>.<name>
 * account=<word>, the same names the Mac Keychain uses (the word: secrets/word, "ghost" for a new install).
 *
 * `secret-tool store` reads the secret from stdin, so it never appears in a process argument.
 *
 * `secret-tool store` always replaces, and a locked keyring answers a lookup exactly like an empty
 * one. So a create (replace: false) refuses when the keyring has the item, and also when a marker
 * file says Ghost ever stored that name (secrets/<name>.stored, no secret in it): a recovery
 * phrase is never replaced just because the keyring was locked at the moment of the check.
 *
 * Tests may stand a fake secret-tool in (QLOAK_TEST_SECRET_TOOL_BIN), only under the test runner.
 */
import { execFile, spawn } from "node:child_process";
import { join } from "node:path";
import { createBlobs } from "./blobs.js";
import { which } from "../platform.js";

export function secretToolBin(env = process.env) {
  return (env.NODE_TEST_CONTEXT && env.QLOAK_TEST_SECRET_TOOL_BIN) || which("secret-tool", { env });
}

const attrs = (name, word) => ["service", word + "." + name, "account", word];

function run(bin, args, input) {
  return new Promise((resolve) => {
    let child;
    try {
      child = execFile(bin, args, { timeout: 15_000, maxBuffer: 1 << 20 }, (err, stdout) => resolve({ ok: !err, out: String(stdout || "") }));
    } catch { return resolve({ ok: false, out: "" }); }
    child.stdin?.on("error", () => {});
    if (input !== undefined) child.stdin?.end(input); else child.stdin?.end();
  });
}

/** Store with the value on stdin. → true when secret-tool said yes. */
function store(bin, name, value, word) {
  return new Promise((resolve) => {
    let child;
    try { child = spawn(bin, ["store", "--label=Ghost " + name, ...attrs(name, word)], { stdio: ["pipe", "ignore", "ignore"] }); }
    catch { return resolve(false); }
    const timer = setTimeout(() => { try { child.kill(); } catch { /* */ } }, 60_000); // a keyring may ask to be unlocked
    child.on("error", () => { clearTimeout(timer); resolve(false); });
    child.on("close", (code) => { clearTimeout(timer); resolve(code === 0); });
    child.stdin.on("error", () => {});
    child.stdin.end(String(value));
  });
}

/**
 * Does secret-tool work here (a Secret Service is running and answers)? Stores, reads back and
 * clears one harmless probe item.
 */
export async function secretToolWorks(bin = secretToolBin()) {
  if (!bin) return false;
  if (!(await store(bin, "probe", "ok", "ghost"))) return false;
  const r = await run(bin, ["lookup", ...attrs("probe", "ghost")]);
  await run(bin, ["clear", ...attrs("probe", "ghost")]);
  return r.ok && r.out.replace(/\n$/, "") === "ok";
}

export function createSecretToolBackend({ home, bin = secretToolBin(), word = "ghost" }) {
  if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(word)) throw new Error("bad store word");
  const marks = createBlobs(join(home, "secrets"), ".stored");
  const mark = (name) => { try { marks.write(name, "1\n", { replace: false }); } catch { /* best effort */ } };
  async function get(name) {
    if (!bin) return null;
    const r = await run(bin, ["lookup", ...attrs(name, word)]);
    const v = r.ok ? r.out.replace(/\n$/, "") : "";
    return v || null;
  }
  return {
    id: "secret-tool",
    label: "system keyring (Secret Service)",
    store: "the system keyring",
    get,
    async put(name, value, { replace = true } = {}) {
      if (!bin) return false;
      if (!replace) {
        if (marks.exists(name)) return false;
        if (await get(name)) { mark(name); return false; }
      }
      const ok = await store(bin, name, value, word);
      if (ok) mark(name);
      return ok;
    },
    async del(name) {
      if (bin) await run(bin, ["clear", ...attrs(name, word)]);
      marks.del(name);
      return true;
    },
    exists: async (name) => marks.exists(name) || !!(await (bin ? run(bin, ["lookup", ...attrs(name, word)]) : { ok: false })).ok,
    status: () => (bin ? { ok: true } : { ok: false, reason: "secret-tool is not installed" }),
  };
}
