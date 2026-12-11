import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import { StyleSheet, View, ScrollView, Dimensions, TouchableOpacity } from 'react-native';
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
  getLogsSinceDays,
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
} from 'date-fns';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

const SCREEN_WIDTH = Dimensions.get('window').width;

export default function StatsScreen() {
  const { db, isLoading: dbLoading } = useDatabase();
  const theme = useTheme();
  const router = useRouter();
  const chartRef = useRef<any>(null);

  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [selectedTracker, setSelectedTracker] = useState<Tracker | null>(null);
  const [allLogs, setAllLogs] = useState<Log[]>([]);
  const [loading, setLoading] = useState(true);
  const [heatmapInsight, setHeatmapInsight] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const [trackerData, logData] = await Promise.all([
        getTrackers(db),
        getLogsSinceDays(db, 90),
      ]);
      setTrackers(trackerData);
      setAllLogs(logData);

      setSelectedTracker((prev) => {
        if (trackerData.length === 0) return null;
        if (prev) {
          const stillExists = trackerData.find((t) => t.id === prev.id);
          if (stillExists) return stillExists;
        }
        return trackerData[0];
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
    if (!loading && stats?.chartData?.length) {
      setTimeout(() => {
        chartRef.current?.scrollToEnd();
      }, 500);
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
        else val = parseFloat(l.value || '0');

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
    const startDate = startOfMonth(now);
    const endDate = endOfMonth(now);
    const today = startOfDay(now);

    const daysUntilToday = eachDayOfInterval({ start: startDate, end: today });
    const chartData = daysUntilToday.map((day) => {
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
      const isFuture = isAfter(startOfDay(day), today);
      const val = logMap.get(dateKey) || 0;
      const status = val > 0 ? 'completed' : isFuture ? 'future' : 'missed';
      return { day, status, dateKey };
    });

    const daysPassed = eachDayOfInterval({ start: startDate, end: today }).length;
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
    };
  }, [allLogs, selectedTracker]);

  if (dbLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const heatmapOffset = stats ? (getDay(stats.startDate) + 6) % 7 : 0;
  const emptyDays = Array.from({ length: heatmapOffset }, (_, i) => i);

  return (
    <ScrollView style={[styles.container, { backgroundColor: '#121212' }]}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.selector}
      >
        {trackers.map((t) => {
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

      {selectedTracker && stats ? (
        <View style={styles.content}>
          <Surface style={styles.dashboardCard} elevation={2}>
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
              </View>
              <IconButton
                icon={selectedTracker.icon}
                size={40}
                iconColor={selectedTracker.color}
                style={styles.headerIcon}
              />
            </View>

            <Divider style={styles.divider} />

            <View style={[styles.chartSection, { paddingTop: 50 }]}>
              {selectedTracker.type === 'scalar' || selectedTracker.type === 'counter' ? (
                <LineChart
                  // @ts-expect-error LineChart ref is supported at runtime
                  ref={chartRef as any}
                  data={stats.chartData}
                  curved={false}
                  areaChart
                  height={200}
                  width={SCREEN_WIDTH - 80}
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
                  spacing={50}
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
              ) : (
                <View style={styles.heatmapWrapper}>
                  <View style={styles.heatmapHeader}>
                    {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((day, i) => (
                      <Text key={i} style={styles.heatmapHeaderText}>
                        {day}
                      </Text>
                    ))}
                  </View>
                  <View style={styles.heatmapGrid}>
                    {emptyDays.map((i) => (
                      <View key={`empty-${i}`} style={styles.heatmapBoxPlaceholder} />
                    ))}
                    {stats.heatmapData.map((d, i) => (
                      <TouchableOpacity
                        key={i}
                        activeOpacity={0.7}
                        onPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                          setHeatmapInsight(
                            `${format(d.day, 'MMM d')}: ${d.status === 'completed' ? 'Completed' : d.status === 'future' ? 'Upcoming' : 'Missed'}`,
                          );
                        }}
                        style={[
                          styles.heatmapBox,
                          {
                            backgroundColor:
                              d.status === 'completed'
                                ? selectedTracker.color
                                : d.status === 'missed'
                                  ? '#333'
                                  : 'transparent',
                            borderColor: d.status === 'future' ? '#333' : 'transparent',
                            borderWidth: d.status === 'future' ? 1 : 0,
                          },
                        ]}
                      />
                    ))}
                  </View>
                  <Text variant="labelSmall" style={styles.heatmapLegend}>
                    {format(new Date(), 'MMMM yyyy').toUpperCase()}
                  </Text>
                </View>
              )}
            </View>
          </Surface>

          <Text variant="titleMedium" style={styles.sectionTitle}>
            Insights & Patterns
          </Text>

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

          <View style={styles.streakGrid}>
            <Surface style={styles.streakBox} elevation={1}>
              <Text variant="labelSmall" style={styles.streakBoxLabel}>
                CURRENT STREAK
              </Text>
              <Text
                variant="headlineSmall"
                style={[styles.streakBoxValue, { color: selectedTracker.color }]}
              >
                {stats.streaks.currentStreak}d
              </Text>
            </Surface>
            <Surface style={styles.streakBox} elevation={1}>
              <Text variant="labelSmall" style={styles.streakBoxLabel}>
                BEST STREAK
              </Text>
              <Text variant="headlineSmall" style={styles.streakBoxValue}>
                {stats.streaks.bestStreak}d
              </Text>
            </Surface>
            <Surface style={styles.streakBox} elevation={1}>
              <Text variant="labelSmall" style={styles.streakBoxLabel}>
                ACTIVE DAYS
              </Text>
              <Text variant="headlineSmall" style={styles.streakBoxValue}>
                {stats.streaks.completedDays}
              </Text>
            </Surface>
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
  selector: { padding: 16, paddingRight: 32 },
  chip: { marginRight: 8, height: 40, borderRadius: 20 },
  chipText: { fontWeight: 'bold' },
  content: { padding: 16 },
  dashboardCard: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: '#1E1E1E',
    marginBottom: 24,
    overflow: 'hidden',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  label: { color: '#888', fontWeight: 'bold', letterSpacing: 1 },
  mainValue: { fontWeight: 'bold', marginTop: 4 },
  headerIcon: { backgroundColor: 'rgba(255,255,255,0.03)', marginTop: 0 },
  divider: { marginVertical: 20, backgroundColor: '#333' },
  chartSection: { marginLeft: -5 },
  heatmapWrapper: { alignItems: 'center', paddingBottom: 10 },
  heatmapHeader: {
    flexDirection: 'row',
    width: '100%',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    marginBottom: 8,
  },
  heatmapHeaderText: {
    color: '#555',
    fontSize: 12,
    fontWeight: 'bold',
    width: 30,
    textAlign: 'center',
  },
  heatmapGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: '100%',
    paddingHorizontal: 10,
  },
  heatmapBox: { width: 30, height: 30, borderRadius: 6, margin: 4 },
  heatmapBoxPlaceholder: { width: 30, height: 30, margin: 4 },
  heatmapLegend: { marginTop: 15, color: '#555', letterSpacing: 1, fontWeight: 'bold' },
  sectionTitle: { marginBottom: 16, fontWeight: 'bold', marginLeft: 4, color: '#E0E0E0' },
  insightCard: { borderRadius: 20, overflow: 'hidden', backgroundColor: '#1E1E1E' },
  streakGrid: { flexDirection: 'row', gap: 10, marginTop: 16 },
  streakBox: {
    flex: 1,
    padding: 14,
    borderRadius: 16,
    backgroundColor: '#1E1E1E',
    alignItems: 'center',
  },
  streakBoxLabel: {
    color: '#888',
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  streakBoxValue: { fontWeight: '800', color: '#FFF' },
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
