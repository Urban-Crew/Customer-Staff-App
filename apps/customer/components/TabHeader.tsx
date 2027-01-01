import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { BackButton, spacing, Text, useTheme } from '@ub/ui';

export function TabHeader({ title }: { title: string }) {
  const { colors } = useTheme();

  return (
    <View style={styles.header}>
      {/* Same long-tailed arrow as the auth/onboarding screens. */}
      <BackButton
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
        style={styles.backButton}
      />
      <Text
        variant="heading"
        fontWeight="700"
        numberOfLines={1}
        style={[styles.title, { color: colors.ink }]}
      >
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xxl,
  },
  backButton: {
    position: 'absolute',
    left: spacing.md,
    width: 36,
    height: 36,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  title: { fontSize: 18, textAlign: 'center' },
});
