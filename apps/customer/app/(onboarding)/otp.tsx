import { useCallback, useEffect, useRef, useState } from 'react';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Clock, MessageSquare } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { Button, OnboardingLayout, OtpInput, useTheme, useToast } from '@ub/ui';
import { sendPhoneCode, subscribeAutoVerified } from '../../lib/firebasePhoneAuth';
import { describeOtpError, logAuthError, toE164 } from '../../lib/otp';
import { useAuthStore } from '../../lib/store/authStore';
import { useLocationStore } from '../../lib/store/locationStore';
import { useOnboardingFlowStore } from '../../lib/store/onboardingFlowStore';
import { useOnboardingStore } from '../../lib/store/onboardingStore';
import { listAddresses } from '../../services/address.service';
import { useVerifyOtp } from '../../services/otp.service';

/** Firebase doesn't report a resend cooldown; wait this long before offering one. */
const RESEND_SECONDS = 30;

export default function OtpScreen() {
  const { colors } = useTheme();
  const { showSuccess, showError } = useToast();
  const countryCode = useOnboardingFlowStore((s) => s.countryCode);
  const phone = useOnboardingFlowStore((s) => s.phone);
  const verificationId = useOnboardingFlowStore((s) => s.verificationId);
  const setVerificationId = useOnboardingFlowStore((s) => s.setVerificationId);
  // Set by the phone screen when Android verified the number without an SMS.
  const { auto } = useLocalSearchParams<{ auto?: string }>();
  const setSession = useAuthStore((s) => s.setSession);

  const [otp, setOtp] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(RESEND_SECONDS);
  const verifyOtp = useVerifyOtp();
  // Locks Continue the moment it's pressed: the ref blocks a double tap before
  // React re-renders, and it stays locked through the post-verify work
  // (session save, address fetch, navigation) — isPending alone drops early.
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const release = () => {
    submittingRef.current = false;
    setSubmitting(false);
  };
  // Unlock when navigating away, so Continue works again if the user comes back.
  useFocusEffect(useCallback(() => release, []));
  const resendOtp = useMutation({
    mutationFn: () => sendPhoneCode(toE164(countryCode, phone), true),
  });

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const canVerify = otp.length === 6 && !!verificationId;

  /** `autoVerified`: Android already verified the number, so an empty/partial code is fine. */
  const handleVerify = (code = otp, autoVerified = false) => {
    // Read from the store, not the render closure — a resend may have just replaced it.
    const currentId = useOnboardingFlowStore.getState().verificationId;
    if (!currentId || submittingRef.current) return;
    if (!autoVerified && code.length !== 6) return;
    submittingRef.current = true;
    setSubmitting(true);

    verifyOtp.mutate(
      { verificationId: currentId, code },
      {
        onSuccess: async ({ user, tokens, isNewUser }) => {
          try {
            await setSession(user, tokens, isNewUser);

            // New accounts don't have an email yet — collect it before location.
            if (isNewUser) {
              router.push('/(onboarding)/email');
              return;
            }

            // Returning users: check if location/address is already saved in DB or locally
            await useLocationStore.getState().hydrate();
            let currentAddress = useLocationStore.getState().address;

            try {
              const savedList = await listAddresses();
              if (savedList && savedList.length > 0) {
                const activeId =
                  currentAddress && 'id' in currentAddress ? (currentAddress as any).id : undefined;
                const matching = activeId ? savedList.find((a) => a.id === activeId) : undefined;
                const defaultAddr = matching || savedList.find((a) => a.isDefault) || savedList[0];
                await useLocationStore.getState().setAddress(defaultAddr);
                currentAddress = defaultAddr;
              } else {
                // No saved addresses in database — clear stale cached address
                await useLocationStore.getState().clearAddress();
                currentAddress = null;
              }
            } catch {
              // ignore network failure, keep offline cached address
            }

            if (currentAddress) {
              await useOnboardingStore.getState().completeOnboarding();
              useOnboardingFlowStore.getState().reset();
              router.replace('/(tabs)');
            } else {
              router.push('/(onboarding)/location-choice');
            }
          } catch (err) {
            logAuthError('post-login', err, { phone: toE164(countryCode, phone) });
            release();
            showError(describeOtpError(err));
          }
        },
        onError: (err) => {
          logAuthError('verify-code', err, { phone: toE164(countryCode, phone) });
          release();
          setOtp('');
        },
      },
    );
  };

  // Android auto-verification: sign in as soon as the screen opens, or when
  // Play Services auto-retrieves the SMS while the user is on this screen.
  useEffect(() => {
    if (auto !== undefined) {
      if (auto) setOtp(auto);
      handleVerify(auto, true);
    }
    return subscribeAutoVerified((result) => {
      const currentId = useOnboardingFlowStore.getState().verificationId;
      if (!currentId || result.verificationId === currentId) {
        if (result.verificationId) setVerificationId(result.verificationId);
        if (result.autoCode) setOtp(result.autoCode);
        handleVerify(result.autoCode ?? '', true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleResend = () => {
    if (resendOtp.isPending) return;
    setOtp('');
    verifyOtp.reset();
    resendOtp.mutate(undefined, {
      onSuccess: (result) => {
        setVerificationId(result.verificationId);
        setSecondsLeft(RESEND_SECONDS);
        if (result.autoVerified) {
          handleVerify(result.autoCode ?? '', true);
          return;
        }
        showSuccess('Code resent via SMS.');
      },
      onError: (err) => {
        logAuthError('resend-code', err, { phone: toE164(countryCode, phone) });
        showError(describeOtpError(err));
      },
    });
  };

  const timerLabel = `00:${String(Math.max(secondsLeft, 0)).padStart(2, '0')}`;
  const busy = submitting || resendOtp.isPending;
  const error = verifyOtp.error ?? resendOtp.error;

  return (
    <OnboardingLayout
      title="Enter the code"
      onBack={() => {
        if (router.canGoBack()) {
          router.back();
        } else {
          router.replace('/(onboarding)/phone');
        }
      }}
      primaryAction={{
        label: 'Continue',
        onPress: () => handleVerify(),
        disabled: !canVerify,
        loading: submitting,
      }}
      description={
        <>
          Sent to{' '}
          <Text style={[styles.phone, { color: colors.ink }]}>
            {countryCode} {phone}
          </Text>
        </>
      }
    >
      <OtpInput value={otp} onChangeText={setOtp} autoFocus editable={!busy} />
      {error ? (
        <Text style={[styles.error, { color: colors.error }]}>{describeOtpError(error)}</Text>
      ) : null}

      {secondsLeft > 0 ? (
        <View style={styles.timerRow}>
          <Clock size={16} color={colors.inkMuted} />
          <Text style={[styles.timerLabel, { color: colors.inkMuted }]}>{timerLabel}</Text>
        </View>
      ) : (
        <View style={styles.resendBlock}>
          <Text style={[styles.resendLabel, { color: colors.inkMuted }]}>Didn't get the code?</Text>
          <View style={styles.resendRow}>
            <Button
              label="Resend SMS"
              variant="secondary"
              size="sm"
              fullWidth={false}
              icon={<MessageSquare size={16} color={colors.secondaryText} />}
              onPress={handleResend}
              disabled={busy}
              loading={resendOtp.isPending}
            />
          </View>
        </View>
      )}
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  phone: { fontWeight: '700' },
  error: { fontSize: 13 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timerLabel: { fontSize: 14 },
  resendBlock: { gap: 12 },
  resendLabel: { fontSize: 14 },
  resendRow: { flexDirection: 'row', gap: 12 },
});
