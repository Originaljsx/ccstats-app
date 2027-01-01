/**
 * Writes reference/README.md and reference/pvp.json, for other tools that want
 * to read Crystalline Conflict from ACT's logs.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import {
  AMPLIFICATION,
  DEFENSIVES,
  HARD_CONTROL,
  LIMIT_BREAKS,
  MITIGATION,
  NULLIFYING,
  SOFT_CONTROL,
  type Modifier,
} from '../src/actions';
import { ACTIONS, ARENAS, DUTIES, JOBS, STATUSES } from '../src/data';
import {
  HEALING_DOWN,
  HEALING_DOWN_AMOUNT,
  HOT_TICKS,
  OWN_TICKS,
  REDUCIBLE,
} from '../src/healing';
import { SHIELD_PRIORITY, SHIELD_STATUSES } from '../src/shieldStatuses';
import { TYPICAL_DAMAGE } from '../src/typicalDamage';

const FOLDER = new URL('../reference/', import.meta.url);
const read = (name: string) =>
  JSON.parse(readFileSync(new URL(name, FOLDER), 'utf8'));
const tooltips: Record<'actions' | 'statuses', Record<string, string>> = read(
  'descriptions.json',
);
const applied: Record<string, { self?: number[]; target?: number[] }> = read(
  'applied-statuses.json',
);

const LARGE_SCALE = 'Only in Frontline and Rival Wings';
/** Duty actions of maps, machina and the role actions outside CC. */
const isLargeScale = (id: number) =>
  id < 18000 || (id >= 43243 && id <= 43259) || id === 43291;

const percent = (share: number) => `${Math.round(share * 100)}%`;
const table = (head: string[], rows: (string | number)[][]) =>
  [head, head.map(() => '---'), ...rows]
    .map((row) => `| ${row.join(' | ')} |`)
    .join('\n');
const status = (id: number) => STATUSES[id]?.en ?? '(no name)';
const statusRow = (id: number) => [id, status(id), STATUSES[id]?.ja ?? ''];
const statusTable = (ids: Iterable<number>) =>
  table(['ID', 'Status', 'Japanese'], [...ids].map(statusRow));

const modifierRows = (from: Readonly<Record<number, Modifier | undefined>>) =>
  Object.entries(from).map(([id, m]) => {
    const notes = [
      m?.perStack && 'per stack',
      m?.sourceOnly && 'only between the two players',
    ].filter(Boolean);
    return [
      ...statusRow(Number(id)),
      percent(m?.by ?? 0),
      m?.on === 'attacker' ? 'the attacker' : 'the player hit',
      notes.join(', '),
    ];
  });

const ids = Object.keys(ACTIONS).map(Number);
const names = (list: number[] = []) =>
  list
    .filter((id) => STATUSES[id])
    .map(status)
    .join(', ');

const flagsOf = (id: number) =>
  [
    LIMIT_BREAKS.has(id) && 'limit break',
    DEFENSIVES.has(id) && 'defensive',
    isLargeScale(id) && 'not in CC',
  ]
    .filter(Boolean)
    .join(', ');

const actionRow = (id: number) => {
  const a = ACTIONS[id]!;
  return [
    id,
    a.en,
    a.ja,
    a.cast ? `${a.cast}s` : '',
    a.recast ? `${a.recast}s` : '',
    TYPICAL_DAMAGE[id] ?? '',
    names(applied[id]?.self),
    names(applied[id]?.target),
    flagsOf(id),
  ];
};
const actionTable = (list: number[]) =>
  table(
    [
      'ID',
      'Action',
      'Japanese',
      'Cast',
      'Recast',
      'Usual damage',
      'Status on self',
      'Status on target',
      'Notes',
    ],
    list.map(actionRow),
  );

const ofJob = (job: string) =>
  ids.filter((id) => ACTIONS[id]?.job === Number(job));
const shared = ids.filter((id) => ACTIONS[id]?.job === undefined);
const noJob = ofJob('-1');

const dutyIds = (arena: string, type: string) =>
  Object.entries(DUTIES)
    .filter(([, duty]) => duty?.map === arena && duty.type === type)
    .map(([id]) => id)
    .join(', ');

const contentId = (arena: string, type: string) => {
  const duty = Object.values(DUTIES).findLast(
    (d) => d?.map === arena && d.type === type,
  );
  return duty?.content.toString(16).toUpperCase() ?? '';
};

