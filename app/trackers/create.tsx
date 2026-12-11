import React, { useState, useEffect } from 'react';
import { StyleSheet, View, ScrollView, TouchableOpacity, Alert } from 'react-native';
import { TextInput, Button, Text, useTheme, Surface } from 'react-native-paper';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDatabase } from '@/context/DatabaseContext';
import {
  addTracker,
  updateTracker,
  checkTrackerExists,
  TrackerType,
  getTrackerById,
} from '@/services/database';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { POPULAR_ICONS, TRACKER_COLORS } from '@/constants/trackers';

const TYPES: { label: string; value: TrackerType; icon: string }[] = [
  { label: 'Boolean', value: 'boolean', icon: 'check-circle' },
  { label: '1-10 Scale', value: 'scalar', icon: 'gauge' },
  { label: 'Counter', value: 'counter', icon: 'plus-box' },
  { label: 'Journal', value: 'text', icon: 'book-open-variant' },
];

export default function CreateTrackerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams(); // Get tracker ID if in Edit mode
  const { db } = useDatabase();
  const theme = useTheme();

  const [name, setName] = useState('');
  const [type, setType] = useState<TrackerType>('boolean');
  const [color, setColor] = useState<string>(TRACKER_COLORS[0]);
  const [icon, setIcon] = useState<string>(POPULAR_ICONS[0]);
  const [goal, setGoal] = useState('');
  const [isEditMode, setIsEditMode] = useState(false);

  useEffect(() => {
    if (id && db) {
      setIsEditMode(true);
      const loadTracker = async () => {
        const tracker = await getTrackerById(db, parseInt(id as string));
        if (tracker) {
          setName(tracker.name);
          setType(tracker.type);
          setColor(tracker.color);
          setIcon(tracker.icon);
          setGoal(tracker.goal > 0 ? String(tracker.goal) : '');
        }
      };
      loadTracker();
    }
  }, [id, db]);

  const handleSave = async () => {
    const cleanName = name.trim();
    if (!db || !cleanName) return;

    // Duplication Check
    const exists = await checkTrackerExists(
      db,
      cleanName,
      isEditMode ? parseInt(id as string) : undefined,
    );
    if (exists) {
      Alert.alert(
        'Duplicate Name',
        `A tracker named "${cleanName}" already exists. Please choose a unique name.`,
      );
      return;
    }

    const parsedGoal = goal.trim() ? Math.max(0, parseFloat(goal) || 0) : 0;

    try {
      if (isEditMode) {
        await updateTracker(db, parseInt(id as string), {
          name: cleanName,
          type,
          color,
          icon,
          goal: parsedGoal,
        });
      } else {
        await addTracker(db, { name: cleanName, type, color, icon, goal: parsedGoal });
      }
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    } catch (error) {
      console.error('Failed to save tracker', error);
    }
  };

  const triggerHaptic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const isFormValid = name.trim().length > 0;

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Surface style={styles.surface} elevation={1}>
        <TextInput
          label="Tracker Name"
          value={name}
          onChangeText={setName}
          mode="outlined"
          style={styles.input}
          placeholder="e.g. Morning Meditation"
          outlineColor={color}
          activeOutlineColor={color}
        />

        <Text style={styles.label}>Type {isEditMode && '(Locked)'}</Text>
        <View style={styles.typeGrid}>
          {TYPES.map((t) => (
            <TouchableOpacity
              key={t.value}
              disabled={isEditMode} // Disable type change during edit
              style={[
                styles.typeCard,
                type === t.value && { borderColor: color, backgroundColor: color + '15' },
                isEditMode && { opacity: 0.5 },
              ]}
              onPress={() => {
                triggerHaptic();
                setType(t.value);
              }}
            >
              <MaterialCommunityIcons
                name={t.icon as any}
                size={24}
                color={type === t.value ? color : theme.colors.onSurfaceVariant}
              />
              <Text
                style={[
                  styles.typeLabel,
                  type === t.value && { color: color, fontWeight: 'bold' },
                ]}
              >
                {t.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {(type === 'counter' || type === 'scalar') && (
          <TextInput
            label={
              type === 'counter'
                ? 'Daily Goal (optional, e.g. 8)'
                : 'Target Rating (optional, 1-10)'
            }
            value={goal}
            onChangeText={setGoal}
            keyboardType="numeric"
            mode="outlined"
            style={styles.input}
            placeholder={type === 'counter' ? 'e.g. 8' : 'e.g. 7'}
            outlineColor={color}
            activeOutlineColor={color}
          />
        )}

        <Text style={styles.label}>Color</Text>
        <View style={styles.colorGrid}>
          {TRACKER_COLORS.map((c) => (
            <TouchableOpacity
              key={c}
              style={[
                styles.colorCircle,
                { backgroundColor: c },
                color === c && styles.selectedCircle,
              ]}
              onPress={() => {
                triggerHaptic();
                setColor(c);
              }}
            />
          ))}
        </View>

        <Text style={styles.label}>Icon</Text>
        <View style={styles.iconGrid}>
          {POPULAR_ICONS.map((i) => (
            <TouchableOpacity
              key={i}
              style={[
                styles.iconBox,
                icon === i && { backgroundColor: color, borderColor: color },
              ]}
              onPress={() => {
                triggerHaptic();
                setIcon(i);
              }}
            >
              <MaterialCommunityIcons
                name={i as any}
                size={24}
                color={icon === i ? '#fff' : theme.colors.onSurfaceVariant}
              />
            </TouchableOpacity>
          ))}
        </View>

        <Button
          mode="contained"
          onPress={handleSave}
          style={[styles.saveButton, isFormValid && { backgroundColor: color }]}
          contentStyle={{ height: 50 }}
          disabled={!isFormValid}
          labelStyle={{ fontWeight: 'bold' }}
        >
          {isEditMode ? 'Save Changes' : 'Create Tracker'}
        </Button>
      </Surface>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  surface: { margin: 16, padding: 16, borderRadius: 16, marginBottom: 40 },
  input: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: 'bold', marginBottom: 12, opacity: 0.7 },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 },
  typeCard: {
    flex: 1,
    minWidth: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'transparent',
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  typeLabel: { marginLeft: 12, fontSize: 14 },
  colorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 24,
    justifyContent: 'center',
  },
  colorCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  selectedCircle: {
    borderColor: '#fff',
    transform: [{ scale: 1.1 }],
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 2,
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 32,
    justifyContent: 'center',
  },
  iconBox: {
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  saveButton: { marginTop: 10, borderRadius: 12 },
});
