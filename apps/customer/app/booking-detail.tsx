import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import {
  ActivityIndicator,
  Alert,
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
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  Phone,
  ShieldAlert,
  Star,
  UserCheck,
} from 'lucide-react-native';
import { Button, formatPrice, radii, spacing, Text, useTheme, useToast } from '@ub/ui';
import { TabHeader } from '../components/TabHeader';
import {
  useBookingDetails,
  useCancelBooking,
  useDeclineCrew,
  useGenerateLeaveOtp,
} from '../hooks/useBookings';
import { useSubmitReview } from '../services/review.service';
import { getCustomerBookingStatus } from '../lib/bookingStatus';

const STEPS = ['BROADCASTING', 'ASSIGNED', 'EN_ROUTE', 'ARRIVED', 'ACTIVE', 'COMPLETED'] as const;

const STEP_LABELS: Record<string, string> = {
  BROADCASTING: 'Finding Caregiver',
  ASSIGNED: 'Assigned',
  EN_ROUTE: 'On the Way',
  ARRIVED: 'Arrived',
  ACTIVE: 'In Progress',
  COMPLETED: 'Completed',
};

const CANCELLABLE_STATES = new Set([
  'DRAFT',
  'PENDING_PAYMENT',
  'SCHEDULED',
  'BROADCASTING',
  'NO_SUPPLY',
  'ASSIGNED',
]);

const REVIEWABLE_STATES = new Set(['ACTIVE', 'COMPLETED', 'SETTLED']);

