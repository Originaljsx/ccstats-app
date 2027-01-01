import { t } from '../lang';
import { faBan } from '@fortawesome/free-solid-svg-icons/faBan';
import { faCopy } from '@fortawesome/free-solid-svg-icons/faCopy';
import { faGear } from '@fortawesome/free-solid-svg-icons/faGear';
import { faTags } from '@fortawesome/free-solid-svg-icons/faTags';
import { api } from '../api';
import FaIcon from './FaIcon';
import { MultiTagsPopup, TagsPopup } from './TagsPopup';
import type { Match } from '../types';
import { useCallback, useState } from 'react';
import { ImButton, ImPopup, ImTable, Pager, type ImColumn } from './imgui';
import { getSettings } from './settings';
import {
  arenaName,
  jobColor,
  localDateTime,
  localPlayer,
  matchTime,
  rankString,
  resultColor,
  resultText,
  timeSpan,
  withAlpha,
} from './match';

const PAGE = 100;

const rankAfter = ({ matchType, rankAfter: rank }: Match) =>
  matchType === 'Ranked' ? rankString(rank) : '';

const COLUMNS: ImColumn<Match>[] = [
  {
    id: 'start',
    header: 'Start Time',
    align: 'left',
    width: 125,
    fixed: true,
    render: (m) => localDateTime(matchTime(m)),
  },
  {
    id: 'arena',
    header: 'Arena',
    align: 'left',
    width: 145,
    render: (m) => arenaName(m.arena),
  },
  {
    id: 'job',
    header: 'Job',
    align: 'center',
    width: 40,
    render: (m) => {
      const job = localPlayer(m)?.job;
      return <span style={{ color: jobColor(job) }}>{job}</span>;
    },
  },
  {
    id: 'queue',
    header: 'Queue',
    align: 'left',
    width: 50,
    render: (m) => t(m.matchType ?? 'Unknown'),
  },
  {
    id: 'duration',
    header: 'Duration',
    width: 40,
    render: (m) => timeSpan(m.duration),
  },
  {
    id: 'result',
    header: 'Result',
    align: 'center',
    width: 40,
    render: (m) => (
      <span style={{ color: resultColor(m) }}>{resultText(m)}</span>
    ),
  },
  {
    id: 'rank',
    header: 'RankAfter',
    align: 'left',
    width: 125,
    render: rankAfter,
  },
  {
    id: 'tags',
    header: 'Tags',
    align: 'left',
    width: 80,
    stretch: true,
    render: (m) => m.tags,
  },
];

const matchesCsv = (matches: Match[]) =>
  [
    'Start Time,Arena,Job,Queue,Duration,Result,RankAfter,Tags,\n',
    ...matches.map((m) => {
      const cells = [
        localDateTime(m.dutyStart),
        arenaName(m.arena),
        localPlayer(m)?.job,
        m.matchType,
        timeSpan(m.duration),
        resultText(m),
        rankAfter(m),
      ];
      return `${cells.join(',')},\n`;
    }),
  ].join('');

type Position = { x: number; y: number };
type Menu =
  | { kind: 'match' | 'tags'; match: Match; at: Position }
  | { kind: 'allTags'; at: Position };

const Matches = ({
  matches,
  onOpen,
  onCloseAll,
  onOpenSettings,
}: {
  matches: Match[];
  onOpen: (match: Match) => void;
  onCloseAll: () => void;
  onOpenSettings: () => void;
}) => {
  const [chosenPage, setPage] = useState(0);
  const [menu, setMenu] = useState<Menu>();
  const closeMenu = useCallback(() => setMenu(undefined), []);
  const page = Math.min(chosenPage, Math.floor(matches.length / PAGE));

  return (
    <>
      <div className="flex items-center gap-2 mb-1">
        <ImButton
          icon
          tip="Copy CSV to clipboard"
          onClick={() =>
            void navigator.clipboard.writeText(matchesCsv(matches))
          }
        >
          <FaIcon icon={faCopy.icon} />
        </ImButton>
        <ImButton icon tip="Close all open match windows" onClick={onCloseAll}>
          <FaIcon icon={faBan.icon} />
        </ImButton>
        <ImButton
          icon
          tip="Set tags"
          onClick={({ clientX: x, clientY: y }) =>
            setMenu({ kind: 'allTags', at: { x, y } })
          }
        >
          <FaIcon icon={faTags.icon} />
        </ImButton>
        <span className="ml-auto">
          <ImButton icon tip="Settings" onClick={onOpenSettings}>
            <FaIcon icon={faGear.icon} />
          </ImButton>
        </span>
      </div>
      <div className="im-child flex-1 !p-0">
        <ImTable
          tableId="cc-matches"
          columns={COLUMNS}
          rows={matches.slice(page * PAGE, (page + 1) * PAGE)}
          rowKey={(m) => m.id}
          sortable={false}
          header={false}
          rowStyle={(m) => ({
            background: m.isBookmarked
              ? withAlpha(getSettings().colors.favorite, 0.3)
              : undefined,
          })}
          onRowClick={onOpen}
          onRowContextMenu={(match, at) =>
            setMenu({ kind: 'match', match, at })
          }
        />
      </div>
      <Pager
        page={page}
        size={PAGE}
        total={matches.length}
        onChange={setPage}
      />
      {menu?.kind === 'match' && (
        <ImPopup at={menu.at} onClose={closeMenu}>
          <div
            className="im-menu-item"
            onClick={() => {
              void api.updateMatches([menu.match.id], (m) => ({
                isBookmarked: !m.isBookmarked,
              }));
              closeMenu();
            }}
          >
            {t('Favorite')}
            {menu.match.isBookmarked && <span className="ml-auto">✓</span>}
          </div>
          <div
            className="im-menu-item"
            onClick={() => setMenu({ ...menu, kind: 'tags' })}
          >
            {t('Set tags')}
          </div>
        </ImPopup>
      )}
      {menu?.kind === 'tags' && (
        <TagsPopup match={menu.match} at={menu.at} onClose={closeMenu} />
      )}
      {menu?.kind === 'allTags' && (
        <MultiTagsPopup matches={matches} at={menu.at} onClose={closeMenu} />
      )}
    </>
  );
};

export default Matches;
