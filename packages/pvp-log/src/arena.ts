/**
 * The arenas' own events: bombs, feathers, the parade, the heat wave. The log
 * has their NPCs, so a good part of it is worked out from when they come and go.
 */
import type { LogLine } from './line';
import {
  MatchTracker,
  STATUS_TARGET,
  effectsOf,
  isDamage,
  isPlayer,
  statusOf,
} from './tracker';
import type { Replay, ReplayActor } from './types';

export type ArenaEventKind =
  | 'Eruption'
  | 'BombCore'
  | 'Feathers'
  | 'Turbulence'
  | 'PneumaticParade'
  | 'Tsujigiri'
  | 'Onmyojutsu'
  | 'HeatWave'
  | 'Antlion'
  | 'Sabotender'
  | 'Acutender'
  | 'TatamiTwist';

export type ArenaMarkerKind =
  | 'Bomb'
  | 'BombOrb'
  | 'Feather'
  | 'Tornado'
  | 'SwiftOrb'
  | 'Yojimbo'
  | 'Onmyoji'
  | 'Gold'
  | 'Antlion'
  | 'Sabotender'
  | 'Acutender'
  | 'Cast'
  | 'TrickFloor'
  | 'Flip'
  | 'GeyserCircle';

/** Times are epoch ms, players are IDs, x is east and y is south. */
export type ArenaEvent = {
  t: number;
  kind: ArenaEventKind;
  players: string[];
  /** Hardcore stacks, or the sabotender's damage. */
  value: number;
};
export type ArenaMarker = {
  kind: ArenaMarkerKind;
  /** Action ID, for casts. */
  id: number;
  start: number;
  end: number;
  x: number;
  y: number;
  /** [t, x, y] of the ones that move. */
  path?: number[];
  /** Who took the gold. */
  player?: string;
};
export type KitPickup = { t: number; player: string; x: number; y: number };
export type ArenaLog = {
  events: ArenaEvent[];
  markers: ArenaMarker[];
  /** Not in the log. See pickupsAt. */
  pickups?: KitPickup[];
  /** When the arena's countdown ran out. */
  specials: number[];
};

/** BNpcName ID. */
const NPCS: Partial<Record<string, ArenaMarkerKind>> = {
  11351: 'Bomb',
  11353: 'Feather',
  11352: 'Tornado',
  12278: 'Yojimbo',
  12279: 'Onmyoji',
  12522: 'Antlion',
  12521: 'Sabotender',
  12523: 'Acutender',
  12317: 'TrickFloor',
  // Only its circles are kept.
  12674: 'GeyserCircle',
};
const MOVING = new Set<ArenaMarkerKind>([
  'Feather',
  'Tornado',
  'Yojimbo',
  'Onmyoji',
  'Antlion',
  'Sabotender',
  'Acutender',
]);

const HARDCORE = 2994;
const HEAT_WAVE = 3754;
const SANDPEARL_SHROUD = 35755;
const TATAMI_TWIST = 32364;

/** Events closer together than this are the same one. */
const WAVE_MS = 100_000;
const HEAT_WAVE_MS = 60_000;
const ACTION_MS = 3000;

type Hit = 'all' | 'damaged' | 'statused' | 'nobody';
type ActionEvent = {
  kind: ArenaEventKind;
  merge: number;
  /** Who counts as hit by it. */
  who: Hit;
  /** Left out if nobody was hit. */
  needsHit?: true;
};
const ACTIONS: Partial<Record<number, ActionEvent>> = {
  28727: { kind: 'Turbulence', merge: ACTION_MS, who: 'all' },
  // Without a feather.
  28728: { kind: 'Turbulence', merge: ACTION_MS, who: 'nobody' },
  32367: { kind: 'PneumaticParade', merge: 90_000, who: 'nobody' },
  [TATAMI_TWIST]: {
    kind: 'TatamiTwist',
    merge: 500,
    who: 'all',
    needsHit: true,
  },
  32365: {
    kind: 'Tsujigiri',
    merge: ACTION_MS,
    who: 'damaged',
    needsHit: true,
  },
  32366: {
    kind: 'Onmyojutsu',
    merge: ACTION_MS,
    who: 'statused',
    needsHit: true,
  },
  35752: { kind: 'Sabotender', merge: ACTION_MS, who: 'damaged' },
  35753: { kind: 'Acutender', merge: ACTION_MS, who: 'statused' },
  // Devour lands 2s after Landslip.
  35754: { kind: 'Antlion', merge: 10_000, who: 'nobody' },
  35751: { kind: 'Antlion', merge: 10_000, who: 'damaged' },
};

