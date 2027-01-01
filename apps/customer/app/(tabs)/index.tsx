import { useTabBarClearance } from '../../hooks/useTabBarClearance';
import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import type { TrueSheet } from '@lodev09/react-native-true-sheet';
import { BlurTargetView, BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronDown } from 'lucide-react-native';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  View,
  useAnimatedValue,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, Text, useTheme } from '@ub/ui';
import type { HomeHeaderConfig, HomeHeaderGradientDirection } from '@ub/shared-types';
import type { SelectedAddress } from '../../lib/store/locationStore';
import { AddressSheet } from '../../components/AddressSheet';
import {
  FLOATING_CART_BAR_HEIGHT,
  FloatingCartBar,
  useFloatingCartBarVisible,
} from '../../components/FloatingCartBar';
import { HomeSections } from '../../components/HomeSections';
import { HomeSearchRow } from '../../components/HomeSearchRow';
import { PromoBanners } from '../../components/PromoBanners';
import { ProfileIcon } from '../../components/TabIcons';
import { SupportIcon } from '../../components/SupportIcon';
import { contactSupport } from '../../lib/support';
import { TopIconsGrid } from '../../components/TopIconsGrid';
import { useHomeFeed } from '../../hooks/useHomeFeed';
import { useLocationStore } from '../../lib/store/locationStore';

function foregroundBrightness(hex: string) {
  const rgb = hex.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
  const red = parseInt(rgb.slice(1, 3), 16);
  const green = parseInt(rgb.slice(3, 5), 16);
  const blue = parseInt(rgb.slice(5, 7), 16);
  return 0.299 * red + 0.587 * green + 0.114 * blue;
}

const GRADIENT_POINTS: Record<
  HomeHeaderGradientDirection,
  { start: { x: number; y: number }; end: { x: number; y: number } }
> = {
  LEFT_TO_RIGHT: { start: { x: 0, y: 0.5 }, end: { x: 1, y: 0.5 } },
  RIGHT_TO_LEFT: { start: { x: 1, y: 0.5 }, end: { x: 0, y: 0.5 } },
  TOP_TO_BOTTOM: { start: { x: 0.5, y: 0 }, end: { x: 0.5, y: 1 } },
  BOTTOM_TO_TOP: { start: { x: 0.5, y: 1 }, end: { x: 0.5, y: 0 } },
  DIAGONAL_TOP_LEFT_TO_BOTTOM_RIGHT: { start: { x: 0, y: 0 }, end: { x: 1, y: 1 } },
  DIAGONAL_TOP_RIGHT_TO_BOTTOM_LEFT: { start: { x: 1, y: 0 }, end: { x: 0, y: 1 } },
  DIAGONAL_BOTTOM_LEFT_TO_TOP_RIGHT: { start: { x: 0, y: 1 }, end: { x: 1, y: 0 } },
  DIAGONAL_BOTTOM_RIGHT_TO_TOP_LEFT: { start: { x: 1, y: 1 }, end: { x: 0, y: 0 } },
};

/** The color container's fill — a gradient or solid color from the home feed's `header`, falling back to the theme's primary while it loads. */
function HeaderFill({
  header,
  fallback,
  style,
}: {
  header?: HomeHeaderConfig;
  fallback: string;
  style: StyleProp<ViewStyle>;
}) {
  if (
    header?.backgroundType === 'GRADIENT' &&
    header.gradientColors &&
    header.gradientColors.length >= 2
  ) {
    const points = GRADIENT_POINTS[header.gradientDirection ?? 'LEFT_TO_RIGHT'];
    return (
      <LinearGradient
        colors={header.gradientColors as [string, string, ...string[]]}
        start={points.start}
        end={points.end}
        style={style}
      />
    );
  }
  return <View style={[style, { backgroundColor: header?.solidColor ?? fallback }]} />;
}

