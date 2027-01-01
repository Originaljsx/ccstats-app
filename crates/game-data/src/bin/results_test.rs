//! Checks that the results screen can be read while ACT runs. Run it, play a
//! match, and compare what it prints with the game.

use game_data::frame::{handshake, Frames, Message, OutOfStep, Packet};
use game_data::results::{self, Results};
use game_data::zone::Duties;
use serde_json::{json, Value};
use std::collections::{HashSet, VecDeque};
use std::fs::{self, File, OpenOptions};
use std::io::{self, Read, Write};
use std::path::PathBuf;
use std::process::Command;
use std::thread::sleep;
use std::time::{Duration, SystemTime, UNIX_EPOCH};

const PIPES: &str = r"\\.\pipe\";
const PIPE_PREFIX: &str = "deucalion-";
const GAME: &str = "ffxiv_dx11.exe";

const ADMIN: &str = "\
Not allowed to connect. Close this, right-click it, and choose Run as administrator.
接続できません。閉じてから右クリックし「管理者として実行」を選んでください。";

/// Big enough to hold ten players.
const ROSTER_SIZE: usize = 600;
const KEPT_PACKETS: usize = 200;
const MAX_HINTS: usize = 300;
/// Around each name, where a player's rank could be.
const NEAR_NAME: isize = 96;
/// Ranks go up to 8 (Ultima).
const MAX_RANK: u8 = 8;

const INTRO: &str = "\
ccstats results test

1. Start ACT with its FFXIV plugin, then the game.
2. Leave this window open and play one ranked and one casual Crystalline
   Conflict match.
3. Compare the scores shown here with the game's results screen.
4. Send results-test.txt, which is next to this program. It holds the
   scoreboards, so it has the players' names. It has no chat and no account IDs.

1. ACT（FFXIVプラグイン）を起動し、ゲームを起動してください。
2. この画面を開いたまま、クリスタルコンフリクトを
   ランクマッチとカジュアルマッチで1回ずつプレイしてください。
3. ここに表示されるスコアを、ゲームのリザルト画面と比べてください。
4. このプログラムと同じ場所にある results-test.txt を送ってください。
   スコアボードのプレイヤー名が含まれます。チャットやアカウントIDは含まれません。
";

struct Report(Option<File>);

impl Report {
    fn open() -> Self {
        let path = std::env::current_exe()
            .ok()
            .and_then(|exe| Some(exe.parent()?.join("results-test.txt")))
            .unwrap_or_else(|| PathBuf::from("results-test.txt"));
        let file = OpenOptions::new().create(true).append(true).open(&path);
        if let Err(error) = &file {
            println!("Can't write {}: {error}", path.display());
        }
        Self(file.ok())
    }

    fn write(&mut self, kind: &str, data: Value) {
        let time = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_or(0, |time| time.as_secs());
        if let Some(file) = &mut self.0 {
            let line = json!({ "time": time, "kind": kind, "data": data });
            if let Err(error) = writeln!(file, "{line}") {
                println!("Can't write the file: {error}");
            }
        }
    }
}

struct Listener {
    duties: Duties,
    report: Report,
    zones: HashSet<(u16, u16)>,
    hints: HashSet<(u16, u16)>,
    /// In memory only, for finding where ranks are once the names are known.
    big: VecDeque<Packet>,
    packets: u64,
}

impl Listener {
    fn on_packet(&mut self, packet: Packet) {
        self.packets += 1;
        if self.packets == 1 {
            println!("Receiving data from the game. / ゲームのデータを受信中です。");
        }
        if let Some(found) = self.duties.find(&packet.data) {
            if self.zones.insert((packet.opcode, found.duty.id)) {
                println!("Entering {} ({})", found.duty.map, found.duty.kind);
                self.report.write(
                    "zone",
                    json!({
                        "opcode": packet.opcode,
                        "size": packet.data.len(),
                        "duty": found.duty.id,
                        "map": found.duty.map,
                        "type": found.duty.kind,
                        "dutyAt": found.duty_at,
                        "territoryAt": found.territory_at,
                    }),
                );
            }
        }
        if let Some((value, at)) = self.duties.hint(&packet.data) {
            if self.hints.len() < MAX_HINTS && self.hints.insert((packet.opcode, value)) {
                self.report.write(
                    "hint",
                    json!({
                        "opcode": packet.opcode,
                        "size": packet.data.len(),
                        "value": value,
                        "at": at,
                    }),
                );
            }
        }
        if let Some((at, results)) = results::find(&packet.data) {
            self.on_results(&packet, at, &results);
            return;
        }
        if packet.data.len() >= ROSTER_SIZE {
            if self.big.len() == KEPT_PACKETS {
                self.big.pop_front();
            }
            self.big.push_back(packet);
        }
    }

