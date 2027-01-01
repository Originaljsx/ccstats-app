# ccstats

Match history and stats for Crystalline Conflict (FINAL FANTASY XIV) from ACT's logs, for players who don't use Dalamud. Has the same pages as PvP Tracker Plus, in English and Japanese, and can share ranked matches on [ccstats](https://ccstats.vercel.app).

## Setup

You need Windows and [ACT](https://advancedcombattracker.com) with its FFXIV plugin. If you already use ACT for FINAL FANTASY XIV, start with step 3.

### 1. Install ACT

1. On [advancedcombattracker.com](https://advancedcombattracker.com/download.php), download **Advanced Combat Tracker - Setup** and run it.
2. Open ACT. The Startup Wizard comes up by itself. You can also open it from **Options > Miscellaneous > Show Startup Wizard**.

### 2. Add the FFXIV plugin

1. In the wizard, under **Parsing Plugin**, choose **FFXIV Parsing Plugin** and click **Download/Enable Plugin**.
2. Click **Next**, and **Yes** when ACT asks if it's for Final Fantasy XIV.
3. Click **Next** and **Close**.

`FFXIV_ACT_Plugin.dll` should now be checked in **Plugins > Plugin Listing**. To see if it works, start the game, open the FFXIV plugin's own tab in **Plugins** and click **Test Game Connection**.

### 3. Install ccstats

1. Download **ccstats-setup.exe** from the [latest release](https://github.com/Originaljsx/ccstats-app/releases/latest).
2. Run it. If Windows shows "Windows protected your PC", click **More info** and **Run anyway**. It shows that because the installer isn't signed.

The app checks for new versions by itself and asks before it installs one.

### 4. Play

Open ACT and ccstats before the match, and leave both open until you're back from it. The match shows up within a minute.

Matches from before you had ccstats are read from ACT's old logs. Their scores are added up from the log and can be slightly off, and they have no ranks.

### Optional: OverlayPlugin

With [OverlayPlugin](https://overlayplugin.github.io/docs/setup), the crystal moves smoother in replays, and medicine kits also show when ccstats wasn't open. In ACT, go to **Plugins > Plugin Listing > Get Plugins...**, choose **Overlay Plugin** and click **Download and Enable**.

### If something is missing

- **No matches at all:** check that ACT was open during the match. If you moved ACT's logs or use IINACT, set **Network logs** in the settings (the gear on the Matches tab).
- **"Scores are added up from the log":** ccstats didn't get the results screen from the game. Open ACT and ccstats before the match ends. If you run the game as administrator, run ACT and ccstats that way too.
- **Matches don't upload:** only ranked matches with the scores from the results screen are shared, and only if you turned it on in the settings, under **Website**.

## Code

- `packages/pvp-log`: reads ACT's network log. Also holds the PvP actions, statuses and duties. Doesn't depend on the app.
- `crates/game-data`: reads the results screen and medicine kits from the packets that ACT's FFXIV plugin passes on through Deucalion.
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
