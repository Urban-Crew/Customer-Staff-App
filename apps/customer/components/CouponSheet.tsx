import { forwardRef, useState } from 'react';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { Tag, TicketPercent } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Input, Text, formatPrice, radii, spacing, useTheme, useToast } from '@ub/ui';
import { useApplyCoupon, useAvailableCoupons } from '../hooks/useCart';

/**
 * "Apply coupon" bottom sheet: code input + Apply on top, available coupons
 * below. TrueSheet lifts itself above the keyboard, so the input stays visible.
 */
export const CouponSheet = forwardRef<TrueSheet>(function CouponSheet(_props, ref) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { mutate: applyCoupon, isPending } = useApplyCoupon();
  const { data: coupons, isLoading: loadingCoupons } = useAvailableCoupons();
  const [code, setCode] = useState('');
  const [applyingCode, setApplyingCode] = useState<string | null>(null);
  // Errors are shown inline: toasts render in the app's own view tree, which
  // sits *below* TrueSheet's native modal, so a toast here would be hidden.
  const [error, setError] = useState<string | null>(null);

  const submitCode = (targetCode: string) => {
    const trimmed = targetCode.trim();
    if (!trimmed) {
      setError('Please enter a coupon code');
      return;
    }
    setError(null);
    setApplyingCode(trimmed);
    applyCoupon(trimmed, {
      onSuccess: async () => {
        setCode('');
        setApplyingCode(null);
        // Toast only after the sheet is gone, so it isn't drawn behind it.
        if (ref && 'current' in ref) await ref.current?.dismiss();
        showToast('Coupon applied successfully!');
      },
      onError: (err) => {
        setApplyingCode(null);
        setError(err.message || 'Invalid coupon code');
      },
    });
  };

  return (
    <TrueSheet
      ref={ref}
      detents={[0.6, 0.88]}
      grabber
      cornerRadius={24}
      backgroundColor={colors.background}
    >
      <View style={styles.content}>
        <Text variant="heading" fontWeight="600" style={[styles.title, { color: colors.ink }]}>
          Apply coupon
        </Text>

        <View style={styles.inputRow}>
          <Input
            value={code}
            onChangeText={(text) => {
              setCode(text);
              setError(null);
            }}
            error={!!error}
            placeholder="Enter coupon code"
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => submitCode(code)}
            editable={!isPending}
            style={styles.input}
          />
          <Button
            label="Apply"
            onPress={() => submitCode(code)}
            loading={isPending && applyingCode === code.trim()}
            fullWidth={false}
          />
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={[styles.error, { color: colors.error }]}>
            {error}
          </Text>
        ) : null}

        <Text fontWeight="600" style={[styles.sectionLabel, { color: colors.inkMuted }]}>
          AVAILABLE OFFERS
        </Text>

        {loadingCoupons ? (
          <View style={styles.empty}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : !coupons || coupons.length === 0 ? (
          <View style={styles.empty}>
            <TicketPercent size={28} color={colors.inkFaint} />
            <Text fontWeight="500" style={{ color: colors.ink }}>
              No coupons available
            </Text>
            <Text style={[styles.emptyHint, { color: colors.inkMuted }]}>
              Have a code? Enter it above.
            </Text>
          </View>
        ) : (
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {coupons.map((coupon) => {
              const benefit =
                coupon.discountType === 'PERCENTAGE'
                  ? `${coupon.discountValue}% OFF${
                      coupon.maxDiscount ? ` (up to ${formatPrice(coupon.maxDiscount)})` : ''
                    }`
                  : `${formatPrice(coupon.discountValue)} OFF`;

              return (
                <View
                  key={coupon.id}
                  style={[
                    styles.couponCard,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                  ]}
                >
                  <View style={styles.couponTop}>
                    <View style={[styles.codeBadge, { backgroundColor: colors.surfaceSubtle }]}>
                      <Tag size={13} color={colors.primary} />
                      <Text fontWeight="700" style={[styles.codeText, { color: colors.primary }]}>
                        {coupon.code}
                      </Text>
                    </View>
                    <Pressable
                      disabled={isPending}
                      onPress={() => submitCode(coupon.code)}
                      style={({ pressed }) => [{ opacity: pressed || isPending ? 0.6 : 1 }]}
                    >
                      <Text fontWeight="700" style={{ color: colors.primary, fontSize: 13 }}>
                        {isPending && applyingCode === coupon.code ? 'Applying…' : 'APPLY'}
                      </Text>
                    </Pressable>
                  </View>
                  <Text fontWeight="600" style={{ color: colors.ink, fontSize: 14 }}>
                    {benefit} · {coupon.title}
                  </Text>
                  {coupon.description ? (
                    <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                      {coupon.description}
                    </Text>
                  ) : null}
                  {coupon.minOrder > 0 ? (
                    <Text style={{ color: colors.inkFaint, fontSize: 11 }}>
                      Min. order {formatPrice(coupon.minOrder)}
                      {coupon.firstOrderOnly ? ' · First order only' : ''}
                    </Text>
                  ) : null}
                </View>
              );
            })}
          </ScrollView>
        )}
      </View>
    </TrueSheet>
  );
});

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md, flex: 1 },
  title: { fontSize: 18 },
  inputRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  input: { flex: 1 },
  sectionLabel: { fontSize: 11, letterSpacing: 0.6, marginTop: spacing.xs },
  list: { maxHeight: 320 },
  couponCard: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 6,
    marginBottom: spacing.sm,
  },
  couponTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  codeText: { fontSize: 12, letterSpacing: 0.5 },
  empty: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  emptyHint: { fontSize: 13 },
  error: { fontSize: 13, marginTop: -spacing.xs },
});
