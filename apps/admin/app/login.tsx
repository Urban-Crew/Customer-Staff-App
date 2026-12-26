import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import { AxiosError } from '@ub/api-client';
import { Button, OnboardingLayout, OtpInput, PhoneInput, useTheme, useToast } from '@ub/ui';
import {
  confirmPhoneCode,
  describeFirebaseAuthError,
  sendPhoneCode,
} from '../lib/firebasePhoneAuth';
import { useAuthStore } from '../lib/store/authStore';

const RESEND_SECONDS = 30;

function toE164(countryCode: string, phone: string) {
  const digits = `${countryCode}${phone}`.replace(/[^0-9+]/g, '');
  return digits.startsWith('+') ? digits : `+${digits}`;
}

function describeError(err: unknown): string {
  const firebase = describeFirebaseAuthError(err);
  if (firebase) return firebase;
  if (err instanceof AxiosError) {
    const body = err.response?.data as { message?: string | string[]; error?: string } | undefined;
    if (body?.error === 'DEVICE_MISMATCH' || err.response?.status === 409) {
      return 'This account is linked to another phone. Ask operations to reset your device.';
    }
    if (typeof body?.message === 'string') return body.message;
    if (Array.isArray(body?.message) && body.message.length) return body.message[0];
    if (!err.response) return 'No internet connection. Check your network and try again.';
  }
  return err instanceof Error ? err.message : 'Something went wrong. Please try again.';
}

/** Staff sign-in: Firebase Phone Auth → backend staff/firebase-login (device-bound session). */
export default function LoginScreen() {
  const { colors } = useTheme();
  const { showSuccess, showError } = useToast();
  const loginWithFirebase = useAuthStore((s) => s.loginWithFirebase);

  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const attempt = useRef(0);
  const verificationId = useRef<string | null>(null);

  useEffect(
    () => () => {
      attempt.current++;
    },
    [],
  );

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const t = setInterval(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [secondsLeft]);

  const finish = async (id: string, otp: string) => {
    const idToken = await confirmPhoneCode(id, otp);
    await loginWithFirebase(idToken);
    router.replace('/');
  };

  const send = async (forceResend = false) => {
    const current = ++attempt.current;
    setBusy(true);
    setError(null);
    try {
      const result = await sendPhoneCode(toE164(countryCode, phone), forceResend);
      if (current !== attempt.current) return;
      verificationId.current = result.verificationId;
      setStep('code');
      setCode('');
      setSecondsLeft(RESEND_SECONDS);
      if (forceResend) showSuccess('Code resent via SMS.');
      setBusy(false);
      const autoCode = await result.autoCode;
      if (autoCode === null || current !== attempt.current) return;
      setBusy(true);
      await finish(result.verificationId, autoCode);
    } catch (err) {
      if (current !== attempt.current) return;
      setError(describeError(err));
      showError(describeError(err));
    } finally {
      if (current === attempt.current) setBusy(false);
    }
  };

  const verify = async () => {
    if (!verificationId.current || code.length !== 6 || busy) return;
    attempt.current++;
    setBusy(true);
    setError(null);
    try {
      await finish(verificationId.current, code);
    } catch (err) {
      setCode('');
      setError(describeError(err));
    } finally {
      setBusy(false);
    }
  };

  if (step === 'phone') {
    return (
      <OnboardingLayout
        title="Staff sign in"
        description="Enter the phone number registered with Urban Crew. We'll text you a 6-digit code."
        primaryAction={{
          label: 'Send code',
          onPress: () => send(),
          disabled: phone.trim().length < 7,
          loading: busy,
        }}
      >
        <PhoneInput
          countryCode={countryCode}
          onChangeCountryCode={setCountryCode}
          value={phone}
          onChangeText={setPhone}
          autoFocus
        />
        {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
      </OnboardingLayout>
    );
  }

  return (
    <OnboardingLayout
      title="Enter the code"
      description={
        <>
          Sent to{' '}
          <Text style={{ color: colors.ink, fontWeight: '600' }}>
            {countryCode} {phone}
          </Text>
        </>
      }
      onBack={() => {
        attempt.current++;
        setBusy(false);
        setStep('phone');
        setError(null);
      }}
      primaryAction={{
        label: 'Sign in',
        onPress: verify,
        disabled: code.length !== 6,
        loading: busy,
      }}
    >
      <OtpInput value={code} onChangeText={setCode} autoFocus editable={!busy} />
      {error ? <Text style={[styles.error, { color: colors.error }]}>{error}</Text> : null}
      {secondsLeft > 0 ? (
        <Text style={{ color: colors.inkMuted }}>
          Resend in 00:{String(secondsLeft).padStart(2, '0')}
        </Text>
      ) : (
        <Button
          label="Resend SMS"
          variant="secondary"
          size="sm"
          fullWidth={false}
          onPress={() => send(true)}
          disabled={busy}
        />
      )}
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  error: { fontSize: 13 },
});
