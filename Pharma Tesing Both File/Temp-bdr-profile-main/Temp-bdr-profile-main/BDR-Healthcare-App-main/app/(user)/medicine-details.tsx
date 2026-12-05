import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import CustomButton from '../../src/components/CustomButton';
import { Badge, Card, EmptyState, Thumb } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { fetchMedicine, type MedicineItem } from '../../src/services/contentService';

export default function MedicineDetailsScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [medicine, setMedicine] = useState<MedicineItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    fetchMedicine(Number(id))
      .then(setMedicine)
      .catch((err) => console.error('Error fetching medicine details:', err))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="Medicine Details" />
      {!medicine ? (
        <EmptyState icon="medkit-outline" title="Medicine not found" message="It may have been removed from the catalogue." />
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.imageBox}>
            <Thumb uri={medicine.image} icon="medkit-outline" size="100%" radius={18} />
          </View>
          <Text style={styles.name} testID="medicine-name">{medicine.name}</Text>
          {medicine.strength || medicine.dosageForm ? (
            <Text style={styles.strength}>{[medicine.strength, medicine.dosageForm].filter(Boolean).join(' · ')}</Text>
          ) : null}
          {medicine.company ? <Text style={styles.company}>{medicine.company}</Text> : null}
          <View style={styles.badges}>
            {medicine.category ? <Badge text={medicine.category} /> : null}
            {medicine.prescriptionRequired ? (
              <Badge text="Prescription required" color={colors.danger} bg={colors.dangerSoft} />
            ) : (
              <Badge text="No prescription needed" color={colors.green} bg={colors.greenLight} />
            )}
          </View>

          {medicine.description ? (
            <Card style={styles.section}>
              <Text style={styles.sectionTitle}>About this medicine</Text>
              <Text style={styles.text}>{medicine.description}</Text>
            </Card>
          ) : null}
          {medicine.composition ? (
            <Card style={styles.section}>
              <Text style={styles.sectionTitle}>Composition</Text>
              <Text style={styles.text}>{medicine.composition}</Text>
            </Card>
          ) : null}

          <View style={styles.note}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
            <Text style={styles.noteText}>Information only. Always take medicines as advised by your doctor or pharmacist.</Text>
          </View>

          <CustomButton title="Find Nearby Stores" icon="location-outline" onPress={() => router.push('/(user)/store-finder')} style={{ marginTop: 16 }} />
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 96 },
  imageBox: { height: 190, borderRadius: 18, overflow: 'hidden', backgroundColor: '#fff', marginBottom: 16 },
  name: { fontSize: 22, fontWeight: '900', color: colors.text },
  strength: { fontSize: 14, color: colors.muted, marginTop: 4 },
  company: { fontSize: 13, color: colors.primary, marginTop: 4, fontWeight: '700' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  section: { marginTop: 14 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: colors.text, marginBottom: 6 },
  text: { fontSize: 14, color: '#4B5B6E', lineHeight: 21 },
  note: { flexDirection: 'row', gap: 8, backgroundColor: colors.primarySoft, borderRadius: 12, padding: 12, marginTop: 14 },
  noteText: { flex: 1, fontSize: 12, color: colors.text, lineHeight: 18 },
});
