//! Where the crystal is, and how far both teams are. ACT's log only has that
//! with OverlayPlugin. A match counts if it was seen from before the start to
//! the end, so there's never a piece missing.

use crate::bytes::{u16_at, u32_at};
use crate::frame::Packet;
use serde_json::{json, Value};

const IPC_HEADER: usize = 16;
/// BNpcBase and BNpcName, next to each other in the packet it appears with.
const BASE: u32 = 14470;
const NAME: u32 = 11350;
const SPAWN_MIN_SIZE: usize = 400;
/// The only packet of this size about the crystal.
const MOVE_SIZE: usize = 16;

/// An actor control about the match, like the log's line 33.
const DIRECTOR: u16 = 109;
const DIRECTOR_SIZE: usize = 40;
const CONTENT: u32 = 0x8003;
const START: u32 = 0x4000_0001;
const END: u32 = 0x4000_0002;
/// The furthest a team has been, in 0.1%.
const PROGRESS: u32 = 0x17;
/// How far a team is with the checkpoint, in percent.
const CHECKPOINT: u32 = 0x1A;

/// Epoch ms, team (0 is Astra), value.
type Step = (u64, u32, u32);

#[derive(Default)]
pub struct Crystal {
    id: u32,
    start: Option<u64>,
    /// Epoch ms, x, y, z, heading, like in the log: z is up.
    places: Vec<(u64, [f64; 4])>,
    progress: Vec<Step>,
    checkpoint: Vec<Step>,
}

impl Crystal {
    /// Gives the whole match back when it ends.
    pub fn add(&mut self, packet: &Packet) -> Option<Value> {
        let data = packet.data.get(IPC_HEADER..)?;
        if is_spawn(data) {
            // Again after a disconnect, with a piece missing in between.
            *self = Self {
                id: packet.source,
                ..Self::default()
            };
            return None;
        }
        if self.id == 0 {
            return None;
        }
        if packet.source == self.id && data.len() == MOVE_SIZE {
            self.places.push((packet.time, place(data)?));
            return None;
        }
        let (kind, team, value) = director_update(data)?;
        let step = (packet.time, team, value);
        match kind {
            START => self.start = Some(packet.time),
            PROGRESS => self.progress.push(step),
            CHECKPOINT => self.checkpoint.push(step),
            END => return std::mem::take(self).json(packet.time),
            _ => {}
        }
        None
    }

    fn json(&self, end: u64) -> Option<Value> {
        let places: Vec<Value> = self
            .places
            .iter()
            .flat_map(|(t, place)| std::iter::once(json!(t)).chain(place.map(|v| json!(v))))
            .collect();
        Some(json!({
            "crystal": places,
            "start": self.start?,
            "end": end,
            "progress": self.progress,
            "checkpoint": self.checkpoint,
        }))
    }
}

fn is_spawn(data: &[u8]) -> bool {
    data.len() >= SPAWN_MIN_SIZE
        && (0..data.len())
            .step_by(4)
            .any(|at| u32_at(data, at) == Some(BASE) && u32_at(data, at + 4) == Some(NAME))
}

fn director_update(data: &[u8]) -> Option<(u32, u32, u32)> {
    let is_director = data.len() == DIRECTOR_SIZE
        && u16_at(data, 0)? == DIRECTOR
        && u32_at(data, 4)? >> 16 == CONTENT;
    is_director.then_some((u32_at(data, 8)?, u32_at(data, 12)?, u32_at(data, 16)?))
}

fn place(data: &[u8]) -> Option<[f64; 4]> {
    let part = |at| Some(f64::from(u16_at(data, at)?) / 65535.0);
    let yalms = |at| Some(round(part(at)? * 2000.0 - 1000.0));
    let heading = (part(0)? * 2.0 - 1.0) * std::f64::consts::PI;
    Some([yalms(6)?, yalms(10)?, yalms(8)?, round(heading)])
}

fn round(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}

#[cfg(test)]
mod tests {
    use super::*;

    const ID: u32 = 0x4000_79D0;

    fn packet(source: u32, time: u64, body: &[u8]) -> Packet {
        let mut data = vec![0; IPC_HEADER];
        data.extend(body);
        Packet {
            source,
            target: 0x1000_0002,
            time,
            opcode: 1,
            data,
        }
    }

    fn spawn() -> Packet {
        let mut body = vec![0; 656];
        body[0x40..0x44].copy_from_slice(&BASE.to_le_bytes());
        body[0x44..0x48].copy_from_slice(&NAME.to_le_bytes());
        packet(ID, 1, &body)
    }

    fn director(time: u64, kind: u32, team: u32, value: u32) -> Packet {
        let mut body = vec![0; DIRECTOR_SIZE];
        body[0..2].copy_from_slice(&DIRECTOR.to_le_bytes());
        for (at, part) in [(4, 0x8003_9C60), (8, kind), (12, team), (16, value)] {
            body[at..at + 4].copy_from_slice(&part.to_le_bytes());
        }
        packet(0x1000_0002, time, &body)
    }

    /// From a recording of the game.
    fn moved(source: u32, time: u64) -> Packet {
        let body = [
            0xff, 0xbf, 0, 0, 0x1e, 0, 0xef, 0x8c, 0x0e, 0x80, 0xcc, 0x8c, 0, 0, 0, 0,
        ];
        packet(source, time, &body)
    }

    fn end_of(packets: &[Packet]) -> Option<Value> {
        let mut crystal = Crystal::default();
        packets.iter().find_map(|packet| crystal.add(packet))
    }

    #[test]
    fn a_whole_match() {
        let seen = end_of(&[
            spawn(),
            director(10, START, 300, 0),
            moved(ID, 20),
            moved(0x1000_0001, 25),
            director(30, PROGRESS, 1, 123),
            director(40, CHECKPOINT, 0, 50),
            director(50, END, 18, 0),
        ]);
        assert_eq!(
            seen,
            Some(json!({
                "crystal": [20, 101.06, 99.99, 0.44, 1.57],
                "start": 10,
                "end": 50,
                "progress": [[30, 1, 123]],
                "checkpoint": [[40, 0, 50]],
            }))
        );
    }

    #[test]
    fn nothing_if_a_piece_is_missing() {
        let (start, end) = (director(10, START, 300, 0), director(50, END, 18, 0));
        assert_eq!(end_of(&[start, moved(ID, 20), end]), None);
        let end = director(50, END, 18, 0);
        assert_eq!(end_of(&[spawn(), moved(ID, 20), end]), None);
        let (start, end) = (director(10, START, 300, 0), director(50, END, 18, 0));
        assert_eq!(end_of(&[start, spawn(), moved(ID, 20), end]), None);
    }
}
