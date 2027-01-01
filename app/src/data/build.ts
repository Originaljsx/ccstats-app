/** Turns what the log and the results screen say into a match. */
import {
  ACTIONS,
  ELIXIR,
  JOBS,
  RECUPERATE,
  STATUS_HEAL,
  STATUSES,
  WORLDS,
  crystalProgress,
  isCrystalTracked,
  timeOnCrystal,
  DUTIES,
  type LogMatch,
  type PlayerStats,
} from 'pvp-log';
import type {
  Match,
  MatchPlayer,
  MatchStats,
  PlayerLogStat,
  Rank,
  TeamName,
} from '../types';
import { lang } from '../lang';
import type { GameRank, GameResults } from './results';

export const TIERS = [
  'None',
  'Bronze',
  'Silver',
  'Gold',
  'Platinum',
  'Diamond',
  'Crystal',
  'Omega',
  'Ultima',
];

const TEAM_NAMES = ['Astra', 'Umbra'] as const;

const rankOf = ({ tier, ...rank }: GameRank): Rank => ({
  tier: TIERS[tier] ?? 'None',
  ...rank,
});

export const jobOf = (id: number) => JOBS[id]?.abbr ?? '';

const fromResults = (
  results: GameResults,
  localName: string | undefined,
): Partial<Match> & Pick<Match, 'teams' | 'winner'> => {
  const players = results.players.map(
    (p): MatchPlayer => ({
      name: p.name,
      world: WORLDS[p.world] ?? '',
      job: jobOf(p.job),
      jobId: p.job,
      team: TEAM_NAMES[p.team] ?? 'Astra',
      rankTier: TIERS[p.tier] ?? 'None',
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      damageDealt: p.damageDealt,
      damageTaken: p.damageTaken,
      hpRestored: p.hpRestored,
      timeOnCrystal: p.timeOnCrystal,
    }),
  );
  const local = players.find((p) => p.name === localName);
  const other = local?.team === 'Astra' ? 'Umbra' : 'Astra';
  const [astra, umbra] = results.progress;
  const winner = () => {
    if (!local) return results.result === 1 ? 'Astra' : 'Umbra';
    return results.result === 1 ? local.team : other;
  };
  const type = DUTIES[results.duty ?? 0]?.type;
  return {
    ...(type && { matchType: type }),
    duration: results.duration,
    winner: results.result ? winner() : 'Unknown',
    teams: {
      Astra: teamOf(players, 'Astra', astra / 10),
      Umbra: teamOf(players, 'Umbra', umbra / 10),
    },
    ...(results.after.tier && {
      rankBefore: rankOf(results.before),
      rankAfter: rankOf(results.after),
    }),
  };
};

const SUMS = [
  'kills',
  'deaths',
  'assists',
  'damageDealt',
  'damageTaken',
  'hpRestored',
  'timeOnCrystal',
] as const;

const teamOf = (all: MatchPlayer[], team: TeamName, progress: number) => {
  const players = all.filter((p) => p.team === team);
  const sums = Object.fromEntries(
    SUMS.map((key) => [key, players.reduce((n, p) => n + (p[key] ?? 0), 0)]),
  );
  return {
    progress,
    players,
    ...sums,
  };
};

/** Close to what the results screen says, but not the same. */
const fromLog = ({
  arena,
  replay,
  players: all,
  stats,
  start,
  end,
}: LogMatch): Partial<Match> & Pick<Match, 'teams' | 'winner'> => {
  const isTracked = replay !== null && isCrystalTracked(replay);
  const points = isTracked
    ? crystalProgress(arena, replay).filter(({ t }) => t <= end)
    : [];
  const furthest = (sign: 1 | -1) =>
    points.reduce((best, { p }) => Math.max(best, p * sign), 0);
  const [astra, umbra] = [furthest(1), furthest(-1)];
  const times = isTracked ? timeOnCrystal(replay) : undefined;
  const players = all.map(({ id, name, worldId, job, team }): MatchPlayer => {
    const time = times?.get(id);
    return {
      name,
      world: WORLDS[worldId] ?? '',
      job: jobOf(job),
      jobId: job,
      team,
      ...stats[id]?.scores,
      ...(time !== undefined && { timeOnCrystal: time }),
    };
  });
  const leader = astra > umbra ? 'Astra' : 'Umbra';
  return {
    estimated: true,
    duration: Math.round((end - start) / 1000),
    winner: Math.abs(astra - umbra) < 0.15 ? 'Unknown' : leader,
    teams: {
      Astra: teamOf(players, 'Astra', astra),
      Umbra: teamOf(players, 'Umbra', umbra),
    },
  };
};

