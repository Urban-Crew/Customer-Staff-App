import { useState } from 'react';
import { router } from 'expo-router';
import { Checkbox, Input, OnboardingLayout, useToast } from '@ub/ui';
import { apiClient } from '../../lib/apiClient';
import { createLogger } from '../../lib/logger';
import { useUpdateProfile } from '../../services/profile.service';
import { useOnboardingFlowStore } from '../../lib/store/onboardingFlowStore';

const log = createLogger('Profile');
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function EmailScreen() {
  const email = useOnboardingFlowStore((s) => s.email);
  const setEmail = useOnboardingFlowStore((s) => s.setEmail);
  const [marketingOptIn, setMarketingOptIn] = useState(true);
  const save = useUpdateProfile();
  const { showError } = useToast();

  const canContinue = EMAIL_PATTERN.test(email.trim());

  const handleContinue = () => {
    if (!canContinue || save.isPending) return;
    save.mutate(
      { email: email.trim() },
      {
        onSuccess: () => {
          apiClient
            .patch('/api/v1/notification/preferences', { smsAlerts: marketingOptIn })
            .catch(() => {});
          router.push('/(onboarding)/location-choice');
        },
        onError: (err) => {
          log.error('Saving onboarding email failed', { message: err.message });
          const message = (err as { response?: { data?: { message?: unknown } } }).response?.data
            ?.message;
          showError(
            typeof message === 'string' ? message : 'Could not save your email. Try again.',
          );
        },
      },
    );
  };

  const handleSkip = () => router.push('/(onboarding)/location-choice');

  return (
    <OnboardingLayout
      title="Add your email"
      description="For booking confirmations and receipts — no spam, promise."
      onSkip={handleSkip}
      primaryAction={{
        label: 'Save email',
        onPress: handleContinue,
        disabled: !canContinue,
        loading: save.isPending,
      }}
    >
      <Input
        value={email}
        onChangeText={setEmail}
        placeholder="Enter Email Id"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="emailAddress"
        autoFocus
      />
      <Checkbox
        checked={marketingOptIn}
        onChange={setMarketingOptIn}
        label="Send me promotional messages and emails with deal and discounts"
      />
    </OnboardingLayout>
  );
}
