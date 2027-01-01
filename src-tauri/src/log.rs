//! Reads ACT's network logs, oldest first, and then follows the newest.
//! Only passes on what happens in the arenas.

use serde::Serialize;
use serde_json::Value;
use std::collections::HashSet;
use std::fs::{self, File};
use std::io::{self, BufRead, BufReader};
use std::path::{Path, PathBuf};

const BATCH: usize = 1 << 20;
const MATCH_END: &str = "40000002";

#[derive(Default, Serialize)]
pub struct Batch {
    /// Name of the log it's from. Missing if there's no log yet.
    pub file: Option<String>,
    pub text: String,
}

pub struct Logs {
    folder: PathBuf,
    arenas: HashSet<u32>,
    /// Logs before this one have been read.
    since: String,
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

impl Logs {
    pub fn new(folder: PathBuf, since: String) -> Self {
        Self {
            folder,
            arenas: arenas(),
            since,
            open: None,
        }
    }

    /// The first log that hasn't been read.
    fn next_name(&self) -> Option<String> {
        let current = self.open.as_ref().map(|open| open.name.as_str());
        let after = order(current.unwrap_or(&self.since));
        fs::read_dir(&self.folder)
            .ok()?
            .flatten()
            .filter_map(|entry| entry.file_name().into_string().ok())
            .filter(|name| {
                let order = order(name);
                order.is_some() && (order > after || (current.is_none() && order == after))
            })
            .min_by(|a, b| order(a).cmp(&order(b)))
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
        self.open = Some(Open::new(&self.folder, name)?);
        Ok(true)
    }

    fn read_open(&mut self) -> io::Result<Batch> {
        let Some(open) = &mut self.open else {
            return Ok(Batch::default());
        };
        let mut text = String::new();
        while text.len() < BATCH {
            let Some(line) = open.line()? else { break };
            if open.is_wanted(&line, &self.arenas) {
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
    fn new(folder: &Path, name: String) -> io::Result<Self> {
        Ok(Self {
            reader: BufReader::with_capacity(1 << 18, File::open(folder.join(&name))?),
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

    fn is_wanted(&mut self, line: &str, arenas: &HashSet<u32>) -> bool {
        let mut fields = line.split('|');
        let kind = fields.next();
        if kind == Some("01") {
            let territory = fields
                .nth(1)
                .and_then(|id| u32::from_str_radix(id, 16).ok());
            self.in_arena = territory.is_some_and(|id| arenas.contains(&id));
            return true;
        }
        let was_in_arena = self.in_arena;
        if kind == Some("33") && fields.nth(2) == Some(MATCH_END) {
            self.in_arena = false;
        }
        was_in_arena || kind == Some("02")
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
            "02|t|me|\n00|t|chat|\n01|t|408|\n21|t|hit|\n33|t|x|40000002|\n00|t|after|\n",
        )?;
        write("Network_30200_20261226.log", "02|t|new|\n01|t|4")?;

        let mut logs = Logs::new(folder.clone(), "Network_30307_20261225.log".into());
        assert_eq!(
            logs.read()?.text,
            "02|t|me|\n01|t|408|\n21|t|hit|\n33|t|x|40000002|\n"
        );
        let next = logs.read()?;
        assert_eq!(next.text, "02|t|new|\n");
        assert_eq!(next.file.as_deref(), Some("Network_30200_20261226.log"));
        assert_eq!(logs.read()?.text, "");
        write("Network_30200_20261226.log", "08|\n21|t|hit|\n")?;
        assert_eq!(logs.read()?.text, "01|t|408|\n21|t|hit|\n");
        fs::remove_dir_all(&folder)
    }
}