export default function HomeScreen() {
  const tabClearance = useTabBarClearance();
  const { colors } = useTheme();
  const cartBarVisible = useFloatingCartBarVisible();
  const insets = useSafeAreaInsets();
  const { data: homeFeed, isLoading } = useHomeFeed();
  const selectedAddress = useLocationStore((s) => s.address);
  const hydrateLocation = useLocationStore((s) => s.hydrate);
  const setSelectedAddress = useLocationStore((s) => s.setAddress);
  const addressSheetRef = useRef<TrueSheet>(null);

  // One continuous background spans the fixed header and the carousel at rest.
  const feedRef = useRef<View>(null);
  const scrollY = useAnimatedValue(0);
  // Cover the blur tint with the matching full-height fill until content scrolls under the bar.
  const fillOpacity = scrollY.interpolate({
    inputRange: [0, 32],
    outputRange: [1, 0.65],
    extrapolate: 'clamp',
  });
  const [headerHeight, setHeaderHeight] = useState(0);
  const [bannerHeight, setBannerHeight] = useState(0);

  useEffect(() => {
    hydrateLocation();
  }, [hydrateLocation]);

  const handleSelectAddress = (address: SelectedAddress) => {
    setSelectedAddress(address);
    addressSheetRef.current?.dismiss();
  };

  const foreground = homeFeed?.header?.foregroundColor ?? '#FFFFFF';
  const brightness = foregroundBrightness(foreground);
  const statusStyle = isLoading || brightness < 128 ? 'dark' : 'light';

  // Tabs stay mounted. Only the focused home screen owns this status bar style.
  useFocusEffect(
    useCallback(() => {
      setStatusBarStyle(statusStyle);
      return () => setStatusBarStyle('dark');
    }, [statusStyle]),
  );

  const appBarHeight = insets.top + headerHeight;
  const backdropHeight = appBarHeight + bannerHeight;

  if (isLoading) {
    return (
      <View style={[styles.loadingRoot, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <BlurTargetView ref={feedRef} style={styles.root}>
        <View style={[styles.backdrop, { height: backdropHeight }]}>
          <HeaderFill
            header={homeFeed?.header}
            fallback={colors.primary}
            style={StyleSheet.absoluteFill}
          />
        </View>

        <Animated.ScrollView
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: true,
          })}
          scrollEventThrottle={16}
          style={styles.scroll}
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: appBarHeight },
            // Room for the floating cart bar so the last section can scroll above it.
            {
              paddingBottom:
                tabClearance + (cartBarVisible ? FLOATING_CART_BAR_HEIGHT + spacing.sm : 0),
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={styles.bannersWrap}
            onLayout={(event) => setBannerHeight(event.nativeEvent.layout.height)}
          >
            <PromoBanners
              key={homeFeed?.header?.activeCarousel ?? 'PROMO'}
              banners={homeFeed?.promoBanners ?? []}
            />
          </View>

          <View style={[styles.body, { backgroundColor: colors.background }]}>
            <TopIconsGrid topIcons={homeFeed?.topIcons ?? []} />
            <HomeSections sections={homeFeed?.sections ?? []} />
          </View>
        </Animated.ScrollView>
      </BlurTargetView>

      <View style={[styles.appBar, { paddingTop: insets.top }]}>
        <BlurView
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          blurTarget={feedRef}
          blurMethod="dimezisBlurView"
          intensity={60}
          tint={statusStyle === 'light' ? 'dark' : 'light'}
        />
        <Animated.View
          pointerEvents="none"
          style={[styles.backdrop, { height: backdropHeight, opacity: fillOpacity }]}
        >
          <HeaderFill
            header={homeFeed?.header}
            fallback={colors.primary}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
        <View onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
          <View style={styles.locationRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Profile"
              onPress={() => router.push('/account')}
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <View style={styles.avatar}>
                <ProfileIcon color="#fff" size={23} />
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityHint="Choose a delivery address"
              style={({ pressed }) => [styles.addressButton, pressed && styles.pressed]}
              onPress={() => addressSheetRef.current?.present()}
            >
              <View style={styles.deliveryRow}>
                <Text fontWeight="800" style={[styles.deliveryLabel, { color: foreground }]}>
                  Delivering to
                </Text>
                <ChevronDown color={foreground} size={15} strokeWidth={2.5} />
              </View>
              <Text
                fontWeight="500"
                style={[styles.locationLabel, { color: foreground }]}
                numberOfLines={1}
              >
                {selectedAddress?.formattedAddress || 'Select delivery address'}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Contact support"
              onPress={contactSupport}
              style={({ pressed }) => [styles.headerAction, pressed && styles.pressed]}
            >
              <SupportIcon color={foreground} size={23} />
            </Pressable>
          </View>

          <View style={styles.navRow}>
            <HomeSearchRow search={homeFeed?.search} onPressSearch={() => router.push('/search')} />
          </View>
        </View>
      </View>

      <FloatingCartBar aboveTabBar />

      <AddressSheet ref={addressSheetRef} onSelect={handleSelectAddress} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  loadingRoot: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0 },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
    paddingLeft: spacing.md - 3,
    paddingRight: spacing.md - 8,
    paddingTop: spacing.sm,
  },
  headerAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressButton: { flex: 1, minHeight: 44, justifyContent: 'center' },
  deliveryRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  deliveryLabel: { fontSize: 15, lineHeight: 21 },
  locationLabel: { fontSize: 13, lineHeight: 18 },
  pressed: { opacity: 0.6 },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
  },
  appBar: { position: 'absolute', top: 0, left: 0, right: 0, overflow: 'hidden' },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  bannersWrap: { paddingTop: spacing.xs },
  body: { flex: 1, minHeight: 400, paddingTop: spacing.sm },
});
