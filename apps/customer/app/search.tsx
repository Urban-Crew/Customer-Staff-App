import { useServicePicker } from '../components/ServicePicker';
import { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { ChevronRight, Search as SearchIcon, X } from 'lucide-react-native';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, radii, spacing, Text, useTheme } from '@ub/ui';
import { useHomeFeed } from '../hooks/useHomeFeed';
import { useServices } from '../hooks/useServices';
import { searchServices } from '../lib/searchServices';

export default function SearchScreen() {
  const { colors } = useTheme();
  const openPicker = useServicePicker();
  const [query, setQuery] = useState('');
  const { data: home } = useHomeFeed();
  const { data: services, isLoading, isError, refetch } = useServices();
  const term = query.trim();
  const results = useMemo(() => searchServices(services ?? [], term), [services, term]);
  const suggestions = home?.search?.trendingTerms ?? [];

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={styles.topRow}>
        <BackButton
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
          color={colors.ink}
        />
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
            accessibilityLabel="Search services"
            placeholder={home?.search?.placeholder || 'Search for services'}
            placeholderTextColor={colors.placeholder}
            style={[styles.input, { color: colors.ink }]}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              hitSlop={10}
              onPress={() => setQuery('')}
            >
              <X size={18} color={colors.inkMuted} />
            </Pressable>
          )}
        </View>
      </View>
      <FlatList
        key={term ? 'results' : 'suggestions'}
        data={results}
        keyExtractor={({ service }) => service.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        ListEmptyComponent={
          !term ? (
            <View style={styles.stack}>
              {suggestions.length > 0 && (
                <>
                  <Text fontWeight="700" style={{ color: colors.ink }}>
                    Trending searches
                  </Text>
                  <View style={styles.chips}>
                    {suggestions.map((item) => (
                      <Pressable
                        key={item.id}
                        accessibilityRole="button"
                        style={[styles.chip, { backgroundColor: colors.surfaceSubtle }]}
                        onPress={() => setQuery(item.term)}
                      >
                        <Text style={{ color: colors.ink }}>{item.displayLabel || item.term}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}
              <Pressable
                accessibilityRole="button"
                style={styles.row}
                onPress={() => router.push('/services')}
              >
                <Text fontWeight="600" style={[styles.root, { color: colors.ink }]}>
                  Browse all services
                </Text>
                <ChevronRight size={18} color={colors.inkMuted} />
              </Pressable>
            </View>
          ) : isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : isError && !services ? (
            <View style={styles.stack}>
              <Text style={{ color: colors.inkMuted }}>Couldn’t load services.</Text>
              <Pressable accessibilityRole="button" onPress={() => refetch()}>
                <Text fontWeight="700" style={{ color: colors.ink }}>
                  Try again
                </Text>
              </Pressable>
            </View>
          ) : (
            <Text style={{ color: colors.inkMuted }}>No services found for “{term}”.</Text>
          )
        }
        renderItem={({ item: { service, variant } }) => {
          const detail = variant?.name || service.subCategoryName || service.categoryName;
          return (
            <Pressable
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.row,
                {
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.border,
                  opacity: pressed ? 0.6 : 1,
                },
              ]}
              onPress={() => {
                Keyboard.dismiss();
                openPicker({ serviceId: service.id, variantId: variant?.id });
              }}
            >
              <View style={styles.root}>
                <Text fontWeight="700" style={{ color: colors.ink }}>
                  {service.name}
                </Text>
                {!!detail && detail !== service.name && (
                  <Text style={{ color: colors.inkMuted, fontSize: 13 }}>{detail}</Text>
                )}
              </View>
              <ChevronRight size={18} color={colors.inkMuted} />
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.md,
    minHeight: 48,
  },
  input: { flex: 1, fontSize: 16, paddingVertical: 12, letterSpacing: 0.2 },
  content: { padding: spacing.md },
  stack: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderRadius: radii.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
});
