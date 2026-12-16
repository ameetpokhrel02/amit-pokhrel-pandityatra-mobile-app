import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import dayjs from 'dayjs';
import Toast from 'react-native-toast-message';

import { useTheme } from '@/store/ThemeContext';
import { fetchBookings, updateBookingStatus } from '@/services/booking.service';

const RITUAL_STEPS = [
  { id: 'sankalpa', title: 'Sankalpa & Aachaman', sub: 'Verify devotee name, gotra & intention' },
  { id: 'ganesh', title: 'Ganesh Vandana', sub: 'Invoke Lord Ganesha for auspicious start' },
  { id: 'kalash', title: 'Kalash Sthapana & Navagraha', sub: 'Confirm water, mango leaves & diya setup' },
  { id: 'havan', title: 'Main Puja & Mantra Path', sub: 'Guide sankalpa, pushpanjali & samagri' },
  { id: 'aarti', title: 'Aarti & Dakshina Blessing', sub: 'Conclude ritual and release escrow' },
];

export default function PanditLiveRoomsScreen() {
  const router = useRouter();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({});

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';

  const loadSessions = useCallback(async () => {
    try {
      const res = await fetchBookings({ status: 'ACCEPTED' });
      const data = res.data?.results || res.data || [];
      setSessions(Array.isArray(data) ? data : []);
    } catch {
      setSessions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSessions();
    }, [loadSessions])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadSessions();
    setRefreshing(false);
  }, [loadSessions]);

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCompletePuja = async (id: number) => {
    try {
      await updateBookingStatus(id, { status: 'COMPLETED' });
      Toast.show({ type: 'success', text1: 'Puja Completed', text2: 'Escrow Dakshina released to your wallet.' });
      loadSessions();
    } catch {
      Toast.show({ type: 'error', text1: 'Error', text2: 'Failed to complete puja.' });
    }
  };

  return (
    <SafeAreaView edges={['top']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      <View style={styles.portalPillWrap}>
        <View style={[styles.portalPill, { backgroundColor: isDark ? accentTerracotta + '22' : '#F3ECE2' }]}>
          <Text style={[styles.portalPillText, { color: accentTerracotta }]}>PANDIT PORTAL</Text>
        </View>
      </View>

      <View style={[styles.header, { borderBottomColor: borderSand }]}>
        <Text style={[styles.headerTitle, { color: textCharcoal }]}>Live Puja Rooms</Text>
        <Text style={[styles.headerSub, { color: textMuted }]}>HD WebRTC Video & Ritual Checklist</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentTerracotta} />}
      >
        {/* Active & Upcoming Video Rooms */}
        <Text style={[styles.sectionTitle, { color: textCharcoal }]}>Active & Upcoming Rooms</Text>

        {loading && sessions.length === 0 ? (
          <ActivityIndicator color={accentTerracotta} style={{ marginVertical: 24 }} />
        ) : sessions.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <Ionicons name="videocam-outline" size={38} color={textMuted} />
            <Text style={[styles.emptyTitle, { color: textCharcoal }]}>No active live rooms</Text>
            <Text style={[styles.emptySub, { color: textMuted }]}>
              Accepted online pujas will appear here for 1-tap HD video entry.
            </Text>
          </View>
        ) : (
          <View style={{ gap: 12, marginBottom: 20 }}>
            {sessions.map((item) => (
              <View key={item.id} style={[styles.roomCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
                <View style={styles.roomTop}>
                  <View style={[styles.videoIconBox, { backgroundColor: '#FDF3EF' }]}>
                    <Ionicons name="videocam" size={20} color={accentTerracotta} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.roomTitle, { color: textCharcoal }]} numberOfLines={1}>
                      {item.puja_details?.name || item.service_name || 'Live Vedic Puja'}
                    </Text>
                    <Text style={[styles.roomMeta, { color: textMuted }]}>
                      {item.user_details?.full_name || 'Devotee'} •{' '}
                      {item.booking_date ? dayjs(item.booking_date).format('DD MMM') : 'Today'}{' '}
                      {item.booking_time ? `• ${item.booking_time}` : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.roomActions}>
                  <TouchableOpacity
                    style={[styles.joinBtn, { backgroundColor: accentTerracotta }]}
                    onPress={() =>
                      router.push({
                        pathname: '/video',
                        params: {
                          bookingId: item.id,
                          role: 'pandit',
                          peerName: item.user_details?.full_name || 'Customer',
                          serviceName: item.service_name || item.puja_details?.name,
                        },
                      } as any)
                    }
                  >
                    <Ionicons name="videocam-outline" size={16} color="#FFFFFF" />
                    <Text style={styles.joinBtnText}>Join HD Video Room</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.completeBtn, { borderColor: '#16A34A' }]}
                    onPress={() => handleCompletePuja(item.id)}
                  >
                    <Text style={styles.completeBtnText}>Complete Puja</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Sanskrit Mantra & Samagri Step Checklist */}
        <Text style={[styles.sectionTitle, { color: textCharcoal, marginTop: 6 }]}>
          Sanskrit Mantra & Samagri Checklist
        </Text>
        <View style={[styles.checklistCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
          {RITUAL_STEPS.map((step, idx) => {
            const done = !!checkedSteps[step.id];
            return (
              <TouchableOpacity
                key={step.id}
                onPress={() => toggleStep(step.id)}
                activeOpacity={0.8}
                style={[
                  styles.stepRow,
                  idx < RITUAL_STEPS.length - 1 && { borderBottomWidth: 1, borderBottomColor: borderSand },
                ]}
              >
                <View
                  style={[
                    styles.checkBox,
                    {
                      backgroundColor: done ? accentTerracotta : 'transparent',
                      borderColor: done ? accentTerracotta : borderSand,
                    },
                  ]}
                >
                  {done && <Ionicons name="checkmark" size={13} color="#FFFFFF" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.stepTitle,
                      { color: done ? textMuted : textCharcoal, textDecorationLine: done ? 'line-through' : 'none' },
                    ]}
                  >
                    {step.title}
                  </Text>
                  <Text style={[styles.stepSub, { color: textMuted }]}>{step.sub}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  portalPillWrap: { alignItems: 'center', paddingTop: 6, paddingBottom: 4 },
  portalPill: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 999 },
  portalPillText: { fontSize: 10, fontWeight: '800', letterSpacing: 1 },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerTitle: { fontSize: 19, fontWeight: '800' },
  headerSub: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  scrollContent: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 100 },
  sectionTitle: { fontSize: 15.5, fontWeight: '800', marginBottom: 10 },
  roomCard: { borderRadius: 16, borderWidth: 1, padding: 14, gap: 12 },
  roomTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  videoIconBox: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  roomTitle: { fontSize: 15, fontWeight: '800' },
  roomMeta: { fontSize: 12, marginTop: 2 },
  roomActions: { flexDirection: 'row', gap: 10 },
  joinBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  joinBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  completeBtn: {
    paddingHorizontal: 14,
    height: 40,
    borderRadius: 10,
    borderWidth: 1.2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeBtnText: { color: '#16A34A', fontSize: 12.5, fontWeight: '800' },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 6,
    marginBottom: 18,
  },
  emptyTitle: { fontSize: 15, fontWeight: '800' },
  emptySub: { fontSize: 12.5, textAlign: 'center' },
  checklistCard: { borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  checkBox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: { fontSize: 13.5, fontWeight: '700' },
  stepSub: { fontSize: 11.5, marginTop: 2 },
});
