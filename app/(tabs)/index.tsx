import React, { useState, useCallback, useMemo } from 'react';
import { StyleSheet, View, FlatList, TouchableOpacity, ScrollView } from 'react-native';
import {
  Text,
  ActivityIndicator,
  FAB,
  Portal,
  Dialog,
  TextInput,
  Button,
  useTheme,
  IconButton,
  Chip,
  Surface,
} from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import {
  getTrackers,
  Tracker,
  TrackerType,
  addLog,
  getLogsByDate,
  getLogsSinceDays,
  deleteLastLog,
  Log,
  deleteTracker,
  archiveTracker,
  deleteBooleanLogsForDate,
  createStarterTrackers,
} from '@/services/database';
import {
  calculateTrackerStreaks,
  isTrackerDayCompleted,
  StreakSummary,
} from '@/services/analysis';
import { STARTER_TEMPLATES } from '@/constants/trackers';
import { useRouter, useFocusEffect } from 'expo-router';
import { TrackerCard } from '@/components/LifeOS/TrackerCard';
import { format, addDays, isToday, isFuture, startOfDay } from 'date-fns';

const TYPE_FILTERS: { label: string; value: 'all' | TrackerType }[] = [
  { label: 'All', value: 'all' },
  { label: 'Boolean', value: 'boolean' },
  { label: 'Counter', value: 'counter' },
  { label: 'Scale', value: 'scalar' },
  { label: 'Journal', value: 'text' },
];

