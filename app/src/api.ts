/** What the window gets from src-tauri, and the saved matches. */
import { Channel, invoke } from '@tauri-apps/api/core';
import type { LogMatch } from 'pvp-log';
import {
  pack,
  READER_VERSION,
  readMatch,
  withoutGuesses,
  withoutOldCrystal,
  type Details,
  type Seen,
} from './data/build';
import {
  withCrystalOf,
  type GameCrystal,
  type GameKit,
  type GameResults,
} from './data/results';
import { buildStats } from './data/stats';
import { trust, parseJson } from './trust';
import type { Match, MatchStats } from './types';

/** A match that was read, and its details as they're saved. */
export type ReadMatch = { match: Match; details: ArrayBuffer };

/** From entering an arena until the next place. */
export type Visit = {
  from: number;
  to: number;
  /** The time in the log. */
  entered: string;
  /** The line that says who is playing. */
  player: string;
};
type Visits = { visits: Visit[]; rest: number; player: string };

type SiteRequest = {
  method: string;
  /** After /api/v1/. */
  path: string;
  token: string | null;
  body: string | null;
};

const read = async (name: string) => {
  const bytes = trust<ArrayBuffer>(await invoke('read_file', { name }));
  return bytes.byteLength ? bytes : undefined;
};

const write = (name: string, bytes: Uint8Array) =>
  invoke('write_file', bytes, { headers: { name } });

const MATCHES = 'matches.json';
const detailsFile = (id: string) => `details/${id}.json.gz`;

const readMatches = async (): Promise<Match[]> => {
  const bytes = await read(MATCHES);
  const all: Match[] = bytes ? parseJson(new TextDecoder().decode(bytes)) : [];
  return all.map(withoutGuesses);
};

let matches: Promise<Match[]> | undefined;
const listeners = new Set<() => void>();

const saveMatches = async (next: Match[]) => {
  matches = Promise.resolve(next);
  await write(MATCHES, new TextEncoder().encode(JSON.stringify(next)));
  listeners.forEach((listener) => listener());
};

const unpack = async (bytes: ArrayBuffer): Promise<Details> => {
  const json = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'));
  return parseJson(await new Response(json).text());
};

const readDetails = async (id: string): Promise<Details> => {
  const bytes = await read(detailsFile(id));
  return bytes ? withoutOldCrystal(await unpack(bytes)) : {};
};

/** The open match is asked for by several tabs. */
let latest: { id: string; details: Promise<Details> } | undefined;
const detailsOf = (id: string) => {
  if (latest?.id !== id) latest = { id, details: readDetails(id) };
  return latest.details;
};

const getMatches = () => {
  matches ??= readMatches();
  return matches;
};

export type LogFolder = {
  path: string;
  exists: boolean;
  logs: number;
  /** Name of the newest log. */
  newest: string | null;
};

const SEEN = 'seen.json';
/** How many are kept. The app can close before the log has the match. */
const KEPT = { results: 100, kits: 300, crystals: 10 };

const readSeen = async (): Promise<Seen> => {
  const empty = { results: [], kits: [], crystals: [] };
  const bytes = await read(SEEN);
  if (!bytes) return empty;
  try {
    return { ...empty, ...parseJson<Seen>(new TextDecoder().decode(bytes)) };
  } catch {
    return empty;
  }
};

let allSeen: Promise<Seen> | undefined;
const getSeen = () => {
  allSeen ??= readSeen();
  return allSeen;
};

const keep = async (found: GameResults | GameKit | GameCrystal) => {
  const seen = await getSeen();
  if ('kit' in found) {
    seen.kits = [...seen.kits, found].slice(-KEPT.kits);
    return;
  }
  if ('crystal' in found)
    seen.crystals = [...seen.crystals, found].slice(-KEPT.crystals);
  else seen.results = [...seen.results, found].slice(-KEPT.results);
  const bytes = new TextEncoder().encode(JSON.stringify(seen));
  await write(SEEN, bytes);
};

/** One at a time, so that none is lost. */
let saving: Promise<unknown> = Promise.resolve();
const save = (change: () => Promise<void>) => {
  saving = saving
    .then(change)
    .catch((error: unknown) => console.warn('Not saved:', error));
  return saving;
};

const SAME_MATCH_MS = 30_000;

/** The saved match that `match` is, if it's known. */
const knownAs = (known: Match[], match: Match) =>
  // ACT and IINACT can have the same match a moment apart.
  known.find(
    (m) =>
      m.arena === match.arena &&
      Math.abs((m.matchStart ?? 0) - (match.matchStart ?? 0)) < SAME_MATCH_MS,
  );

