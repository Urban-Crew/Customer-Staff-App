import { forwardRef, type ReactNode } from 'react';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { Banknote, CreditCard } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';
import { radii, spacing, Text, useTheme } from '@ub/ui';
import type { PaymentMethod } from '@ub/shared-types';

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  ONLINE: 'Online Payment',
  COD: 'Cash on Delivery',
};

export interface PaymentMethodSheetProps {
  value: PaymentMethod;
  onSelect: (method: PaymentMethod) => void;
  isOnlineEnabled: boolean;
  isCodEnabled: boolean;
}

/** Payment option picker, opened from the cart's sticky "Amount to Pay" bar. */
export const PaymentMethodSheet = forwardRef<TrueSheet, PaymentMethodSheetProps>(
  function PaymentMethodSheet({ value, onSelect, isOnlineEnabled, isCodEnabled }, ref) {
    const { colors } = useTheme();

    const options: {
      method: PaymentMethod;
      enabled: boolean;
      subtitle: string;
      icon: ReactNode;
    }[] = [
      {
        method: 'ONLINE',
        enabled: isOnlineEnabled,
        subtitle: 'UPI (GPay, PhonePe, Paytm), Cards, NetBanking',
        icon: <CreditCard size={20} color={colors.primary} />,
      },
      {
        method: 'COD',
        enabled: isCodEnabled,
        subtitle: 'Pay cash to assigned crew upon arrival / service completion',
        icon: <Banknote size={20} color={colors.primary} />,
      },
    ];

    const handleSelect = (method: PaymentMethod) => {
      onSelect(method);
      if (ref && 'current' in ref) ref.current?.dismiss();
    };

    return (
      <TrueSheet
        ref={ref}
        detents={['auto']}
        grabber
        cornerRadius={24}
        backgroundColor={colors.background}
      >
        <View style={styles.content}>
          <Text variant="heading" fontWeight="600" style={[styles.title, { color: colors.ink }]}>
            Payment option
          </Text>

          {options.map(({ method, enabled, subtitle, icon }) => {
            const selected = value === method;
            return (
              <Pressable
                key={method}
                accessibilityRole="radio"
                accessibilityState={{ selected, disabled: !enabled }}
                disabled={!enabled}
                onPress={() => handleSelect(method)}
                style={[
                  styles.card,
                  {
                    backgroundColor: colors.surface,
                    borderColor: selected ? colors.primary : colors.border,
                    borderWidth: selected ? 2 : 1,
                    opacity: enabled ? 1 : 0.6,
                  },
                ]}
              >
                <View style={styles.left}>
                  <View
                    style={[
                      styles.radioOuter,
                      { borderColor: selected ? colors.primary : colors.border },
                    ]}
                  >
                    {selected ? (
                      <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
                    ) : null}
                  </View>
                  <View style={[styles.iconWrap, { backgroundColor: colors.surfaceSubtle }]}>
                    {icon}
                  </View>
                  <View style={styles.text}>
                    <Text fontWeight="600" style={[styles.name, { color: colors.ink }]}>
                      {PAYMENT_METHOD_LABEL[method]}
                    </Text>
                    <Text style={[styles.sub, { color: colors.inkMuted }]}>{subtitle}</Text>
                  </View>
                </View>
                {!enabled ? (
                  <View style={[styles.badge, { backgroundColor: colors.surfaceSubtle }]}>
                    <Text style={[styles.badgeText, { color: colors.inkMuted }]}>
                      Disabled by Admin
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}
        </View>
      </TrueSheet>
    );
  },
);

const styles = StyleSheet.create({
  content: { paddingVertical: spacing.lg, paddingHorizontal: spacing.md, gap: spacing.sm },
  title: { fontSize: 18, marginBottom: spacing.xs },
  card: {
    borderRadius: radii.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  left: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1 },
  name: { fontSize: 14 },
  sub: { fontSize: 12, marginTop: 2 },
  badge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radii.sm },
  badgeText: { fontSize: 11 },
});
