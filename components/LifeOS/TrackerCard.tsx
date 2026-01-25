import React, { useState, useEffect } from 'react';
import { StyleSheet, View, TouchableOpacity, Alert } from 'react-native';
import { Card, Text, IconButton, Surface, useTheme } from 'react-native-paper';
import Slider from '@react-native-community/slider';
import { Tracker, Log } from '@/services/database';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';

interface TrackerCardProps {
  tracker: Tracker;
  logs: Log[];
  onAddLog: (value: string, type?: string) => void;
  onRemoveLastLog: () => void;
  onToggleBoolean: () => void;
  onOpenJournal: () => void;
  onDeleteTracker: () => void;
}

export const TrackerCard: React.FC<TrackerCardProps> = ({
  tracker,
  logs,
  onAddLog,
  onRemoveLastLog,
  onToggleBoolean,
  onOpenJournal,
  onDeleteTracker
}) => {
  const theme = useTheme();
  const router = useRouter();
  
  const getInitialValue = () => {
    if (tracker.type === 'boolean') return logs.length > 0;
    if (tracker.type === 'counter') return logs.length;
    if (tracker.type === 'scalar') return logs.length > 0 ? parseFloat(logs[logs.length - 1].value) : 5;
    return logs.length > 0 ? 'Logged' : '';
  };

  const [localValue, setLocalValue] = useState<number>(5);

  useEffect(() => {
    if (tracker.type === 'scalar') {
      const dbValue = logs.length > 0 ? parseFloat(logs[logs.length - 1].value) : 5;
      setLocalValue(dbValue);
    }
  }, [logs, tracker.type]);

  const value = getInitialValue();

  const handleLongPress = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      tracker.name,
      'Manage this tracker',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Edit', 
          onPress: () => router.push({ pathname: '/trackers/create', params: { id: tracker.id } }) 
        },
        { 
          text: 'Delete', 
          style: 'destructive', 
          onPress: () => {
            Alert.alert(
              'Confirm Delete',
              `Are you sure? This will delete all history for "${tracker.name}".`,
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete Everything', style: 'destructive', onPress: onDeleteTracker }
              ]
            );
          } 
        },
      ]
    );
  };

  const triggerHaptic = (type: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) => {
    Haptics.impactAsync(type);
  };

  if (tracker.type === 'boolean') {
    const isActive = value as boolean;
    const textColor = isActive ? '#fff' : theme.colors.onSurface;
    const subtitleColor = isActive ? 'rgba(255,255,255,0.7)' : theme.colors.onSurfaceVariant;

    return (
      <TouchableOpacity 
        onPress={() => {
          triggerHaptic();
          onToggleBoolean();
        }} 
        onLongPress={handleLongPress}
        activeOpacity={0.7}
      >
        <Surface style={[styles.card, isActive && { backgroundColor: tracker.color, elevation: 6 }]} elevation={1}>
          <View style={styles.row}>
            <MaterialCommunityIcons 
              name={tracker.icon as any} 
              size={32} 
              color={isActive ? '#fff' : tracker.color} 
            />
            <View style={styles.headerInfo}>
              <Text style={[styles.title, { color: textColor }]}>{tracker.name}</Text>
              <Text style={[styles.subtitle, { color: subtitleColor }]}>
                {isActive ? 'Done' : 'Tap to complete'}
              </Text>
            </View>
            <MaterialCommunityIcons 
              name={isActive ? "check-circle" : "circle-outline"} 
              size={28} 
              color={isActive ? '#fff' : theme.colors.outline} 
            />
          </View>
        </Surface>
      </TouchableOpacity>
    );
  }

  if (tracker.type === 'counter') {
    return (
      <TouchableOpacity onLongPress={handleLongPress} activeOpacity={1}>
        <Surface style={styles.card} elevation={1}>
          <View style={styles.row}>
            <MaterialCommunityIcons name={tracker.icon as any} size={32} color={tracker.color} />
            <View style={styles.headerInfo}>
              <Text style={styles.title}>{tracker.name}</Text>
              <Text style={styles.subtitle}>Daily Tally</Text>
            </View>
          </View>
          
          <View style={styles.tallyContainer}>
            <IconButton 
              icon="minus-circle-outline" 
              size={36} 
              onPress={() => {
                triggerHaptic();
                onRemoveLastLog();
              }} 
              disabled={logs.length === 0}
            />
            <View style={[styles.tallyDisplay, { backgroundColor: tracker.color + '15' }]}>
              <Text style={[styles.tallyNumber, { color: tracker.color }]}>{value}</Text>
            </View>
            <IconButton 
              icon="plus-circle" 
              size={42} 
              iconColor={tracker.color}
              onPress={() => {
                triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
                onAddLog('1', tracker.type);
              }} 
            />
          </View>
        </Surface>
      </TouchableOpacity>
    );
  }

  if (tracker.type === 'scalar') {
    return (
      <TouchableOpacity onLongPress={handleLongPress} activeOpacity={1}>
        <Surface style={styles.card} elevation={1}>
          <View style={styles.row}>
            <MaterialCommunityIcons name={tracker.icon as any} size={32} color={tracker.color} />
            <View style={styles.headerInfo}>
              <Text style={styles.title}>{tracker.name}</Text>
              <Text style={styles.subtitle}>Current Rating: {localValue}</Text>
            </View>
          </View>
          <View style={styles.sliderContainer}>
            <Slider
              style={{ width: '100%', height: 40 }}
              minimumValue={1}
              maximumValue={10}
              step={1}
              value={localValue}
              onValueChange={(val) => {
                setLocalValue(val);
              }}
              onSlidingComplete={async (val) => {
                Haptics.selectionAsync();
                onAddLog(val.toString(), tracker.type);
              }}
              minimumTrackTintColor={tracker.color}
              maximumTrackTintColor="#333"
              thumbTintColor={tracker.color}
            />
            <View style={styles.sliderLabels}>
              <Text variant="labelSmall">1</Text>
              <Text variant="labelSmall">10</Text>
            </View>
          </View>
        </Surface>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity onLongPress={handleLongPress} activeOpacity={1}>
      <Surface style={styles.card} elevation={1}>
        <TouchableOpacity onPress={onOpenJournal} style={styles.row}>
          <MaterialCommunityIcons name={tracker.icon as any} size={32} color={tracker.color} />
          <View style={styles.headerInfo}>
            <Text style={styles.title}>{tracker.name}</Text>
            <Text style={styles.subtitle}>{value || 'Write entry...'}</Text>
          </View>
          <IconButton icon="pencil-outline" onPress={onOpenJournal} />
        </TouchableOpacity>
      </Surface>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    marginHorizontal: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerInfo: {
    marginLeft: 16,
    flex: 1,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 12,
    opacity: 0.6,
  },
  tallyContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 20,
  },
  tallyDisplay: {
    minWidth: 80,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  tallyNumber: {
    fontSize: 32,
    fontWeight: '900',
  },
  sliderContainer: {
    marginTop: 12,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
  },
});
