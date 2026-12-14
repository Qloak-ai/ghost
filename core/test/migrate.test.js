/**
 * The first run in a new data folder: an earlier install beside it is found by what it holds, copied (never
 * moved), and recorded for a one-time notice. Fresh install, earlier install found, a corrupt or partial
 * earlier folder, and both present.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, statSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { migrate, findEarlier, inspect, recordedWord, storeWord, readRecord, dismissNotice, removeEarlier, storeKind, DB_NAME } from "../src/migrate.js";

function root() { return mkdtempSync(join(tmpdir(), "mig-")); }

/** An earlier install as a first start leaves it, with a little data. */
function earlier(parent, name, { rows = 3, db = true, made = ["memory", "tapes", "skills", "workspace"], secrets = {}, word } = {}) {
  const dir = join(parent, name);
  mkdirSync(dir, { recursive: true });
  for (const d of made) mkdirSync(join(dir, d), { recursive: true });
  if (db) {
    const d = new DatabaseSync(join(dir, name.toLowerCase() + ".db"));
    d.exec("PRAGMA journal_mode = WAL; CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT)");
    for (let i = 0; i < rows; i++) d.prepare("INSERT INTO notes (body) VALUES (?)").run("note " + i);
    d.close();
  }
  writeFileSync(join(dir, "token"), "old-session-token");
  writeFileSync(join(dir, "memory", "m1.md"), "remember this");
  mkdirSync(join(dir, "desktop"), { recursive: true });
  writeFileSync(join(dir, "desktop", "Local State"), "{}");
  if (Object.keys(secrets).length || word) {
    mkdirSync(join(dir, "secrets"), { recursive: true });
    for (const [k, v] of Object.entries(secrets)) writeFileSync(join(dir, "secrets", k), v);
    if (word) writeFileSync(join(dir, "secrets", "word"), word + "\n");
  }
  return dir;
}

/** Every file under a folder with its bytes' hash: to prove the earlier folder was not touched. */
function snapshot(dir) {
  const out = {};
  const walk = (d) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      const s = statSync(p);
      if (s.isDirectory()) { out[relative(dir, p) + "/"] = "dir"; walk(p); }
      else out[relative(dir, p)] = createHash("sha256").update(readFileSync(p)).digest("hex") + ":" + s.mtimeMs;
    }
  };
  walk(dir);
  return out;
}

/** A keychain kept in memory: one map per store word, like items under a service prefix. */
function keychains({ failPut = new Set() } = {}) {
  const items = new Map();
  const backendFor = (word) => ({
    get: async (n) => items.get(word + "." + n) ?? null,
    put: async (n, v, { replace = true } = {}) => {
      if (failPut.has(word + "." + n)) return false;
      if (!replace && items.has(word + "." + n)) return false;
      items.set(word + "." + n, v); return true;
    },
    del: async (n) => { items.delete(word + "." + n); return true; },
  });
  return { items, backendFor };
}

const rowsIn = (file) => { const d = new DatabaseSync(file, { readOnly: true }); try { return d.prepare("SELECT count(*) AS n FROM notes").get().n; } finally { d.close(); } };

test("migrate: a fresh install (nothing beside it) starts empty and writes nothing", async () => {
  const p = root();
  mkdirSync(join(p, "SomeOtherApp"), { recursive: true });
  writeFileSync(join(p, "SomeOtherApp", "someotherapp.db"), "not a database");
  const home = join(p, "Ghost");
  const rec = await migrate({ home, kind: "file" });
  assert.equal(rec, null);
  assert.equal(existsSync(home), false, "the new folder is not even made");
  assert.equal(storeWord(home), "ghost", "a fresh install seals under its own word");
});

test("migrate: an earlier install is copied, never moved, and recorded for a one-time notice", async () => {
  const p = root();
  const old = earlier(p, "Earlier", { rows: 5, secrets: { "anthropic.enc": "sealed-a", ".salt": "salt", ".check": "check", backend: "file\n" } });
  const before = snapshot(old);
  const home = join(p, "Ghost");
  mkdirSync(join(home, "desktop"), { recursive: true }); // the desktop makes its own folder first
  assert.equal(findEarlier(home).length, 1);
  const rec = await migrate({ home, kind: storeKind(old, "linux"), now: () => 1234 });
  assert.ok(rec, "migrated");
  assert.equal(rec.from, old);
  assert.equal(rec.notice, "pending");
  assert.equal(rec.earlier, "kept");
  assert.equal(rowsIn(join(home, DB_NAME)), 5, "the database came over whole");
  assert.equal(readFileSync(join(home, "memory", "m1.md"), "utf8"), "remember this");
  assert.equal(readFileSync(join(home, "secrets", "anthropic.enc"), "utf8"), "sealed-a", "sealed files are copied as they are");
  assert.equal(readFileSync(join(home, "secrets", ".salt"), "utf8"), "salt");
  assert.equal(existsSync(join(home, "token")), false, "the session token is not copied");
  assert.equal(existsSync(join(home, "desktop", "Local State")), false, "window state is not copied");
  assert.equal(storeWord(home), "earlier", "sealed files keep opening under the word they were sealed with");
  assert.deepEqual(snapshot(old), before, "the earlier folder is exactly as it was");
  assert.equal(await migrate({ home, kind: "file" }), null, "it runs once");
  assert.equal(dismissNotice(home).notice, "seen");
  assert.equal(readRecord(home).notice, "seen");
});

