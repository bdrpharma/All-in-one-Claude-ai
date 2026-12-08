import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Screen from '@/src/components/Screen';
import CustomButton from '@/src/components/CustomButton';
import { BackLink } from '@/src/components/doctor/AuthBits';
import * as DoctorService from '@/src/services/doctorService';
import { uploadDoctorDocument, MAX_DOC_BYTES, PickedDoc } from '@/src/services/storageService';
import { colors } from '@/src/constants/colors';

// Upload Documents (reference screen 6): profile photo, qualification certificate and
// medical council certificate. On submit the files go to Supabase Storage and the doctor
// row is saved with status "pending" – the admin approves it from the Admin Panel.

type Kind = 'profile' | 'qualification' | 'medical-council';

const SLOTS: { kind: Kind; title: string; action: string; hint: string; types: string[]; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { kind: 'profile', title: 'Profile Photo', action: 'Upload Photo', hint: 'JPG, PNG (Max 5 MB)', types: ['image/jpeg', 'image/png'], icon: 'camera' },
  { kind: 'qualification', title: 'Qualification Certificate', action: 'Upload File', hint: 'PDF, JPG, PNG (Max 5 MB)', types: ['application/pdf', 'image/jpeg', 'image/png'], icon: 'cloud-upload' },
  { kind: 'medical-council', title: 'Medical Council Certificate', action: 'Upload File', hint: 'PDF, JPG, PNG (Max 5 MB)', types: ['application/pdf', 'image/jpeg', 'image/png'], icon: 'cloud-upload' },
];

const isImage = (d?: PickedDoc | null) => !!d && /^image\//.test(String(d.mimeType || '')) || /\.(jpe?g|png)$/i.test(d?.name || '');

