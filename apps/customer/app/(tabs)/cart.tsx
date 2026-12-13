import React, { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { Image } from 'expo-image';
import type { TrueSheet } from '@lodev09/react-native-true-sheet';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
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
import { AddressSheet } from '../../components/AddressSheet';
import { CouponSheet } from '../../components/CouponSheet';
import { PAYMENT_METHOD_LABEL, PaymentMethodSheet } from '../../components/PaymentMethodSheet';
import { TabHeader } from '../../components/TabHeader';
import { CartIcon } from '../../components/CartIcon';
import {
  useCart,
  useCheckout,
  usePaymentOptions,
  useRemoveCartItem,
  useRemoveCoupon,
  useUpdateCartItem,
} from '../../hooks/useCart';
import { createLogger } from '../../lib/logger';
import { openRazorpayCheckout, type RazorpaySuccessPayload } from '../../lib/razorpay';
import { useLocationStore, type SelectedAddress } from '../../lib/store/locationStore';
import { useAuthStore } from '../../lib/store/authStore';
import { useOnboardingFlowStore } from '../../lib/store/onboardingFlowStore';
import { useAddresses } from '../../hooks/useAddresses';
import { addAddress } from '../../services/address.service';
import { verifyPayment } from '../../services/payment.service';

// Sticky checkout bar: black surface with white text and a white CTA.
const BAR_BG = '#000000';
const BAR_TEXT = '#FFFFFF';
const BAR_MUTED = 'rgba(255,255,255,0.6)';

const paymentLog = createLogger('Payment');

export default function CartScreen() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();

  // Dark status bar icons on Cart's white background. Tabs stay mounted, so
  // Home's light style would otherwise carry over — set it on every focus.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle('dark');
    }, []),
  );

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

  const selectedAddress = useLocationStore((s) => s.address);
  const setSelectedAddress = useLocationStore((s) => s.setAddress);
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
  const customerName: string = rawName || rawFullName || 'Care Patient';

  const getAddressDisplayText = (addr: SelectedAddress | null): string => {
    if (!addr) return '';
    const anyAddr = addr as any;
    if (anyAddr.formattedAddress) return anyAddr.formattedAddress;
    if (anyAddr.formattedAddr) return anyAddr.formattedAddr;
    const parts = [anyAddr.flatNo, anyAddr.areaText, anyAddr.landmark].filter(Boolean);
    if (parts.length > 0) return parts.join(', ');
    if (anyAddr.shortLine) return anyAddr.shortLine;
    return '';
  };

  const addressText = getAddressDisplayText(selectedAddress);
  const savedAddressId =
    selectedAddress && 'id' in selectedAddress ? selectedAddress.id : undefined;
  const addressLabel =
    selectedAddress && 'label' in selectedAddress ? selectedAddress.label : 'Home';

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

  const { data: savedAddresses } = useAddresses();

  // Sync selectedAddress with live savedAddresses from database:
  // 1. If selectedAddress has an ID that no longer exists in DB, fall back to default or clear it
  // 2. If no address is selected, auto-select the default saved address from account
  React.useEffect(() => {
    if (!savedAddresses) return;
    if (savedAddresses.length > 0) {
      const exists =
        selectedAddress &&
        'id' in selectedAddress &&
        savedAddresses.some((a) => a.id === selectedAddress.id);
      if (!exists) {
        const defaultAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
        if (defaultAddr) {
          setSelectedAddress(defaultAddr);
        }
      }
    } else if (selectedAddress && 'id' in selectedAddress) {
      // All saved addresses were deleted from backend database — clear stale cached address
      setSelectedAddress(null as any);
    }
  }, [selectedAddress, savedAddresses, setSelectedAddress]);

  const handleSelectAddress = (address: SelectedAddress) => {
    setSelectedAddress(address);
    addressSheetRef.current?.dismiss();
  };

  const handleProceedToCheckout = async () => {
    if (!cart || cart.items.length === 0) {
      showToast('Your cart is empty', 'error');
      return;
    }

    if (!selectedAddress) {
      Alert.alert(
        'Delivery Address Required',
        'Please select or add a service delivery address with house/flat number.',
        [
          { text: 'Choose Address', onPress: () => addressSheetRef.current?.present() },
          { text: 'Cancel', style: 'cancel' },
        ],
      );
      return;
    }

    // Resolve address ID (from saved address or auto-save resolved address)
    let finalAddressId =
      'id' in selectedAddress && selectedAddress.id ? selectedAddress.id : undefined;

    if (!finalAddressId) {
      if ('coordinates' in selectedAddress && selectedAddress.coordinates) {
        try {
          const newAddr = await addAddress({
            label: 'Home',
            flatNo: '1',
            areaText: selectedAddress.shortLine || selectedAddress.city || 'Area',
            formattedAddr: selectedAddress.formattedAddress,
            latitude: selectedAddress.coordinates.latitude,
            longitude: selectedAddress.coordinates.longitude,
            isDefault: true,
          });
          finalAddressId = newAddr.id;
          setSelectedAddress(newAddr);
        } catch (err: any) {
          const msg =
            err?.response?.data?.message ||
            err?.message ||
            'Could not save this address. Please select a serviceable saved address.';
          Alert.alert('Service Address Required', msg, [
            { text: 'Choose Address', onPress: () => addressSheetRef.current?.present() },
            { text: 'OK', style: 'cancel' },
          ]);
          return;
        }
      } else {
        Alert.alert(
          'Service Address Required',
          'Please select or add a saved service address with valid coordinates.',
          [
            { text: 'Choose Address', onPress: () => addressSheetRef.current?.present() },
            { text: 'Cancel', style: 'cancel' },
          ],
        );
        return;
      }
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
      addressId: finalAddressId,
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
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 110 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        bottomOffset={spacing.lg}
      >
        {/* Service Delivery Address Card */}
        <View style={[styles.sectionHeaderRow, styles.addressHeaderRow]}>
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
              ? `${addressLabel} · ${addressText}`
              : 'No address selected. Tap to choose.'}
          </Text>
        </Pressable>

        {/* Selected Services & Items */}
        <View style={styles.sectionHeaderRow}>
          <Text fontWeight="600" style={styles.sectionTitle}>
            Care Services Selected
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
                  {item.notes ? (
                    <Text style={[styles.itemNotes, { color: colors.inkMuted }]}>
                      Note: {item.notes}
                    </Text>
                  ) : null}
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
            Arrival Notes for Crew (Optional)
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

        {/* Security / Safety Trust Badges — one point per line */}
        <View style={styles.trustBadges}>
          <View style={styles.trustBadgeRow}>
            <ShieldCheck size={14} color={colors.primary} style={styles.trustBadgeIcon} />
            <Text style={[styles.trustBadgeText, { color: colors.inkMuted }]}>
              100% Background-verified Caregivers
            </Text>
          </View>
          <View style={styles.trustBadgeRow}>
            <Lock size={14} color={colors.primary} style={styles.trustBadgeIcon} />
            <Text style={[styles.trustBadgeText, { color: colors.inkMuted }]}>
              Secure Payment Protection
            </Text>
          </View>
        </View>
      </KeyboardAwareScrollView>

      {/* Sticky Bottom Bar */}
      <View style={[styles.bottomBar, { paddingBottom: spacing.sm }]}>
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
    paddingHorizontal: spacing.xl,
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
    paddingHorizontal: spacing.lg,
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
  addressHeaderRow: {
    // First section: the scroll content's paddingTop already spaces it from the header.
    marginTop: 0,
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
  itemNotes: {
    fontSize: 11,
    marginTop: 4,
    fontStyle: 'italic',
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
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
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
