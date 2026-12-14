/**
 * migrate.js — the first run in a new data folder: bring over what an earlier install of this agent left
 * in a sibling data folder, by copying, never by moving.
 *
 * The data folder lives in the platform's data directory (paths.js). An earlier install is found by what it
 * holds, not by its name: a sibling folder D of the data folder is one when
 *
 *   - D/<lower-case name of D>.db is a SQLite database (a copy of it must open and pass its check), and
 *   - D has the folders every install makes on its first start (memory, tapes, skills, workspace).
 *
 * Anything less (a missing or unreadable database, folders missing) is not an install and is left alone.
 *
 * What happens, once, when the new folder has no database of its own yet:
 *
 *   1. The database is copied with SQLite's VACUUM INTO (a consistent copy, even of a database in WAL
 *      mode), to ghost.db. The other files and folders are copied as they are; an existing file in the new
 *      folder is never replaced. The session token, sockets and the desktop's window state are not copied.
 *   2. Secrets. Every install records the word its secret store uses in secrets/word. A folder without that
 *      record used its own folder name, in lower case. That word is read from the earlier folder:
 *        - macOS Keychain and the Linux keyring keep secrets outside the folder: each known secret is read
 *          under the earlier word and written under this install's word (a create: nothing is replaced).
 *          The earlier items stay. If any read or write fails, this install keeps using the earlier word,
 *          so nothing is out of reach, and says so.
 *        - The Windows (DPAPI) and passphrase file stores keep sealed files inside the folder, bound to the
 *          word they were sealed under. The files were copied in step 1; secrets/word in the new folder
 *          records the earlier word so they still open.
 *   3. migration.json in the new folder records where the data came from and what was done. The desktop
 *      shows a one-time notice from it; the owner can remove the earlier folder from there later
 *      (sys.migration.removeEarlier). Nothing is ever removed without that.
 *
 * Any failure before step 3 removes what this run copied into the new folder (and, for the keychain, the
 * items it wrote) and starts fresh; the earlier folder is never written to.
 */
