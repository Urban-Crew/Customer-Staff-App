import { OnboardingGate } from '../components/OnboardingGate';
import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, useTheme } from '@ub/ui';
import { FloatingCartBar, useFloatingCartBarVisible } from '../components/FloatingCartBar';
import { ServiceList } from '../components/ServiceList';
import { TabHeader } from '../components/TabHeader';

export default function ServicesScreen() {
  return (
    <OnboardingGate>
      <ServicesScreenContent />
    </OnboardingGate>
  );
}

function ServicesScreenContent() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { serviceId, categoryName, subCategoryName } = useLocalSearchParams<{
    serviceId?: string;
    categoryName?: string;
    subCategoryName?: string;
  }>();
  const cartBarVisible = useFloatingCartBarVisible();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <TabHeader title={subCategoryName || categoryName || 'Services'} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: spacing.lg + (cartBarVisible ? 0 : insets.bottom) },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <ServiceList
          layout="vertical"
          showTitle={false}
          showEmptyState
          initialServiceId={serviceId}
          categoryFilter={categoryName}
          subCategoryFilter={subCategoryName}
        />
      </ScrollView>

      <FloatingCartBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: spacing.sm },
});
