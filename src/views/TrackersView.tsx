import React, { useCallback, useMemo, useState } from 'react';
import {
  addDays,
  differenceInCalendarDays,
  format,
  isFuture,
  isSameDay,
  isToday,
  startOfDay,
  subDays,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { Log, Tracker } from '@/types/lifeos';
import {
  addLog,
  addTracker,
  archiveTracker,
  createStarterTrackers,
  deleteBooleanLogsForDate,
  deleteLastLog,
  deleteLogsForDate,
  deleteTracker,
  getAllLogs,
  getLogsByDate,
  getTrackers,
} from '@/services/database';
import { calculateTrackerStreaks, isTrackerDayCompleted } from '@/services/analysis';
import { STARTER_TEMPLATES, type StarterTemplate } from '@/constants/trackers';
import { TrackerIcon } from '@/utils/icons';
import { TrackerCard } from '@/components/TrackerCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';

interface TrackersViewProps {
  dataVersion: number;
  onDataChanged: () => void;
  onNewTracker: () => void;
  onEditTracker: (tracker: Tracker) => void;
  onToast: (message: string) => void;
}

export const TrackersView: React.FC<TrackersViewProps> = ({
  dataVersion,
  onDataChanged,
  onNewTracker,
  onEditTracker,
  onToast,
}) => {
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [journalTracker, setJournalTracker] = useState<Tracker | null>(null);
  const [journalValue, setJournalValue] = useState('');
  const [journalNote, setJournalNote] = useState('');
  const [trackerToDelete, setTrackerToDelete] = useState<Tracker | null>(null);

  const dateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);

  const trackers = useMemo(() => {
    void dataVersion;
    return getTrackers();
  }, [dataVersion]);

  const allLogs = useMemo(() => {
    void dataVersion;
    return getAllLogs();
  }, [dataVersion]);

  const logs = useMemo(() => {
    void dataVersion;
    return getLogsByDate(dateStr);
  }, [dataVersion, dateStr]);

  const logsByTracker = useMemo(() => {
    const map = new Map<number, Log[]>();
    logs.forEach((l) => {
      const list = map.get(l.tracker_id) || [];
      list.push(l);
      map.set(l.tracker_id, list);
    });
    return map;
  }, [logs]);

  const streaksByTracker = useMemo(() => {
    const map = new Map<number, number>();
    const today = new Date();
    trackers.forEach((t) => {
      map.set(t.id, calculateTrackerStreaks(t, allLogs, today).currentStreak);
    });
    return map;
  }, [trackers, allLogs]);

  const completionStats = useMemo(() => {
    if (trackers.length === 0) return { completed: 0, total: 0, pct: 0 };
    const completed = trackers.filter((t) =>
      isTrackerDayCompleted(t, logsByTracker.get(t.id) || []),
    ).length;
    const total = trackers.length;
    return { completed, total, pct: Math.round((completed / total) * 100) };
  }, [trackers, logsByTracker]);

  const quickDates = useMemo(() => {
    const today = startOfDay(new Date());
    const selDay = startOfDay(selectedDate);
    const diff = differenceInCalendarDays(today, selDay);
    const windowEnd = diff >= 7 ? selDay : today;
    return Array.from({ length: 7 }, (_, idx) => subDays(windowEnd, 6 - idx));
  }, [selectedDate]);

  const navigateDate = useCallback(
    (amount: number) => {
      const newDate = addDays(selectedDate, amount);
      if (!isFuture(startOfDay(newDate))) {
        setSelectedDate(newDate);
      }
    },
    [selectedDate],
  );

  const handleAddLog = (trackerId: number, value: string, type: string, note = '') => {
    addLog(trackerId, value, selectedDate, type, note);
    onDataChanged();
  };

  const handleRemoveLastLog = (trackerId: number) => {
    deleteLastLog(trackerId, dateStr);
    onDataChanged();
  };

  const handleClearDayLogs = (tracker: Tracker) => {
    deleteLogsForDate(tracker.id, dateStr);
    onDataChanged();
  };

  const handleToggleBoolean = (tracker: Tracker) => {
    const existing = logsByTracker.get(tracker.id) || [];
    if (existing.length > 0) {
      deleteBooleanLogsForDate(tracker.id, dateStr);
    } else {
      addLog(tracker.id, 'true', selectedDate, tracker.type);
    }
    onDataChanged();
  };

  const handleArchiveTracker = (tracker: Tracker) => {
    archiveTracker(tracker.id);
    onDataChanged();
    onToast(`Archived "${tracker.name}" — restore anytime in Settings`);
  };

  const handleAddSingleStarter = (template: StarterTemplate) => {
    addTracker({
      name: template.name,
      type: template.type,
      icon: template.icon,
      color: template.color,
      goal: template.goal,
    });
    onDataChanged();
    onToast(`Added ${template.name} tracker`);
  };

  const handleAddStarterPack = () => {
    const created = createStarterTrackers(
      STARTER_TEMPLATES.map((t) => ({
        name: t.name,
        type: t.type,
        icon: t.icon,
        color: t.color,
        goal: t.goal,
      })),
    );
    onDataChanged();
    onToast(`Added ${created.length} starter trackers`);
  };

  const openJournalModal = (tracker: Tracker) => {
    const existing = logsByTracker.get(tracker.id) || [];
    setJournalValue(existing.length > 0 ? existing[0].value : '');
    setJournalNote(existing.length > 0 ? existing[0].note || '' : '');
    setJournalTracker(tracker);
  };

  const handleSaveJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalTracker) return;
    const trimmed = journalValue.trim();
    if (!trimmed) {
      if (journalHasExisting) {
        handleClearDayLogs(journalTracker);
        onToast(`Cleared ${journalTracker.name} entry`);
      } else {
        onToast('Write a reflection before saving');
        return;
      }
    } else {
      handleAddLog(journalTracker.id, trimmed, journalTracker.type, journalNote.trim());
    }
    setJournalValue('');
    setJournalNote('');
    setJournalTracker(null);
  };

  const journalWordCount = journalValue
    ? journalValue.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const journalHasExisting = journalTracker
    ? (logsByTracker.get(journalTracker.id) || []).length > 0
    : false;

  const dateDisplay = isToday(selectedDate)
    ? 'Today'
    : format(selectedDate, 'EEEE, MMM d');
  const nextDisabled = isFuture(startOfDay(addDays(selectedDate, 1)));

  return (
    <div className="relative flex-1 pb-24 md:pb-12">
      {/* Date Navigation & 7-Day Strip */}
      <div className="px-4 pt-3 pb-2">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigateDate(-1)}
            aria-label="Previous day"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#CCC] transition hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft size={22} />
          </button>

          <div className="flex flex-col items-center">
            <span className="text-base font-semibold text-white">{dateDisplay}</span>
            {!isToday(selectedDate) && (
              <button
                type="button"
                onClick={() => setSelectedDate(new Date())}
                className="mt-0.5 text-xs font-medium text-[#BB86FC] hover:underline"
              >
                Back to Today
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => navigateDate(1)}
            disabled={nextDisabled}
            aria-label="Next day"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#CCC] transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
          >
            <ChevronRight size={22} />
          </button>
        </div>

        {/* 7-Day Quick Strip */}
        <div className="mx-auto mt-2.5 grid max-w-lg grid-cols-7 gap-1.5">
          {quickDates.map((d) => {
            const active = isSameDay(d, selectedDate);
            const todayMarker = isToday(d);
            return (
              <button
                key={format(d, 'yyyy-MM-dd')}
                type="button"
                onClick={() => setSelectedDate(d)}
                className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border py-1.5 transition ${
                  active
                    ? 'border-[#BB86FC] bg-[#663399] text-white'
                    : 'border-[#252525] bg-[#1A1A1A] text-[#999] hover:border-[#363636] hover:text-white'
                }`}
              >
                <span className="text-[10px] font-medium">{format(d, 'EEE')}</span>
                <span className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                  {format(d, 'd')}
                </span>
                {todayMarker && !active && (
                  <span className="mt-0.5 text-[9px] font-semibold text-[#BB86FC]">
                    Today
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Daily Progress Summary */}
      {trackers.length > 0 && (
        <div className="px-4 pt-2 pb-3">
          <div className="rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A] px-4 py-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-medium text-[#CCC]">
                {completionStats.completed === completionStats.total
                  ? 'All daily targets completed'
                  : 'Daily Check-In Progress'}
              </span>
              <span className="font-mono font-semibold text-[#BB86FC] tabular-nums">
                {completionStats.completed} of {completionStats.total} ·{' '}
                {completionStats.pct}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#2A2A2A]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#663399] to-[#BB86FC] transition-all duration-300"
                style={{ width: `${completionStats.pct}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Tracker Grid or Starter Templates Onboarding */}
      {trackers.length === 0 ? (
        <div className="mx-auto mt-8 max-w-3xl px-4">
          <div className="rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-6 text-center md:p-8">
            <h2 className="text-2xl font-bold text-white" style={{ textWrap: 'balance' }}>
              Welcome to LifeOS
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[#A0A0A0]">
              Start fast with curated daily habits below, or build a custom tracker for
              any routine, metric, or journal.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleAddStarterPack}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl bg-[#663399] px-5 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#7a42b3]"
              >
                <Sparkles size={16} />
                Add All 6 Essentials
              </button>
              <button
                type="button"
                onClick={onNewTracker}
                className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-[#383838] bg-[#252525] px-5 py-2.5 text-sm font-semibold text-white transition hover:border-[#555]"
              >
                <Plus size={16} />
                Create Custom Tracker
              </button>
            </div>
          </div>

          <div className="mt-6">
            <h3 className="mb-3 text-sm font-semibold text-[#B0B0B0]">
              Or pick individual starter trackers
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.name}
                  type="button"
                  onClick={() => handleAddSingleStarter(tpl)}
                  className="flex min-h-[68px] items-center gap-3.5 rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4 text-left transition hover:border-[#444] hover:bg-[#232323]"
                >
                  <div
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${tpl.color}20` }}
                  >
                    <TrackerIcon name={tpl.icon} size={22} color={tpl.color} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-bold text-white">
                      {tpl.name}
                    </div>
                    <div className="truncate text-xs text-[#888]">{tpl.subtitle}</div>
                  </div>
                  <Plus size={16} className="shrink-0 text-[#888]" />
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 px-4 pt-1 md:grid-cols-2">
          {trackers.map((tracker) => (
            <TrackerCard
              key={tracker.id}
              tracker={tracker}
              logs={logsByTracker.get(tracker.id) || []}
              streak={streaksByTracker.get(tracker.id) || 0}
              onAddLog={(val, type) =>
                handleAddLog(tracker.id, val, type || tracker.type)
              }
              onRemoveLastLog={() => handleRemoveLastLog(tracker.id)}
              onClearDayLogs={() => handleClearDayLogs(tracker)}
              onToggleBoolean={() => handleToggleBoolean(tracker)}
              onOpenJournal={() => openJournalModal(tracker)}
              onEditTracker={() => onEditTracker(tracker)}
              onArchiveTracker={() => handleArchiveTracker(tracker)}
              onDeleteTracker={() => setTrackerToDelete(tracker)}
            />
          ))}
        </div>
      )}

      {/* Mobile Floating Action Button */}
      {trackers.length > 0 && (
        <button
          type="button"
          onClick={onNewTracker}
          aria-label="Create new tracker"
          className="fixed bottom-20 right-5 z-30 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#663399] text-white shadow-xl transition hover:scale-105 hover:bg-[#7a42b3] active:scale-95 md:hidden"
        >
          <Plus size={26} />
        </button>
      )}

      {/* Journal Dialog */}
      {journalTracker && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setJournalTracker(null)}
        >
          <form
            onSubmit={handleSaveJournal}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-6 shadow-2xl"
          >
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-lg font-bold text-white">{journalTracker.name}</h3>
              <span className="font-mono text-xs text-[#888] tabular-nums">
                {journalWordCount} {journalWordCount === 1 ? 'word' : 'words'}
              </span>
            </div>
            <textarea
              rows={5}
              value={journalValue}
              onChange={(e) => setJournalValue(e.target.value)}
              placeholder="Write your thoughts or daily summary..."
              autoFocus
              className="mt-4 w-full rounded-xl border border-[#383838] bg-[#121212] p-3 text-sm leading-relaxed text-white placeholder-[#666] outline-none focus:border-[#BB86FC]"
            />
            <input
              type="text"
              value={journalNote}
              onChange={(e) => setJournalNote(e.target.value)}
              placeholder="Optional tag or context note (e.g. Evening walk)"
              className="mt-3 w-full rounded-xl border border-[#383838] bg-[#121212] px-3 py-2.5 text-xs text-white placeholder-[#666] outline-none focus:border-[#BB86FC]"
            />
            <div className="mt-5 flex items-center justify-between gap-2">
              {journalHasExisting ? (
                <button
                  type="button"
                  onClick={() => {
                    handleClearDayLogs(journalTracker);
                    setJournalTracker(null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-[#CF6679] hover:bg-white/5"
                >
                  <Trash2 size={14} />
                  Clear Entry
                </button>
              ) : (
                <span />
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setJournalTracker(null)}
                  className="min-h-[40px] rounded-xl px-4 py-2 text-sm font-semibold text-[#AAA] hover:bg-white/5 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[40px] rounded-xl bg-[#663399] px-5 py-2 text-sm font-semibold text-white hover:bg-[#7a42b3]"
                >
                  Save
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Delete Tracker Confirmation */}
      <ConfirmDialog
        open={Boolean(trackerToDelete)}
        title="Confirm Delete"
        description={`Are you sure? This will permanently delete all history for "${trackerToDelete?.name ?? ''}". You can archive it instead to keep your analytics intact.`}
        confirmLabel="Delete Everything"
        destructive
        onCancel={() => setTrackerToDelete(null)}
        onConfirm={() => {
          if (trackerToDelete) {
            deleteTracker(trackerToDelete.id);
            setTrackerToDelete(null);
            onDataChanged();
          }
        }}
      />
    </div>
  );
};
