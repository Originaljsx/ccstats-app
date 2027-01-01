# ccstats

Match history and stats for Crystalline Conflict (FINAL FANTASY XIV) from ACT's logs, for players who don't use Dalamud. Has the same pages as PvP Tracker Plus, in English and Japanese, and can share ranked matches on [ccstats](https://ccstats.vercel.app).

Early version. Scores are added up from the log and can be slightly off.

## Installing

1. Set up [ACT](https://advancedcombattracker.com) with the FFXIV plugin. With OverlayPlugin, replays also have medicine kits and a smoother crystal.
2. Download `ccstats-setup.exe` from the [latest release](https://github.com/Originaljsx/ccstats-app/releases/latest). Windows may warn about it, as it isn't signed.
3. Play with ACT open. Older matches are read from ACT's logs.

The app offers new versions by itself.

## Code

- `packages/pvp-log`: reads ACT's network log. Also holds the PvP actions, statuses and duties. Doesn't depend on the app.
- `crates/game-data`: reads the results screen from the packets that ACT's FFXIV plugin passes on through Deucalion.
- `app`: the pages.
- `src-tauri`: the Windows app around them.

## Building

On Windows with Node and Rust: `npm ci`, then `npx tauri build`. The installer ends up in `target/release/bundle/nsis`. GitHub does the same for every push and starts the app once with a made-up log (`scripts/smoke-test.ps1`).

## Testing the results screen

`cargo build --release --target x86_64-pc-windows-gnu` builds `results-test.exe`. Run it next to ACT and the game, play a match, and compare.

## Releasing

Change the version in `src-tauri/Cargo.toml` and write the release notes in the body of that commit. GitHub publishes it and the app offers it as an update.

## License

GPL-2.0. The pages are ported from [PvpStats](https://github.com/wrath16/PvpStats), which has the MIT license. Icons and maps are from the game.

© SQUARE ENIX
