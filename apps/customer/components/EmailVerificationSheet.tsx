import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useMutation } from '@tanstack/react-query';
import { TrueSheet } from '@lodev09/react-native-true-sheet';
import { Pencil, X } from 'lucide-react-native';
import { AxiosError } from '@ub/api-client';
import type { UpdateProfileRequest } from '@ub/shared-types';
import { Button, Input, OtpInput, Text, spacing, useTheme } from '@ub/ui';
import { isValidEmail } from '../lib/email';
import { OtpResend } from './OtpResend';
import { requestEmailCode, useUpdateProfile } from '../services/profile.service';

interface Props {
  changes: UpdateProfileRequest & { email: string };
  onCancel: (email: string) => void;
  onVerified: () => void;
}

function messageFor(error: unknown) {
  if (error instanceof AxiosError) {
    const message = error.response?.data?.message;
    if (typeof message === 'string') return message;
    if (Array.isArray(message) && message.length) return message[0];
    if (!error.response) return 'Check your connection and try again.';
  }
  return 'Email verification failed. Please try again.';
}

export function EmailVerificationSheet({ changes, onCancel, onVerified }: Props) {
  const { colors } = useTheme();
  const sheet = useRef<TrueSheet>(null);
  const verified = useRef(false);
  const [email, setEmail] = useState(changes.email);
  const [draft, setDraft] = useState<string | null>(null);
  const started = useRef(false);
  const [code, setCode] = useState('');
  const [remaining, setRemaining] = useState(30);
  const save = useUpdateProfile();
  const { mutate: send, ...delivery } = useMutation({
    mutationFn: async ({ address }: { address: string; resend?: boolean }) => {
      const requestedAt = Date.now();
      const { resendAfter } = await requestEmailCode(address);
      return requestedAt + resendAfter * 1000;
    },
    onSuccess: (nextSendAt) => {
      setRemaining(Math.max(0, Math.ceil((nextSendAt - Date.now()) / 1000)));
    },
    onError: () => setRemaining(0),
  });
  const busy = save.isPending || delivery.isPending;
  const error = save.error ?? delivery.error;

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    send({ address: changes.email });
  }, [changes.email, send]);

  useEffect(() => {
    if (!remaining) return;
    const timer = setTimeout(() => setRemaining(remaining - 1), 1000);
    return () => clearTimeout(timer);
  }, [remaining]);

  const resend = () => {
    if (busy || remaining) return;
    save.reset();
    setCode('');
    send({ address: email, resend: true });
  };

  const verify = () => {
    if (busy || code.length !== 6) return;
    Keyboard.dismiss();
    save.mutate(
      { ...changes, email, emailOtp: code },
      {
        onSuccess: () => {
          verified.current = true;
          sheet.current?.dismiss();
        },
      },
    );
  };

  return (
    <TrueSheet
      ref={sheet}
      initialDetentIndex={0}
      detents={[0.68, 1]}
      scrollable
      scrollableOptions={{ keyboardScrollOffset: spacing.lg }}
      grabber={false}
      draggable={false}
      onBackPress={() => true}
      cornerRadius={24}
      backgroundColor={colors.background}
      dismissible={false}
      onDidDismiss={() => (verified.current ? onVerified() : onCancel(email))}
    >
      <View style={styles.header}>
        <Text variant="heading" fontWeight="700" style={styles.title}>
          Verify your email
        </Text>
        <Pressable
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Close verification"
          disabled={save.isPending}
          onPress={() => sheet.current?.dismiss()}
        >
          <X size={22} color={colors.ink} />
        </Pressable>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
      >
        {draft !== null ? (
          <>
            <Input
              autoFocus
              accessibilityLabel="Email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={draft}
              onChangeText={setDraft}
              error={!isValidEmail(draft)}
            />
            <Button
              label={remaining ? `Send code in ${remaining}s` : 'Send code'}
              disabled={busy || remaining > 0 || !isValidEmail(draft) || draft.trim() === email}
              onPress={() => {
                const address = draft.trim();
                setEmail(address);
                setDraft(null);
                setCode('');
                save.reset();
                send({ address });
              }}
            />
            <Button label="Cancel" variant="ghost" onPress={() => setDraft(null)} />
          </>
        ) : (
          <>
            <Pressable
              style={styles.emailRow}
              accessibilityRole="button"
              accessibilityLabel={`Edit email ${email}`}
              hitSlop={8}
              disabled={save.isPending}
              onPress={() => setDraft(email)}
            >
              <Text fontWeight="600" style={styles.email}>
                {email}
              </Text>
              <Pencil size={16} color={colors.ink} />
            </Pressable>
            <OtpInput
              autoFocus
              value={code}
              editable={!save.isPending}
              onChangeText={(value) => {
                setCode(value);
                if (save.isError) save.reset();
              }}
            />
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: colors.error }}>
                {messageFor(error)}
              </Text>
            )}
            <OtpResend
              channel="email"
              secondsLeft={remaining}
              onResend={resend}
              disabled={busy}
              loading={delivery.isPending && !!delivery.variables?.resend}
            />
            <Button
              label="Verify and save"
              disabled={code.length !== 6 || busy}
              loading={save.isPending}
              onPress={verify}
            />
          </>
        )}
      </ScrollView>
    </TrueSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.xl,
  },
  title: { fontSize: 19, flex: 1 },
  emailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'flex-start',
  },
  email: { flexShrink: 1 },
  scroll: { flex: 1 },
  body: { paddingVertical: spacing.lg, paddingHorizontal: spacing.md, gap: spacing.lg },
});
