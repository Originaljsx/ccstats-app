import type { LogMatch } from 'pvp-log';
import { expect, test } from 'vitest';
import { resultsOf, type GameResults } from '../src/data/results';

const START = Date.parse('2026-12-31T06:00:00Z');
const names = ['Alice Aa', 'Bob Bb'];
const rank = { tier: 0, riser: 0, stars: 0, credit: 0 };
const match = {
  start: START,
  end: START + 300_000,
  players: names.map((name, i) => ({ id: `${i}`, name })),
  stats: {
    0: { scores: { damageDealt: 500_000 } },
    1: { scores: { damageDealt: 700_000 } },
  },
} as unknown as LogMatch;
const results = (seen: number, damage: number[], duration = 300) =>
  ({
    seen: START + seen * 1000,
    duration,
    before: rank,
    after: rank,
    result: 1,
    progress: [1000, 0],
    players: names.map((name, i) => ({ name, damageDealt: damage[i] })),
  }) as GameResults;

test('finds the results, also if the clock is minutes off', () => {
  const right = results(460, [501_000, 699_000]);
  const rematch = results(300, [300_000, 900_000]);
  expect(resultsOf(match, [rematch, right])).toBe(right);
  expect(resultsOf(match, [rematch])).toBeUndefined();
  expect(
    resultsOf(match, [results(460, [500_000, 700_000], 200)]),
  ).toBeUndefined();
});
