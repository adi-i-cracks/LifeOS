import React, { useCallback, useEffect, useState } from 'react';
import {
  StyleSheet,
  FlatList,
  TouchableOpacity,
  View,
  Alert,
  ToastAndroid,
  Platform,
} from 'react-native';
import { useDatabase } from '../context/DatabaseContext';
import { getTrackers, Tracker } from '../services/database';
import { ThemedText } from '../components/themed-text';
import { ThemedView } from '../components/themed-view';
import * as Clipboard from 'expo-clipboard';
import { IconSymbol } from '../components/ui/icon-symbol';
import { Colors } from '../constants/theme';
import { useColorScheme } from '../hooks/use-color-scheme';

export default function ShortcutsScreen() {
  const { db } = useDatabase();
  const [trackers, setTrackers] = useState<Tracker[]>([]);
  const colorScheme = useColorScheme() ?? 'light';

  const loadTrackers = useCallback(async () => {
    if (!db) return;
    const data = await getTrackers(db);
    setTrackers(data);
  }, [db]);

  useEffect(() => {
    loadTrackers();
  }, [loadTrackers]);

  const copyToClipboard = async (url: string) => {
    await Clipboard.setStringAsync(url);
    if (Platform.OS === 'android') {
      ToastAndroid.show('Link Copied!', ToastAndroid.SHORT);
    } else {
      Alert.alert(
        'Link Copied!',
        'Write this to an NFC tag using an app like "NFC Tools", or use it in a Widget.',
      );
    }
  };

  const renderTrackerItem = ({ item }: { item: Tracker }) => {
    let url = '';
    let buttonLabel = '';

    if (item.type === 'counter' || item.type === 'boolean') {
      url = `lifeos://log?tracker_id=${item.id}&value=1`;
      buttonLabel = 'Copy Link (+1)';
    } else if (item.type === 'scalar') {
      url = `lifeos://log?tracker_id=${item.id}&value=5`;
      buttonLabel = 'Copy Link (5/10)';
    } else {
      // Default fallback for other types
      url = `lifeos://log?tracker_id=${item.id}&value=1`;
      buttonLabel = 'Copy Link';
    }

    return (
      <View
        style={[
          styles.card,
          { borderBottomColor: colorScheme === 'dark' ? '#333' : '#ccc' },
        ]}
      >
        <View style={styles.trackerInfo}>
          <IconSymbol name={item.icon as any} size={24} color={item.color} />
          <ThemedText style={styles.trackerName}>{item.name}</ThemedText>
        </View>
        <TouchableOpacity
          style={[styles.copyButton, { backgroundColor: item.color }]}
          onPress={() => copyToClipboard(url)}
        >
          <ThemedText style={styles.copyButtonText}>{buttonLabel}</ThemedText>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <ThemedView style={styles.container}>
      <FlatList
        data={trackers}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderTrackerItem}
        ListHeaderComponent={
          <View style={styles.header}>
            <ThemedText type="title">Shortcuts / NFC Setup</ThemedText>
            <View
              style={[
                styles.helpBox,
                {
                  backgroundColor:
                    colorScheme === 'dark' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
                },
              ]}
            >
              <ThemedText style={styles.helpText}>
                Use an app like &apos;NFC Tools&apos; to write these links to a tag, or
                paste them into a Widget.
              </ThemedText>
            </View>
          </View>
        }
        contentContainerStyle={styles.listContent}
      />
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  listContent: {
    padding: 20,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 24,
  },
  helpBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 8,
    borderLeftWidth: 4,
    borderLeftColor: Colors.light.tint,
  },
  helpText: {
    fontSize: 14,
    opacity: 0.8,
    lineHeight: 20,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  trackerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  trackerName: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 12,
  },
  copyButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginLeft: 12,
  },
  copyButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
});