/** The kits and the crystal the game told about aren't in every log. */
const withOldSeen = async (id: string, details: ArrayBuffer) => {
  const before = await readDetails(id);
  const { pickups = [] } = before.timeline ?? {};
  const hasCrystal = before.replay?.hasGameCrystal;
  if (!pickups.length && !hasCrystal) return details;
  const next = await unpack(details);
  const { timeline } = next;
  if (!timeline) return details;
  const hasMore = pickups.length > (timeline.pickups?.length ?? 0);
  const all = hasMore ? { ...next, timeline: { ...timeline, pickups } } : next;
  return pack(hasCrystal ? withCrystalOf(all, before) : all);
};

/** What's saved for a match that was read, if it's any better than before. */
const betterOf = (before: Match | undefined, match: Match) => {
  if (!before) return match;
  const isNewer = before.readBy !== match.readBy;
  if (!match.estimated) return before.estimated ? match : undefined;
  if (!isNewer) return undefined;
  return before.estimated ? match : { ...before, readBy: match.readBy };
};

const addMatches = async (found: ReadMatch[]) => {
  let known = await getMatches();
  const files: Promise<unknown>[] = [];
  for (const { match, details } of found) {
    const before = knownAs(known, match);
    const better = betterOf(before, match);
    if (!better) continue;
    const { id = match.id, isBookmarked, tags } = before ?? {};
    const packed = before ? await withOldSeen(id, details) : details;
    files.push(write(detailsFile(id), new Uint8Array(packed)));
    if (latest?.id === id) latest = undefined;
    known = known.filter((m) => m !== before);
    known.push({ ...better, id, isBookmarked, tags });
  }
  if (!files.length) return;
  await Promise.all(files);
  await saveMatches(known);
};

export const api = {
  getMatches,
  /** Calls back when a match was added or changed. */
  onMatches: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  saveMatch: (log: LogMatch) =>
    save(async () => addMatches([await readMatch(log, await getSeen())])),
  getSeen,
  addMatches: (found: ReadMatch[]) => save(() => addMatches(found)),
  /** When the arenas were entered that don't need to be read again. */
  getEntered: async () =>
    new Set(
      (await getMatches())
        .filter((m) => m.readBy === READER_VERSION)
        .map((m) => m.dutyStart),
    ),
  updateMatches: (ids: string[], change: (match: Match) => Partial<Match>) => {
    const wanted = new Set(ids);
    return save(async () => {
      const known = await getMatches();
      await saveMatches(
        known.map((m) => (wanted.has(m.id) ? { ...m, ...change(m) } : m)),
      );
    });
  },

  getDetails: readDetails,
  getTimeline: async (id: string) => (await detailsOf(id)).timeline,
  getReplay: async (id: string) => (await detailsOf(id)).replay ?? null,
  /** Null if there's no log of the match. */
  getLogStats: async (id: string): Promise<MatchStats | null> => {
    const { log } =
      latest?.id === id ? await latest.details : await readDetails(id);
    return log ? buildStats(log) : null;
  },

  getModel: async (path: string) => {
    const bytes = trust<ArrayBuffer>(await invoke('model', { path }));
    return bytes.byteLength ? new Uint8Array(bytes) : undefined;
  },

  /** `status` is 0 if the website can't be reached. */
  callSite: async (request: SiteRequest) =>
    trust<{ status: number; text: string }>(
      await invoke('call_site', { request }),
    ),
  /** The version that's downloaded, if there's a newer one. */
  findUpdate: async () => trust<string | null>(await invoke('find_update')),
  /** Closes the app and starts the new one. */
  installUpdate: () => invoke('install_update'),

  /** In the browser. Only ccstats and the Lodestone are allowed. */
  openLink: (url: string) => void invoke('plugin:opener|open_url', { url }),

  /** Where the logs of a source are. */
  findLogs: async (source: string) =>
    trust<LogFolder>(await invoke('find_logs', { source })),
  /** Null if it was cancelled. */
  chooseFolder: async (source: string) =>
    trust<string | null>(await invoke('choose_folder', { source })),
  /** Oldest first. */
  listLogs: async (source: string) =>
    trust<string[]>(await invoke('list_logs', { source })),
  findVisits: async (source: string, file: string) =>
    trust<Visits>(await invoke('find_visits', { source, file })),
  readVisit: async (source: string, file: string, { from, to }: Visit) =>
    trust<ArrayBuffer>(await invoke('read_visit', { source, file, from, to })),
  /** Follows the log `file` from there, and the ones after it. */
  openLogs: (source: string, file: string, at: number) =>
    invoke('open_logs', { source, file, at }),
  /** The next lines. Waits a second if there aren't any. */
  readLogs: async () =>
    trust<{ file: string | null; text: string }>(await invoke('read_logs')),
  /** Keeps what the game says, and calls back for the results screen. */
  watchResults: (onResults: () => void) =>
    invoke('watch_results', {
      onResults: new Channel<GameResults | GameKit | GameCrystal>((seen) => {
        void save(() => keep(seen));
        if ('result' in seen) onResults();
      }),
    }),
};
