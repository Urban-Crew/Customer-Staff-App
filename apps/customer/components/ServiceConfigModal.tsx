import React, { useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { Image } from 'expo-image';
import { X, Check, Plus, Minus, Clock } from 'lucide-react-native';
import { CalendarIcon } from './TabIcons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Button, cardStyle, radii, spacing, Text, useTheme, useToast, formatPrice } from '@ub/ui';
import { useAddToCart } from '../hooks/useCart';
import { useAuthStore } from '../lib/store/authStore';
import { OptionChip } from './OptionChip';

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
const uniqueSorted = (values: number[]) => [...new Set(values)].sort((a, b) => a - b);

export interface ServiceConfigItem {
  id: string;
  name: string;
  categoryName?: string;
  imageUrl?: string;
  variants?: Array<{
    id: string;
    name: string;
    price: number;
    description?: string;
    pricingModel?: string;
    includesGst?: boolean;
    taxRatePct?: number;
    shiftDays?: number | null;
    shiftCount?: number | null;
    dayCount?: number | null;
  }>;
  addons?: Array<{
    id: string;
    name: string;
    price: number;
  }>;
}

interface ServiceConfigModalProps {
  visible: boolean;
  service: ServiceConfigItem | null;
  onClose: () => void;
  initialVariantId?: string;
}

export function ServiceConfigModal({
  visible,
  service,
  onClose,
  initialVariantId,
}: ServiceConfigModalProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const { mutate: addToCart, isPending } = useAddToCart();

  const availableVariants = service?.variants || [];
  const availableAddons = service?.addons || [];

  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState<number>(1);
  const [notes, setNotes] = useState<string>('');

  // TrueSheet is imperative: mirror the `visible` prop onto present/dismiss.
  const { height: windowHeight } = useWindowDimensions();
  const sheetRef = React.useRef<TrueSheet>(null);
  React.useEffect(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    (visible ? sheet.present() : sheet.dismiss()).catch(() => undefined);
  }, [visible]);

  // Care-notes input sits at the very bottom of the body. Focusing it expands
  // the sheet to full height (detent 1) and, once the keyboard is up, scrolls
  // the body to the end so the input isn't hidden behind the keyboard/footer.
  const scrollRef = React.useRef<ScrollView>(null);
  const handleNotesFocus = () => {
    sheetRef.current?.resize(1).catch(() => undefined);
    const scrollToEnd = () => scrollRef.current?.scrollToEnd({ animated: true });
    if (Keyboard.isVisible()) {
      // Keyboard already open (e.g. refocus) — scroll right away.
      scrollToEnd();
      return;
    }
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      sub.remove();
      clearTimeout(fallback);
      // Let the sheet resize settle before scrolling.
      setTimeout(scrollToEnd, 150);
    };
    const sub = Keyboard.addListener('keyboardDidShow', finish);
    // No soft keyboard (e.g. hardware keyboard) — don't leave the listener behind.
    const fallback = setTimeout(finish, 800);
  };

  React.useEffect(() => {
    if (service?.variants && service.variants.length > 0) {
      setSelectedVariantId(
        service.variants.find((variant) => variant.id === initialVariantId)?.id ??
          service.variants[0].id,
      );
    } else {
      setSelectedVariantId('');
    }
    setSelectedAddonIds([]);
    setQuantity(1);
    setNotes('');
  }, [service?.id, initialVariantId]);

  // Shift × Days grid: every SHIFT_BASED variant with both axes set is one grid cell.
  const gridVariants = availableVariants.filter(
    (v) => v.pricingModel === 'SHIFT_BASED' && v.shiftCount != null && v.shiftDays != null,
  );
  const isGrid = gridVariants.length > 0;
  const shiftOptions = uniqueSorted(gridVariants.map((v) => v.shiftCount as number));
  const dayOptions = uniqueSorted(gridVariants.map((v) => v.shiftDays as number));
  const findCell = (shifts: number, days: number) =>
    gridVariants.find((v) => v.shiftCount === shifts && v.shiftDays === days);

  const variantPool = isGrid ? gridVariants : availableVariants;
  const activeVariant = variantPool.find((v) => v.id === selectedVariantId) || variantPool[0];
  const selectedShifts = isGrid ? activeVariant?.shiftCount : null;
  const selectedDays = isGrid ? activeVariant?.shiftDays : null;

  const selectShifts = (shifts: number) => {
    // Keep the chosen days when that cell exists, else fall back to the shortest valid one.
    const cell =
      (selectedDays != null && findCell(shifts, selectedDays)) ||
      dayOptions.map((days) => findCell(shifts, days)).find(Boolean);
    if (cell) setSelectedVariantId(cell.id);
  };
  const isCustomQuote = activeVariant?.pricingModel === 'QUOTE_ON_VISIT';

  const addonsTotal = selectedAddonIds.reduce((sum, adId) => {
    const ad = availableAddons.find((a) => a.id === adId);
    return sum + (ad?.price || 0);
  }, 0);

  const effectiveQuantity = isGrid ? 1 : quantity;
  const gstFactor =
    activeVariant && activeVariant.includesGst === false
      ? 1 + (activeVariant.taxRatePct ?? 0) / 100
      : 1;
  const enteredPrice = activeVariant ? (activeVariant.price + addonsTotal) * effectiveQuantity : 0;
  const totalPrice = enteredPrice * gstFactor;
  const packagePrice = activeVariant ? activeVariant.price * gstFactor : 0;

  const toggleAddon = (id: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAddToCart = () => {
    const isAuthenticated = useAuthStore.getState().isAuthenticated;
    if (!isAuthenticated) {
      showToast('Please sign in to add items to cart', 'error');
      onClose();
      router.push('/(onboarding)/phone');
      return;
    }

    if (!service || !activeVariant) {
      showToast('No package variant available for this service', 'error');
      return;
    }
    if (activeVariant.pricingModel === 'QUOTE_ON_VISIT') {
      showToast('A caregiver quote is required before this package can be booked', 'error');
      return;
    }

    addToCart(
      {
        serviceId: service.id,
        variantId: activeVariant.id,
        quantity: effectiveQuantity,
        notes: notes.trim() || undefined,
        addons: selectedAddonIds.map((id) => ({ addonId: id, quantity: 1 })),
      },
      {
        onSuccess: () => {
          showToast('Added to cart!');
          onClose();
        },
        onError: (err) => {
          showToast(err.message || 'Failed to add item to cart', 'error');
        },
      },
    );
  };

  return (
    <TrueSheet
      ref={sheetRef}
      // Opens at 'auto' (content height, capped below); index 1 = full height,
      // used when the care-notes input is focused.
      detents={['auto', 1]}
      maxContentHeight={windowHeight * 0.85}
      scrollable
      scrollableOptions={{ keyboardScrollOffset: spacing.lg }}
      // Lift the fixed Total / Add to Cart footer a little clear of the keyboard.
      footerOptions={{ keyboardOffset: spacing.md }}
      cornerRadius={radii.squircle}
      backgroundColor={colors.background}
      onDidDismiss={() => {
        if (visible) onClose();
      }}
      header={
        service ? (
          <View style={[styles.header, { borderBottomColor: colors.border }]}>
            <View style={styles.serviceMeta}>
              {service.imageUrl ? (
                <Image source={{ uri: service.imageUrl }} style={styles.thumb} contentFit="cover" />
              ) : null}
              <View style={styles.titleWrap}>
                <Text variant="heading" fontWeight="700" style={styles.sheetTitle}>
                  {isGrid ? `Schedule Your ${service.name}` : service.name}
                </Text>
                <Text style={[styles.categoryLabel, { color: colors.inkMuted }]}>
                  {service.categoryName || 'Home Healthcare'}
                </Text>
              </View>
            </View>
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: colors.surfaceSubtle },
                pressed && { opacity: 0.7 },
              ]}
            >
              <X size={18} color={colors.ink} />
            </Pressable>
          </View>
        ) : undefined
      }
      footer={
        service ? (
          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <View>
              <Text style={[styles.totalLabel, { color: colors.inkMuted }]}>
                {isCustomQuote ? 'Price' : 'Total estimate'}
              </Text>
              <Text variant="heading" fontWeight="800" style={styles.totalAmount}>
                {isCustomQuote ? 'After assessment' : `${formatPrice(totalPrice)}`}
              </Text>
            </View>
            <Button
              label={isCustomQuote ? 'Quote required' : 'Add to Cart'}
              onPress={handleAddToCart}
              disabled={isCustomQuote}
              loading={isPending}
              fullWidth={false}
              style={styles.addBtn}
            />
          </View>
        ) : undefined
      }
      footerStyle={{ backgroundColor: colors.background, paddingBottom: insets.bottom }}
    >
      {service ? (
        <ScrollView
          ref={scrollRef}
          style={styles.body}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {isGrid ? (
            <>
              <Text style={[styles.helperText, { color: colors.inkMuted }]}>
                Select how many shifts you need each day. Then choose how many days the service
                should continue.
              </Text>
              <Text fontWeight="700" style={styles.sectionHeader}>
                Select Duration
              </Text>
              <View style={styles.chipRow} accessibilityRole="radiogroup">
                {shiftOptions.map((shifts) => (
                  <OptionChip
                    key={shifts}
                    label={plural(shifts, 'Shift')}
                    icon={Clock}
                    selected={shifts === selectedShifts}
                    onPress={() => selectShifts(shifts)}
                  />
                ))}
              </View>
              <Text fontWeight="700" style={styles.sectionHeader}>
                Select Number of Days
              </Text>
              <View style={styles.chipRow} accessibilityRole="radiogroup">
                {dayOptions.map((days) => {
                  const cell = selectedShifts != null ? findCell(selectedShifts, days) : undefined;
                  return (
                    <OptionChip
                      key={days}
                      label={plural(days, 'Day')}
                      icon={CalendarIcon}
                      selected={days === selectedDays}
                      disabled={!cell}
                      onPress={() => cell && setSelectedVariantId(cell.id)}
                    />
                  );
                })}
              </View>
              {activeVariant && selectedShifts != null && selectedDays != null ? (
                <Text style={[styles.breakdown, { color: colors.inkMuted }]}>
                  {formatPrice(packagePrice)} for {plural(selectedShifts, 'shift')} ×{' '}
                  {plural(selectedDays, 'day')} · {formatPrice(packagePrice / selectedDays)}/day
                </Text>
              ) : null}
            </>
          ) : (
            <Text fontWeight="700" style={styles.sectionHeader}>
              Choose a Package
            </Text>
          )}
          {isGrid ? null : availableVariants.length === 0 ? (
            <Text
              style={{
                color: colors.inkMuted,
                marginVertical: spacing.md,
                paddingHorizontal: spacing.sm,
              }}
            >
              No packages or variants available for this service yet.
            </Text>
          ) : (
            <View style={styles.variantList}>
              {availableVariants.map((variant) => {
                const isSelected = variant.id === selectedVariantId;
                return (
                  <Pressable
                    key={variant.id}
                    onPress={() => setSelectedVariantId(variant.id)}
                    style={[
                      styles.variantCard,
                      {
                        backgroundColor: colors.surface,
                        borderColor: isSelected ? colors.primary : colors.border,
                        borderWidth: isSelected ? 2 : 1,
                      },
                    ]}
                  >
                    <View style={styles.variantRadio}>
                      <View
                        style={[
                          styles.radioOuter,
                          { borderColor: isSelected ? colors.primary : colors.border },
                        ]}
                      >
                        {isSelected && (
                          <View style={[styles.radioInner, { backgroundColor: colors.primary }]} />
                        )}
                      </View>
                      <View style={styles.variantTextCol}>
                        <Text fontWeight="700" style={styles.variantName}>
                          {variant.name}
                        </Text>
                        {variant.description ? (
                          <Text style={[styles.variantDesc, { color: colors.inkMuted }]}>
                            {variant.description}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                    <Text fontWeight="800" style={[styles.variantPrice, { color: colors.primary }]}>
                      {variant.pricingModel === 'QUOTE_ON_VISIT'
                        ? 'Quote'
                        : formatPrice(
                            variant.includesGst === false
                              ? variant.price * (1 + (variant.taxRatePct ?? 0) / 100)
                              : variant.price,
                          )}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Addons */}
          {availableAddons.length > 0 && !isCustomQuote ? (
            <>
              <Text fontWeight="700" style={styles.sectionHeader}>
                Recommended Care Add-ons
              </Text>
              <View style={styles.addonList}>
                {availableAddons.map((addon) => {
                  const isChecked = selectedAddonIds.includes(addon.id);
                  return (
                    <Pressable
                      key={addon.id}
                      onPress={() => toggleAddon(addon.id)}
                      style={[
                        styles.addonCard,
                        {
                          backgroundColor: colors.surface,
                          borderColor: isChecked ? colors.primary : colors.border,
                          borderWidth: 1,
                        },
                      ]}
                    >
                      <View style={styles.addonLeft}>
                        <View
                          style={[
                            styles.checkbox,
                            {
                              backgroundColor: isChecked ? colors.primary : 'transparent',
                              borderColor: isChecked ? colors.primary : colors.border,
                            },
                          ]}
                        >
                          {isChecked && <Check size={14} color="#fff" strokeWidth={3} />}
                        </View>
                        <Text style={styles.addonName}>{addon.name}</Text>
                      </View>
                      <Text fontWeight="700" style={styles.addonPrice}>
                        +{formatPrice(addon.price)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </>
          ) : null}

          {/* Quantity Stepper */}
          {!isCustomQuote && !isGrid && (
            <View style={styles.quantityRow}>
              <View>
                <Text fontWeight="700" style={styles.quantityLabel}>
                  Package quantity
                </Text>
                <Text style={[styles.quantitySubtitle, { color: colors.inkMuted }]}>
                  Number of identical packages
                </Text>
              </View>
              <View
                style={[
                  styles.stepper,
                  { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
                ]}
              >
                <Pressable
                  onPress={() => setQuantity((q) => Math.max(1, q - 1))}
                  style={styles.stepperBtn}
                  disabled={quantity <= 1}
                >
                  <Minus size={16} color={quantity <= 1 ? colors.inkFaint : colors.ink} />
                </Pressable>
                <Text fontWeight="800" style={styles.stepperValue}>
                  {quantity}
                </Text>
                <Pressable onPress={() => setQuantity((q) => q + 1)} style={styles.stepperBtn}>
                  <Plus size={16} color={colors.ink} />
                </Pressable>
              </View>
            </View>
          )}
          {isCustomQuote && (
            <Text
              style={{
                color: colors.inkMuted,
                marginVertical: spacing.md,
                paddingHorizontal: spacing.sm,
              }}
            >
              A caregiver will assess the request and provide a quote before booking.
            </Text>
          )}
          {/* Special Instructions */}
          <Text fontWeight="700" style={styles.sectionHeader}>
            Patient Care Notes (Optional)
          </Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="E.g. Bedridden patient, post-op dressing, wheelchair assist..."
            placeholderTextColor={colors.inkFaint}
            multiline
            numberOfLines={2}
            onFocus={handleNotesFocus}
            style={[
              styles.notesInput,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                color: colors.ink,
              },
            ]}
          />
        </ScrollView>
      ) : null}
    </TrueSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
  },
  serviceMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  thumb: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
  },
  titleWrap: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 16,
  },
  categoryLabel: {
    fontSize: 12,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  sectionHeader: {
    fontSize: 14,
    marginBottom: spacing.xs,
    marginTop: spacing.sm,
  },
  helperText: {
    fontSize: 13,
    lineHeight: 19,
    marginBottom: spacing.sm,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  breakdown: {
    fontSize: 12,
    marginBottom: spacing.md,
  },
  variantList: {
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  variantCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radii.md,
  },
  variantRadio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  radioOuter: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  variantTextCol: {
    flex: 1,
  },
  variantName: {
    fontSize: 14,
  },
  variantDesc: {
    fontSize: 12,
    marginTop: 2,
  },
  variantPrice: {
    fontSize: 15,
  },
  addonList: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  addonCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.sm,
    borderRadius: radii.md,
  },
  addonLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addonName: {
    fontSize: 13,
  },
  addonPrice: {
    fontSize: 13,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
  },
  quantityLabel: {
    fontSize: 14,
  },
  quantitySubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radii.md,
    overflow: 'hidden',
  },
  stepperBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValue: {
    minWidth: 32,
    textAlign: 'center',
    fontSize: 15,
  },
  notesInput: {
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
    fontSize: 13,
    marginBottom: spacing.xl,
    minHeight: 60,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
  },
  totalLabel: {
    fontSize: 11,
  },
  totalAmount: {
    fontSize: 20,
  },
  addBtn: {
    minWidth: 180,
  },
});
