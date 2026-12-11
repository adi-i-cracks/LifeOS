import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  MinusCircle,
  MoreVertical,
  Pencil,
  PlusCircle,
  Trash2,
} from 'lucide-react';
import type { Log, Tracker } from '@/types/lifeos';
import { TrackerIcon } from '@/utils/icons';

interface TrackerCardProps {
  tracker: Tracker;
  logs: Log[];
  onAddLog: (value: string, type?: string) => void;
  onRemoveLastLog: () => void;
  onToggleBoolean: () => void;
  onOpenJournal: () => void;
  onEditTracker: () => void;
  onDeleteTracker: () => void;
}

export const TrackerCard: React.FC<TrackerCardProps> = ({
  tracker,
  logs,
  onAddLog,
  onRemoveLastLog,
  onToggleBoolean,
  onOpenJournal,
  onEditTracker,
  onDeleteTracker,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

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
      ? logs.reduce((sum, l) => sum + (parseFloat(l.value) || 1), 0)
      : logs.length;

  const journalPreview =
    tracker.type === 'text' && logs.length > 0 ? logs[0].value : '';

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
          <div
            className="fixed inset-0 z-20"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute right-0 top-11 z-30 w-36 overflow-hidden rounded-xl border border-[#333] bg-[#252525] py-1 shadow-xl">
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
        className="flex min-h-[82px] cursor-pointer items-center rounded-2xl p-4 shadow-md transition-all select-none active:scale-[0.99]"
        style={{
          backgroundColor: isActive ? tracker.color : '#1E1E1E',
          boxShadow: isActive ? `0 8px 24px ${tracker.color}40` : undefined,
        }}
      >
        <TrackerIcon
          name={tracker.icon}
          size={30}
          color={isActive ? '#ffffff' : tracker.color}
        />
        <div className="ml-4 min-w-0 flex-1">
          <div className="truncate text-lg font-bold text-white">{tracker.name}</div>
          <div
            className="text-xs"
            style={{
              color: isActive ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.58)',
            }}
          >
            {isActive ? 'Done' : 'Tap to complete'}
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
    return (
      <div className="rounded-2xl bg-[#1E1E1E] p-4 shadow-md">
        <div className="flex items-center">
          <TrackerIcon name={tracker.icon} size={30} color={tracker.color} />
          <div className="ml-4 min-w-0 flex-1">
            <div className="truncate text-lg font-bold text-white">{tracker.name}</div>
            <div className="text-xs text-white/58">Daily Tally</div>
          </div>
          <ActionMenu />
        </div>

        <div className="mt-3 flex items-center justify-center gap-4">
          <button
            type="button"
            disabled={logs.length === 0}
            onClick={onRemoveLastLog}
            aria-label={`Decrease ${tracker.name}`}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#BBB] transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
          >
            <MinusCircle size={32} />
          </button>

          <div
            className="flex h-[56px] min-w-[84px] items-center justify-center rounded-xl px-4"
            style={{ backgroundColor: `${tracker.color}22` }}
          >
            <span
              className="text-3xl font-black tabular-nums"
              style={{ color: tracker.color }}
            >
              {counterTotal}
            </span>
          </div>

          <button
            type="button"
            onClick={() => onAddLog('1', tracker.type)}
            aria-label={`Increase ${tracker.name}`}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition hover:scale-105 active:scale-95"
            style={{ color: tracker.color }}
          >
            <PlusCircle size={38} />
          </button>
        </div>
      </div>
    );
  }

  if (tracker.type === 'scalar') {
    const isLogged = logs.length > 0;
    const commitScalar = (raw: string) => {
      onAddLog(String(Number(raw)), tracker.type);
    };
    return (
      <div className="rounded-2xl bg-[#1E1E1E] p-4 shadow-md">
        <div className="flex items-center">
          <TrackerIcon name={tracker.icon} size={30} color={tracker.color} />
          <div className="ml-4 min-w-0 flex-1">
            <div className="truncate text-lg font-bold text-white">{tracker.name}</div>
            <div className="text-xs text-white/58 tabular-nums">
              Current Rating: {localValue}
              {!isLogged && ' (drag to log)'}
            </div>
          </div>
          <ActionMenu />
        </div>

        <div className="mt-3">
          <input
            type="range"
            min={1}
            max={10}
            step={1}
            value={localValue}
            aria-label={`${tracker.name} rating`}
            onChange={(e) => setLocalValue(Number(e.target.value))}
            onPointerUp={(e) => commitScalar((e.target as HTMLInputElement).value)}
            onKeyUp={(e) => commitScalar((e.target as HTMLInputElement).value)}
            className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-[#333]"
            style={{ accentColor: tracker.color }}
          />
          <div className="mt-1.5 flex justify-between px-1 text-xs font-medium text-[#888] tabular-nums">
            <span>1</span>
            <span>5</span>
            <span>10</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-[82px] items-center rounded-2xl bg-[#1E1E1E] p-4 shadow-md">
      <button
        type="button"
        onClick={onOpenJournal}
        className="flex min-h-[44px] min-w-0 flex-1 items-center text-left"
      >
        <TrackerIcon name={tracker.icon} size={30} color={tracker.color} />
        <div className="ml-4 min-w-0 flex-1 pr-2">
          <div className="truncate text-lg font-bold text-white">{tracker.name}</div>
          <div className="line-clamp-1 text-xs text-white/60">
            {journalPreview || 'Write entry...'}
          </div>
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
