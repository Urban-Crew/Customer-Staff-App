import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { spacing, Text, useTheme, formatPrice } from '@ub/ui';
import { useCart } from '../hooks/useCart';
import { CartIcon } from './CartIcon';

// Shared across screens so closing the bar on one screen keeps it closed on
// the next. Stores the cart state at dismissal — any cart change brings it back.
const useCartBarDismissal = create<{
  dismissedKey: string | null;
  dismiss: (key: string) => void;
}>((set) => ({
  dismissedKey: null,
  dismiss: (key) => set({ dismissedKey: key }),
}));

interface FloatingCartBarProps {
  /**
   * True on tab screens: overlays content, flush on top of the bottom tab bar.
   * Otherwise render it as the last child of the screen's column layout.
   */
  aboveTabBar?: boolean;
}

export function FloatingCartBar({ aboveTabBar = false }: FloatingCartBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { data: cart } = useCart();
  const dismissedKey = useCartBarDismissal((s) => s.dismissedKey);
  const dismiss = useCartBarDismissal((s) => s.dismiss);

  if (!cart || cart.itemCount === 0) return null;

  const cartKey = `${cart.itemCount}:${cart.pricing.grandTotal}`;
  if (dismissedKey === cartKey) return null;

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.success },
        // On tab screens it overlays the content, flush on the tab bar. Elsewhere
        // it's the last row of the screen (below any footer button, never over
        // it) and extends the green under the home indicator.
        aboveTabBar ? styles.overlay : { paddingBottom: insets.bottom },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="View cart"
        onPress={() => router.push('/cart')}
        style={({ pressed }) => [styles.main, pressed && styles.pressed]}
      >
        <CartIcon color="#fff" size={20} />
        <Text fontWeight="600" style={styles.summary}>
          {cart.itemCount} {cart.itemCount === 1 ? 'item' : 'items'} ·{' '}
          {formatPrice(cart.pricing.grandTotal)}
        </Text>
        <Text fontWeight="500" style={styles.viewCart}>
          View Cart
        </Text>
        <ChevronRight size={18} color="#fff" />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Hide cart bar"
        hitSlop={8}
        onPress={() => dismiss(cartKey)}
        style={({ pressed }) => [styles.close, pressed && styles.pressed]}
      >
        <X size={18} color="#fff" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'stretch' },
  overlay: { position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 99 },
  main: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: spacing.md,
  },
  summary: { flex: 1, color: '#fff', fontSize: 14 },
  viewCart: { color: '#fff', fontSize: 14 },
  close: {
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    borderLeftWidth: StyleSheet.hairlineWidth,
    borderLeftColor: 'rgba(255, 255, 255, 0.35)',
    marginVertical: spacing.sm,
    marginLeft: spacing.sm,
  },
  pressed: { opacity: 0.75 },
});
