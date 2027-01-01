//! Deucalion's messages: u32 length (itself included), u8 op, u32 channel, data.
//! https://github.com/ff14wed/deucalion

use crate::bytes::{u16_at, u32_at, u64_at};

const HEADER: usize = 9;
/// Longer than any game packet. Past this the stream is out of step.
const MAX_LENGTH: usize = 1 << 20;

const DEBUG: u8 = 0;
const RECV: u8 = 3;
const OPTION: u8 = 5;

const ZONE_CHANNEL: u32 = 1;
const NICKNAME_CHANNEL: u32 = 9000;
/// Received zone packets only: no chat, nothing the player sends.
const RECV_ZONE: u32 = 1 << 1;

/// Source actor, target actor, u64 timestamp.
const ACTORS: usize = 16;

fn message(op: u8, channel: u32, data: &[u8]) -> Vec<u8> {
    let length = (HEADER + data.len()) as u32;
    let mut out = length.to_le_bytes().to_vec();
    out.push(op);
    out.extend(channel.to_le_bytes());
    out.extend(data);
    out
}

/// What to send after connecting. The name may only have letters, digits and _.
pub fn handshake(name: &str) -> Vec<u8> {
    let mut out = message(OPTION, RECV_ZONE, &[]);
    out.extend(message(DEBUG, NICKNAME_CHANNEL, name.as_bytes()));
    out
}

#[derive(Debug, PartialEq, Eq)]
pub struct Packet {
    /// Entity ID of whoever it's about.
    pub source: u32,
    /// The player's own entity ID.
    pub target: u32,
    /// Epoch ms on the server's clock, like in ACT's log.
    pub time: u64,
    pub opcode: u16,
    /// From the 16 byte IPC header on.
    pub data: Vec<u8>,
}

#[derive(Debug, PartialEq, Eq)]
pub enum Message {
    Packet(Packet),
    Debug(String),
    Other,
}

#[derive(Debug, PartialEq, Eq)]
pub struct OutOfStep;

#[derive(Default)]
pub struct Frames {
    buffer: Vec<u8>,
}

impl Frames {
    pub fn push(&mut self, data: &[u8]) {
        self.buffer.extend_from_slice(data);
    }

    pub fn take(&mut self) -> Result<Option<Message>, OutOfStep> {
        let Some(length) = u32_at(&self.buffer, 0).map(|n| n as usize) else {
            return Ok(None);
        };
        if !(HEADER..=MAX_LENGTH).contains(&length) {
            return Err(OutOfStep);
        }
        if self.buffer.len() < length {
            return Ok(None);
        }
        let frame: Vec<u8> = self.buffer.drain(..length).collect();
        Ok(Some(parse(&frame)))
    }
}

fn parse(frame: &[u8]) -> Message {
    let data = &frame[HEADER..];
    match (frame[4], u32_at(frame, 5)) {
        (DEBUG, _) => Message::Debug(String::from_utf8_lossy(data).into_owned()),
        (RECV, Some(ZONE_CHANNEL)) => packet(data).map_or(Message::Other, Message::Packet),
        _ => Message::Other,
    }
}

fn packet(data: &[u8]) -> Option<Packet> {
    Some(Packet {
        source: u32_at(data, 0)?,
        target: u32_at(data, 4)?,
        time: u64_at(data, 8)?,
        opcode: u16_at(data, ACTORS + 2)?,
        data: data.get(ACTORS..)?.to_vec(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn recv(channel: u32) -> Vec<u8> {
        let mut data = vec![0; 40];
        data[4..8].copy_from_slice(&0x1012_3456u32.to_le_bytes());
        data[18..20].copy_from_slice(&0x0123u16.to_le_bytes());
        message(RECV, channel, &data)
    }

    #[test]
    fn handshake_bytes() {
        assert_eq!(
            handshake("ab"),
            [9, 0, 0, 0, 5, 2, 0, 0, 0, 11, 0, 0, 0, 0, 0x28, 0x23, 0, 0, b'a', b'b']
        );
    }

    #[test]
    fn messages_split_over_reads() {
        let mut stream = message(DEBUG, 9000, b"HELLO");
        stream.extend(recv(1));
        stream.extend(recv(0));
        let mut frames = Frames::default();
        let mut seen = vec![];
        for byte in stream {
            frames.push(&[byte]);
            if let Ok(Some(message)) = frames.take() {
                seen.push(message);
            }
        }
        assert_eq!(seen[0], Message::Debug("HELLO".into()));
        let Message::Packet(packet) = &seen[1] else {
            panic!("{seen:?}")
        };
        assert_eq!(
            (packet.target, packet.opcode, packet.data.len()),
            (0x1012_3456, 0x0123, 24)
        );
        assert_eq!(seen[2], Message::Other);
    }

    #[test]
    fn bad_length() {
        let mut frames = Frames::default();
        frames.push(&[3, 0, 0, 0]);
        assert_eq!(frames.take(), Err(OutOfStep));
    }
}
