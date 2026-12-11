import React, { useCallback, useMemo, useState } from 'react';
import { addDays, format, isFuture, isToday, startOfDay } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import type { Log, Tracker } from '@/types/lifeos';
import {
  addLog,
  deleteBooleanLogsForDate,
  deleteLastLog,
  deleteTracker,
  getLogsByDate,
  getTrackers,
} from '@/services/database';
import { TrackerCard } from '@/components/TrackerCard';
import { ConfirmDialog } from '@/components/ConfirmDialog';

interface TrackersViewProps {
  dataVersion: number;
  onDataChanged: () => void;
  onNewTracker: () => void;
  onEditTracker: (tracker: Tracker) => void;
}

export const TrackersView: React.FC<TrackersViewProps> = ({
  dataVersion,
  onDataChanged,
  onNewTracker,
  onEditTracker,
}) => {
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [journalTracker, setJournalTracker] = useState<Tracker | null>(null);
  const [journalValue, setJournalValue] = useState('');
  const [trackerToDelete, setTrackerToDelete] = useState<Tracker | null>(null);

  const dateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);

  const trackers = useMemo(() => {
    void dataVersion;
    return getTrackers();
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

  const navigateDate = useCallback(
    (amount: number) => {
      const newDate = addDays(selectedDate, amount);
      if (!isFuture(startOfDay(newDate))) {
        setSelectedDate(newDate);
      }
    },
    [selectedDate],
  );

  const handleAddLog = (trackerId: number, value: string, type: string) => {
    addLog(trackerId, value, selectedDate, type);
    onDataChanged();
  };

  const handleRemoveLastLog = (trackerId: number) => {
    const dateArg = isToday(selectedDate) ? undefined : dateStr;
    deleteLastLog(trackerId, dateArg);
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

  const openJournalModal = (tracker: Tracker) => {
    const existing = logsByTracker.get(tracker.id) || [];
    setJournalValue(existing.length > 0 ? existing[0].value : '');
    setJournalTracker(tracker);
  };

  const handleSaveJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!journalTracker) return;
    handleAddLog(journalTracker.id, journalValue, journalTracker.type);
    setJournalValue('');
    setJournalTracker(null);
  };

  const dateDisplay = isToday(selectedDate) ? 'Today' : format(selectedDate, 'MMM d');
  const nextDisabled = isFuture(startOfDay(addDays(selectedDate, 1)));

  return (
    <div className="relative flex-1 pb-24 md:pb-12">
      {/* Date Navigation Header */}
      <div className="flex items-center justify-between px-4 py-3">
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

      {/* Tracker Grid or Empty State */}
      {trackers.length === 0 ? (
        <div className="mt-20 flex flex-col items-center px-8 text-center">
          <h2 className="text-2xl font-bold text-white">Welcome to LifeOS</h2>
          <p className="mt-2 max-w-xs text-sm text-white/60">
            Create your first tracker to start measuring your life.
          </p>
          <button
            type="button"
            onClick={onNewTracker}
            className="mt-6 min-h-[44px] rounded-full bg-[#663399] px-6 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#7a42b3]"
          >
            Add Tracker
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 px-4 pt-1 md:grid-cols-2">
          {trackers.map((tracker) => (
            <TrackerCard
              key={tracker.id}
              tracker={tracker}
              logs={logsByTracker.get(tracker.id) || []}
              onAddLog={(val, type) =>
                handleAddLog(tracker.id, val, type || tracker.type)
              }
              onRemoveLastLog={() => handleRemoveLastLog(tracker.id)}
              onToggleBoolean={() => handleToggleBoolean(tracker)}
              onOpenJournal={() => openJournalModal(tracker)}
              onEditTracker={() => onEditTracker(tracker)}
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
            className="w-full max-w-md rounded-3xl border border-[#2c2c2c] bg-[#1E1E1E] p-6 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-white">
              Journal: {journalTracker.name}
            </h3>
            <textarea
              rows={4}
              value={journalValue}
              onChange={(e) => setJournalValue(e.target.value)}
              placeholder="How's it going?"
              autoFocus
              className="mt-4 w-full rounded-xl border border-[#444] bg-[#121212] p-3 text-sm text-white placeholder-[#666] outline-none focus:border-[#BB86FC]"
            />
            <div className="mt-5 flex justify-end gap-2">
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
          </form>
        </div>
      )}

      {/* Delete Tracker Confirmation */}
      <ConfirmDialog
        open={Boolean(trackerToDelete)}
        title="Confirm Delete"
        description={`Are you sure? This will delete all history for "${trackerToDelete?.name ?? ''}".`}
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
