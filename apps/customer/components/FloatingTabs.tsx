import { useState } from 'react';
import { Animated, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SvgXml } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { MaterialTopTabBarProps } from 'expo-router/js-top-tabs';
import { Text, useTheme } from '@ub/ui';
import { CalendarIcon } from './TabIcons';
import { TAB_HEIGHT, TAB_GAP, useTabBarClearance } from '../hooks/useTabBarClearance';

const ICON_SIZE = 21;
const homeSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><path d="m38.22 17-1.95-1.59v-5.25a1.4 1.4 0 1 0-2.79 0v2.93L28.43 9a7 7 0 0 0-8.86 0l-9.79 8a6.92 6.92 0 0 0-2.56 5.38v11.3a7 7 0 0 0 7 7h19.57a7 7 0 0 0 7-7V22.34A6.92 6.92 0 0 0 38.22 17ZM19.81 37.83v-9.68a4.2 4.2 0 0 1 8.39 0v9.68ZM38 33.64a4.2 4.2 0 0 1-4.19 4.19H31v-9.68a7 7 0 0 0-14 0v9.68h-2.8a4.2 4.2 0 0 1-4.2-4.19v-11.3a4.19 4.19 0 0 1 1.54-3.25l9.79-8a4.21 4.21 0 0 1 5.3 0l9.79 8A4.19 4.19 0 0 1 38 22.34Z" fill="${color}"/></svg>`;

const INSET = 5;

function TabLabel({ home, title, color }: { home: boolean; title: string; color: string }) {
  return (
    <View style={styles.label}>
      {home ? (
        <SvgXml xml={homeSvg(color)} width={ICON_SIZE} height={ICON_SIZE} />
      ) : (
        <CalendarIcon color={color} size={ICON_SIZE} />
      )}
      <Text numberOfLines={1} fontWeight="600" style={{ color, fontSize: 13 }}>
        {title}
      </Text>
    </View>
  );
}

export function FloatingTabs({
  state,
  navigation,
  descriptors,
  position,
  jumpTo,
}: MaterialTopTabBarProps) {
  const { colors } = useTheme();
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [pressedKey, setPressedKey] = useState<string | null>(null);
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const bottom = useTabBarClearance() - TAB_HEIGHT - TAB_GAP;
  const side = Math.max(16, insets.left, insets.right, (width - 292) / 2);
  const slot = (width - 2 * (side + INSET + 1)) / state.routes.length;

  return (
    <View
      role="tablist"
      style={[styles.bar, { bottom, left: side, right: side, backgroundColor: colors.surface }]}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.slider,
          { width: slot, transform: [{ translateX: Animated.multiply(position, slot) }] },
        ]}
      >
        <LinearGradient
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          colors={['#393B43', '#1B1C21']}
          style={styles.oval}
        >
          {pressedKey !== state.routes[state.index].key && (
            <View style={styles.innerBorder}>
              <View style={styles.topHighlight} />
            </View>
          )}
        </LinearGradient>
      </Animated.View>
      {state.routes.map((route: { key: string; name: string }, index: number) => {
        const title = descriptors[route.key].options.title ?? route.name;
        const selected = state.index === index;
        const activeOpacity = position.interpolate({
          inputRange: [index - 0.55, index - 0.35, index + 0.35, index + 0.55],
          outputRange: [0, 1, 1, 0],
          extrapolate: 'clamp',
        });
        return (
          <Pressable
            key={route.key}
            role="tab"
            accessibilityLabel={title}
            accessibilityState={{ selected }}
            style={styles.button}
            onFocus={() => setFocusedKey(route.key)}
            onBlur={() => setFocusedKey(null)}
            onPressIn={() => setPressedKey(route.key)}
            onPressOut={() => setPressedKey(null)}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!event.defaultPrevented && !selected) jumpTo(route.key);
            }}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          >
            {focusedKey === route.key && (
              <View pointerEvents="none" style={styles.focusRing}>
                <View style={styles.ringOffset} />
              </View>
            )}
            <TabLabel home={route.name === 'index'} title={title} color="#444650" />
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: activeOpacity }]}>
              <TabLabel home={route.name === 'index'} title={title} color="#FFFFFF" />
            </Animated.View>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    flexDirection: 'row',
    height: TAB_HEIGHT,
    borderRadius: TAB_HEIGHT / 2,
    borderWidth: 1,
    borderColor: 'rgba(20,20,26,0.12)',
    overflow: 'hidden',
    padding: INSET,
  },
  slider: { position: 'absolute', top: INSET, bottom: INSET, left: INSET },
  oval: {
    flex: 1,
    borderRadius: TAB_HEIGHT / 2,
    overflow: 'hidden',
  },
  innerBorder: {
    flex: 1,
    borderRadius: TAB_HEIGHT / 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  topHighlight: {
    ...StyleSheet.absoluteFill,
    margin: -1,
    borderRadius: TAB_HEIGHT / 2,
    borderWidth: 1,
    borderColor: 'transparent',
    borderTopColor: 'rgba(255,255,255,0.35)',
  },
  focusRing: {
    ...StyleSheet.absoluteFill,
    margin: -4,
    borderRadius: TAB_HEIGHT / 2,
    borderWidth: 2,
    borderColor: '#3B82F6',
  },
  ringOffset: {
    flex: 1,
    borderRadius: TAB_HEIGHT / 2,
    borderWidth: 2,
    borderColor: '#000',
  },
  button: { flex: 1 },
  label: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
});
