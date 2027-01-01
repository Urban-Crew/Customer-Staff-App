import { useState } from 'react';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { Lightbulb, LocateFixed, MapPin } from 'lucide-react-native';
import { ActivityIndicator, Pressable, Keyboard, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BackButton, Button, Text, spacing, useTheme } from '@ub/ui';
import type { ResolvedAddress } from '@ub/shared-types';
import { describeLocationError } from '../services/location.service';
import { usePlacesAutocomplete } from '../hooks/usePlacesAutocomplete';
import { useResolvePlace } from '../hooks/useResolvePlace';
import { LocationError, openLocationSettings } from '../lib/location';

export interface AddressSelection {
  address: ResolvedAddress;
  placeId?: string;
}

interface AddressSearchProps {
  onBack: () => void;
  onSelect: (selection: AddressSelection) => void;
}

export function AddressSearch({ onBack, onSelect }: AddressSearchProps) {
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const { suggestions, isSearching, error, sessionToken, resetSession } =
    usePlacesAutocomplete(query);
  const resolvePlace = useResolvePlace();
  const locationError = resolvePlace.error;

  const select = (placeId?: string) => {
    Keyboard.dismiss();
    resolvePlace.mutate(placeId ? { placeId, sessionToken } : 'current', {
      onSuccess: (address) => {
        if (placeId) resetSession();
        onSelect({ address, placeId });
      },
    });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <SafeAreaView edges={['top']}>
        <View style={{ backgroundColor: colors.primary }}>
          <View style={styles.topBarRow}>
            <BackButton onPress={onBack} color={colors.primaryText} />
            <TextInput
              value={query}
              editable={!resolvePlace.isPending}
              onChangeText={(text) => {
                if (locationError) resolvePlace.reset();
                setQuery(text);
              }}
              placeholder="Search building, street or area"
              placeholderTextColor={`${colors.primaryText}80`}
              style={[styles.searchInput, { color: colors.primaryText }]}
              autoFocus
            />
          </View>
          <View style={[styles.tipBanner, { backgroundColor: `${colors.primaryText}1A` }]}>
            <Lightbulb size={14} color={colors.primaryText} />
            <Text style={[styles.tipText, { color: `${colors.primaryText}D9` }]}>
              Enter your building name or street for best results
            </Text>
          </View>
        </View>
      </SafeAreaView>

      <KeyboardAwareScrollView keyboardShouldPersistTaps="handled" style={styles.results}>
        <View style={styles.currentLocationRow}>
          <Button
            label="Use current location"
            variant="secondary"
            icon={<LocateFixed size={18} color={colors.secondaryText} />}
            disabled={resolvePlace.isPending}
            onPress={() => select()}
          />
        </View>
        {locationError && (
          <View style={styles.errorBlock}>
            <Text accessibilityRole="alert" style={{ color: colors.error }}>
              {locationError instanceof LocationError
                ? locationError.message + ' You can also search manually.'
                : describeLocationError(locationError)}
            </Text>
            {locationError instanceof LocationError &&
              locationError.reason === 'permission-blocked' && (
                <Button
                  label="Open settings"
                  variant="ghost"
                  size="sm"
                  fullWidth={false}
                  onPress={openLocationSettings}
                />
              )}
          </View>
        )}
        {resolvePlace.isPending ? (
          <ActivityIndicator style={styles.statusRow} color={colors.primary} />
        ) : query.trim() ? (
          <>
            {suggestions.map((suggestion) => (
              <Pressable
                key={suggestion.placeId}
                style={({ pressed }) => [
                  styles.resultRow,
                  { borderBottomColor: colors.hairline },
                  pressed && styles.pressed,
                ]}
                onPress={() => select(suggestion.placeId)}
              >
                <MapPin size={18} color={colors.ink} />
                <View style={styles.resultTextBlock}>
                  <Text fontWeight="600" style={[styles.resultPrimary, { color: colors.ink }]}>
                    {suggestion.primaryText}
                  </Text>
                  <Text style={[styles.resultSecondary, { color: colors.inkMuted }]}>
                    {suggestion.secondaryText}
                  </Text>
                </View>
              </Pressable>
            ))}
            {isSearching ? (
              <ActivityIndicator style={styles.statusRow} size="small" color={colors.ink} />
            ) : error ? (
              <Text style={[styles.noResults, { color: colors.error }]}>
                {describeLocationError(error)}
              </Text>
            ) : suggestions.length === 0 ? (
              <Text style={[styles.noResults, { color: colors.inkMuted }]}>
                No matches yet — keep typing.
              </Text>
            ) : null}
          </>
        ) : null}
      </KeyboardAwareScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  searchInput: {
    flex: 1,
    fontSize: 17,
    paddingVertical: spacing.md,
  },
  tipBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  tipText: { flex: 1, fontSize: 12 },
  pressed: { opacity: 0.6 },
  errorBlock: { paddingHorizontal: spacing.md, gap: spacing.sm },
  currentLocationRow: { paddingVertical: spacing.md, paddingHorizontal: spacing.md },
  results: { flex: 1 },
  statusRow: { paddingVertical: spacing.lg },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  resultTextBlock: { flex: 1 },
  resultPrimary: { fontSize: 15 },
  resultSecondary: { fontSize: 13, marginTop: 2 },
  noResults: { paddingVertical: spacing.lg, paddingHorizontal: spacing.md, fontSize: 14 },
});
