import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';
import { spacing, Text, useTheme, formatPrice } from '@ub/ui';
import { useTabBarClearance } from '../hooks/useTabBarClearance';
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

/** Height of the bar's tappable row — screens pad their scroll content by this when it overlays them. */
export const FLOATING_CART_BAR_HEIGHT = 52;

/**
 * Whether the floating cart bar is showing (cart has items and the user hasn't
 * dismissed it for this cart state). Screens where it overlays content use this
 * to add bottom padding so their last item can scroll above it.
 */
export function useFloatingCartBarVisible(): boolean {
  const { data: cart } = useCart();
  const dismissedKey = useCartBarDismissal((s) => s.dismissedKey);
  if (!cart || cart.itemCount === 0) return false;
  return dismissedKey !== `${cart.itemCount}:${cart.pricing.grandTotal}`;
}

interface FloatingCartBarProps {
  /**
   * True on tab screens: overlays content, above the floating navigation.
   * Otherwise render it as the last child of the screen's column layout.
   */
  aboveTabBar?: boolean;
}

export function FloatingCartBar({ aboveTabBar = false }: FloatingCartBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const tabClearance = useTabBarClearance();
  const { data: cart } = useCart();
  const visible = useFloatingCartBarVisible();
  const dismiss = useCartBarDismissal((s) => s.dismiss);

  if (!visible || !cart) return null;

  const cartKey = `${cart.itemCount}:${cart.pricing.grandTotal}`;

  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.success },
        // On tab screens it overlays the content, above the navigation. Elsewhere
        // it's the last row of the screen (below any footer button, never over
        // it) and extends the green under the home indicator.
        aboveTabBar ? [styles.overlay, { bottom: tabClearance }] : { paddingBottom: insets.bottom },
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
  overlay: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    borderRadius: 26,
    zIndex: 99,
  },
  main: {
    flex: 1,
    minHeight: FLOATING_CART_BAR_HEIGHT,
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
