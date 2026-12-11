import React, { useMemo, useState } from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  getDate,
  getDay,
  isAfter,
  isSameMonth,
  startOfDay,
  startOfMonth,
  subMonths,
} from 'date-fns';
import {
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  PieChart,
  Target,
  Trophy,
} from 'lucide-react';
import { getAllLogs, getTrackers, safeParseTimestamp } from '@/services/database';
import { calculateTrackerStreaks } from '@/services/analysis';
import { TrackerIcon } from '@/utils/icons';
import { AreaLineChart } from '@/components/AreaLineChart';

interface StatsViewProps {
  dataVersion: number;
  onNavigateInsights: () => void;
}

export const StatsView: React.FC<StatsViewProps> = ({
  dataVersion,
  onNavigateInsights,
}) => {
  const allLogs = useMemo(() => {
    void dataVersion;
    return getAllLogs();
  }, [dataVersion]);

  const trackers = useMemo(() => {
    void dataVersion;
    const all = getTrackers(true);
    const active = all.filter((t) => (t.archived ?? 0) === 0);
    const archivedWithLogs = all.filter(
      (t) => (t.archived ?? 0) === 1 && allLogs.some((log) => log.tracker_id === t.id),
    );
    return [...active, ...archivedWithLogs];
  }, [dataVersion, allLogs]);

  const [selectedTrackerId, setSelectedTrackerId] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<Date>(() =>
    startOfMonth(new Date()),
  );
  const [heatmapInsight, setHeatmapInsight] = useState<string | null>(null);

  const selectedTracker = useMemo(() => {
    if (trackers.length === 0) return null;
    if (selectedTrackerId !== null) {
      const match = trackers.find((t) => t.id === selectedTrackerId);
      if (match) return match;
    }
    return trackers[0];
  }, [trackers, selectedTrackerId]);

  const currentMonthStart = startOfMonth(new Date());
  const isViewingCurrentMonth = isSameMonth(selectedMonth, currentMonthStart);

  const stats = useMemo(() => {
    if (!selectedTracker) return null;

    const currentTrackerLogs = allLogs.filter((l) => l.tracker_id === selectedTracker.id);
    const logMap = new Map<string, number>();

    currentTrackerLogs.forEach((l) => {
      try {
        const localDate = safeParseTimestamp(l.timestamp);
        const dateKey = format(localDate, 'yyyy-MM-dd');

        let val = 0;
        if (selectedTracker.type === 'text') {
          val = l.value ? l.value.trim().split(/\s+/).filter(Boolean).length : 0;
        } else if (l.value === 'true' || l.value === '1') {
          val = 1;
        } else if (l.value === 'false' || l.value === '0') {
          val = 0;
        } else {
          val = parseFloat(l.value || '0');
        }

        if (selectedTracker.type === 'counter') {
          logMap.set(dateKey, (logMap.get(dateKey) || 0) + val);
        } else {
          logMap.set(dateKey, val);
        }
      } catch (e) {
        console.error('Error parsing log timestamp:', l.timestamp, e);
      }
    });

    const today = startOfDay(new Date());
    const monthStart = startOfMonth(selectedMonth);
    const monthEnd = endOfMonth(selectedMonth);
    const chartEnd = isSameMonth(selectedMonth, today) ? today : monthEnd;

    const chartDays = eachDayOfInterval({ start: monthStart, end: chartEnd });
    const chartData = chartDays.map((day) => {
      const dateKey = format(day, 'yyyy-MM-dd');
      const value = logMap.get(dateKey) || 0;
      const dayOfMonth = getDate(day);
      const label = dayOfMonth % 2 !== 0 ? format(day, 'd MMM') : '';
      return {
        value,
        label,
        date: format(day, 'MMM d'),
      };
    });

    const allDaysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });
    const heatmapData = allDaysInMonth.map((day) => {
      const dateKey = format(day, 'yyyy-MM-dd');
      const isFuture = isAfter(startOfDay(day), today);
      const hasEntry = logMap.has(dateKey);
      const val = logMap.get(dateKey) || 0;
      const status =
        selectedTracker.type === 'text'
          ? hasEntry
            ? 'completed'
            : isFuture
              ? 'future'
              : ('missed' as const)
          : val > 0
            ? 'completed'
            : isFuture
              ? 'future'
              : ('missed' as const);
      return { day, status, dateKey, val };
    });

    const elapsedDays = heatmapData.filter((d) => d.status !== 'future').length;
    const completedDaysCount = heatmapData.filter((d) => d.status === 'completed').length;

    let headerLabel = 'Monthly Average';
    let headerValue = '0';
    let subtitle = '';

    if (selectedTracker.type === 'boolean') {
      headerLabel = 'Consistency';
      headerValue = `${completedDaysCount} / ${elapsedDays}`;
      const percentage =
        elapsedDays > 0 ? Math.round((completedDaysCount / elapsedDays) * 100) : 0;
      subtitle = `${percentage}% completion`;
    } else if (selectedTracker.type === 'counter') {
      headerLabel = 'Total Count';
      headerValue = heatmapData
        .filter((d) => d.status === 'completed')
        .reduce((acc, curr) => acc + (logMap.get(curr.dateKey) || 0), 0)
        .toString();
      if (selectedTracker.goal > 0) {
        subtitle = `Daily target ${selectedTracker.goal}`;
      }
    } else if (selectedTracker.type === 'text') {
      headerLabel = 'Monthly Average';
      const activeValues = heatmapData
        .filter((d) => d.status === 'completed')
        .map((d) => logMap.get(d.dateKey) || 0);
      headerValue =
        activeValues.length > 0
          ? (activeValues.reduce((a, b) => a + b, 0) / activeValues.length).toFixed(1)
          : '0';
      subtitle = `avg words / entry · ${completedDaysCount} ${
        completedDaysCount === 1 ? 'entry' : 'entries'
      }`;
    } else {
      const activeValues = heatmapData
        .filter((d) => d.status === 'completed')
        .map((d) => logMap.get(d.dateKey) || 0);
      headerValue =
        activeValues.length > 0
          ? (activeValues.reduce((a, b) => a + b, 0) / activeValues.length).toFixed(1)
          : '0';
      if (selectedTracker.goal > 0) {
        subtitle = `Target rating ${selectedTracker.goal}+ / 10`;
      }
    }

    const goalHitDays =
      selectedTracker.goal > 0
        ? heatmapData.filter(
            (d) => d.status !== 'future' && d.val >= selectedTracker.goal,
          ).length
        : null;
    const goalHitPct =
      goalHitDays !== null && elapsedDays > 0
        ? Math.round((goalHitDays / elapsedDays) * 100)
        : null;

    const maxVal = chartData.length > 0 ? Math.max(...chartData.map((d) => d.value)) : 0;
    const targetCeiling = selectedTracker.goal > 0 ? selectedTracker.goal : 0;
    const peakCeiling = Math.max(maxVal, targetCeiling);
    const chartMaxValue = peakCeiling < 5 ? 5 : peakCeiling + 1;

    const dayOfWeekCounts: Record<number, number> = {};
    heatmapData
      .filter((d) => d.status === 'completed')
      .forEach((d) => {
        const dow = getDay(d.day);
        dayOfWeekCounts[dow] =
          (dayOfWeekCounts[dow] || 0) +
          (selectedTracker.type === 'counter' ? logMap.get(d.dateKey) || 1 : 1);
      });

    const days = [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ];
    const sortedDays = Object.entries(dayOfWeekCounts).sort((a, b) => b[1] - a[1]);
    const peakDay =
      sortedDays.length > 0 ? days[parseInt(sortedDays[0][0], 10)] : 'No data yet';

    const streaks = calculateTrackerStreaks(selectedTracker, allLogs, new Date());

    return {
      chartData,
      heatmapData,
      headerLabel,
      headerValue,
      subtitle,
      peakDay,
      chartMaxValue,
      monthStart,
      streaks,
      goalHitDays,
      goalHitPct,
      elapsedDays,
    };
  }, [allLogs, selectedTracker, selectedMonth]);

  const heatmapOffset = stats ? (getDay(stats.monthStart) + 6) % 7 : 0;
  const emptyDays = Array.from({ length: heatmapOffset }, (_, i) => i);

  const showChart =
    selectedTracker?.type === 'scalar' ||
    selectedTracker?.type === 'counter' ||
    selectedTracker?.type === 'text';

  const showHeatmap =
    selectedTracker?.type === 'boolean' || selectedTracker?.type === 'text';

  return (
    <div className="pb-24 md:pb-12">
      {/* Tracker Selector Tabs */}
      <div className="flex gap-2 overflow-x-auto px-4 pt-4 pb-2">
        {trackers.map((t) => {
          const isSelected = selectedTracker?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setSelectedTrackerId(t.id);
                setHeatmapInsight(null);
              }}
              className="flex min-h-[40px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-sm font-semibold transition"
              style={
                isSelected
                  ? {
                      backgroundColor: t.color,
                      borderColor: t.color,
                      color: '#FFFFFF',
                    }
                  : {
                      backgroundColor: '#1B1B1B',
                      borderColor: '#2E2E2E',
                      color: '#CCC',
                    }
              }
            >
              <TrackerIcon
                name={t.icon}
                size={16}
                color={isSelected ? '#FFFFFF' : t.color}
              />
              <span>
                {t.name}
                {t.archived === 1 ? ' (Archived)' : ''}
              </span>
            </button>
          );
        })}
      </div>

      {selectedTracker && stats ? (
        <div className="px-4 pt-2">
          {/* Month Switcher */}
          <div className="mb-4 flex items-center justify-between rounded-2xl border border-[#2A2A2A] bg-[#1A1A1A] px-2 py-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedMonth((m) => subMonths(m, 1));
                setHeatmapInsight(null);
              }}
              aria-label="Previous month"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#CCC] transition hover:bg-white/10 hover:text-white"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="flex items-center gap-3">
              <span className="text-sm font-bold text-white">
                {format(selectedMonth, 'MMMM yyyy')}
              </span>
              {!isViewingCurrentMonth && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMonth(currentMonthStart);
                    setHeatmapInsight(null);
                  }}
                  className="text-xs font-semibold text-[#BB86FC] hover:underline"
                >
                  Current Month
                </button>
              )}
            </div>
            <button
              type="button"
              disabled={isViewingCurrentMonth}
              onClick={() => {
                setSelectedMonth((m) => addMonths(m, 1));
                setHeatmapInsight(null);
              }}
              aria-label="Next month"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#CCC] transition hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-25"
            >
              <ChevronRight size={20} />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
            {/* Primary Chart & Heatmap Card */}
            <div className="rounded-3xl border border-[#2A2A2A] bg-[#1E1E1E] p-5 shadow-lg lg:col-span-8">
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-xs font-semibold text-[#888]">
                    {stats.headerLabel}
                  </div>
                  <div
                    className="mt-1 font-mono text-4xl font-bold tabular-nums"
                    style={{ color: selectedTracker.color }}
                  >
                    {stats.headerValue}
                  </div>
                  {stats.subtitle && (
                    <div className="mt-1 text-xs font-medium text-[#999] tabular-nums">
                      {stats.subtitle}
                    </div>
                  )}
                </div>
                <div className="rounded-2xl bg-white/[0.04] p-3">
                  <TrackerIcon
                    name={selectedTracker.icon}
                    size={32}
                    color={selectedTracker.color}
                  />
                </div>
              </div>

              <div className="my-5 h-px bg-[#2C2C2C]" />

              {showChart && (
                <div>
                  {selectedTracker.type === 'text' && (
                    <div className="mb-2 text-xs font-semibold text-[#888]">
                      Daily Word Count
                    </div>
                  )}
                  <AreaLineChart
                    data={stats.chartData}
                    color={selectedTracker.color}
                    maxValue={stats.chartMaxValue}
                    decimals={selectedTracker.type === 'scalar' ? 1 : 0}
                    goalLine={selectedTracker.goal > 0 ? selectedTracker.goal : undefined}
                  />
                </div>
              )}

              {showChart && showHeatmap && <div className="my-5 h-px bg-[#2C2C2C]" />}

              {showHeatmap && (
                <div className="flex flex-col items-center pb-2">
                  {selectedTracker.type === 'text' && (
                    <div className="mb-3 self-start text-xs font-semibold text-[#888]">
                      Entry Consistency
                    </div>
                  )}
                  <div className="mb-2 grid w-full max-w-[320px] grid-cols-7 gap-2 text-center">
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, idx) => (
                      <span key={idx} className="text-xs font-bold text-[#666]">
                        {day}
                      </span>
                    ))}
                  </div>
                  <div className="grid w-full max-w-[320px] grid-cols-7 gap-2">
                    {emptyDays.map((i) => (
                      <div key={`empty-${i}`} className="aspect-square" />
                    ))}
                    {stats.heatmapData.map((d) => (
                      <button
                        key={d.dateKey}
                        type="button"
                        title={format(d.day, 'MMM d')}
                        onClick={() =>
                          setHeatmapInsight(
                            `${format(d.day, 'MMM d')}: ${
                              d.status === 'completed'
                                ? selectedTracker.type === 'text'
                                  ? `Logged (${d.val} words)`
                                  : 'Completed'
                                : d.status === 'future'
                                  ? 'Upcoming'
                                  : 'Missed'
                            }`,
                          )
                        }
                        className="aspect-square rounded-md transition hover:scale-110"
                        style={{
                          backgroundColor:
                            d.status === 'completed'
                              ? selectedTracker.color
                              : d.status === 'missed'
                                ? '#2F2F2F'
                                : 'transparent',
                          border:
                            d.status === 'future'
                              ? '1px solid #2F2F2F'
                              : '1px solid transparent',
                        }}
                      />
                    ))}
                  </div>
                  <div className="mt-4 text-xs font-medium text-[#777]">
                    {heatmapInsight || format(selectedMonth, 'MMMM yyyy')}
                  </div>
                </div>
              )}
            </div>

            {/* Right Diagnostics & Streak Column */}
            <div className="space-y-4 lg:col-span-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-[#888]">
                    <span aria-hidden="true">🔥</span>
                    <span>Current Streak</span>
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                    {stats.streaks.currentStreak}
                    <span className="ml-1 text-xs font-medium text-[#888]">days</span>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4">
                  <div className="flex items-center gap-2 text-xs font-medium text-[#888]">
                    <Trophy size={15} color="#BB86FC" />
                    <span>Best Streak</span>
                  </div>
                  <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
                    {stats.streaks.bestStreak}
                    <span className="ml-1 text-xs font-medium text-[#888]">days</span>
                  </div>
                </div>
              </div>

              {stats.goalHitPct !== null && stats.goalHitDays !== null && (
                <div className="rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-[#888]">
                    <span className="flex items-center gap-2">
                      <Target size={15} color={selectedTracker.color} />
                      Monthly Goal Hit Rate
                    </span>
                    <span className="font-mono font-bold text-white tabular-nums">
                      {stats.goalHitPct}%
                    </span>
                  </div>
                  <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-[#2A2A2A]">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${stats.goalHitPct}%`,
                        backgroundColor: selectedTracker.color,
                      }}
                    />
                  </div>
                  <div className="mt-2 font-mono text-xs text-[#888] tabular-nums">
                    {stats.goalHitDays} of {stats.elapsedDays} days met target (
                    {selectedTracker.goal})
                  </div>
                </div>
              )}

              <div className="overflow-hidden rounded-2xl border border-[#2A2A2A] bg-[#1E1E1E]">
                <div className="flex items-center p-4">
                  <div className="mr-3 rounded-xl bg-[#663399]/20 p-2 text-[#BB86FC]">
                    <CalendarCheck size={20} />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-[#E0E0E0]">
                      Peak Performance
                    </div>
                    <div className="text-xs text-[#888]">
                      {stats.peakDay === 'No data yet'
                        ? stats.peakDay
                        : `You're most active on ${stats.peakDay}s.`}
                    </div>
                  </div>
                </div>

                <div className="h-px bg-[#2C2C2C]" />

                <div className="flex items-center justify-between p-4">
                  <div className="pr-3">
                    <div className="text-sm font-bold text-[#E0E0E0]">
                      Deep Correlations
                    </div>
                    <div className="text-xs text-[#888]">
                      Discover how your habits affect each other.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onNavigateInsights}
                    className="min-h-[40px] shrink-0 whitespace-nowrap rounded-xl border border-[#333] bg-[#252525] px-3.5 py-1.5 text-xs font-semibold transition hover:border-[#444]"
                    style={{ color: selectedTracker.color }}
                  >
                    View Insights
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-24 flex flex-col items-center px-8 text-center">
          <PieChart size={64} color="#444444" />
          <h3 className="mt-5 text-xl font-bold text-[#777]">Analyze your Life</h3>
          <p className="mt-1 text-sm text-[#666]">
            Create a tracker on the Trackers tab to explore charts and streaks.
          </p>
        </div>
      )}
    </div>
  );
};