    fn on_results(&mut self, packet: &Packet, at: usize, results: &Results) {
        print_results(results);
        self.report.write(
            "results",
            json!({
                "opcode": packet.opcode,
                "size": packet.data.len(),
                "at": at,
                "results": results.json(),
            }),
        );
        for packet in self.big.drain(..) {
            if let Some(roster) = roster(&packet, results) {
                self.report.write("roster", roster);
            }
        }
        // A casual and a ranked match on the same map should both be reported.
        self.zones.clear();
    }
}

/// Where a packet has the players' names, and the small numbers near them that
/// could be their rank and riser.
fn roster(packet: &Packet, results: &Results) -> Option<Value> {
    let data = &packet.data;
    let names: Vec<(usize, u8)> = results
        .players
        .iter()
        .filter_map(|player| {
            let name = player.name.as_bytes();
            let at = data.windows(name.len()).position(|part| part == name)?;
            Some((at, player.tier))
        })
        .collect();
    if names.len() < 5 {
        return None;
    }
    let small: Vec<Value> = (-NEAR_NAME..NEAR_NAME)
        .filter_map(|delta| {
            let values: Vec<u8> = names
                .iter()
                .map(|(at, _)| data.get(at.checked_add_signed(delta)?).copied())
                .collect::<Option<_>>()?;
            let varied = values.iter().any(|value| *value != values[0]);
            (varied && values.iter().all(|value| *value <= MAX_RANK))
                .then(|| json!({ "delta": delta, "values": values }))
        })
        .collect();
    Some(json!({
        "opcode": packet.opcode,
        "size": data.len(),
        "namesAt": names.iter().map(|(at, _)| at).collect::<Vec<_>>(),
        "tiers": names.iter().map(|(_, tier)| tier).collect::<Vec<_>>(),
        "near": small,
    }))
}

fn print_results(results: &Results) {
    println!(
        "\nResults / リザルト  {}:{:02}   Astra {:.1}%  Umbra {:.1}%",
        results.duration / 60,
        results.duration % 60,
        f64::from(results.progress[0]) / 10.0,
        f64::from(results.progress[1]) / 10.0,
    );
    println!(
        "Rank: tier {} riser {} stars {} credit {}  ->  tier {} riser {} stars {} credit {}",
        results.before.tier,
        results.before.riser,
        results.before.stars,
        results.before.credit,
        results.after.tier,
        results.after.riser,
        results.after.stars,
        results.after.credit,
    );
    println!(
        "{:<6}{:<32}{:>3}{:>4}{:>4}{:>10}{:>10}{:>10}{:>7}",
        "Team", "Name", "K", "D", "A", "Damage", "Taken", "Healed", "Time"
    );
    for player in &results.players {
        println!(
            "{:<6}{:<32}{:>3}{:>4}{:>4}{:>10}{:>10}{:>10}{:>4}:{:02}",
            if player.team == 0 { "Astra" } else { "Umbra" },
            player.name,
            player.kills,
            player.deaths,
            player.assists,
            player.damage_dealt,
            player.damage_taken,
            player.hp_restored,
            player.time_on_crystal / 60,
            player.time_on_crystal % 60,
        );
    }
}

/// Deucalion names its pipe after the game's process ID.
fn find_pipes() -> Vec<PathBuf> {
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

fn listen(pipe: &mut (impl Read + Write), listener: &mut Listener) -> io::Result<()> {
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
                Ok(Some(Message::Packet(packet))) => listener.on_packet(packet),
                Ok(Some(Message::Debug(text))) => listener.report.write("deucalion", json!(text)),
                Ok(Some(Message::Other)) => {}
                Ok(None) => break,
                Err(OutOfStep) => return Err(io::Error::other("lost track of the data")),
            }
        }
    }
}