/**
 * From the countdown running out to the event's first sign. The log doesn't
 * have the countdown. From 20 matches on ccstats.
 */
const AFTER_COUNTDOWN: Partial<Record<ArenaEventKind, number>> = {
  Eruption: 3000,
  Turbulence: 200,
  PneumaticParade: 8300,
  HeatWave: 0,
};

const FLIP_MS = 1000;
type Place = { x: number; y: number };
/** Geysers have no marker, only their casts do. */
type Seen = Place & { kind: ArenaMarkerKind; marker?: ArenaMarker };

const numberOf = (field: string | undefined) => (field ? Number(field) : NaN);

export class ArenaTracker extends MatchTracker {
  private events: ArenaEvent[] = [];

  private markers: ArenaMarker[] = [];

  private npcs = new Map<string, Seen>();

  private hardcore = new Map<string, number>();

  private last = 0;

  protected clear() {
    this.events = [];
    this.markers = [];
    this.npcs.clear();
    this.hardcore.clear();
  }

  // Nothing to reset: the NPCs are there before the gates open.
  protected begin() {
    this.events = [];
  }

  private happened(
    t: number,
    kind: ArenaEventKind,
    merge: number,
    players: string[] = [],
    value = 0,
  ) {
    const known = merge && this.events.findLast((e) => e.kind === kind);
    if (known && t - known.t <= merge) {
      known.players = [...new Set([...known.players, ...players])];
      known.value = Math.max(known.value, value);
      return;
    }
    this.events.push({ t, kind, players: [...new Set(players)], value });
  }

  private mark(marker: Omit<ArenaMarker, 'id'> & { id?: number }) {
    const added: ArenaMarker = { id: 0, ...marker };
    this.markers.push(added);
    return added;
  }

  private joined(f: LogLine, t: number) {
    const kind = NPCS[f[9]];
    if (!kind) return;
    const at = { x: numberOf(f[17]) || 0, y: numberOf(f[18]) || 0 };
    if (kind === 'GeyserCircle') {
      this.npcs.set(f[2], { kind, ...at });
      return;
    }
    const path = MOVING.has(kind) ? { path: [t, at.x, at.y] } : undefined;
    const marker = this.mark({ kind, start: t, end: Infinity, ...at, ...path });
    this.npcs.set(f[2], { kind, ...at, marker });
    if (kind === 'Bomb') this.happened(t, 'Eruption', WAVE_MS);
    if (kind === 'Feather') this.happened(t, 'Feathers', WAVE_MS);
  }

  private left(id: string, t: number) {
    const marker = this.npcs.get(id)?.marker;
    if (marker) marker.end = t;
    this.npcs.delete(id);
  }

  private moved(id: string, t: number, x: number, y: number) {
    const npc = this.npcs.get(id);
    if (!npc || Number.isNaN(x) || Number.isNaN(y)) return;
    npc.x = x;
    npc.y = y;
    const { path, kind } = npc.marker ?? {};
    if (!path) return;
    const [since = 0, lastX = 0, lastY = 0] = path.slice(-3);
    const interval = kind === 'Feather' ? 500 : 200;
    if (t - since < interval || Math.hypot(x - lastX, y - lastY) < 0.1) return;
    // It stood still until now, or jumped.
    if (t - since > 1500) path.push(t - 200, lastX, lastY);
    path.push(t, x, y);
  }

