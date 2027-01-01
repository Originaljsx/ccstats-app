/**
 * How far the crystal is from the middle, in percent of the way to a goal.
 * The tracks run along the map's axes and each half is 120 yalms long.
 */
import type { Arena } from './data';
import type { Point } from './teams';
import { isPlayer } from './tracker';
import type { Replay } from './types';

const HALF = 120;

/**
 * Corners from the middle towards the goal Astra pushes to. The logs these are
 * from don't all reach the goal. Distance past the last corner is added up.
 */
const TRACKS: Record<Arena, [x: number, y: number][]> = {
  Palaistra: [
    [0, 0],
    [10, 0],
    [10, -30],
    [30, -30],
    [30, 10],
    [50, 10],
  ],
  VolcanicHeart: [
    [0, -35],
    [15, -35],
    [15, -5],
    [30, -5],
  ],
  CloudNine: [
    [0, 0],
    [60, 0],
    [60, -30],
    [90, -30],
  ],
  ClockworkCastleTown: [
    [0, 0],
    [0, -30],
    [60, -30],
  ],
  RedSands: [
    [0, 0],
    [40, 0],
    [40, 20],
    [60, 20],
    [60, 40],
  ],
  BaysideBattleground: [
    [100, 100],
    [110, 100],
    [110, 150],
    [140, 150],
  ],
  ArcheiaHarmonias: [
    [100, 100],
    [100, 70],
  ],
};

const manhattan = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/** The Volcanic Heart is mirrored, the others are turned by 180 degrees. */
const otherHalf = (arena: Arena, p: Point): Point => {
  const [[x, y] = [0, 0]] = TRACKS[arena];
  return { x: 2 * x - p.x, y: arena === 'VolcanicHeart' ? p.y : 2 * y - p.y };
};

/** Yalms from the middle, and how far off the track the point is. */
const along = (arena: Arena, p: Point) => {
  const corners = TRACKS[arena].map(([x, y]) => ({ x, y }));
  let passed = 0;
  let best = { far: Infinity, at: 0 };
  corners.slice(1).forEach((to, i) => {
    const from = corners[i] ?? to;
    const nearest = {
      x: Math.min(
        Math.max(p.x, Math.min(from.x, to.x)),
        Math.max(from.x, to.x),
      ),
      y: Math.min(
        Math.max(p.y, Math.min(from.y, to.y)),
        Math.max(from.y, to.y),
      ),
    };
    const far = manhattan(nearest, p);
    if (far < best.far) best = { far, at: passed + manhattan(from, nearest) };
    passed += manhattan(from, to);
  });
  const isPastEnd = passed < HALF && best.at === passed;
  return isPastEnd ? { far: 0, at: passed + best.far } : best;
};

/** Positive if Astra is ahead. */
export const crystalPercent = (arena: Arena, p: Point) => {
  const astra = along(arena, p);
  const umbra = along(arena, otherHalf(arena, p));
  const ahead = astra.far <= umbra.far;
  const { at } = ahead ? astra : umbra;
  return ((ahead ? 1 : -1) * Math.min(at, HALF) * 100) / HALF;
};

export type ProgressPoint = { t: number; p: number };

const crystalOf = (replay: Replay) =>
  replay.actors.find((a) => a.kind === 'crystal')?.pos ?? [];

/** Needs OverlayPlugin. Without it the crystal stays where it was first seen. */
export const isCrystalTracked = (replay: Replay) =>
  crystalOf(replay).length > 5;

/** Every time the crystal moved. Times are epoch ms. */
export const crystalProgress = (arena: Arena, replay: Replay) => {
  const points: ProgressPoint[] = [];
  const pos = crystalOf(replay);
  for (let i = 0; i + 4 < pos.length; i += 5) {
    const [t = 0, x = 0, y = 0] = pos.slice(i, i + 3);
    points.push({ t: replay.t0 + t, p: crystalPercent(arena, { x, y }) });
  }
  return points;
};

/** Center to center, in yalms. Closest to the results screens. */
const REACH = 5;
const UNCHAINED_MS = 20_000;
const STEP_MS = 250;

/** Goes through rows of `size` numbers that start with their time. */
const rowReader = (flat: number[], size: number) => {
  let i = 0;
  return (t: number, column: number) => {
    while ((flat[i + size] ?? Infinity) <= t) i += size;
    return flat[i + column] ?? 0;
  };
};

/**
 * Seconds each player was on the crystal, by player ID. Usually within a few seconds of the results screen.
 */
export const timeOnCrystal = (replay: Replay) => {
  const { start = 0, end = replay.length } = replay;
  const crystal = rowReader(crystalOf(replay), 5);
  const readers = replay.actors
    .filter(({ id }) => isPlayer(id))
    .map(({ id, pos, vit }) => ({
      id,
      place: rowReader(pos, 5),
      state: rowReader(vit, 4),
    }));
  const steps = new Map(readers.map(({ id }) => [id, 0]));
  for (let t = start + UNCHAINED_MS; t < end; t += STEP_MS) {
    const [x, y] = [crystal(t, 1), crystal(t, 2)];
    for (const { id, place, state } of readers) {
      const isNear = Math.hypot(place(t, 1) - x, place(t, 2) - y) < REACH;
      if (isNear && state(t, 1) > 0) steps.set(id, (steps.get(id) ?? 0) + 1);
    }
  }
  return new Map(
    [...steps].map(([id, n]) => [id, Math.round((n * STEP_MS) / 1000)]),
  );
};
