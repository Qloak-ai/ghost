/**
 * @qloak/core — the public surface for anything that embeds Qloak.
 *
 *   import { connect } from "@qloak/core";          // talk to a running daemon
 *   import { startDaemon } from "@qloak/core";      // run one in this process (tests, tools)
 *
 * The daemon never listens on a network port: `connect` goes through the Unix
 * socket in the Qloak home folder and the token file next to it.
 */
export { connect } from "./client.js";
export { startDaemon, VERSION } from "./daemon.js";
export { PATHS, HOME, ensureHome } from "./paths.js";
export { RpcError } from "./rpc.js";
export { KEY_NAMES } from "./keychain.js";
