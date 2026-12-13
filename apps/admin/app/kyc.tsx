import { router } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CheckCircle2, Clock, FileCheck2, ShieldAlert } from 'lucide-react-native';
import { BackButton, cardStyle, radii, spacing, Text, useTheme } from '@ub/ui';
import { useCrewProfile } from '../hooks/useStaff';

export default function PartnerVerificationScreen() {
  const { colors } = useTheme();
  const { data: profile, isLoading } = useCrewProfile();

  const status = profile?.kycStatus ?? 'PENDING';
  const isVerified = status === 'VERIFIED';

  const statusLabel = isVerified
    ? 'Verified Partner'
    : status === 'PENDING'
      ? 'Under Review'
      : status;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.topBar}>
        <BackButton onPress={() => router.back()} color={colors.ink} />
        <Text variant="heading" fontWeight="800" style={{ fontSize: 18, color: colors.ink }}>
          Verification Status
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          <View
            style={[
              styles.card,
              cardStyle,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowGapSm}>
              {isVerified ? (
                <CheckCircle2 size={20} color={colors.success} />
              ) : status === 'PENDING' ? (
                <Clock size={20} color="#D97706" />
              ) : (
                <ShieldAlert size={20} color={colors.error} />
              )}
              <Text fontWeight="700" style={{ color: colors.ink, fontSize: 16 }}>
                {statusLabel}
              </Text>
            </View>
            <Text style={{ color: colors.inkMuted, fontSize: 13, lineHeight: 20 }}>
              {isVerified
                ? 'Your UbCrew Partner profile is verified. Go Online from the New Jobs tab to accept customer bookings.'
                : 'Document verification is completed manually by UbCrew Partner Support during onboarding. Contact your city coordinator to verify your account.'}
            </Text>
          </View>

          {profile?.documents.length ? (
            <View
              style={[
                styles.card,
                cardStyle,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowGapSm}>
                <FileCheck2 size={16} color={colors.primary} />
                <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
                  SUBMITTED DOCUMENTS
                </Text>
              </View>
              {profile.documents.map((doc) => (
                <View key={doc.id} style={styles.docRow}>
                  <Text fontWeight="600" style={{ color: colors.ink, fontSize: 13 }}>
                    {doc.docType}
                  </Text>
                  <Text fontWeight="600" style={{ color: colors.inkMuted, fontSize: 12 }}>
                    {doc.verificationStatus}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  card: { borderWidth: 1, borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  sectionTitle: { fontSize: 11, letterSpacing: 0.8 },
  rowGapSm: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  docRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
});
