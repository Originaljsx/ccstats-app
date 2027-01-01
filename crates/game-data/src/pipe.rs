//! The pipe Deucalion opens when ACT's FFXIV plugin starts it in the game. Many
//! programs can listen to it.

use crate::frame::{handshake, Frames, Message, OutOfStep};
use std::fs;
use std::io::{self, Read, Write};
use std::path::PathBuf;

const PIPES: &str = r"\\.\pipe\";
const PIPE_PREFIX: &str = "deucalion-";

/// One for every game that's running.
pub fn find() -> Vec<PathBuf> {
    names()
        .filter(|name| name.starts_with(PIPE_PREFIX))
        .map(|name| PathBuf::from(format!("{PIPES}{name}")))
        .collect()
}

fn names() -> impl Iterator<Item = String> {
    fs::read_dir(PIPES)
        .into_iter()
        .flatten()
        .flatten()
        .map(|entry| entry.file_name().to_string_lossy().into_owned())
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

#[cfg(all(test, windows))]
mod tests {
    use super::*;

    #[test]
    fn lists_pipes() {
        // Windows always has this one.
        assert!(names().any(|name| name == "lsass"));
    }
}
