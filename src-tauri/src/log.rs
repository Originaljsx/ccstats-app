//! Finds what happened in the arenas in ACT's network logs, and follows the
//! newest one.

use serde::Serialize;
use serde_json::Value;
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader, Read, Seek, SeekFrom};
use std::path::{Path, PathBuf};

const BATCH: usize = 1 << 20;
const BUFFER: usize = 1 << 18;

/// The lines packages/pvp-log reads. `is_read` has the ones from the chat.
const KINDS: [&[u8]; 21] = [
    b"01", b"02", b"03", b"04", b"20", b"21", b"22", b"23", b"24", b"25", b"26", b"29", b"30",
    b"33", b"37", b"38", b"39", b"261", b"264", b"270", b"271",
];

/// What the game says about rewards. The Series EXP tells who won.
const REWARDS: [&str; 2] = ["0040", "0840"];

const MATCH_START: &str = "40000001";
const MATCH_END: &str = "40000002";

#[derive(Default, Serialize)]
pub struct Batch {
    /// Name of the log it's from. Missing if there's no log yet.
    pub file: Option<String>,
    pub text: String,
}

/// From entering an arena until the next place.
#[derive(Debug, PartialEq, Serialize)]
pub struct Visit {
    pub from: u64,
    pub to: u64,
    #[serde(skip)]
    arena: String,
    /// The time in the log.
    entered: String,
    /// The line that says who is playing.
    player: String,
}

/// What a log has so far.
#[derive(Debug, Default, PartialEq, Serialize)]
pub struct Visits {
    visits: Vec<Visit>,
    /// Where to go on reading. The start of a visit if it isn't over.
    rest: u64,
    player: String,
}

pub struct Logs {
    folder: PathBuf,
    arenas: HashSet<u32>,
    open: Option<Open>,
}

struct Open {
    name: String,
    reader: BufReader<File>,
    /// A line that isn't fully written yet.
    partial: Vec<u8>,
    in_arena: bool,
}

/// By TerritoryType ID.
fn arenas() -> HashSet<u32> {
    let text = include_str!("../../packages/pvp-log/data/arenas.json");
    let arenas: Value = serde_json::from_str(text).unwrap_or_default();
    arenas
        .as_object()
        .into_iter()
        .flat_map(|arenas| arenas.values())
        .flat_map(|arena| [&arena["territory"], &arena["custom"]])
        .filter_map(|id| id.as_u64()?.try_into().ok())
        .collect()
}

/// For Network_<version>_<date>.log the date, then the name. An update of the
/// plugin starts a second log on the same day.
fn order(name: &str) -> Option<(&str, &str)> {
    let date = name
        .strip_prefix("Network_")?
        .strip_suffix(".log")?
        .rsplit('_')
        .next()?;
    Some((date, name))
}

/// Oldest first. Empty if there's no such folder.
pub fn list(folder: &Path) -> Vec<String> {
    let mut names: Vec<String> = fs::read_dir(folder)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|entry| entry.file_name().into_string().ok())
        .filter(|name| order(name).is_some())
        .collect();
    names.sort_by(|a, b| order(a).cmp(&order(b)));
    names
}

/// From IINACT's own settings. Documents may have been moved to OneDrive since.
pub fn iinact_folder(app_data: &Path) -> Option<PathBuf> {
    let file = app_data.join("XIVLauncher/pluginConfigs/IINACT.json");
    let text = fs::read_to_string(file).ok()?;
    let settings: Value = serde_json::from_str(text.trim_start_matches('\u{feff}')).ok()?;
    let folder = settings["LogFilePath"].as_str()?;
    (!folder.is_empty()).then(|| folder.into())
}

