import actions from '../data/actions.json' with { type: 'json' };
import arenas from '../data/arenas.json' with { type: 'json' };
import duties from '../data/duties.json' with { type: 'json' };
import jobs from '../data/jobs.json' with { type: 'json' };
import statuses from '../data/statuses.json' with { type: 'json' };
import worlds from '../data/worlds.json' with { type: 'json' };

type ById<T> = Readonly<Partial<Record<string, T>>>;

export type Action = {
  en: string;
  ja: string;
  /** Texture ID in the game's files. */
  icon: number;
  /** ClassJob ID. Missing for role and common actions. */
  job?: number;
  /** Seconds. */
  cast?: number;
  recast?: number;
  /** Yalms. */
  radius?: number;
  limitBreak?: boolean;
};

export type Status = { en: string; ja: string; icon: number; kind?: unknown };

export type Arena = keyof typeof arenas;
export type MatchType = 'Casual' | 'Ranked' | 'Custom';

export const ACTIONS: ById<Action> = actions;
export const STATUSES: ById<Status> = statuses;
export const JOBS: ById<{ abbr: string; en: string; ja: string }> = jobs;
export const WORLDS: ById<string> = worlds;
/** By ContentFinderCondition ID. */
export const DUTIES: ById<{ map: string; type: string }> = duties;
export const ARENAS = arenas;

const ARENA_NAMES: readonly Arena[] = [
  'Palaistra',
  'VolcanicHeart',
  'CloudNine',
  'ClockworkCastleTown',
  'RedSands',
  'BaysideBattleground',
  'ArcheiaHarmonias',
];

/** By TerritoryType ID. */
export const arenaOf = (territory: number) => {
  for (const arena of ARENA_NAMES) {
    const { territory: normal, custom } = ARENAS[arena];
    if (territory === normal) return { arena, custom: false };
    if (territory === custom) return { arena, custom: true };
  }
  return undefined;
};
