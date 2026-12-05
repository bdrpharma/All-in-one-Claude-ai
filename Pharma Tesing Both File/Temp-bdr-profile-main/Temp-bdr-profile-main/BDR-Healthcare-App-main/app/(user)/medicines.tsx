import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, RefreshControl, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import { Card, Chips, EmptyState, SearchBar, Thumb } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { fetchMedicines, type MedicineItem } from '../../src/services/contentService';

export default function MedicinesScreen() {
  const router = useRouter();
  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setMedicines(await fetchMedicines());
    } catch (err) {
      console.error('Error fetching medicines:', err);
      setError('Could not load medicines. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Category chips come from the real catalogue.
  const chips = useMemo(() => {
    const cats = [...new Set(medicines.map((m) => m.category).filter(Boolean))].sort();
    return [{ key: 'all', label: 'All' }, ...cats.map((c) => ({ key: c, label: c }))];
  }, [medicines]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return medicines.filter((m) =>
      (category === 'all' || m.category === category) &&
      (!q || [m.name, m.composition, m.company, m.category].some((v) => v.toLowerCase().includes(q)))
    );
  }, [medicines, search, category]);

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="Medicines" />
      <View style={styles.top}>
        <SearchBar placeholder="Search medicine name..." value={search} onChangeText={setSearch} testID="medicine-search" />
        {chips.length > 1 ? <View style={{ marginTop: 10 }}><Chips items={chips} value={category} onChange={setCategory} /></View> : null}
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState icon="medkit-outline" title={error || (search ? 'No matching medicines' : 'No medicines yet')} message={error ? undefined : search ? 'Try a different name or composition.' : 'The catalogue will appear here once medicines are added.'} />
        }
        renderItem={({ item }) => (
          <Card style={styles.row} onPress={() => router.push({ pathname: '/(user)/medicine-details', params: { id: String(item.id) } })} testID="medicine-row">
            <Thumb uri={item.image} icon="medkit-outline" size={60} />
            <View style={styles.body}>
              <Text style={styles.name} numberOfLines={1}>{item.name}</Text>
              {item.composition || item.strength ? (
                <Text style={styles.sub} numberOfLines={1}>{[item.composition, item.strength].filter(Boolean).join(' · ')}</Text>
              ) : null}
              {item.company ? <Text style={styles.company} numberOfLines={1}>{item.company}</Text> : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color="#A7B4C2" />
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  list: { padding: 16, paddingBottom: 90, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 10 },
  body: { flex: 1, paddingHorizontal: 12 },
  name: { fontSize: 15, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12, color: colors.muted, marginTop: 3 },
  company: { fontSize: 12, color: colors.primary, marginTop: 3, fontWeight: '600' },
});
