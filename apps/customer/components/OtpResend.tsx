import { Clock, Mail, MessageSquare } from 'lucide-react-native';
import { StyleSheet, Text, View } from 'react-native';
import { Button, useTheme } from '@ub/ui';

interface Props {
  channel: 'SMS' | 'email';
  secondsLeft: number;
  disabled: boolean;
  loading: boolean;
  onResend: () => void;
}

export function OtpResend({ channel, secondsLeft, disabled, loading, onResend }: Props) {
  const { colors } = useTheme();
  const Icon = channel === 'SMS' ? MessageSquare : Mail;
  if (secondsLeft > 0) {
    const minutes = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
    const seconds = String(secondsLeft % 60).padStart(2, '0');
    return (
      <View style={styles.timerRow}>
        <Clock size={16} color={colors.inkMuted} />
        <Text style={{ color: colors.inkMuted }}>
          {minutes}:{seconds}
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.resendBlock}>
      <Text style={{ color: colors.inkMuted }}>Didn't get the code?</Text>
      <Button
        label={`Resend ${channel}`}
        variant="secondary"
        size="sm"
        fullWidth={false}
        icon={<Icon size={16} color={colors.secondaryText} />}
        onPress={onResend}
        disabled={disabled}
        loading={loading}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  resendBlock: { gap: 12 },
});
