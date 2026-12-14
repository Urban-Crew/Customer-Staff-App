import { useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Star } from 'lucide-react-native';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { spacing, Text, useTheme } from '@ub/ui';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { ServiceConfigModal } from '../components/ServiceConfigModal';
import { TabHeader } from '../components/TabHeader';
import { useServices } from '../hooks/useServices';
import { useServiceReviews } from '../services/review.service';

export default function ServiceDetailScreen() {
  const { colors } = useTheme();
  const { serviceId, variantId } = useLocalSearchParams<{
    serviceId?: string;
    variantId?: string;
  }>();
  const { data: services, isLoading } = useServices();
  const service = services?.find(
    (item) => item.id === serviceId || item.variants?.some((variant) => variant.id === variantId),
  );
  const { data: reviews } = useServiceReviews(service?.id);
  const [configOpen, setConfigOpen] = useState(false);

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.background }]}
      edges={['top', 'bottom']}
    >
      <TabHeader title="Service details" />
      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : !service ? (
        <View style={styles.center}>
          <Text style={{ color: colors.inkMuted }}>This service is no longer available.</Text>
        </View>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
            {service.imageUrl ? (
              <Image source={{ uri: service.imageUrl }} style={styles.image} contentFit="cover" />
            ) : null}
            <Text style={[styles.category, { color: colors.primary }]}>
              {service.subCategoryName || service.categoryName || 'Care service'}
            </Text>
            <Text variant="heading" style={[styles.title, { color: colors.ink }]}>
              {service.name}
            </Text>
            {service.rating ? (
              <View style={styles.ratingRow}>
                <Star size={14} color={colors.accent} fill={colors.accent} />
                <Text fontWeight="600" style={{ color: colors.ink, fontSize: 13 }}>
                  {service.rating.toFixed(1)}
                </Text>
                {service.ratingCount ? (
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
                    ({service.ratingCount} review{service.ratingCount === 1 ? '' : 's'})
                  </Text>
                ) : null}
              </View>
            ) : null}
            {service.description ? (
              <Text style={[styles.description, { color: colors.inkMuted }]}>
                {service.description}
              </Text>
            ) : null}
            <View style={[styles.packageCard, { backgroundColor: colors.surfaceSubtle }]}>
              <Text style={[styles.packageTitle, { color: colors.ink }]}>
                Flexible care packages
              </Text>
              <Text style={{ color: colors.inkMuted }}>
                {service.variants?.length
                  ? `${service.variants.length} package${service.variants.length === 1 ? '' : 's'} available`
                  : 'Package options available on request'}
              </Text>
            </View>
            {reviews && reviews.length > 0 ? (
              <View style={styles.reviewsSection}>
                <Text fontWeight="700" style={[styles.reviewsHeading, { color: colors.ink }]}>
                  Customer reviews
                </Text>
                {reviews.slice(0, 5).map((rev) => (
                  <View
                    key={rev.id}
                    style={[
                      styles.reviewCard,
                      { backgroundColor: colors.surface, borderColor: colors.border },
                    ]}
                  >
                    <View style={styles.reviewHeader}>
                      <Text fontWeight="600" style={{ color: colors.ink, fontSize: 13 }}>
                        {rev.customerName}
                      </Text>
                      <View style={styles.ratingRow}>
                        <Star size={12} color={colors.accent} fill={colors.accent} />
                        <Text fontWeight="600" style={{ color: colors.ink, fontSize: 12 }}>
                          {rev.rating}
                        </Text>
                      </View>
                    </View>
                    {rev.comment ? (
                      <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{rev.comment}</Text>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfigOpen(true)}
              style={({ pressed }) => [
                styles.cta,
                { backgroundColor: colors.primary },
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.ctaText}>Choose a package</Text>
            </Pressable>
          </View>
          <ServiceConfigModal
            visible={configOpen}
            service={service}
            onClose={() => setConfigOpen(false)}
            initialVariantId={variantId}
          />
          <FloatingCartBar />
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  content: { padding: spacing.lg, paddingBottom: spacing.xxl },
  image: { width: '100%', height: 220, borderRadius: 20, marginBottom: spacing.lg },
  category: { fontSize: 13, marginBottom: spacing.xs },
  title: { fontSize: 26 },
  description: { fontSize: 15, lineHeight: 23, marginTop: spacing.sm },
  packageCard: { padding: spacing.lg, borderRadius: 18, marginTop: spacing.xl, gap: spacing.xs },
  packageTitle: { fontSize: 16 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.xs },
  reviewsSection: { marginTop: spacing.xl, gap: spacing.sm },
  reviewsHeading: { fontSize: 16 },
  reviewCard: { borderWidth: 1, borderRadius: 14, padding: spacing.md, gap: 6 },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  footer: { padding: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
  cta: { minHeight: 52, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  ctaText: { color: '#fff', fontSize: 16 },
  pressed: { opacity: 0.8 },
});
