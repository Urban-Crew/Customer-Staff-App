import { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';
import { Text } from '@ub/ui';
import type { HomeSearchConfig } from '@ub/shared-types';

const SEARCH_PLACEHOLDER_INTERVAL_MS = 1500;

export function AnimatedSearchPlaceholder({
  color,
  search,
}: {
  color: string;
  search?: HomeSearchConfig;
}) {
  const terms = search?.trendingTerms ?? [];
  const count = terms.length + 1;
  const [index, setIndex] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (count === 1) return;
    const interval = setInterval(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: -10, duration: 300, useNativeDriver: true }),
      ]).start(() => {
        setIndex((prev) => (prev + 1) % count);
        slideAnim.setValue(10);
        Animated.parallel([
          Animated.timing(fadeAnim, { toValue: 1, duration: 300, useNativeDriver: true }),
          Animated.timing(slideAnim, {
            toValue: 0,
            duration: 300,
            easing: Easing.out(Easing.ease),
            useNativeDriver: true,
          }),
        ]).start();
      });
    }, SEARCH_PLACEHOLDER_INTERVAL_MS);

    return () => clearInterval(interval);
  }, [count, fadeAnim, slideAnim]);

  const term = terms[index - 1];
  return (
    <Animated.View style={{ flex: 1, opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
      <Text style={{ fontSize: 16, letterSpacing: 0.2, color }} numberOfLines={1}>
        {term
          ? 'Search for ' + (term.displayLabel || term.term)
          : search?.placeholder || 'Search for services'}
      </Text>
    </Animated.View>
  );
}
