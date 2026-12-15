import React, { useCallback, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
  Platform,
} from 'react-native';
import { ActivityIndicator, Surface, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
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
import { useDatabase } from '@/context/DatabaseContext';
import {
  addLog,
  addTracker,
  archiveTracker,
  createStarterTrackers,
  deleteBooleanLogsForDate,
  deleteLastLog,
  deleteLogsForDate,
  deleteTracker,
  getLogsByDate,
  getLogsSinceDays,
  getTrackers,
  type Log,
  type Tracker,
} from '@/services/database';
import {
  calculateTrackerStreaks,
  isTrackerDayCompleted,
  type StreakSummary,
} from '@/services/analysis';
import { STARTER_TEMPLATES, type StarterTemplate } from '@/constants/trackers';
import { TrackerCard } from '@/components/LifeOS/TrackerCard';

export default function HomeScreen() {
  const { db, isLoading } = useDatabase();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktopGrid = Platform.OS === 'web' && width >= 900;

  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [recentLogs, setRecentLogs] = useState<Log[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());

  const [journalTracker, setJournalTracker] = useState<Tracker | null>(null);
  const [journalValue, setJournalValue] = useState('');
  const [journalNote, setJournalNote] = useState('');

  const dateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);

  const loadData = useCallback(async () => {
    if (!db) return;
    const [trackerData, logData, ninetyDayLogs] = await Promise.all([
      getTrackers(db),
      getLogsByDate(db, dateStr),
      getLogsSinceDays(db, 90),
    ]);
    setTrackers(trackerData);
    setLogs(logData);
    setRecentLogs(ninetyDayLogs);
  }, [db, dateStr]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const quickDates = useMemo(() => {
    const today = startOfDay(new Date());
    const selDay = startOfDay(selectedDate);
    const diff = differenceInCalendarDays(today, selDay);
    const windowEnd = diff >= 7 ? selDay : today;
    return Array.from({ length: 7 }, (_, idx) => subDays(windowEnd, 6 - idx));
  }, [selectedDate]);

  const logsByTracker = useMemo(() => {
    const map = new Map<number, Log[]>();
    logs.forEach((l) => {
      const list = map.get(l.tracker_id) ?? [];
      list.push(l);
      map.set(l.tracker_id, list);
    });
    return map;
  }, [logs]);

  const streaksByTracker = useMemo(() => {
    const map = new Map<number, StreakSummary>();
    const today = new Date();
    trackers.forEach((t) => {
      map.set(t.id, calculateTrackerStreaks(t, recentLogs, today));
    });
    return map;
  }, [trackers, recentLogs]);

  const completion = useMemo(() => {
    if (trackers.length === 0) return { completed: 0, total: 0, pct: 0 };
    const completed = trackers.filter((t) =>
      isTrackerDayCompleted(t, logsByTracker.get(t.id) ?? []),
    ).length;
    return {
      completed,
      total: trackers.length,
      pct: Math.round((completed / trackers.length) * 100),
    };
  }, [trackers, logsByTracker]);

  const navigateDate = (amount: number) => {
    const next = addDays(selectedDate, amount);
    if (!isFuture(startOfDay(next))) setSelectedDate(next);
  };

  const handleToggleBoolean = async (tracker: Tracker) => {
    if (!db) return;
    const existing = logsByTracker.get(tracker.id) ?? [];
    if (existing.length > 0) {
      await deleteBooleanLogsForDate(db, tracker.id, dateStr);
    } else {
      await addLog(db, tracker.id, 'true', selectedDate, tracker.type);
    }
    loadData();
  };

  const handleClearDayLogs = async (trackerId: number) => {
    if (!db) return;
    await deleteLogsForDate(db, trackerId, dateStr);
    loadData();
  };

  const handleDeleteTracker = (tracker: Tracker) => {
    Alert.alert(
      'Confirm Delete',
      `Permanently delete all history for "${tracker.name}"? You can archive it instead to preserve analytics.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Everything',
          style: 'destructive',
          onPress: async () => {
            if (!db) return;
            await deleteTracker(db, tracker.id);
            loadData();
          },
        },
      ],
    );
  };

  const openJournalModal = (tracker: Tracker) => {
    const existing = logsByTracker.get(tracker.id) ?? [];
    setJournalValue(existing.length > 0 ? existing[0].value : '');
    setJournalNote(existing.length > 0 ? (existing[0].note ?? '') : '');
    setJournalTracker(tracker);
  };

  const handleSaveJournal = async () => {
    if (!db || !journalTracker) return;
    const trimmed = journalValue.trim();
    const hasExisting = (logsByTracker.get(journalTracker.id) ?? []).length > 0;
    if (!trimmed) {
      if (hasExisting) {
        await deleteLogsForDate(db, journalTracker.id, dateStr);
      } else {
        Alert.alert('Empty Entry', 'Write a reflection before saving.');
        return;
      }
    } else {
      await addLog(
        db,
        journalTracker.id,
        trimmed,
        selectedDate,
        journalTracker.type,
        journalNote.trim(),
      );
    }
    setJournalTracker(null);
    setJournalValue('');
    setJournalNote('');
    loadData();
  };

  const handleAddSingleStarter = async (tpl: StarterTemplate) => {
    if (!db) return;
    await addTracker(db, {
      name: tpl.name,
      type: tpl.type,
      icon: tpl.icon,
      color: tpl.color,
      goal: tpl.goal,
    });
    loadData();
  };

  const handleAddStarterPack = async () => {
    if (!db) return;
    await createStarterTrackers(db, STARTER_TEMPLATES);
    loadData();
  };

  const dateDisplay = isToday(selectedDate)
    ? 'Today'
    : format(selectedDate, 'EEEE, MMM d');
  const nextDisabled = isFuture(startOfDay(addDays(selectedDate, 1)));
  const journalWordCount = journalValue
    ? journalValue.trim().split(/\s+/).filter(Boolean).length
    : 0;
  const journalHasExisting = journalTracker
    ? (logsByTracker.get(journalTracker.id) ?? []).length > 0
    : false;

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#BB86FC" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Date Navigation + 7-Day Quick Strip */}
      <View style={styles.dateSection}>
        <View style={styles.dateRow}>
          <TouchableOpacity onPress={() => navigateDate(-1)} style={styles.navIconBtn}>
            <MaterialCommunityIcons name="chevron-left" size={24} color="#CCCCCC" />
          </TouchableOpacity>
          <View style={styles.dateTitleWrap}>
            <Text style={styles.dateTitle}>{dateDisplay}</Text>
            {!isToday(selectedDate) && (
              <TouchableOpacity onPress={() => setSelectedDate(new Date())}>
                <Text style={styles.backToToday}>Back to Today</Text>
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            disabled={nextDisabled}
            onPress={() => navigateDate(1)}
            style={[styles.navIconBtn, nextDisabled && { opacity: 0.25 }]}
          >
            <MaterialCommunityIcons name="chevron-right" size={24} color="#CCCCCC" />
          </TouchableOpacity>
        </View>

        <View style={styles.quickStrip}>
          {quickDates.map((d) => {
            const active = isSameDay(d, selectedDate);
            const todayMarker = isToday(d);
            return (
              <TouchableOpacity
                key={format(d, 'yyyy-MM-dd')}
                onPress={() => setSelectedDate(d)}
                style={[styles.quickDayBtn, active && styles.quickDayBtnActive]}
              >
                <Text style={[styles.quickDayLabel, active && { color: '#FFFFFF' }]}>
                  {format(d, 'EEE')}
                </Text>
                <Text style={[styles.quickDayNum, active && { color: '#FFFFFF' }]}>
                  {format(d, 'd')}
                </Text>
                {todayMarker && !active && (
                  <Text style={styles.quickTodayDot}>Today</Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Progress Summary */}
      {trackers.length > 0 && (
        <View style={styles.progressWrap}>
          <Surface style={styles.progressCard} elevation={0}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressLabel}>
                {completion.completed === completion.total
                  ? 'All daily targets completed'
                  : 'Daily Check-In Progress'}
              </Text>
              <Text style={styles.progressValue}>
                {completion.completed} of {completion.total} · {completion.pct}%
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View style={[styles.progressFill, { width: `${completion.pct}%` }]} />
            </View>
          </Surface>
        </View>
      )}

      {trackers.length === 0 ? (
        <ScrollView contentContainerStyle={styles.onboardingContent}>
          <View style={styles.welcomeCard}>
            <Text style={styles.welcomeTitle}>Welcome to LifeOS</Text>
            <Text style={styles.welcomeSub}>
              Start fast with curated daily habits below, or build a custom tracker for
              any routine, metric, or journal.
            </Text>
            <View style={styles.welcomeActions}>
              <TouchableOpacity onPress={handleAddStarterPack} style={styles.primaryCta}>
                <MaterialCommunityIcons
                  name="star-four-points"
                  size={16}
                  color="#FFFFFF"
                />
                <Text style={styles.primaryCtaText}>Add All 6 Essentials</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => router.push('/trackers/create')}
                style={styles.secondaryCta}
              >
                <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
                <Text style={styles.secondaryCtaText}>Create Custom Tracker</Text>
              </TouchableOpacity>
            </View>
          </View>

          <Text style={styles.starterSectionTitle}>
            Or pick individual starter trackers
          </Text>
          {STARTER_TEMPLATES.map((tpl) => (
            <TouchableOpacity
              key={tpl.name}
              onPress={() => handleAddSingleStarter(tpl)}
              style={styles.starterCard}
            >
              <View
                style={[styles.starterIconWrap, { backgroundColor: `${tpl.color}20` }]}
              >
                <MaterialCommunityIcons
                  name={tpl.icon as any}
                  size={22}
                  color={tpl.color}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.starterName}>{tpl.name}</Text>
                <Text style={styles.starterSub}>{tpl.subtitle}</Text>
              </View>
              <MaterialCommunityIcons name="plus" size={18} color="#888888" />
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <FlatList
          key={isDesktopGrid ? 'tracker-grid' : 'tracker-list'}
          data={trackers}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          numColumns={isDesktopGrid ? 2 : 1}
          columnWrapperStyle={isDesktopGrid ? styles.gridRow : undefined}
          renderItem={({ item }) => (
            <View style={isDesktopGrid ? styles.gridItem : undefined}>
              <TrackerCard
                tracker={item}
                logs={logsByTracker.get(item.id) ?? []}
                streak={streaksByTracker.get(item.id)}
                fillHeight={isDesktopGrid}
                onAddLog={async (val, type) => {
                  if (!db) return;
                  await addLog(db, item.id, val, selectedDate, type ?? item.type);
                  loadData();
                }}
                onRemoveLastLog={async () => {
                  if (!db) return;
                  await deleteLastLog(db, item.id, dateStr);
                  loadData();
                }}
                onClearDayLogs={() => handleClearDayLogs(item.id)}
                onToggleBoolean={() => handleToggleBoolean(item)}
                onOpenJournal={() => openJournalModal(item)}
                onEditTracker={() =>
                  router.push({ pathname: '/trackers/create', params: { id: item.id } })
                }
                onArchiveTracker={async () => {
                  if (!db) return;
                  await archiveTracker(db, item.id);
                  loadData();
                }}
                onDeleteTracker={() => handleDeleteTracker(item)}
              />
            </View>
          )}
        />
      )}

      {trackers.length > 0 && (
        <TouchableOpacity
          onPress={() => router.push('/trackers/create')}
          style={styles.fab}
          activeOpacity={0.85}
        >
          <MaterialCommunityIcons name="plus" size={26} color="#FFFFFF" />
        </TouchableOpacity>
      )}

      {/* Journal Modal */}
      <Modal
        visible={Boolean(journalTracker)}
        transparent
        animationType="fade"
        onRequestClose={() => setJournalTracker(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{journalTracker?.name}</Text>
              <Text style={styles.wordCountText}>
                {journalWordCount} {journalWordCount === 1 ? 'word' : 'words'}
              </Text>
            </View>
            <TextInput
              multiline
              numberOfLines={5}
              value={journalValue}
              onChangeText={setJournalValue}
              placeholder="Write your thoughts or daily summary..."
              placeholderTextColor="#666"
              style={styles.journalInput}
              textAlignVertical="top"
              autoFocus
            />
            <TextInput
              value={journalNote}
              onChangeText={setJournalNote}
              placeholder="Optional tag or context note (e.g. Evening walk)"
              placeholderTextColor="#666"
              style={styles.noteInput}
            />
            <View style={styles.modalFooter}>
              {journalHasExisting ? (
                <TouchableOpacity
                  onPress={async () => {
                    if (journalTracker) await handleClearDayLogs(journalTracker.id);
                    setJournalTracker(null);
                  }}
                >
                  <Text style={styles.clearEntryText}>Clear Entry</Text>
                </TouchableOpacity>
              ) : (
                <View />
              )}
              <View style={styles.modalBtnGroup}>
                <TouchableOpacity
                  onPress={() => setJournalTracker(null)}
                  style={styles.cancelBtn}
                >
                  <Text style={styles.cancelBtnText}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleSaveJournal} style={styles.saveBtn}>
                  <Text style={styles.saveBtnText}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
  },
  dateSection: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 8 },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  navIconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateTitleWrap: { alignItems: 'center' },
  dateTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  backToToday: { fontSize: 12, fontWeight: '600', color: '#BB86FC', marginTop: 2 },
  quickStrip: { flexDirection: 'row', gap: 6, marginTop: 10 },
  quickDayBtn: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#252525',
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  quickDayBtnActive: { borderColor: '#BB86FC', backgroundColor: '#663399' },
  quickDayLabel: { fontSize: 10, fontWeight: '600', color: '#999999' },
  quickDayNum: { fontSize: 12, fontWeight: '800', color: '#CCCCCC', marginTop: 2 },
  quickTodayDot: { fontSize: 9, fontWeight: '700', color: '#BB86FC', marginTop: 1 },
  progressWrap: { paddingHorizontal: 16, paddingBottom: 10 },
  progressCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  progressLabel: { fontSize: 12, fontWeight: '600', color: '#CCCCCC' },
  progressValue: { fontSize: 12, fontWeight: '700', color: '#BB86FC' },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#2A2A2A',
    marginTop: 8,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', borderRadius: 999, backgroundColor: '#BB86FC' },
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  gridRow: { gap: 14, alignItems: 'stretch' },
  gridItem: { flex: 1, minWidth: 0 },
  onboardingContent: { padding: 16, paddingBottom: 100 },
  welcomeCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1E1E1E',
    padding: 24,
    alignItems: 'center',
  },
  welcomeTitle: { fontSize: 22, fontWeight: '800', color: '#FFFFFF' },
  welcomeSub: {
    fontSize: 13,
    color: '#A0A0A0',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  welcomeActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 10,
    marginTop: 18,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#663399',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryCtaText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  secondaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#252525',
    borderWidth: 1,
    borderColor: '#383838',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
  },
  secondaryCtaText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  starterSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B0B0B0',
    marginTop: 22,
    marginBottom: 10,
  },
  starterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1E1E1E',
    padding: 14,
    marginBottom: 10,
  },
  starterIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starterName: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  starterSub: { fontSize: 12, color: '#888888', marginTop: 2 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: '#663399',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1E1E1E',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  wordCountText: { fontSize: 12, color: '#888888' },
  journalInput: {
    marginTop: 14,
    minHeight: 120,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#383838',
    backgroundColor: '#121212',
    padding: 12,
    color: '#FFFFFF',
    fontSize: 14,
  },
  noteInput: {
    marginTop: 10,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#383838',
    backgroundColor: '#121212',
    paddingHorizontal: 12,
    color: '#FFFFFF',
    fontSize: 13,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 16,
  },
  clearEntryText: { color: '#CF6679', fontSize: 13, fontWeight: '700' },
  modalBtnGroup: { flexDirection: 'row', gap: 8 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  cancelBtnText: { color: '#AAAAAA', fontWeight: '600' },
  saveBtn: {
    backgroundColor: '#663399',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  saveBtnText: { color: '#FFFFFF', fontWeight: '700' },
});
