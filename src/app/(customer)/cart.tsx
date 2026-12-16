import React, { useCallback, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import { fetchCart } from '@/services/samagri.service';
import { useCartStore } from '@/store/cart.store';
import { useTheme } from '@/store/ThemeContext';
import { getImageUrl } from '@/utils/image';

export default function CartScreen() {
  const router = useRouter();
  const { items, totalItems, updateQuantity, addToCart, removeFromCart, totalPrice, syncCart } = useCartStore();
  const { colors, theme } = useTheme();
  const isDark = theme === 'dark';

  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<string | null>(null);

  const bgPaper = isDark ? colors.background : '#FAF7F2';
  const cardBg = isDark ? colors.card : '#FFFFFF';
  const borderSand = isDark ? colors.border : '#E6DFD3';
  const textCharcoal = isDark ? colors.text : '#231F1A';
  const textMuted = isDark ? colors.text + '80' : '#6E6456';
  const accentTerracotta = '#D95D39';

  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      const loadCart = async () => {
        try {
          const data = await fetchCart();
          if (isMounted) {
            syncCart(data);
          }
        } catch (err) {
          console.warn('Failed to sync cart with server', err);
        }
      };
      loadCart();
      return () => {
        isMounted = false;
      };
    }, [syncCart])
  );

  const deliveryFee = items.length > 0 ? 100 : 0;
  const total = totalPrice + deliveryFee;

  const handleApplyPromo = () => {
    const trimmed = promoCode.trim().toUpperCase();
    if (!trimmed) {
      Toast.show({ type: 'info', text1: 'Enter Promo Code', text2: 'Please enter a valid promo code.' });
      return;
    }
    setAppliedPromo(trimmed);
    Toast.show({ type: 'success', text1: 'Promo Code Noted', text2: `${trimmed} will be validated at checkout.` });
  };

  if (items.length === 0) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: bgPaper }]}>
        <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
        <View style={[styles.header, { borderBottomColor: borderSand }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
            <Ionicons name="chevron-back" size={24} color={textCharcoal} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: textCharcoal }]}>My Samagri Bag (0 items)</Text>
          <View style={styles.headerIconBtn}>
            <Ionicons name="cart-outline" size={22} color={textCharcoal} />
          </View>
        </View>
        <View style={styles.emptyContent}>
          <View style={[styles.emptyIconBox, { backgroundColor: accentTerracotta + '15' }]}>
            <Ionicons name="bag-handle-outline" size={72} color={accentTerracotta} />
          </View>
          <Text style={[styles.emptyTitle, { color: textCharcoal }]}>Your Samagri Bag is empty</Text>
          <Text style={[styles.emptySub, { color: textMuted }]}>
            Explore authentic puja essentials, kits, and spiritual books to add to your bag.
          </Text>
          <TouchableOpacity
            style={[styles.shopBtn, { backgroundColor: accentTerracotta }]}
            onPress={() => router.push('/(customer)/shop')}
          >
            <Text style={styles.shopBtnText}>Explore Samagri Shop</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.container, { backgroundColor: bgPaper }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />

      {/* 1. Header */}
      <View style={[styles.header, { borderBottomColor: borderSand }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.headerIconBtn}>
          <Ionicons name="chevron-back" size={24} color={textCharcoal} />
        </TouchableOpacity>
        <Text style={[styles.headerTitle, { color: textCharcoal }]} numberOfLines={1}>
          My Samagri Bag ({totalItems} {totalItems === 1 ? 'item' : 'items'})
        </Text>
        <TouchableOpacity onPress={() => router.push('/(customer)/shop')} style={styles.headerIconBtn}>
          <Ionicons name="cart-outline" size={22} color={textCharcoal} />
          {totalItems > 0 && (
            <View style={[styles.headerBadge, { backgroundColor: accentTerracotta }]}>
              <Text style={styles.headerBadgeText}>{totalItems > 9 ? '9+' : totalItems}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: 14, paddingBottom: 24 }}
      >
        {/* 2. Cart Item Cards */}
        {items.map((item) => {
          const imgUri = item.image ? getImageUrl(item.image) : null;
          const subtitle = (item as any).category_name || item.category || 'Puja Essentials';

          return (
            <View key={item.id} style={[styles.cartItem, { backgroundColor: cardBg, borderColor: borderSand }]}>
              <View style={[styles.itemImageWrapper, { backgroundColor: bgPaper, borderColor: borderSand }]}>
                {imgUri ? (
                  <Image source={{ uri: imgUri }} style={styles.itemImg} contentFit="cover" />
                ) : (
                  <Ionicons name="cube-outline" size={28} color={accentTerracotta} />
                )}
              </View>

              <View style={styles.itemInfo}>
                <Text style={[styles.itemName, { color: textCharcoal }]} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.itemSubtitle, { color: textMuted }]} numberOfLines={1}>
                  {subtitle}
                </Text>
                <Text style={[styles.itemPrice, { color: accentTerracotta }]}>
                  NPR {Number(item.price).toLocaleString()}
                </Text>

                <View style={styles.itemFooter}>
                  <View style={[styles.qtyRow, { backgroundColor: bgPaper, borderColor: borderSand }]}>
                    <TouchableOpacity
                      style={styles.qtyBtn}
                      onPress={() => updateQuantity(item.id, item.quantity - 1)}
                    >
                      <Ionicons name="remove" size={15} color={textCharcoal} />
                    </TouchableOpacity>
                    <Text style={[styles.qtyVal, { color: textCharcoal }]}>{item.quantity}</Text>
                    <TouchableOpacity style={styles.qtyBtn} onPress={() => addToCart(item)}>
                      <Ionicons name="add" size={15} color={textCharcoal} />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() => removeFromCart(item.id)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="trash-outline" size={18} color={textMuted} />
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}

        {/* 3. Promo Code & Price Summary */}
        <View style={[styles.promoRow, { backgroundColor: cardBg, borderColor: borderSand }]}>
          <TextInput
            style={[styles.promoInput, { color: textCharcoal }]}
            placeholder="Enter Promo Code"
            placeholderTextColor={textMuted}
            value={promoCode}
            onChangeText={setPromoCode}
            autoCapitalize="characters"
          />
          <TouchableOpacity
            style={[styles.applyBtn, { backgroundColor: '#FDF3EF', borderColor: borderSand }]}
            onPress={handleApplyPromo}
            activeOpacity={0.85}
          >
            <Text style={[styles.applyBtnText, { color: accentTerracotta }]}>
              {appliedPromo ? 'Applied' : 'Apply'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.summaryBox, { backgroundColor: cardBg, borderColor: borderSand }]}>
          <View style={styles.summaryLine}>
            <Text style={[styles.summaryLabel, { color: textMuted }]}>Subtotal:</Text>
            <Text style={[styles.summaryValText, { color: textCharcoal }]}>
              NPR {totalPrice.toLocaleString()}
            </Text>
          </View>
          <View style={styles.summaryLine}>
            <Text style={[styles.summaryLabel, { color: textMuted }]}>Delivery Fee:</Text>
            <Text style={[styles.summaryValText, { color: textCharcoal }]}>
              NPR {deliveryFee.toLocaleString()}
            </Text>
          </View>
          <View style={[styles.dashedDivider, { borderColor: borderSand }]} />
          <View style={styles.totalLine}>
            <Text style={[styles.totalLabel, { color: textCharcoal }]}>Total Amount:</Text>
            <Text style={[styles.totalValText, { color: textCharcoal }]}>
              NPR {total.toLocaleString()}
            </Text>
          </View>
        </View>
      </ScrollView>

      {/* 4. Sticky Bottom CTA */}
      <View style={[styles.footer, { backgroundColor: bgPaper, borderTopColor: borderSand }]}>
        <TouchableOpacity
          style={[styles.checkoutBtn, { backgroundColor: accentTerracotta }]}
          onPress={() => router.push('/(customer)/checkout')}
          activeOpacity={0.88}
        >
          <Text style={styles.checkoutBtnText}>
            Proceed to Checkout • NPR {total.toLocaleString()}
          </Text>
          <Ionicons name="arrow-forward" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  headerTitle: { fontSize: 17, fontWeight: '800', flex: 1, textAlign: 'center', marginHorizontal: 8 },
  headerBadge: {
    position: 'absolute',
    top: 1,
    right: 1,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  headerBadgeText: { color: '#FFF', fontSize: 9, fontWeight: '900' },
  emptyContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 36 },
  emptyIconBox: {
    width: 136,
    height: 136,
    borderRadius: 68,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  emptyTitle: { fontSize: 20, fontWeight: '800', marginBottom: 8, textAlign: 'center' },
  emptySub: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 28 },
  shopBtn: { paddingHorizontal: 32, paddingVertical: 14, borderRadius: 14 },
  shopBtnText: { color: '#FFF', fontWeight: '800', fontSize: 15 },
  content: { flex: 1, paddingHorizontal: 18 },
  cartItem: {
    flexDirection: 'row',
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 12,
    alignItems: 'center',
  },
  itemImageWrapper: {
    width: 78,
    height: 78,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    marginRight: 14,
  },
  itemImg: { width: '100%', height: '100%' },
  itemInfo: { flex: 1 },
  itemName: { fontSize: 15, fontWeight: '800' },
  itemSubtitle: { fontSize: 12, fontWeight: '500', marginTop: 2 },
  itemPrice: { fontSize: 14, fontWeight: '800', marginTop: 4, marginBottom: 10 },
  itemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  qtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  qtyBtn: { width: 28, height: 28, justifyContent: 'center', alignItems: 'center' },
  qtyVal: { paddingHorizontal: 10, fontSize: 13, fontWeight: '800' },
  removeBtn: { padding: 6 },
  promoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: 14,
    paddingRight: 6,
    paddingVertical: 6,
    marginTop: 4,
    marginBottom: 12,
  },
  promoInput: { flex: 1, fontSize: 14, fontWeight: '500', height: 40 },
  applyBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  applyBtnText: { fontSize: 13, fontWeight: '800' },
  summaryBox: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  summaryLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  summaryLabel: { fontSize: 14, fontWeight: '500' },
  summaryValText: { fontSize: 14, fontWeight: '700' },
  dashedDivider: {
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    marginVertical: 10,
  },
  totalLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  totalLabel: { fontSize: 16, fontWeight: '800' },
  totalValText: { fontSize: 17, fontWeight: '900' },
  footer: {
    paddingHorizontal: 18,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
  },
  checkoutBtn: {
    height: 52,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  checkoutBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
});
