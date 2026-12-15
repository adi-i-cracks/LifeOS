import React, { useState, useCallback } from 'react';
import { StyleSheet, View, ScrollView } from 'react-native';
import { Text, ActivityIndicator, Card, Surface, useTheme } from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import { useFocusEffect } from 'expo-router';
import {
  calculateCorrelations,
  Insight,
  getOrbState,
  OrbState,
  generateWeeklyStory,
} from '@/services/analysis';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { SoulOrb } from '@/components/SoulOrb';

export default function InsightsScreen() {
  const { db, isLoading: dbLoading } = useDatabase();
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [insights, setInsights] = useState<Insight[]>([]);
  const [orbState, setOrbState] = useState<OrbState | null>(null);
  const [summary, setSummary] = useState<string>('');

  const loadInsights = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const [results, orb, story] = await Promise.all([
        calculateCorrelations(db),
        getOrbState(db),
        generateWeeklyStory(db),
      ]);

      setInsights(results);
      setOrbState(orb);
      setSummary(story);
    } catch (error) {
      console.error('Error loading insights:', error);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadInsights();
    }, [loadInsights]),
  );

  if (dbLoading || loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
        <Text style={{ marginTop: 10, color: '#888' }}>Calculating Patterns...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={[styles.container, { backgroundColor: '#121212' }]}>
      <View style={styles.header}>
        <Text variant="bodyLarge" style={styles.subtitle}>
          Discover hidden connections in your daily data.
        </Text>
      </View>

      {orbState && (
        <Surface style={styles.orbCard} elevation={0}>
          <View style={styles.orbContainer}>
            <SoulOrb moodColor={orbState.moodColor} pulseSpeed={orbState.pulseSpeed} />
            <Text
              variant="titleMedium"
              style={[styles.orbLabel, { color: orbState.moodColor }]}
            >
              Current State: {orbState.label}
            </Text>
          </View>
        </Surface>
      )}

      <Surface style={styles.summaryCard} elevation={2}>
        <View style={styles.summaryHeader}>
          <MaterialCommunityIcons name="brain" size={24} color={theme.colors.primary} />
          <Text variant="titleMedium" style={styles.summaryTitle}>
            LifeOS Intelligence
          </Text>
        </View>
        <Text variant="bodyMedium" style={styles.summaryText}>
          {summary}
        </Text>
      </Surface>

      <Text variant="titleLarge" style={styles.sectionTitle}>
        Correlations
      </Text>

      {insights.length > 0 ? (
        insights.map((insight, index) => <PatternCard key={index} insight={insight} />)
      ) : (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="connection" size={60} color="#333" />
          <Text style={styles.emptyText}>
            Keep logging to unlock deep patterns. We look for correlations between
            different areas of your life.
          </Text>
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function PatternCard({ insight }: { insight: Insight }) {
  const isPositive = insight.type === 'Positive';
  const strength = Math.abs(insight.score);
  const strengthText = strength > 0.8 ? 'Strong' : 'Moderate';

  return (
    <Card style={styles.patternCard}>
      <Card.Content>
        <View style={styles.patternHeader}>
          <View style={styles.iconPair}>
            <Surface
              style={[
                styles.iconSurface,
                { backgroundColor: insight.trackerA.color + '20' },
              ]}
            >
              <MaterialCommunityIcons
                name={insight.trackerA.icon as any}
                size={24}
                color={insight.trackerA.color}
              />
            </Surface>
            <MaterialCommunityIcons
              name="arrow-right-thick"
              size={20}
              color="#555"
              style={{ marginHorizontal: 8 }}
            />
            <Surface
              style={[
                styles.iconSurface,
                { backgroundColor: insight.trackerB.color + '20' },
              ]}
            >
              <MaterialCommunityIcons
                name={insight.trackerB.icon as any}
                size={24}
                color={insight.trackerB.color}
              />
            </Surface>
          </View>
          <View style={styles.badgeContainer}>
            {insight.lag === 1 && (
              <View style={[styles.badge, { backgroundColor: '#6200EE' }]}>
                <Text style={styles.badgeText}>⏳ Delayed Effect</Text>
              </View>
            )}
            <View
              style={[
                styles.badge,
                { backgroundColor: isPositive ? '#1B5E20' : '#B71C1C' },
              ]}
            >
              <Text style={styles.badgeText}>
                {strengthText} {insight.type}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.titleContainer}>
          <Text variant="titleLarge" style={styles.patternTitle}>
            {insight.trackerA.name} & {insight.trackerB.name}
          </Text>
          {insight.trackerA.type === 'text' && (
            <View style={styles.typeBadge}>
              <Text style={styles.typeBadgeText}>📝 Word Count</Text>
            </View>
          )}
        </View>

        <Text variant="bodyMedium" style={styles.patternDescription}>
          {insight.description}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#121212',
  },
  header: { marginBottom: 18, marginTop: 8 },
  subtitle: { color: '#888', marginTop: 4 },
  orbCard: {
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1E1E1E',
    marginBottom: 24,
    overflow: 'hidden',
  },
  orbContainer: { alignItems: 'center', paddingHorizontal: 16, paddingBottom: 20 },
  orbLabel: {
    marginTop: -20,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  summaryCard: {
    padding: 20,
    borderRadius: 24,
    backgroundColor: '#1E1E1E',
    marginBottom: 32,
  },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  summaryTitle: { marginLeft: 10, fontWeight: 'bold', color: '#FFF' },
  summaryText: { color: '#CCC', lineHeight: 22 },
  sectionTitle: { marginBottom: 16, fontWeight: 'bold', color: '#FFF', marginLeft: 4 },
  patternCard: {
    marginBottom: 16,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    backgroundColor: '#1E1E1E',
  },
  patternHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconPair: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 },
  iconSurface: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  badgeContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    maxWidth: '60%',
  },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  badgeText: { color: '#FFF', fontSize: 10, fontWeight: 'bold' },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    flexWrap: 'wrap',
  },
  patternTitle: { fontWeight: 'bold', color: '#FFF', marginRight: 8 },
  typeBadge: {
    backgroundColor: '#333',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  typeBadgeText: { color: '#AAA', fontSize: 10 },
  patternDescription: { color: '#888', lineHeight: 20 },
  emptyState: { alignItems: 'center', marginTop: 40, paddingHorizontal: 40 },
  emptyText: { color: '#B8B4C2', textAlign: 'center', marginTop: 16, lineHeight: 22 },
});
