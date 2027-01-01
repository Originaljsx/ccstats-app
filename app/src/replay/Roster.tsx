import { t as tr } from '../lang';
import { iconUrl } from '../stats/gameData';
import { Hover, JobIcon } from '../stats/imgui';
import { CC, withAlpha } from '../stats/match';
import { getSettings } from '../stats/settings';
import {
  DAMAGE,
  MP,
  SELECT,
  SHIELD,
  gaugeOf,
  limitGaugeColor,
  shortNumber,
} from './draw';
import {
  GUARDIAN_ACTION_ICON,
  GUARD_ACTION_ICON,
  guardCooldownAt,
  guardianCooldownAt,
  playerIconsAt,
} from './icons';
import type { Actor, ReplayModel } from './model';
import type { ViewOptions } from './options';
import { stateAt, type ActorState } from './track';

const percent = (value: number) => `${Math.min(1, value) * 100}%`;

const Bar = ({
  value,
  color,
  height = 2,
  shield = 0,
}: {
  /** 0-1 */
  value: number;
  color: string;
  height?: number;
  shield?: number;
}) => (
  <div className="relative bg-black/60" style={{ height }}>
    <div
      className="h-full"
      style={{ width: percent(value), background: color }}
    />
    <div
      className="absolute top-0 h-0.5"
      style={{ width: percent(shield), background: SHIELD }}
    />
  </div>
);

/** With whole seconds on it. */
const Icon = ({
  name,
  icon,
  left,
  state,
  tip,
  isDim = false,
}: {
  name: string;
  icon: number;
  left: number;
  state: string;
  tip: string;
  isDim?: boolean;
}) => (
  <Hover
    className="relative -top-0.5 h-[15px]"
    tip={
      <div className="max-w-[260px]">
        <div>
          {tr(name)} <span style={{ color: CC.grey }}>{tr(state)}</span>
        </div>
        {tr(tip)}
      </div>
    }
  >
    <img
      className="block h-4"
      src={iconUrl(icon)}
      alt={name}
      style={{ filter: isDim ? 'grayscale(1) brightness(0.5)' : undefined }}
    />
    {left > 0 && (
      <span
        className="absolute inset-x-0 -bottom-px text-center text-[10px] font-bold leading-[10px]"
        style={{
          textShadow: '0 0 2px #000, 1px 1px 1px #000, -1px -1px 1px #000',
        }}
      >
        {left}
      </span>
    )}
  </Hover>
);

const cooldownText = (life: ActorState['life'], left: number) => {
  if (life === 'left') return 'left the match';
  if (life === 'dead') return 'knocked out';
  return left ? tr('{0}s left', left) : 'ready';
};

const CooldownIcon = ({
  skill,
  icon,
  left,
  life,
}: {
  skill: string;
  icon: number;
  left: number;
  life: ActorState['life'];
}) => {
  const shown = life === 'alive' ? left : 0;
  return (
    <Icon
      name={tr('{0} cooldown', tr(skill))}
      icon={icon}
      left={shown}
      state={cooldownText(life, shown)}
      tip={tr('{0} can be used every 30s. A knockout resets it.', tr(skill))}
      isDim={life !== 'alive' || shown > 0}
    />
  );
};

const HP_TEXT = {
  alive: ({ hp }: ActorState) => shortNumber(hp),
  dead: () => <span style={{ color: DAMAGE }}>{tr('KO')}</span>,
  left: () => tr('Left'),
};

const Player = ({
  model,
  actor,
  t,
  options,
  isSelected,
  onClick,
}: {
  model: ReplayModel;
  actor: Actor;
  t: number;
  options: ViewOptions;
  isSelected: boolean;
  onClick: () => void;
}) => {
  const state = stateAt(actor.track, t);
  const { life } = state;
  const isAlive = life === 'alive';
  const hasLeft = life === 'left';
  const gauge = gaugeOf(actor, state, t);
  const icons = isAlive
    ? playerIconsAt(actor, t, { ...options, amps: false })
    : [];
  const guardian = guardianCooldownAt(model, actor, t);
  return (
    <div
      className="im-row-hover mb-px flex cursor-pointer items-center gap-[5px] px-1 py-0.5"
      onClick={onClick}
      style={{
        background: withAlpha(hasLeft ? CC.grey3 : actor.color, 0.3),
        outline: isSelected ? `1px solid ${SELECT}` : undefined,
        opacity: isAlive ? 1 : 0.55,
      }}
    >
      <JobIcon job={actor.job} size={20} />
      <div className="min-w-0 flex-1">
        <div className="flex justify-between gap-1.5 leading-[15px]">
          <span
            className="flex-1 truncate"
            style={{
              color: actor.isLocal
                ? getSettings().colors.localPlayer
                : CC.white,
            }}
          >
            {actor.name}
          </span>
          {icons.length > 0 && (
            <span className="flex h-[15px] gap-px">
              {icons.map((icon) => (
                <Icon
                  key={icon.name}
                  {...icon}
                  state={tr('{0}s left', icon.left)}
                />
              ))}
            </span>
          )}
          {guardian !== undefined && (
            <CooldownIcon
              skill="Guardian"
              icon={GUARDIAN_ACTION_ICON}
              left={guardian}
              life={life}
            />
          )}
          <CooldownIcon
            skill="Guard"
            icon={GUARD_ACTION_ICON}
            left={guardCooldownAt(model, actor, t)}
            life={life}
          />
          <span className="min-w-[37px] text-right tabular-nums">
            {HP_TEXT[life](state)}
          </span>
        </div>
        <Bar
          value={hasLeft ? 0 : state.hp / (state.maxHp || 1)}
          color={actor.barColor}
          height={5}
          shield={isAlive ? state.shield / 100 : 0}
        />
        <Bar value={hasLeft ? 0 : state.mp / 10000} color={MP} />
        {gauge !== undefined && (
          <Bar value={gauge} color={limitGaugeColor(gauge)} />
        )}
      </div>
    </div>
  );
};

const Roster = ({
  model,
  t,
  options,
  selected,
  onSelect,
}: {
  model: ReplayModel;
  t: number;
  options: ViewOptions;
  selected: Actor | undefined;
  onSelect: (actor: Actor | undefined) => void;
}) => (
  <div>
    {model.players.map((actor) => (
      <Player
        key={actor.index}
        model={model}
        actor={actor}
        t={t}
        options={options}
        isSelected={actor === selected}
        onClick={() => onSelect(actor === selected ? undefined : actor)}
      />
    ))}
  </div>
);

export default Roster;
