import { forwardRef, useState } from 'react';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { TicketPercent } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { Button, Input, Text, spacing, useTheme, useToast } from '@ub/ui';
import { useApplyCoupon } from '../hooks/useCart';

/**
 * "Apply coupon" bottom sheet: code input + Apply on top, available coupons
 * below. TrueSheet lifts itself above the keyboard, so the input stays visible.
 */
export const CouponSheet = forwardRef<TrueSheet>(function CouponSheet(_props, ref) {
  const { colors } = useTheme();
  const { showToast } = useToast();
  const { mutate: applyCoupon, isPending } = useApplyCoupon();
  const [code, setCode] = useState('');
  // Errors are shown inline: toasts render in the app's own view tree, which
  // sits *below* TrueSheet's native modal, so a toast here would be hidden.
  const [error, setError] = useState<string | null>(null);

  const handleApply = () => {
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Please enter a coupon code');
      return;
    }
    setError(null);
    applyCoupon(trimmed, {
      onSuccess: async () => {
        setCode('');
        // Toast only after the sheet is gone, so it isn't drawn behind it.
        if (ref && 'current' in ref) await ref.current?.dismiss();
        showToast('Coupon applied successfully!');
      },
      onError: (err) => setError(err.message || 'Invalid coupon code'),
    });
  };

  return (
    <TrueSheet
      ref={ref}
      detents={[0.55, 0.85]}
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
            onSubmitEditing={handleApply}
            editable={!isPending}
            style={styles.input}
          />
          <Button label="Apply" onPress={handleApply} loading={isPending} fullWidth={false} />
        </View>
        {error ? (
          <Text accessibilityRole="alert" style={[styles.error, { color: colors.error }]}>
            {error}
          </Text>
        ) : null}

        {/* ponytail: no list-coupons API yet — render the list here once it exists. */}
        <View style={styles.empty}>
          <TicketPercent size={28} color={colors.inkFaint} />
          <Text fontWeight="500" style={{ color: colors.ink }}>
            No coupons available
          </Text>
          <Text style={[styles.emptyHint, { color: colors.inkMuted }]}>
            Have a code? Enter it above.
          </Text>
        </View>
      </View>
    </TrueSheet>
  );
});

const styles = StyleSheet.create({
  content: { paddingVertical: spacing.lg, paddingHorizontal: spacing.md, gap: spacing.md },
  title: { fontSize: 18 },
  inputRow: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.sm },
  input: { flex: 1 },
  empty: { alignItems: 'center', gap: spacing.xs, paddingVertical: spacing.xl },
  emptyHint: { fontSize: 13 },
  error: { fontSize: 13, marginTop: -spacing.xs },
});
