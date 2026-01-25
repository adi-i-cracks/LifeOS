import React, { useState, useCallback, useEffect } from 'react';
import { StyleSheet, View, ScrollView, Dimensions } from 'react-native';
import { Text, ActivityIndicator, Card, Surface, IconButton, Divider, useTheme, Button } from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import { useFocusEffect } from 'expo-router';
import { calculateCorrelations, CorrelationResult } from '@/services/analysis';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { format, subDays } from 'date-fns';

export default function InsightsScreen() {
  const { db, isLoading: dbLoading } = useDatabase();
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [correlations, setCorrelations] = useState<CorrelationResult[]>([]);
  const [summary, setSummary] = useState<string>('');

  const loadInsights = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const results = await calculateCorrelations(db);
      setCorrelations(results);
      
      // Heuristic summary
      if (results.length > 0) {
        const top = results[0];
        const type = top.coefficient > 0 ? 'positively' : 'negatively';
        setSummary(`Analysis complete. Your most significant pattern is between ${top.trackerA.name} and ${top.trackerB.name}, which are ${type} linked.`);
      } else {
        setSummary("Track more data to discover patterns. We need at least 5 days of overlapping logs for statistical analysis.");
      }
    } catch (error) {
      console.error("Error loading insights:", error);
    } finally {
      setLoading(false);
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      loadInsights();
    }, [loadInsights])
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
        <Text variant="displaySmall" style={styles.title}>Insights</Text>
        <Text variant="bodyLarge" style={styles.subtitle}>Discover hidden connections in your daily data.</Text>
      </View>

      <Surface style={styles.summaryCard} elevation={2}>
        <View style={styles.summaryHeader}>
          <MaterialCommunityIcons name="brain" size={24} color={theme.colors.primary} />
          <Text variant="titleMedium" style={styles.summaryTitle}>Weekly Intelligence</Text>
        </View>
        <Text variant="bodyMedium" style={styles.summaryText}>
          {summary}
        </Text>
      </Surface>

      <Text variant="titleLarge" style={styles.sectionTitle}>Top Patterns</Text>
      
      {correlations.length > 0 ? (
        correlations.map((corr, index) => (
          <PatternCard key={index} correlation={corr} />
        ))
      ) : (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="connection" size={60} color="#333" />
          <Text style={styles.emptyText}>Keep logging to unlock deep patterns. We look for correlations between different areas of your life.</Text>
        </View>
      )}

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function PatternCard({ correlation }: { correlation: CorrelationResult }) {
  const isPositive = correlation.coefficient > 0;
  const strength = Math.abs(correlation.coefficient);
  const strengthText = strength > 0.7 ? 'Strong' : 'Moderate';
  
  return (
    <Card style={styles.patternCard}>
      <Card.Content>
        <View style={styles.patternHeader}>
          <View style={styles.iconPair}>
             <Surface style={[styles.iconSurface, { backgroundColor: correlation.trackerA.color + '20' }]}>
                <MaterialCommunityIcons name={correlation.trackerA.icon as any} size={24} color={correlation.trackerA.color} />
             </Surface>
             <MaterialCommunityIcons name="link-variant" size={20} color="#555" style={{ marginHorizontal: 8 }} />
             <Surface style={[styles.iconSurface, { backgroundColor: correlation.trackerB.color + '20' }]}>
                <MaterialCommunityIcons name={correlation.trackerB.icon as any} size={24} color={correlation.trackerB.color} />
             </Surface>
          </View>
          <View style={[styles.badge, { backgroundColor: isPositive ? '#1B5E20' : '#B71C1C' }]}>
            <Text style={styles.badgeText}>{strengthText} {isPositive ? 'Positive' : 'Negative'}</Text>
          </View>
        </View>

        <Text variant="titleLarge" style={styles.patternTitle}>
          {correlation.trackerA.name} & {correlation.trackerB.name}
        </Text>
        
        <Text variant="bodyMedium" style={styles.patternDescription}>
          {isPositive 
            ? `There is a ${strengthText.toLowerCase()} correlation between these two. When one increases, the other usually follows.`
            : `These two show an inverse relationship. When one is high, the other tends to be lower.`}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#121212' },
  header: { marginBottom: 24, marginTop: 20 },
  title: { fontWeight: 'bold', color: '#FFF' },
  subtitle: { color: '#888', marginTop: 4 },
  summaryCard: { padding: 20, borderRadius: 24, backgroundColor: '#1E1E1E', marginBottom: 32 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  summaryTitle: { marginLeft: 10, fontWeight: 'bold', color: '#FFF' },
  summaryText: { color: '#CCC', lineHeight: 22 },
  sectionTitle: { marginBottom: 16, fontWeight: 'bold', color: '#FFF', marginLeft: 4 },
  patternCard: { marginBottom: 16, borderRadius: 24, backgroundColor: '#1E1E1E' },
  patternHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  iconPair: { flexDirection: 'row', alignItems: 'center' },
  iconSurface: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  badge: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
  badgeText: { color: '#FFF', fontSize: 12, fontWeight: 'bold' },
  patternTitle: { fontWeight: 'bold', color: '#FFF', marginBottom: 8 },
  patternDescription: { color: '#888', lineHeight: 20 },
  emptyState: { alignItems: 'center', marginTop: 40, paddingHorizontal: 40 },
  emptyText: { color: '#555', textAlign: 'center', marginTop: 16, lineHeight: 22 }
});
