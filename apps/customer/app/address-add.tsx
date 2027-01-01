import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { MapPin, X } from 'lucide-react-native';
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Checkbox, Input, Text, spacing, useTheme } from '@ub/ui';
import { AddressSearch, type AddressSelection } from '../components/AddressSearch';
import { describeLocationError } from '../services/location.service';
import { useAddAddress } from '../hooks/useAddAddress';
import { useLocationStore } from '../lib/store/locationStore';

const LABELS = ['Home', 'Work', 'Other'] as const;

export default function AddressAddScreen() {
  const [selection, setSelection] = useState<AddressSelection | null>(null);

  return (
    <>
      <AddressSearch onBack={() => router.back()} onSelect={setSelection} />
      {selection && (
        <AddressDetailsSheet selection={selection} onDismiss={() => setSelection(null)} />
      )}
    </>
  );
}

function AddressDetailsSheet({
  selection,
  onDismiss,
}: {
  selection: AddressSelection;
  onDismiss: () => void;
}) {
  const { colors } = useTheme();
  const sheet = useRef<TrueSheet>(null);
  const { address: resolved, placeId } = selection;
  const [label, setLabel] = useState<(typeof LABELS)[number]>('Home');
  const [flatNo, setFlatNo] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [city, setCity] = useState(resolved.city);
  const [state, setState] = useState(resolved.state);
  const [postalCode, setPostalCode] = useState(resolved.postalCode);
  const [pinTouched, setPinTouched] = useState(false);
  const [landmark, setLandmark] = useState('');
  const [isDefault, setIsDefault] = useState(false);

  const addAddress = useAddAddress();
  const setSelectedLocation = useLocationStore((s) => s.setAddress);

  const validPin = /^[1-9][0-9]{5}$/.test(postalCode);
  const showPinError = !validPin && (pinTouched || postalCode.length >= 6);
  const canSave =
    validPin &&
    [flatNo, streetAddress, landmark, city, state].every((field) => field.trim().length > 0) &&
    !addAddress.isPending;

  const handleSave = () => {
    if (!canSave) return;
    Keyboard.dismiss();
    addAddress.mutate(
      {
        label,
        flatNo: flatNo.trim(),
        streetAddress: streetAddress.trim(),
        landmark: landmark.trim(),
        city: city.trim(),
        state: state.trim(),
        postalCode,
        formattedAddr: [
          flatNo.trim(),
          streetAddress.trim(),
          landmark.trim(),
          city.trim(),
          state.trim() + ' ' + postalCode,
        ].join(', '),
        googlePlaceId: placeId,
        latitude: resolved.coordinates.latitude,
        longitude: resolved.coordinates.longitude,
        isDefault,
      },
      {
        onSuccess: async ({ saved }) => {
          await setSelectedLocation(saved);
          await sheet.current?.dismiss();
          router.back();
        },
      },
    );
  };

  return (
    <TrueSheet
      ref={sheet}
      initialDetentIndex={0}
      detents={[0.85, 1]}
      grabber
      cornerRadius={24}
      backgroundColor={colors.background}
      scrollable
      scrollableOptions={{ keyboardScrollOffset: spacing.lg }}
      dismissible={!addAddress.isPending}
      onDidDismiss={onDismiss}
    >
      <View style={styles.header}>
        <Text variant="heading" fontWeight="700" style={[styles.title, { color: colors.ink }]}>
          Enter address details
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close address details"
          hitSlop={10}
          disabled={addAddress.isPending}
          onPress={() => sheet.current?.dismiss()}
        >
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.form}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.resolvedRow}>
          <MapPin size={18} color={colors.ink} />
          <Text style={[styles.resolvedText, { color: colors.ink }]} numberOfLines={2}>
            {resolved.formattedAddress}
          </Text>
        </View>

        {[
          { label: 'House / flat / floor', value: flatNo, set: setFlatNo, hint: 'Flat 402' },
          {
            label: 'Street address',
            value: streetAddress,
            set: setStreetAddress,
            hint: 'Boring Road',
          },
          { label: 'Landmark', value: landmark, set: setLandmark, hint: 'Opposite the park' },
          { label: 'City', value: city, set: setCity, hint: 'Patna' },
          { label: 'State', value: state, set: setState, hint: 'Bihar' },
        ].map((field) => (
          <View key={field.label}>
            <Text style={[styles.fieldLabel, { color: colors.inkMuted }]}>{field.label} *</Text>
            <Input
              accessibilityLabel={field.label}
              value={field.value}
              onChangeText={field.set}
              placeholder={field.hint}
            />
          </View>
        ))}

        <Text style={[styles.fieldLabel, { color: colors.inkMuted }]}>PIN code *</Text>
        <Input
          accessibilityLabel="PIN code"
          value={postalCode}
          onChangeText={setPostalCode}
          onBlur={() => setPinTouched(true)}
          keyboardType="number-pad"
          autoComplete="postal-code"
          placeholder="800001"
          maxLength={6}
          error={showPinError}
        />
        {showPinError && (
          <Text accessibilityRole="alert" style={{ color: colors.error }}>
            Enter a 6-digit PIN code starting with 1–9.
          </Text>
        )}

        <Text style={[styles.fieldLabel, { color: colors.inkMuted }]}>Save as</Text>
        <View style={styles.labelRow}>
          {LABELS.map((option) => (
            <Button
              key={option}
              label={option}
              size="sm"
              fullWidth={false}
              variant={label === option ? 'primary' : 'secondary'}
              onPress={() => setLabel(option)}
            />
          ))}
        </View>

        <Checkbox
          label="Set as default address"
          checked={isDefault}
          onChange={setIsDefault}
          style={styles.defaultRow}
        />

        {addAddress.isError ? (
          <Text style={[styles.errorText, { color: colors.error }]}>
            {describeLocationError(addAddress.error)}
          </Text>
        ) : null}

        <View style={styles.saveRow}>
          <Button
            label="Save address"
            onPress={handleSave}
            disabled={!canSave}
            loading={addAddress.isPending}
          />
        </View>
      </ScrollView>
    </TrueSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
    paddingBottom: spacing.sm,
  },
  title: { fontSize: 19, flex: 1 },
  scroll: { flex: 1 },
  form: { paddingVertical: spacing.lg, paddingHorizontal: spacing.md, gap: spacing.xs },
  resolvedRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  resolvedText: { flex: 1, fontSize: 14 },
  fieldLabel: { fontSize: 12, marginTop: spacing.md, marginBottom: spacing.xs },
  labelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  defaultRow: { marginTop: spacing.lg },
  errorText: { marginTop: spacing.md, fontSize: 13 },
  saveRow: { marginTop: spacing.xl },
});
