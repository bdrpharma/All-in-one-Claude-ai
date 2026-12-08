import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import Header from '@/src/components/Header';
import Loading from '@/src/components/Loading';
import { Card, EmptyState, IconTile, PillButton, formatDate, titleCase } from '@/src/components/ui';
import { colors } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';
import { fetchDoctorRegistrations, type DoctorRegistration } from '@/src/services/doctorProfileService';

// My Program Registrations (doctor): the logged-in doctor's own rows in form_submissions.

const STATUS: Record<string, { color: string; bg: string }> = {
  approved: { color: colors.green, bg: colors.greenLight },
  rejected: { color: colors.danger, bg: colors.dangerSoft },
  closed: { color: colors.muted, bg: '#F1F4F8' },
};

export default function DoctorRegistrations() {
  const router = useRouter();
  const { doctorId, profileLoaded } = useAuthContext();
  const [rows, setRows] = useState<DoctorRegistration[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!profileLoaded) return;
    if (!doctorId) { router.replace('/(auth)/login'); return; }
    setError('');
    try {
      setRows(await fetchDoctorRegistrations(Number(doctorId)));
    } catch (e) {
      console.error('Doctor registrations load failed:', e);
      setError('Could not load your registrations. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [doctorId, profileLoaded]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="My Program Registrations" />
      <FlatList
        data={rows}
        keyExtractor={(r) => String(r.id)}
        contentContainerStyle={s.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        ListEmptyComponent={
          <EmptyState
            icon="clipboard-outline"
            title={error || 'No registrations yet'}
            message={error ? undefined : 'Programs and forms you register for will appear here with their status.'}
            action={error ? undefined : <PillButton title="Browse CMS Programs" onPress={() => router.push('/(doctor)/cms-programs')} testID="registrations-browse" />}
          />
        }
        renderItem={({ item }) => {
          const st = STATUS[item.status.toLowerCase()] || { color: colors.warning, bg: colors.warningSoft };
          return (
            <Card style={s.card} testID="doctor-registration">
              <IconTile name="clipboard-outline" color={colors.purple} bg={colors.purpleSoft} size={44} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.title} numberOfLines={2}>{item.title}</Text>
                <Text style={s.date}>Submitted {formatDate(item.createdAt)}</Text>
                {item.remarks ? <Text style={s.remarks} numberOfLines={2}>{item.remarks}</Text> : null}
              </View>
              <View style={[s.badge, { backgroundColor: st.bg }]}>
                <Text style={[s.badgeText, { color: st.color }]}>{titleCase(item.status)}</Text>
              </View>
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const s = StyleSheet.create({
  list: { padding: 16, paddingBottom: 90, gap: 12, flexGrow: 1 },
  card: { flexDirection: 'row', alignItems: 'center', padding: 14 },
  title: { fontSize: 14.5, fontWeight: '800', color: colors.text },
  date: { fontSize: 12, color: colors.muted, marginTop: 3 },
  remarks: { fontSize: 12, color: colors.text, marginTop: 4 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, marginLeft: 8 },
  badgeText: { fontSize: 11.5, fontWeight: '800' },
});
