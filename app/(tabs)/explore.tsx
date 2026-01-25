import React, { useCallback, useState, useMemo } from 'react';
import { StyleSheet, View, SectionList, Alert, LayoutAnimation, Platform, UIManager, TouchableOpacity } from 'react-native';
import { Text, ActivityIndicator, useTheme, Surface, IconButton } from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import { getAllLogsWithTrackerInfo, deleteLog, LogWithTrackerInfo } from '@/services/database';
import { useFocusEffect } from 'expo-router';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { format, isToday, isYesterday, parseISO } from 'date-fns';

if (Platform.OS === 'android') {
  if (UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
  }
}

export default function HistoryScreen() {
  const { db, isLoading: dbLoading } = useDatabase();
  const theme = useTheme();
  const [logs, setLogs] = useState<LogWithTrackerInfo[]>([]);
  const [isLoading, setIsLoading] = useState(true);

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
    }, [loadLogs])
  );

  const sections = useMemo(() => {
    const grouped = logs.reduce((acc, log) => {
      const date = parseISO(log.timestamp.replace(' ', 'T'));
      let dateStr = format(date, 'MMM d, yyyy');
      if (isToday(date)) dateStr = 'Today';
      else if (isYesterday(date)) dateStr = 'Yesterday';
      else dateStr = format(date, 'MMM d');

      if (!acc[dateStr]) acc[dateStr] = [];
      acc[dateStr].push(log);
      return acc;
    }, {} as Record<string, LogWithTrackerInfo[]>);

    return Object.keys(grouped).map(date => ({
      title: date,
      data: grouped[date]
    }));
  }, [logs]);

  const handleDeleteLog = (id: number) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      'Delete Entry',
      'Are you sure you want to remove this log?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Delete', 
          style: 'destructive', 
          onPress: async () => {
            if (db) {
              await deleteLog(db, id);
              LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
              setLogs(prev => prev.filter(l => l.id !== id));
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          } 
        }
      ]
    );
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
    const date = parseISO(item.timestamp.replace(' ', 'T'));
    const timeStr = format(date, 'h:mm a');

    return (
      <Surface style={styles.card} elevation={0}>
        <View style={styles.itemRow}>
          <View style={[styles.iconContainer, { backgroundColor: `${item.tracker_color}20` }]}>
            <MaterialCommunityIcons name={item.tracker_icon as any || 'tag'} size={24} color={item.tracker_color} />
          </View>
          
          <View style={styles.contentContainer}>
            <Text variant="titleMedium" style={styles.trackerName}>{item.tracker_name}</Text>
            <Text variant="bodyMedium" style={styles.valueText}>
              {formatValue(item)}
            </Text>
          </View>

          <View style={styles.rightContainer}>
            <Text variant="bodySmall" style={styles.timeText}>{timeStr}</Text>
            <IconButton 
              icon="trash-can-outline" 
              size={20} 
              iconColor="#666"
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
            <Text variant="headlineSmall" style={styles.emptyText}>No history yet</Text>
            <Text variant="bodyMedium" style={{ color: '#666' }}>Your tracked habits will appear here.</Text>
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
