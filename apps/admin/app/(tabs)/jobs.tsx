import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronRight, Clock, MapPin, Navigation } from 'lucide-react-native';
import { cardStyle, formatPrice, radii, spacing, Text, useTheme } from '@ub/ui';
import { useMyJobs } from '../../hooks/useStaff';
import { formatPaymentMode, formatScheduledLabel, getJobStatusMeta } from '../../lib/jobLabels';
import type { StaffJob } from '../../services/staff.service';

const ACTIVE_STATES = new Set(['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'ACTIVE']);

export default function PartnerJobsScreen() {
  const { colors } = useTheme();
  const { data: jobs, isLoading, isRefetching, refetch } = useMyJobs();
  const [filter, setFilter] = useState<'active' | 'history'>('active');

  const filtered = useMemo(() => {
    if (!jobs) return [];
    return jobs.filter((j) =>
      filter === 'active' ? ACTIVE_STATES.has(j.state) : !ACTIVE_STATES.has(j.state),
    );
  }, [jobs, filter]);

  const renderItem = ({ item }: { item: StaffJob }) => {
    const status = getJobStatusMeta(item.state);
    const primaryService = item.items[0]?.serviceNameSnapshot || 'Service Job';
    const extraCount = item.items.length > 1 ? ` +${item.items.length - 1} more` : '';
    const showRouteHint = item.state === 'ASSIGNED' || item.state === 'EN_ROUTE';

    return (
      <Pressable
        onPress={() => router.push({ pathname: '/job-detail', params: { id: item.id } })}
        style={({ pressed }) => [
          styles.card,
          cardStyle,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && { opacity: 0.85 },
        ]}
      >
        <View style={styles.rowBetween}>
          <Text fontWeight="700" style={{ color: colors.inkMuted, fontSize: 12 }}>
            #{item.bookingCode}
          </Text>
          <View style={[styles.pill, { backgroundColor: status.bg }]}>
            <Text fontWeight="700" style={{ fontSize: 11, color: status.fg }}>
              {status.label}
            </Text>
          </View>
        </View>

        <View style={{ gap: 2 }}>
          <Text fontWeight="800" style={{ color: colors.ink, fontSize: 16 }}>
            {primaryService}
            {extraCount}
          </Text>
          {item.items.map((it) => (
            <Text key={it.id} style={{ color: colors.inkMuted, fontSize: 13 }}>
              {it.variantNameSnapshot} × {it.quantity}
            </Text>
          ))}
        </View>

        <View style={[styles.infoBox, { backgroundColor: colors.surfaceSubtle }]}>
          <View style={styles.rowGapSm}>
            <Clock size={13} color={colors.inkMuted} />
            <Text style={{ fontSize: 12, color: colors.inkMuted }}>
              {formatScheduledLabel(item.scheduledStartAt)}
            </Text>
          </View>
          {item.address?.formattedAddress ? (
            <View style={styles.rowGapSm}>
              <MapPin size={13} color={colors.ink} />
              <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, color: colors.ink }}>
                {item.address.formattedAddress}
              </Text>
            </View>
          ) : null}
        </View>

        <View style={[styles.footer, { borderTopColor: colors.hairline }]}>
          <Text style={{ fontSize: 12, color: colors.inkMuted }}>
            {formatPaymentMode(item.paymentMethod)}
          </Text>
          <View style={styles.rowGapSm}>
            {showRouteHint ? (
              <View style={[styles.routeChip, { backgroundColor: colors.primary }]}>
                <Navigation size={11} color="#FFFFFF" />
                <Text fontWeight="700" style={{ color: '#FFFFFF', fontSize: 11 }}>
                  Route
                </Text>
              </View>
            ) : null}
            <Text fontWeight="800" style={{ fontSize: 15, color: colors.ink }}>
              {formatPrice(item.estimatedPayout ?? item.grandTotal)}
            </Text>
            <ChevronRight size={16} color={colors.inkFaint} />
          </View>
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text variant="heading" fontWeight="800" style={{ fontSize: 22, color: colors.ink }}>
          My Jobs
        </Text>
        <View style={[styles.tabs, { backgroundColor: colors.surfaceSubtle }]}>
          {(['active', 'history'] as const).map((tab) => {
            const selected = filter === tab;
            return (
              <Pressable
                key={tab}
                onPress={() => setFilter(tab)}
                style={[styles.tabBtn, selected && { backgroundColor: colors.primary }]}
              >
                <Text
                  fontWeight={selected ? '700' : '600'}
                  style={{ color: selected ? '#FFFFFF' : colors.inkMuted, fontSize: 13 }}
                >
                  {tab === 'active' ? 'Ongoing' : 'Completed'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text fontWeight="600" style={{ color: colors.inkMuted }}>
                {filter === 'active' ? 'No ongoing jobs right now.' : 'No completed jobs yet.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.sm },
  tabs: { flexDirection: 'row', borderRadius: radii.md, padding: 4, gap: 4 },
  tabBtn: { flex: 1, alignItems: 'center', paddingVertical: 9, borderRadius: radii.sm },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  card: { borderWidth: 1, borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  infoBox: { borderRadius: radii.md, padding: 10, gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowGapSm: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  routeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    paddingTop: spacing.sm,
  },
});
