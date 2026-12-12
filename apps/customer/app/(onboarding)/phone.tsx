import { router } from 'expo-router';
import { Linking, Text } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { OnboardingLayout, PhoneInput, useTheme, useToast } from '@ub/ui';
import { sendPhoneCode } from '../../lib/firebasePhoneAuth';
import { describeOtpError, logAuthError, toE164 } from '../../lib/otp';
import { useOnboardingFlowStore } from '../../lib/store/onboardingFlowStore';

const TERMS_URL = 'https://ubcrew.in/terms';
const PRIVACY_URL = 'https://ubcrew.in/privacy';

export default function PhoneScreen() {
  const { colors } = useTheme();
  const { showSuccess, showError } = useToast();
  const countryCode = useOnboardingFlowStore((s) => s.countryCode);
  const phone = useOnboardingFlowStore((s) => s.phone);
  const setCountryCode = useOnboardingFlowStore((s) => s.setCountryCode);
  const setPhone = useOnboardingFlowStore((s) => s.setPhone);
  const setVerificationId = useOnboardingFlowStore((s) => s.setVerificationId);
  const sendOtp = useMutation({ mutationFn: (e164: string) => sendPhoneCode(e164) });

  const canContinue = phone.trim().length >= 7;

  const handleContinue = () => {
    if (!canContinue || sendOtp.isPending) return;
    sendOtp.mutate(toE164(countryCode, phone), {
      onSuccess: ({ verificationId, autoVerified, autoCode }) => {
        setVerificationId(verificationId);
        if (autoVerified) {
          // Android verified the number itself — the OTP screen signs in straight away.
          router.push({ pathname: '/(onboarding)/otp', params: { auto: autoCode ?? '' } });
          return;
        }
        showSuccess('Code sent — check your messages.');
        router.push('/(onboarding)/otp');
      },
      onError: (err) => {
        logAuthError('send-code', err, { phone: toE164(countryCode, phone) });
        showError(describeOtpError(err));
      },
    });
  };

  // Skipping phone/OTP entirely still needs a location before landing on
  // home — location-confirm is what actually marks onboarding complete,
  // same as the regular verified-login path.
  const handleSkip = () => {
    router.push('/(onboarding)/location-choice');
  };

  return (
    <OnboardingLayout
      title="What's your number?"
      description="We'll text a 6-digit code to make sure it's really you."
      onSkip={handleSkip}
      footnote={
        <>
          By continuing you agree to ubcrew's{' '}
          <Text
            style={{ textDecorationLine: 'underline', color: colors.primary }}
            onPress={() => Linking.openURL(TERMS_URL)}
          >
            Terms
          </Text>{' '}
          and{' '}
          <Text
            style={{ textDecorationLine: 'underline', color: colors.primary }}
            onPress={() => Linking.openURL(PRIVACY_URL)}
          >
            Privacy Policy
          </Text>
          .
        </>
      }
      primaryAction={{
        label: 'Continue',
        onPress: handleContinue,
        disabled: !canContinue,
        loading: sendOtp.isPending,
      }}
    >
      <PhoneInput
        countryCode={countryCode}
        onChangeCountryCode={setCountryCode}
        value={phone}
        onChangeText={setPhone}
        autoFocus
      />
      {sendOtp.error ? (
        <Text style={{ fontSize: 13, color: colors.error }}>{describeOtpError(sendOtp.error)}</Text>
      ) : null}
    </OnboardingLayout>
  );
}
