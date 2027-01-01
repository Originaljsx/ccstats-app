import { t } from '../lang';
import { faCopy } from '@fortawesome/free-solid-svg-icons/faCopy';
import { faStar } from '@fortawesome/free-solid-svg-icons/faStar';
import { faTags } from '@fortawesome/free-solid-svg-icons/faTags';
import FaIcon from './FaIcon';
import { TagsPopup } from './TagsPopup';
import type { Match, MatchTimeline } from '../types';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import { api } from '../api';
import ReplayTab from '../replay/ReplayTab';
import { trackPointer } from '../utils';
import Actions from './Actions';
import Graphs from './Graphs';
import { ImButton, ImTabBar } from './imgui';
import { useLogStats } from './log';
import { CC, hasScores } from './match';
import MatchHeader from './MatchHeader';
import Scoreboard, { scoreboardCsv } from './Scoreboard';
import Timeline from './Timeline';
import { DEFAULT_VIEW, type View } from './view';

type Tab = 'Scoreboard' | 'Timeline' | 'Graphs' | 'Actions' | 'Replay';

/** By match id. */
const lastTabs = new Map<string, Tab>();

const useTimeline = (id: string) => {
  const [timeline, setTimeline] = useState<MatchTimeline>();
  useEffect(() => {
    let live = true;
    void api.getTimeline(id).then((loaded) => live && setTimeline(loaded));
    return () => {
      live = false;
    };
  }, [id]);
  return timeline;
};

/** Nothing clickable may be under this. */
const APP_TITLE_BAR = 24;

type Props = {
  match: Match;
  /** Windows below this one. */
  layer: number;
  isOnTop: boolean;
  onFocus: (match: Match) => void;
  onClose: (id: string) => void;
};

