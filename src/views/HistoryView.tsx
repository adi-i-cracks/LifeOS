import React, { useMemo, useState } from 'react';
import { format, isThisYear, isToday, isYesterday } from 'date-fns';
import { History as HistoryIcon, Trash2 } from 'lucide-react';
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

export const HistoryView: React.FC<HistoryViewProps> = ({
  dataVersion,
  onDataChanged,
}) => {
  const [logToDelete, setLogToDelete] = useState<LogWithTrackerInfo | null>(null);

  const logs = useMemo(() => {
    void dataVersion;
    return getAllLogsWithTrackerInfo();
  }, [dataVersion]);

  const sections = useMemo(() => {
    const grouped = new Map<string, { title: string; data: LogWithTrackerInfo[] }>();

    logs.forEach((log) => {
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
  }, [logs]);

  const formatValue = (log: LogWithTrackerInfo) => {
    switch (log.tracker_type) {
      case 'boolean':
        return log.value === 'true' || log.value === '1' ? (
          <span className="font-semibold text-[#4CAF50]">Completed</span>
        ) : (
          <span className="font-semibold text-[#F44336]">Missed</span>
        );
      case 'scalar':
        return <span className="tabular-nums">Rating: {log.value}/10</span>;
      case 'counter':
        return <span className="tabular-nums">Added +{log.value}</span>;
      case 'text':
        return <span className="break-words">{log.value}</span>;
      default:
        return <span>{log.value}</span>;
    }
  };

  if (sections.length === 0) {
    return (
      <div className="mt-24 flex flex-col items-center px-8 text-center">
        <HistoryIcon size={72} color="#333333" />
        <h3 className="mt-4 text-xl font-bold text-[#555]">No history yet</h3>
        <p className="mt-1 text-sm text-[#666]">
          Your tracked habits will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="pb-24 md:pb-12">
      {sections.map((section) => (
        <div key={section.key}>
          <div className="sticky top-[53px] z-10 bg-[#121212]/95 px-5 py-3 backdrop-blur-xs">
            <span className="text-xs font-extrabold tracking-[1.5px] text-[#777]">
              {section.title.toUpperCase()}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 px-4 md:grid-cols-2">
            {section.data.map((item) => {
              const timeStr = format(safeParseTimestamp(item.timestamp), 'h:mm a');
              return (
                <div
                  key={item.id}
                  className="flex items-center rounded-2xl bg-[#1E1E1E] p-4"
                >
                  <div
                    className="mr-4 flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
                    style={{ backgroundColor: `${item.tracker_color}20` }}
                  >
                    <TrackerIcon
                      name={item.tracker_icon}
                      size={24}
                      color={item.tracker_color}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="truncate text-base font-bold text-white">
                      {item.tracker_name}
                    </div>
                    <div className="mt-0.5 text-sm text-[#BBB]">
                      {formatValue(item)}
                    </div>
                  </div>

                  <div className="ml-3 flex flex-col items-end">
                    <span className="text-xs font-medium text-[#777] tabular-nums">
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
      ))}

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
