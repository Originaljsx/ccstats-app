//! Waits for the results screen, medicine kits and the crystal in what ACT
//! passes on.

use game_data::crystal::Crystal;
use game_data::frame::{Message, Packet};
use game_data::kits;
use game_data::pipe;
use game_data::results;
use game_data::zone::Duties;
use serde_json::{json, Value};
use std::fs::OpenOptions;
use std::thread::sleep;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |time| time.as_millis() as u64)
}

fn read(packet: &Packet, duties: &Duties, duty: &mut Option<u16>) -> Option<Value> {
    if let Some(player) = kits::taker(packet) {
        return Some(json!({ "kit": format!("{player:08X}"), "t": packet.time }));
    }
    if let Some(entered) = duties.find(&packet.data) {
        *duty = Some(entered.duty.id);
    }
    let (_, results) = results::find(&packet.data)?;
    let mut value = results.json();
    value["seen"] = json!(now_ms());
    if let Some(duty) = duty.take() {
        value["duty"] = json!(duty);
    }
    Some(value)
}

/// Runs until `on_found` says to stop.
pub fn watch(on_found: impl Fn(Value) -> bool) {
    let Some(duties) = Duties::load() else { return };
    let mut duty = None;
    let mut running = true;
    while running {
        for path in pipe::find() {
            let Ok(mut pipe) = OpenOptions::new().read(true).write(true).open(path) else {
                continue;
            };
            // New every time, as it needs the whole match.
            let mut crystal = Crystal::default();
            // It ends when the game or ACT closes, and they can come back.
            let _ = pipe::listen(&mut pipe, |message| {
                let Message::Packet(packet) = message else {
                    return;
                };
                if let Some(seen) = crystal.add(&packet) {
                    running &= on_found(seen);
                }
                if let Some(found) = read(&packet, &duties, &mut duty) {
                    running &= on_found(found);
                }
            });
        }
        sleep(Duration::from_secs(3));
    }
}
