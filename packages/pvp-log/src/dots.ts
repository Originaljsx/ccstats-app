/**
 * Damage over time, split by player.
 *
 * Ticks arrive as one number per target with no source, and without what a
 * barrier absorbed. The scoreboard counts that part too, so a tick is worked
 * out from its potency and the buffs and debuffs when it was applied.
 */
import { NULLIFYING, damageFactor, type Applied } from './actions';
import type { LogLine } from './line';
import {
  STATUS_TARGET,
  effectsOf,
  expiry,
  getOrAdd,
  statusOf,
} from './tracker';

type Dot = {
  potency: number;
  /** Of its source, when it was applied. Used up by it. */
  boostedBy?: number;
};

const BOOST = 1.5;
const RECITATION = 3094;
const ANALYSIS = 3158;

const DOTS: Readonly<Record<number, Dot | undefined>> = {
  2019: { potency: 4000, boostedBy: ANALYSIS }, // Bioblaster
  3038: { potency: 5000 }, // Salt's Bane
  3079: { potency: 3000 }, // Doton Corruption
  3089: { potency: 3000, boostedBy: RECITATION }, // Biolysis
  3108: { potency: 3000 }, // Eukrasian Dosis III
  3120: { potency: 9000 }, // Lype
  3184: { potency: 5000 }, // Goka Mekkyaku
  3218: { potency: 5000 }, // Burns
  3227: { potency: 4500 }, // Slipping
  3231: { potency: 4000 }, // Scarlet Flame
  4112: { potency: 4000 }, // Fanged Muse
  4319: { potency: 4000 }, // Scorch
};
/** Red Sands. It isn't on the scoreboard. */
const HEAT_WAVE = 3754;
const HEAT_WAVE_DAMAGE = 5000;

/** Ticks can land just after the status is gone. */
const GRACE_MS = 1500;
/** The boost can be gone just before the hit is logged. */
const BOOST_GRACE_MS = 200;
const LANDING_MS = 3000;
const MIN_SHARE = 0.49;

type StatusOn = Applied & { until: number };

type Application = {
  /** Player, pet or turret. */
  src: string;
  status: number;
  until: number;
  isGone?: true;
  /** Of one tick, before barriers. */
  damage: number;
};

type Tick = {
  target: string;
  amount: number;
  t: number;
  dots: Application[];
};

export type DotHit = { src: string; target: string; amount: number };

export class DotTracker {
  /** By entity and status ID. */
  private statuses = new Map<string, Map<number, StatusOn>>();

  /** By target and `status|source`. */
  private dots = new Map<string, Map<string, Application>>();

  /** By `status|source|target`. */
  private landing = new Map<string, { t: number; damage: number }>();

  private ticks: Tick[] = [];

  clear() {
    this.statuses.clear();
    this.dots.clear();
    this.begin();
  }

  begin() {
    this.ticks = [];
  }

  private on(id: string, t: number) {
    return [...(this.statuses.get(id) ?? [])].filter(([, s]) => s.until >= t);
  }

  /** Of one tick, if it's applied now. */
  private damageOf(status: number, src: string, tgt: string, t: number) {
    const dot = DOTS[status];
    if (!dot) return 0;
    const boost = this.statuses.get(src)?.get(dot.boostedBy ?? 0);
    const isBoosted = boost && boost.until + BOOST_GRACE_MS >= t;
    return (
      dot.potency *
      (isBoosted ? BOOST : 1) *
      damageFactor(src, tgt, this.on(tgt, t), this.on(src, t))
    );
  }

  /** The hit decides the damage, and the status comes a moment later. */
  hit(f: LogLine, t: number) {
    const [src, tgt] = [f[2], f[6]];
    for (const { type, status } of effectsOf(f)) {
      if (type !== STATUS_TARGET || !DOTS[status]) continue;
      const damage = this.damageOf(status, src, tgt, t);
      this.landing.set(`${status}|${src}|${tgt}`, { t, damage });
    }
  }

  gained(f: LogLine, t: number) {
    const { status, src, tgt, secs, stacks } = statusOf(f);
    if (DOTS[status]) {
      const hit = this.landing.get(`${status}|${src}|${tgt}`);
      const isFromHit = hit && t - hit.t < LANDING_MS;
      getOrAdd(this.dots, tgt, () => new Map<string, Application>()).set(
        `${status}|${src}`,
        {
          src,
          status,
          until: expiry(t, secs, GRACE_MS),
          damage: isFromHit ? hit.damage : this.damageOf(status, src, tgt, t),
        },
      );
    }
    getOrAdd(this.statuses, tgt, () => new Map<number, StatusOn>()).set(
      status,
      { src, stacks, until: expiry(t, secs) },
    );
  }

  lost(f: LogLine, t: number) {
    const { status, src, tgt } = statusOf(f);
    const on = this.statuses.get(tgt)?.get(status);
    // Someone else may have re-applied it since.
    if (on?.src === src) on.until = Math.min(on.until, t - 1);
    const dot = this.dots.get(tgt)?.get(`${status}|${src}`);
    if (!dot) return;
    dot.until = Math.min(dot.until, t + GRACE_MS);
    dot.isGone = true;
  }

  died(id: string) {
    this.dots.delete(id);
  }

  /** Whoever has a DoT on the target. */
  tick(target: string, amount: number, t: number) {
    const on = this.on(target, t).map(([status]) => status);
    if (!amount && NULLIFYING.some((status) => on.includes(status))) return [];
    const heat = on.includes(HEAT_WAVE) ? HEAT_WAVE_DAMAGE : 0;
    const left = Math.max(0, amount - heat);
    const all = [...(this.dots.get(target)?.values() ?? [])].filter(
      (dot) => dot.until >= t,
    );
    const live = all.filter((dot) => !dot.isGone);
    const isFromLive =
      live.length > 0 && left <= live.reduce((sum, dot) => sum + dot.damage, 1);
    const dots = isFromLive ? live : all;
    this.ticks.push({ target, amount: left, t, dots });
    return dots.map((dot) => dot.src);
  }

  /** Corrects the damage where the ticks say something else. */
  private settle() {
    const seen = new Map<Application, number[]>();
    this.ticks.forEach(({ amount, dots: [dot, ...others] }) => {
      if (dot && !others.length) getOrAdd(seen, dot, () => []).push(amount);
    });
    seen.forEach((amounts, dot) => {
      const most = Math.max(dot.damage, ...amounts);
      const repeated = amounts.filter((n, i) => amounts.indexOf(n) !== i);
      // Lower ones are from a barrier that takes the same off each tick.
      const usual = Math.max(0, ...repeated);
      dot.damage = usual > most * MIN_SHARE ? usual : most;
    });
  }

  hits(): DotHit[] {
    this.settle();
    return this.ticks.flatMap(({ target, dots }) =>
      dots.map(({ src, damage }) => ({
        src,
        target,
        amount: Math.floor(damage),
      })),
    );
  }
}
