# ccstats-app

Crystalline Conflict stats for players who use ACT instead of Dalamud. Work in progress.

- `packages/pvp-log`: reads ACT's network log. Also holds the PvP actions, statuses and duties. Doesn't depend on the app.
- `crates/game-data`: reads the results screen from the packets that ACT's FFXIV plugin passes on through Deucalion.
- `app`: the pages.
- `src-tauri`: the Windows app around them.

## Building

On Windows with Node and Rust: `npm ci`, then `npx tauri build`. The installer ends up in `target/release/bundle/nsis`. GitHub does the same for every push and starts the app once with a made-up log (`scripts/smoke-test.ps1`).

## Testing the results screen

`cargo build --release --target x86_64-pc-windows-gnu` builds `results-test.exe`. Run it next to ACT and the game, play a match, and compare.
