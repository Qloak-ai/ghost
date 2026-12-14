<p align="center"><img src=".github/preview.png" alt="ghost" width="100%"></p>

Ghost is Qloak's AI trading agent for Mac, Windows and Linux. It runs on your own computer, trades paper money by rules you set, and keeps your keys on your machine.

[qloak-ai.xyz](https://qloak-ai.xyz) · [X](https://x.com/qloakai) · [All repos](https://github.com/Qloak-ai) · [Docs](https://github.com/Qloak-ai/docs) · [Getting started](docs/GETTING-STARTED.md) · [Security](docs/SECURITY.md)

> **Coming soon.** There is no download yet: no installer is published, and
> no site or person will send you one. Until it ships you can read every line
> here and run it from source.

> **Paper money first.** Ghost trades paper money until you arm live trading
> with a typed phrase at your computer. On Elysium, the default chain, and on
> BNB Chain it is paper only. On Solana the paper results so far are losses,
> and live trading has never been run with real money. Read
> [the paper results](docs/TRADING.md#paper-results) first. Nothing here is
> financial advice.

## What it does

- Watches coins as they trade on fifteen chains, Elysium first, and shows them
  in a small desktop of its own.
- Trades by rules you choose (fourteen strategies, a hard stop, fee checks) on
  Solana and BNB Chain, on paper until you arm it.
- Files every closed trade with its reasons, so you can see why it did what it did.
- Talks with you by chat, by voice with a wake word, through your own
  Telegram bot, or from your phone. Anything risky waits for your yes.
- Uses your own model key: Anthropic or OpenRouter, added in the **Keys** app.

## When it ships

The installers will be named after the app and the machine, with no version
in the name:

| Your computer | File |
| --- | --- |
| Mac, Apple silicon | `Ghost-mac-arm64.zip` (or `.dmg`) |
| Mac, Intel | `Ghost-mac-x64.zip` (or `.dmg`) |
| Windows 10/11, x64 | `Ghost-win-x64.exe` (installer) or `Ghost-win-x64.zip` |
| Linux, x64 | `Ghost-linux-x86_64.AppImage` or `Ghost-linux-amd64.deb` |

They are not signed with a developer certificate yet, so the first start needs
one extra click (Mac: right-click, **Open**; Windows: **More info → Run anyway**).

## Run from source

You need [Node.js 24](https://nodejs.org) or newer and git. Works on macOS,
Windows and Linux.

```bash
git clone https://github.com/Qloak-ai/ghost
cd ghost
npm install
npm start
```

`npm start` builds the desktop, opens Ghost and starts the agent in the
background. Then open the **Keys** app and add an Anthropic or OpenRouter key
so the agent can talk. Everything else is optional;
[Getting started](docs/GETTING-STARTED.md) walks through the first hour.

Other commands:

```bash
npm run demo                # look around first: scripted data, no keys, no agent, nothing real
npm run daemon              # the agent only, no window (headless; stop it with Ctrl+C)
npm run agent -- status     # is the agent running, since when, which keys are set
npm run agent -- security   # the Security app's checks, in the terminal
npm run agent -- stop       # stop the background agent
npm test                    # the agent's test suite
npm run dist -w desktop     # build the installers yourself, into desktop/release/<version>/
```

The agent keeps running after you close the window, so the trader, your
Telegram bot and the phone link stay up. `npm run agent -- stop` shuts it down.

## Your keys stay on your machine

- Keys go into the system's secure store and nowhere else: the macOS
  Keychain, Windows DPAPI, or the Linux keyring (`secret-tool`; without one,
  a file sealed with a passphrase Ghost asks for at start). Never into files,
  the database, logs or prompts, and no call returns a key once it is stored.
- The agent opens no network ports. It only makes outgoing connections.
- Live trading, real launches and real vault transfers each need their own
  typed phrase at the computer. The agent cannot type them, and neither can
  Telegram, voice or a phone.
- The phone link is end-to-end encrypted: the relay passes messages on without
  being able to read them.
- The agent's shell runs in a sandbox with no network and no access to your
  keys, SSH folder, browser profiles or Ghost's own data.

Data lives in `~/Library/Application Support/Ghost` (Mac), `%APPDATA%\Ghost`
(Windows) or `~/.local/share/ghost` (Linux). Set `GHOST_HOME` to use
another folder. On the first start in that folder, Ghost looks beside it for
data an earlier install of this agent left (found by its own files, not by a
folder name) and copies it in: settings, memory, trades and keys. Nothing is
moved; the earlier folder stays exactly as it was, and Ghost tells you once
where the data came from. You can remove the earlier copy from that notice
later, with a typed phrase. [The security model](docs/SECURITY.md) lists every rule and
where it is enforced.

## What you get

| | |
| --- | --- |
| **Feed** | Trending coins, launchpad lanes, coin pages and search on fifteen chains, Elysium first. |
| **A rule-based trader** | On Solana (pump.fun) or BNB Chain (Four.meme, Flap), reading the chain itself. Fourteen strategies, a hard stop and fee checks. Paper first. |
| **Sim Lab** | Record the live feed to a tape and race every strategy on it. |
| **Memory and Brain** | Every closed trade filed with its reasons, drawn as a map you can walk. |
| **An agent you can talk to** | Chat, voice with a wake word, and Telegram. Risky actions wait for your approval. |
| **Qloak Vault** | Wallets from one recovery phrase, kept in the secure store. |
| **Phone remote** | Reach your agent from a phone through [qloak-ai.xyz/agent](https://qloak-ai.xyz/agent). |

The [app tour](docs/APPS.md) covers every app.

## Not done yet

- **Vault Mover is a beta and not live.** It plans moving exposed wallets
  into the Qloak Vault, one approved batch per chain, but it refuses to send
  until the vault is live on that chain.
- No trading engine on Elysium yet, and BNB Chain is paper only.
- No strategy has shown a repeatable edge. Paper results on Solana are losses.
- Live trading, real launches and vault transfers have only been tested
  against stand-ins.
- The Windows and Linux builds are made on a Mac and have not been run on a
  real Windows or Linux machine yet. Listening (voice input) is macOS only.
- Not released yet. When it is, the installers are unsigned and there are no
  automatic updates.

## What is in this repository

| Path | What |
| --- | --- |
| `core/` | The agent: model, memory, intel, trader, vault, launches, chat, Telegram, voice, phone link. Plain JavaScript, no build step. |
| `desktop/` | The desktop: Electron, React and TypeScript. |
| `shared/contract.ts` | Every call and event between the two, with types. |
| `docs/` | [Getting started](docs/GETTING-STARTED.md), [app tour](docs/APPS.md), [trading](docs/TRADING.md), [security](docs/SECURITY.md), [phone link](docs/REMOTE.md), [architecture](docs/CONTRACT.md). |
| `brand/` | The Q mark, chain, launchpad and venue logos. |
| `contracts/` | Placeholder interfaces for the EVM vault. Not deployed. |

## More

- Website, web terminal and phone remote: [qloak-ai.xyz](https://qloak-ai.xyz)
- Docs: [github.com/Qloak-ai/docs](https://github.com/Qloak-ai/docs)
- News: [x.com/qloakai](https://x.com/qloakai)

## License

All rights reserved; source available to read and run. No license to
redistribute or modify is granted yet.
