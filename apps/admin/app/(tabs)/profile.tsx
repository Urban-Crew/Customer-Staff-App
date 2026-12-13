import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ChevronRight,
  FileCheck,
  LogOut,
  ShieldCheck,
  Smartphone,
  Star,
} from 'lucide-react-native';
import { Button, cardStyle, radii, spacing, Text, useTheme } from '@ub/ui';
import { useCrewProfile } from '../../hooks/useStaff';
import { useAuthStore } from '../../lib/store/authStore';

export default function PartnerProfileScreen() {
  const { colors } = useTheme();
  const { data: profile, isLoading } = useCrewProfile();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const initials = (profile?.fullName || 'UP')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text fontWeight="700" style={{ fontSize: 11, color: colors.inkMuted, letterSpacing: 0.8 }}>
          UBCREW PARTNER
        </Text>
        <Text variant="heading" fontWeight="800" style={{ fontSize: 22, color: colors.ink }}>
          Profile & Account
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
              styles.profileHero,
              cardStyle,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
              <Text fontWeight="800" style={{ color: '#FFFFFF', fontSize: 18 }}>
                {initials || 'UP'}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text fontWeight="800" style={{ fontSize: 18, color: colors.ink }}>
                {profile?.fullName || 'UbCrew Partner'}
              </Text>
              <Text style={{ fontSize: 13, color: colors.inkMuted }}>
                {profile?.phone || user?.phone} · {profile?.category || 'Service Partner'}
              </Text>
              <View style={[styles.statsRow, { marginTop: 6 }]}>
                <View style={[styles.metricChip, { backgroundColor: colors.surfaceSubtle }]}>
                  <Star size={12} color={colors.accent} fill={colors.accent} />
                  <Text fontWeight="700" style={{ color: colors.ink, fontSize: 12 }}>
                    {profile?.ratingAvg && profile.ratingAvg > 0
                      ? `${profile.ratingAvg.toFixed(1)} (${profile.ratingCount ?? 0})`
                      : 'New Partner'}
                  </Text>
                </View>
                <View style={[styles.metricChip, { backgroundColor: colors.surfaceSubtle }]}>
                  <ShieldCheck size={12} color={colors.success} />
                  <Text fontWeight="700" style={{ color: colors.ink, fontSize: 12 }}>
                    Score {profile?.reliabilityScore?.toFixed(2) ?? '5.00'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => router.push('/kyc')}
            style={[
              styles.card,
              cardStyle,
              styles.rowBetween,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.rowGap}>
              <View style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle }]}>
                <FileCheck size={18} color={colors.primary} />
              </View>
              <View>
                <Text fontWeight="700" style={{ color: colors.ink, fontSize: 15 }}>
                  Document Verification
                </Text>
                <Text style={{ color: colors.inkMuted, fontSize: 12 }}>
                  {profile?.kycStatus === 'VERIFIED'
                    ? 'Verified Partner'
                    : `Status: ${profile?.kycStatus ?? 'Pending Review'}`}
                  {profile?.documents.length ? ` · ${profile.documents.length} doc(s)` : ''}
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color={colors.inkFaint} />
          </Pressable>

          {profile?.deviceBinding ? (
            <View
              style={[
                styles.card,
                cardStyle,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.rowGap}>
                <View style={[styles.iconBox, { backgroundColor: colors.surfaceSubtle }]}>
                  <Smartphone size={18} color={colors.inkMuted} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text fontWeight="700" style={{ color: colors.ink, fontSize: 14 }}>
                    Registered Device ({profile.deviceBinding.isLocked ? 'Active' : 'Unlocked'})
                  </Text>
                  <Text numberOfLines={1} style={{ color: colors.inkMuted, fontSize: 12 }}>
                    ID: {profile.deviceBinding.deviceId}
                  </Text>
                </View>
              </View>
            </View>
          ) : null}

          <View style={{ marginTop: spacing.xs }}>
            <Button
              label="Sign Out"
              variant="secondary"
              onPress={logout}
              icon={<LogOut size={16} color={colors.ink} />}
            />
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.md },
  profileHero: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metricChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  card: { borderWidth: 1, borderRadius: radii.lg, padding: spacing.md, gap: 6 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
