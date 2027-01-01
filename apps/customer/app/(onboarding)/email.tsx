import { useState } from 'react';
import { router } from 'expo-router';
import { Checkbox, Input, OnboardingLayout, Text, spacing, useTheme } from '@ub/ui';
import { Keyboard } from 'react-native';
import { isValidEmail } from '../../lib/email';
import { EmailVerificationSheet } from '../../components/EmailVerificationSheet';
import { useOnboardingFlowStore } from '../../lib/store/onboardingFlowStore';

export default function EmailScreen() {
  const { colors } = useTheme();
  const [blurred, setBlurred] = useState(false);
  const email = useOnboardingFlowStore((s) => s.email);
  const setEmail = useOnboardingFlowStore((s) => s.setEmail);
  const [marketingOptIn, setMarketingOptIn] = useState(true);
  const [pendingEmail, setPendingEmail] = useState('');
  const canContinue = isValidEmail(email);
  const showError = blurred && !!email && !canContinue;

  const handleContinue = () => {
    if (!canContinue || pendingEmail) return;
    Keyboard.dismiss();
    setPendingEmail(email.trim());
  };

  const handleSkip = () => router.push('/(onboarding)/location-choice');

  return (
    <OnboardingLayout
      horizontalPadding={spacing.md}
      title="Add your email"
      description="For booking confirmations and receipts — no spam, promise."
      onSkip={handleSkip}
      primaryAction={{
        label: 'Save email',
        onPress: handleContinue,
        disabled: !canContinue,
      }}
    >
      <Input
        value={email}
        onChangeText={setEmail}
        onBlur={() => setBlurred(true)}
        error={showError}
        placeholder="Enter Email Id"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        autoFocus
      />
      {showError && (
        <Text accessibilityRole="alert" style={{ color: colors.error, fontSize: 12 }}>
          Enter a valid email address.
        </Text>
      )}
      <Checkbox
        checked={marketingOptIn}
        onChange={setMarketingOptIn}
        label="Send me promotional messages and emails with deal and discounts"
      />
      {!!pendingEmail && (
        <EmailVerificationSheet
          changes={{ email: pendingEmail }}
          onCancel={(address) => {
            setPendingEmail('');
            setEmail(address);
          }}
          onVerified={() => {
            setPendingEmail('');
            router.push('/(onboarding)/location-choice');
          }}
        />
      )}
    </OnboardingLayout>
  );
}
