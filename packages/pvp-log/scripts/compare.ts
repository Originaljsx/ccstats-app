/**
 * Compares the scores read from logs with the ones PvP Tracker Plus saved.
 * Prints jobs and numbers, no names.
 *
 * npx vite-node packages/pvp-log/scripts/compare.ts <matches.json> <folder>...
 *
 * matches.json: [{ matchStart (epoch ms), arena, matchType, duration, teams: {
 * Astra, Umbra: { players: [{ name, job, kills, deaths, assists, damageDealt,
 * damageTaken, hpRestored, timeOnCrystal }] } } }]
 */
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { MatchReader, timeOnCrystal, type LogMatch } from '../src/index';

const KEYS = [
  'damageDealt',
  'damageTaken',
  'hpRestored',
  'kills',
  'deaths',
  'assists',
  'timeOnCrystal',
] as const;
type Key = (typeof KEYS)[number];
type Scores = Record<Key, number>;
type Saved = {
  matchStart: number;
  /** Seconds. */
  duration: number;
  arena: string;
  teams: Record<
    'Astra' | 'Umbra',
    { players: ({ name: string; job: string } & Scores)[] }
  >;
};
type Row = { match: string; folder: string; job: string } & Record<
  Key,
  [ours: number, saved: number]
>;

/** The PC's clock can be minutes off. */
const MAX_APART_MS = 600_000;
const WORST = 12;

const [matchesFile = '', ...folders] = process.argv.slice(2);
const saved: Saved[] = JSON.parse(fs.readFileSync(matchesFile, 'utf8'));
const playersOf = ({ teams }: Saved) => [
  ...teams.Astra.players,
  ...teams.Umbra.players,
];

const read = async (file: string) => {
  const reader = new MatchReader();
  const found: LogMatch[] = [];
  const lines = readline.createInterface({ input: fs.createReadStream(file) });
  for await (const line of lines) {
    const match = reader.add(line);
    if (match) found.push(match);
  }
  const last = reader.rest();
  return last ? [...found, last] : found;
};

const scoresOf = (match: LogMatch) => {
  const times = match.replay ? timeOnCrystal(match.replay) : undefined;
  return new Map(
    match.players.map(({ id, name }) => {
      const { scores } = match.stats[id] ?? {};
      const ours: Scores = {
        damageDealt: scores?.damageDealt ?? 0,
        damageTaken: scores?.damageTaken ?? 0,
        hpRestored: scores?.hpRestored ?? 0,
        kills: scores?.kills ?? 0,
        deaths: scores?.deaths ?? 0,
        assists: scores?.assists ?? 0,
        timeOnCrystal: times?.get(id) ?? 0,
      };
      return [name, ours] as const;
    }),
  );
};

const rows: Row[] = [];
/** "start arena" -> folder -> scores in the same order. */
const byMatch = new Map<string, Map<string, string>>();
const unsaved: string[] = [];

const compare = (match: LogMatch, folder: string) => {
  const ours = scoresOf(match);
  const label = `${new Date(match.start).toISOString().slice(0, 16)} ${match.arena}`;
  const text = JSON.stringify([...ours].sort(([a], [b]) => (a < b ? -1 : 1)));
  const inFolders = byMatch.get(label) ?? new Map<string, string>();
  byMatch.set(label, inFolders.set(folder, text));
  const apart = (m: Saved) => Math.abs(m.matchStart - match.start);
  const [theirs] = saved
    .filter(
      (m) =>
        m.arena === match.arena &&
        apart(m) < MAX_APART_MS &&
        Math.abs(m.duration - (match.end - match.start) / 1000) < 3 &&
        playersOf(m).filter((p) => ours.has(p.name)).length >= 8,
    )
    .toSorted((a, b) => apart(a) - apart(b));
  if (!theirs) {
    unsaved.push(label);
    return;
  }
  for (const player of playersOf(theirs)) {
    const mine = ours.get(player.name);
    if (!mine) continue;
    const pairs = Object.fromEntries(
      KEYS.map((key) => [key, [mine[key], player[key] ?? 0]]),
    ) as Record<Key, [number, number]>;
    rows.push({ match: label, folder, job: player.job, ...pairs });
  }
};

const offBy = (row: Row, key: Key) => row[key][0] - row[key][1];
const share = (row: Row, key: Key) => offBy(row, key) / (row[key][1] || 1);
const percent = (n: number) => `${(100 * n).toFixed(2)}%`;
const mean = (all: number[]) =>
  all.reduce((sum, n) => sum + n, 0) / (all.length || 1);

const summary = (title: string, some: Row[]) => {
  console.log(`\n${title}: ${some.length} players`);
  for (const key of KEYS) {
    const exact = some.filter((r) => offBy(r, key) === 0).length;
    const off = mean(some.map((r) => Math.abs(share(r, key))));
    const bias = mean(some.map((r) => share(r, key)));
    console.log(
      `  ${key}: exact ${exact}, off ${percent(off)}, bias ${percent(bias)}`,
    );
  }
};

for (const folder of folders) {
  for (const name of fs.readdirSync(folder).sort()) {
    if (!/^Network_.*\.log$/.test(name)) continue;
    const matches = await read(path.join(folder, name));
    matches.forEach((match) => compare(match, folder));
    console.log(`${name}: ${matches.length}`);
  }
}

folders.forEach((folder) =>
  summary(
    folder,
    rows.filter((r) => r.folder === folder),
  ),
);
for (const month of [...new Set(rows.map((r) => r.match.slice(0, 7)))].sort())
  summary(
    month,
    rows.filter((r) => r.match.startsWith(month)),
  );

const jobs = [...new Set(rows.map((r) => r.job))].sort();
console.log('\nBias by job: dealt, taken, restored');
for (const job of jobs) {
  const some = rows.filter((r) => r.job === job);
  const biases = (['damageDealt', 'damageTaken', 'hpRestored'] as const).map(
    (key) => percent(mean(some.map((r) => share(r, key)))),
  );
  console.log(`  ${job} (${some.length}): ${biases.join(', ')}`);
}

for (const key of KEYS) {
  const worst = rows
    .toSorted((a, b) => Math.abs(offBy(b, key)) - Math.abs(offBy(a, key)))
    .slice(0, WORST);
  console.log(`\nWorst ${key}: match, job, ours, saved`);
  for (const r of worst)
    console.log(`  ${r.match} ${r.job} ${r[key].join(' ')}`);
}

const inBoth = [...byMatch].filter(([, found]) => found.size > 1);
const different = inBoth.filter(
  ([, found]) => new Set(found.values()).size > 1,
);
console.log(`\nIn several folders: ${inBoth.length}`);
console.log(`Of those with different scores: ${different.length}`);
different.forEach(([label]) => console.log(`  ${label}`));
console.log(`\nNot in matches.json: ${unsaved.length}`);
