import React, { useEffect, useState, useCallback, useMemo } from 'react';
import { StyleSheet, View, FlatList, TouchableOpacity } from 'react-native';
import { Text, ActivityIndicator, FAB, Portal, Dialog, TextInput, Button, useTheme, IconButton } from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import { getTrackers, Tracker, addLog, getLogsByDate, deleteLastLog, Log, deleteTracker, deleteBooleanLogsForDate } from '@/services/database';
import { useRouter, useFocusEffect } from 'expo-router';
import { TrackerCard } from '@/components/LifeOS/TrackerCard';
import { format, addDays, isToday, isFuture, startOfDay } from 'date-fns';

export default function HomeScreen() {
  const { db, isLoading } = useDatabase();
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const [logs, setLogs] = useState<Log[]>([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const router = useRouter();
  const theme = useTheme();

  const [journalVisible, setJournalVisible] = useState(false);
  const [selectedTracker, setSelectedTracker] = useState<Tracker | null>(null);
  const [journalValue, setJournalValue] = useState('');

  const dateStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);

  const loadData = useCallback(async () => {
    if (db) {
      const trackerData = await getTrackers(db);
      const logData = await getLogsByDate(db, dateStr);
      setTrackers(trackerData);
      setLogs(logData);
    }
  }, [db, dateStr]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleAddLog = async (trackerId: number, value: string, type: string) => {
    if (!db) return;
    await addLog(db, trackerId, value, selectedDate, type);
    loadData();
  };

  const handleRemoveLastLog = async (trackerId: number) => {
    if (!db) return;
    const dateArg = isToday(selectedDate) ? undefined : dateStr;
    await deleteLastLog(db, trackerId, dateArg);
    loadData();
  };

  const handleToggleBoolean = async (tracker: Tracker) => {
    if (!db) return;
    const existingLog = logs.find(l => l.tracker_id === tracker.id);
    if (existingLog) {
      await deleteBooleanLogsForDate(db, tracker.id, dateStr);
    } else {
      await addLog(db, tracker.id, 'true', selectedDate, tracker.type);
    }
    loadData();
  };

  const handleDeleteTracker = async (id: number) => {
    if (!db) return;
    await deleteTracker(db, id);
    loadData();
  };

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
              <Text style={{ color: theme.colors.primary, fontSize: 12 }}>Back to Today</Text>
            </TouchableOpacity>
          )}
        </View>
        <IconButton 
          icon="chevron-right" 
          onPress={() => navigateDate(1)} 
          disabled={isFuture(startOfDay(addDays(selectedDate, 1)))}
        />
      </View>

      <FlatList
        data={trackers}
        keyExtractor={(item) => item.id.toString()}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <TrackerCard
            tracker={item}
            logs={logs.filter(l => l.tracker_id === item.id)}
            onAddLog={(val, type) => handleAddLog(item.id, val, type || item.type)}
            onRemoveLastLog={() => handleRemoveLastLog(item.id)}
            onToggleBoolean={() => handleToggleBoolean(item)}
            onOpenJournal={() => {
              setSelectedTracker(item);
              setJournalVisible(true);
            }}
            onDeleteTracker={() => handleDeleteTracker(item.id)}
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text variant="headlineSmall">Welcome to LifeOS</Text>
            <Text style={{ textAlign: 'center', marginTop: 8, opacity: 0.6 }}>Create your first tracker to start measuring your life.</Text>
            <Button mode="contained" onPress={() => router.push('/trackers/create')} style={{ marginTop: 24 }}>
              Add Tracker
            </Button>
          </View>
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
            <Button onPress={async () => {
              if (selectedTracker) {
                await handleAddLog(selectedTracker.id, journalValue, selectedTracker.type);
                setJournalValue('');
                setJournalVisible(false);
              }
            }}>Save</Button>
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
