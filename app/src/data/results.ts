/** The results screen, as crates/game-data reads it. */
export type GameRank = {
  tier: number;
  riser: number;
  stars: number;
  credit: number;
};

export type GameResults = {
  /** Epoch ms on the PC's clock. */
  seen: number;
  /** ContentFinderCondition ID. */
  duty?: number;
  /** Seconds. */
  duration: number;
  before: GameRank;
  after: GameRank;
  /** 1 won, 2 lost. */
  result: number;
  /** In 0.1%. */
  progress: [astra: number, umbra: number];
  players: {
    name: string;
    world: number;
    job: number;
    /** 0 is Astra. */
    team: number;
    tier: number;
    kills: number;
    deaths: number;
    assists: number;
    damageDealt: number;
    damageTaken: number;
    hpRestored: number;
    timeOnCrystal: number;
  }[];
};

/** The results come up a few seconds after the match, and clocks differ. */
const MAX_APART_MS = 120_000;
/** Someone can leave before the end. */
const SAME_PLAYERS = 8;

export const resultsOf = (
  { end, players }: { end: number; players: { name: string }[] },
  all: GameResults[],
) =>
  all.find(
    (results) =>
      Math.abs(results.seen - end) < MAX_APART_MS &&
      results.players.filter(({ name }) => players.some((p) => p.name === name))
        .length >= Math.min(SAME_PLAYERS, results.players.length),
  );
