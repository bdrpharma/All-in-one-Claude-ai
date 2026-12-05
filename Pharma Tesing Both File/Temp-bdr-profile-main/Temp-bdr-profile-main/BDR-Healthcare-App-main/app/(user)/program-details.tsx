import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import CustomButton from '../../src/components/CustomButton';
import Loading from '../../src/components/Loading';
import { Badge, Card, EmptyState, Thumb, dateRange, titleCase } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { fetchProgram, type ProgramItem } from '../../src/services/contentService';

export default function ProgramDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [program, setProgram] = useState<ProgramItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    fetchProgram(Number(id))
      .then(setProgram)
      .catch((err) => console.error('Error fetching program:', err))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading />;
  const when = program ? dateRange(program.startDate, program.endDate) : '';

  return (
    <Screen>
      <Header title="Program Details" />
      {!program ? (
        <EmptyState icon="calendar-outline" title="Program not found" message="It may have ended or been removed." />
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.banner}>
            <Thumb uri={program.image} icon="fitness-outline" size="100%" radius={18} />
          </View>
          <Text style={styles.title} testID="program-title">{program.title}</Text>
          {program.type ? <View style={{ marginTop: 8 }}><Badge text={titleCase(program.type)} /></View> : null}

          <Card style={styles.info}>
            {when ? <InfoRow icon="calendar-outline" label="Date" value={when} /> : null}
            {program.zone ? <InfoRow icon="location-outline" label="Zone" value={program.zone} /> : null}
            <InfoRow
              icon={program.registrationOpen ? 'checkmark-circle-outline' : 'close-circle-outline'}
              label="Registration"
              value={program.registrationOpen ? 'Open' : 'Closed'}
              color={program.registrationOpen ? colors.green : colors.danger}
            />
          </Card>

          <Card style={styles.info}>
            <Text style={styles.sectionTitle}>About Program</Text>
            <Text style={styles.text}>{program.description || 'Details for this program will be shared soon.'}</Text>
          </Card>

          {program.registrationOpen ? (
            <CustomButton
              title="Register Now"
              icon="create-outline"
              onPress={() => router.push({ pathname: '/(user)/program-form', params: { programId: String(program.id), programTitle: program.title } })}
              style={{ marginTop: 18 }}
              testID="program-register"
            />
          ) : (
            <Text style={styles.closed}>Registration for this program is closed.</Text>
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

function InfoRow({ icon, label, value, color = colors.primary }: { icon: any; label: string; value: string; color?: string }) {
  return (
    <View style={styles.row}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={[styles.rowValue, { color: label === 'Registration' ? color : colors.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 96 },
  banner: { height: 190, borderRadius: 18, overflow: 'hidden', backgroundColor: '#fff', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '900', color: colors.text },
  info: { marginTop: 14, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rowLabel: { fontSize: 13, color: colors.muted, width: 92 },
  rowValue: { flex: 1, fontSize: 14, fontWeight: '700' },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  text: { fontSize: 14, color: '#4B5B6E', lineHeight: 21 },
  closed: { textAlign: 'center', color: colors.muted, marginTop: 18 },
});
