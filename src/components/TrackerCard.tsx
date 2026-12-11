import React, { useEffect, useState } from 'react';
import {
  Archive,
  Check,
  CheckCircle2,
  Circle,
  MinusCircle,
  MoreVertical,
  Pencil,
  Plus,
  PlusCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { Log, Tracker } from '@/types/lifeos';
import { TrackerIcon } from '@/utils/icons';

interface TrackerCardProps {
  tracker: Tracker;
  logs: Log[];
  streak?: number;
  onAddLog: (value: string, type?: string) => void;
  onRemoveLastLog: () => void;
  onClearDayLogs: () => void;
  onToggleBoolean: () => void;
  onOpenJournal: () => void;
  onEditTracker: () => void;
  onArchiveTracker: () => void;
  onDeleteTracker: () => void;
}

export const TrackerCard: React.FC<TrackerCardProps> = ({
  tracker,
  logs,
  streak = 0,
  onAddLog,
  onRemoveLastLog,
  onClearDayLogs,
  onToggleBoolean,
  onOpenJournal,
  onEditTracker,
  onArchiveTracker,
  onDeleteTracker,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [customAmountOpen, setCustomAmountOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState('');

  const initialScalar =
    tracker.type === 'scalar' && logs.length > 0 ? parseFloat(logs[0].value) || 5 : 5;
  const [localValue, setLocalValue] = useState<number>(initialScalar);

  useEffect(() => {
    if (tracker.type === 'scalar') {
      const dbValue = logs.length > 0 ? parseFloat(logs[0].value) || 5 : 5;
      setLocalValue(dbValue);
    }
  }, [logs, tracker.type]);

  const counterTotal =
    tracker.type === 'counter'
      ? Math.round(
          logs.reduce((sum, l) => {
            const parsed = parseFloat(l.value);
            return sum + (Number.isFinite(parsed) ? parsed : 0);
          }, 0) * 100,
        ) / 100
      : logs.length;

  const journalPreview = tracker.type === 'text' && logs.length > 0 ? logs[0].value : '';
  const journalWordCount = journalPreview
    ? journalPreview.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const ActionMenu = ({ inverted = false }: { inverted?: boolean }) => (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-label={`Manage ${tracker.name}`}
        onClick={() => setMenuOpen((prev) => !prev)}
        className={`flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition ${
          inverted
            ? 'text-white/85 hover:bg-white/15 hover:text-white'
            : 'text-[#888] hover:bg-white/10 hover:text-white'
        }`}
      >
        <MoreVertical size={18} />
      </button>
      {menuOpen && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setMenuOpen(false)} />
          <div className="absolute right-0 top-11 z-30 w-40 overflow-hidden rounded-xl border border-[#2F2F2F] bg-[#242424] py-1 shadow-xl">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onEditTracker();
              }}
              className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-white hover:bg-white/10"
            >
              <Pencil size={14} />
              Edit
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onArchiveTracker();
              }}
              className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-[#CCC] hover:bg-white/10 hover:text-white"
            >
              <Archive size={14} />
              Archive
            </button>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onDeleteTracker();
              }}
              className="flex min-h-[40px] w-full items-center gap-2.5 px-3.5 py-2 text-left text-sm text-[#CF6679] hover:bg-white/10"
            >
              <Trash2 size={14} />
              Delete
            </button>
          </div>
        </>
      )}
    </div>
  );

  if (tracker.type === 'boolean') {
    const isActive = logs.length > 0;
    return (
      <div
        role="button"
        tabIndex={0}
        onClick={onToggleBoolean}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onToggleBoolean();
          }
        }}
        className="flex min-h-[84px] cursor-pointer items-center rounded-2xl border p-4 shadow-md transition-all select-none active:scale-[0.99]"
        style={{
          backgroundColor: isActive ? tracker.color : '#1E1E1E',
          borderColor: isActive ? tracker.color : '#2A2A2A',
          boxShadow: isActive ? `0 8px 24px ${tracker.color}35` : undefined,
        }}
      >
        <TrackerIcon
          name={tracker.icon}
          size={30}
          color={isActive ? '#ffffff' : tracker.color}
        />
        <div className="ml-4 min-w-0 flex-1">
          <div className="truncate text-base font-bold text-white">{tracker.name}</div>
          <div
            className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs"
            style={{
              color: isActive ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.58)',
            }}
          >
            <span>{isActive ? 'Completed' : 'Tap to complete'}</span>
            {streak > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  <span aria-hidden="true">🔥</span> {streak}d streak
                </span>
              </>
            )}
          </div>
        </div>
        <div className="flex items-center gap-0.5">
          {isActive ? (
            <CheckCircle2 size={28} color="#ffffff" />
          ) : (
            <Circle size={28} color="#666666" />
          )}
          <ActionMenu inverted={isActive} />
        </div>
      </div>
    );
  }

  if (tracker.type === 'counter') {
    const hasGoal = tracker.goal > 0;
    const goalPercent = hasGoal
      ? Math.min(100, Math.round((counterTotal / tracker.goal) * 100))
      : 0;
    const goalMet = hasGoal && counterTotal >= tracker.goal;

    const handleCustomSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const n = parseFloat(customAmount);
      if (!Number.isFinite(n) || n <= 0) return;
      onAddLog(String(n), tracker.type);
      setCustomAmount('');
      setCustomAmountOpen(false);
    };

    return (
      <div className="rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4 shadow-md">
        <div className="flex items-center">
          <TrackerIcon name={tracker.icon} size={30} color={tracker.color} />
          <div className="ml-4 min-w-0 flex-1">
            <div className="truncate text-base font-bold text-white">{tracker.name}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-white/60">
              <span>
                {goalMet ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#4CAF50]">
                    <Check size={12} /> Goal reached
                  </span>
                ) : hasGoal ? (
                  <span className="font-mono tabular-nums">
                    Goal {counterTotal}/{tracker.goal}
                  </span>
                ) : (
                  'Daily Tally'
                )}
              </span>
              {streak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    <span aria-hidden="true">🔥</span> {streak}d streak
                  </span>
                </>
              )}
            </div>
          </div>
          <ActionMenu />
        </div>

        {hasGoal && (
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#2A2A2A]">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{ width: `${goalPercent}%`, backgroundColor: tracker.color }}
            />
          </div>
        )}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={logs.length === 0}
              onClick={onRemoveLastLog}
              aria-label={`Undo last ${tracker.name} entry`}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#BBB] transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
            >
              <MinusCircle size={28} />
            </button>

            <div
              className="flex h-[48px] min-w-[72px] items-center justify-center rounded-xl px-3.5"
              style={{ backgroundColor: `${tracker.color}22` }}
            >
              <span
                className="font-mono text-2xl font-bold tabular-nums"
                style={{ color: tracker.color }}
              >
                {counterTotal}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onAddLog('1', tracker.type)}
              aria-label={`Increase ${tracker.name} by 1`}
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition hover:scale-105 active:scale-95"
              style={{ color: tracker.color }}
            >
              <PlusCircle size={34} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onAddLog('5', tracker.type)}
              aria-label={`Add 5 to ${tracker.name}`}
              className="min-h-[40px] rounded-xl border border-[#333] bg-[#252525] px-3 font-mono text-xs font-semibold text-[#DDD] tabular-nums transition hover:border-[#444] hover:text-white"
            >
              +5
            </button>
            <button
              type="button"
              onClick={() => setCustomAmountOpen((prev) => !prev)}
              aria-label={`Add custom amount to ${tracker.name}`}
              className="flex min-h-[40px] items-center gap-1 rounded-xl border border-[#333] bg-[#252525] px-3 text-xs font-semibold text-[#DDD] transition hover:border-[#444] hover:text-white"
            >
              <Plus size={12} />
              Custom
            </button>
          </div>
        </div>

        {customAmountOpen && (
          <form onSubmit={handleCustomSubmit} className="mt-3 flex items-center gap-2">
            <input
              type="number"
              min={0.01}
              step="any"
              value={customAmount}
              onChange={(e) => setCustomAmount(e.target.value)}
              placeholder="Amount (e.g. 15)"
              autoFocus
              className="min-h-[40px] flex-1 rounded-xl border border-[#333] bg-[#121212] px-3 font-mono text-xs text-white placeholder-[#666] tabular-nums outline-none focus:border-[#BB86FC]"
            />
            <button
              type="submit"
              className="min-h-[40px] rounded-xl px-4 text-xs font-bold text-white transition"
              style={{ backgroundColor: tracker.color }}
            >
              Add
            </button>
          </form>
        )}
      </div>
    );
  }

  if (tracker.type === 'scalar') {
    const isLogged = logs.length > 0;
    const hasGoal = tracker.goal > 0;
    const goalMet = isLogged && hasGoal && localValue >= tracker.goal;

    const commitScalar = (val: number) => {
      setLocalValue(val);
      onAddLog(String(val), tracker.type);
    };

    return (
      <div className="rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4 shadow-md">
        <div className="flex items-center">
          <TrackerIcon name={tracker.icon} size={30} color={tracker.color} />
          <div className="ml-4 min-w-0 flex-1">
            <div className="truncate text-base font-bold text-white">{tracker.name}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-white/60">
              {isLogged ? (
                <span className="font-mono font-semibold text-white tabular-nums">
                  {localValue}/10
                </span>
              ) : (
                <span>Tap 1–10 to log</span>
              )}
              {hasGoal && (
                <>
                  <span aria-hidden="true">·</span>
                  <span
                    className={`font-mono tabular-nums ${
                      goalMet ? 'font-semibold text-[#4CAF50]' : ''
                    }`}
                  >
                    Target {tracker.goal}+
                  </span>
                </>
              )}
              {streak > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    <span aria-hidden="true">🔥</span> {streak}d streak
                  </span>
                </>
              )}
            </div>
          </div>
          {isLogged && (
            <button
              type="button"
              onClick={onClearDayLogs}
              aria-label={`Clear ${tracker.name} rating for this day`}
              className="mr-1 flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-[#888] transition hover:bg-white/5 hover:text-white"
            >
              <RotateCcw size={12} />
              Clear
            </button>
          )}
          <ActionMenu />
        </div>

        {/* 1-10 Quick-Tap Strip (fixes dragging/clicking 5 bug and speeds up check-in) */}
        <div className="mt-3 grid grid-cols-5 gap-1.5 sm:grid-cols-10">
          {Array.from({ length: 10 }, (_, idx) => idx + 1).map((n) => {
            const active = isLogged && localValue === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => commitScalar(n)}
                aria-label={`Rate ${tracker.name} ${n} out of 10`}
                className="flex min-h-[38px] items-center justify-center rounded-lg border font-mono text-xs font-bold tabular-nums transition active:scale-95"
                style={
                  active
                    ? {
                        backgroundColor: tracker.color,
                        borderColor: tracker.color,
                        color: '#FFFFFF',
                      }
                    : {
                        backgroundColor: '#161616',
                        borderColor: '#2E2E2E',
                        color: '#B0B0B0',
                      }
                }
              >
                {n}
              </button>
            );
          })}
        </div>

        <div className="mt-2.5">
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={localValue}
            aria-label={`${tracker.name} rating slider`}
            onChange={(e) => setLocalValue(Number(e.target.value))}
            onPointerUp={(e) =>
              commitScalar(Number((e.target as HTMLInputElement).value))
            }
            onKeyUp={(e) => commitScalar(Number((e.target as HTMLInputElement).value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#2E2E2E]"
            style={{ accentColor: tracker.color }}
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[84px] items-center rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4 shadow-md">
      <button
        type="button"
        onClick={onOpenJournal}
        className="flex min-h-[44px] min-w-0 flex-1 items-center text-left"
      >
        <TrackerIcon name={tracker.icon} size={30} color={tracker.color} />
        <div className="ml-4 min-w-0 flex-1 pr-2">
          <div className="truncate text-base font-bold text-white">{tracker.name}</div>
          <div className="mt-0.5 line-clamp-1 text-xs text-white/60">
            {journalPreview || 'Write entry...'}
          </div>
          {(journalWordCount > 0 || streak > 0) && (
            <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-[#888] tabular-nums">
              {journalWordCount > 0 && <span>{journalWordCount} words</span>}
              {journalWordCount > 0 && streak > 0 && <span aria-hidden="true">·</span>}
              {streak > 0 && (
                <span>
                  <span aria-hidden="true">🔥</span> {streak}d streak
                </span>
              )}
            </div>
          )}
        </div>
      </button>
      <div className="flex items-center gap-0.5">
        <button
          type="button"
          onClick={onOpenJournal}
          aria-label={`Write ${tracker.name} entry`}
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#BBB] transition hover:bg-white/10 hover:text-white"
        >
          <Pencil size={18} />
        </button>
        <ActionMenu />
      </div>
    </div>
  );
};
