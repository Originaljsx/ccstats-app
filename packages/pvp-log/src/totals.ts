/**
 * Scoreboard numbers and ability totals, added up from the log. The game's own
 * scoreboard differs by a few percent: the log misses some damage over time.
 */
import type { LogLine } from './line';
import {
  HEAL,
  MatchTracker,
  STATUS_TARGET,
  effectsOf,
  getOrAdd,
  isDamage,
  isPlayer,
} from './tracker';

const ASSIST_MS = 15_000;
const NO_EFFECT = new Set([20, 55]);

export type Scores = {
  kills: number;
  deaths: number;
  assists: number;
  damageDealt: number;
  damageTaken: number;
  hpRestored: number;
};

export type AbilityTotals = {
  id: number;
  /** Damage or healing over time. `id` is the status. */
  isStatus?: true;
  casts: number;
  targets: number;
  impacts: number;
  damage: number;
  heal: number;
  statusHits: number;
  statusMisses: number;
};

type Totals = {
  scores: Scores;
  abilities: Map<string, AbilityTotals>;
  /** By action ID, who the last use has hit so far. */
  hit: Map<number, Set<string>>;
  /** Who hurt them, and when. */
  hurtBy: Map<string, number>;
};

const empty = (): Totals => ({
  scores: {
    kills: 0,
    deaths: 0,
    assists: 0,
    damageDealt: 0,
    damageTaken: 0,
    hpRestored: 0,
  },
  abilities: new Map(),
  hit: new Map(),
  hurtBy: new Map(),
});

export class TotalsTracker extends MatchTracker {
  private players = new Map<string, Totals>();

  protected clear() {
    this.players.clear();
  }

  protected begin() {
    for (const totals of this.players.values()) {
      totals.scores = empty().scores;
    }
  }

  private of(id: string) {
    return getOrAdd(this.players, id, empty);
  }

  private ability(player: string, id: number, isStatus?: true) {
    const { abilities } = this.of(player);
    return getOrAdd(abilities, `${isStatus ?? ''}${id}`, () => ({
      id,
      ...(isStatus && { isStatus }),
      casts: 0,
      targets: 0,
      impacts: 0,
      damage: 0,
      heal: 0,
      statusHits: 0,
      statusMisses: 0,
    }));
  }

  private hurt(source: string | undefined, target: string, n: number, t = 0) {
    if (source) this.of(source).scores.damageDealt += n;
    if (!isPlayer(target)) return;
    const { scores, hurtBy } = this.of(target);
    scores.damageTaken += n;
    if (source) hurtBy.set(source, t);
  }

  private action(f: LogLine, t: number) {
    const source = this.playerOf(f[2]);
    if (!source) return;
    const id = parseInt(f[4], 16);
    const ability = this.ability(source, id);
    const isUse = Boolean(f[53]) && f[53] !== '0000';
    const hit = getOrAdd(this.of(source).hit, id, () => new Set<string>());
    if (isUse && Number(f[45]) === 0) {
      hit.clear();
      ability.casts += 1;
    }
    const target = f[6];
    if (!target || target === 'E0000000') return;
    if (!hit.has(target)) {
      hit.add(target);
      ability.targets += 1;
      ability.impacts += 1;
    }
    for (const effect of effectsOf(f)) {
      const { type, amount, reflected } = effect;
      if (isDamage(effect)) {
        if (reflected) this.hurt(this.playerOf(target), f[2], amount, t);
        else {
          this.hurt(source, target, amount, t);
          ability.damage += amount;
        }
      } else if (type === HEAL) {
        ability.heal += amount;
        this.of(source).scores.hpRestored += amount;
      } else if (reflected) continue;
      else if (type === STATUS_TARGET) ability.statusHits += 1;
      else if (NO_EFFECT.has(type)) ability.statusMisses += 1;
    }
  }

  private tick(f: LogLine, t: number) {
    const amount = parseInt(f[6], 16) || 0;
    const source = this.playerOf(f[17]);
    const status = parseInt(f[5], 16) || 0;
    if (f[4] === 'DoT') this.hurt(source, f[2], amount, t);
    else if (isPlayer(f[2])) this.of(f[2]).scores.hpRestored += amount;
    if (!source || !status) return;
    const ability = this.ability(source, status, true);
    ability.casts += 1;
    ability.targets += 1;
    ability.impacts += 1;
    ability[f[4] === 'DoT' ? 'damage' : 'heal'] += amount;
  }

  private died(f: LogLine, t: number) {
    if (!isPlayer(f[2])) return;
    const { scores, hurtBy } = this.of(f[2]);
    const killer = this.playerOf(f[4]);
    scores.deaths += 1;
    if (killer && killer !== f[2]) this.of(killer).scores.kills += 1;
    hurtBy.forEach((at, id) => {
      if (id !== killer && id !== f[2] && t - at < ASSIST_MS) {
        this.of(id).scores.assists += 1;
      }
    });
    hurtBy.clear();
  }

  protected line(f: LogLine, t: number) {
    if (f[0] === '21' || f[0] === '22') this.action(f, t);
    else if (f[0] === '24') this.tick(f, t);
    else if (f[0] === '25') this.died(f, t);
  }

  result() {
    return Object.fromEntries(
      [...this.players].map(([id, { scores, abilities }]) => [
        id,
        { scores, abilities: [...abilities.values()] },
      ]),
    );
  }
}
