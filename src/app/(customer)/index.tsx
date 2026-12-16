import React, { useRef, useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
  StyleSheet,
  TextInput,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import dayjs from 'dayjs';

import { useAuthStore } from '@/store/auth.store';
import { useCartStore } from '@/store/cart.store';
import { useLocationStore } from '@/store/location.store';
import { useNotificationStore } from '@/store/notification.store';
import { useTheme } from '@/store/ThemeContext';
import { useTranslation } from 'react-i18next';
import { getImageUrl } from '@/utils/image';
import { DailyPanchang } from '@/components/home/DailyPanchang';
import { FlashSale } from '@/components/home/FlashSale';
import { SalesOffersBanner } from '@/components/home/SalesOffersBanner';
import { PaymentTrustBanner } from '@/components/home/PaymentTrustBanner';
import { AlignYourStars } from '@/components/home/AlignYourStars';
import { AskAiBanner } from '@/components/home/AskAiBanner';
import { UpcomingSessionBanner } from '@/components/booking/UpcomingSessionBanner';
import { useDashboardData } from '@/hooks/customer/useDashboardData';
import { SamagriItem } from '@/services/api';


const getCategoryIcon = (name: string): any => {
  const n = name.toLowerCase();
  if (n.includes('vedic')) return 'book-open-variant';
  if (n.includes('marri') || n.includes('vivah')) return 'ring';
  if (n.includes('havan') || n.includes('fire')) return 'fire';
  if (n.includes('sanskar')) return 'heart-pulse';
  if (n.includes('birth')) return 'cake-variant';
  if (n.includes('death') || n.includes('shrad')) return 'feather';
  return 'flower-tulip';
};

export default function CustomerHomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuthStore();
  const { countryName } = useLocationStore();
  const { colors, theme } = useTheme();
  const { t } = useTranslation();
  const isDark = theme === 'dark';

  // Clean terracotta-saffron & warm paper palette (dark-mode aware)
  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const accentTerracotta = '#D95D39';

  const { totalItems, addToCart } = useCartStore();
  const { unreadCount } = useNotificationStore();

  const {
    services,
    categories,
    bookings,
    samagriItems,
    wishlist,
    loading,
    refreshing,
    onRefresh,
    refetch,
    handleToggleWishlist,
    handleAuthAction,
    banners: apiBanners
  } = useDashboardData();

  const lastFetchRef = useRef<number>(0);
  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      if (now - lastFetchRef.current > 30000) {
        refetch();
        lastFetchRef.current = now;
      }
    }, [refetch])
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(null);

  const filteredServices = useMemo(() => {
    let filtered = services;
    if (selectedCategoryId) {
      filtered = filtered.filter(s => s.category === selectedCategoryId);
    }
    if (searchQuery) {
      filtered = filtered.filter(s =>
        s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        s.description?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    return filtered;
  }, [searchQuery, selectedCategoryId, services]);

  const getTimeBasedGreeting = () => {
    const hour = dayjs().hour();
    if (hour < 12) return t('goodMorning', { defaultValue: 'Good Morning' });
    if (hour < 17) return t('goodAfternoon', { defaultValue: 'Good Afternoon' });
    return t('goodEvening', { defaultValue: 'Good Evening' });
  };

  if (loading && !refreshing) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const aromaItems = samagriItems.filter((item: SamagriItem) =>
    item.name.toLowerCase().includes('attar') ||
    item.name.toLowerCase().includes('oil') ||
    item.name.toLowerCase().includes('fragrance') ||
    item.name.toLowerCase().includes('incense')
  ).slice(0, 6);

  const firstName = user?.name?.trim()?.split(' ')[0] || 'Soul';
  const locationLabel = countryName ? `Kathmandu, ${countryName}` : 'Kathmandu, Nepal';

  return (
    <View style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? "light-content" : "dark-content"} translucent backgroundColor="transparent" />

      {/* 1. Header Section */}
      <View style={[styles.header, {
        paddingTop: insets.top + (Platform.OS === 'ios' ? 6 : 12),
        backgroundColor: bgPaper,
        borderBottomColor: borderSand,
      }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity style={styles.avatarBtn} onPress={() => router.push('/(customer)/profile')}>
            <Image
              source={user?.profile_pic_url ? { uri: getImageUrl(user.profile_pic_url) || undefined } : require('@/assets/images/pandit-avatar.png')}
              style={styles.avatarImage}
              contentFit="cover"
            />
          </TouchableOpacity>
          <View style={{ flexShrink: 1 }}>
            <Text style={[styles.greetingName, { color: textCharcoal }]} numberOfLines={1}>
              Namaste, {firstName}!
            </Text>
            <Text style={[styles.greetingLabel, { color: textCharcoal + '85' }]} numberOfLines={1}>
              {getTimeBasedGreeting()}! • {locationLabel}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <HeaderActionBtn
            icon="notifications-outline"
            badgeCount={unreadCount}
            onPress={() => router.push('/notifications')}
            colors={{ ...colors, card: cardBg, border: borderSand, text: textCharcoal, primary: accentTerracotta }}
          />
          <HeaderActionBtn
            icon="cart-outline"
            badgeCount={totalItems}
            onPress={() => router.push('/(customer)/cart')}
            colors={{ ...colors, card: cardBg, border: borderSand, text: textCharcoal, primary: accentTerracotta }}
          />
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={accentTerracotta} />}
      >
        {bookings.length > 0 && <UpcomingSessionBanner booking={bookings[0]} role="customer" />}

        {/* 2. Hero AI Ritual Guide Banner */}
        <AskAiBanner onPress={() => handleAuthAction('/chat/ai-guide', { mode: 'ai' })} />

        {/* 3. 4-Column Service Categories Grid */}
        <View style={[styles.sectionWrap, { marginTop: 22 }]}>
          <Text style={[styles.sectionTitle, { color: textCharcoal, marginBottom: 12 }]}>Service Categories</Text>
          <View style={styles.serviceCategoryGrid}>
            <ServiceCategoryCard
              title="Puja"
              icon="flame"
              tint={isDark ? accentTerracotta + '22' : '#FDF3EF'}
              iconColor="#D95D39"
              onPress={() => router.push('/(customer)/services')}
              cardBg={cardBg}
              borderColor={borderSand}
              textColor={textCharcoal}
            />
            <ServiceCategoryCard
              title="Find Pandit"
              icon="person"
              tint={isDark ? accentTerracotta + '22' : '#FEF6EB'}
              iconColor="#D97706"
              onPress={() => router.push('/(customer)/pandits')}
              cardBg={cardBg}
              borderColor={borderSand}
              textColor={textCharcoal}
            />
            <ServiceCategoryCard
              title="Kundali"
              icon="dharmachakra"
              iconSet="mci"
              tint={isDark ? accentTerracotta + '22' : '#FEF8E7'}
              iconColor="#D97706"
              onPress={() => handleAuthAction('/(customer)/kundali')}
              cardBg={cardBg}
              borderColor={borderSand}
              textColor={textCharcoal}
            />
            <ServiceCategoryCard
              title="Shop Samagri"
              icon="basket"
              tint={isDark ? accentTerracotta + '22' : '#FDF3EF'}
              iconColor="#D95D39"
              onPress={() => router.push('/(customer)/shop')}
              cardBg={cardBg}
              borderColor={borderSand}
              textColor={textCharcoal}
            />
          </View>
        </View>

        {/* 4. Search Bar */}
        <View style={[styles.sectionWrap, { marginTop: 16 }]}>
          <View style={[styles.searchContainer, { backgroundColor: cardBg, borderColor: borderSand }]}>
            <TextInput
              style={[styles.searchInput, { color: textCharcoal }]}
              placeholder="Search Pujas, Pandits, or Samagri..."
              placeholderTextColor={textCharcoal + '55'}
              value={searchQuery}
              onChangeText={setSearchQuery}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/(customer)/services')}
              style={[styles.searchIconBtn, { backgroundColor: accentTerracotta }]}
            >
              <Ionicons name="search" size={18} color="#FFF" />
            </TouchableOpacity>
          </View>
        </View>

        {/* 5. Popular Puja Ceremonies */}
        <View style={[styles.sectionWrap, { marginTop: 22 }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: textCharcoal }]}>Popular Puja Ceremonies</Text>
            <TouchableOpacity onPress={() => router.push('/(customer)/services')}>
              <Text style={{ color: accentTerracotta, fontWeight: '700', fontSize: 13 }}>See All</Text>
            </TouchableOpacity>
          </View>
          <View style={{ gap: 12 }}>
            {(filteredServices.length > 0 ? filteredServices.slice(0, 4) : []).map(service => (
              <PopularPujaCard
                key={service.id}
                service={service}
                router={router}
                cardBg={cardBg}
                borderColor={borderSand}
                textColor={textCharcoal}
                accentColor={accentTerracotta}
              />
            ))}
            {filteredServices.length === 0 && (
              <View style={[styles.emptyCeremonyCard, { backgroundColor: cardBg, borderColor: borderSand }]}>
                <Text style={{ color: textCharcoal + '70', fontSize: 13, fontWeight: '600' }}>
                  No matching ceremonies found.
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Category Filter */}
        <View style={{ height: 54, marginTop: 20 }}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScrollFilter}>
            <CategoryPill 
                label="All" 
                icon="flower-tulip" 
                active={!selectedCategoryId} 
                onPress={() => setSelectedCategoryId(null)} 
                colors={{ ...colors, border: borderSand, text: textCharcoal, primary: accentTerracotta }} 
            />
            {categories.map(cat => (
              <CategoryPill 
                key={cat.id} 
                label={cat.name} 
                icon={getCategoryIcon(cat.name)} 
                active={selectedCategoryId === cat.id} 
                onPress={() => setSelectedCategoryId(cat.id)} 
                colors={{ ...colors, border: borderSand, text: textCharcoal, primary: accentTerracotta }} 
              />
            ))}
          </ScrollView>
        </View>

        {/* Align Your Stars (Kundali) */}
        <AlignYourStars onPress={() => handleAuthAction('/(customer)/kundali')} />

        {/* Flash Sale */}
        <FlashSale banners={apiBanners} />

        {/* Sales Offers Banner */}
        <SalesOffersBanner banners={apiBanners} />

        <DailyPanchang />

        {/* My Next Puja */}
        {bookings.length > 0 && (
          <View style={[styles.sectionWrap, { marginTop: 40 }]}>
            <Text style={[styles.sectionTitle, { color: colors.text, marginBottom: 16 }]}>My Next Puja</Text>
            <TouchableOpacity
              style={[styles.bookingCard, { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => router.push(`/(customer)/bookings/${bookings[0].id}` as any)}
            >
              <View style={styles.bookingCardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.bookingTitle, { color: colors.text }]}>{bookings[0].service_name}</Text>
                  <Text style={[styles.bookingSubtitle, { color: colors.text + '60' }]}>with {bookings[0].pandit_full_name}</Text>
                </View>
              </View>
              <View style={[styles.joinBtn, { backgroundColor: colors.primary }]}>
                <Text style={styles.joinBtnText}>Join Live Session</Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {/* Samagri */}
        <Section title="Sacred Samagri" onSeeAll={() => router.push('/(customer)/shop')} colors={colors}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
            {samagriItems.slice(0, 6).map(item => (
              <SamagriCard
                key={item.id}
                item={item}
                isWishlisted={wishlist.includes(item.id)}
                onToggleWishlist={() => handleToggleWishlist(item.id)}
                onAdd={() => addToCart({ ...item, id: String(item.id) } as any)}
                colors={colors}
              />
            ))}
          </ScrollView>
        </Section>

        {/* Aroma */}
        {aromaItems.length > 0 && (
          <Section title="Sacred Aroma & Attar" onSeeAll={() => router.push('/(customer)/shop')} colors={colors}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 20 }}>
              {aromaItems.map(item => (
                <SamagriCard
                  key={item.id}
                  item={item}
                  isWishlisted={wishlist.includes(item.id)}
                  onToggleWishlist={() => handleToggleWishlist(item.id)}
                  onAdd={() => addToCart({ ...item, id: String(item.id) } as any)}
                  colors={colors}
                />
              ))}
            </ScrollView>
          </Section>
        )}

        {/* Quote */}
        <View style={{ paddingHorizontal: 24, marginTop: 48, marginBottom: 40 }}>
          <View style={[styles.quoteCard, { backgroundColor: isDark ? colors.card : '#18181B' }]}>
            <Text style={styles.quoteText}>&quot;Devotion is the bridge between the human and the divine.&quot;</Text>
            <View style={styles.quoteDivider} />
            <Text style={[styles.quoteAuthor, { color: colors.primary + '90' }]}>PanditYatra Spiritual Wisdom</Text>
          </View>
        </View>

        {/* App Feedback */}
        <View style={{ paddingHorizontal: 24 }}>
          <TouchableOpacity 
            style={[styles.feedbackBanner, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push('/(customer)/reviews/app-reviews' as any)}
          >
            <View style={styles.feedbackBannerLeft}>
              <View style={[styles.feedbackIconWrap, { backgroundColor: colors.primary + '20' }]}>
                <Image source={require('@/assets/images/pandit-logo.png')} style={{ width: '100%', height: '100%' }} contentFit="cover" />
              </View>
              <View style={{ marginLeft: 16 }}>
                <Text style={[styles.feedbackTitle, { color: colors.text }]}>Love PanditYatra?</Text>
                <Text style={[styles.feedbackSubtitle, { color: colors.text + '80' }]}>Share your feedback with us</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.text + '50'} />
          </TouchableOpacity>
        </View>

        {/* Trusted Payments */}
        <View style={{ marginBottom: 40 }}>
          <PaymentTrustBanner />
        </View>
      </ScrollView>
    </View>
  );
}

const HeaderActionBtn = ({ icon, badgeCount, onPress, colors }: any) => (
  <TouchableOpacity style={[styles.headerActionBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={onPress}>
    <Ionicons name={icon} size={24} color={colors.text} />
    {badgeCount > 0 && (
      <View style={[styles.badge, { backgroundColor: colors.primary }]}>
        <Text style={styles.badgeText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
      </View>
    )}
  </TouchableOpacity>
);

const ServiceCategoryCard = ({ title, icon, iconSet = 'ion', tint, iconColor, onPress, cardBg, borderColor, textColor }: any) => (
  <TouchableOpacity
    activeOpacity={0.85}
    style={[styles.serviceCategoryCard, { backgroundColor: cardBg, borderColor }]}
    onPress={onPress}
  >
    <View style={[styles.serviceCategoryIconBox, { backgroundColor: tint }]}>
      {iconSet === 'mci' ? (
        <MaterialCommunityIcons name={icon} size={23} color={iconColor} />
      ) : (
        <Ionicons name={icon} size={23} color={iconColor} />
      )}
    </View>
    <Text style={[styles.serviceCategoryLabel, { color: textColor }]} numberOfLines={1}>
      {title}
    </Text>
  </TouchableOpacity>
);

const PopularPujaCard = ({ service, router, cardBg, borderColor, textColor, accentColor }: any) => (
  <TouchableOpacity
    activeOpacity={0.9}
    style={[styles.popularPujaCard, { backgroundColor: cardBg, borderColor }]}
    onPress={() => router.push({ pathname: '/(customer)/booking', params: { serviceId: service.id } })}
  >
    <Image
      source={service.image ? { uri: getImageUrl(service.image) || undefined } : require('@/assets/images/pandit-logo.png')}
      style={styles.popularPujaThumb}
      contentFit="cover"
    />
    <View style={styles.popularPujaInfo}>
      <Text style={[styles.popularPujaTitle, { color: textColor }]} numberOfLines={1}>
        {service.name}
      </Text>
      <Text style={[styles.popularPujaPrice, { color: textColor + '85' }]}>
        Starting from Rs. {service.base_price || '1,200'}
      </Text>
      <View style={styles.popularPujaRatingRow}>
        <Ionicons name="star" size={13} color="#F59E0B" />
        <Text style={[styles.popularPujaRating, { color: textColor }]}>4.9</Text>
      </View>
      <View style={styles.popularPujaBottomRow}>
        <View style={styles.popularPujaDurationRow}>
          <Ionicons name="time-outline" size={13} color={textColor + '75'} />
          <Text style={[styles.popularPujaDuration, { color: textColor + '80' }]}>
            {service.base_duration_minutes || 60} mins
          </Text>
        </View>
        <View style={styles.popularPujaBookNow}>
          <Text style={[styles.popularPujaBookNowText, { color: accentColor }]}>Book Now</Text>
          <Ionicons name="arrow-forward" size={13} color={accentColor} />
        </View>
      </View>
    </View>
  </TouchableOpacity>
);

const CategoryPill = ({ label, icon, active, onPress, colors }: any) => (
  <TouchableOpacity
    style={[styles.catPill, { borderColor: colors.border }, active && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    onPress={onPress}
  >
    <MaterialCommunityIcons name={icon} size={16} color={active ? '#FFF' : colors.primary} />
    <Text style={[styles.catPillText, { color: active ? '#FFF' : colors.text }]}>{label}</Text>
  </TouchableOpacity>
);

const SamagriCard = ({ item, isWishlisted, onToggleWishlist, onAdd, colors }: any) => (
  <View style={[styles.samagriCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <View style={styles.samagriImageWrap}>
      <Image 
        source={item.image ? { uri: getImageUrl(item.image) || undefined } : require('@/assets/images/pandit-logo.png')} 
        style={{ width: '100%', height: '100%' }} 
        contentFit="cover" 
      />
    </View>
    <View style={styles.samagriInfo}>
      <Text style={[styles.samagriName, { color: colors.text }]} numberOfLines={1}>{item.name}</Text>
      <Text style={[styles.samagriPrice, { color: colors.text }]}>NPR {item.price}</Text>
    </View>
    <TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.primary }]} onPress={onAdd}>
      <Ionicons name="add" size={24} color="#FFF" />
    </TouchableOpacity>
  </View>
);

const Section = ({ title, onSeeAll, children, colors }: any) => (
  <View style={styles.sectionWrap}>
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
      <TouchableOpacity onPress={onSeeAll}><Text style={{ color: colors.primary, fontWeight: '700' }}>See All</Text></TouchableOpacity>
    </View>
    {children}
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: { paddingHorizontal: 20, paddingBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, paddingRight: 8 },
  avatarBtn: { width: 42, height: 42, borderRadius: 21, overflow: 'hidden' },
  avatarImage: { width: '100%', height: '100%' },
  greetingLabel: { fontSize: 11, fontWeight: '600', marginTop: 1 },
  greetingName: { fontSize: 17, fontWeight: '900' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerActionBtn: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1 },
  badge: { position: 'absolute', top: -4, right: -4, minWidth: 18, height: 18, borderRadius: 9, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 2 },
  badgeText: { color: '#FFF', fontSize: 9, fontWeight: '900' },
  bannerWrapper: { width: '100%', height: '100%', borderRadius: 18, overflow: 'hidden' },
  bannerOverlay: {
    position: 'absolute', left: 0, right: 0, bottom: 0,
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  bannerTitle: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  bannerSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 11, marginTop: 1 },
  bannerDots: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 4 },
  bannerDot: { width: 6, height: 6, borderRadius: 3 },
  bannerDotActive: { width: 16 },
  serviceCategoryGrid: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  serviceCategoryCard: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceCategoryIconBox: {
    width: 46,
    height: 46,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  serviceCategoryLabel: { fontSize: 11, fontWeight: '700', textAlign: 'center' },
  popularPujaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 18,
    borderWidth: 1,
    gap: 12,
  },
  popularPujaThumb: { width: 84, height: 84, borderRadius: 14 },
  popularPujaInfo: { flex: 1 },
  popularPujaTitle: { fontSize: 15, fontWeight: '800' },
  popularPujaPrice: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  popularPujaRatingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  popularPujaRating: { fontSize: 12, fontWeight: '700' },
  popularPujaBottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 },
  popularPujaDurationRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  popularPujaDuration: { fontSize: 12, fontWeight: '500' },
  popularPujaBookNow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  popularPujaBookNowText: { fontSize: 12, fontWeight: '800' },
  emptyCeremonyCard: { padding: 20, borderRadius: 16, borderWidth: 1, alignItems: 'center' },
  sectionWrap: { paddingHorizontal: 24, marginTop: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontSize: 18, fontWeight: '900' },
  foundCount: { fontSize: 11, fontWeight: '800' },
  searchContainer: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, height: 50, borderRadius: 14, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14, fontWeight: '500' },
  searchIconBtn: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  categoryScrollFilter: { paddingHorizontal: 24, gap: 10, alignItems: 'center' },
  catPill: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, gap: 6 },
  catPillText: { fontSize: 12, fontWeight: '800' },
  serviceCard: { width: 160, borderRadius: 20, borderWidth: 1, overflow: 'hidden' },
  serviceImageWrap: { width: '100%', height: 100 },
  serviceInfo: { padding: 12 },
  serviceName: { fontSize: 14, fontWeight: '900' },
  durationText: { fontSize: 11, marginTop: 4 },
  bookingCard: { padding: 20, borderRadius: 24, borderWidth: 1 },
  bookingCardTop: { marginBottom: 16 },
  bookingTitle: { fontSize: 18, fontWeight: '900' },
  bookingSubtitle: { fontSize: 12 },
  joinBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
  joinBtnText: { color: '#FFF', fontWeight: '900', fontSize: 12 },
  samagriCard: { width: 140, borderRadius: 20, borderWidth: 1, padding: 8, position: 'relative' },
  samagriImageWrap: { width: '100%', height: 100, borderRadius: 14, overflow: 'hidden' },
  samagriInfo: { marginTop: 8 },
  samagriName: { fontSize: 13, fontWeight: '800' },
  samagriPrice: { fontSize: 14, fontWeight: '900', marginTop: 2 },
  addBtn: { position: 'absolute', bottom: 8, right: 8, width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  quoteCard: { padding: 32, borderRadius: 32, alignItems: 'center' },
  quoteText: { color: '#FFF', textAlign: 'center', fontStyle: 'italic', fontSize: 16, fontWeight: '500' },
  quoteDivider: { width: 40, height: 4, backgroundColor: '#f97316', marginVertical: 16, borderRadius: 2 },
  quoteAuthor: { fontSize: 12, fontWeight: '700' },
  feedbackBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderRadius: 24, borderWidth: 1 },
  feedbackBannerLeft: { flexDirection: 'row', alignItems: 'center' },
  feedbackIconWrap: { width: 44, height: 44, borderRadius: 12, overflow: 'hidden' },
  feedbackTitle: { fontSize: 15, fontWeight: '800' },
  feedbackSubtitle: { fontSize: 12 },
});
