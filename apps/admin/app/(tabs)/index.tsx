import { useState } from 'react';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AlertTriangle,
  Calendar,
  ChevronRight,
  Clock,
  LocateFixed,
  MapPin,
  Radio,
  ShieldCheck,
  Star,
  Zap,
} from 'lucide-react-native';
import { Button, cardStyle, formatPrice, radii, spacing, Text, useTheme, useToast } from '@ub/ui';
import {
  useAcceptOffer,
  useCrewProfile,
  useMyJobs,
  useOpenBroadcasts,
  usePingLocation,
  useToggleDuty,
} from '../../hooks/useStaff';
import { formatPaymentMode, formatScheduledLabel, getJobStatusMeta } from '../../lib/jobLabels';
import type { BroadcastOffer } from '../../services/staff.service';

const IN_FLIGHT_STATES = new Set(['ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'ACTIVE']);

export default function PartnerHomeScreen() {
  const { colors } = useTheme();
  const { showSuccess, showError } = useToast();

  const { data: profile, isLoading: loadingProfile, refetch: refetchProfile } = useCrewProfile();
  const toggleDuty = useToggleDuty();
  const pingLocation = usePingLocation();
  const acceptOffer = useAcceptOffer();

  const isVerified = profile?.kycStatus === 'VERIFIED';
  const {
    data: broadcasts,
    isLoading: loadingBroadcasts,
    isRefetching,
    refetch: refetchBroadcasts,
  } = useOpenBroadcasts(!!isVerified);
  const { data: jobs, refetch: refetchJobs } = useMyJobs();

  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const activeJob = jobs?.find((j) => IN_FLIGHT_STATES.has(j.state));
  const activeStatus = activeJob ? getJobStatusMeta(activeJob.state) : null;

  const handleToggleDuty = () => {
    toggleDuty.mutate(undefined, {
      onSuccess: (res) => {
        showSuccess(res.isOnDuty ? 'You are now Online for jobs' : 'You are now Offline');
      },
      onError: (err) => showError(err.message || 'Could not update availability'),
    });
  };

  const handleRefreshLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showError('Turn on location access to receive nearby jobs.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      await pingLocation.mutateAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });
      showSuccess('Location updated');
    } catch (err: any) {
      showError(err?.message || 'Could not refresh location');
    } finally {
      setLocating(false);
    }
  };

  const handleAccept = (bookingId: string) => {
    setAcceptingId(bookingId);
    acceptOffer.mutate(bookingId, {
      onSuccess: (res) => {
        setAcceptingId(null);
        if (!res.success) {
          showError(res.message);
          return;
        }
        showSuccess('Job confirmed! Tap Start Travel when heading out.');
        router.push({ pathname: '/job-detail', params: { id: bookingId } });
      },
      onError: (err) => {
        setAcceptingId(null);
        showError(err.message || 'Could not accept job');
      },
    });
  };

  const onRefresh = () => {
    refetchProfile();
    refetchJobs();
    if (isVerified) refetchBroadcasts();
  };

  const renderBroadcast = ({ item }: { item: BroadcastOffer }) => {
    const primaryService = item.items[0]?.serviceNameSnapshot || 'Home Service';
    const extraCount = item.items.length > 1 ? ` +${item.items.length - 1} more` : '';

    return (
      <View
        style={[
          styles.offerCard,
          cardStyle,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={styles.rowBetween}>
          <View style={styles.rowGapSm}>
            <Text fontWeight="700" style={{ color: colors.inkMuted, fontSize: 12 }}>
              #{item.bookingCode}
            </Text>
            {item.isSurge ? (
              <View style={[styles.badge, { backgroundColor: '#FEF3C7' }]}>
                <Zap size={11} color="#B45309" />
                <Text fontWeight="700" style={{ fontSize: 10, color: '#B45309' }}>
                  HIGH DEMAND BONUS
                </Text>
              </View>
            ) : null}
          </View>
          <View style={styles.payoutBox}>
            <Text style={{ fontSize: 11, color: colors.inkMuted }}>You Earn</Text>
            <Text fontWeight="800" style={{ color: colors.success, fontSize: 18 }}>
              {formatPrice(item.estimatedPayout)}
            </Text>
          </View>
        </View>

        <View style={styles.itemsBox}>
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

        <View style={[styles.metaStrip, { backgroundColor: colors.surfaceSubtle }]}>
          <View style={styles.metaRow}>
            <MapPin size={14} color={colors.ink} />
            <Text
              fontWeight="600"
              style={{ color: colors.ink, fontSize: 13, flex: 1 }}
              numberOfLines={1}
            >
              {item.areaText}
              {item.distanceMeters !== null && item.distanceMeters !== undefined
                ? ` · ${(item.distanceMeters / 1000).toFixed(1)} km away`
                : ''}
            </Text>
          </View>
          <View style={styles.rowBetween}>
            <View style={styles.metaRow}>
              <Clock size={13} color={colors.inkMuted} />
              <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                {formatScheduledLabel(item.scheduledStartAt)}
              </Text>
            </View>
            <Text fontWeight="600" style={{ color: colors.inkMuted, fontSize: 12 }}>
              {formatPaymentMode(item.paymentMethod)}
            </Text>
          </View>
        </View>

        <Button
          label="Accept Job"
          onPress={() => handleAccept(item.id)}
          loading={acceptOffer.isPending && acceptingId === item.id}
          disabled={acceptOffer.isPending}
        />
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      {/* UbCrew Partner Top Bar */}
      <View style={[styles.header, { borderBottomColor: colors.hairline }]}>
        <View style={{ flex: 1 }}>
          <Text
            fontWeight="700"
            style={{ fontSize: 11, color: colors.inkMuted, letterSpacing: 0.8 }}
          >
            UBCREW PARTNER
          </Text>
          <Text variant="heading" fontWeight="800" style={{ fontSize: 21, color: colors.ink }}>
            {profile?.fullName || 'Partner'}
          </Text>
          <View style={[styles.rowGapSm, { marginTop: 2 }]}>
            <View style={[styles.ratingChip, { backgroundColor: colors.surfaceSubtle }]}>
              <Star size={11} color={colors.accent} fill={colors.accent} />
              <Text fontWeight="700" style={{ fontSize: 11, color: colors.ink }}>
                {profile?.ratingAvg && profile.ratingAvg > 0 ? profile.ratingAvg.toFixed(1) : 'New'}
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.inkMuted }}>
              {profile?.category || 'Service Partner'}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={handleRefreshLocation}
          disabled={locating}
          style={[
            styles.gpsBtn,
            { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
          ]}
        >
          {locating ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <LocateFixed size={15} color={colors.primary} />
          )}
          <Text fontWeight="600" style={{ fontSize: 12, color: colors.primary }}>
            Update GPS
          </Text>
        </Pressable>
      </View>

      {loadingProfile ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={isVerified ? (broadcasts ?? []) : []}
          keyExtractor={(item) => item.id}
          renderItem={renderBroadcast}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={onRefresh}
              tintColor={colors.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerStack}>
              {/* UC Partner Online / Offline Switch */}
              <View
                style={[
                  styles.dutyCard,
                  cardStyle,
                  {
                    backgroundColor: profile?.isOnDuty ? colors.primary : colors.surface,
                    borderColor: profile?.isOnDuty ? colors.primary : colors.border,
                  },
                ]}
              >
                <View style={styles.rowGap}>
                  <View
                    style={[
                      styles.statusDotWrap,
                      {
                        backgroundColor: profile?.isOnDuty
                          ? 'rgba(27, 166, 114, 0.2)'
                          : colors.surfaceSubtle,
                      },
                    ]}
                  >
                    <Radio size={18} color={profile?.isOnDuty ? '#34D399' : colors.inkMuted} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text
                      fontWeight="800"
                      style={{
                        fontSize: 16,
                        color: profile?.isOnDuty ? '#FFFFFF' : colors.ink,
                      }}
                    >
                      {profile?.isOnDuty ? "You're Online" : "You're Offline"}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: profile?.isOnDuty ? 'rgba(255,255,255,0.75)' : colors.inkMuted,
                      }}
                    >
                      {profile?.isOnDuty
                        ? 'Receiving nearby customer requests'
                        : 'Go online to start receiving job leads'}
                    </Text>
                  </View>
                  <Switch
                    value={!!profile?.isOnDuty}
                    onValueChange={handleToggleDuty}
                    disabled={toggleDuty.isPending}
                    trackColor={{ false: '#D4D4D8', true: '#1BA672' }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </View>

              {/* Verification Alert */}
              {!isVerified ? (
                <Pressable
                  onPress={() => router.push('/kyc')}
                  style={[styles.kycCard, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}
                >
                  <AlertTriangle size={20} color="#B45309" />
                  <View style={{ flex: 1 }}>
                    <Text fontWeight="700" style={{ color: '#92400E', fontSize: 14 }}>
                      Verification{' '}
                      {profile?.kycStatus === 'PENDING'
                        ? 'Pending'
                        : (profile?.kycStatus ?? 'Pending')}
                    </Text>
                    <Text style={{ color: '#92400E', fontSize: 12 }}>
                      Contact UbCrew Support to complete verification and unlock new job requests.
                    </Text>
                  </View>
                  <ChevronRight size={18} color="#92400E" />
                </Pressable>
              ) : null}

              {/* Ongoing Job Banner */}
              {activeJob ? (
                <Pressable
                  onPress={() =>
                    router.push({ pathname: '/job-detail', params: { id: activeJob.id } })
                  }
                  style={[
                    styles.activeCard,
                    cardStyle,
                    { backgroundColor: '#ECFDF5', borderColor: '#1BA672' },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.rowGapSm}>
                      <ShieldCheck size={18} color={colors.success} />
                      <Text fontWeight="800" style={{ color: '#065F46', fontSize: 14 }}>
                        Ongoing Job · #{activeJob.bookingCode}
                      </Text>
                    </View>
                    <View style={[styles.badge, { backgroundColor: '#FFFFFF' }]}>
                      <Text fontWeight="700" style={{ color: colors.success, fontSize: 11 }}>
                        {activeStatus?.label}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.rowBetween, { marginTop: 2 }]}>
                    <Text style={{ color: '#065F46', fontSize: 13, flex: 1 }} numberOfLines={1}>
                      {activeJob.items[0]?.serviceNameSnapshot || 'Active Service'} ·{' '}
                      {activeJob.address?.areaText || 'Tap for map & actions'}
                    </Text>
                    <ChevronRight size={18} color="#065F46" />
                  </View>
                </Pressable>
              ) : null}

              <View style={styles.rowBetween}>
                <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
                  NEW JOB REQUESTS
                </Text>
                {isVerified && (broadcasts?.length ?? 0) > 0 ? (
                  <Text fontWeight="700" style={{ fontSize: 12, color: colors.primary }}>
                    {broadcasts!.length} nearby
                  </Text>
                ) : null}
              </View>
            </View>
          }
          ListEmptyComponent={
            loadingBroadcasts ? (
              <View style={styles.empty}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : (
              <View
                style={[
                  styles.emptyCard,
                  { borderColor: colors.border, backgroundColor: colors.surfaceSubtle },
                ]}
              >
                <Calendar size={26} color={colors.inkMuted} />
                <Text fontWeight="700" style={{ color: colors.ink, fontSize: 15 }}>
                  {isVerified
                    ? 'No new requests nearby right now'
                    : 'Complete verification to unlock jobs'}
                </Text>
                <Text style={{ color: colors.inkMuted, fontSize: 13, textAlign: 'center' }}>
                  {isVerified
                    ? 'Stay Online with GPS turned on. New customer bookings in your area will appear here.'
                    : 'Once UbCrew Support verifies your documents, nearby bookings will appear here.'}
                </Text>
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    gap: spacing.sm,
  },
  ratingChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  headerStack: { gap: spacing.md, marginBottom: spacing.xs },
  dutyCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  statusDotWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kycCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  activeCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: 6,
  },
  sectionTitle: { fontSize: 11, letterSpacing: 0.8 },
  offerCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  payoutBox: {
    alignItems: 'flex-end',
  },
  itemsBox: { gap: 2 },
  metaStrip: {
    borderRadius: radii.md,
    padding: 10,
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowGapSm: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  empty: { paddingVertical: spacing.xl, alignItems: 'center' },
  emptyCard: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.xs,
  },
});