import path from "node:path";
import { existsSync, readdirSync, statSync, readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, renameSync, lstatSync, chmodSync, copyFileSync, openSync, readSync, closeSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

export const DB_NAME = "ghost.db";
export const STORE_WORD = "ghost";
export const RECORD = "migration.json";
/** Folders every install makes on its first start (paths.js ensureHome). */
const MADE = ["memory", "tapes", "skills", "workspace"];
/** Never copied: per-run or per-window state. */
const SKIP = new Set(["token", "desktop", "desktop-shot"]);
const WORD = /^[a-z0-9][a-z0-9_-]{0,39}$/;

const isDir = (p) => { try { return statSync(p).isDirectory(); } catch { return false; } };
const isFile = (p) => { try { return statSync(p).isFile(); } catch { return false; } };

/** Does this file start like a SQLite database? (Read only: opening it with SQLite could write beside it.) */
export function looksLikeDb(file) {
  try {
    const fd = openSync(file, "r");
    try {
      const b = Buffer.alloc(100);
      if (readSync(fd, b, 0, 100, 0) < 100) return false;
      if (b.subarray(0, 16).toString("latin1") !== "SQLite format 3\u0000") return false;
      const page = b.readUInt16BE(16) === 1 ? 65536 : b.readUInt16BE(16);
      return page >= 512 && (page & (page - 1)) === 0;
    } finally { closeSync(fd); }
  } catch { return false; }
}

/**
 * A consistent copy of a database at `file` into `dest`, without writing next to `file`: the database and
 * its WAL are copied byte for byte into `stage` first, and SQLite works on that copy only. Throws when the
 * copy does not open or fails its integrity check.
 */
function copyDb(file, stage, dest) {
  mkdirSync(stage, { recursive: true, mode: 0o700 });
  const base = path.join(stage, "copy.db");
  copyFileSync(file, base);
  if (isFile(file + "-wal")) copyFileSync(file + "-wal", base + "-wal");
  const db = new DatabaseSync(base);
  try {
    const ok = db.prepare("PRAGMA quick_check").get();
    if (!ok || Object.values(ok)[0] !== "ok") throw new Error("the database does not pass its check");
    db.exec(`VACUUM INTO '${dest.replace(/'/g, "''")}'`);
  } finally { db.close(); rmSync(stage, { recursive: true, force: true }); }
}

/** The word a store in `home` was sealed under: its secrets/word record, else the folder's own name in lower case. */
export function recordedWord(home) {
  try {
    const w = readFileSync(path.join(home, "secrets", "word"), "utf8").trim();
    if (WORD.test(w)) return w;
  } catch { /* no record */ }
  const w = path.basename(home).toLowerCase();
  return WORD.test(w) ? w : null;
}

/** Write the store word of `home` (made once; never changed afterwards except by a migration). */
export function writeWord(home, word) {
  if (!WORD.test(word)) throw new Error("bad store word");
  const dir = path.join(home, "secrets");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  writeFileSync(path.join(dir, "word"), word + "\n", { mode: 0o600 });
}

/** The store word this install uses: secrets/word in its folder, else STORE_WORD. */
export function storeWord(home) {
  try {
    const w = readFileSync(path.join(home, "secrets", "word"), "utf8").trim();
    if (WORD.test(w)) return w;
  } catch { /* fresh */ }
  return STORE_WORD;
}

/** Is `dir` an earlier install of this agent? → { dir, db, word, at } | null */
export function inspect(dir) {
  const stem = path.basename(dir).toLowerCase();
  if (!WORD.test(stem)) return null;
  const db = path.join(dir, stem + ".db");
  if (!isFile(db)) return null;
  if (!MADE.every((d) => isDir(path.join(dir, d)))) return null;
  if (!looksLikeDb(db)) return null;
  const word = recordedWord(dir);
  if (!word) return null;
  let at = 0;
  try { at = statSync(db).mtimeMs; } catch { /* */ }
  return { dir, db, word, at };
}

/** Earlier installs beside `home`, newest first. */
export function findEarlier(home) {
  const parent = path.dirname(home);
  const self = path.basename(home);
  let names = [];
  try { names = readdirSync(parent, { withFileTypes: true }).filter((d) => d.isDirectory() && !d.isSymbolicLink()).map((d) => d.name); } catch { return []; }
  const out = [];
  for (const n of names) {
    if (n === self || n.toLowerCase() === self.toLowerCase()) continue;
    const found = inspect(path.join(parent, n));
    if (found) out.push(found);
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Does the new folder already hold an install (its database, or an earlier migration's record)? */
export function hasOwnData(home) {
  return isFile(path.join(home, DB_NAME)) || isFile(path.join(home, RECORD));
}

export function readRecord(home) {
  try { return JSON.parse(readFileSync(path.join(home, RECORD), "utf8")); } catch { return null; }
}

function saveRecord(home, rec) {
  const tmp = path.join(home, RECORD + ".part");
  writeFileSync(tmp, JSON.stringify(rec, null, 2) + "\n", { mode: 0o600 });
  renameSync(tmp, path.join(home, RECORD));
}

/** Copy the files of `from` into `to`; never replaces a file, skips SKIP, sockets and the database. → paths made */
function copyFiles(from, to, dbName) {
  const made = [];
  for (const name of readdirSync(from)) {
    if (SKIP.has(name) || name === dbName || name === dbName + "-wal" || name === dbName + "-shm" || name === "secrets") continue;
    const src = path.join(from, name);
    const st = lstatSync(src);
    if (st.isSocket() || st.isSymbolicLink() || st.isFIFO()) continue;
    if (/\.sock$/.test(name)) continue;
    const dest = path.join(to, name);
    if (existsSync(dest)) continue;
    cpSync(src, dest, { recursive: true, force: false, errorOnExist: false, preserveTimestamps: true, filter: (s) => { try { const t = lstatSync(s); return !t.isSocket() && !t.isFIFO() && !t.isSymbolicLink(); } catch { return false; } } });
    made.push(dest);
  }
  return made;
}

/** The secrets folder: copied file by file, never replacing one, without the old store word record. */
function copySecrets(from, to, { marks = true } = {}) {
  const src = path.join(from, "secrets");
  if (!isDir(src)) return [];
  const dir = path.join(to, "secrets");
  const madeDir = !existsSync(dir);
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const made = madeDir ? [dir] : [];
  for (const name of readdirSync(src)) {
    if (name === "word") continue;
    if (!marks && name.endsWith(".stored")) continue; // keyring markers: written again by each copied item
    const s = path.join(src, name);
    if (!isFile(s)) continue;
    const d = path.join(dir, name);
    if (existsSync(d)) continue;
    cpSync(s, d, { force: false, errorOnExist: false, preserveTimestamps: true });
    try { chmodSync(d, 0o600); } catch { /* Windows */ }
    if (!madeDir) made.push(d);
  }
  return made;
}

/**
 * Copy the keychain items the earlier install kept, from its word to this install's word.
 * `backendFor(word)` gives a secret-store backend for a word; `names` are the stored item names.
 * → { copied: [], failed: [] }. Never replaces an item; the earlier items stay.
 */
export async function copyKeychain({ backendFor, from, to, names }) {
  const old = backendFor(from), now = backendFor(to);
  const copied = [], failed = [], present = [];
  for (const n of names) {
    let v = null;
    try { v = await old.get(n); } catch { failed.push(n); continue; }
    if (!v) continue;
    present.push(n);
    let have = null;
    try { have = await now.get(n); } catch { /* */ }
    if (have === v) { copied.push(n); continue; }
    if (have) { failed.push(n); continue; } // something else is there already: keep both, change nothing
    let ok = false;
    try { ok = await now.put(n, v, { replace: false }); } catch { ok = false; }
    if (ok) copied.push(n); else failed.push(n);
  }
  return { copied, failed, present };
}

/**
 * Run the one-time migration into `home`.
 *   kind      the secret store kind the earlier install used: "macos" | "secret-tool" | "windows" | "file",
 *             or a function of the earlier folder that returns it (storeKind)
 *   backendFor(word, kind) → a backend of that kind for a word (only used for macos and secret-tool)
 *   names     the stored item names to copy (keychain.js STORED_NAMES)
 * → the record written, or null when there was nothing to do.
 */
export async function migrate({ home, kind, backendFor, names = [], now = Date.now, log = () => {} }) {
  if (hasOwnData(home)) return null;
  for (const found of findEarlier(home)) {
    const k = typeof kind === "function" ? kind(found.dir) : kind;
    const rec = await migrateFrom({ home, found, kind: k, backendFor: backendFor && ((word) => backendFor(word, k)), names, now, log });
    if (rec) return rec;
  }
  return null;
}

async function migrateFrom({ home, found, kind, backendFor, names, now, log }) {
  const fresh = !existsSync(home);
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const made = [];
  let keychain = null;
  try {
    // 1. the database, as one consistent copy, then the rest
    const part = path.join(home, DB_NAME + ".part");
    rmSync(part, { force: true });
    made.push(part);
    copyDb(found.db, path.join(home, ".migrate-stage"), part);
    made.push(...copyFiles(found.dir, home, path.basename(found.db)));
    made.push(...copySecrets(found.dir, home, { marks: kind !== "secret-tool" }));
    // 2. secrets
    let word = STORE_WORD;
    if (kind === "macos" || kind === "secret-tool") {
      keychain = await copyKeychain({ backendFor, from: found.word, to: STORE_WORD, names });
      if (keychain.failed.length) {
        word = found.word; // keep reading where the secrets are
        if (kind === "secret-tool") made.push(...copySecrets(found.dir, home)); // with their markers
      }
    } else {
      word = found.word; // sealed files were copied as they are and open only under their own word
    }
    writeWord(home, word);
    renameSync(part, path.join(home, DB_NAME));
    made.splice(made.indexOf(part), 1, path.join(home, DB_NAME));
    try { chmodSync(path.join(home, DB_NAME), 0o600); } catch { /* */ }
    // 3. the record
    const rec = {
      v: 1,
      at: now(),
      from: found.dir,
      store: { kind: kind || null, word, earlierWord: found.word, copied: keychain?.copied || [], failed: keychain?.failed || [] },
      notice: "pending",
      earlier: "kept",
    };
    saveRecord(home, rec);
    log(`copied the data of an earlier install from ${found.dir}; the earlier folder is kept`);
    return rec;
  } catch (e) {
    for (const p of made.reverse()) { try { rmSync(p, { recursive: true, force: true }); } catch { /* */ } }
    try { rmSync(path.join(home, "secrets", "word"), { force: true }); } catch { /* */ }
    if (fresh) { try { rmSync(home, { recursive: true, force: true }); } catch { /* */ } }
    if (keychain?.copied?.length && backendFor) {
      const now = backendFor(STORE_WORD);
      for (const n of keychain.copied) { try { await now.del(n); } catch { /* */ } }
    }
    log(`could not copy the earlier install from ${found.dir} (${e?.message || e}); starting fresh, the earlier folder is untouched`);
    return null;
  }
}

/** The kind of secret store an earlier install in `dir` used on this platform. */
export function storeKind(dir, platform = process.platform) {
  if (platform === "darwin") return "macos";
  if (platform === "win32") return "windows";
  try {
    const id = readFileSync(path.join(dir, "secrets", "backend"), "utf8").trim();
    if (id === "secret-tool" || id === "file") return id;
  } catch { /* */ }
  return "file";
}

/** The owner saw the notice. */
export function dismissNotice(home) {
  const rec = readRecord(home);
  if (!rec) return null;
  rec.notice = "seen";
  saveRecord(home, rec);
  return rec;
}

/**
 * Remove the earlier folder, only when the owner asks, only the folder the record names, and only while it
 * still looks like an install. Keychain items under the earlier word are removed too when this install no
 * longer reads them (`backendFor` and `names` given).
 */
export async function removeEarlier(home, { backendFor, names = [] } = {}) {
  const rec = readRecord(home);
  if (!rec?.from || rec.earlier !== "kept") throw new Error("there is no earlier folder to remove");
  if (path.resolve(rec.from) === path.resolve(home) || path.dirname(path.resolve(rec.from)) !== path.dirname(path.resolve(home))) throw new Error("the recorded folder is not beside this one");
  if (!inspect(rec.from)) { rec.earlier = "gone"; saveRecord(home, rec); return rec; }
  const word = rec.store?.word;
  const earlierWord = rec.store?.earlierWord;
  if (backendFor && earlierWord && word && word !== earlierWord && (rec.store.kind === "macos" || rec.store.kind === "secret-tool")) {
    const old = backendFor(earlierWord);
    for (const n of names) { try { await old.del(n); } catch { /* */ } }
  }
  rmSync(rec.from, { recursive: true, force: true });
  rec.earlier = "removed";
  rec.removedAt = Date.now();
  saveRecord(home, rec);
  return rec;
}
