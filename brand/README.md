# Brand kit

Ghost is the Qloak trading agent for macOS, Windows and Linux. The app and its icons carry the Qloak Q mark.

## What's here

| Folder | What |
| --- | --- |
| `qloak/` | The Q mark: `mark.svg` (one colour, `currentColor`), `mark-color.svg` (night) and `mark-color-day.svg` (day) with the one lit arc, the lockups `lockup-starlight.svg` (on dark) and `lockup-ink.svg` (on light), the full-bleed app tile `icon-1024.png`, and the marks as 256 px PNG. |
| `chains/` | Logos for all 15 chains as square 256 px PNG, plus SVG where the source is one (Base). |
| `venues/`, `launchpads/` | Logos for the trading venues and launchpads, as square 256 px PNG. |

The app's own copies live in `desktop/assets`: `ghost.icns` (macOS, on Apple's icon grid), `ghost.ico` (Windows, 16 to 256 px), `icons/<n>x<n>.png` (Linux, 16 to 1024 px), `app-icon-1024.png`, the tray images and the day and night marks.

The chain, venue and launchpad logos belong to their owners. They come unchanged from the website's `public/brand` folder, only fitted into a square. Sources smaller than 256 px are scaled up and look soft at full size: Solana is 96 px; MegaETH, Monad, Stable, Tron, X Layer and every venue and launchpad logo are 128 px. Use them only to name the chain or venue, at its colours and shape. Never redraw, recolour or combine them with our marks.

## The mark

- **The Q** is a ring cut into eight equal arcs with a square-cut tail. One arc is lit in violet: the next key. Draw it in one flat colour with only that arc lit; never add shadows, gradients or outlines.
- In the app the mark sits on the dark tile (the app icon, the agent's orb) or stands alone on the desk (`desktop/src/renderer/ui/kit.tsx`, `Mark`).
- **The small sign** is a 2 x 2 block of key cells with one cell lit. It is the bullet, the live marker and the loader in the app (`kit.tsx`, `Seed`).

## Colours (from the website's `tokens.css`)

| Role | Day | Night | Token |
| --- | --- | --- | --- |
| Ground (concrete) | `#eceeed` | `#0b0e0d` | `--el-ground` |
| Raised (bars, table heads) | `#f5f6f6` | `#111514` | `--el-raised` |
| Panel | `#ffffff` | `#141918` | `--el-panel` |
| Ink | `#0d1211` | `#e8eceb` | `--el-ink` |
| Ink 2 / Ink 3 | `#3a4341` / `#59625f` | `#b2bbb9` / `#8a9492` | `--el-ink-2`, `--el-ink-3` |
| Rules | ink at 9 / 15 / 26 % | ink at 8 / 14 / 24 % | `--el-rule`, `-2`, `-3` |
| **Vault light** (next action only) | `#19c2a8`, text `#0a6c5f` | `#3fe3c9` | `--el-gold`, `--el-gold-ink` |
| Up / buy | `#1f8f4e`, text `#156e3d` | `#3fcf7f` | `--el-chlorophyll` |
| Down / sell | `#d23b2c`, text `#ad291c` | `#f2604f` | `--el-vermilion` |
| Caution | `#835600` | `#f0c060` | `--el-amber-ink` |

Chain colours (`--el-glass-*`) tint chain tiles only, at a 16% fill with a 50% hairline border.

The rules:
- One vault-light element per screen.
- Green and red appear only on numbers that move, and on buy and sell.
- Never use gold, vellum, frames, drop capitals, blackletter, gradients or glow.

## Type

| Use | Font |
| --- | --- |
| Headings (caps, short) | Big Shoulders 800 |
| Wordmark, big figures | Big Shoulders Stencil 800 |
| Interface and text | Inter 400 to 700 |
| Prices, amounts, addresses, hashes | JetBrains Mono, tabular |

All four fonts are under the SIL Open Font License 1.1 and are self-hosted in `desktop/src/renderer/fonts` (no CDN).
