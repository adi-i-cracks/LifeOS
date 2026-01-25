import React from 'react';
import { StyleSheet, View, ScrollView, Alert } from 'react-native';
import { Text, List, Surface, Divider, useTheme, IconButton } from 'react-native-paper';
import { useDatabase } from '@/context/DatabaseContext';
import { exportData, importData, clearAllData } from '@/services/database';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export default function SettingsScreen() {
  const { db } = useDatabase();
  const theme = useTheme();

  const handleExport = async () => {
    if (!db) return;
    await exportData(db);
  };

  const handleImport = async () => {
    if (!db) return;
    await importData(db);
  };

  const handleClearData = async () => {
    if (!db) return;
    await clearAllData(db);
  };

  return (
    <ScrollView style={[styles.container, { backgroundColor: '#121212' }]}>
      <View style={styles.header}>
        <Text variant="displaySmall" style={styles.title}>Settings</Text>
      </View>

      <View style={styles.section}>
        <Text variant="labelLarge" style={styles.sectionLabel}>DATA MANAGEMENT</Text>
        <Surface style={styles.card} elevation={1}>
          <List.Item
            title="Export Data"
            description="Backup your trackers and logs to a JSON file"
            left={props => <List.Icon {...props} icon="download" />}
            onPress={handleExport}
            right={props => <List.Icon {...props} icon="chevron-right" />}
          />
          <Divider />
          <List.Item
            title="Import Data"
            description="Restore your data from a backup file"
            left={props => <List.Icon {...props} icon="upload" />}
            onPress={handleImport}
            right={props => <List.Icon {...props} icon="chevron-right" />}
          />
          <Divider />
          <List.Item
            title="Clear All Data"
            titleStyle={{ color: theme.colors.error }}
            description="Permanently delete all trackers and logs"
            left={props => <List.Icon {...props} icon="delete" color={theme.colors.error} />}
            onPress={handleClearData}
          />
        </Surface>
      </View>

      <View style={styles.section}>
        <Text variant="labelLarge" style={styles.sectionLabel}>APP</Text>
        <Surface style={styles.card} elevation={1}>
          <List.Item
            title="Shortcuts / NFC Setup"
            description="Automate logging with NFC tags (Coming Soon)"
            left={props => <List.Icon {...props} icon="link-variant" />}
            onPress={() => Alert.alert('Coming Soon', 'NFC automation will be available in a future update.')}
          />
          <Divider />
          <List.Item
            title="Version"
            description="1.0.0"
            left={props => <List.Icon {...props} icon="information" />}
          />
        </Surface>
      </View>

      <View style={styles.footer}>
        <MaterialCommunityIcons name="heart" size={16} color={theme.colors.primary} />
        <Text variant="bodySmall" style={styles.footerText}>Built for privacy and performance</Text>
      </View>
      
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16 },
  header: { marginBottom: 24, marginTop: 20 },
  title: { fontWeight: 'bold', color: '#FFF' },
  section: { marginBottom: 24 },
  sectionLabel: { color: '#888', marginBottom: 8, marginLeft: 4, letterSpacing: 1 },
  card: { borderRadius: 16, backgroundColor: '#1E1E1E', overflow: 'hidden' },
  footer: { alignItems: 'center', marginTop: 20, flexDirection: 'row', justifyContent: 'center' },
  footerText: { color: '#555', marginLeft: 8 }
});
