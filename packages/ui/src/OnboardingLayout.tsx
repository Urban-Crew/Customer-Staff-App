import type { ReactNode } from 'react';
import {
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { BackButton } from './BackButton';
import { Button, type ButtonProps } from './Button';
import { Text } from './Text';
import { spacing, useTheme } from './theme';

export interface OnboardingLayoutProps {
  title: string;
  horizontalPadding?: number;
  description?: ReactNode;
  onBack?: () => void;
  onSkip?: () => void;
  children?: ReactNode;
  footnote?: ReactNode;
  primaryAction?: ButtonProps;
  footer?: ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function OnboardingLayout({
  title,
  horizontalPadding = spacing.lg,
  description,
  onBack,
  onSkip,
  children,
  footnote,
  primaryAction,
  footer,
  style,
}: OnboardingLayoutProps) {
  const { colors } = useTheme();
  const inset = { paddingHorizontal: horizontalPadding };
  // On web, clicks on inputs bubble to a parent Pressable and blur the field.
  const Container = Platform.OS === 'web' ? View : Pressable;

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.background }, style]}
      edges={['top', 'bottom']}
    >
      <Container
        style={styles.flex}
        {...(Platform.OS === 'web' ? {} : { onPress: Keyboard.dismiss, accessible: false })}
      >
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.topNav, inset]}>
            <View style={styles.navLeft}>
              {onBack ? <BackButton onPress={onBack} /> : <View style={styles.navSpacer} />}
            </View>

            <View style={styles.navRight}>
              {onSkip ? (
                <Button label="Skip" variant="ghost" size="sm" fullWidth={false} onPress={onSkip} />
              ) : null}
            </View>
          </View>

          <ScrollView
            style={styles.flex}
            contentContainerStyle={[styles.scrollContent, inset]}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
          >
            <Text variant="heading" fontWeight="700" style={[styles.title, { color: colors.ink }]}>
              {title}
            </Text>
            {description ? (
              <Text style={[styles.description, { color: colors.inkMuted }]}>{description}</Text>
            ) : null}
            {children ? <View style={styles.body}>{children}</View> : null}
          </ScrollView>

          {footer || footnote || primaryAction ? (
            <View style={[styles.footer, inset]}>
              {footer ?? (
                <>
                  {footnote ? (
                    <Text style={[styles.footnote, { color: colors.inkMuted }]}>{footnote}</Text>
                  ) : null}
                  {primaryAction ? <Button {...primaryAction} /> : null}
                </>
              )}
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </Container>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  scrollContent: {
    // Fill the viewport so taps on the empty area below the inputs still land
    // on the ScrollView (which dismisses the keyboard with "handled" taps).
    flexGrow: 1,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 56,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  navRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  navSpacer: { width: 40, height: 40 },
  title: {
    fontSize: 24,
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  body: {
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  footer: {
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.md + 10,
  },
  footnote: {
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
});
