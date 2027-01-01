import { t } from '../lang';
import { faMagnifyingGlass } from '@fortawesome/free-solid-svg-icons/faMagnifyingGlass';
import FaIcon from './FaIcon';
import type { Match } from '../types';
import { useMemo } from 'react';
import { computeRecords } from './compute';
import { ImButton, Separator } from './imgui';
import {
  arenaName,
  CC,
  jobColor,
  localDateTime,
  localPlayer,
  resultColor,
  resultText,
} from './match';

const Records = ({
  matches,
  onOpen,
}: {
  matches: Match[];
  onOpen: (match: Match) => void;
}) => {
  const records = useMemo(() => computeRecords(matches), [matches]);
  return (
    <div className="overflow-auto flex-1 min-h-0">
      {records.map(({ match, items }) => {
        const job = localPlayer(match)?.job;
        return (
          <div key={match.id}>
            {items.map(({ label, text }, i) => (
              <div
                key={label}
                className="flex items-center"
                style={{ height: 24 }}
              >
                <span style={{ width: 230, color: CC.yellow }}>
                  {t(label)}:
                </span>
                <span className="im-num pr-2" style={{ width: 88 }}>
                  {text}
                </span>
                {i === items.length - 1 && (
                  <ImButton
                    icon
                    tip="View match details"
                    onClick={() => onOpen(match)}
                  >
                    <FaIcon icon={faMagnifyingGlass.icon} size={12} />
                  </ImButton>
                )}
              </div>
            ))}
            <div className="flex">
              <span style={{ width: 125 }}>
                {localDateTime(match.dutyStart)}
              </span>
              <span style={{ width: 170 }}>{arenaName(match.arena)}</span>
              <span
                className="text-center"
                style={{ width: 40, color: jobColor(job) }}
              >
                {job}
              </span>
              <span
                className="text-center"
                style={{ width: 40, color: resultColor(match) }}
              >
                {resultText(match)}
              </span>
            </div>
            <Separator />
          </div>
        );
      })}
    </div>
  );
};

export default Records;
