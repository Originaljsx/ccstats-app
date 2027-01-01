//! The packet with the results screen. Its opcode changes with every patch, so
//! it's found by what it holds. Same layout as PvpStats'
//! CrystallineConflictResultsPacket.

use crate::bytes::{u16_at, u32_at};
use serde_json::{json, Value};

pub const SIZE: usize = 0x368;
const PLAYERS: usize = 0x48;
const PLAYER_SIZE: usize = 0x50;
const NAME: usize = 0x26;
const NAME_SIZE: usize = 42;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Player {
    pub name: String,
    pub world: u16,
    pub job: u8,
    /// 0 is Astra.
    pub team: u8,
    /// Unranked is 0, Crystal is 7.
    pub tier: u8,
    pub kills: u8,
    pub deaths: u8,
    pub assists: u8,
    pub damage_dealt: u32,
    pub damage_taken: u32,
    pub hp_restored: u32,
    /// In seconds.
    pub time_on_crystal: u16,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Rank {
    pub tier: u8,
    pub riser: u8,
    pub stars: u8,
    pub credit: u16,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Results {
    /// In seconds.
    pub duration: u16,
    pub before: Rank,
    pub after: Rank,
    /// 1 won, 2 lost. For a spectator 1 is Astra, 2 is Umbra.
    pub result: u8,
    /// In 0.1%.
    pub progress: [u32; 2],
    pub players: Vec<Player>,
}

/// Also gives the offset the results start at.
pub fn find(data: &[u8]) -> Option<(usize, Results)> {
    (0..=data.len().checked_sub(SIZE)?.min(64))
        .step_by(4)
        .find_map(|at| decode(&data[at..]).map(|results| (at, results)))
}

pub fn decode(data: &[u8]) -> Option<Results> {
    if data.len() < SIZE {
        return None;
    }
    let results = Results {
        duration: u16_at(data, 0x10)?,
        before: rank(data, 0)?,
        after: rank(data, 1)?,
        result: data[0x3C],
        progress: [u32_at(data, 0x40)?, u32_at(data, 0x44)?],
        players: data[PLAYERS..SIZE]
            .as_chunks::<PLAYER_SIZE>()
            .0
            .iter()
            .filter(|player| player[0x1E] != 0)
            .map(|data| player(data))
            .collect::<Option<_>>()?,
    };
    let team = |team| results.players.iter().filter(|p| p.team == team).count();
    let plausible = (1..=1800).contains(&results.duration)
        && results.result <= 2
        && results.progress.iter().all(|&p| p <= 1000)
        && (1..=5).contains(&team(0))
        && (1..=5).contains(&team(1));
    plausible.then_some(results)
}

fn rank(data: &[u8], after: usize) -> Option<Rank> {
    Some(Rank {
        tier: data[0x22 + after],
        riser: data[0x24 + after],
        stars: data[0x26 + after],
        credit: u16_at(data, 0x28 + 2 * after)?,
    })
}

fn player(data: &[u8]) -> Option<Player> {
    let player = Player {
        name: name(&data[NAME..NAME + NAME_SIZE])?,
        world: u16_at(data, 0x1C)?,
        job: data[0x1E],
        team: data[0x25],
        tier: data[0x24],
        kills: data[0x1F],
        deaths: data[0x20],
        assists: data[0x21],
        damage_dealt: u32_at(data, 0x10)?,
        damage_taken: u32_at(data, 0x14)?,
        hp_restored: u32_at(data, 0x18)?,
        time_on_crystal: u16_at(data, 0x22)?,
    };
    (player.team <= 1 && player.world != 0 && player.job >= 19).then_some(player)
}

/// "First Last", padded with zeros.
fn name(data: &[u8]) -> Option<String> {
    let end = data.iter().position(|&byte| byte == 0)?;
    let text = std::str::from_utf8(&data[..end]).ok()?;
    let (first, last) = text.split_once(' ')?;
    let part = |part: &str| {
        (2..=15).contains(&part.len())
            && part.starts_with(|c: char| c.is_ascii_uppercase())
            && part
                .chars()
                .all(|c| c.is_ascii_alphabetic() || c == '\'' || c == '-')
    };
    (part(first) && part(last)).then(|| text.to_owned())
}

impl Rank {
    fn json(&self) -> Value {
        json!({ "tier": self.tier, "riser": self.riser, "stars": self.stars, "credit": self.credit })
    }
}

impl Results {
    pub fn json(&self) -> Value {
        let players: Vec<Value> = self
            .players
            .iter()
            .map(|p| {
                json!({
                    "name": p.name,
                    "world": p.world,
                    "job": p.job,
                    "team": p.team,
                    "tier": p.tier,
                    "kills": p.kills,
                    "deaths": p.deaths,
                    "assists": p.assists,
                    "damageDealt": p.damage_dealt,
                    "damageTaken": p.damage_taken,
                    "hpRestored": p.hp_restored,
                    "timeOnCrystal": p.time_on_crystal,
                })
            })
            .collect();
        json!({
            "duration": self.duration,
            "before": self.before.json(),
            "after": self.after.json(),
            "result": self.result,
            "progress": self.progress,
            "players": players,
        })
    }
}

#[doc(hidden)]
/// A made-up match with ten players.
pub fn sample() -> Vec<u8> {
    let mut data = vec![0; SIZE];
    let mut put = |at: usize, bytes: &[u8]| data[at..at + bytes.len()].copy_from_slice(bytes);
    put(0x10, &245u16.to_le_bytes());
    put(0x22, &[5, 6, 2, 3, 1, 0]);
    put(0x28, &1200u16.to_le_bytes());
    put(0x2A, &1250u16.to_le_bytes());
    put(0x3C, &[1]);
    put(0x40, &1000u32.to_le_bytes());
    put(0x44, &437u32.to_le_bytes());
    for i in 0..10u8 {
        let at = PLAYERS + PLAYER_SIZE * usize::from(i);
        put(at, &[0xAA; 16]);
        put(at + 0x10, &(500_000 + u32::from(i)).to_le_bytes());
        put(at + 0x14, &400_000u32.to_le_bytes());
        put(at + 0x18, &300_000u32.to_le_bytes());
        put(at + 0x1C, &73u16.to_le_bytes());
        put(at + 0x1E, &[19 + i, 3, 2, 7]);
        put(at + 0x22, &61u16.to_le_bytes());
        put(at + 0x24, &[i % 8, i / 5]);
        put(
            at + NAME,
            format!("Player {}test", char::from(b'A' + i)).as_bytes(),
        );
    }
    data
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_every_field() {
        let results = decode(&sample()).expect("results");
        assert_eq!(results.duration, 245);
        assert_eq!(
            results.before,
            Rank {
                tier: 5,
                riser: 2,
                stars: 1,
                credit: 1200
            }
        );
        assert_eq!(
            results.after,
            Rank {
                tier: 6,
                riser: 3,
                stars: 0,
                credit: 1250
            }
        );
        assert_eq!(results.progress, [1000, 437]);
        assert_eq!(results.players.len(), 10);
        assert_eq!(
            results.players[6],
            Player {
                name: "Player Gtest".into(),
                world: 73,
                job: 25,
                team: 1,
                tier: 6,
                kills: 3,
                deaths: 2,
                assists: 7,
                damage_dealt: 500_006,
                damage_taken: 400_000,
                hp_restored: 300_000,
                time_on_crystal: 61,
            }
        );
    }

    #[test]
    fn found_behind_a_header() {
        let mut data = vec![0; 16];
        data.extend(sample());
        assert_eq!(find(&data).map(|(at, _)| at), Some(16));
    }

    #[test]
    fn a_missing_player_is_left_out() {
        let mut data = sample();
        data[PLAYERS..PLAYERS + PLAYER_SIZE].fill(0);
        assert_eq!(decode(&data).map(|r| r.players.len()), Some(9));
    }

    #[test]
    fn other_packets() {
        assert_eq!(find(&vec![0; 2000]), None);
        assert_eq!(find(&vec![0x41; 2000]), None);
        assert_eq!(find(&[]), None);
    }
}
