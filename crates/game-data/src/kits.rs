//! The packet for taking a medicine kit. It's an actor control like many others,
//! so its opcode isn't needed.

use crate::bytes::{u16_at, u32_at};
use crate::frame::Packet;

const IPC_HEADER: usize = 16;
const TAKEN: u16 = 0x5DC;
/// What the kit heals.
const HP: u32 = 30_000;
const MAX_SIZE: usize = 64;

/// The entity ID of who took it.
pub fn taker(packet: &Packet) -> Option<u32> {
    let data = packet.data.get(IPC_HEADER..)?;
    let is_player = packet.source >> 24 == 0x10;
    let heals = || (4..=16).step_by(4).any(|at| u32_at(data, at) == Some(HP));
    (is_player && data.len() <= MAX_SIZE && u16_at(data, 0) == Some(TAKEN) && heals())
        .then_some(packet.source)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn packet(source: u32, category: u16, amount: u32) -> Packet {
        let mut data = vec![0; 48];
        data[16..18].copy_from_slice(&category.to_le_bytes());
        data[24..28].copy_from_slice(&amount.to_le_bytes());
        Packet {
            source,
            target: 0x1000_0002,
            time: 0,
            opcode: 1,
            data,
        }
    }

    #[test]
    fn only_kits_that_a_player_took() {
        assert_eq!(taker(&packet(0x1000_0001, TAKEN, HP)), Some(0x1000_0001));
        assert_eq!(taker(&packet(0x4000_0001, TAKEN, HP)), None);
        assert_eq!(taker(&packet(0x1000_0001, 0x604, HP)), None);
        assert_eq!(taker(&packet(0x1000_0001, TAKEN, 5)), None);
    }
}
