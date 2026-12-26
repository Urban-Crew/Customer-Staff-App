import React, { type ComponentType } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { radii, spacing, Text, useTheme, withAlpha } from '@ub/ui';

interface OptionChipProps {
  label: string;
  /** Any icon taking size/color — Lucide icons or our custom SVG icons (e.g. CalendarIcon). */
  icon: ComponentType<{ size?: number; color: string }>;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}

/** Rounded selectable card with an icon over a label (Shift × Days grid). */
export function OptionChip({ label, icon: Icon, selected, disabled, onPress }: OptionChipProps) {
  const { colors } = useTheme();
  const tint = selected ? colors.primary : disabled ? colors.disabledText : colors.inkMuted;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ selected, checked: selected, disabled: !!disabled }}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected
            ? withAlpha(colors.primary, 0.06)
            : disabled
              ? colors.disabledBg
              : colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          borderWidth: selected ? 1.5 : 1,
        },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Icon size={22} color={tint} />
      <Text
        fontWeight={selected ? '700' : '500'}
        style={[styles.label, { color: selected ? colors.primary : tint }]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minWidth: 92,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
  },
  label: {
    fontSize: 14,
  },
});
