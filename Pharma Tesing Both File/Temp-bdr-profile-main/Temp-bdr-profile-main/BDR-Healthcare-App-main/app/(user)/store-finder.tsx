import React, { useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, TextInput, Pressable, Linking, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import { Card, EmptyState, IconTile } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { useAuthContext } from '../../src/context/AuthContext';
import { getUserProfileById } from '../../src/services/userService';
import { directionsUrl, fetchStoresByPin, type StoreItem } from '../../src/services/contentService';

export default function StoreFinderScreen() {
  const { userProfile, profileLoaded } = useAuthContext();
  const [pincode, setPincode] = useState('');
  const [activePin, setActivePin] = useState('');
  const [editing, setEditing] = useState(true);
  const [stores, setStores] = useState<StoreItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const searchStores = async (pin = pincode) => {
    const p = pin.trim();
    if (!/^\d{6}$/.test(p)) {
      setError('Please enter a valid 6 digit PIN code.');
      return;
    }
    setError('');
    setLoading(true);
    setActivePin(p);
    setEditing(false);
    try {
      setStores(await fetchStoresByPin(p));
    } catch (err: any) {
      console.error('Store Finder Error:', err);
      setError(err?.message || 'Failed to fetch stores');
      setStores([]);
    } finally {
      setLoading(false);
    }
  };

  // Start with the logged-in user's own PIN code.
  useEffect(() => {
    if (!profileLoaded || !userProfile?.id) return;
    getUserProfileById(userProfile.id, userProfile.mobile)
      .then((u: any) => {
        const pin = String(u?.pin_code || '').trim();
        if (/^\d{6}$/.test(pin)) {
          setPincode(pin);
          searchStores(pin);
        }
      })
      .catch(() => undefined);
  }, [profileLoaded, userProfile?.id]);

  return (
    <Screen>
      <Header title="Nearby Stores" />
      <View style={styles.top}>
        {editing || !activePin ? (
          <View style={styles.searchRow}>
            <View style={styles.pinBox}>
              <Ionicons name="location-outline" size={18} color={colors.muted} />
              <TextInput
                value={pincode}
                onChangeText={(t) => { setPincode(t.replace(/\D/g, '')); if (error) setError(''); }}
                placeholder="Enter 6 digit PIN code"
                placeholderTextColor="#9AA8B8"
                keyboardType="number-pad"
                maxLength={6}
                style={styles.pinInput}
                onSubmitEditing={() => searchStores()}
                testID="store-pin"
              />
            </View>
            <Pressable style={styles.findBtn} onPress={() => searchStores()} testID="store-find">
              <Text style={styles.findText}>Find</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.nearRow}>
            <Text style={styles.near}>
              Showing stores near <Text style={styles.nearPin}>{activePin}</Text>
            </Text>
            <Pressable onPress={() => setEditing(true)} hitSlop={8} testID="store-change">
              <Text style={styles.change}>Change</Text>
            </Pressable>
          </View>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </View>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} size="large" />
      ) : (
        <FlatList
          data={stores}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            activePin && !error ? (
              <EmptyState icon="storefront-outline" title="No stores found" message={`No verified medical stores are listed for PIN ${activePin} yet. Try a nearby PIN code.`} />
            ) : !activePin ? (
              <EmptyState icon="search-outline" title="Find medical stores" message="Enter your PIN code to see verified medical stores near you." />
            ) : null
          }
          renderItem={({ item }) => (
            <Card style={styles.card} testID="store-card">
              <View style={styles.cardTop}>
                <IconTile name="storefront-outline" size={52} iconSize={24} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.name}>{item.name}</Text>
                  {item.address ? <Text style={styles.addr} numberOfLines={2}>{item.address}</Text> : null}
                  <Text style={styles.pin}>PIN {item.pinCode}</Text>
                </View>
                {item.mobile ? (
                  <Pressable style={styles.call} onPress={() => Linking.openURL(`tel:${item.mobile}`)} accessibilityLabel={`Call ${item.name}`} testID="store-call">
                    <Ionicons name="call" size={18} color={colors.primary} />
                  </Pressable>
                ) : null}
              </View>
              <Pressable style={styles.directions} onPress={() => Linking.openURL(directionsUrl(item))} testID="store-directions">
                <Ionicons name="navigate" size={16} color="#fff" />
                <Text style={styles.directionsText}>Get Directions</Text>
              </Pressable>
            </Card>
          )}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12 },
  searchRow: { flexDirection: 'row', gap: 10 },
  pinBox: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: '#fff', paddingHorizontal: 12 },
  pinInput: { flex: 1, height: '100%', fontSize: 15, color: colors.black, outlineStyle: 'none' as any },
  findBtn: { height: 48, paddingHorizontal: 20, borderRadius: 12, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  findText: { color: '#fff', fontWeight: '800' },
  nearRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.border },
  near: { color: colors.muted, fontSize: 13 },
  nearPin: { color: colors.text, fontWeight: '800' },
  change: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  list: { padding: 16, paddingBottom: 90, gap: 12 },
  card: { padding: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start' },
  name: { fontSize: 15, fontWeight: '800', color: colors.text },
  addr: { fontSize: 12, color: colors.muted, marginTop: 3 },
  pin: { fontSize: 11, color: colors.green, fontWeight: '700', marginTop: 4 },
  call: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  directions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: colors.primary, borderRadius: 10, height: 40, marginTop: 12 },
  directionsText: { color: '#fff', fontWeight: '800', fontSize: 13 },
});
