import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  Platform,
} from 'react-native';
import {
  Text,
  ActivityIndicator,
  useTheme,
  Chip,
  Surface,
  Card,
  IconButton,
  Divider,
  Button,
} from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import {
  getTrackers,
  getAllLogs,
  safeParseTimestamp,
  Tracker,
  Log,
} from '@/services/database';
import { calculateTrackerStreaks } from '@/services/analysis';
import { useFocusEffect, useRouter } from 'expo-router';
import { LineChart } from 'react-native-gifted-charts';
import {
  format,
  startOfDay,
  getDay,
  startOfMonth,
  eachDayOfInterval,
  getDate,
  endOfMonth,
  isAfter,
  isSameMonth,
  addMonths,
} from 'date-fns';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

const TRACKER_ORDER = [
  'Daily Journal',
  'Mood',
  'Reading',
  'Sleep Quality',
  'Water',
  'Workout',
];
const trackerOrder = (name: string) => {
  const index = TRACKER_ORDER.indexOf(name);
  return index === -1 ? TRACKER_ORDER.length : index;
};

export default function StatsScreen() {
  const { db, isLoading: dbLoading } = useDatabase();
  const theme = useTheme();
  const router = useRouter();
  const chartRef = useRef<any>(null);
  const { width: screenWidth } = useWindowDimensions();
  const isDesktop = Platform.OS === 'web' && screenWidth >= 900;
  const chartWidth = isDesktop
    ? Math.max(320, Math.min(600, (screenWidth - 280) * 0.7))
    : Math.max(260, screenWidth - 72);

  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [selectedTracker, setSelectedTracker] = useState<Tracker | null>(null);
  const [allLogs, setAllLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [heatmapInsight, setHeatmapInsight] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState(() => startOfMonth(new Date()));

  const loadData = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const [trackerData, logData] = await Promise.all([
        getTrackers(db, true),
        getAllLogs(db),
      ]);
      const trackersWithHistory = trackerData.filter(
        (tracker) =>
          !tracker.archived || logData.some((log) => log.tracker_id === tracker.id),
      );
      trackersWithHistory.sort((a, b) => trackerOrder(a.name) - trackerOrder(b.name));
      setTrackers(trackersWithHistory);
      setAllLogs(logData);

      setSelectedTracker((prev) => {
        if (trackersWithHistory.length === 0) return null;
        if (prev) {
          const stillExists = trackersWithHistory.find((t) => t.id === prev.id);
          if (stillExists) return stillExists;
        }
        return trackersWithHistory[0];
      });
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  useEffect(() => {
    if (!loading && selectedTracker) {
      const timeout = setTimeout(() => {
        chartRef.current?.scrollToEnd();
      }, 500);
      return () => clearTimeout(timeout);
    }
  }, [loading, selectedTracker]);

  const stats = useMemo(() => {
    if (!selectedTracker) return null;

    const currentTrackerLogs = allLogs.filter((l) => l.tracker_id === selectedTracker.id);
    const logMap = new Map<string, number>();
    const sortedLogs = [...currentTrackerLogs].sort((a, b) =>
      a.timestamp.localeCompare(b.timestamp),
    );

    sortedLogs.forEach((l) => {
      try {
        const localDate = safeParseTimestamp(l.timestamp);
        if (Number.isNaN(localDate.getTime())) return;
        const dateKey = format(localDate, 'yyyy-MM-dd');

        let val = 0;
        if (l.value === 'true') val = 1;
        else if (l.value === 'false') val = 0;
        else if (selectedTracker.type === 'text') {
          val = l.value.trim().split(/\s+/).filter(Boolean).length;
        } else val = parseFloat(l.value || '0');

        if (selectedTracker.type === 'counter') {
          const current = logMap.get(dateKey) || 0;
          logMap.set(dateKey, current + val);
        } else {
          logMap.set(dateKey, val);
        }
      } catch (e) {
        console.error('Error parsing log timestamp:', l.timestamp, e);
      }
    });

    const now = new Date();
    const startDate = startOfMonth(selectedMonth);
    const endDate = endOfMonth(selectedMonth);
    const today = startOfDay(now);
    const currentMonth = isSameMonth(selectedMonth, now);
    const visibleEndDate = currentMonth ? today : endDate;

    const daysInRange = eachDayOfInterval({ start: startDate, end: visibleEndDate });
    const chartData = daysInRange.map((day) => {
      const dateKey = format(day, 'yyyy-MM-dd');
      const value = logMap.get(dateKey) || 0;
      const dayOfMonth = getDate(day);
      const label = dayOfMonth % 2 !== 0 ? format(day, 'd MMM') : '';
      return {
        value,
        label,
        frontColor: selectedTracker.color,
        date: format(day, 'MMM d'),
        rawDate: day,
      };
    });

    const allDaysInMonth = eachDayOfInterval({ start: startDate, end: endDate });
    const heatmapData = allDaysInMonth.map((day) => {
      const dateKey = format(day, 'yyyy-MM-dd');
      const isFuture = currentMonth && isAfter(startOfDay(day), today);
      const val = logMap.get(dateKey) || 0;
      const status = val > 0 ? 'completed' : isFuture ? 'future' : 'missed';
      return { day, status, dateKey };
    });

    const daysPassed = daysInRange.length;
    const entriesThisMonth = currentTrackerLogs.filter((log) => {
      const date = safeParseTimestamp(log.timestamp);
      return !Number.isNaN(date.getTime()) && isSameMonth(date, selectedMonth);
    }).length;
    const goalTarget =
      selectedTracker.type === 'boolean'
        ? 1
        : selectedTracker.goal > 0
          ? selectedTracker.goal
          : 1;
    const goalHitDays = daysInRange.filter(
      (day) => (logMap.get(format(day, 'yyyy-MM-dd')) || 0) >= goalTarget,
    ).length;
    const goalHitRate = daysPassed ? Math.round((goalHitDays / daysPassed) * 100) : 0;
    const completedDaysCount = heatmapData.filter((d) => d.status === 'completed').length;

    let headerLabel = 'MONTHLY AVERAGE';
    let headerValue = '0';
    let consistencySubtitle = '';

    if (selectedTracker.type === 'boolean') {
      headerLabel = 'CONSISTENCY';
      headerValue = `${completedDaysCount} / ${daysPassed}`;
      const percentage =
        daysPassed > 0 ? Math.round((completedDaysCount / daysPassed) * 100) : 0;
      consistencySubtitle = `${percentage}% Consistency`;
    } else if (selectedTracker.type === 'counter') {
      headerLabel = 'TOTAL COUNT';
      headerValue = heatmapData
        .filter((d) => d.status === 'completed')
        .reduce((acc, curr) => acc + (logMap.get(curr.dateKey) || 0), 0)
        .toString();
    } else {
      const activeValues = heatmapData
        .filter((d) => d.status === 'completed')
        .map((d) => logMap.get(d.dateKey) || 0);
      headerValue =
        activeValues.length > 0
          ? (activeValues.reduce((a, b) => a + b, 0) / activeValues.length).toFixed(1)
          : '0';
    }

    const maxVal = chartData.length > 0 ? Math.max(...chartData.map((d) => d.value)) : 0;
    const chartMaxValue = maxVal < 5 ? 5 : maxVal + 1;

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
      sortedDays.length > 0 ? days[parseInt(sortedDays[0][0])] : 'No data yet';

    const streaks = calculateTrackerStreaks(selectedTracker, allLogs);

    return {
      chartData,
      heatmapData,
      headerLabel,
      headerValue,
      consistencySubtitle,
      peakDay,
      chartMaxValue,
      startDate,
      streaks,
      entriesThisMonth,
      daysPassed,
      goalTarget,
      goalHitDays,
      goalHitRate,
    };
  }, [allLogs, selectedTracker, selectedMonth]);

  if (dbLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const heatmapOffset = stats ? (getDay(stats.startDate) + 6) % 7 : 0;
  const emptyDays = Array.from({ length: heatmapOffset }, (_, i) => i);
  const heatmapCells = stats ? [...emptyDays.map(() => null), ...stats.heatmapData] : [];
  const heatmapWeeks = Array.from(
    { length: Math.ceil(heatmapCells.length / 7) },
    (_, week) => heatmapCells.slice(week * 7, week * 7 + 7),
  );
  const orderedTrackers = [...trackers].sort(
    (a, b) => trackerOrder(a.name) - trackerOrder(b.name),
  );

  return (
    <ScrollView style={[styles.container, { backgroundColor: '#121212' }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.selector}
      >
        {orderedTrackers.map((t) => {
          const isSelected = selectedTracker?.id === t.id;
          return (
            <Chip
              key={t.id}
              selected={isSelected}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setSelectedTracker(t);
                setHeatmapInsight(null);
              }}
              style={[
                styles.chip,
                isSelected
                  ? { backgroundColor: t.color }
                  : {
                      backgroundColor: 'rgba(255,255,255,0.05)',
                      borderColor: t.color,
                      borderWidth: 1,
                    },
              ]}
              textStyle={[
                styles.chipText,
                isSelected ? { color: '#fff' } : { color: t.color },
              ]}
              icon={() => (
                <MaterialCommunityIcons
                  name={t.icon as any}
                  size={18}
                  color={isSelected ? '#fff' : t.color}
                />
              )}
            >
              {t.name}
            </Chip>
          );
        })}
      </ScrollView>

      <View style={styles.monthSwitcher}>
        <TouchableOpacity
          onPress={() => {
            setSelectedMonth((month) => addMonths(month, -1));
            setHeatmapInsight(null);
          }}
          style={styles.monthArrow}
          accessibilityLabel="Previous month"
        >
          <MaterialCommunityIcons name="chevron-left" size={24} color="#CCCCCC" />
        </TouchableOpacity>
        <Text style={styles.monthTitle}>{format(selectedMonth, 'MMMM yyyy')}</Text>
        {!isSameMonth(selectedMonth, new Date()) ? (
          <TouchableOpacity
            onPress={() => {
              setSelectedMonth((month) => addMonths(month, 1));
              setHeatmapInsight(null);
            }}
            style={styles.monthArrow}
            accessibilityLabel="Next month"
          >
            <MaterialCommunityIcons name="chevron-right" size={24} color="#CCCCCC" />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            onPress={() => setSelectedMonth(startOfMonth(new Date()))}
            style={styles.currentMonthButton}
          >
            <Text style={styles.currentMonthText}>Current Month</Text>
          </TouchableOpacity>
        )}
      </View>

      {selectedTracker && stats ? (
        <View style={[styles.content, isDesktop && styles.desktopContent]}>
          <Surface
            style={[styles.dashboardCard, isDesktop && styles.desktopDashboardCard]}
            elevation={2}
          >
            <View style={styles.headerRow}>
              <View>
                <Text variant="labelLarge" style={styles.label}>
                  {stats.headerLabel}
                </Text>
                <Text
                  variant="displayMedium"
                  style={[styles.mainValue, { color: selectedTracker.color }]}
                >
                  {stats.headerValue}
                </Text>
                {selectedTracker.type === 'boolean' && (
                  <Text variant="bodySmall" style={{ color: '#888', fontWeight: 'bold' }}>
                    {stats.consistencySubtitle}
                  </Text>
                )}
                {selectedTracker.type === 'text' && (
                  <Text variant="bodySmall" style={styles.summaryCaption}>
                    avg words / entry · {stats.entriesThisMonth}{' '}
                    {stats.entriesThisMonth === 1 ? 'entry' : 'entries'}
                  </Text>
                )}
              </View>
              <IconButton
                icon={selectedTracker.icon}
                size={40}
                iconColor={selectedTracker.color}
                style={styles.headerIcon}
              />
            </View>

            <Divider style={styles.divider} />

            <View style={styles.chartSection}>
              {selectedTracker.type === 'scalar' ||
              selectedTracker.type === 'counter' ||
              selectedTracker.type === 'text' ? (
                <View>
                  {selectedTracker.type === 'text' && (
                    <Text style={styles.chartTitle}>Daily Word Count</Text>
                  )}
                  <LineChart
                    // @ts-expect-error LineChart ref is supported at runtime
                    ref={chartRef as any}
                    data={stats.chartData}
                    curved={false}
                    areaChart
                    height={isDesktop ? 180 : 230}
                    width={chartWidth}
                    color={selectedTracker.color}
                    startFillColor={selectedTracker.color}
                    endFillColor="transparent"
                    startOpacity={0.4}
                    endOpacity={0.0}
                    hideDataPoints={false}
                    dataPointsColor={selectedTracker.color}
                    dataPointsRadius={3}
                    noOfSections={4}
                    maxValue={stats.chartMaxValue}
                    minValue={0}
                    yAxisThickness={0}
                    xAxisThickness={0}
                    yAxisTextStyle={{ color: '#888' }}
                    xAxisLabelTextStyle={{
                      color: 'lightgray',
                      fontSize: 10,
                      marginTop: 6,
                      width: 60,
                      textAlign: 'center',
                    }}
                    rulesColor="#333"
                    rulesType="solid"
                    initialSpacing={20}
                    spacing={isDesktop ? 28 : 38}
                    scrollToEnd={true}
                    xAxisLabelWidth={30}
                    pointerConfig={{
                      pointerStripHeight: 160,
                      pointerStripColor: 'lightgray',
                      pointerStripWidth: 2,
                      pointerColor: 'lightgray',
                      radius: 6,
                      pointerLabelWidth: 100,
                      pointerLabelHeight: 90,
                      activatePointersOnLongPress: true,
                      autoAdjustPointerLabelPosition: false,
                      pointerLabelComponent: (items: any) => (
                        <View
                          style={{
                            width: 100,
                            justifyContent: 'center',
                            alignItems: 'center',
                            marginTop: -20,
                            marginLeft: -40,
                            zIndex: 10,
                          }}
                        >
                          <Text style={{ color: '#ccc', fontSize: 12, marginBottom: 4 }}>
                            {items[0].date}
                          </Text>
                          <View
                            style={{
                              backgroundColor: 'white',
                              paddingHorizontal: 12,
                              paddingVertical: 6,
                              borderRadius: 12,
                            }}
                          >
                            <Text style={{ color: 'black', fontWeight: 'bold' }}>
                              {items[0].value.toFixed(
                                selectedTracker.type === 'scalar' ? 1 : 0,
                              )}
                            </Text>
                          </View>
                        </View>
                      ),
                    }}
                  />
                </View>
              ) : null}
              {selectedTracker.type === 'text' && (
                <Divider style={styles.heatmapDivider} />
              )}
              {selectedTracker.type === 'boolean' || selectedTracker.type === 'text' ? (
                <View style={styles.heatmapWrapper}>
                  {selectedTracker.type === 'text' && (
                    <Text style={styles.chartTitle}>Entry Consistency</Text>
                  )}
                  <View style={styles.heatmapHeader}>
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                      <Text key={i} style={styles.heatmapHeaderText}>
                        {day}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.heatmapGrid}>
                    {heatmapWeeks.map((week, weekIndex) => (
                      <View key={`week-${weekIndex}`} style={styles.heatmapWeek}>
                        {week.map((day, dayIndex) =>
                          day ? (
                            <TouchableOpacity
                              key={day.dateKey}
                              activeOpacity={0.7}
                              accessibilityLabel={`${format(day.day, 'MMMM d')}: ${day.status}`}
                              onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                setHeatmapInsight(
                                  `${format(day.day, 'MMM d')}: ${day.status === 'completed' ? 'Completed' : day.status === 'future' ? 'Upcoming' : 'Missed'}`,
                                );
                              }}
                              style={styles.heatmapDayCell}
                            >
                              <View
                                style={[
                                  styles.heatmapBox,
                                  {
                                    backgroundColor:
                                      day.status === 'completed'
                                        ? selectedTracker.color
                                        : day.status === 'missed'
                                          ? '#333'
                                          : 'transparent',
                                    borderColor:
                                      day.status === 'future' ? '#4A4650' : 'transparent',
                                    borderWidth: day.status === 'future' ? 1 : 0,
                                  },
                                ]}
                              />
                            </TouchableOpacity>
                          ) : (
                            <View
                              key={`empty-${weekIndex}-${dayIndex}`}
                              style={styles.heatmapBoxPlaceholder}
                            />
                          ),
                        )}
                      </View>
                    ))}
                  </View>
                  <Text style={styles.heatmapMonth}>
                    {format(selectedMonth, 'MMMM yyyy')}
                  </Text>
                </View>
              ) : null}
            </View>
          </Surface>

          <View
            style={[styles.insightsColumn, isDesktop && styles.desktopInsightsColumn]}
          >
            <View style={styles.streakGrid}>
              <Surface style={styles.streakBox} elevation={1}>
                <View style={styles.metricHeading}>
                  <MaterialCommunityIcons name="fire" size={15} color="#FF9F43" />
                  <Text variant="labelSmall" style={styles.streakBoxLabel}>
                    Current Streak
                  </Text>
                </View>
                <Text
                  variant="headlineSmall"
                  style={[styles.streakBoxValue, { color: selectedTracker.color }]}
                >
                  {stats.streaks.currentStreak}{' '}
                  <Text style={styles.metricUnit}>days</Text>
                </Text>
              </Surface>
              <Surface style={styles.streakBox} elevation={1}>
                <View style={styles.metricHeading}>
                  <MaterialCommunityIcons
                    name="trophy-outline"
                    size={15}
                    color="#BB86FC"
                  />
                  <Text variant="labelSmall" style={styles.streakBoxLabel}>
                    Best Streak
                  </Text>
                </View>
                <Text variant="headlineSmall" style={styles.streakBoxValue}>
                  {stats.streaks.bestStreak} <Text style={styles.metricUnit}>days</Text>
                </Text>
              </Surface>
            </View>
            <Text style={styles.activeDaysText}>
              {stats.streaks.completedDays} active{' '}
              {stats.streaks.completedDays === 1 ? 'day' : 'days'} logged
            </Text>
            <Surface style={styles.goalRateCard} elevation={1}>
              <View style={styles.goalRateHeader}>
                <View style={styles.goalRateTitleRow}>
                  <MaterialCommunityIcons
                    name="target"
                    size={16}
                    color={selectedTracker.color}
                  />
                  <Text style={styles.goalRateTitle}>Monthly Goal Hit Rate</Text>
                </View>
                <Text style={[styles.goalRatePercent, { color: selectedTracker.color }]}>
                  {stats.goalHitRate}%
                </Text>
              </View>
              <View style={styles.goalRateTrack}>
                <View
                  style={[
                    styles.goalRateFill,
                    {
                      width: `${stats.goalHitRate}%`,
                      backgroundColor: selectedTracker.color,
                    },
                  ]}
                />
              </View>
              <Text style={styles.goalRateCaption}>
                {stats.goalHitDays} of {stats.daysPassed} days met target (
                {stats.goalTarget})
              </Text>
            </Surface>
            {!isDesktop && (
              <Text variant="titleMedium" style={styles.sectionTitle}>
                Insights & Patterns
              </Text>
            )}

            <Card style={styles.insightCard}>
              <ListRow
                icon="calendar-check"
                title="Peak Performance"
                subtitle={
                  stats.peakDay === 'No data yet'
                    ? stats.peakDay
                    : `You're most active on ${stats.peakDay}s.`
                }
                color={theme.colors.primary}
              />
              <Divider style={{ backgroundColor: '#333' }} />
              <View style={styles.deepInsightRow}>
                <View style={{ flex: 1 }}>
                  <Text
                    variant="labelLarge"
                    style={{ fontWeight: 'bold', color: '#E0E0E0' }}
                  >
                    Deep Correlations
                  </Text>
                  <Text variant="bodySmall" style={{ color: '#888' }}>
                    {heatmapInsight || 'Discover how your habits affect each other.'}
                  </Text>
                </View>
                <Button
                  mode="text"
                  compact
                  onPress={() => router.push('/(tabs)/insights')}
                  textColor={selectedTracker.color}
                >
                  VIEW ALL
                </Button>
              </View>
            </Card>
          </View>
        </View>
      ) : (
        <View style={styles.empty}>
          <MaterialCommunityIcons name="chart-arc" size={80} color="#444" />
          <Text variant="headlineSmall" style={{ marginTop: 20, color: '#666' }}>
            Analyze your Life
          </Text>
        </View>
      )}
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function ListRow({ icon, title, subtitle, color }: any) {
  return (
    <View style={styles.listRow}>
      <IconButton icon={icon} iconColor={color} size={24} style={styles.rowIcon} />
      <View style={styles.rowContent}>
        <Text variant="labelLarge" style={{ fontWeight: 'bold', color: '#E0E0E0' }}>
          {title}
        </Text>
        <Text variant="bodySmall" style={{ color: '#888' }}>
          {subtitle}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  selector: {
    padding: 16,
    paddingRight: 32,
    width: '100%',
    maxWidth: 1000,
    alignSelf: 'center',
  },
  monthSwitcher: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 8,
    paddingHorizontal: 8,
    minHeight: 44,
    borderRadius: 12,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#2A2A2A',
    width: '92%',
    maxWidth: 968,
    alignSelf: 'center',
  },
  monthArrow: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  monthTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  currentMonthButton: { minWidth: 40, alignItems: 'flex-end', paddingVertical: 10 },
  currentMonthText: { color: '#BB86FC', fontSize: 11, fontWeight: '700' },
  chip: { marginRight: 8, height: 40, borderRadius: 20 },
  chipText: { fontWeight: 'bold' },
  content: { padding: 16, width: '100%', maxWidth: 1000, alignSelf: 'center' },
  desktopContent: { flexDirection: 'row', alignItems: 'flex-start', gap: 16 },
  dashboardCard: {
    width: '100%',
    padding: 20,
    borderRadius: 24,
    backgroundColor: '#1E1E1E',
    marginBottom: 24,
    overflow: 'hidden',
  },
  desktopDashboardCard: { flex: 1.9, width: undefined, minWidth: 0, marginBottom: 0 },
  insightsColumn: { width: '100%', gap: 12 },
  desktopInsightsColumn: { flex: 1, width: undefined, minWidth: 280, maxWidth: 360 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  label: { color: '#888', fontWeight: 'bold', letterSpacing: 1 },
  mainValue: { fontWeight: 'bold', marginTop: 4 },
  headerIcon: { backgroundColor: 'rgba(255,255,255,0.03)', marginTop: 0 },
  divider: { marginVertical: 20, backgroundColor: '#333' },
  chartSection: { paddingTop: 4 },
  summaryCaption: { color: '#A6A1AE', marginTop: 4 },
  chartTitle: { color: '#F2F0F7', fontSize: 14, fontWeight: '700', marginBottom: 4 },
  heatmapDivider: { marginTop: 20, marginBottom: 18, backgroundColor: '#333' },
  heatmapWrapper: {
    marginTop: 4,
    padding: 0,
    width: '100%',
    maxWidth: 400,
    alignSelf: 'center',
  },
  heatmapMonth: {
    color: '#A6A1AE',
    fontSize: 12,
    marginTop: 12,
    textAlign: 'center',
  },
  heatmapHeader: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  heatmapHeaderText: {
    color: '#9B96A3',
    fontSize: 11,
    fontWeight: 'bold',
    width: '14.285%',
    textAlign: 'center',
  },
  heatmapGrid: { gap: 2 },
  heatmapWeek: { flexDirection: 'row' },
  heatmapDayCell: {
    width: '14.285%',
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heatmapBox: { width: 46, height: 46, borderRadius: 9 },
  heatmapBoxPlaceholder: { width: '14.285%', height: 50 },
  sectionTitle: { marginBottom: 16, fontWeight: 'bold', marginLeft: 4, color: '#E0E0E0' },
  insightCard: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#1E1E1E' },
  streakGrid: { flexDirection: 'row', gap: 10 },
  streakBox: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#1E1E1E',
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  streakBoxLabel: {
    color: '#A6A1AE',
    fontWeight: '700',
    fontSize: 11,
  },
  metricHeading: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  streakBoxValue: { fontWeight: '800', color: '#FFF', lineHeight: 28 },
  metricUnit: { color: '#A6A1AE', fontSize: 12, fontWeight: '500' },
  activeDaysText: { color: '#A6A1AE', fontSize: 12, marginTop: -4, marginBottom: 2 },
  goalRateCard: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  goalRateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  goalRateTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  goalRateTitle: { color: '#A6A1AE', fontSize: 12, fontWeight: '600' },
  goalRatePercent: { fontSize: 13, fontWeight: '800' },
  goalRateTrack: {
    height: 6,
    borderRadius: 99,
    backgroundColor: '#2E2E2E',
    marginTop: 10,
    overflow: 'hidden',
  },
  goalRateFill: { height: '100%', borderRadius: 99 },
  goalRateCaption: { color: '#9A96A0', fontSize: 11, marginTop: 8 },
  listRow: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  deepInsightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    paddingLeft: 20,
  },
  rowIcon: { margin: 0 },
  rowContent: { flex: 1, marginLeft: 8 },
  empty: { flex: 1, alignItems: 'center', marginTop: 100, padding: 40 },
});
