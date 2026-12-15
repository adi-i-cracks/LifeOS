import React, { useCallback, useState, useMemo } from 'react';
import {
  StyleSheet,
  View,
  SectionList,
  Alert,
  LayoutAnimation,
  Platform,
  UIManager,
  ScrollView,
} from 'react-native';
import {
  Text,
  ActivityIndicator,
  Surface,
  IconButton,
  TextInput,
  Chip,
} from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import {
  getAllLogsWithTrackerInfo,
  deleteLog,
  LogWithTrackerInfo,
  safeParseTimestamp,
} from '@/services/database';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { format, isThisYear, isToday, isYesterday } from 'date-fns';

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

export default function HistoryScreen() {
  const { db, isLoading: dbLoading } = useDatabase();
  const [logs, setLogs] = useState<LogWithTrackerInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTrackerName, setSelectedTrackerName] = useState<string>('all');

  const loadLogs = useCallback(async () => {
    if (db) {
      const data = await getAllLogsWithTrackerInfo(db);
      setLogs(data);
    }
    setIsLoading(false);
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadLogs();
    }, [loadLogs]),
  );

  const trackerNames = useMemo(() => {
    const names = Array.from(new Set(logs.map((l) => l.tracker_name))).sort();
    return names;
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (selectedTrackerName !== 'all' && log.tracker_name !== selectedTrackerName)
        return false;
      if (query) {
        const hay = `${log.tracker_name} ${log.value} ${log.note ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [logs, selectedTrackerName, searchQuery]);

  const sections = useMemo(() => {
    const grouped = filteredLogs.reduce(
      (acc, log) => {
        const date = safeParseTimestamp(log.timestamp);
        if (Number.isNaN(date.getTime())) return acc;
        let dateStr = format(date, 'MMM d, yyyy');
        if (isToday(date)) dateStr = 'Today';
        else if (isYesterday(date)) dateStr = 'Yesterday';
        else if (isThisYear(date)) dateStr = format(date, 'MMM d');
        else dateStr = format(date, 'MMM d, yyyy');

        if (!acc[dateStr]) acc[dateStr] = [];
        acc[dateStr].push(log);
        return acc;
      },
      {} as Record<string, LogWithTrackerInfo[]>,
    );

    return Object.keys(grouped).map((date) => ({
      title: date,
      data: grouped[date],
    }));
  }, [filteredLogs]);

  const removeLog = async (id: number) => {
    if (!db) return;
    try {
      await deleteLog(db, id);
      if (Platform.OS !== 'web') {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      }
      setLogs((prev) => prev.filter((log) => log.id !== id));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (error) {
      console.error('Could not delete history entry:', error);
      const message = 'This history entry could not be deleted. Please try again.';
      if (Platform.OS === 'web') window.alert(message);
      else Alert.alert('Delete Failed', message);
    }
  };

  const handleDeleteLog = (id: number) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    const confirmMessage = 'Are you sure you want to remove this log?';

    if (Platform.OS === 'web') {
      if (window.confirm(confirmMessage)) void removeLog(id);
      return;
    }

    Alert.alert('Delete Entry', confirmMessage, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => void removeLog(id),
      },
    ]);
  };

  const formatValue = (log: LogWithTrackerInfo) => {
    switch (log.tracker_type) {
      case 'boolean':
        return log.value === 'true' || log.value === '1' ? (
          <Text style={{ color: '#4CAF50', fontWeight: '600' }}>Completed</Text>
        ) : (
          <Text style={{ color: '#F44336', fontWeight: '600' }}>Missed</Text>
        );
      case 'scalar':
        return `Rating: ${log.value}/10`;
      case 'counter':
        return `Added +${log.value}`;
      case 'text':
        return log.value;
      default:
        return log.value;
    }
  };

  const renderItem = ({ item }: { item: LogWithTrackerInfo }) => {
    const date = safeParseTimestamp(item.timestamp);
    const timeStr = Number.isNaN(date.getTime()) ? '' : format(date, 'h:mm a');

    return (
      <Surface style={styles.card} elevation={0}>
        <View style={styles.itemRow}>
          <View
            style={[styles.iconContainer, { backgroundColor: `${item.tracker_color}20` }]}
          >
            <MaterialCommunityIcons
              name={(item.tracker_icon as any) || 'tag'}
              size={24}
              color={item.tracker_color}
            />
          </View>

          <View style={styles.contentContainer}>
            <Text variant="titleMedium" style={styles.trackerName}>
              {item.tracker_name}
            </Text>
            <Text variant="bodyMedium" style={styles.valueText}>
              {formatValue(item)}
            </Text>
            {item.note ? (
              <Text variant="bodySmall" style={styles.noteText}>
                {item.note}
              </Text>
            ) : null}
          </View>

          <View style={styles.rightContainer}>
            <Text variant="bodySmall" style={styles.timeText}>
              {timeStr}
            </Text>
            <IconButton
              icon="trash-can-outline"
              size={20}
              iconColor="#666"
              accessibilityLabel={`Delete ${item.tracker_name} entry`}
              onPress={() => handleDeleteLog(item.id)}
              style={styles.deleteButton}
            />
          </View>
        </View>
      </Surface>
    );
  };

  if (dbLoading || isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#fff" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {logs.length > 0 && (
        <View style={styles.filterBar}>
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search history..."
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
          {trackerNames.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipRow}
            >
              <Chip
                selected={selectedTrackerName === 'all'}
                onPress={() => setSelectedTrackerName('all')}
                compact
              >
                All
              </Chip>
              {trackerNames.map((name) => (
                <Chip
                  key={name}
                  selected={selectedTrackerName === name}
                  onPress={() => setSelectedTrackerName(name)}
                  compact
                >
                  {name}
                </Chip>
              ))}
            </ScrollView>
          )}
        </View>
      )}
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderItem}
        renderSectionHeader={({ section: { title } }) => (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{title.toUpperCase()}</Text>
          </View>
        )}
        stickySectionHeadersEnabled={true}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.empty}>
            <MaterialCommunityIcons name="history" size={80} color="#333" />
            <Text variant="headlineSmall" style={styles.emptyText}>
              No history yet
            </Text>
            <Text variant="bodyMedium" style={{ color: '#666' }}>
              Your tracked habits will appear here.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#121212',
  },
  filterBar: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
    gap: 8,
  },
  searchInput: {
    backgroundColor: '#1E1E1E',
  },
  chipRow: {
    gap: 8,
    paddingVertical: 4,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
  },
  listContent: {
    paddingBottom: 40,
  },
  sectionHeader: {
    backgroundColor: '#121212',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  sectionHeaderText: {
    color: '#666',
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  card: {
    backgroundColor: '#1E1E1E',
    marginHorizontal: 16,
    marginVertical: 6,
    borderRadius: 16,
    overflow: 'hidden',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  trackerName: {
    color: '#FFF',
    fontWeight: '700',
    marginBottom: 2,
  },
  valueText: {
    color: '#BBB',
  },
  noteText: {
    color: '#888',
    marginTop: 4,
  },
  rightContainer: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  timeText: {
    color: '#666',
    fontWeight: '500',
  },
  deleteButton: {
    margin: -8,
    marginTop: 4,
  },
  empty: {
    alignItems: 'center',
    marginTop: 100,
    paddingHorizontal: 40,
  },
  emptyText: {
    marginTop: 16,
    color: '#444',
    fontWeight: 'bold',
  },
});