export default function HomeScreen() {
  const { db, isLoading } = useDatabase();
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [recentLogs, setRecentLogs] = useState<Log[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TrackerType>('all');
  const router = useRouter();
  const theme = useTheme();

  const [journalVisible, setJournalVisible] = useState(false);
  const [selectedTracker, setSelectedTracker] = useState<Tracker | null>(null);
  const [journalValue, setJournalValue] = useState('');

  const dateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);

  const loadData = useCallback(async () => {
    if (db) {
      const [trackerData, logData, ninetyDayLogs] = await Promise.all([
        getTrackers(db),
        getLogsByDate(db, dateStr),
        getLogsSinceDays(db, 90),
      ]);
      setTrackers(trackerData);
      setLogs(logData);
      setRecentLogs(ninetyDayLogs);
    }
  }, [db, dateStr]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData]),
  );

  const handleAddLog = async (trackerId: number, value: string, type: string) => {
    if (!db) return;
    await addLog(db, trackerId, value, selectedDate, type);
    loadData();
  };

  const handleRemoveLastLog = async (trackerId: number) => {
    if (!db) return;
    await deleteLastLog(db, trackerId, dateStr);
    loadData();
  };

  const handleToggleBoolean = async (tracker: Tracker) => {
    if (!db) return;
    const existingLog = logs.find((l) => l.tracker_id === tracker.id);
    if (existingLog) {
      await deleteBooleanLogsForDate(db, tracker.id, dateStr);
    } else {
      await addLog(db, tracker.id, 'true', selectedDate, tracker.type);
    }
    loadData();
  };

  const handleArchiveTracker = async (id: number) => {
    if (!db) return;
    await archiveTracker(db, id);
    loadData();
  };

  const handleDeleteTracker = async (id: number) => {
    if (!db) return;
    await deleteTracker(db, id);
    loadData();
  };

  const handleLoadStarterPack = async () => {
    if (!db) return;
    await createStarterTrackers(db, STARTER_TEMPLATES);
    loadData();
  };

  const streaksByTracker = useMemo(() => {
    const map = new Map<number, StreakSummary>();
    for (const tracker of trackers) {
      map.set(tracker.id, calculateTrackerStreaks(tracker, recentLogs, selectedDate));
    }
    return map;
  }, [trackers, recentLogs, selectedDate]);

  const completedCount = useMemo(() => {
    return trackers.filter((tracker) => {
      const dayLogs = logs.filter((l) => l.tracker_id === tracker.id);
      return isTrackerDayCompleted(tracker, dayLogs);
    }).length;
  }, [trackers, logs]);

  const filteredTrackers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return trackers.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (query && !t.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [trackers, typeFilter, searchQuery]);

  const navigateDate = (amount: number) => {
    const newDate = addDays(selectedDate, amount);
    if (!isFuture(startOfDay(newDate))) {
      setSelectedDate(newDate);
    }
  };

  const dateDisplay = isToday(selectedDate) ? 'Today' : format(selectedDate, 'MMM d');

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <IconButton icon="chevron-left" onPress={() => navigateDate(-1)} />
        <View style={styles.dateContainer}>
          <Text variant="titleMedium">{dateDisplay}</Text>
          {!isToday(selectedDate) && (
            <TouchableOpacity onPress={() => setSelectedDate(new Date())}>
              <Text style={{ color: theme.colors.primary, fontSize: 12 }}>
                Back to Today
              </Text>
            </TouchableOpacity>
          )}
        </View>
        <IconButton
          icon="chevron-right"
          onPress={() => navigateDate(1)}
          disabled={isFuture(startOfDay(addDays(selectedDate, 1)))}
        />
      </View>

      {trackers.length > 0 && (
        <View style={styles.controlsContainer}>
          <Surface style={styles.progressBanner} elevation={1}>
            <View style={styles.progressTextRow}>
              <Text variant="labelLarge">Daily Progress</Text>
              <Text variant="labelLarge" style={{ color: theme.colors.primary }}>
                {completedCount} / {trackers.length} completed
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.round((completedCount / trackers.length) * 100)}%`,
                    backgroundColor: theme.colors.primary,
                  },
                ]}
              />
            </View>
          </Surface>

          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search trackers..."
            mode="outlined"
            dense
            left={<TextInput.Icon icon="magnify" />}
            right={
              searchQuery ? (
                <TextInput.Icon icon="close" onPress={() => setSearchQuery('')} />
              ) : undefined
            }
            style={styles.searchInput}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {TYPE_FILTERS.map((f) => (
              <Chip
                key={f.value}
                selected={typeFilter === f.value}
                onPress={() => setTypeFilter(f.value)}
                compact
              >
                {f.label}
              </Chip>
            ))}
          </ScrollView>
        </View>
      )}

      <FlatList
        data={filteredTrackers}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => {
          const itemLogs = logs.filter((l) => l.tracker_id === item.id);
          return (
            <TrackerCard
              tracker={item}
              logs={itemLogs}
              streak={streaksByTracker.get(item.id)}
              onAddLog={(val, type) => handleAddLog(item.id, val, type || item.type)}
              onRemoveLastLog={() => handleRemoveLastLog(item.id)}
              onToggleBoolean={() => handleToggleBoolean(item)}
              onOpenJournal={() => {
                setSelectedTracker(item);
                setJournalValue(
                  itemLogs.length > 0 ? itemLogs[itemLogs.length - 1].value : '',
                );
                setJournalVisible(true);
              }}
              onArchiveTracker={() => handleArchiveTracker(item.id)}
              onDeleteTracker={() => handleDeleteTracker(item.id)}
            />
          );
        }}
        ListEmptyComponent={
          trackers.length === 0 ? (
            <View style={styles.empty}>
              <Text variant="headlineSmall">Welcome to LifeOS</Text>
              <Text style={{ textAlign: 'center', marginTop: 8, opacity: 0.6 }}>
                Create your first tracker or start with a curated starter pack.
              </Text>
              <Button
                mode="contained"
                onPress={() => router.push('/trackers/create')}
                style={{ marginTop: 24 }}
              >
                Add Tracker
              </Button>
              <Button
                mode="outlined"
                onPress={handleLoadStarterPack}
                style={{ marginTop: 12 }}
              >
                Load Starter Pack
              </Button>
            </View>
          ) : (
            <View style={styles.empty}>
              <Text variant="titleMedium">No matching trackers</Text>
              <Text style={{ textAlign: 'center', marginTop: 6, opacity: 0.6 }}>
                Try clearing your search or type filter.
              </Text>
            </View>
          )
        }
      />

      <Portal>
        <Dialog visible={journalVisible} onDismiss={() => setJournalVisible(false)}>
          <Dialog.Title>Journal: {selectedTracker?.name}</Dialog.Title>
          <Dialog.Content>
            <TextInput
              multiline
              numberOfLines={4}
              value={journalValue}
              onChangeText={setJournalValue}
              mode="outlined"
              placeholder="How's it going?"
            />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setJournalVisible(false)}>Cancel</Button>
            <Button
              onPress={async () => {
                if (selectedTracker) {
                  await handleAddLog(
                    selectedTracker.id,
                    journalValue,
                    selectedTracker.type,
                  );
                  setJournalValue('');
                  setJournalVisible(false);
                }
              }}
            >
              Save
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      {trackers.length > 0 && (
        <FAB
          icon="plus"
          style={styles.fab}
          onPress={() => router.push('/trackers/create')}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: 'transparent',
  },
  dateContainer: {
    alignItems: 'center',
  },
  controlsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 10,
  },
  progressBanner: {
    padding: 12,
    borderRadius: 12,
  },
  progressTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(128,128,128,0.2)',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  searchInput: {
    backgroundColor: 'transparent',
  },
  filterRow: {
    gap: 8,
    paddingVertical: 2,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  list: {
    padding: 16,
    paddingBottom: 80,
  },
  fab: {
    position: 'absolute',
    margin: 16,
    right: 0,
    bottom: 0,
  },
  empty: {
    marginTop: 100,
    alignItems: 'center',
    paddingHorizontal: 40,
  },
});
