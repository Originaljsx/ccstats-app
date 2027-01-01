import type { Match } from '../types';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { LANGS, lang, setLang, t, type Lang } from '../lang';
import { DEFAULT_FILTERS, filterMatches, type CCFilters } from './compute';
import CreditGraph from './CreditGraph';
import Filters from './Filters';
import { ImTabBar } from './imgui';
import { matchTime } from './match';
import Matches from './Matches';
import MatchWindow from './MatchWindow';
import Records from './Records';
import { Jobs, Players } from './StatTables';
import Summary from './Summary';
import { parseJson, trust } from '../trust';

const TABS = [
  'Matches',
  'Summary',
  'Records',
  'Jobs',
  'Players',
  'Credit',
] as const;

const FILTERS_KEY = 'ccstats.filters.v1';

const Tracker = ({ matches }: { matches: Match[] }) => {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Matches');
  const [open, setOpen] = useState<Match>();
  const [filters, setFilters] = useState<CCFilters>(() => ({
    ...DEFAULT_FILTERS,
    ...parseJson<Partial<CCFilters>>(localStorage.getItem(FILTERS_KEY) ?? '{}'),
  }));
  const changeFilters = (changes: Partial<CCFilters>) => {
    const next = { ...filters, ...changes };
    setFilters(next);
    localStorage.setItem(FILTERS_KEY, JSON.stringify(next));
  };

  const filtered = useMemo(
    () => filterMatches(matches, filters, matches[0]?.localPlayer),
    [matches, filters],
  );
  const close = useCallback(() => setOpen(undefined), []);

  return (
    <>
      <Filters filters={filters} change={changeFilters} />
      <ImTabBar tabs={TABS} active={tab} onChange={setTab} />
      {tab === 'Matches' && <Matches matches={filtered} onOpen={setOpen} />}
      {tab === 'Summary' && <Summary matches={filtered} />}
      {tab === 'Records' && <Records matches={filtered} onOpen={setOpen} />}
      {tab === 'Jobs' && <Jobs matches={filtered} allMatches={matches} />}
      {tab === 'Players' && <Players matches={filtered} allMatches={matches} />}
      {tab === 'Credit' && <CreditGraph matches={filtered} onOpen={setOpen} />}
      {open && <MatchWindow key={open.id} match={open} onClose={close} />}
    </>
  );
};

/** Newest first. Undefined while loading. */
const useMatches = () => {
  const [matches, setMatches] = useState<Match[]>();
  useEffect(() => {
    const load = () =>
      void api
        .getMatches()
        .then((all) =>
          setMatches(all.toSorted((a, b) => matchTime(b) - matchTime(a))),
        );
    load();
    return api.onMatches(load);
  }, []);
  return matches;
};

const LanguageSwitch = () => (
  <span className="flex gap-2">
    {trust<Lang[]>(Object.keys(LANGS)).map((code) => (
      <button
        key={code}
        type="button"
        className={code === lang ? '' : 'im-disabled'}
        onClick={() => setLang(code)}
      >
        {LANGS[code]}
      </button>
    ))}
  </span>
);

/** Same layout as the plugin's window. */
const StatsPage = () => {
  const matches = useMatches();
  return (
    <div className="im-root im-window flex flex-col w-full h-full min-h-0">
      <div className="im-titlebar">
        <span className="im-titlebar-title">
          {t('Crystalline Conflict Tracker')}
        </span>
        <LanguageSwitch />
      </div>
      <div className="im-window-body">
        {matches ? (
          <Tracker matches={matches} />
        ) : (
          <div className="im-disabled">{t('Loading...')}</div>
        )}
      </div>
    </div>
  );
};

export default StatsPage;
