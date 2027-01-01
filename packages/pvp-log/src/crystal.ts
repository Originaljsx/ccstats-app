/**
 * How far the crystal is from the middle, in percent of the way to a goal.
 * The tracks run along the map's axes and each half is 120 yalms long.
 */
import type { Arena } from './data';
import type { Point } from './teams';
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

/** Every time the crystal moved. Times are epoch ms. */
export const crystalProgress = (arena: Arena, replay: Replay) => {
  const points: ProgressPoint[] = [];
  const pos = replay.actors.find((a) => a.kind === 'crystal')?.pos ?? [];
  for (let i = 0; i + 4 < pos.length; i += 5) {
    const [t = 0, x = 0, y = 0] = pos.slice(i, i + 3);
    points.push({ t: replay.t0 + t, p: crystalPercent(arena, { x, y }) });
  }
  return points;
};