  private casting(f: LogLine, t: number) {
    const npc = this.npcs.get(f[2]);
    const id = parseInt(f[4], 16) || 0;
    if (!npc || (npc.kind === 'GeyserCircle' && id !== SANDPEARL_SHROUD))
      return;
    const kind = npc.kind === 'GeyserCircle' ? npc.kind : 'Cast';
    const end = t + (Number(f[8]) || 0) * 1000;
    this.moved(f[2], t, numberOf(f[9]), numberOf(f[10]));
    this.mark({ kind, id, start: t, end, x: npc.x, y: npc.y });
  }

  private flipped({ x, y }: Place, t: number) {
    const isKnown = this.markers.some(
      (m) => m.kind === 'Flip' && t - m.start < 1000 && m.x === x && m.y === y,
    );
    if (!isKnown) this.mark({ kind: 'Flip', start: t, end: t + FLIP_MS, x, y });
  }

  private action(f: LogLine, t: number) {
    const id = parseInt(f[4], 16);
    const event = ACTIONS[id];
    if (!event) return;
    const mat = this.npcs.get(f[2]);
    if (id === TATAMI_TWIST && mat) this.flipped(mat, t);
    const effects = effectsOf(f);
    const damage = effects.find(isDamage)?.amount ?? 0;
    const wasHit = {
      all: true,
      damaged: damage > 0,
      statused: effects.some((e) => e.type === STATUS_TARGET),
      nobody: false,
    }[event.who];
    const players = wasHit && isPlayer(f[6]) ? [f[6]] : [];
    if (event.needsHit && !players.length) return;
    const value = event.kind === 'Sabotender' ? damage : 0;
    this.happened(t, event.kind, event.merge, players, value);
  }

  private gained(f: LogLine, t: number) {
    const { status, tgt, stacks } = statusOf(f);
    if (!isPlayer(tgt)) return;
    if (status === HEAT_WAVE) this.happened(t, 'HeatWave', HEAT_WAVE_MS);
    if (status !== HARDCORE) return;
    if (stacks > (this.hardcore.get(tgt) ?? 0))
      this.happened(t, 'BombCore', 0, [tgt], stacks);
    this.hardcore.set(tgt, stacks);
  }

  protected line(f: LogLine, t: number) {
    this.last = t;
    switch (f[0]) {
      case '03': {
        this.joined(f, t);
        return;
      }
      case '04': {
        this.left(f[2], t);
        return;
      }
      case '20': {
        this.casting(f, t);
        return;
      }
      case '21':
      case '22': {
        this.action(f, t);
        return;
      }
      case '26': {
        this.gained(f, t);
        return;
      }
      case '30':
        if (statusOf(f).status === HARDCORE)
          this.hardcore.delete(statusOf(f).tgt);
        return undefined;
      default:
        return undefined;
    }
  }

  result(): ArenaLog {
    return {
      events: this.events,
      markers: this.markers.map((m) => ({
        ...m,
        end: Math.min(m.end, this.last),
      })),
      specials: this.events.flatMap(({ kind, t }) => {
        const after = AFTER_COUNTDOWN[kind];
        return after === undefined ? [] : [t - after];
      }),
    };
  }
}

/** Where they were, going in a straight line between two samples. */
const placeAt = ({ pos }: ReplayActor, t: number): Place | undefined => {
  let i = 0;
  while (i + 5 < pos.length && (pos[i + 5] ?? 0) <= t) i += 5;
  const [from = 0, x, y, , , to = 0, toX = 0, toY = 0] = pos.slice(i, i + 8);
  if (x === undefined || y === undefined) return undefined;
  const isNext = pos.length > i + 5 && to - from < 1500 && t > from;
  const k = isNext ? (t - from) / (to - from) : 0;
  return { x: x + (toX - x) * k, y: y + (toY - y) * k };
};

/** Adds where it was. */
export const pickupsAt = (
  replay: Replay | null,
  taken: { t: number; player: string }[],
) =>
  taken.flatMap(({ t, player }): KitPickup[] => {
    const actor = replay?.actors.find(({ id }) => id === player);
    const at = actor && placeAt(actor, t - (replay?.t0 ?? 0));
    return at ? [{ t, player, ...at }] : [];
  });
