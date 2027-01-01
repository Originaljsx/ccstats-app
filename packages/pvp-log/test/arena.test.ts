import { expect, test } from 'vitest';
import { ArenaTracker } from '../src/arena';
import { splitLine } from '../src/line';

const S = Date.parse('2026-12-12T06:00:00.000Z');
const A = '10000001';
const B = '10000002';
const NPC = '40000010';

const npc = (name: number, x: number, y: number) =>
  `03|ts|${NPC}||00|1|0000|00||${name}|1|1|1|0|0|||${x}|${y}|0|0|hash`;
const action = (id: number, on: string, flags = '0', value = '0') =>
  `21|ts|${NPC}||${id.toString(16)}||${on}||${flags}|${value}|hash`;
const gained = (status: number, on: string, stacks = '00') =>
  `26|ts|${status.toString(16)}||10.00|E0000000||${on}||${stacks}|hash`;

const run = (lines: [ms: number, line: string][]) => {
  const tracker = new ArenaTracker(S);
  tracker.add(splitLine('33|ts|80039C68|40000001|12C|hash'), S);
  for (const [ms, line] of lines) tracker.add(splitLine(line), S + ms);
  return tracker.result();
};

test('an eruption is one event, and each new stack of Hardcore is another', () => {
  const { events, specials } = run([
    [60_000, npc(11351, 0, 0)],
    [63_000, npc(11351, 10, 0)],
    [70_000, gained(2994, A, '01')],
    [71_000, gained(2994, A, '01')],
    [72_000, gained(2994, A, '02')],
    [72_000, gained(2994, NPC, '02')],
  ]);
  expect(events).toEqual([
    { t: S + 60_000, kind: 'Eruption', players: [], value: 0 },
    { t: S + 70_000, kind: 'BombCore', players: [A], value: 1 },
    { t: S + 72_000, kind: 'BombCore', players: [A], value: 2 },
  ]);
  expect(specials).toEqual([S + 57_000]);
});

test('only those on a feather are listed for the turbulence', () => {
  const { events } = run([
    [70_000, action(28728, B)],
    [70_100, action(28727, A)],
  ]);
  expect(events).toEqual([
    { t: S + 70_000, kind: 'Turbulence', players: [A], value: 0 },
  ]);
});

test('a trick floor flips even if nobody is on it', () => {
  const { events, markers } = run([
    [500, npc(12317, 30, 10)],
    [9000, action(32364, 'E0000000')],
  ]);
  expect(events).toEqual([]);
  expect(markers.find((m) => m.kind === 'Flip')).toMatchObject({
    start: S + 9000,
    x: 30,
    y: 10,
  });
});