export default function DoctorDocuments() {
  const router = useRouter();
  const p = useLocalSearchParams();
  const val = (k: string) => String(p[k] ?? '').trim();
  const phone = val('phone');

  const [files, setFiles] = useState<Partial<Record<Kind, PickedDoc>>>({});
  const [errors, setErrors] = useState<Partial<Record<Kind, string>>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState('');

  // Needs the details from the registration step.
  useEffect(() => {
    if (!/^\d{10}$/.test(phone) || !val('name')) router.replace('/(auth)/login');
  }, [phone]);

  const pick = async (slot: (typeof SLOTS)[number]) => {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: slot.types, multiple: false, copyToCacheDirectory: true });
      if (res.canceled || !res.assets?.length) return;
      const a = res.assets[0];
      const doc: PickedDoc = { uri: a.uri, name: a.name || slot.kind, mimeType: a.mimeType, size: a.size };
      const type = String(doc.mimeType || '').toLowerCase();
      const okType = slot.types.includes(type) || (!type && /\.(pdf|jpe?g|png)$/i.test(doc.name));
      let err = '';
      if (!okType) err = `Please choose a ${slot.hint.split(' (')[0]} file.`;
      else if (doc.size && doc.size > MAX_DOC_BYTES) err = 'This file is larger than 5 MB. Please choose a smaller file.';
      setErrors((e) => ({ ...e, [slot.kind]: err || undefined }));
      if (!err) setFiles((f) => ({ ...f, [slot.kind]: doc }));
      setSubmitError('');
    } catch {
      setErrors((e) => ({ ...e, [slot.kind]: 'Unable to open the file. Please try again.' }));
    }
  };

  const submit = async () => {
    if (submitting) return;
    const missing: Partial<Record<Kind, string>> = {};
    SLOTS.forEach((sl) => { if (!files[sl.kind]) missing[sl.kind] = `Please upload your ${sl.title.toLowerCase()}.`; });
    setErrors(missing);
    if (Object.keys(missing).length) return;

    setSubmitting(true);
    setSubmitError('');
    try {
      setStep('Uploading profile photo…');
      const photoUrl = await uploadDoctorDocument(phone, 'profile', files.profile!);
      setStep('Uploading qualification certificate…');
      const qualUrl = await uploadDoctorDocument(phone, 'qualification', files.qualification!);
      setStep('Uploading medical council certificate…');
      const councilUrl = await uploadDoctorDocument(phone, 'medical-council', files['medical-council']!);

      setStep('Submitting registration…');
      await DoctorService.registerDoctor({
        name: val('name'),
        email: val('email'),
        mobile: phone,
        registration_number: val('registrationNumber'),
        specialization: val('specialization'),
        hospital_name: val('hospitalName'),
        address: val('address'),
        pin_code: val('pinCode'),
        profile_photo_url: photoUrl,
        qualification_certificate_url: qualUrl,
        medical_council_certificate_url: councilUrl,
      });

      router.replace({ pathname: '/(auth)/pending-review', params: { phone, name: val('name') } });
    } catch (e) {
      setSubmitError(e instanceof Error ? e.message : 'Submission failed. Please try again.');
    } finally {
      setSubmitting(false);
      setStep('');
    }
  };

  return (
    <Screen nav={false} bg="#fff">
      <BackLink fallback="/(auth)/login" />
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Upload Documents</Text>
        <Text style={s.sub}>Please upload clear copies of the{'\n'}required documents</Text>

        {SLOTS.map((slot) => {
          const f = files[slot.kind];
          const err = errors[slot.kind];
          return (
            <View key={slot.kind} style={s.block}>
              <Text style={s.label}>
                {slot.title} <Text style={{ color: colors.danger }}>*</Text>
              </Text>
              <View style={s.row}>
                <View style={[s.preview, slot.kind === 'profile' && s.previewPhoto]}>
                  {f && isImage(f) ? (
                    <Image source={{ uri: f.uri }} style={s.previewImg} resizeMode="cover" />
                  ) : f ? (
                    <>
                      <Ionicons name="document-text" size={34} color={colors.danger} />
                      <Text style={s.pdf}>PDF</Text>
                    </>
                  ) : (
                    <Ionicons name={slot.kind === 'profile' ? 'person' : 'ribbon-outline'} size={36} color="#B7C6D8" />
                  )}
                </View>
                <Pressable
                  onPress={() => pick(slot)}
                  disabled={submitting}
                  style={({ pressed }) => [s.drop, !!err && s.dropError, !!f && s.dropDone, pressed && { opacity: 0.8 }]}
                  testID={`upload-${slot.kind}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${slot.action}: ${slot.title}`}
                >
                  <View style={[s.dropIcon, !!f && { backgroundColor: colors.green }]}>
                    <Ionicons name={f ? 'checkmark' : slot.icon} size={16} color="#fff" />
                  </View>
                  <Text style={s.dropTitle} numberOfLines={1}>{f ? 'Change File' : slot.action}</Text>
                  <Text style={s.dropHint} numberOfLines={1}>{f ? f.name : slot.hint}</Text>
                </Pressable>
              </View>
              {err ? <Text style={s.error}>{err}</Text> : null}
            </View>
          );
        })}

        {submitError ? (
          <View style={s.banner} testID="docs-error">
            <Ionicons name="alert-circle" size={18} color={colors.danger} />
            <Text style={s.bannerText}>{submitError}</Text>
          </View>
        ) : null}

        <CustomButton title="Submit Registration" onPress={submit} loading={submitting} style={s.btn} testID="docs-submit" />
        {step ? <Text style={s.step}>{step}</Text> : null}
        <View style={s.secure}>
          <Ionicons name="lock-closed" size={13} color={colors.muted} />
          <Text style={s.secureText}>Your documents are stored securely and only reviewed by the BDR team.</Text>
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingBottom: 36 },
  title: { fontSize: 24, fontWeight: '900', color: colors.text, textAlign: 'center' },
  sub: { color: colors.muted, textAlign: 'center', marginTop: 6, fontSize: 14, lineHeight: 21, marginBottom: 10 },
  block: { marginTop: 16 },
  label: { fontSize: 14, fontWeight: '700', color: colors.text, marginBottom: 10 },
  row: { flexDirection: 'row', gap: 12 },
  preview: { width: 96, height: 104, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: '#F4F7FB', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  previewPhoto: { backgroundColor: '#EEF4FB' },
  previewImg: { width: '100%', height: '100%' },
  pdf: { fontSize: 11, fontWeight: '800', color: colors.danger, marginTop: 4 },
  drop: { flex: 1, minHeight: 104, borderRadius: 12, borderWidth: 1.5, borderStyle: 'dashed', borderColor: '#BBD3EE', backgroundColor: '#F7FAFF', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  dropError: { borderColor: colors.danger, backgroundColor: '#FFF8F8' },
  dropDone: { borderStyle: 'solid', borderColor: '#A8DDBE', backgroundColor: '#F4FBF7' },
  dropIcon: { width: 30, height: 30, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  dropTitle: { fontSize: 13.5, fontWeight: '600', color: colors.text, marginTop: 8 },
  dropHint: { fontSize: 11.5, color: colors.muted, marginTop: 3, maxWidth: '100%' },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  banner: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', backgroundColor: colors.dangerSoft, borderRadius: 10, padding: 12, marginTop: 18 },
  bannerText: { flex: 1, color: colors.danger, fontSize: 13, lineHeight: 18 },
  btn: { marginTop: 24, minHeight: 54 },
  step: { textAlign: 'center', color: colors.primary, fontSize: 12.5, marginTop: 10, fontWeight: '600' },
  secure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 14 },
  secureText: { color: colors.muted, fontSize: 11.5, textAlign: 'center', flexShrink: 1 },
});