test("migrate: keychain items are copied to this install's word; the earlier items stay", async () => {
  const p = root();
  earlier(p, "Earlier");
  const kc = keychains();
  await kc.backendFor("earlier").put("anthropic", "sk-1");
  await kc.backendFor("earlier").put("master_seed", "words words");
  const home = join(p, "Ghost");
  const rec = await migrate({ home, kind: "macos", backendFor: kc.backendFor, names: ["anthropic", "openrouter", "master_seed"] });
  assert.deepEqual(rec.store.copied.sort(), ["anthropic", "master_seed"]);
  assert.equal(kc.items.get("ghost.anthropic"), "sk-1");
  assert.equal(kc.items.get("ghost.master_seed"), "words words");
  assert.equal(kc.items.get("earlier.anthropic"), "sk-1", "copied, not moved");
  assert.equal(storeWord(home), "ghost");
  // removal only when asked: the folder and the earlier items go, this install's stay
  const old = rec.from;
  const done = await removeEarlier(home, { backendFor: kc.backendFor, names: ["anthropic", "openrouter", "master_seed"] });
  assert.equal(done.earlier, "removed");
  assert.equal(existsSync(old), false);
  assert.equal(kc.items.has("earlier.anthropic"), false);
  assert.equal(kc.items.get("ghost.anthropic"), "sk-1");
  await assert.rejects(removeEarlier(home), /no earlier folder/);
});

test("migrate: a keychain write that fails keeps this install on the earlier items", async () => {
  const p = root();
  earlier(p, "Earlier");
  const kc = keychains({ failPut: new Set(["ghost.master_seed"]) });
  await kc.backendFor("earlier").put("anthropic", "sk-1");
  await kc.backendFor("earlier").put("master_seed", "words");
  const home = join(p, "Ghost");
  const rec = await migrate({ home, kind: "secret-tool", backendFor: kc.backendFor, names: ["anthropic", "master_seed"] });
  assert.deepEqual(rec.store.failed, ["master_seed"]);
  assert.equal(storeWord(home), "earlier", "every secret stays readable");
  // removing the folder then leaves the earlier items alone (this install still reads them)
  await removeEarlier(home, { backendFor: kc.backendFor, names: ["anthropic", "master_seed"] });
  assert.equal(kc.items.get("earlier.master_seed"), "words");
});

test("migrate: the store word an earlier install recorded wins over its folder name", async () => {
  const p = root();
  const old = earlier(p, "Renamed", { word: "older" });
  assert.equal(recordedWord(old), "older");
  const kc = keychains();
  await kc.backendFor("older").put("anthropic", "sk-9");
  const home = join(p, "Ghost");
  const rec = await migrate({ home, kind: "macos", backendFor: kc.backendFor, names: ["anthropic"] });
  assert.equal(rec.store.earlierWord, "older");
  assert.equal(kc.items.get("ghost.anthropic"), "sk-9");
});

test("migrate: a corrupt or partial earlier folder is not an install and is left alone", async () => {
  const p = root();
  const bad = earlier(p, "Broken", { db: false });
  writeFileSync(join(bad, "broken.db"), "SQLite format 3\u0000 but then garbage, truncated");
  const half = earlier(p, "Half", { made: ["memory"] });
  const nodb = earlier(p, "Nodb", { db: false });
  const snaps = [bad, half, nodb].map(snapshot);
  assert.equal(inspect(half), null, "folders missing");
  assert.equal(inspect(nodb), null, "no database");
  const home = join(p, "Ghost");
  assert.equal(await migrate({ home, kind: "file" }), null);
  assert.equal(existsSync(join(home, DB_NAME)), false, "starts fresh");
  assert.equal(existsSync(home), false, "what was copied before the database failed its check is gone again");
  assert.deepEqual([bad, half, nodb].map(snapshot), snaps, "nothing was touched");
});

test("migrate: with both present, the new folder's own data wins and nothing is copied", async () => {
  const p = root();
  const old = earlier(p, "Earlier", { rows: 2 });
  const before = snapshot(old);
  const home = join(p, "Ghost");
  mkdirSync(home, { recursive: true });
  const d = new DatabaseSync(join(home, DB_NAME)); d.exec("CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT)"); d.close();
  assert.equal(await migrate({ home, kind: "file" }), null);
  assert.equal(rowsIn(join(home, DB_NAME)), 0, "this install's database is untouched");
  assert.equal(existsSync(join(home, "memory")), false, "nothing copied in");
  assert.equal(readRecord(home), null);
  assert.deepEqual(snapshot(old), before);
});

test("migrate: of two earlier installs the newest is used", async () => {
  const p = root();
  earlier(p, "Older", { rows: 1 });
  await new Promise((r) => setTimeout(r, 30));
  earlier(p, "Newer", { rows: 7 });
  const home = join(p, "Ghost");
  const rec = await migrate({ home, kind: "file" });
  assert.equal(rec.from, join(p, "Newer"));
  assert.equal(rowsIn(join(home, DB_NAME)), 7);
  rmSync(p, { recursive: true, force: true });
});
