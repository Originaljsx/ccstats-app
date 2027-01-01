import { t } from '../lang';
import { Clipboard } from 'lucide-react';
import type { Match } from '../types';
import { useState } from 'react';
import { ImButton, ImPopup, ImTable, type ImColumn } from './imgui';
import {
  arenaName,
  CC,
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
    'Start Time,Arena,Job,Queue,Duration,Result,Rank After,\n',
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

const Matches = ({
  matches,
  onOpen,
}: {
  matches: Match[];
  onOpen: (match: Match) => void;
}) => {
  const [chosenPage, setPage] = useState(0);
  const [menu, setMenu] = useState<{
    match: Match;
    at: { x: number; y: number };
  }>();
  const page = Math.min(chosenPage, Math.floor(matches.length / PAGE));

  return (
    <>
      <div className="flex items-center gap-1 mb-1">
        <ImButton
          icon
          tip="Copy CSV to clipboard"
          onClick={() =>
            void navigator.clipboard.writeText(matchesCsv(matches))
          }
        >
          <Clipboard size={13} />
        </ImButton>
        <span className="im-disabled ml-auto">
          {t(
            matches.length === 1 ? '{0} match' : '{0} matches',
            matches.length,
          )}
        </span>
      </div>
      <div className="im-child flex-1 !p-0">
        <ImTable
          tableId="cc-matches"
          columns={COLUMNS}
          rows={matches.slice(page * PAGE, (page + 1) * PAGE)}
          rowKey={(m) => m.id}
          sortable={false}
          rowStyle={(m) => ({
            background: m.isBookmarked ? withAlpha(CC.yellow, 0.3) : undefined,
          })}
          onRowClick={onOpen}
          onRowContextMenu={(match, at) => setMenu({ match, at })}
        />
      </div>
      <div className="flex justify-between mt-1" style={{ height: 22 }}>
        <span>
          {page > 0 && (
            <ImButton onClick={() => setPage(page - 1)}>
              {t('Previous {0}', PAGE)}
            </ImButton>
          )}
        </span>
        {(page + 1) * PAGE < matches.length && (
          <ImButton onClick={() => setPage(page + 1)}>
            {t('Next {0}', PAGE)}
          </ImButton>
        )}
      </div>
      {menu && (
        <ImPopup at={menu.at} onClose={() => setMenu(undefined)}>
          <div
            className="im-menu-item"
            onClick={() => {
              onOpen(menu.match);
              setMenu(undefined);
            }}
          >
            {t('Open match details')}
          </div>
        </ImPopup>
      )}
    </>
  );
};

export default Matches;