const text = `# Crystalline Conflict in ACT's logs

What the network log of the FFXIV ACT plugin says about a Crystalline Conflict (CC) match, and the IDs needed to read it. Everything here is for game version 2026.11.25.

The same data is in \`pvp.json\`, with the English tooltips. IDs are decimal here and hexadecimal in the log.

## Finding a match

1. Line 01 (ChangeZone) with one of the territories below.
2. Line 33 with command \`40000001\`: the gates open.
3. Line 33 with command \`40000002\`: the match is over.

\`40000010\` is overtime. The time between 2 and 3 is within a second of the time on the results screen.

${table(
  [
    'Map',
    'Japanese',
    'Territory',
    'Custom match',
    'Casual duty',
    'Ranked duty',
  ],
  Object.entries(ARENAS).map(([key, a]) => [
    a.en,
    a.ja,
    a.territory,
    a.custom,
    dutyIds(key, 'Casual'),
    dutyIds(key, 'Ranked'),
  ]),
)}

Casual and ranked use the same territory. Line 33 tells them apart: the last four digits of its instance ID (\`8003XXXX\`) are the InstanceContent ID.

${table(
  ['Map', 'Casual', 'Ranked', 'Custom'],
  Object.entries(ARENAS).map(([arena, { en }]) => [
    en,
    contentId(arena, 'Casual'),
    contentId(arena, 'Ranked'),
    contentId(arena, 'Custom'),
  ]),
)}

The first two ranked duties of each map have the casual ID, so those matches look like casual ones.

## Players and teams

- The ten players are in the 03 lines after the zone change, with job and world.
- The log doesn't have the teams. The two groups of starting positions give them, and **Astra always starts further west** (smaller X). This was right for all 90 players in 9 matches, on all 7 maps.
- The crystal is the NPC with name ID 11350. Its name depends on the game's language.
- Pets and turrets have their owner in the 03 line.

## Damage and healing

- Damage doesn't depend on gear or stats. An action with a potency of 8,000 does 8,000 before reductions, and a player has about 50,000 to 70,000 HP.
- Damage on lines 21 and 22 is **after** reductions and shields. What a shield absorbed isn't on the line. It shows as a drop in the shield percentage on lines 37 and 38.
- Guard takes off 99%, so hits on a guarding player look tiny. Some actions ignore it.
- Lines 21 and 22 appear when an action is used and again when it hits. The first has the full animation lock (0.6 s for most actions), the second a shorter one.
- All healing over time on a player arrives as one line 24 with status 0. With several such statuses it has to be split between them.
- The damage in the log doesn't add up to exactly what the results screen shows. In the 9 matches it was typically about 7% off.

Not in the log: the results screen and ranks.

## Less damage

${table(['ID', 'Status', 'Japanese', 'Reduction', 'On', 'Notes'], modifierRows(MITIGATION))}

Several multiply. 3054 is the normal Guard, and 3673 is a Guard halved by Shield Smite or Chain Stratagem.

No damage at all:

${statusTable(NULLIFYING)}

Mesotes doesn't work against enemies who have Lype.

## More damage

${table(['ID', 'Status', 'Japanese', 'Increase', 'On', 'Notes'], modifierRows(AMPLIFICATION))}

Increases that a player only gives themselves aren't listed.

## Crowd control

Can't act, or can't control their character:

${statusTable(HARD_CONTROL)}

Slowed or stuck:

${statusTable(SOFT_CONTROL)}

Knockbacks and draw-ins are effect types 0x20 to 0x23 on lines 21 and 22. Purify removes most crowd control, and Guard prevents it.

## Shields

In the order they're used up. Rarely seen ones are a guess.

${statusTable(SHIELD_PRIORITY)}

## Healing

Healing over time, with the usual amount for each tick:

${table(
  ['ID', 'Status', 'Japanese', 'Tick'],
  Object.entries(HOT_TICKS).map(([id, tick]) => [
    ...statusRow(Number(id)),
    tick,
  ]),
)}

These have their own line 24:

${statusTable(OWN_TICKS)}

These reduce healing by ${percent(HEALING_DOWN_AMOUNT)} each:

${statusTable(HEALING_DOWN)}

They don't reduce healing that comes from damage dealt or from a share of max HP.

## Actions

"Usual damage" is the median in real matches, without guarded hits. "Status" columns are what the action applied in 9 matches, so rare ones can be missing.

### Every job

${actionTable(shared)}

${Object.entries(JOBS)
  .map(([id, job]) => `### ${job?.abbr}\n\n${actionTable(ofJob(id))}`)
  .join('\n\n')}

### Follow-ups, pets, map events and role actions

The role actions (43243 to 43259 and 43291) can't be used in CC.

${actionTable(noJob)}
`;

const data = {
  arenas: ARENAS,
  duties: DUTIES,
  jobs: JOBS,
  actions: Object.fromEntries(
    ids.map((id) => [
      id,
      {
        ...ACTIONS[id],
        job: (ACTIONS[id]?.job ?? 0) > 0 ? ACTIONS[id]?.job : undefined,
        limitBreak: LIMIT_BREAKS.has(id) || undefined,
        defensive: DEFENSIVES.has(id) || undefined,
        usualDamage: TYPICAL_DAMAGE[id],
        applies: applied[id],
        healingCanBeReduced: REDUCIBLE.has(id) || undefined,
        note: isLargeScale(id) ? LARGE_SCALE : undefined,
        tooltip: tooltips.actions[id] || undefined,
      },
    ]),
  ),
  statuses: Object.fromEntries(
    Object.keys(STATUSES).map((key) => {
      const id = Number(key);
      const control =
        (HARD_CONTROL.has(id) && 'hard') || (SOFT_CONTROL.has(id) && 'soft');
      return [
        id,
        {
          en: STATUSES[id]?.en,
          ja: STATUSES[id]?.ja,
          icon: STATUSES[id]?.icon,
          lessDamage: MITIGATION[id],
          moreDamage: AMPLIFICATION[id],
          noDamage: NULLIFYING.includes(id) || undefined,
          crowdControl: control || undefined,
          shield: SHIELD_STATUSES.has(id) || undefined,
          healPerTick: HOT_TICKS[id],
          lessHealing: HEALING_DOWN.has(id) ? HEALING_DOWN_AMOUNT : undefined,
          tooltip: tooltips.statuses[id] || undefined,
        },
      ];
    }),
  ),
  shieldOrder: SHIELD_PRIORITY,
};

writeFileSync(new URL('README.md', FOLDER), text);
writeFileSync(
  new URL('pvp.json', FOLDER),
  `${JSON.stringify(data, null, 1)}\n`,
);
