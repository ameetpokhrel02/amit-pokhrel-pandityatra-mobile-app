import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  TextInput,
  RefreshControl,
  Modal,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Toast from 'react-native-toast-message';
import dayjs from 'dayjs';

import { useTheme } from '@/store/ThemeContext';
import { fetchWalletBalance, requestWithdrawal, getWithdrawals } from '@/services/pandit.service';

export default function PanditWalletScreen() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [wallet, setWallet] = useState<any>({ balance: '0', pending_escrow: '0', recent_transactions: [] });
  const [withdrawals, setWithdrawals] = useState<any[]>([]);

  const [modalVisible, setModalVisible] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [bankDetails, setBankDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';

  const loadData = useCallback(async () => {
    try {
      const [walletRes, wdRes] = await Promise.allSettled([
        fetchWalletBalance(),
        getWithdrawals(),
      ]);

      if (walletRes.status === 'fulfilled') {
        setWallet(walletRes.value.data || { balance: '0', recent_transactions: [] });
      }
      if (wdRes.status === 'fulfilled') {
        const list = wdRes.value.data?.results || wdRes.value.data || [];
        setWithdrawals(Array.isArray(list) ? list : []);
      }
    } catch {
      // Keep default zero state
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData();
  }, [loadData]);

  const availableBalance = parseFloat(wallet?.balance || '0') || 0;
  const pendingEscrow = parseFloat(wallet?.pending_escrow || '0') || 0;
  const totalEarned = parseFloat(wallet?.total_earned || wallet?.balance || '0') || 0;

  const handleWithdraw = async () => {
    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      Toast.show({ type: 'error', text1: 'Invalid Amount', text2: 'Enter a valid NPR amount.' });
      return;
    }
    if (amount > availableBalance) {
      Toast.show({ type: 'error', text1: 'Insufficient Balance', text2: 'Exceeds available Dakshina.' });
      return;
    }
    if (!bankDetails.trim()) {
      Toast.show({ type: 'error', text1: 'Account Required', text2: 'Enter your Bank or eSewa details.' });
      return;
    }

    try {
      setSubmitting(true);
      await requestWithdrawal({ amount, bank_details: bankDetails.trim() });
      setModalVisible(false);
      setWithdrawAmount('');
      setBankDetails('');
      Toast.show({ type: 'success', text1: 'Withdrawal Requested', text2: 'Pending admin settlement.' });
      loadData();
    } catch (e: any) {
      Toast.show({
        type: 'error',
        text1: 'Request Failed',
        text2: e?.response?.data?.detail || e?.message || 'Failed to submit withdrawal.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const historyItems = withdrawals.length > 0 ? withdrawals : wallet?.recent_transactions || [];

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.portalPillWrap}>
        <View style={[styles.portalPill, { backgroundColor: isDark ? accentTerracotta + '22' : '#F3ECE2' }]}>
          <Text style={[styles.portalPillText, { color: accentTerracotta }]}>PANDIT PORTAL</Text>
        </View>
      </View>

      <View style={styles.header}>
        <Text style={[styles.headerTitle, { color: textCharcoal }]}>Dakshina Wallet</Text>
        <Text style={[styles.headerSub, { color: textMuted }]}>Earnings & Escrow Settlement</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentTerracotta} />}
      >
        {/* Hero Wallet Card */}
        <LinearGradient
          colors={['#E86A42', '#D95D39', '#C64B28']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <Text style={styles.heroLabel}>Available NPR Dakshina</Text>
          <Text style={styles.heroAmount}>NPR {availableBalance.toLocaleString()}</Text>
          <Text style={styles.heroSub}>Instant settlement via Bank Transfer or eSewa</Text>

          <TouchableOpacity
            style={styles.withdrawBtn}
            onPress={() => setModalVisible(true)}
            activeOpacity={0.9}
          >
            <MaterialCommunityIcons name="bank-outline" size={16} color={accentTerracotta} />
            <Text style={[styles.withdrawBtnText, { color: accentTerracotta }]}>
              Withdraw to Bank / eSewa →
            </Text>
          </TouchableOpacity>
        </LinearGradient>

        {/* 2-Column Escrow & Earnings Summary */}
        <View style={styles.summaryRow}>
          <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <View style={styles.summaryTop}>
              <Text style={[styles.summaryLabel, { color: textMuted }]}>Pending Escrow</Text>
              <Ionicons name="lock-closed-outline" size={14} color={textMuted} />
            </View>
            <Text style={[styles.summaryVal, { color: textCharcoal }]}>
              NPR {pendingEscrow.toLocaleString()}
            </Text>
          </View>

          <View style={[styles.summaryCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <View style={styles.summaryTop}>
              <Text style={[styles.summaryLabel, { color: textMuted }]}>Total Dakshina</Text>
              <Ionicons name="sparkles-outline" size={14} color={accentTerracotta} />
            </View>
            <Text style={[styles.summaryVal, { color: textCharcoal }]}>
              NPR {totalEarned.toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Payout History */}
        <View style={styles.historyHeader}>
          <Text style={[styles.historyTitle, { color: textCharcoal }]}>Payout & Settlement History</Text>
          <TouchableOpacity onPress={() => router.push('/(pandit)/payout-history' as any)}>
            <Text style={[styles.viewAllLink, { color: accentTerracotta }]}>View All</Text>
          </TouchableOpacity>
        </View>

        {loading && historyItems.length === 0 ? (
          <ActivityIndicator color={accentTerracotta} style={{ marginTop: 24 }} />
        ) : historyItems.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Ionicons name="wallet-outline" size={38} color={textMuted} />
            <Text style={[styles.emptyTitle, { color: textCharcoal }]}>No transactions yet</Text>
            <Text style={[styles.emptySub, { color: textMuted }]}>
              Completed puja Dakshina and withdrawals will appear here.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 10 }}>
            {historyItems.slice(0, 8).map((item: any, idx: number) => (
              <View key={item.id || idx} style={[styles.historyRow, { backgroundColor: cardBg, borderColor: borderSand }]}>
                <View style={[styles.historyIconBox, { backgroundColor: '#FDF3EF' }]}>
                  <Ionicons name="cash-outline" size={18} color={accentTerracotta} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.historyRowTitle, { color: textCharcoal }]} numberOfLines={1}>
                    {item.description || `Payout #${item.id || idx + 1}`}
                  </Text>
                  <Text style={[styles.historyRowMeta, { color: textMuted }]}>
                    {item.status || 'Settled'} • {dayjs(item.created_at || item.requested_at).format('DD MMM, YYYY')}
                  </Text>
                </View>
                <Text style={[styles.historyAmt, { color: '#16A34A' }]}>
                  NPR {parseFloat(item.amount || '0').toLocaleString()}
                </Text>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Withdrawal Modal */}
      <Modal visible={modalVisible} transparent animationType="fade" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Text style={[styles.modalTitle, { color: textCharcoal }]}>Withdraw Dakshina</Text>
            <Text style={[styles.modalSub, { color: textMuted }]}>
              Available: NPR {availableBalance.toLocaleString()}
            </Text>
            <TextInput
              style={[styles.modalInput, { backgroundColor: bgPaper, borderColor: borderSand, color: textCharcoal }]}
              placeholder="Amount in NPR"
              placeholderTextColor={textMuted}
              keyboardType="numeric"
              value={withdrawAmount}
              onChangeText={setWithdrawAmount}
            />
            <TextInput
              style={[styles.modalInput, { backgroundColor: bgPaper, borderColor: borderSand, color: textCharcoal }]}
              placeholder="Bank Name & A/C or eSewa ID"
              placeholderTextColor={textMuted}
              value={bankDetails}
              onChangeText={setBankDetails}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: borderSand }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={[styles.modalCancelText, { color: textCharcoal }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirmBtn, { backgroundColor: accentTerracotta }]}
                onPress={handleWithdraw}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalConfirmText}>Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  portalPillWrap: { alignItems: 'center', paddingTop: 6, paddingBottom: 4 },
  portalPill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  portalPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  header: { paddingHorizontal: 18, paddingBottom: 12 },
  headerTitle: { fontSize: 19, fontWeight: '800' },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  scrollContent: { paddingHorizontal: 18, paddingBottom: 100 },
  heroCard: { borderRadius: 18, padding: 18, marginBottom: 14 },
  heroLabel: { color: 'rgba(255,255,255,0.9)', fontSize: 12.5, fontWeight: '600' },
  heroAmount: { color: '#FFFFFF', fontSize: 28, fontWeight: '900', marginTop: 4 },
  heroSub: { color: 'rgba(255,255,255,0.88)', fontSize: 11.5, marginTop: 4, marginBottom: 14 },
  withdrawBtn: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  withdrawBtnText: { fontSize: 13.5, fontWeight: '800' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  summaryCard: { flex: 1, borderRadius: 14, borderWidth: 1, padding: 12 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  summaryLabel: { fontSize: 11.5, fontWeight: '600' },
  summaryVal: { fontSize: 16, fontWeight: '900' },
  historyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  historyTitle: { fontSize: 16, fontWeight: '800' },
  viewAllLink: { fontSize: 12.5, fontWeight: '700' },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  historyIconBox: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  historyRowTitle: { fontSize: 13.5, fontWeight: '700' },
  historyRowMeta: { fontSize: 11.5, marginTop: 2 },
  historyAmt: { fontSize: 13.5, fontWeight: '800' },
  emptyCard: { borderRadius: 16, borderWidth: 1, padding: 28, alignItems: 'center', gap: 6 },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptySub: { fontSize: 12.5, textAlign: 'center' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: { borderRadius: 18, borderWidth: 1, padding: 20, gap: 12 },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalSub: { fontSize: 13 },
  modalInput: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
    fontWeight: '500',
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: { fontSize: 14, fontWeight: '700' },
  modalConfirmBtn: { flex: 1, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modalConfirmText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
