/**
 * paths.js — where Ghost keeps its state. Everything lives in one owner-only
 * directory; the daemon is reached through a Unix socket inside it (a named pipe on
 * Windows). There is no TCP listener anywhere in Ghost.
 *
 *   macOS    ~/Library/Application Support/Ghost
 *   Windows  %APPDATA%\Ghost
 *   Linux    $XDG_DATA_HOME/ghost, or ~/.local/share/ghost
 *
 * GHOST_HOME (or QLOAK_HOME) overrides all three. The desktop app imports
 * HOME and PATHS from here (@qloak/core/paths) so both always agree.
 */
import { homedir, tmpdir } from "node:os";
import path, { join } from "node:path";
import { mkdirSync, chmodSync } from "node:fs";
import { createHash } from "node:crypto";

// GHOST_HOME (what the tests and the scripts set) or QLOAK_HOME.
const OVERRIDE = process.env.GHOST_HOME || process.env.QLOAK_HOME;

/** The default data folder for a platform (no override). */
export function defaultHome({ platform = process.platform, env = process.env, home = homedir() } = {}) {
  if (platform === "darwin") return path.posix.join(home, "Library", "Application Support", "Ghost");
  if (platform === "win32") return path.win32.join(env.APPDATA || path.win32.join(home, "AppData", "Roaming"), "Ghost");
  const xdg = env.XDG_DATA_HOME && path.posix.isAbsolute(env.XDG_DATA_HOME) ? env.XDG_DATA_HOME : path.posix.join(home, ".local", "share");
  return path.posix.join(xdg, "ghost");
}

export const HOME = OVERRIDE || defaultHome();
const homeHash = (home) => createHash("sha256").update(home).digest("hex").slice(0, 12);

/**
 * Windows has no Unix sockets in its file system that every tool understands, so the daemon
 * listens on a named pipe, one per data folder: \\.\pipe\ghost-<hash of HOME>. The session
 * token in the data folder (readable only by this user) is still required on every connection.
 */
export function pipePath(home = HOME) {
  return "\\\\.\\pipe\\ghost-" + homeHash(home);
}

// sun_path is 104 bytes on macOS (108 on Linux). A long GHOST_HOME (tests in deep temp dirs)
// gets its socket in a short, hashed, owner-only temp directory instead.
export function socketPath(home = HOME, { platform = process.platform, mkdir = true } = {}) {
  if (platform === "win32") return pipePath(home);
  const direct = join(home, "ghost.sock");
  if (Buffer.byteLength(direct) <= 100) return direct;
  const dir = join(tmpdir().length < 40 ? tmpdir() : "/tmp", "ghost-" + homeHash(home));
  if (mkdir) {
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    chmodSync(dir, 0o700);
  }
  return join(dir, "s");
}

/** Is this socket path a Windows named pipe (no file, no chmod, nothing to unlink)? */
export const isPipe = (p) => /^\\\\[.?]\\pipe\\/i.test(String(p));

export const PATHS = {
  home: HOME,
  sock: socketPath(HOME),
  token: join(HOME, "token"),
  db: join(HOME, "ghost.db"),
  memory: join(HOME, "memory"),
  tapes: join(HOME, "tapes"),
  logs: join(HOME, "logs"),
  skills: join(HOME, "skills"),
  models: join(HOME, "models"),
  workspace: join(HOME, "workspace"),
};

export function ensureHome() {
  process.umask(0o077);
  for (const d of [PATHS.home, PATHS.memory, PATHS.tapes, PATHS.logs, PATHS.skills, PATHS.models, PATHS.workspace]) {
    mkdirSync(d, { recursive: true, mode: 0o700 });
  }
  try { chmodSync(PATHS.home, 0o700); } catch { /* Windows: the folder is the user's through its ACL */ }
  return PATHS;
}
