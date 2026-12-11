import React, { useMemo, useState } from 'react';
import { format, isThisYear, isToday, isYesterday } from 'date-fns';
import { History as HistoryIcon, Search, Trash2, X } from 'lucide-react';
import type { LogWithTrackerInfo } from '@/types/lifeos';
import {
  deleteLog,
  getAllLogsWithTrackerInfo,
  getLogDateKey,
  safeParseTimestamp,
} from '@/services/database';
import { TrackerIcon } from '@/utils/icons';
import { ConfirmDialog } from '@/components/ConfirmDialog';

interface HistoryViewProps {
  dataVersion: number;
  onDataChanged: () => void;
}

const TYPE_LABEL: Record<string, string> = {
  boolean: 'Habit',
  counter: 'Counter',
  scalar: 'Scale',
  text: 'Journal',
};

export const HistoryView: React.FC<HistoryViewProps> = ({
  dataVersion,
  onDataChanged,
}) => {
  const [logToDelete, setLogToDelete] = useState<LogWithTrackerInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrackerId, setSelectedTrackerId] = useState<number | 'all'>('all');

  const logs = useMemo(() => {
    void dataVersion;
    return getAllLogsWithTrackerInfo();
  }, [dataVersion]);

  const filterTrackers = useMemo(() => {
    const map = new Map<number, { id: number; name: string; color: string }>();
    logs.forEach((l) => {
      if (!map.has(l.tracker_id)) {
        map.set(l.tracker_id, {
          id: l.tracker_id,
          name: l.tracker_name,
          color: l.tracker_color,
        });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((l) => {
      if (selectedTrackerId !== 'all' && l.tracker_id !== selectedTrackerId) {
        return false;
      }
      if (!q) return true;
      return (
        l.tracker_name.toLowerCase().includes(q) ||
        l.value.toLowerCase().includes(q) ||
        (l.note ? l.note.toLowerCase().includes(q) : false)
      );
    });
  }, [logs, searchQuery, selectedTrackerId]);

  const sections = useMemo(() => {
    const grouped = new Map<string, { title: string; data: LogWithTrackerInfo[] }>();

    filteredLogs.forEach((log) => {
      const dateKey = getLogDateKey(log.timestamp);
      if (!grouped.has(dateKey)) {
        const date = safeParseTimestamp(log.timestamp);
        let title: string;
        if (isToday(date)) title = 'Today';
        else if (isYesterday(date)) title = 'Yesterday';
        else if (isThisYear(date)) title = format(date, 'MMM d');
        else title = format(date, 'MMM d, yyyy');

        grouped.set(dateKey, { title, data: [] });
      }
      grouped.get(dateKey)!.data.push(log);
    });

    return Array.from(grouped.entries()).map(([key, section]) => ({
      key,
      title: section.title,
      data: section.data,
    }));
  }, [filteredLogs]);

  const formatValue = (log: LogWithTrackerInfo) => {
    switch (log.tracker_type) {
      case 'boolean':
        return log.value === 'true' || log.value === '1' ? (
          <span className="font-semibold text-[#4CAF50]">Completed</span>
        ) : (
          <span className="font-semibold text-[#F44336]">Missed</span>
        );
      case 'scalar':
        return <span className="font-mono tabular-nums">Rating: {log.value}/10</span>;
      case 'counter':
        return <span className="font-mono tabular-nums">Added +{log.value}</span>;
      case 'text':
        return <span className="break-words">{log.value}</span>;
      default:
        return <span>{log.value}</span>;
    }
  };

  if (logs.length === 0) {
    return (
      <div className="mt-24 flex flex-col items-center px-8 text-center">
        <HistoryIcon size={64} color="#333333" />
        <h3 className="mt-4 text-xl font-bold text-[#777]">No history yet</h3>
        <p className="mt-1 text-sm text-[#666]">
          Your logged habits, ratings, and journal entries will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="pb-24 md:pb-12">
      {/* Search & Tracker Filter Toolbar */}
      <div className="sticky top-[53px] z-20 border-b border-[#222] bg-[#121212]/95 px-4 py-3 backdrop-blur-xs">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-sm">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-[#777]"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search logs, journals, or notes..."
              aria-label="Search history"
              className="min-h-[42px] w-full rounded-xl border border-[#2B2B2B] bg-[#1A1A1A] py-2 pr-9 pl-10 text-sm text-white placeholder-[#666] outline-none focus:border-[#BB86FC]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-[#888] hover:bg-white/10 hover:text-white"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <span className="font-mono text-xs text-[#888] tabular-nums">
            {filteredLogs.length} {filteredLogs.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {filterTrackers.length > 1 && (
          <div className="mt-2.5 flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedTrackerId('all')}
              className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                selectedTrackerId === 'all'
                  ? 'bg-[#663399] text-white'
                  : 'bg-[#1D1D1D] text-[#AAA] hover:text-white'
              }`}
            >
              All Trackers
            </button>
            {filterTrackers.map((t) => {
              const active = selectedTrackerId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTrackerId(t.id)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'text-white'
                      : 'border-[#2B2B2B] bg-[#1A1A1A] text-[#AAA] hover:text-white'
                  }`}
                  style={
                    active
                      ? { backgroundColor: t.color, borderColor: t.color }
                      : undefined
                  }
                >
                  {t.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {sections.length === 0 ? (
        <div className="mt-20 flex flex-col items-center px-6 text-center">
          <Search size={48} color="#3A3A3A" />
          <h3 className="mt-4 text-lg font-bold text-[#888]">No matching entries</h3>
          <p className="mt-1 text-sm text-[#666]">
            Try clearing your search or selecting another tracker filter.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedTrackerId('all');
            }}
            className="mt-5 min-h-[40px] rounded-xl border border-[#333] bg-[#1E1E1E] px-4 py-2 text-xs font-semibold text-white hover:border-[#555]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        sections.map((section) => (
          <div key={section.key} className="mt-2">
            <div className="px-5 py-2.5">
              <span className="text-xs font-semibold text-[#888]">{section.title}</span>
            </div>

            <div className="grid grid-cols-1 gap-2.5 px-4 md:grid-cols-2">
              {section.data.map((item) => {
                const timeStr = format(safeParseTimestamp(item.timestamp), 'h:mm a');
                return (
                  <div
                    key={item.id}
                    className="flex items-start rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4"
                  >
                    <div
                      className="mr-4 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                      style={{ backgroundColor: `${item.tracker_color}20` }}
                    >
                      <TrackerIcon
                        name={item.tracker_icon}
                        size={22}
                        color={item.tracker_color}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {item.tracker_name}
                        </span>
                        <span className="text-xs text-[#777]">
                          {TYPE_LABEL[item.tracker_type] ?? item.tracker_type}
                        </span>
                      </div>
                      <div className="mt-1 text-sm text-[#CCC]">{formatValue(item)}</div>
                      {item.note && (
                        <div className="mt-1.5 text-xs text-[#888]">
                          Note: {item.note}
                        </div>
                      )}
                    </div>

                    <div className="ml-3 flex flex-col items-end">
                      <span className="font-mono text-xs font-medium text-[#777] tabular-nums">
                        {timeStr}
                      </span>
                      <button
                        type="button"
                        onClick={() => setLogToDelete(item)}
                        aria-label="Delete log"
                        className="mt-1 flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-[#777] transition hover:bg-white/10 hover:text-[#CF6679]"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}

      <ConfirmDialog
        open={Boolean(logToDelete)}
        title="Delete Entry"
        description="Are you sure you want to remove this log?"
        confirmLabel="Delete"
        destructive
        onCancel={() => setLogToDelete(null)}
        onConfirm={() => {
          if (logToDelete) {
            deleteLog(logToDelete.id);
            setLogToDelete(null);
            onDataChanged();
          }
        }}
      />
    </div>
  );
};
