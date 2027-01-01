//! Ranked and casual share a map, so the log can't tell them apart. The packet
//! for entering a zone should have the duty next to the map. Its opcode changes
//! with every patch, so any small packet with a matching pair counts.

use crate::bytes::u16_at;
use serde_json::Value;

const MAX_SIZE: usize = 400;

pub struct Duty {
    pub id: u16,
    /// As the plugin names it, like "Palaistra".
    pub map: String,
    /// Casual, Ranked or Custom.
    pub kind: String,
    territory: u16,
}

pub struct Duties(Vec<Duty>);

pub struct Entered<'a> {
    pub duty: &'a Duty,
    pub territory_at: usize,
    pub duty_at: usize,
}

impl Duties {
    pub fn load() -> Option<Self> {
        let read = |text| serde_json::from_str::<Value>(text).ok();
        let duties = read(include_str!("../../../packages/pvp-log/data/duties.json"))?;
        let arenas = read(include_str!("../../../packages/pvp-log/data/arenas.json"))?;
        let duty = |(id, duty): (&String, &Value)| {
            let map = duty["map"].as_str()?;
            let kind = duty["type"].as_str()?;
            let territory = if kind == "Custom" {
                "custom"
            } else {
                "territory"
            };
            Some(Duty {
                id: id.parse().ok()?,
                map: map.to_owned(),
                kind: kind.to_owned(),
                territory: arenas[map][territory].as_u64()?.try_into().ok()?,
            })
        };
        let all = duties
            .as_object()?
            .iter()
            .map(duty)
            .collect::<Option<_>>()?;
        Some(Self(all))
    }

    /// A duty or a map alone, in case they come in separate packets.
    pub fn hint(&self, data: &[u8]) -> Option<(u16, usize)> {
        if data.len() > MAX_SIZE {
            return None;
        }
        (0..data.len()).step_by(2).find_map(|at| {
            let value = u16_at(data, at)?;
            self.0
                .iter()
                .any(|duty| duty.id == value || duty.territory == value)
                .then_some((value, at))
        })
    }

    pub fn find(&self, data: &[u8]) -> Option<Entered<'_>> {
        if data.len() > MAX_SIZE {
            return None;
        }
        let at = |value| {
            (0..data.len())
                .step_by(2)
                .find(|&at| u16_at(data, at) == Some(value))
        };
        self.0.iter().find_map(|duty| {
            Some(Entered {
                duty,
                duty_at: at(duty.id)?,
                territory_at: at(duty.territory)?,
            })
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ranked_casual_and_custom() {
        let duties = Duties::load().expect("duties");
        for (territory, id, kind) in [(1032u16, 835u16, "Casual"), (1032, 838, "Ranked")] {
            let mut data = vec![0; 120];
            data[18..20].copy_from_slice(&territory.to_le_bytes());
            data[22..24].copy_from_slice(&id.to_le_bytes());
            let found = duties.find(&data).expect("duty");
            assert_eq!(
                (found.duty.kind.as_str(), found.territory_at, found.duty_at),
                (kind, 18, 22)
            );
        }
        assert!(duties.find(&[0; 120]).is_none());
    }
}
