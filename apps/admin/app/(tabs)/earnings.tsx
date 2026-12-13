import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Clock, IndianRupee, Wallet } from 'lucide-react-native';
import { cardStyle, formatPrice, radii, spacing, Text, useTheme } from '@ub/ui';
import { useMyEarnings } from '../../hooks/useStaff';

export default function EarningsScreen() {
  const { colors } = useTheme();
  const { data: earnings, isLoading, isRefetching, refetch } = useMyEarnings();

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text fontWeight="700" style={{ fontSize: 11, color: colors.inkMuted, letterSpacing: 0.8 }}>
          PARTNER WALLET
        </Text>
        <Text variant="heading" fontWeight="800" style={{ fontSize: 22, color: colors.ink }}>
          Earnings & Payouts
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
            />
          }
        >
          {/* UC Partner Dark Balance Hero Card */}
          <View style={[styles.heroCard, cardStyle, { backgroundColor: colors.primary }]}>
            <View style={styles.rowBetween}>
              <Text style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)' }}>
                Available for Payout
              </Text>
              <Wallet size={18} color="#FFFFFF" />
            </View>
            <Text fontWeight="800" style={{ fontSize: 32, color: '#FFFFFF', marginTop: 4 }}>
              {formatPrice(earnings?.availablePayable ?? 0)}
            </Text>
            <View style={styles.heroDivider} />
            <View style={styles.rowBetween}>
              <View>
                <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)' }}>Total Earned</Text>
                <Text fontWeight="700" style={{ fontSize: 15, color: '#FFFFFF' }}>
                  {formatPrice(earnings?.totalEarned ?? 0)}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)' }}>Paid Out</Text>
                <Text fontWeight="700" style={{ fontSize: 15, color: '#34D399' }}>
                  {formatPrice(earnings?.settledTotal ?? 0)}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.grid}>
            <View
              style={[
                styles.statCard,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Clock size={16} color="#D97706" />
              <Text style={{ fontSize: 12, color: colors.inkMuted }}>Clearing in 3 Days</Text>
              <Text fontWeight="800" style={{ fontSize: 18, color: '#B45309' }}>
                {formatPrice(earnings?.onHold ?? 0)}
              </Text>
            </View>
            <View
              style={[
                styles.statCard,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <IndianRupee size={16} color={colors.ink} />
              <Text style={{ fontSize: 12, color: colors.inkMuted }}>Adjustments</Text>
              <Text fontWeight="800" style={{ fontSize: 18, color: colors.ink }}>
                {formatPrice(earnings?.penaltyTotal ?? 0)}
              </Text>
            </View>
          </View>

          <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
            JOB PAYOUTS
          </Text>
          {!earnings?.accruals.length ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.inkMuted }}>No completed job payouts yet.</Text>
            </View>
          ) : (
            earnings.accruals.map((acc) => (
              <View
                key={acc.id}
                style={[
                  styles.rowCard,
                  cardStyle,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text fontWeight="700" style={{ color: colors.ink }}>
                    #{acc.bookingCode}
                  </Text>
                  <Text fontWeight="800" style={{ color: colors.success, fontSize: 15 }}>
                    {formatPrice(acc.dailyEarnings)}
                  </Text>
                </View>
                <View style={styles.rowBetween}>
                  <Text style={{ fontSize: 12, color: colors.inkMuted }}>
                    Job Date: {new Date(acc.shiftDate).toLocaleDateString('en-IN')}
                  </Text>
                  <Text
                    fontWeight="600"
                    style={{ fontSize: 12, color: acc.isSettled ? colors.success : '#D97706' }}
                  >
                    {acc.isSettled
                      ? 'Paid Out'
                      : `Releases ${new Date(acc.holdReleaseAt).toLocaleDateString('en-IN')}`}
                  </Text>
                </View>
              </View>
            ))
          )}

          <Text fontWeight="700" style={[styles.sectionTitle, { color: colors.inkMuted }]}>
            PAYMENT HISTORY
          </Text>
          {!earnings?.recentEntries.length ? (
            <View
              style={[
                styles.emptyCard,
                { backgroundColor: colors.surfaceSubtle, borderColor: colors.border },
              ]}
            >
              <Text style={{ color: colors.inkMuted }}>No payment transactions yet.</Text>
            </View>
          ) : (
            earnings.recentEntries.map((entry) => (
              <View
                key={entry.id}
                style={[
                  styles.rowCard,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                <View style={styles.rowBetween}>
                  <Text fontWeight="600" style={{ color: colors.ink, flex: 1 }}>
                    {entry.description}
                  </Text>
                  <Text
                    fontWeight="700"
                    style={{ color: entry.credit > 0 ? colors.success : colors.error }}
                  >
                    {entry.credit > 0
                      ? `+${formatPrice(entry.credit)}`
                      : `-${formatPrice(entry.debit)}`}
                  </Text>
                </View>
                <Text style={{ fontSize: 11, color: colors.inkMuted }}>
                  {entry.bookingCode ? `#${entry.bookingCode} · ` : ''}
                  {new Date(entry.postedAt).toLocaleString('en-IN')}
                </Text>
              </View>
            ))
          )}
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
  heroCard: {
    borderRadius: radii.lg,
    padding: spacing.lg,
  },
  heroDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.14)',
    marginVertical: spacing.md,
  },
  grid: { flexDirection: 'row', gap: spacing.sm },
  statCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: 4,
  },
  sectionTitle: { fontSize: 11, letterSpacing: 0.8, marginTop: spacing.xs },
  emptyCard: { borderWidth: 1, borderRadius: radii.md, padding: spacing.lg, alignItems: 'center' },
  rowCard: { borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 4 },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
});