export default function BookingDetailScreen() {
  const { colors } = useTheme();
  const { showSuccess, showError } = useToast();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const bookingId = id ?? '';

  const { data: booking, isLoading, isRefetching, refetch } = useBookingDetails(bookingId);
  const declineCrew = useDeclineCrew(bookingId);
  const cancelBooking = useCancelBooking(bookingId);
  const generateLeaveOtp = useGenerateLeaveOtp(bookingId);
  const submitReview = useSubmitReview(bookingId);

  const [showDeclineBox, setShowDeclineBox] = useState(false);
  const [declineReason, setDeclineReason] = useState('');
  const [leaveOtp, setLeaveOtp] = useState<{ code: string; expiresInSeconds: number } | null>(null);

  const [reviewingItemId, setReviewingItemId] = useState<string | null>(null);
  const [serviceRating, setServiceRating] = useState(5);
  const [staffRating, setStaffRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const handleDecline = () => {
    const trimmed = declineReason.trim();
    if (!trimmed) {
      showError('Please enter a reason for requesting a replacement');
      return;
    }
    Alert.alert(
      'Request a different partner?',
      'Your current partner will be unassigned and our team will assign a replacement.',
      [
        { text: 'Keep Partner', style: 'cancel' },
        {
          text: 'Confirm Request',
          style: 'destructive',
          onPress: () => {
            declineCrew.mutate(trimmed, {
              onSuccess: () => {
                setShowDeclineBox(false);
                setDeclineReason('');
                showSuccess('Replacement requested. Our team will assign another partner.');
              },
              onError: (err) => showError(err.message || 'Could not request replacement'),
            });
          },
        },
      ],
    );
  };

  const handleCancel = () => {
    Alert.alert('Cancel booking?', 'Are you sure you want to cancel this booking?', [
      { text: 'Keep booking', style: 'cancel' },
      {
        text: 'Cancel booking',
        style: 'destructive',
        onPress: () => {
          cancelBooking.mutate('Cancelled by customer', {
            onSuccess: () => showSuccess('Booking cancelled'),
            onError: (err) => showError(err.message || 'Could not cancel booking'),
          });
        },
      },
    ]);
  };

  const handleGenerateLeaveOtp = () => {
    generateLeaveOtp.mutate(undefined, {
      onSuccess: (res) => {
        setLeaveOtp({ code: res.leaveOtp, expiresInSeconds: res.expiresInSeconds });
        showSuccess('Share this 4-digit code with your caregiver.');
      },
      onError: (err) => showError(err.message || 'Could not generate leave OTP'),
    });
  };

  const handleSubmitReview = (bookingItemId: string) => {
    submitReview.mutate(
      {
        bookingItemId,
        rating: serviceRating,
        staffRating: booking?.assignedCrew ? staffRating : undefined,
        comment: reviewComment.trim() || undefined,
      },
      {
        onSuccess: () => {
          setReviewingItemId(null);
          setReviewComment('');
          showSuccess('Thank you for your review!');
        },
        onError: (err) => showError(err.message || 'Could not submit review'),
      },
    );
  };

  const activeStepIdx = booking
    ? booking.state === 'SCHEDULED'
      ? 0
      : STEPS.indexOf(booking.state as (typeof STEPS)[number])
    : -1;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <TabHeader title={booking?.bookingCode || 'Booking details'} />

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : !booking ? (
        <View style={styles.center}>
          <Text style={{ color: colors.inkMuted }}>Booking not found.</Text>
          <Button label="Go back" onPress={() => router.back()} fullWidth={false} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
        >
          {/* Status Banner */}
          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.rowBetween}>
              <View>
                <Text fontWeight="800" style={{ fontSize: 18, color: colors.primary }}>
                  {booking.bookingCode || booking.id.slice(0, 10)}
                </Text>
                {booking.createdAt ? (
                  <Text style={{ fontSize: 12, color: colors.inkMuted, marginTop: 2 }}>
                    Booked on {new Date(booking.createdAt).toLocaleString('en-IN')}
                  </Text>
                ) : null}
              </View>
              <View
                style={[
                  styles.pill,
                  { backgroundColor: getCustomerBookingStatus(booking.state).bg },
                ]}
              >
                <Text
                  fontWeight="700"
                  style={{ fontSize: 11, color: getCustomerBookingStatus(booking.state).text }}
                >
                  {getCustomerBookingStatus(booking.state).label}
                </Text>
              </View>
            </View>

            {/* Stepper */}
            {activeStepIdx >= 0 ? (
              <View style={styles.stepper}>
                {STEPS.map((step, index) => {
                  const done = index <= activeStepIdx;
                  return (
                    <View key={step} style={styles.stepItem}>
                      <View
                        style={[
                          styles.stepDot,
                          { backgroundColor: done ? colors.primary : colors.border },
                        ]}
                      />
                      <Text
                        numberOfLines={2}
                        style={{
                          fontSize: 9,
                          lineHeight: 12,
                          color: done ? colors.primary : colors.inkFaint,
                          textAlign: 'center',
                        }}
                      >
                        {STEP_LABELS[step]}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>

          {/* Assigned Caregiver */}
          {booking.assignedCrew ? (
            <View
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
                ASSIGNED CAREGIVER
              </Text>
              <View style={styles.rowBetween}>
                <View style={styles.rowGap}>
                  <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
                    <UserCheck size={18} color="#fff" />
                  </View>
                  <View>
                    <Text fontWeight="700" style={{ fontSize: 15, color: colors.ink }}>
                      {booking.assignedCrew.name}
                    </Text>
                    <View style={styles.rowGapSm}>
                      <Star size={12} color={colors.accent} fill={colors.accent} />
                      <Text style={{ fontSize: 12, color: colors.inkMuted }}>
                        {booking.assignedCrew.rating || '4.9'} · Verified Crew
                      </Text>
                    </View>
                  </View>
                </View>

                {booking.assignedCrew.phone ? (
                  <Pressable
                    onPress={() => Linking.openURL(`tel:${booking.assignedCrew?.phone}`)}
                    style={[styles.callBtn, { backgroundColor: colors.surfaceSubtle }]}
                  >
                    <Phone size={15} color={colors.primary} />
                    <Text fontWeight="600" style={{ fontSize: 12, color: colors.primary }}>
                      Call
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>
          ) : null}

          {/* 4-Digit Start Code (shown once partner is assigned / arriving) */}
          {(booking.state === 'ASSIGNED' ||
            booking.state === 'EN_ROUTE' ||
            booking.state === 'ARRIVED') &&
          booking.startOtp ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.primary },
              ]}
            >
              <View style={styles.rowGapSm}>
                <KeyRound size={18} color={colors.primary} />
                <Text fontWeight="700" style={{ fontSize: 15, color: colors.ink }}>
                  {booking.state === 'ARRIVED'
                    ? 'Partner Reached — Share Start Code'
                    : 'Job Start Code'}
                </Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.inkMuted }}>
                Share this 4-digit code with your UbCrew partner only after they reach your location
                to confirm arrival and start the job.
              </Text>
              <View style={[styles.otpBox, { backgroundColor: colors.surfaceSubtle }]}>
                <CheckCircle2 size={18} color={colors.success} />
                <View>
                  <Text
                    fontWeight="800"
                    style={{ fontSize: 28, letterSpacing: 8, color: colors.primary }}
                  >
                    {booking.startOtp}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.inkMuted }}>
                    Single-use arrival verification code
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          {/* Active Duty: 4-Digit End Shift Code */}
          {booking.state === 'ACTIVE' ? (
            <View
              style={[
                styles.card,
                { backgroundColor: colors.surface, borderColor: colors.primary },
              ]}
            >
              <View style={styles.rowGapSm}>
                <Clock size={18} color={colors.primary} />
                <Text fontWeight="700" style={{ fontSize: 15, color: colors.ink }}>
                  Job in Progress — End Code
                </Text>
              </View>
              <Text style={{ fontSize: 13, color: colors.inkMuted }}>
                Share this 4-digit End Code with your partner only after the service is completed to
                end the shift.
              </Text>
              {leaveOtp?.code || booking.endOtp ? (
                <View style={[styles.otpBox, { backgroundColor: colors.surfaceSubtle }]}>
                  <KeyRound size={18} color={colors.primary} />
                  <View>
                    <Text
                      fontWeight="800"
                      style={{ fontSize: 28, letterSpacing: 8, color: colors.primary }}
                    >
                      {leaveOtp?.code || booking.endOtp}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.inkMuted }}>
                      Valid for{' '}
                      {Math.max(
                        1,
                        Math.round(
                          (leaveOtp?.expiresInSeconds ?? booking.endOtpExpiresInSeconds ?? 600) /
                            60,
                        ),
                      )}{' '}
                      minutes · Single use
                    </Text>
                  </View>
                </View>
              ) : (
                <Button
                  label="Generate End Code"
                  variant="secondary"
                  onPress={handleGenerateLeaveOtp}
                  loading={generateLeaveOtp.isPending}
                />
              )}
            </View>
          ) : null}

          {/* Service Items & Reviews */}
          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
              SERVICES
            </Text>
            {(booking.items ?? []).map((item) => {
              const canReview = REVIEWABLE_STATES.has(booking.state) && !item.review;
              const isOpen = reviewingItemId === item.id;

              return (
                <View
                  key={item.id}
                  style={[styles.serviceItemBox, { borderTopColor: colors.surfaceSubtle }]}
                >
                  <View style={styles.rowBetween}>
                    <View style={{ flex: 1 }}>
                      <Text fontWeight="700" style={{ fontSize: 14, color: colors.ink }}>
                        {item.serviceNameSnapshot}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.inkMuted }}>
                        {item.variantNameSnapshot} × {item.quantity}
                      </Text>
                    </View>
                    <Text fontWeight="700" style={{ fontSize: 14, color: colors.ink }}>
                      {formatPrice(Number(item.lineTotalMinor))}
                    </Text>
                  </View>

                  {item.review ? (
                    <View style={[styles.reviewDoneBox, { backgroundColor: colors.surfaceSubtle }]}>
                      <View style={styles.rowGapSm}>
                        <Star size={14} color={colors.accent} fill={colors.accent} />
                        <Text fontWeight="600" style={{ fontSize: 12, color: colors.ink }}>
                          Your rating: {item.review.rating}/5
                        </Text>
                      </View>
                      {item.review.comment ? (
                        <Text style={{ fontSize: 12, color: colors.inkMuted }}>
                          {item.review.comment}
                        </Text>
                      ) : null}
                    </View>
                  ) : canReview ? (
                    isOpen ? (
                      <View style={styles.reviewForm}>
                        <Text fontWeight="600" style={{ fontSize: 13, color: colors.ink }}>
                          Service rating
                        </Text>
                        <View style={styles.starRow}>
                          {[1, 2, 3, 4, 5].map((n) => (
                            <Pressable key={n} onPress={() => setServiceRating(n)}>
                              <Star
                                size={24}
                                color={n <= serviceRating ? colors.accent : colors.border}
                                fill={n <= serviceRating ? colors.accent : 'transparent'}
                              />
                            </Pressable>
                          ))}
                        </View>
                        {booking.assignedCrew ? (
                          <>
                            <Text fontWeight="600" style={{ fontSize: 13, color: colors.ink }}>
                              Caregiver rating
                            </Text>
                            <View style={styles.starRow}>
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Pressable key={n} onPress={() => setStaffRating(n)}>
                                  <Star
                                    size={22}
                                    color={n <= staffRating ? colors.accent : colors.border}
                                    fill={n <= staffRating ? colors.accent : 'transparent'}
                                  />
                                </Pressable>
                              ))}
                            </View>
                          </>
                        ) : null}
                        <TextInput
                          value={reviewComment}
                          onChangeText={setReviewComment}
                          placeholder="Share feedback on care quality (optional)"
                          placeholderTextColor={colors.placeholder}
                          style={[
                            styles.textArea,
                            {
                              borderColor: colors.border,
                              backgroundColor: colors.inputBg,
                              color: colors.ink,
                            },
                          ]}
                          multiline
                        />
                        <View style={styles.reviewBtnRow}>
                          <Button
                            label="Submit Review"
                            onPress={() => handleSubmitReview(item.id)}
                            loading={submitReview.isPending}
                          />
                          <Button
                            label="Cancel"
                            variant="secondary"
                            onPress={() => setReviewingItemId(null)}
                          />
                        </View>
                      </View>
                    ) : (
                      <Pressable
                        onPress={() => {
                          setReviewingItemId(item.id);
                          setServiceRating(5);
                          setStaffRating(5);
                        }}
                        style={{ alignSelf: 'flex-start', marginTop: 4 }}
                      >
                        <Text fontWeight="600" style={{ fontSize: 13, color: colors.primary }}>
                          Rate & Review →
                        </Text>
                      </Pressable>
                    )
                  ) : null}
                </View>
              );
            })}
          </View>

          {/* Address */}
          {booking.address?.formattedAddress ? (
            <View
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
                SERVICE ADDRESS
              </Text>
              <View style={styles.rowGapSm}>
                <MapPin size={16} color={colors.primary} />
                <Text style={{ flex: 1, fontSize: 13, color: colors.ink }}>
                  {booking.address.formattedAddress}
                </Text>
              </View>
            </View>
          ) : null}

          {/* Bill Summary */}
          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
              PAYMENT SUMMARY
            </Text>
            {booking.itemsSubtotal !== undefined ? (
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 13, color: colors.inkMuted }}>Services subtotal</Text>
                <Text style={{ fontSize: 13, color: colors.ink }}>
                  {formatPrice(booking.itemsSubtotal)}
                </Text>
              </View>
            ) : null}
            {booking.discount ? (
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 13, color: '#16a34a' }}>Discount</Text>
                <Text style={{ fontSize: 13, color: '#16a34a' }}>
                  -{formatPrice(booking.discount)}
                </Text>
              </View>
            ) : null}
            {booking.tax ? (
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 13, color: colors.inkMuted }}>Taxes</Text>
                <Text style={{ fontSize: 13, color: colors.ink }}>{formatPrice(booking.tax)}</Text>
              </View>
            ) : null}
            {booking.platformFee ? (
              <View style={styles.rowBetween}>
                <Text style={{ fontSize: 13, color: colors.inkMuted }}>Platform fee</Text>
                <Text style={{ fontSize: 13, color: colors.ink }}>
                  {formatPrice(booking.platformFee)}
                </Text>
              </View>
            ) : null}
            <View style={[styles.rowBetween, styles.totalRow, { borderTopColor: colors.border }]}>
              <Text fontWeight="700" style={{ fontSize: 15, color: colors.ink }}>
                Total ({booking.paymentMethod || 'ONLINE'} · {booking.paymentStatus || 'PENDING'})
              </Text>
              <Text fontWeight="800" style={{ fontSize: 17, color: colors.ink }}>
                {booking.grandTotal !== undefined ? formatPrice(booking.grandTotal) : '—'}
              </Text>
            </View>
          </View>

          {CANCELLABLE_STATES.has(booking.state) ? (
            <Pressable
              onPress={handleCancel}
              disabled={cancelBooking.isPending}
              style={[styles.cancelBtn, { borderColor: colors.error }]}
            >
              <ShieldAlert size={16} color={colors.error} />
              <Text fontWeight="600" style={{ color: colors.error, fontSize: 14 }}>
                {cancelBooking.isPending ? 'Cancelling…' : 'Cancel Booking'}
              </Text>
            </Pressable>
          ) : null}

          {booking.state === 'ARRIVED' ? (
            <View
              style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
            >
              <Pressable onPress={() => setShowDeclineBox((v) => !v)}>
                <Text
                  fontWeight="600"
                  style={{ fontSize: 13, color: colors.inkMuted, textAlign: 'center' }}
                >
                  {showDeclineBox
                    ? 'Hide Issue Form'
                    : 'Issue with partner at the door? Request replacement'}
                </Text>
              </Pressable>
              {showDeclineBox ? (
                <View style={styles.declineBox}>
                  <Text style={{ fontSize: 12, color: colors.inkMuted }}>
                    Only use this if the partner does not match their profile or cannot verify ID.
                  </Text>
                  <TextInput
                    value={declineReason}
                    onChangeText={setDeclineReason}
                    placeholder="Describe the issue (e.g. missing ID card)"
                    placeholderTextColor={colors.placeholder}
                    style={[
                      styles.textArea,
                      {
                        borderColor: colors.border,
                        backgroundColor: colors.inputBg,
                        color: colors.ink,
                      },
                    ]}
                    multiline
                  />
                  <Button
                    label="Request Replacement Partner"
                    variant="secondary"
                    onPress={handleDecline}
                    loading={declineCrew.isPending}
                  />
                </View>
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    padding: spacing.xl,
  },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  sectionTitle: { fontSize: 11, letterSpacing: 0.6 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowGapSm: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radii.pill },
  stepper: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xs },
  stepItem: { flex: 1, alignItems: 'center', gap: 4, paddingHorizontal: 2 },
  stepDot: { width: 10, height: 10, borderRadius: 5 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  actionRow: { gap: spacing.xs, marginTop: spacing.xs },
  declineBox: { gap: spacing.xs, marginTop: spacing.xs },
  textArea: {
    borderWidth: 1,
    borderRadius: radii.sm,
    padding: spacing.sm,
    minHeight: 72,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  otpBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  serviceItemBox: { borderTopWidth: 1, paddingTop: spacing.sm, gap: spacing.xs },
  reviewDoneBox: { padding: spacing.sm, borderRadius: radii.sm, gap: 4, marginTop: 4 },
  reviewForm: { gap: spacing.xs, marginTop: spacing.xs },
  starRow: { flexDirection: 'row', gap: 8, marginBottom: 4 },
  reviewBtnRow: { gap: spacing.xs },
  totalRow: { borderTopWidth: 1, paddingTop: spacing.sm, marginTop: spacing.xs },
  cancelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: 14,
  },
});
