# Changelog

## 0.6.0 (unreleased: Ghost is coming soon)

- **Data folder.** Ghost keeps its data in `~/Library/Application Support/Ghost` (macOS), `%APPDATA%\Ghost` (Windows)
  or `~/.local/share/ghost` (Linux); the database is `ghost.db`.
- **First start in a new data folder.** Ghost looks beside its data folder for data an earlier install of this agent
  left, recognised by its own files (its database, which must open and pass SQLite's check, and the folders every
  install makes), and copies it in: the database (one consistent copy), memory, tapes, skills, workspace and settings.
  Nothing is moved and the earlier folder is never written to. A failed copy is undone and Ghost starts fresh.
- **Keys.** Each install records the word its secret store uses in `secrets/word` (a new install: `ghost`, so the
  macOS Keychain items are `ghost.<name>`, account `ghost`). On the first start, Keychain and Linux keyring items of an
  earlier install are copied under the new word (create-only, the earlier items stay); if any copy fails Ghost keeps
  reading the earlier items. DPAPI and passphrase-file secrets are copied with the folder and keep opening under the
  word they were sealed with.
- **One-time notice.** The desktop says where the data came from. From there the owner can remove the earlier copy
  with the typed phrase `REMOVE EARLIER COPY` (`sys.migration.status`, `sys.migration.dismiss`,
  `sys.migration.removeEarlier`, at this computer only).
- **App identity.** Bundle id `xyz.qloak-ai.ghost`; the Q mark as app, tray and desk icon; installers named
  `Ghost-mac-arm64.zip`, `Ghost-mac-x64.zip`, `Ghost-win-x64.exe`, `Ghost-linux-x86_64.AppImage`,
  `Ghost-linux-amd64.deb` (no version in the name).
- The vault screen is the **Qloak Vault** app.

## 0.5.0 (2026-12-05)

- The agent (model, memory, intel, the rule-based trader, vault, launches, chat, Telegram, voice, phone link), the
  desktop and the typed contract between them, as source you can read and run.