/** Going up reads the logs again, for matches with estimated scores. */
export const READER_VERSION = 2;

export const buildMatch = (log: LogMatch, results?: GameResults): Match => {
  const local = log.players.find((p) => p.id === log.localPlayer);
  return {
    id: String(log.start),
    dutyStart: log.entered,
    matchStart: log.start,
    matchEnd: log.end,
    arena: log.arena,
    territoryId: log.territory,
    readBy: READER_VERSION,
    matchType: log.custom ? 'Custom' : 'Unknown',
    isOvertime: log.end - log.start > 300_500,
    ...(local && {
      localPlayer: `${local.name} ${WORLDS[local.worldId] ?? ''}`,
      localTeam: local.team,
    }),
    ...(results ? fromResults(results, local?.name) : fromLog(log)),
  };
};

const GUARD = 3054;
const RADIANT_AEGIS = 3224;

const actionName = (id: string | number) =>
  ACTIONS[id]?.[lang] ?? `Action ${id}`;
const statusName = (id: string | number) =>
  STATUSES[id]?.[lang] ?? `Status ${id}`;
/** See STATUS_HEAL. */
const healName = (id: string) =>
  Number(id) > STATUS_HEAL
    ? statusName(Number(id) - STATUS_HEAL)
    : actionName(id);

/** Different IDs can have the same name. */
const named = (by: Record<string, number>, nameOf: (id: string) => string) => {
  const sums: Record<string, number> = {};
  for (const [id, n] of Object.entries(by)) {
    sums[nameOf(id)] = (sums[nameOf(id)] ?? 0) + n;
  }
  return sums;
};

const logStat = (
  { shields, mitigated, amplified, healed, uses }: PlayerStats,
  nameOf: (id: string) => string,
): PlayerLogStat => {
  const by: PlayerLogStat['by'] = {};
  const aegis = shields?.by[RADIANT_AEGIS];
  for (const [id, [given, effective, casts]] of Object.entries(
    shields?.by ?? {},
  )) {
    const [a = 0, b = 0, c = 0] = by[statusName(id)] ?? [];
    by[statusName(id)] = [a + given, b + effective, c + casts];
  }
  return {
    given: shields?.given ?? 0,
    effective: shields?.effective ?? 0,
    absorbed: shields?.absorbed ?? 0,
    blocked: shields?.blocked ?? 0,
    by,
    ...(aegis?.[2] && { aegisAbsorbed: Math.round(aegis[1] / aegis[2]) }),
    ...(mitigated && {
      mitigated: mitigated.total,
      mitigatedBy: named(mitigated.by, statusName),
      mitigatedGuard: mitigated.guard,
      mitigatedGuardNames: [statusName(GUARD)],
    }),
    ...(amplified && {
      amplified: amplified.total,
      amplifiedBy: named(amplified.by, statusName),
    }),
    ...(healed && {
      healedBy: named(healed.by, healName),
      healedEffectiveBy: named(healed.effectiveBy, healName),
      healingReducedBy: named(healed.reducedBy, statusName),
      healedRecuperate: healed.recuperate,
      healedRecuperateNames: [RECUPERATE, ELIXIR].map(actionName),
    }),
    ...(uses && {
      uses: Object.fromEntries(
        Object.entries(uses).map(([id, [used, wasted]]) => [
          id,
          [used, named(wasted, nameOf)],
        ]),
      ),
    }),
  };
};

export type LogPart = Pick<
  LogMatch,
  'players' | 'stats' | 'deaths' | 'keyActions'
>;

/** With names in the app's language. */
export const buildStats = (log: LogPart): MatchStats => {
  const names = new Map(log.players.map((p) => [p.id, p.name]));
  const nameOf = (id: string) => names.get(id) ?? '';
  const indexes = new Map(log.players.map((p, i) => [p.id, i]));
  const indexOf = (id: string) => indexes.get(id) ?? -1;
  return {
    deaths: log.deaths.map(({ player, t, mp, guardAgo }) => ({
      name: nameOf(player),
      t,
      ...(mp !== undefined && { mp }),
      ...(guardAgo !== undefined && { guardAgo }),
    })),
    shields: Object.fromEntries(
      Object.entries(log.stats).map(([id, stat]) => [
        nameOf(id),
        logStat(stat, nameOf),
      ]),
    ),
    actions: {
      names: log.players.map((p) => p.name),
      ev: log.keyActions.map((a) => [
        a.t,
        a.action,
        a.kind,
        indexOf(a.actor),
        a.status,
        ...a.targets.map(indexOf),
      ]),
    },
  };
};
