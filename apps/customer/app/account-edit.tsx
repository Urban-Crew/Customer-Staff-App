import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Keyboard, StyleSheet, View } from 'react-native';
import { AxiosError } from '@ub/api-client';
import type { UpdateProfileRequest } from '@ub/shared-types';
import { Input, OnboardingLayout, Text, spacing, useTheme, useToast } from '@ub/ui';
import { isValidEmail } from '../lib/email';
import { EmailVerificationSheet } from '../components/EmailVerificationSheet';
import { createLogger } from '../lib/logger';
import { useAuthStore } from '../lib/store/authStore';
import { realName, useProfile, useUpdateProfile } from '../services/profile.service';

const log = createLogger('Profile');
const MAX_NAME = 120;

function describeError(err: unknown): string {
  if (err instanceof AxiosError) {
    const message = (err.response?.data as { message?: string | string[] } | undefined)?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && message.length) return message[0];
    if (!err.response) return 'No internet connection. Check your network and try again.';
  }
  return 'Could not save your details. Please try again.';
}

export default function AccountEditScreen() {
  const { colors } = useTheme();
  const { showSuccess, showError } = useToast();
  const user = useAuthStore((s) => s.user);
  const profile = useProfile();
  const save = useUpdateProfile();

  // Server values once loaded; until then what the app already knows.
  const savedName = profile.data ? realName(profile.data.fullName) : realName(user?.name);
  const savedEmail = profile.data ? (profile.data.email ?? '') : (user?.email ?? '');

  const [name, setName] = useState(savedName);
  const [email, setEmail] = useState(savedEmail);
  const [pending, setPending] = useState<UpdateProfileRequest & { email: string }>();
  const [touched, setTouched] = useState(false);

  // Fill the form with the server copy when it arrives, unless the user already started typing.
  useEffect(() => {
    if (profile.data && !touched) {
      setName(realName(profile.data.fullName));
      setEmail(profile.data.email ?? '');
    }
  }, [profile.data, touched]);

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  const patch: UpdateProfileRequest = {};
  if (trimmedName && trimmedName !== savedName) patch.fullName = trimmedName;
  if (trimmedEmail && trimmedEmail.toLowerCase() !== savedEmail.toLowerCase()) {
    patch.email = trimmedEmail;
  }

  const emailError =
    patch.email && !isValidEmail(patch.email)
      ? 'Enter a valid email address.'
      : !trimmedEmail && savedEmail
        ? 'Email can’t be removed once added — enter a new one instead.'
        : null;
  const nameError = !trimmedName && savedName ? 'Name can’t be empty.' : null;
  const hasChanges = Object.keys(patch).length > 0;
  const canSave = hasChanges && !emailError && !nameError;

  const handleSave = () => {
    if (!canSave || save.isPending || pending) return;
    if (patch.email) {
      Keyboard.dismiss();
      setPending({ ...patch, email: patch.email });
      return;
    }
    save.mutate(patch, {
      onSuccess: () => {
        showSuccess('Account details updated.');
        router.back();
      },
      onError: (err) => {
        log.error('Profile update failed', {
          fields: Object.keys(patch),
          status: err instanceof AxiosError ? (err.response?.status ?? 'no response') : undefined,
          response: err instanceof AxiosError ? err.response?.data : undefined,
          message: err.message,
        });
        showError(describeError(err));
      },
    });
  };

  const phone = user && 'phone' in user ? user.phone : null;

  return (
    <OnboardingLayout
      horizontalPadding={spacing.md}
      title="Edit account details"
      description={phone ? `Signed in with ${phone}` : undefined}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/account'))}
      primaryAction={{
        label: 'Save changes',
        onPress: handleSave,
        disabled: !canSave,
        loading: save.isPending,
      }}
    >
      {profile.isLoading && !user ? (
        <ActivityIndicator color={colors.ink} />
      ) : (
        <>
          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.inkMuted }]}>Full name</Text>
            <Input
              value={name}
              onChangeText={(v) => {
                setTouched(true);
                setName(v);
              }}
              placeholder="Your name"
              autoCapitalize="words"
              autoComplete="name"
              textContentType="name"
              maxLength={MAX_NAME}
              returnKeyType="next"
              error={!!nameError}
            />
            {nameError ? (
              <Text style={[styles.error, { color: colors.error }]}>{nameError}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={[styles.label, { color: colors.inkMuted }]}>Email</Text>
            <Input
              value={email}
              onChangeText={(v) => {
                setTouched(true);
                setEmail(v);
              }}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              returnKeyType="done"
              onSubmitEditing={handleSave}
              error={!!emailError}
            />
            {emailError ? (
              <Text style={[styles.error, { color: colors.error }]}>{emailError}</Text>
            ) : (
              <Text style={[styles.hint, { color: colors.inkMuted }]}>
                Used for booking confirmations and receipts.
              </Text>
            )}
          </View>

          {profile.isError ? (
            <Text style={[styles.hint, { color: colors.inkMuted }]}>
              Couldn’t load your latest details — showing what’s saved on this phone.
            </Text>
          ) : null}
        </>
      )}
      {pending && (
        <EmailVerificationSheet
          changes={pending}
          onCancel={(address) => {
            setPending(undefined);
            setEmail(address);
          }}
          onVerified={() => {
            setPending(undefined);
            showSuccess('Email verified and account details updated.');
            router.back();
          }}
        />
      )}
    </OnboardingLayout>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  label: { fontSize: 13 },
  hint: { fontSize: 12 },
  error: { fontSize: 12 },
});
