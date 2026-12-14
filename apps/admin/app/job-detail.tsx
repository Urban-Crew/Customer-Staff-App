import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import * as Location from 'expo-location';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Banknote,
  CheckCircle2,
  Clock,
  KeyRound,
  Lock,
  MapPin,
  Navigation,
  Phone,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import {
  BackButton,
  Button,
  cardStyle,
  formatPrice,
  radii,
  spacing,
  Text,
  useTheme,
  useToast,
} from '@ub/ui';
import { RouteMapCard, openExternalDirections } from '../components/RouteMapCard';
import {
  useCheckArrival,
  useCollectCod,
  useJobDetail,
  useMarkArrived,
  useMarkEnRoute,
  usePingLocation,
  useVerifyLeaveOtp,
  useVerifyStartOtp,
} from '../hooks/useStaff';
import {
  JOB_STAGE_STEPS,
  formatCustomerDisplayName,
  formatPaymentMode,
  formatScheduledLabel,
  getJobStatusMeta,
} from '../lib/jobLabels';

export default function PartnerJobDetailScreen() {
  const { colors } = useTheme();
  const { showSuccess, showError } = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const bookingId = id ?? '';

  const { data: job, isLoading, isRefetching, refetch } = useJobDetail(bookingId);
  const markEnRoute = useMarkEnRoute(bookingId);
  const checkArrival = useCheckArrival(bookingId);
  const markArrived = useMarkArrived(bookingId);
  const verifyStartOtp = useVerifyStartOtp(bookingId);
  const verifyLeaveOtp = useVerifyLeaveOtp(bookingId);
  const collectCod = useCollectCod(bookingId);
  const pingLocation = usePingLocation();

  const [checkingGps, setCheckingGps] = useState(false);
  const [startOtpInput, setStartOtpInput] = useState('');
  const [leaveOtpInput, setLeaveOtpInput] = useState('');

  const handleStartTravel = () => {
    markEnRoute.mutate(undefined, {
      onSuccess: () => showSuccess("You're on the way! Follow the route map or tap Directions."),
      onError: (err) => showError(err.message || 'Could not start travel'),
    });
  };

  const handleConfirmArrival = async () => {
    setCheckingGps(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        showError('Turn on location permission to verify your arrival.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });
      await pingLocation
        .mutateAsync({
          latitude: loc.coords.latitude,
          longitude: loc.coords.longitude,
        })
        .catch(() => {});

      const res = await checkArrival.mutateAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (res.arrived) {
        showSuccess('Arrival confirmed! Customer has been notified.');
      } else {
        showError(
          'You seem away from the customer address. Move closer or tap "Mark Reached manually" below.',
        );
      }
    } catch (err: any) {
      showError(err?.message || 'Could not confirm arrival');
    } finally {
      setCheckingGps(false);
    }
  };

  const handleManualArrive = () => {
    markArrived.mutate(undefined, {
      onSuccess: () =>
        showSuccess('Marked as reached! Ask customer to confirm start on their app.'),
      onError: (err) => showError(err.message || 'Could not update arrival status'),
    });
  };

  const handleCollectCod = () => {
    collectCod.mutate('Cash collected from customer by assigned partner', {
      onSuccess: () => showSuccess('Cash payment recorded!'),
      onError: (err) => showError(err.message || 'Could not record cash collection'),
    });
  };

  const handleVerifyStartOtp = () => {
    const code = startOtpInput.trim();
    if (!/^\d{4}$/.test(code)) {
      showError('Enter the 4-digit Start Code shown on the customer app.');
      return;
    }
    verifyStartOtp.mutate(code, {
      onSuccess: (res) => {
        setStartOtpInput('');
        if (res.requiresPayment) {
          showError(res.message);
          return;
        }
        showSuccess('Arrival confirmed! Job is now In Progress.');
      },
      onError: (err) => showError(err.message || 'Invalid 4-digit Start Code'),
    });
  };

  const handleVerifyCompletionOtp = () => {
    const code = leaveOtpInput.trim();
    if (!/^\d{4}$/.test(code)) {
      showError('Enter the 4-digit End Code shown on the customer app.');
      return;
    }
    verifyLeaveOtp.mutate(code, {
      onSuccess: (res) => {
        setLeaveOtpInput('');
        showSuccess(`${res.message} Credited ${formatPrice(res.dailyEarnings)}`);
      },
      onError: (err) => showError(err.message || 'Invalid or expired End Code'),
    });
  };

  const activeIdx = job ? JOB_STAGE_STEPS.findIndex((step) => step.key === job.state) : -1;
  const statusMeta = getJobStatusMeta(job?.state);

  const needsCod =
    job &&
    job.paymentMethod === 'COD' &&
    job.paymentStatus === 'PENDING' &&
    (job.state === 'ARRIVED' || job.state === 'ACTIVE');

  const showRouteMap = job?.state === 'ASSIGNED' || job?.state === 'EN_ROUTE';
  const destinationCoords =
    job?.address?.latitude != null && job?.address?.longitude != null
      ? { latitude: job.address.latitude, longitude: job.address.longitude }
      : null;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={[styles.topBar, { borderBottomColor: colors.hairline }]}>
        <BackButton onPress={() => router.back()} color={colors.ink} />
        <View style={{ flex: 1 }}>
          <Text variant="heading" fontWeight="800" style={{ fontSize: 18, color: colors.ink }}>
            {job?.bookingCode ? `Job #${job.bookingCode}` : 'Job Details'}
          </Text>
          {job?.scheduledStartAt ? (
            <Text style={{ fontSize: 12, color: colors.inkMuted }}>
              {formatScheduledLabel(job.scheduledStartAt)}
            </Text>
          ) : null}
        </View>
        {job ? (
          <View style={[styles.pill, { backgroundColor: statusMeta.bg }]}>
            <Text fontWeight="700" style={{ fontSize: 11, color: statusMeta.fg }}>
              {statusMeta.label}
            </Text>
          </View>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !job ? (
        <View style={styles.center}>
          <Text style={{ color: colors.inkMuted }}>Job not found.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
        >
          {/* UC Partner Job Progress Stepper */}
          {activeIdx >= 0 ? (
            <View
              style={[
                styles.card,
                cardStyle,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.stepper}>
                {JOB_STAGE_STEPS.map((st, idx) => {
                  const done = idx <= activeIdx;
                  return (
                    <View key={st.key} style={styles.stepItem}>
                      <View style={styles.stepTrackRow}>
                        <View
                          style={[
                            styles.stepLine,
                            {
                              backgroundColor:
                                idx === 0 ? 'transparent' : done ? colors.success : colors.border,
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.stepDot,
                            {
                              backgroundColor: done ? colors.success : colors.surface,
                              borderColor: done ? colors.success : colors.border,
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.stepLine,
                            {
                              backgroundColor:
                                idx === JOB_STAGE_STEPS.length - 1
                                  ? 'transparent'
                                  : idx < activeIdx
                                    ? colors.success
                                    : colors.border,
                            },
                          ]}
                        />
                      </View>
                      <Text
                        numberOfLines={1}
                        fontWeight={done ? '700' : '500'}
                        style={{
                          fontSize: 10,
                          color: done ? colors.ink : colors.inkFaint,
                        }}
                      >
                        {st.label}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Live Route Map & Turn-by-Turn Directions */}
          {showRouteMap ? (
            <RouteMapCard
              destination={destinationCoords}
              areaText={job.address?.areaText}
              formattedAddress={job.address?.formattedAddress}
              isTraveling={job.state === 'EN_ROUTE'}
              identityUnlocked={job.identityUnlocked}
            />
          ) : null}

          {/* Primary Travel / Arrival CTAs placed right under map for fast 1-hand use */}
          {job.state === 'ASSIGNED' ? (
            <Button
              label="Start Travel"
              onPress={handleStartTravel}
              loading={markEnRoute.isPending}
              icon={<Navigation size={16} color="#FFFFFF" />}
            />
          ) : null}

          {job.state === 'EN_ROUTE' ? (
            <View style={styles.actionStack}>
              <View
                style={[
                  styles.card,
                  cardStyle,
                  { backgroundColor: colors.surface, borderColor: colors.primary },
                ]}
              >
                <View style={styles.rowGapSm}>
                  <KeyRound size={18} color={colors.primary} />
                  <Text fontWeight="700" style={{ color: colors.ink, fontSize: 15 }}>
                    Confirm Arrival with Start Code
                  </Text>
                </View>
                <Text style={{ color: colors.inkMuted, fontSize: 12, lineHeight: 18 }}>
                  Once you reach the customer, ask for their 4-digit Start Code to confirm arrival
                  and begin the job.
                </Text>
                <TextInput
                  value={startOtpInput}
                  onChangeText={setStartOtpInput}
                  placeholder="Enter 4-digit Start Code"
                  placeholderTextColor={colors.placeholder}
                  keyboardType="number-pad"
                  maxLength={4}
                  style={[
                    styles.otpInput,
                    startOtpInput.length > 0 && styles.otpInputFilled,
                    {
                      borderColor: colors.border,
                      backgroundColor: colors.inputBg,
                      color: colors.ink,
                    },
                  ]}
                />
                <Button
                  label="Verify Start Code & Start Job"
                  onPress={handleVerifyStartOtp}
                  loading={verifyStartOtp.isPending}
                />
              </View>

              <Button
                label="Reached Customer Location"
                variant="secondary"
                onPress={handleConfirmArrival}
                loading={checkingGps || checkArrival.isPending}
                icon={<MapPin size={15} color={colors.ink} />}
              />
              <Pressable onPress={handleManualArrive} disabled={markArrived.isPending}>
                <Text
                  fontWeight="600"
                  style={{
                    fontSize: 12,
                    color: colors.inkMuted,
                    textAlign: 'center',
                    paddingVertical: 4,
                  }}
                >
                  {markArrived.isPending
                    ? 'Updating...'
                    : 'GPS weak indoors? Mark Reached manually'}
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Arrived — Waiting for Start Code Verification */}
          {job.state === 'ARRIVED' ? (
            <View
              style={[
                styles.card,
                cardStyle,
                { backgroundColor: colors.surface, borderColor: colors.success },
              ]}
            >
              <View style={styles.rowGapSm}>
                <CheckCircle2 size={18} color={colors.success} />
                <Text fontWeight="700" style={{ color: colors.ink, fontSize: 15, flex: 1 }}>
                  Reached Location — Enter Start Code
                </Text>
              </View>
              <Text style={{ color: colors.inkMuted, fontSize: 12, lineHeight: 18 }}>
                Ask the customer for the 4-digit Start Code shown on their UbCrew app to start the
                shift.
              </Text>
              <TextInput
                value={startOtpInput}
                onChangeText={setStartOtpInput}
                placeholder="Enter 4-digit Start Code"
                placeholderTextColor={colors.placeholder}
                keyboardType="number-pad"
                maxLength={4}
                style={[
                  styles.otpInput,
                  startOtpInput.length > 0 && styles.otpInputFilled,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.inputBg,
                    color: colors.ink,
                  },
                ]}
              />
              <Button
                label="Confirm Arrival & Start Job"
                onPress={handleVerifyStartOtp}
                loading={verifyStartOtp.isPending}
              />
            </View>
          ) : null}

          {/* Cash Collection Card */}
          {needsCod ? (
            <View style={[styles.card, { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
              <View style={styles.rowGapSm}>
                <Banknote size={18} color="#B45309" />
                <Text fontWeight="800" style={{ color: '#92400E', fontSize: 15 }}>
                  Collect Cash: {formatPrice(job.grandTotal)}
                </Text>
              </View>
              <Text style={{ color: '#92400E', fontSize: 12 }}>
                Collect payment from the customer and tap below once received.
              </Text>
              <Button
                label={`Confirm ${formatPrice(job.grandTotal)} Collected`}
                onPress={handleCollectCod}
                loading={collectCod.isPending}
              />
            </View>
          ) : null}

          {/* In Progress: Require 4-Digit End Shift Code */}
          {job.state === 'ACTIVE' ? (
            <View
              style={[
                styles.card,
                cardStyle,
                { backgroundColor: colors.surface, borderColor: colors.primary },
              ]}
            >
              <View style={styles.rowGapSm}>
                <KeyRound size={18} color={colors.primary} />
                <Text fontWeight="700" style={{ color: colors.ink, fontSize: 15 }}>
                  End Shift with Customer Code
                </Text>
              </View>
              <Text style={{ color: colors.inkMuted, fontSize: 12, lineHeight: 18 }}>
                When the service is done, ask the customer for the 4-digit End Code shown on their
                UbCrew app to finish the job and credit your payout.
              </Text>
              <TextInput
                value={leaveOtpInput}
                onChangeText={setLeaveOtpInput}
                placeholder="Enter 4-digit End Code"
                placeholderTextColor={colors.placeholder}
                keyboardType="number-pad"
                maxLength={4}
                style={[
                  styles.otpInput,
                  leaveOtpInput.length > 0 && styles.otpInputFilled,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.inputBg,
                    color: colors.ink,
                  },
                ]}
              />
              <Button
                label="Verify End Code & Complete Job"
                onPress={handleVerifyCompletionOtp}
                loading={verifyLeaveOtp.isPending}
              />
            </View>
          ) : null}

          {/* Customer & Service Details */}
          <View
            style={[
              styles.card,
              cardStyle,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowBetween}>
              <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
                CUSTOMER DETAILS
              </Text>
              <View style={styles.rowGapSm}>
                {job.identityUnlocked ? (
                  <ShieldCheck size={14} color={colors.success} />
                ) : (
                  <Lock size={14} color="#D97706" />
                )}
                <Text
                  fontWeight="600"
                  style={{
                    fontSize: 11,
                    color: job.identityUnlocked ? colors.success : '#B45309',
                  }}
                >
                  {job.identityUnlocked ? 'Details Unlocked' : 'Unlocks on Arrival'}
                </Text>
              </View>
            </View>

            <View style={styles.rowBetween}>
              <View style={styles.rowGapSm}>
                <User size={16} color={colors.primary} />
                <Text fontWeight="700" style={{ color: colors.ink, fontSize: 15 }}>
                  {formatCustomerDisplayName(job.customer?.name, job.identityUnlocked)}
                </Text>
              </View>
              {job.customer?.phone ? (
                <Pressable
                  onPress={() => Linking.openURL(`tel:${job.customer?.phone}`)}
                  style={[styles.callBtn, { backgroundColor: colors.surfaceSubtle }]}
                >
                  <Phone size={14} color={colors.primary} />
                  <Text fontWeight="700" style={{ fontSize: 12, color: colors.primary }}>
                    Call Customer
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {job.address ? (
              <View style={styles.addressRow}>
                <MapPin size={16} color={colors.inkMuted} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, color: colors.inkMuted, lineHeight: 19 }}>
                    {job.address.formattedAddress}
                  </Text>
                  {job.address.landmark ? (
                    <Text style={{ fontSize: 12, color: colors.inkFaint, marginTop: 2 }}>
                      Landmark: {job.address.landmark}
                    </Text>
                  ) : null}
                </View>
                {!showRouteMap ? (
                  <Pressable
                    onPress={() =>
                      openExternalDirections(destinationCoords, job.address?.formattedAddress)
                    }
                    style={[styles.callBtn, { backgroundColor: colors.surfaceSubtle }]}
                  >
                    <Navigation size={13} color={colors.primary} />
                    <Text fontWeight="700" style={{ fontSize: 12, color: colors.primary }}>
                      Directions
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* Service & Payout Summary */}
          <View
            style={[
              styles.card,
              cardStyle,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
              SERVICE & PAYOUT
            </Text>
            {job.items.map((it) => (
              <View key={it.id} style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text fontWeight="700" style={{ color: colors.ink, fontSize: 14 }}>
                    {it.serviceNameSnapshot}
                  </Text>
                  <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                    {it.variantNameSnapshot} × {it.quantity}
                  </Text>
                </View>
              </View>
            ))}

            <View style={[styles.divider, { backgroundColor: colors.hairline }]} />

            <View style={styles.rowBetween}>
              <View style={styles.rowGapSm}>
                <Clock size={14} color={colors.inkMuted} />
                <Text style={{ fontSize: 13, color: colors.inkMuted }}>
                  {formatPaymentMode(job.paymentMethod)}
                </Text>
              </View>
              <Text fontWeight="800" style={{ fontSize: 16, color: colors.success }}>
                Your Payout {formatPrice(job.estimatedPayout ?? job.grandTotal)}
              </Text>
            </View>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { borderWidth: 1, borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  sectionTitle: { fontSize: 11, letterSpacing: 0.8 },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowGapSm: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addressRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  stepper: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  stepItem: { flex: 1, alignItems: 'center', gap: 6 },
  stepTrackRow: { flexDirection: 'row', alignItems: 'center', width: '100%' },
  stepLine: { flex: 1, height: 2 },
  stepDot: { width: 12, height: 12, borderRadius: 6, borderWidth: 2 },
  divider: { height: 1, marginVertical: 2 },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radii.pill,
  },
  actionStack: { gap: spacing.sm },
  otpInput: {
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    letterSpacing: 0,
    textAlign: 'center',
  },
  otpInputFilled: {
    fontSize: 18,
    letterSpacing: 6,
  },
});