/// From the settings of ACT's FFXIV plugin.
pub fn act_folder(act: &Path) -> Option<PathBuf> {
    let file = act.join("Config/FFXIV_ACT_Plugin.config.xml");
    let text = fs::read_to_string(file).ok()?;
    let (_, rest) = text.split_once(r#"Name="txtLogFileDirectory" Value=""#)?;
    let (folder, _) = rest.split_once('"')?;
    (!folder.is_empty()).then(|| folder.replace("&apos;", "'").replace("&amp;", "&").into())
}

/// The logs are in here if someone chose ACT's own folder.
pub fn within(folder: PathBuf) -> PathBuf {
    let inside = folder.join("FFXIVLogs");
    if list(&folder).is_empty() && inside.is_dir() {
        inside
    } else {
        folder
    }
}

/// Only names from `list`, so nothing else can be read.
fn path_of(folder: &Path, name: &str) -> io::Result<PathBuf> {
    if order(name).is_none() || name.contains(['/', '\\', ':']) {
        return Err(io::Error::other("Not a log"));
    }
    Ok(folder.join(name))
}

fn kind(line: &[u8]) -> &[u8] {
    line.split(|&c| c == b'|').next().unwrap_or_default()
}

fn field(line: &[u8], index: usize) -> &str {
    line.split(|&c| c == b'|')
        .nth(index)
        .and_then(|field| std::str::from_utf8(field).ok())
        .unwrap_or_default()
}

/// People's own messages are left out.
fn is_read(line: &[u8]) -> bool {
    match kind(line) {
        b"00" => REWARDS.contains(&field(line, 2)),
        kind => KINDS.contains(&kind),
    }
}

fn is_arena(line: &[u8], arenas: &HashSet<u32>) -> bool {
    u32::from_str_radix(field(line, 2), 16).is_ok_and(|id| arenas.contains(&id))
}

pub fn find_visits(folder: &Path, name: &str) -> io::Result<Visits> {
    let mut reader = BufReader::with_capacity(BUFFER, File::open(path_of(folder, name)?)?);
    let arenas = arenas();
    let mut found = Visits::default();
    let mut visit: Option<Visit> = None;
    // The arena of a match that has started and isn't over.
    let mut playing = None;
    let mut line = vec![];
    let mut at = 0;
    loop {
        line.clear();
        let size = reader.read_until(b'\n', &mut line)? as u64;
        if line.last() != Some(&b'\n') {
            break;
        }
        let from = at;
        at += size;
        if line.starts_with(b"02|") {
            found.player = String::from_utf8_lossy(&line).into_owned();
        } else if line.starts_with(b"33|") {
            match field(&line, 3) {
                MATCH_START => playing = visit.as_ref().map(|visit| visit.arena.clone()),
                MATCH_END => playing = None,
                _ => {}
            }
        } else if line.starts_with(b"01|") {
            // Back after a disconnect.
            if playing.as_deref() == Some(field(&line, 2)) {
                continue;
            }
            playing = None;
            // With this line, as it ends the match.
            found
                .visits
                .extend(visit.take().map(|visit| Visit { to: at, ..visit }));
            visit = is_arena(&line, &arenas).then(|| Visit {
                from,
                to: at,
                arena: field(&line, 2).into(),
                entered: field(&line, 1).into(),
                player: found.player.clone(),
            });
        }
    }
    found.rest = visit.map_or(at, |visit| visit.from);
    Ok(found)
}

/// The lines of a visit that say something about the match.
pub fn read_visit(folder: &Path, name: &str, from: u64, to: u64) -> io::Result<Vec<u8>> {
    let mut file = File::open(path_of(folder, name)?)?;
    file.seek(SeekFrom::Start(from))?;
    let mut text = vec![];
    file.take(to.saturating_sub(from)).read_to_end(&mut text)?;
    Ok(text
        .split_inclusive(|&c| c == b'\n')
        .filter(|line| is_read(line))
        .flatten()
        .copied()
        .collect())
}

impl Logs {
    /// Starts `at` a place in the log `name`, or with the first one there is.
    pub fn new(folder: PathBuf, name: &str, at: u64) -> io::Result<Self> {
        let open = match name {
            "" => None,
            name => Some(Open::new(&folder, name.into(), at)?),
        };
        Ok(Self {
            folder,
            arenas: arenas(),
            open,
        })
    }

    /// The first log that hasn't been read.
    fn next_name(&self) -> Option<String> {
        let current = self.open.as_ref().and_then(|open| order(&open.name));
        list(&self.folder)
            .into_iter()
            .find(|name| order(name) > current)
    }

    /// Empty if nothing was written since the last time.
    pub fn read(&mut self) -> io::Result<Batch> {
        if self.open.is_none() && !self.open_next()? {
            return Ok(Batch::default());
        }
        let batch = self.read_open()?;
        if batch.text.is_empty() && self.open_next()? {
            return self.read_open();
        }
        Ok(batch)
    }

    fn open_next(&mut self) -> io::Result<bool> {
        let Some(name) = self.next_name() else {
            return Ok(false);
        };
        self.open = Some(Open::new(&self.folder, name, 0)?);
        Ok(true)
    }

    fn read_open(&mut self) -> io::Result<Batch> {
        let Some(open) = &mut self.open else {
            return Ok(Batch::default());
        };
        let mut text = String::new();
        while text.len() < BATCH {
            let Some(line) = open.line()? else { break };
            if open.is_wanted(line.as_bytes(), &self.arenas) {
                text.push_str(&line);
            }
        }
        Ok(Batch {
            file: Some(open.name.clone()),
            text,
        })
    }
}

impl Open {
    fn new(folder: &Path, name: String, at: u64) -> io::Result<Self> {
        let mut file = File::open(path_of(folder, &name)?)?;
        file.seek(SeekFrom::Start(at))?;
        Ok(Self {
            reader: BufReader::with_capacity(BUFFER, file),
            name,
            partial: vec![],
            in_arena: false,
        })
    }

    fn line(&mut self) -> io::Result<Option<String>> {
        self.reader.read_until(b'\n', &mut self.partial)?;
        if self.partial.last() != Some(&b'\n') {
            return Ok(None);
        }
        let line = String::from_utf8_lossy(&self.partial).into_owned();
        self.partial.clear();
        Ok(Some(line))
    }

    fn is_wanted(&mut self, line: &[u8], arenas: &HashSet<u32>) -> bool {
        let kind = kind(line);
        if kind == b"01" {
            self.in_arena = is_arena(line, arenas);
            return true;
        }
        kind == b"02" || (self.in_arena && is_read(line))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn follows_the_logs() -> io::Result<()> {
        let folder = std::env::temp_dir().join(format!("ccstats-logs-{}", std::process::id()));
        fs::create_dir_all(&folder)?;
        let write = |name: &str, text: &str| -> io::Result<()> {
            let path = folder.join(name);
            File::options()
                .create(true)
                .append(true)
                .open(path)?
                .write_all(text.as_bytes())
        };
        write("Network_30300_20261224.log", "02|t|old|\n")?;
        write(
            "Network_30307_20261225.log",
            "02|t|me|\n00|t|chat|\n01|t|408|\n21|t|hit|\n33|t|x|40000002|\n00|t|0840||900|\n25|t|late|\n01|t|81|\n00|t|0840||after|\n",
        )?;
        write("Network_30200_20261226.log", "02|t|new|\n01|t|4")?;

        let mut logs = Logs::new(folder.clone(), "Network_30307_20261225.log", 0)?;
        assert_eq!(
            logs.read()?.text,
            "02|t|me|\n01|t|408|\n21|t|hit|\n33|t|x|40000002|\n00|t|0840||900|\n25|t|late|\n01|t|81|\n"
        );
        assert_eq!(
            list(&folder),
            [
                "Network_30300_20261224.log",
                "Network_30307_20261225.log",
                "Network_30200_20261226.log"
            ]
        );
        let name = "Network_30307_20261225.log";
        let found = find_visits(&folder, name)?;
        let [visit] = &found.visits[..] else {
            panic!("{found:?}")
        };
        assert_eq!(visit.player, "02|t|me|\n");
        assert_eq!(
            read_visit(&folder, name, visit.from, visit.to)?,
            b"01|t|408|\n21|t|hit|\n33|t|x|40000002|\n00|t|0840||900|\n25|t|late|\n01|t|81|\n"
        );
        let open = find_visits(&folder, "Network_30200_20261226.log")?;
        assert_eq!((open.visits.len(), open.rest), (0, 10));
        fs::create_dir_all(folder.join("FFXIVLogs"))?;
        assert_eq!(within(folder.clone()), folder);
        let inside = folder.join("FFXIVLogs");
        fs::create_dir_all(inside.join("FFXIVLogs"))?;
        assert_eq!(within(inside.clone()), inside.join("FFXIVLogs"));
        assert!(find_visits(&folder, r"..\Network_1_2.log").is_err());
        let next = logs.read()?;
        assert_eq!(next.text, "02|t|new|\n");
        assert_eq!(next.file.as_deref(), Some("Network_30200_20261226.log"));
        assert_eq!(logs.read()?.text, "");
        write("Network_30200_20261226.log", "08|\n21|t|hit|\n")?;
        assert_eq!(logs.read()?.text, "01|t|408|\n21|t|hit|\n");
        let open = find_visits(&folder, "Network_30200_20261226.log")?;
        assert_eq!((open.visits.len(), open.rest), (0, 10));
        let mut logs = Logs::new(folder.clone(), "Network_30200_20261226.log", open.rest)?;
        assert_eq!(logs.read()?.text, "01|t|408|\n21|t|hit|\n");
        fs::remove_dir_all(&folder)
    }

    #[test]
    fn reads_the_settings_of_iinact() -> io::Result<()> {
        let folder = std::env::temp_dir().join(format!("ccstats-iinact-{}", std::process::id()));
        assert_eq!(iinact_folder(&folder), None);
        let settings = folder.join("XIVLauncher/pluginConfigs");
        fs::create_dir_all(&settings)?;
        let text = r#"{"LogFilePath": "D:\\Logs", "Version": 1}"#;
        fs::write(settings.join("IINACT.json"), text)?;
        assert_eq!(iinact_folder(&folder), Some(r"D:\Logs".into()));
        fs::remove_dir_all(&folder)
    }

    #[test]
    fn reads_the_settings_of_act() -> io::Result<()> {
        let folder = std::env::temp_dir().join(format!("ccstats-act-{}", std::process::id()));
        assert_eq!(act_folder(&folder), None);
        let config = folder.join("Config");
        fs::create_dir_all(&config)?;
        let write = |value: &str| {
            let text = format!(
                r#"<Config><SettingsSerializer><TextBox Name="txtLogFileDirectory" Value="{value}" /></SettingsSerializer></Config>"#
            );
            fs::write(config.join("FFXIV_ACT_Plugin.config.xml"), text)
        };
        write(r"D:\Me &amp; you\Logs")?;
        assert_eq!(act_folder(&folder), Some(r"D:\Me & you\Logs".into()));
        write("")?;
        assert_eq!(act_folder(&folder), None);
        fs::remove_dir_all(&folder)
    }

    #[test]
    fn a_disconnect_does_not_end_the_match() -> io::Result<()> {
        let folder = std::env::temp_dir().join(format!("ccstats-rejoin-{}", std::process::id()));
        fs::create_dir_all(&folder)?;
        let name = "Network_30307_20261225.log";
        let count = |text: &str| -> io::Result<usize> {
            fs::write(folder.join(name), text)?;
            Ok(find_visits(&folder, name)?.visits.len())
        };
        let (start, end) = ("33|t|x|40000001|\n", "33|t|x|40000002|\n");
        let rejoined = format!("01|t|408|\n{start}01|t|408|\n{end}01|t|81|\n");
        assert_eq!(count(&rejoined)?, 1);
        let twice = format!("01|t|408|\n{start}{end}01|t|408|\n{start}{end}01|t|81|\n");
        assert_eq!(count(&twice)?, 2);
        let left = format!("01|t|408|\n{start}01|t|81|\n01|t|408|\n{start}01|t|81|\n");
        assert_eq!(count(&left)?, 2);
        fs::remove_dir_all(&folder)
    }
}
