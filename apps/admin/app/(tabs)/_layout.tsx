import { useEffect } from 'react';
import { Tabs } from 'expo-router';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { Briefcase, IndianRupee, Radio, User } from 'lucide-react-native';
import { useTheme } from '@ub/ui';
import { useCrewProfile, useMyJobs } from '../../hooks/useStaff';
import { pingLocation } from '../../services/staff.service';

const IN_FLIGHT_STATES = new Set(['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'ACTIVE']);
const BASE_TAB_BAR_HEIGHT = 58;

export default function StaffTabsLayout() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { data: profile } = useCrewProfile();
  const { data: jobs } = useMyJobs();

  const hasActiveJob = Boolean(jobs?.some((j) => IN_FLIGHT_STATES.has(j.state)));
  const shouldPing = Boolean(profile?.isOnDuty || hasActiveJob);

  useEffect(() => {
    if (!shouldPing) return;
    let cancelled = false;

    const sendPing = async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted' || cancelled) return;
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        if (!cancelled) {
          await pingLocation(pos.coords.latitude, pos.coords.longitude);
        }
      } catch {
        // Non-fatal: next interval retries
      }
    };

    sendPing();
    const timer = setInterval(sendPing, 30_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [shouldPing]);

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.inkMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: 6,
          ...(Platform.OS === 'android'
            ? {
                height: BASE_TAB_BAR_HEIGHT + insets.bottom,
                paddingBottom: Math.max(insets.bottom, 8),
              }
            : null),
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'New Jobs',
          tabBarIcon: ({ color, size }) => <Radio size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="jobs"
        options={{
          title: 'My Jobs',
          tabBarIcon: ({ color, size }) => <Briefcase size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="earnings"
        options={{
          title: 'Earnings',
          tabBarIcon: ({ color, size }) => <IndianRupee size={size} color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size }) => <User size={size} color={color} />,
        }}
      />
    </Tabs>
  );
}
