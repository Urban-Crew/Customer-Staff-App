import { OnboardingGate } from '../components/OnboardingGate';
import { realName } from '../services/profile.service';
import React, { useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import type { TrueSheet } from '@lodev09/react-native-true-sheet';
import {
  KeyboardAwareScrollView,
  type KeyboardAwareScrollViewRef,
} from 'react-native-keyboard-controller';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  Tag,
  Trash2,
} from 'lucide-react-native';
import { Button, cardStyle, radii, spacing, Text, useTheme, useToast, formatPrice } from '@ub/ui';
import type { CartItem, PaymentMethod } from '@ub/shared-types';
import { AttendeeSheet } from '../components/AttendeeSheet';
import { useAttendees } from '../hooks/useAttendees';
import { attendeeLabel } from '../services/attendee.service';
import { AddressSheet } from '../components/AddressSheet';
import { CouponSheet } from '../components/CouponSheet';
import { PAYMENT_METHOD_LABEL, PaymentMethodSheet } from '../components/PaymentMethodSheet';
import { TabHeader } from '../components/TabHeader';
import { CartIcon } from '../components/CartIcon';
import {
  useCart,
  useCheckout,
  usePaymentOptions,
  useRemoveCartItem,
  useRemoveCoupon,
  useUpdateCartItem,
} from '../hooks/useCart';
import { createLogger } from '../lib/logger';
import { openRazorpayCheckout, type RazorpaySuccessPayload } from '../lib/razorpay';
import { useLocationStore, type SelectedAddress } from '../lib/store/locationStore';
import { useAuthStore } from '../lib/store/authStore';
import { useOnboardingFlowStore } from '../lib/store/onboardingFlowStore';
import { formatDeliveryAddress } from '../services/address.service';
import { useAddresses } from '../hooks/useAddresses';
import { verifyPayment } from '../services/payment.service';

// Sticky checkout bar: black surface with white text and a white CTA.
const BAR_BG = '#000000';
const BAR_TEXT = '#FFFFFF';
const BAR_MUTED = 'rgba(255,255,255,0.6)';

const paymentLog = createLogger('Payment');

export default function CartScreen() {
  return (
    <OnboardingGate>
      <CartScreenContent />
    </OnboardingGate>
  );
}

