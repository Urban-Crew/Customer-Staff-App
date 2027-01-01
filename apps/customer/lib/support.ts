import { Alert, Linking } from 'react-native';

export const SUPPORT_EMAIL = 'support@ubcrew.in';

export function contactSupport() {
  Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => {
    Alert.alert('Contact support', `Email us at ${SUPPORT_EMAIL}`);
  });
}
