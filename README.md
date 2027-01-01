# ccstats

English | [日本語](README.ja.md)

Match history, stats and replays for Crystalline Conflict in Final Fantasy XIV. It reads the logs of ACT, so you don't need Dalamud.

**[Download ccstats for Windows](https://github.com/Originaljsx/ccstats-app/releases/latest/download/ccstats-setup.exe)**

![The scoreboard of a match](docs/images/match.jpg)

## Before you start

You need [ACT](https://advancedcombattracker.com) with the FFXIV plugin. There's nothing to change in its settings.

## How to use

1. Download and run the installer. If Windows shows "Windows protected your PC", click **More info**, then **Run anyway**. The installer isn't signed.
2. Open ACT and ccstats before you queue, and keep both open until the match is over.
3. The match shows up within a minute after it ends.

Matches in your old ACT logs are added when you first open ccstats. Their scores are counted from the log, so they can be slightly off, and they don't have your rank.

ccstats tells you when there's a new version and installs it if you say yes.

## What it shows

It has the same pages as the PvP Tracker Plus plugin, in English and Japanese (top right corner).

- **Matches:** your match history. Click a match for its scoreboard, timeline, graphs, replay and actions.
- **Summary, Records, Jobs, Players, Credit:** your stats, filtered by queue, rank, arena, time, job or player.

![The Summary tab](docs/images/summary.jpg)

The replay shows the match in 3D or 2D, with HP, buffs, limit breaks, medicine kits and arena events.

![The 3D replay of a match](docs/images/replay.jpg)

## Sharing on ccstats

You can upload your ranked matches to [ccstats.vercel.app](https://ccstats.vercel.app), which has player pages and rankings. ccstats asks once if you want to. You can change it later in the settings (the gear on the Matches tab), under **Website**.

Only matches played with ccstats open are uploaded, since the others don't have exact scores.

## Something's missing?

- **No matches:** ACT has to be open during the match. If you use IINACT or moved ACT's logs, choose the folder under **Network logs** in the settings.
- **"Scores are added up from the log":** ACT or ccstats wasn't open when the match ended. If you run the game as administrator, run both of them as administrator too.

For anything else, [open an issue](https://github.com/Originaljsx/ccstats-app/issues). English and Japanese are both fine.

## License

[GPL-2.0](LICENSE). The pages are based on [PvpStats](https://github.com/wrath16/PvpStats) by wrath16 (MIT).

© SQUARE ENIX
