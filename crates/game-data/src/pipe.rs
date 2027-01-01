//! The pipe Deucalion opens when ACT's FFXIV plugin starts it in the game. Many
//! programs can listen to it.

use crate::frame::{handshake, Frames, Message, OutOfStep};
use std::fs;
use std::io::{self, Read, Write};
use std::path::PathBuf;
use std::process::Command;

const PIPES: &str = r"\\.\pipe\";
const PIPE_PREFIX: &str = "deucalion-";
const GAME: &str = "ffxiv_dx11.exe";

/// Deucalion names its pipe after the game's process ID.
pub fn find() -> Vec<PathBuf> {
    let listed: Vec<PathBuf> = fs::read_dir(PIPES)
        .into_iter()
        .flatten()
        .flatten()
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
        .filter(|name| name.starts_with(PIPE_PREFIX))
        .map(|name| PathBuf::from(format!("{PIPES}{name}")))
        .collect();
    if !listed.is_empty() {
        return listed;
    }
    game_processes()
        .into_iter()
        .map(|id| PathBuf::from(format!("{PIPES}{PIPE_PREFIX}{id}")))
        .collect()
}

fn game_processes() -> Vec<u32> {
    let filter = format!("IMAGENAME eq {GAME}");
    Command::new("tasklist")
        .args(["/FI", &filter, "/FO", "CSV", "/NH"])
        .output()
        .map(|output| process_ids(&String::from_utf8_lossy(&output.stdout)))
        .unwrap_or_default()
}

/// Lines like "ffxiv_dx11.exe","1234","Console","1","2,000,000 K"
fn process_ids(csv: &str) -> Vec<u32> {
    csv.lines()
        .map(|line| line.split(',').map(|field| field.trim_matches('"')))
        .filter_map(|mut fields| {
            (fields.next()? == GAME)
                .then(|| fields.next()?.parse().ok())
                .flatten()
        })
        .collect()
}

/// Until the game or ACT closes.
pub fn listen(
    pipe: &mut (impl Read + Write),
    mut on_message: impl FnMut(Message),
) -> io::Result<()> {
    pipe.write_all(&handshake("CCSTATS"))?;
    let mut frames = Frames::default();
    let mut buffer = vec![0; 1 << 16];
    loop {
        let size = pipe.read(&mut buffer)?;
        if size == 0 {
            return Ok(());
        }
        frames.push(&buffer[..size]);
        loop {
            match frames.take() {
                Ok(Some(message)) => on_message(message),
                Ok(None) => break,
                Err(OutOfStep) => return Err(io::Error::other("lost track of the data")),
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn finds_the_game() {
        let csv = "\"ffxiv_dx11.exe\",\"1234\",\"Console\",\"1\",\"2,000 K\"\r\nINFO: none\r\n";
        assert_eq!(process_ids(csv), [1234]);
    }
}
