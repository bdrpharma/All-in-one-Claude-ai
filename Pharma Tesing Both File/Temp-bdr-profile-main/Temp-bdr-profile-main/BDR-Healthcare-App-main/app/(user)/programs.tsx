import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, RefreshControl, Text } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import { Card, Chips, EmptyState, MetaLine, PillButton, Thumb, dateRange, titleCase } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { fetchPrograms, type ProgramItem } from '../../src/services/contentService';

export default function ProgramsScreen() {
  const router = useRouter();
  const [programs, setPrograms] = useState<ProgramItem[]>([]);
  const [type, setType] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setPrograms(await fetchPrograms());
    } catch (err) {
      console.error('Error fetching programs:', err);
      setError('Could not load programs. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const chips = useMemo(() => {
    const types = [...new Set(programs.map((p) => titleCase(p.type)).filter(Boolean))].sort();
    return [{ key: 'all', label: 'All' }, ...types.map((t) => ({ key: t, label: t }))];
  }, [programs]);
  const shown = programs.filter((p) => type === 'all' || titleCase(p.type) === type);
  const open = (p: ProgramItem) => router.push({ pathname: '/(user)/program-details', params: { id: String(p.id) } });

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="Programs & Activities" />
      {chips.length > 1 ? <View style={styles.chips}><Chips items={chips} value={type} onChange={setType} /></View> : null}
      <FlatList
        data={shown}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="calendar-outline" title={error || 'No programs right now'} message={error ? undefined : 'New health programs will appear here.'} />}
        renderItem={({ item }) => (
          <Card style={styles.card} onPress={() => open(item)} testID="program-card">
            <Thumb uri={item.image} icon="fitness-outline" size={92} />
            <View style={styles.body}>
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              {item.type ? <Text style={styles.type}>{titleCase(item.type)}</Text> : null}
              {dateRange(item.startDate, item.endDate) ? <MetaLine icon="calendar-outline" text={dateRange(item.startDate, item.endDate)} /> : null}
              {item.zone ? <MetaLine icon="location-outline" text={item.zone} /> : null}
              <View style={{ marginTop: 8 }}>
                <PillButton title={item.registrationOpen ? 'Join Now' : 'View Details'} onPress={() => open(item)} />
              </View>
            </View>
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { paddingHorizontal: 16, paddingTop: 12 },
  list: { padding: 16, paddingBottom: 90, gap: 12 },
  card: { flexDirection: 'row', padding: 10 },
  body: { flex: 1, marginLeft: 12 },
  title: { fontSize: 15, fontWeight: '800', color: colors.text },
  type: { fontSize: 12, color: colors.primary, fontWeight: '700', marginTop: 2 },
});
