import React from 'react';
import { Tabs, useRouter } from 'expo-router';
import {
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BottomTabBar, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { HapticTab } from '@/components/haptic-tab';
import { Fonts } from '@/constants/theme';

function WebTabBar(props: BottomTabBarProps) {
  const { state, descriptors, navigation } = props;
  const router = useRouter();
  const { width } = useWindowDimensions();

  if (width < 768) return <BottomTabBar {...props} />;

  return (
    <View style={styles.webHeaderOuter}>
      <View style={styles.webHeader}>
        <Text style={styles.brand}>LifeOS</Text>
        <View style={styles.webLinks}>
          {state.routes.map((route, index) => {
            const { options } = descriptors[route.key];
            const label = options.title ?? route.name;
            const focused = state.index === index;
            const icon = options.tabBarIcon?.({
              focused,
              color: focused ? '#F5F3FA' : '#92909A',
              size: 15,
            });

            return (
              <TouchableOpacity
                key={route.key}
                accessibilityRole="tab"
                accessibilityState={focused ? { selected: true } : {}}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigation.navigate(route.name, route.params);
                  }
                }}
                style={[styles.webLink, focused && styles.webLinkActive]}
              >
                {icon}
                <Text style={[styles.webLinkText, focused && styles.webLinkTextActive]}>
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        <TouchableOpacity
          onPress={() => router.push('/trackers/create')}
          style={styles.newTrackerButton}
          accessibilityRole="button"
        >
          <MaterialCommunityIcons name="plus" size={16} color="#FFFFFF" />
          <Text style={styles.newTrackerText}>New Tracker</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export default function TabLayout() {
  const { width } = useWindowDimensions();
  const compactWeb = Platform.OS === 'web' && width < 768;
  const desktopWeb = Platform.OS === 'web' && !compactWeb;
  const activeColor = '#BB86FC';
  const inactiveColor = '#888888';
  const backgroundColor = '#121212';

  return (
    <Tabs
      tabBar={Platform.OS === 'web' ? (props) => <WebTabBar {...props} /> : undefined}
      screenOptions={{
        tabBarPosition: desktopWeb ? 'top' : 'bottom',
        tabBarActiveTintColor: activeColor,
        tabBarInactiveTintColor: inactiveColor,
        headerShown: Platform.OS !== 'web' || compactWeb,
        headerStyle: {
          backgroundColor,
          borderBottomColor: '#242424',
          borderBottomWidth: 1,
        },
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
          fontFamily: Fonts.rounded,
          color: '#FFFFFF',
        },
        tabBarLabelStyle: { fontFamily: Fonts.rounded },
        headerTintColor: '#FFFFFF',
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor,
          borderTopColor: '#242424',
          borderTopWidth: 1,
          ...Platform.select({
            ios: { position: 'absolute' },
            default: {},
          }),
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Trackers',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="view-dashboard" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'History',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="history" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="stats"
        options={{
          title: 'Stats',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-bar" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="insights"
        options={{
          title: 'Insights',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="brain" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cog" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  webHeaderOuter: {
    width: '100%',
    alignItems: 'center',
    backgroundColor: '#121212',
    borderBottomWidth: 1,
    borderBottomColor: '#292929',
  },
  webHeader: {
    width: '100%',
    maxWidth: 1000,
    minHeight: 64,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 24,
  },
  brand: { color: '#F5F3FA', fontSize: 18, fontWeight: '800', fontFamily: Fonts.rounded },
  webLinks: { flexDirection: 'row', alignItems: 'center', gap: 4, flex: 1 },
  webLink: {
    minHeight: 42,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  webLinkActive: { borderBottomColor: '#BB86FC' },
  webLinkText: { color: '#92909A', fontSize: 13, fontFamily: Fonts.rounded },
  webLinkTextActive: { color: '#F5F3FA', fontWeight: '700' },
  newTrackerButton: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#7436A8',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  newTrackerText: { color: '#FFFFFF', fontWeight: '700', fontSize: 12 },
});
