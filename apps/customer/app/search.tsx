import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { ChevronRight, Search as SearchIcon, TrendingUp, X } from 'lucide-react-native';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, formatPrice, radii, spacing, Text, useTheme } from '@ub/ui';
import type { Service } from '@ub/shared-types';
import { FloatingCartBar } from '../components/FloatingCartBar';
import { useHomeFeed } from '../hooks/useHomeFeed';
import { useServices } from '../hooks/useServices';

export default function SearchScreen() {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const { data: services, isLoading } = useServices();
  const { data: homeFeed } = useHomeFeed();

  const trendingTerms = homeFeed?.search?.trendingTerms ?? [];
  const placeholder = homeFeed?.search?.placeholder || 'Search for services';
  const normalized = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!services) return [];
    if (!normalized) return services.slice(0, 8);
    return services.filter((s) => {
      const haystacks = [
        s.name,
        s.description,
        s.categoryName,
        s.subCategoryName,
        ...(s.variants?.map((v) => v.name) ?? []),
      ];
      return haystacks.some((h) => h?.toLowerCase().includes(normalized));
    });
  }, [services, normalized]);

  const openService = (service: Service) => {
    router.push({
      pathname: '/service-detail',
      params: { serviceId: service.id },
    });
  };

  const renderItem = ({ item }: { item: Service }) => {
    const lowestPrice = item.variants?.length
      ? Math.min(...item.variants.map((v) => v.price))
      : null;

    return (
      <Pressable
        onPress={() => openService(item)}
        style={({ pressed }) => [
          styles.resultCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
          pressed && { opacity: 0.75 },
        ]}
      >
        {item.imageUrl ? (
          <Image source={{ uri: item.imageUrl }} style={styles.thumb} contentFit="cover" />
        ) : (
          <View style={[styles.thumb, { backgroundColor: colors.surfaceSubtle }]} />
        )}
        <View style={styles.resultBody}>
          <Text style={[styles.categoryText, { color: colors.primary }]} numberOfLines={1}>
            {item.subCategoryName || item.categoryName || 'Care Service'}
          </Text>
          <Text
            fontWeight="600"
            style={[styles.serviceName, { color: colors.ink }]}
            numberOfLines={1}
          >
            {item.name}
          </Text>
          {lowestPrice !== null ? (
            <Text style={{ color: colors.inkMuted, fontSize: 13 }}>
              Starts at {formatPrice(lowestPrice)}
            </Text>
          ) : null}
        </View>
        <ChevronRight size={18} color={colors.inkFaint} />
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.topRow}>
        <BackButton onPress={() => router.back()} color={colors.ink} />
        <View
          style={[
            styles.searchBar,
            { backgroundColor: colors.inputBg, borderColor: colors.inputBorder },
          ]}
        >
          <SearchIcon size={18} color={colors.inkFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={placeholder}
            placeholderTextColor={colors.placeholder}
            style={[styles.input, { color: colors.ink }]}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 ? (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <X size={16} color={colors.inkFaint} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {!normalized && trendingTerms.length > 0 ? (
        <View style={styles.trendingBlock}>
          <View style={styles.trendingHeader}>
            <TrendingUp size={14} color={colors.inkMuted} />
            <Text fontWeight="600" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
              TRENDING SEARCHES
            </Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipRow}
          >
            {trendingTerms.map((term) => (
              <Pressable
                key={term.id}
                onPress={() => setQuery(term.term)}
                style={[
                  styles.chip,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                <Text style={{ color: colors.ink, fontSize: 13 }}>
                  {term.displayLabel || term.term}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {isLoading ? (
        <View style={styles.emptyState}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : results.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={{ color: colors.inkMuted }}>
            {normalized ? `No services matching "${query.trim()}".` : 'No services available yet.'}
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <Text fontWeight="600" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
              {normalized
                ? `${results.length} RESULT${results.length === 1 ? '' : 'S'}`
                : 'POPULAR SERVICES'}
            </Text>
          }
        />
      )}

      <FloatingCartBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingBottom: spacing.sm,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    minHeight: 48,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 12, letterSpacing: 0.2 },
  trendingBlock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  trendingHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sectionTitle: { fontSize: 11, letterSpacing: 0.6 },
  chipRow: { gap: spacing.xs },
  chip: {
    borderWidth: 1,
    borderRadius: radii.pill,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  listContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: 110,
    gap: spacing.sm,
  },
  resultCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  thumb: { width: 56, height: 56, borderRadius: radii.sm },
  resultBody: { flex: 1, gap: 2 },
  categoryText: { fontSize: 11 },
  serviceName: { fontSize: 15 },
  emptyState: { flex: 1, alignItems: 'center', paddingTop: spacing.xxl },
});