function CartScreenContent() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { showToast } = useToast();

  const { data: cart, isLoading: isCartLoading, refetch: refetchCart } = useCart();
  const { data: paymentOptions } = usePaymentOptions();
  const {
    mutate: updateCartItem,
    isPending: isUpdatingItem,
    variables: updatingVars,
  } = useUpdateCartItem();
  const {
    mutate: removeCartItem,
    isPending: isRemovingItem,
    variables: removingItemId,
  } = useRemoveCartItem();
  // True while a quantity change / removal for this item is in flight.
  const isItemBusy = (itemId: string) =>
    (isUpdatingItem && updatingVars?.itemId === itemId) ||
    (isRemovingItem && removingItemId === itemId);
  const { mutate: removeCoupon, isPending: isRemovingCoupon } = useRemoveCoupon();
  const { mutate: checkout, isPending: isCheckingOut } = useCheckout();

  const location = useLocationStore((s) => s.address);
  const { data: savedAddresses } = useAddresses();
  const selectedAddress =
    savedAddresses?.find((address) => location && 'id' in location && address.id === location.id) ??
    savedAddresses?.find((address) => address.isDefault) ??
    savedAddresses?.[0];
  const setSelectedAddress = useLocationStore((s) => s.setAddress);
  const scrollRef = useRef<KeyboardAwareScrollViewRef>(null);
  const [showCheckoutErrors, setShowCheckoutErrors] = useState(false);
  const [attendeeOpen, setAttendeeOpen] = useState(false);
  const { data: attendees } = useAttendees();
  const [selection, setSelection] = useState<{ cartId: string; attendeeId: string }>();
  const attendee = attendees?.find(
    (person) => selection?.cartId === cart?.id && person.id === selection?.attendeeId,
  );
  const openAttendees = () => {
    Keyboard.dismiss();
    setAttendeeOpen(true);
  };
  const addressSheetRef = useRef<TrueSheet>(null);
  const couponSheetRef = useRef<TrueSheet>(null);
  const paymentSheetRef = useRef<TrueSheet>(null);

  const [orderNotes, setOrderNotes] = useState('');
  const [feeExpanded, setFeeExpanded] = useState(false);

  // Payment method state (default to backend admin config)
  const defaultMethod = paymentOptions?.defaultMethod || 'ONLINE';
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<PaymentMethod | null>(null);

  // Native Razorpay checkout is open (button shows a spinner until it resolves).
  const [isPaying, setIsPaying] = useState(false);
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);

  const user = useAuthStore((s) => s.user);
  const onboardingPhone = useOnboardingFlowStore((s) => s.phone);
  const customerPhone: string | undefined =
    (user && 'phone' in user && typeof user.phone === 'string' && user.phone
      ? user.phone
      : undefined) ||
    onboardingPhone ||
    undefined;
  const rawName = user && 'name' in user && typeof user.name === 'string' ? user.name : undefined;
  const rawFullName =
    user && 'fullName' in user && typeof (user as any).fullName === 'string'
      ? ((user as any).fullName as string)
      : undefined;
  const customerName = realName(rawName) || realName(rawFullName) || undefined;

  const addressText = selectedAddress ? formatDeliveryAddress(selectedAddress) : '';

  const currentMethod: PaymentMethod =
    selectedPaymentMethod ||
    (paymentOptions?.isOnlineEnabled
      ? defaultMethod
      : paymentOptions?.isCodEnabled
        ? 'COD'
        : 'ONLINE');

  const handleRemoveCoupon = () => {
    removeCoupon(undefined, {
      onSuccess: () => showToast('Coupon removed'),
      onError: (err) => showToast(err.message, 'error'),
    });
  };

  const handleQuantityChange = (item: CartItem, delta: number) => {
    if (isItemBusy(item.id)) return;
    const newQty = item.quantity + delta;
    if (newQty <= 0) {
      removeCartItem(item.id);
    } else {
      updateCartItem({ itemId: item.id, payload: { quantity: newQty } });
    }
  };

  const handleSelectAddress = (address: SelectedAddress) => {
    setSelectedAddress(address);
    addressSheetRef.current?.dismiss();
  };

  const handleProceedToCheckout = async () => {
    if (!cart || cart.items.length === 0) {
      showToast('Your cart is empty', 'error');
      return;
    }

    if (!selectedAddress || !attendee) {
      Keyboard.dismiss();
      setShowCheckoutErrors(true);
      scrollRef.current?.scrollTo({ y: 0, animated: true });
      return;
    }

    // Check admin restrictions
    if (currentMethod === 'COD' && !paymentOptions?.isCodEnabled) {
      showToast('Cash on delivery is currently disabled. Please select Online Payment.', 'error');
      return;
    }

    if (currentMethod === 'ONLINE' && !paymentOptions?.isOnlineEnabled) {
      showToast('Online payment is currently disabled. Please select Cash on Delivery.', 'error');
      return;
    }

    const payload = {
      addressId: selectedAddress.id,
      attendeeId: attendee.id,
      paymentMethod: currentMethod,
      notes: orderNotes.trim() || undefined,
    };

    checkout(payload, {
      onSuccess: (res) => {
        if (currentMethod === 'COD') {
          // Immediate COD confirmation
          router.replace({
            pathname: '/order-success',
            params: {
              bookingId: res.bookingId,
              bookingCode: res.bookingCode,
              paymentMethod: 'COD',
              grandTotal: res.grandTotal.toString(),
            },
          });
        } else if (currentMethod === 'ONLINE' && res.paymentIntent) {
          // Never open the real Razorpay SDK with an unusable order — it crashes.
          const { orderId, keyId } = res.paymentIntent;
          if (!keyId || !orderId || orderId.startsWith('order_mock_')) {
            paymentLog.error('Refusing to open Razorpay with an invalid payment intent', {
              bookingId: res.bookingId,
              orderId,
              hasKeyId: !!keyId,
            });
            showToast(
              'Online payment is not available right now. Please choose Cash on Delivery or try again later.',
              'error',
            );
            return;
          }
          // Native Razorpay checkout
          const bookingId = res.bookingId;
          setIsPaying(true);
          openRazorpayCheckout(res.paymentIntent, {
            name: customerName,
            contact: customerPhone,
            email: user?.email ?? undefined,
          })
            .then((result) => {
              if (result.status === 'success')
                return handleRazorpaySuccess(bookingId, result.payload);
              if (result.status === 'cancelled') {
                showToast('Payment cancelled. You can retry or choose COD.', 'info');
              } else {
                showToast(result.message, 'error');
              }
            })
            .finally(() => setIsPaying(false));
        }
      },
      onError: (err: any) => {
        if (err.response?.status === 409) {
          showToast('This cart was already checked out. Refreshing...', 'error');
          refetchCart();
        } else {
          showToast(err.response?.data?.message || err.message || 'Checkout failed', 'error');
        }
      },
    });
  };

  const handleRazorpaySuccess = async (bookingId: string, payload: RazorpaySuccessPayload) => {
    setIsVerifyingPayment(true);
    try {
      const verifyRes = await verifyPayment({
        bookingId,
        razorpayOrderId: payload.razorpay_order_id,
        razorpayPaymentId: payload.razorpay_payment_id,
        razorpaySignature: payload.razorpay_signature,
      });

      router.replace({
        pathname: '/order-success',
        params: {
          bookingId: verifyRes.bookingId,
          bookingCode: verifyRes.bookingCode,
          paymentMethod: 'ONLINE',
          grandTotal: cart?.pricing.grandTotal.toString() || '0',
        },
      });
    } catch (err: any) {
      showToast('Payment verification pending. Checking status...', 'error');
      router.replace({
        pathname: '/order-success',
        params: {
          bookingId,
          paymentMethod: 'ONLINE',
          grandTotal: cart?.pricing.grandTotal.toString() || '0',
        },
      });
    } finally {
      setIsVerifyingPayment(false);
    }
  };

  if (isCartLoading) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
        <TabHeader title="Cart" />
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.inkMuted }]}>Loading your cart...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Empty cart view
  if (!cart || cart.items.length === 0) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
        <TabHeader title="Cart" />

        <View style={styles.emptyContainer}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceSubtle }]}>
            <CartIcon size={48} color={colors.inkFaint} />
          </View>
          <Text variant="heading" fontWeight="700" style={styles.emptyTitle}>
            Your cart is empty
          </Text>
          <Text style={[styles.emptySubtitle, { color: colors.inkMuted }]}>
            Explore our professional healthcare & nursing services to book care for yourself or
            loved ones.
          </Text>
          <Button
            label="Explore Services"
            onPress={() => router.push('/services')}
            fullWidth={false}
            style={{ alignSelf: 'center', marginTop: spacing.md }}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <TabHeader title="Cart" />

      {/* Keyboard-aware so the Arrival Notes input scrolls above the keyboard. */}
      <KeyboardAwareScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 110 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bottomOffset={spacing.lg}
      >
        {/* Service Delivery Address Card */}
        <View style={[styles.sectionHeaderRow, styles.selectionHeader, styles.addressHeaderRow]}>
          <Text fontWeight="600" style={styles.sectionTitle}>
            Service Delivery Address
          </Text>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => addressSheetRef.current?.present()}
          >
            <Text fontWeight="500" style={[styles.changeLink, { color: colors.primary }]}>
              Change
            </Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change service address"
          onPress={() => addressSheetRef.current?.present()}
          hitSlop={6}
        >
          <Text numberOfLines={1} style={[styles.addressLine, { color: colors.inkMuted }]}>
            {addressText
              ? `${selectedAddress?.label} · ${addressText}`
              : 'No address selected. Tap to choose.'}
          </Text>
        </Pressable>
        {showCheckoutErrors && !selectedAddress && (
          <Text accessibilityRole="alert" style={[styles.addressError, { color: colors.error }]}>
            Please select or add a delivery address to continue.
          </Text>
        )}

        <View style={[styles.sectionHeaderRow, styles.selectionHeader]}>
          <Text fontWeight="600" style={styles.sectionTitle}>
            Attendee Details
          </Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={openAttendees}>
            <Text fontWeight="500" style={[styles.changeLink, { color: colors.primary }]}>
              {attendee ? 'Change' : 'Select'}
            </Text>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" onPress={openAttendees} hitSlop={6}>
          <Text style={[styles.addressLine, { color: colors.inkMuted }]}>
            {attendee
              ? `${attendeeLabel(attendee)} · ${attendee.countryCode} ${attendee.mobile}`
              : 'No attendee selected. Tap to choose.'}
          </Text>
        </Pressable>
        {showCheckoutErrors && !attendee && (
          <Text accessibilityRole="alert" style={[styles.addressError, { color: colors.error }]}>
            Please select or add an attendee to continue.
          </Text>
        )}

        {/* Selected Services & Items */}
        <View style={styles.sectionHeaderRow}>
          <Text fontWeight="600" style={styles.sectionTitle}>
            Services
          </Text>
        </View>
        <View style={styles.itemsList}>
          {cart.items.map((item) => (
            <View
              key={item.id}
              style={[
                styles.itemCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.itemTopRow}>
                {item.thumbnailUrl ? (
                  <Image
                    source={{ uri: item.thumbnailUrl }}
                    style={styles.itemThumb}
                    contentFit="cover"
                  />
                ) : null}
                <View style={styles.itemInfo}>
                  <Text fontWeight="700" style={styles.itemName}>
                    {item.serviceName}
                  </Text>
                  <Text style={[styles.itemVariant, { color: colors.primary }]}>
                    {item.variantName}
                  </Text>
                </View>
                <Pressable
                  disabled={isItemBusy(item.id)}
                  onPress={() => removeCartItem(item.id)}
                  style={[styles.trashBtn, isItemBusy(item.id) && styles.stepperBtnDisabled]}
                  hitSlop={8}
                >
                  <Trash2 size={16} color={colors.inkFaint} />
                </Pressable>
              </View>

              {/* Addons if any */}
              {item.addons && item.addons.length > 0 && (
                <View style={[styles.addonsWrap, { borderTopColor: colors.surfaceSubtle }]}>
                  {item.addons.map((ad) => (
                    <View key={ad.addonId} style={styles.addonLine}>
                      <Text style={[styles.addonLineName, { color: colors.inkMuted }]}>
                        + {ad.addonName} (x{ad.quantity})
                      </Text>
                      <Text fontWeight="600" style={styles.addonLinePrice}>
                        {formatPrice(ad.price * ad.quantity)}
                      </Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Price & Stepper Row */}
              <View style={styles.itemBottomRow}>
                <Text variant="heading" fontWeight="800" style={styles.itemPrice}>
                  {formatPrice(item.lineTotal)}
                </Text>
                <View
                  style={[
                    styles.stepper,
                    { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                  ]}
                >
                  <Pressable
                    accessibilityLabel="Decrease quantity"
                    disabled={isItemBusy(item.id)}
                    onPress={() => handleQuantityChange(item, -1)}
                    style={[styles.stepperBtn, isItemBusy(item.id) && styles.stepperBtnDisabled]}
                  >
                    <Minus size={14} color={colors.ink} />
                  </Pressable>
                  <View style={styles.stepperValueWrap}>
                    {isItemBusy(item.id) ? (
                      <ActivityIndicator size="small" color={colors.ink} />
                    ) : (
                      <Text fontWeight="600" style={styles.stepperValue}>
                        {item.quantity}
                      </Text>
                    )}
                  </View>
                  <Pressable
                    accessibilityLabel="Increase quantity"
                    disabled={isItemBusy(item.id)}
                    onPress={() => handleQuantityChange(item, 1)}
                    style={[styles.stepperBtn, isItemBusy(item.id) && styles.stepperBtnDisabled]}
                  >
                    <Plus size={14} color={colors.ink} />
                  </Pressable>
                </View>
              </View>
            </View>
          ))}
        </View>

        {/* Coupons */}
        <View style={styles.sectionHeaderRow}>
          <Text fontWeight="600" style={styles.sectionTitle}>
            Coupons
          </Text>
        </View>
        {cart.coupon ? (
          <View
            style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <View style={styles.appliedCouponRow}>
              <View style={styles.couponPill}>
                <Tag size={16} color={colors.primary} />
                <Text fontWeight="800" style={[styles.couponCodeText, { color: colors.primary }]}>
                  {cart.coupon.code}
                </Text>
                <Text style={[styles.couponTitleText, { color: colors.inkMuted }]}>
                  • {formatPrice(cart.pricing.discount)} off
                </Text>
              </View>
              <Pressable
                onPress={handleRemoveCoupon}
                disabled={isRemovingCoupon}
                style={styles.removeCouponBtn}
              >
                <Text fontWeight="700" style={styles.removeCouponText}>
                  {isRemovingCoupon ? '...' : 'Remove'}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : (
          <Button
            label="Apply Coupon"
            variant="secondary"
            icon={<Tag size={16} color={colors.secondaryText} />}
            onPress={() => couponSheetRef.current?.present()}
          />
        )}

        {/* Additional Instructions */}
        <View style={styles.sectionHeaderRow}>
          <Text fontWeight="600" style={styles.sectionTitle}>
            Arrival Notes (Optional)
          </Text>
        </View>
        <TextInput
          value={orderNotes}
          onChangeText={setOrderNotes}
          placeholder="E.g. Ring doorbell, second floor, ask for Dr. Verma..."
          placeholderTextColor={colors.inkFaint}
          multiline
          numberOfLines={2}
          style={[
            styles.orderNotesInput,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              color: colors.ink,
            },
          ]}
        />

        {/* Bill Breakdown */}
        <View style={styles.sectionHeaderRow}>
          <Text fontWeight="600" style={styles.sectionTitle}>
            Bill Details
          </Text>
        </View>
        <View
          style={[styles.billCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <View style={styles.billRow}>
            <Text style={[styles.billLabel, { color: colors.inkMuted }]}>Items Subtotal</Text>
            <Text fontWeight="600" style={styles.billValue}>
              {formatPrice(cart.pricing.itemsSubtotal)}
            </Text>
          </View>

          {cart.pricing.addonsTotal > 0 && (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: colors.inkMuted }]}>
                Add-ons & Consumables
              </Text>
              <Text fontWeight="600" style={styles.billValue}>
                {formatPrice(cart.pricing.addonsTotal)}
              </Text>
            </View>
          )}

          {cart.pricing.discount > 0 && (
            <View style={styles.billRow}>
              <Text style={[styles.billLabel, { color: colors.success || '#16a34a' }]}>
                Coupon Discount
              </Text>
              <Text
                fontWeight="700"
                style={[styles.billValue, { color: colors.success || '#16a34a' }]}
              >
                - {formatPrice(cart.pricing.discount)}
              </Text>
            </View>
          )}

          <View style={styles.billRow}>
            <Text style={[styles.billLabel, { color: colors.inkMuted }]}>Taxes & GST</Text>
            <Text fontWeight="600" style={styles.billValue}>
              {formatPrice(cart.pricing.tax)}
            </Text>
          </View>

          {cart.pricing.platformFee > 0 ? (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: feeExpanded }}
                accessibilityLabel="Platform fee breakdown"
                onPress={() => setFeeExpanded((v) => !v)}
                style={styles.billRow}
              >
                <View style={styles.feeLabelRow}>
                  <Text style={[styles.billLabel, { color: colors.inkMuted }]}>Platform Fee</Text>
                  {feeExpanded ? (
                    <ChevronUp size={14} color={colors.inkMuted} />
                  ) : (
                    <ChevronDown size={14} color={colors.inkMuted} />
                  )}
                </View>
                <Text fontWeight="600" style={styles.billValue}>
                  {formatPrice(cart.pricing.platformFee)}
                </Text>
              </Pressable>
              {feeExpanded && cart.pricing.platformFeeBreakdown ? (
                <View style={[styles.feeBreakdown, { borderLeftColor: colors.border }]}>
                  {cart.pricing.platformFeeBreakdown.lines.map((line) => (
                    <View key={line.label} style={styles.billRow}>
                      <Text style={[styles.feeBreakdownText, { color: colors.inkMuted }]}>
                        {line.label}
                      </Text>
                      <Text style={[styles.feeBreakdownText, { color: colors.inkMuted }]}>
                        {formatPrice(line.amount)}
                      </Text>
                    </View>
                  ))}
                  {cart.pricing.platformFeeBreakdown.gst > 0 ? (
                    <View style={styles.billRow}>
                      <Text style={[styles.feeBreakdownText, { color: colors.inkMuted }]}>
                        GST on Platform fees
                        {cart.pricing.platformFeeBreakdown.gstRatePct != null
                          ? ` (${cart.pricing.platformFeeBreakdown.gstRatePct}%)`
                          : ''}
                      </Text>
                      <Text style={[styles.feeBreakdownText, { color: colors.inkMuted }]}>
                        {formatPrice(cart.pricing.platformFeeBreakdown.gst)}
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}
            </>
          ) : null}

          <View style={[styles.billDivider, { backgroundColor: colors.border }]} />

          <View style={styles.grandTotalRow}>
            <View>
              <Text variant="heading" fontWeight="800" style={styles.grandTotalLabel}>
                Grand Total
              </Text>
              <Text style={[styles.taxInclusiveText, { color: colors.inkMuted }]}>
                Inclusive of all taxes
              </Text>
            </View>
            <Text variant="heading" fontWeight="800" style={styles.grandTotalValue}>
              {formatPrice(cart.pricing.grandTotal)}
            </Text>
          </View>
        </View>
      </KeyboardAwareScrollView>

      {/* Sticky Bottom Bar */}
      <View
        style={[
          styles.bottomBar,
          { bottom: 0, paddingBottom: Math.max(insets.bottom, spacing.sm) },
        ]}
      >
        <View>
          <Text style={[styles.bottomAmountLabel, { color: BAR_MUTED }]}>Amount to Pay</Text>
          <Text
            variant="heading"
            fontWeight="800"
            style={[styles.bottomAmountValue, { color: BAR_TEXT }]}
          >
            {formatPrice(cart.pricing.grandTotal)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Payment method: ${PAYMENT_METHOD_LABEL[currentMethod]}. Change`}
            hitSlop={8}
            onPress={() => paymentSheetRef.current?.present()}
            style={styles.paymentMethodLink}
          >
            <Text
              fontWeight="500"
              numberOfLines={1}
              style={[styles.paymentMethodLinkText, { color: BAR_TEXT }]}
            >
              {PAYMENT_METHOD_LABEL[currentMethod]}
            </Text>
            <ChevronRight size={14} color={BAR_TEXT} />
          </Pressable>
        </View>
        <Button
          label={currentMethod === 'COD' ? 'Place Order with COD' : 'Pay & Book'}
          onPress={handleProceedToCheckout}
          loading={isCheckingOut || isPaying || isVerifyingPayment}
          variant="inverse"
          size="sm"
          fullWidth={false}
          style={styles.checkoutBtn}
        />
      </View>

      {attendeeOpen && (
        <AttendeeSheet
          selectedId={attendee?.id}
          onSelect={(attendeeId) => setSelection({ cartId: cart.id, attendeeId })}
          onDismiss={() => setAttendeeOpen(false)}
        />
      )}
      {/* Address Selector Bottom Sheet */}
      <AddressSheet ref={addressSheetRef} onSelect={handleSelectAddress} />

      {/* Coupon Bottom Sheet */}
      <CouponSheet ref={couponSheetRef} />

      {/* Payment Option Bottom Sheet */}
      <PaymentMethodSheet
        ref={paymentSheetRef}
        value={currentMethod}
        onSelect={setSelectedPaymentMethod}
        isOnlineEnabled={!!paymentOptions?.isOnlineEnabled}
        isCodEnabled={!!paymentOptions?.isCodEnabled}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  emptyIcon: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  emptyTitle: {
    fontSize: 18,
  },
  emptySubtitle: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
  },
  sectionHeaderRow: {
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    fontSize: 15,
  },
  card: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  addressLine: {
    fontSize: 13,
  },
  addressError: {
    marginTop: spacing.xs,
    fontSize: 13,
  },
  addressHeaderRow: {
    // First section: the scroll content's paddingTop already spaces it from the header.
    marginTop: 0,
  },
  selectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  changeLink: {
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  itemsList: {
    gap: spacing.sm,
  },
  itemCard: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  itemThumb: {
    width: 48,
    height: 48,
    borderRadius: radii.sm,
  },
  itemInfo: {
    flex: 1,
  },
  itemName: {
    fontSize: 15,
  },
  itemVariant: {
    fontSize: 12,
    marginTop: 2,
  },
  trashBtn: {
    padding: 4,
  },
  addonsWrap: {
    borderTopWidth: 1,
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    gap: 2,
  },
  addonLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  addonLineName: {
    fontSize: 12,
  },
  addonLinePrice: {
    fontSize: 12,
  },
  itemBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
  },
  itemPrice: {
    fontSize: 16,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnDisabled: {
    opacity: 0.4,
  },
  stepperValueWrap: {
    minWidth: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    textAlign: 'center',
    fontSize: 14,
  },
  appliedCouponRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  couponPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  couponCodeText: {
    fontSize: 14,
  },
  couponTitleText: {
    fontSize: 13,
  },
  removeCouponBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  removeCouponText: {
    color: '#ef4444',
    fontSize: 13,
  },
  orderNotesInput: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    fontSize: 13,
    minHeight: 56,
  },
  billCard: {
    borderRadius: radii.md,
    borderWidth: 1,
    padding: spacing.md,
    gap: spacing.xs,
  },
  billRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  billLabel: {
    fontSize: 13,
  },
  billValue: {
    fontSize: 13,
  },
  feeLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  feeBreakdown: {
    marginLeft: 2,
    paddingLeft: spacing.sm,
    borderLeftWidth: 1,
    gap: 2,
  },
  feeBreakdownText: {
    fontSize: 12,
  },
  billDivider: {
    height: 1,
    marginVertical: spacing.xs,
  },
  grandTotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  grandTotalLabel: {
    fontSize: 16,
  },
  taxInclusiveText: {
    fontSize: 11,
    marginTop: 2,
  },
  grandTotalValue: {
    fontSize: 20,
  },
  trustBadges: {
    gap: spacing.sm,
    marginTop: spacing.lg,
    paddingHorizontal: spacing.sm,
  },
  trustBadgeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  // 14px icon nudged down 2px to sit centred on the 18px first text line.
  trustBadgeIcon: {
    marginTop: 2,
  },
  trustBadgeText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 18,
    textAlign: 'left',
  },
  bottomBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: BAR_BG,
    elevation: 10,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  bottomAmountLabel: {
    fontSize: 11,
  },
  bottomAmountValue: {
    fontSize: 18,
  },
  paymentMethodLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  paymentMethodLinkText: {
    fontSize: 12,
    textDecorationLine: 'underline',
  },
  checkoutBtn: {
    minWidth: 150,
    minHeight: 44,
  },
});