fn main() {
    println!("{INTRO}");
    let Some(duties) = Duties::load() else {
        println!("The duty list is broken.");
        return;
    };
    let mut listener = Listener {
        duties,
        report: Report::open(),
        zones: HashSet::new(),
        hints: HashSet::new(),
        big: VecDeque::new(),
        packets: 0,
    };
    listener
        .report
        .write("start", json!(env!("CARGO_PKG_VERSION")));
    let mut status = "";
    loop {
        let pipes = find_pipes();
        if pipes.is_empty() {
            say(
                &mut status,
                "Waiting for the game. / ゲームを待っています。",
            );
        }
        for path in pipes {
            let result = OpenOptions::new()
                .read(true)
                .write(true)
                .open(path)
                .and_then(|mut pipe| {
                    say(&mut status, "Connected. / 接続しました。");
                    listener.report.write("connected", Value::Null);
                    listen(&mut pipe, &mut listener)
                });
            let Err(error) = result else { continue };
            say(
                &mut status,
                match error.kind() {
                    io::ErrorKind::NotFound => {
                        "The game is running. Waiting for ACT. / ACTを待っています。"
                    }
                    io::ErrorKind::PermissionDenied => ADMIN,
                    _ => "Connection lost, trying again. / 接続が切れました。再接続します。",
                },
            );
            if error.kind() != io::ErrorKind::NotFound {
                listener.report.write("error", json!(error.to_string()));
            }
        }
        sleep(Duration::from_secs(3));
    }
}

/// Prints only what's new.
fn say(status: &mut &'static str, text: &'static str) {
    if *status != text {
        println!("{text}");
        *status = text;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    struct FakePipe(io::Cursor<Vec<u8>>, Vec<u8>);

    impl Read for FakePipe {
        fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
            let size = buffer.len().min(700);
            self.0.read(&mut buffer[..size])
        }
    }

    impl Write for FakePipe {
        fn write(&mut self, data: &[u8]) -> io::Result<usize> {
            self.1.write(data)
        }
        fn flush(&mut self) -> io::Result<()> {
            Ok(())
        }
    }

    fn recv(opcode: u16, payload: &[u8]) -> Vec<u8> {
        let mut data = vec![0; 32];
        data[18..20].copy_from_slice(&opcode.to_le_bytes());
        data.extend(payload);
        let mut out = ((data.len() + 9) as u32).to_le_bytes().to_vec();
        out.extend([3, 1, 0, 0, 0]);
        out.extend(data);
        out
    }

    #[test]
    fn finds_the_game() {
        let csv = "\"ffxiv_dx11.exe\",\"1234\",\"Console\",\"1\",\"2,000 K\"\r\nINFO: none\r\n";
        assert_eq!(process_ids(csv), [1234]);
    }

    #[test]
    fn a_match_from_zoning_in_to_the_results() -> Result<(), Box<dyn std::error::Error>> {
        let mut zone = vec![0; 100];
        zone[2..4].copy_from_slice(&1032u16.to_le_bytes());
        zone[6..8].copy_from_slice(&838u16.to_le_bytes());
        let mut intro = vec![0xFF; 1000];
        for i in 0..10u8 {
            let at = 100 * usize::from(i);
            intro[at + 20] = i % 8;
            let name = format!("Player {}test\0", char::from(b'A' + i));
            intro[at + 24..at + 24 + name.len()].copy_from_slice(name.as_bytes());
        }
        let stream = [
            recv(0x111, &zone),
            recv(0x222, &intro),
            recv(0x333, &results::sample()),
        ]
        .concat();
        let path = std::env::temp_dir().join(format!("results-test-{}", std::process::id()));
        let mut listener = Listener {
            duties: Duties::load().ok_or("duties")?,
            report: Report(Some(File::create(&path)?)),
            zones: HashSet::new(),
            hints: HashSet::new(),
            big: VecDeque::new(),
            packets: 0,
        };
        let mut pipe = FakePipe(io::Cursor::new(stream), vec![]);
        listen(&mut pipe, &mut listener)?;
        let text = fs::read_to_string(&path)?;
        fs::remove_file(&path)?;
        let lines = text
            .lines()
            .map(serde_json::from_str::<Value>)
            .collect::<Result<Vec<_>, _>>()?;
        let kinds: Vec<_> = lines
            .iter()
            .filter_map(|line| line["kind"].as_str())
            .collect();
        assert_eq!(kinds, ["zone", "hint", "results", "roster"]);
        assert_eq!(lines[0]["data"]["type"], "Ranked");
        assert_eq!(lines[2]["data"]["results"]["duration"], 245);
        assert_eq!(lines[3]["data"]["near"][0]["delta"], -4);
        assert!(!text.contains("170, 170"));
        assert_eq!(pipe.1, handshake("CCSTATS"));
        Ok(())
    }
}
