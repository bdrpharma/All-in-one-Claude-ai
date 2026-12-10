import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Screen from '@/src/components/Screen';
import Header from '@/src/components/Header';
import CustomInput from '@/src/components/CustomInput';
import CustomButton from '@/src/components/CustomButton';
import { Card } from '@/src/components/ui';
import { LocalOnlyNote } from '@/src/components/samples/SampleBits';
import { colors } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';
import { createSampleRequest } from '@/src/services/sampleRequestService';

const MAX_QUANTITY = 999;
const MAX_REMARKS = 300;

// Request Medicine Sample: the doctor types the medicine name (no patient details, no preset lists).
export default function SampleRequestForm() {
  const router = useRouter();
  const { doctorId, profileLoaded } = useAuthContext();
  const [form, setForm] = useState({ medicineName: '', brandName: '', quantity: '', remarks: '' });
  const [errors, setErrors] = useState<{ medicineName?: string; quantity?: string }>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false); // blocks a second tap before the button re-renders as disabled

  useEffect(() => {
    if (profileLoaded && !doctorId) router.replace('/(auth)/login');
  }, [profileLoaded, doctorId]);

  const set = (key: keyof typeof form) => (value: string) => {
    setForm((f) => ({ ...f, [key]: key === 'quantity' ? value.replace(/\D/g, '') : value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async () => {
    if (busy.current || !doctorId) return;
    const quantity = Number(form.quantity);
    const found: typeof errors = {};
    if (form.medicineName.trim().length < 2) found.medicineName = 'Please enter the medicine name.';
    if (!form.quantity) found.quantity = 'Please enter the required quantity.';
    else if (quantity < 1 || quantity > MAX_QUANTITY) found.quantity = `Quantity must be between 1 and ${MAX_QUANTITY}.`;
    setErrors(found);
    if (Object.keys(found).length) return;

    busy.current = true;
    setSubmitting(true);
    setSubmitError('');
    try {
      const request = await createSampleRequest(doctorId, { ...form, quantity });
      router.replace({ pathname: '/(doctor)/sample-request-success', params: { id: request.id } });
    } catch {
      setSubmitError('Your request could not be saved. Please try again.');
      busy.current = false;
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Header title="Request Sample" />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Card style={s.card}>
          <Text style={s.title}>Request Medicine Sample</Text>
          <Text style={s.sub}>Fields marked * are required.</Text>
          <CustomInput label="Medicine Name *" icon="medkit-outline" placeholder="e.g. Paracetamol 500mg" value={form.medicineName} onChangeText={set('medicineName')} error={errors.medicineName} maxLength={100} testID="sample-medicine" />
          <CustomInput label="Brand / Company Name (Optional)" icon="business-outline" placeholder="Enter brand or company" value={form.brandName} onChangeText={set('brandName')} maxLength={100} testID="sample-brand" />
          <CustomInput label="Required Quantity *" icon="layers-outline" placeholder="e.g. 10" value={form.quantity} onChangeText={set('quantity')} error={errors.quantity} keyboardType="number-pad" maxLength={3} testID="sample-quantity" />
          <CustomInput label="Remarks (Optional)" placeholder="Any specific requirement..." value={form.remarks} onChangeText={set('remarks')} multiline maxLength={MAX_REMARKS} style={{ marginBottom: 4 }} testID="sample-remarks" />
          <Text style={s.counter}>{form.remarks.length}/{MAX_REMARKS}</Text>
          {submitError ? (
            <View style={s.error}>
              <Ionicons name="alert-circle" size={18} color={colors.danger} />
              <Text style={s.errorText}>{submitError}</Text>
            </View>
          ) : null}
          <CustomButton title="Submit Request" icon="paper-plane" onPress={submit} loading={submitting} testID="sample-submit" />
        </Card>
        <LocalOnlyNote />
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 16, paddingBottom: 32, gap: 14 },
  card: { padding: 16 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  sub: { fontSize: 12.5, color: colors.muted, marginTop: 3, marginBottom: 18 },
  counter: { fontSize: 11.5, color: colors.muted, textAlign: 'right', marginBottom: 14 },
  error: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.dangerSoft, borderRadius: 12, padding: 12, marginBottom: 14 },
  errorText: { flex: 1, color: colors.danger, fontSize: 13 },
});
