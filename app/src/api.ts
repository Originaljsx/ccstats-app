/** What the window gets from src-tauri, and the saved matches. */
import { Channel, invoke } from '@tauri-apps/api/core';
import type { LogMatch } from 'pvp-log';
import { buildMatch, buildStats, type LogPart } from './data/build';
import { resultsOf, type GameResults } from './data/results';
import { buildTimeline } from './data/timeline';
import { trust, parseJson } from './trust';
import type { Match, MatchStats, MatchTimeline, Replay } from './types';

/** Kept in a file of its own, as it's big. */
export type Details = {
  timeline?: MatchTimeline;
  log?: LogPart;
  replay?: Replay | null;
};

type SiteRequest = {
  method: string;
  /** After /api/v1/. */
  path: string;
  token: string | null;
  body: string | null;
};

const piped = (data: BlobPart, stream: GenericTransformStream) =>
  new Response(new Blob([data]).stream().pipeThrough(stream));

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
  return bytes ? parseJson(new TextDecoder().decode(bytes)) : [];
};

let matches: Promise<Match[]> | undefined;
const listeners = new Set<() => void>();

const saveMatches = async (next: Match[]) => {
  matches = Promise.resolve(next);
  await write(MATCHES, new TextEncoder().encode(JSON.stringify(next)));
  listeners.forEach((listener) => listener());
};

const readDetails = async (id: string): Promise<Details> => {
  const bytes = await read(detailsFile(id));
  if (!bytes) return {};
  const json = piped(bytes, new DecompressionStream('gzip'));
  return parseJson(await json.text());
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

const results: GameResults[] = [];

/** One at a time, so that none is lost. */
let saving: Promise<unknown> = Promise.resolve();
const save = (change: () => Promise<void>) => {
  saving = saving
    .then(change)
    .catch((error: unknown) => console.warn('Not saved:', error));
  return saving;
};

const SAME_MATCH_MS = 30_000;

const saveMatch = async (log: LogMatch) => {
  const found = resultsOf(log, results);
  const match = buildMatch(log, found);
  const known = await getMatches();
  // ACT and IINACT can have the same match a moment apart.
  const before = known.find(
    (m) =>
      m.arena === match.arena &&
      Math.abs((m.matchStart ?? 0) - log.start) < SAME_MATCH_MS,
  );
  const isBetter = !match.estimated || before?.readBy !== match.readBy;
  if (before && !(before.estimated && isBetter)) return;
  match.id = before?.id ?? match.id;
  const { players, stats, deaths, keyActions, replay } = log;
  const details: Details = {
    timeline: buildTimeline(log),
    log: { players, stats, deaths, keyActions },
    replay,
  };
  const file = piped(JSON.stringify(details), new CompressionStream('gzip'));
  await write(detailsFile(match.id), new Uint8Array(await file.arrayBuffer()));
  const { isBookmarked, tags } = before ?? {};
  await saveMatches([
    ...known.filter((m) => m.id !== match.id),
    { ...match, isBookmarked, tags },
  ]);
};

export const api = {
  getMatches,
  /** Calls back when a match was added or changed. */
  onMatches: (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
  saveMatch: (log: LogMatch) => save(() => saveMatch(log)),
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

  /** `since` is the last log that was read, or empty for all of them. */
  openLogs: (source: string, since: string) =>
    invoke('open_logs', { source, since }),
  /** The next lines. Waits a second if there aren't any. */
  readLogs: async () =>
    trust<{ file: string | null; text: string }>(await invoke('read_logs')),
  watchResults: (onResults: () => void) =>
    invoke('watch_results', {
      onResults: new Channel<GameResults>((seen) => {
        results.push(seen);
        onResults();
      }),
    }),
};
