/** Reads ACT's log while the app is open and saves the matches in it. */
import { MatchReader, type LogMatch } from 'pvp-log';
import { api } from './api';
import { website } from './upload/service';

/** Without the results screen, a match is saved once it can't come anymore. */
const RESULTS_WAIT_MS = 30_000;

/** Without new lines, the match is over. */
const QUIET_MS = 5000;

const LAST_LOG_KEY = 'ccstats.lastLog';
const RETRY_MS = 5000;

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

export const startReader = async () => {
  const reader = new MatchReader();
  let last: LogMatch | undefined;
  let readAt = 0;

  const save = async (match: LogMatch) => {
    await api.saveMatch(match);
    website.sendNew();
  };
  const ended = (match: LogMatch) => {
    last = match;
    const isOld = Date.now() - match.end > RESULTS_WAIT_MS;
    if (isOld) return api.saveMatch(match);
    setTimeout(() => void save(match), RESULTS_WAIT_MS);
    return undefined;
  };

  void api.watchResults(() => {
    // They can also come before the end of the match does.
    if (last) void save(last);
  });
  website.sendNew();
  await api.openLogs(localStorage.getItem(LAST_LOG_KEY) ?? '');
  const readNext = async () => {
    const { file, text } = await api.readLogs();
    if (file) localStorage.setItem(LAST_LOG_KEY, file);
    if (text) readAt = Date.now();
    const rest = Date.now() - readAt > QUIET_MS && reader.rest();
    if (rest) await ended(rest);
    for (const line of text.split(/\r?\n/)) {
      const match = reader.add(line);
      if (match) await ended(match);
    }
  };
  for (;;) {
    try {
      await readNext();
    } catch (error) {
      console.warn('Log not read:', error);
      await wait(RETRY_MS);
    }
  }
};