const MatchWindow = ({ match, layer, isOnTop, onFocus, onClose }: Props) => {
  const { id } = match;
  const timeline = useTimeline(id);
  const log = useLogStats(useMemo(() => [match], [match]));
  const stats = log && (log[id] ?? null);

  const [tab, setTab] = useState<Tab>(lastTabs.get(id) ?? 'Scoreboard');
  const [replayAt, setReplayAt] = useState<number>();
  const [view, setView] = useState<View>(DEFAULT_VIEW);
  const change = (changes: Partial<View>) => setView({ ...view, ...changes });

  const [tagsAt, setTagsAt] = useState<{ x: number; y: number }>();
  const closeTags = useCallback(() => setTagsAt(undefined), []);
  const [collapsed, setCollapsed] = useState(false);
  const [wide, setWide] = useState(false);
  const [position, setPosition] = useState({
    x: Math.max(20, (window.innerWidth - 780) / 2) + layer * 24,
    y: (window.innerHeight - 900) / 2 + layer * 24,
  });
  const ref = useRef<HTMLDivElement>(null);

  const openTab = (next: Tab, at?: number) => {
    lastTabs.set(id, next);
    setTab(next);
    setReplayAt(at);
  };
  useEffect(() => {
    if (tab === 'Replay') setWide(true);
  }, [tab]);

  /** Keeps the title bar on screen, so its buttons can always be clicked. */
  const moveTo = (x: number, y: number) => {
    const width = ref.current?.offsetWidth ?? 780;
    const maxX = Math.max(0, window.innerWidth - width);
    setPosition({
      x: Math.max(0, Math.min(x, maxX)),
      y: Math.max(APP_TITLE_BAR, Math.min(y, window.innerHeight - 30)),
    });
  };
  const refit = () => moveTo(position.x, position.y);
  useLayoutEffect(refit, [collapsed, wide]);
  useEffect(() => {
    window.addEventListener('resize', refit);
    return () => window.removeEventListener('resize', refit);
  });
  useEffect(() => {
    const onKeyDown = ({ key }: KeyboardEvent) => {
      if (key === 'Escape' && isOnTop && !collapsed) onClose(id);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [collapsed, id, isOnTop, onClose]);

  const startDrag = (e: PointerEvent) => {
    if (e.target instanceof Element && e.target.closest('button')) return;
    const x = e.clientX - position.x;
    const y = e.clientY - position.y;
    trackPointer((move) => moveTo(move.clientX - x, move.clientY - y));
  };

  const tabs: Tab[] = timeline
    ? [
        'Scoreboard',
        'Timeline',
        'Graphs',
        ...(Object.keys(timeline.actions).length ? (['Actions'] as const) : []),
        'Replay',
      ]
    : ['Scoreboard', 'Replay'];

  const renderTab = () => {
    if (tab === 'Replay') {
      return (
        <ReplayTab
          match={match}
          timeline={timeline}
          openAt={replayAt}
          paused={collapsed}
        />
      );
    }
    const shared = { match, log: stats, view, change };
    if (tab === 'Scoreboard' || !timeline) {
      return <Scoreboard {...shared} timeline={timeline} />;
    }
    const props = { ...shared, timeline };
    if (tab === 'Graphs') return <Graphs {...props} />;
    if (tab === 'Actions') return <Actions {...props} />;
    return (
      <Timeline {...props} onOpenReplay={(epoch) => openTab('Replay', epoch)} />
    );
  };

  const fullWidth = wide ? Math.min(1280, window.innerWidth - 40) : 780;
  const size = collapsed
    ? { width: 360 }
    : {
        width: fullWidth,
        height: Math.min(900, window.innerHeight - 40),
        minWidth: 650,
        minHeight: 420,
        resize: 'both' as const,
      };

  return (
    <div
      ref={ref}
      onPointerDownCapture={() => onFocus(match)}
      className="im-root im-window fixed overflow-hidden"
      style={{
        ...size,
        left: position.x,
        top: position.y,
        maxWidth: '98vw',
        maxHeight: '98vh',
        zIndex: 50 + layer,
        boxShadow: '0 8px 30px rgba(0,0,0,0.6)',
      }}
    >
      <div className="im-titlebar" onPointerDown={startDrag}>
        <button
          type="button"
          className="im-titlebar-btn"
          title={t(collapsed ? 'Expand' : 'Collapse (keeps your place)')}
          style={{ fontSize: 9 }}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? '▶' : '▼'}
        </button>
        <span
          className="im-titlebar-title"
          onDoubleClick={() => setCollapsed(!collapsed)}
        >
          {t('Match Details')}: {id}
        </span>
        <button
          type="button"
          className="im-titlebar-btn"
          onClick={() => onClose(id)}
        >
          ✕
        </button>
      </div>
      <div
        className="im-window-body"
        style={{ display: collapsed ? 'none' : undefined }}
      >
        <MatchHeader match={match}>
          <ImButton
            icon
            tip="Copy CSV to clipboard"
            onClick={() =>
              void navigator.clipboard.writeText(
                scoreboardCsv(match, stats?.shields),
              )
            }
          >
            <FaIcon icon={faCopy.icon} />
          </ImButton>
          <ImButton
            icon
            tip="Favorite match"
            style={{ color: match.isBookmarked ? CC.yellow : undefined }}
            onClick={() =>
              void api.updateMatches([id], ({ isBookmarked }) => ({
                isBookmarked: !isBookmarked,
              }))
            }
          >
            <FaIcon icon={faStar.icon} />
          </ImButton>
          <ImButton
            icon
            tip="Set tags"
            style={{ color: match.tags ? CC.yellow : undefined }}
            onClick={({ clientX: x, clientY: y }) => setTagsAt({ x, y })}
          >
            <FaIcon icon={faTags.icon} />
          </ImButton>
          {tagsAt && (
            <TagsPopup match={match} at={tagsAt} onClose={closeTags} />
          )}
        </MatchHeader>
        {hasScores(match) ? (
          <>
            <ImTabBar tabs={tabs} active={tab} onChange={openTab} />
            {renderTab()}
          </>
        ) : (
          t('Post game statistics unavailable.')
        )}
      </div>
    </div>
  );
};

export default MatchWindow;
