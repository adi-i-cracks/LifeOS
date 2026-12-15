import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { IconButton, Menu, Surface, Text } from 'react-native-paper';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import * as Haptics from 'expo-haptics';
import type { Log, Tracker } from '@/services/database';
import type { StreakSummary } from '@/services/analysis';

interface TrackerCardProps {
  tracker: Tracker;
  logs: Log[];
  streak?: StreakSummary;
  fillHeight?: boolean;
  onAddLog: (value: string, type?: string) => void;
  onRemoveLastLog: () => void;
  onClearDayLogs: () => void;
  onToggleBoolean: () => void;
  onOpenJournal: () => void;
  onEditTracker: () => void;
  onArchiveTracker: () => void;
  onDeleteTracker: () => void;
}

export const TrackerCard: React.FC<TrackerCardProps> = ({
  tracker,
  logs,
  streak,
  fillHeight = false,
  onAddLog,
  onRemoveLastLog,
  onClearDayLogs,
  onToggleBoolean,
  onOpenJournal,
  onEditTracker,
  onArchiveTracker,
  onDeleteTracker,
}) => {
  const [menuVisible, setMenuVisible] = useState(false);
  const [customOpen, setCustomOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState('');

  const initialScalar =
    tracker.type === 'scalar' && logs.length > 0 ? parseFloat(logs[0].value) || 5 : 5;
  const [localValue, setLocalValue] = useState<number>(initialScalar);

  useEffect(() => {
    if (tracker.type === 'scalar') {
      setLocalValue(logs.length > 0 ? parseFloat(logs[0].value) || 5 : 5);
    }
  }, [logs, tracker.type]);

  const currentStreak = streak?.currentStreak ?? 0;

  const counterTotal =
    tracker.type === 'counter'
      ? Math.round(
          logs.reduce((sum, l) => {
            const parsed = parseFloat(l.value);
            return sum + (Number.isFinite(parsed) ? parsed : 0);
          }, 0) * 100,
        ) / 100
      : logs.length;

  const journalPreview = tracker.type === 'text' && logs.length > 0 ? logs[0].value : '';
  const journalWords = journalPreview
    ? journalPreview.trim().split(/\s+/).filter(Boolean).length
    : 0;

  const triggerHaptic = (
    style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light,
  ) => {
    Haptics.impactAsync(style);
  };

  const handleLongPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Alert.alert(tracker.name, 'Manage this tracker', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Edit', onPress: onEditTracker },
      { text: 'Archive', onPress: onArchiveTracker },
      { text: 'Delete', style: 'destructive', onPress: onDeleteTracker },
    ]);
  };

  const renderActionMenu = (inverted = false) => (
    <Menu
      visible={menuVisible}
      onDismiss={() => setMenuVisible(false)}
      contentStyle={styles.menuContent}
      anchor={
        <IconButton
          icon="dots-vertical"
          size={20}
          iconColor={inverted ? 'rgba(255,255,255,0.9)' : '#888888'}
          onPress={() => setMenuVisible(true)}
          style={styles.menuButton}
        />
      }
    >
      <Menu.Item
        leadingIcon="pencil-outline"
        title="Edit"
        titleStyle={styles.menuItemText}
        onPress={() => {
          setMenuVisible(false);
          onEditTracker();
        }}
      />
      <Menu.Item
        leadingIcon="archive-outline"
        title="Archive"
        titleStyle={styles.menuItemText}
        onPress={() => {
          setMenuVisible(false);
          onArchiveTracker();
        }}
      />
      <Menu.Item
        leadingIcon="trash-can-outline"
        title="Delete"
        titleStyle={[styles.menuItemText, { color: '#CF6679' }]}
        onPress={() => {
          setMenuVisible(false);
          onDeleteTracker();
        }}
      />
    </Menu>
  );

  if (tracker.type === 'boolean') {
    const isActive = logs.length > 0;
    return (
      <TouchableOpacity
        style={fillHeight ? styles.fillHeight : undefined}
        onPress={() => {
          triggerHaptic();
          onToggleBoolean();
        }}
        onLongPress={handleLongPress}
        activeOpacity={0.8}
      >
        <Surface
          style={[
            styles.card,
            fillHeight && styles.fillHeight,
            isActive && {
              backgroundColor: tracker.color,
              borderColor: tracker.color,
              shadowColor: tracker.color,
              shadowOpacity: 0.35,
              shadowRadius: 14,
              elevation: 6,
            },
          ]}
          elevation={1}
        >
          <View style={styles.row}>
            <MaterialCommunityIcons
              name={tracker.icon as any}
              size={30}
              color={isActive ? '#FFFFFF' : tracker.color}
            />
            <View style={styles.headerInfo}>
              <Text style={styles.title} numberOfLines={1}>
                {tracker.name}
              </Text>
              <Text
                style={[
                  styles.subtitle,
                  {
                    color: isActive ? 'rgba(255,255,255,0.88)' : 'rgba(255,255,255,0.58)',
                  },
                ]}
              >
                {isActive ? 'Completed' : 'Tap to complete'}
                {currentStreak > 0 ? ` · 🔥 ${currentStreak}d streak` : ''}
              </Text>
            </View>
            <View style={styles.rightActions}>
              <MaterialCommunityIcons
                name={isActive ? 'check-circle' : 'circle-outline'}
                size={28}
                color={isActive ? '#FFFFFF' : '#666666'}
              />
              {renderActionMenu(isActive)}
            </View>
          </View>
        </Surface>
      </TouchableOpacity>
    );
  }

  if (tracker.type === 'counter') {
    const hasGoal = tracker.goal > 0;
    const progress = hasGoal ? Math.min(1, counterTotal / tracker.goal) : 0;
    const goalMet = hasGoal && counterTotal >= tracker.goal;

    const submitCustom = () => {
      const n = parseFloat(customAmount);
      if (!Number.isFinite(n) || n <= 0) return;
      triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
      onAddLog(String(n), tracker.type);
      setCustomAmount('');
      setCustomOpen(false);
    };

    return (
      <TouchableOpacity
        onLongPress={handleLongPress}
        activeOpacity={1}
        style={fillHeight ? styles.fillHeight : undefined}
      >
        <Surface style={[styles.card, fillHeight && styles.fillHeight]} elevation={1}>
          <View style={styles.row}>
            <MaterialCommunityIcons
              name={tracker.icon as any}
              size={30}
              color={tracker.color}
            />
            <View style={styles.headerInfo}>
              <Text style={styles.title} numberOfLines={1}>
                {tracker.name}
              </Text>
              <Text style={styles.subtitle}>
                {goalMet ? (
                  <Text style={{ color: '#4CAF50', fontWeight: '700' }}>
                    ✓ Goal reached
                  </Text>
                ) : hasGoal ? (
                  `Goal ${counterTotal}/${tracker.goal}`
                ) : (
                  'Daily Tally'
                )}
                {currentStreak > 0 ? ` · 🔥 ${currentStreak}d streak` : ''}
              </Text>
            </View>
            {renderActionMenu()}
          </View>

          {hasGoal && (
            <View style={styles.goalTrack}>
              <View
                style={[
                  styles.goalFill,
                  {
                    width: `${Math.round(progress * 100)}%`,
                    backgroundColor: tracker.color,
                  },
                ]}
              />
            </View>
          )}

          <View style={styles.counterControlsRow}>
            <View style={styles.counterStepGroup}>
              <IconButton
                icon="minus-circle-outline"
                size={28}
                iconColor="#BBBBBB"
                onPress={() => {
                  triggerHaptic();
                  onRemoveLastLog();
                }}
                disabled={logs.length === 0}
                style={{ margin: 0 }}
              />
              <View
                style={[styles.tallyDisplay, { backgroundColor: `${tracker.color}22` }]}
              >
                <Text style={[styles.tallyNumber, { color: tracker.color }]}>
                  {counterTotal}
                </Text>
              </View>
              <IconButton
                icon="plus-circle"
                size={34}
                iconColor={tracker.color}
                onPress={() => {
                  triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
                  onAddLog('1', tracker.type);
                }}
                style={{ margin: 0 }}
              />
            </View>

            <View style={styles.quickAddGroup}>
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic(Haptics.ImpactFeedbackStyle.Medium);
                  onAddLog('5', tracker.type);
                }}
                style={styles.quickChip}
              >
                <Text style={styles.quickChipText}>+5</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setCustomOpen((prev) => !prev)}
                style={styles.quickChip}
              >
                <Text style={styles.quickChipText}>+ Custom</Text>
              </TouchableOpacity>
            </View>
          </View>

          {customOpen && (
            <View style={styles.customRow}>
              <TextInput
                value={customAmount}
                onChangeText={setCustomAmount}
                placeholder="Amount (e.g. 15)"
                placeholderTextColor="#666"
                keyboardType="decimal-pad"
                returnKeyType="done"
                onSubmitEditing={submitCustom}
                autoFocus
                style={styles.customInput}
              />
              <TouchableOpacity
                onPress={submitCustom}
                style={[styles.customAddBtn, { backgroundColor: tracker.color }]}
              >
                <Text style={styles.customAddText}>Add</Text>
              </TouchableOpacity>
            </View>
          )}
        </Surface>
      </TouchableOpacity>
    );
  }

  if (tracker.type === 'scalar') {
    const isLogged = logs.length > 0;
    const hasGoal = tracker.goal > 0;
    const goalMet = isLogged && hasGoal && localValue >= tracker.goal;

    const commitScalar = (val: number) => {
      setLocalValue(val);
      Haptics.selectionAsync();
      onAddLog(String(val), tracker.type);
    };

    return (
      <TouchableOpacity
        onLongPress={handleLongPress}
        activeOpacity={1}
        style={fillHeight ? styles.fillHeight : undefined}
      >
        <Surface style={[styles.card, fillHeight && styles.fillHeight]} elevation={1}>
          <View style={styles.row}>
            <MaterialCommunityIcons
              name={tracker.icon as any}
              size={30}
              color={tracker.color}
            />
            <View style={styles.headerInfo}>
              <Text style={styles.title} numberOfLines={1}>
                {tracker.name}
              </Text>
              <Text style={styles.subtitle}>
                {isLogged ? (
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                    {localValue}/10
                  </Text>
                ) : (
                  'Tap 1–10 to log'
                )}
                {hasGoal ? (
                  <Text style={{ color: goalMet ? '#4CAF50' : 'rgba(255,255,255,0.58)' }}>
                    {` · Target ${tracker.goal}+`}
                  </Text>
                ) : null}
                {currentStreak > 0 ? ` · 🔥 ${currentStreak}d streak` : ''}
              </Text>
            </View>
            {isLogged && (
              <TouchableOpacity
                onPress={() => {
                  triggerHaptic();
                  onClearDayLogs();
                }}
                style={styles.clearBtn}
              >
                <MaterialCommunityIcons name="restore" size={14} color="#888" />
                <Text style={styles.clearBtnText}>Clear</Text>
              </TouchableOpacity>
            )}
            {renderActionMenu()}
          </View>

          {/* 1–10 Quick-Tap Strip */}
          <View style={styles.scalarGrid}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => {
              const active = isLogged && localValue === n;
              return (
                <TouchableOpacity
                  key={n}
                  onPress={() => commitScalar(n)}
                  style={[
                    styles.scalarPill,
                    active
                      ? { backgroundColor: tracker.color, borderColor: tracker.color }
                      : undefined,
                  ]}
                >
                  <Text style={[styles.scalarPillText, active && { color: '#FFFFFF' }]}>
                    {n}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Slider
            style={{ width: '100%', height: 36, marginTop: 6 }}
            minimumValue={1}
            maximumValue={10}
            step={1}
            value={localValue}
            onValueChange={setLocalValue}
            onSlidingComplete={commitScalar}
            minimumTrackTintColor={tracker.color}
            maximumTrackTintColor="#2E2E2E"
            thumbTintColor={tracker.color}
          />
        </Surface>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onLongPress={handleLongPress}
      activeOpacity={1}
      style={fillHeight ? styles.fillHeight : undefined}
    >
      <Surface style={[styles.card, fillHeight && styles.fillHeight]} elevation={1}>
        <View style={styles.row}>
          <TouchableOpacity onPress={onOpenJournal} style={styles.journalBody}>
            <MaterialCommunityIcons
              name={tracker.icon as any}
              size={30}
              color={tracker.color}
            />
            <View style={styles.headerInfo}>
              <Text style={styles.title} numberOfLines={1}>
                {tracker.name}
              </Text>
              <Text style={styles.subtitle} numberOfLines={1}>
                {journalPreview || 'Write entry...'}
              </Text>
              {(journalWords > 0 || currentStreak > 0) && (
                <Text style={styles.metaText}>
                  {journalWords > 0 ? `${journalWords} words` : ''}
                  {journalWords > 0 && currentStreak > 0 ? ' · ' : ''}
                  {currentStreak > 0 ? `🔥 ${currentStreak}d streak` : ''}
                </Text>
              )}
            </View>
          </TouchableOpacity>
          <IconButton
            icon="pencil-outline"
            iconColor="#BBB"
            size={20}
            onPress={onOpenJournal}
          />
          {renderActionMenu()}
        </View>
      </Surface>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    backgroundColor: '#1E1E1E',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  fillHeight: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  journalBody: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  headerInfo: { marginLeft: 14, flex: 1 },
  title: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  subtitle: { fontSize: 12, color: 'rgba(255,255,255,0.58)', marginTop: 2 },
  metaText: { fontSize: 11, color: '#888888', marginTop: 4 },
  rightActions: { flexDirection: 'row', alignItems: 'center' },
  menuButton: { margin: 0, marginRight: -6 },
  menuContent: { backgroundColor: '#242424', borderRadius: 12 },
  menuItemText: { color: '#FFFFFF', fontSize: 14 },
  goalTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: '#2A2A2A',
    overflow: 'hidden',
    marginTop: 12,
  },
  goalFill: { height: '100%', borderRadius: 999 },
  counterControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    gap: 8,
  },
  counterStepGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tallyDisplay: {
    minWidth: 68,
    height: 46,
    paddingHorizontal: 12,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tallyNumber: { fontSize: 24, fontWeight: '800' },
  quickAddGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  quickChip: {
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#252525',
    borderWidth: 1,
    borderColor: '#333333',
  },
  quickChipText: { fontSize: 12, fontWeight: '700', color: '#DDDDDD' },
  customRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  customInput: {
    flex: 1,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#121212',
    borderWidth: 1,
    borderColor: '#333333',
    paddingHorizontal: 12,
    color: '#FFFFFF',
    fontSize: 13,
  },
  customAddBtn: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  customAddText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
  clearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 8,
  },
  clearBtnText: { fontSize: 12, color: '#888888', fontWeight: '600' },
  scalarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  scalarPill: {
    flexBasis: '18%',
    flexGrow: 1,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#161616',
    borderWidth: 1,
    borderColor: '#2E2E2E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scalarPillText: { fontSize: 12, fontWeight: '700', color: '#B0B0B0' },
});
