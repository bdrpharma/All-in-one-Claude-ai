import React, { useEffect, useState } from 'react';
import { ScrollView, View, Text, StyleSheet, Pressable, Modal, FlatList } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import Screen from '@/src/components/Screen';
import CustomInput from '@/src/components/CustomInput';
import CustomButton from '@/src/components/CustomButton';
import { BackLink } from '@/src/components/doctor/AuthBits';
import { colors } from '@/src/constants/colors';

// Doctor Registration – Personal details (reference screen 5).
// Values are passed to the Upload Documents step, which saves everything to Supabase in one go.

const SPECIALIZATIONS = [
  'General Physician', 'Cardiology', 'Dermatology', 'Endocrinology', 'ENT', 'Gastroenterology',
  'General Surgery', 'Gynaecology & Obstetrics', 'Nephrology', 'Neurology', 'Oncology', 'Ophthalmology',
  'Orthopaedics', 'Paediatrics', 'Psychiatry', 'Pulmonology', 'Radiology', 'Urology',
  'Ayurveda', 'Homeopathy', 'Dentistry', 'Other',
];

type Field = 'name' | 'email' | 'regNo' | 'spec' | 'hospital' | 'address' | 'pin';

function Label({ text }: { text: string }) {
  return (
    <Text style={s.label}>
      {text} <Text style={{ color: colors.danger }}>*</Text>
    </Text>
  );
}

export default function DoctorRegistration() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const phone = String(params.phone ?? '');

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [regNo, setRegNo] = useState('');
  const [spec, setSpec] = useState('');
  const [otherSpec, setOtherSpec] = useState('');
  const [hospital, setHospital] = useState('');
  const [address, setAddress] = useState('');
  const [pin, setPin] = useState('');
  const [picker, setPicker] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});

  // This step only makes sense after the OTP step (which passes the verified number).
  useEffect(() => {
    if (!/^\d{10}$/.test(phone)) router.replace('/(auth)/login');
  }, [phone]);

  const clear = (f: Field) => errors[f] && setErrors((e) => ({ ...e, [f]: undefined }));

  const handleNext = () => {
    const specialization = spec === 'Other' ? otherSpec.trim() : spec;
    const e: Partial<Record<Field, string>> = {};
    if (name.trim().length < 3) e.name = 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'Please enter a valid email ID.';
    if (regNo.trim().length < 3) e.regNo = 'Please enter your medical registration number.';
    if (!specialization) e.spec = spec === 'Other' ? 'Please type your specialization.' : 'Please select your specialization.';
    if (!hospital.trim()) e.hospital = 'Please enter your hospital / clinic name.';
    if (address.trim().length < 5) e.address = 'Please enter your full address.';
    if (!/^\d{6}$/.test(pin)) e.pin = 'Pincode must be 6 digits.';
    setErrors(e);
    if (Object.keys(e).length) return;

    router.push({
      pathname: '/(auth)/doctor-documents',
      params: {
        phone,
        name: name.trim(),
        email: email.trim(),
        registrationNumber: regNo.trim(),
        specialization,
        hospitalName: hospital.trim(),
        address: address.trim(),
        pinCode: pin,
      },
    });
  };

  return (
    <Screen nav={false} bg="#fff">
      <BackLink fallback="/(auth)/login" />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Doctor Registration</Text>
        <Text style={s.sub}>Please complete your profile</Text>

        <View style={s.verified}>
          <Ionicons name="shield-checkmark" size={16} color={colors.green} />
          <Text style={s.verifiedText}>Verified mobile: +91 {phone}</Text>
        </View>

        <Text style={s.section}>Personal Information</Text>

        <Label text="Full Name" />
        <CustomInput placeholder="Dr. Your Name" value={name} onChangeText={(v) => { setName(v); clear('name'); }} error={errors.name} autoCapitalize="words" testID="reg-name" />

        <Label text="Email ID" />
        <CustomInput placeholder="doctor@example.com" value={email} onChangeText={(v) => { setEmail(v); clear('email'); }} keyboardType="email-address" autoCapitalize="none" error={errors.email} testID="reg-email" />

        <Label text="Medical Registration Number" />
        <CustomInput placeholder="MMC-2012-56789" value={regNo} onChangeText={(v) => { setRegNo(v); clear('regNo'); }} autoCapitalize="characters" error={errors.regNo} testID="reg-number" />

        <Label text="Specialization" />
        <Pressable style={[s.select, !!errors.spec && spec !== 'Other' && s.selectError]} onPress={() => setPicker(true)} testID="reg-specialization">
          <Text style={[s.selectText, !spec && { color: '#9AA8B8' }]}>{spec || 'Select specialization'}</Text>
          <Ionicons name="chevron-down" size={18} color={colors.muted} />
        </Pressable>
        {spec === 'Other' ? (
          <CustomInput placeholder="Type your specialization" value={otherSpec} onChangeText={(v) => { setOtherSpec(v); clear('spec'); }} error={errors.spec} style={{ marginTop: 10 }} testID="reg-specialization-other" />
        ) : errors.spec ? (
          <Text style={s.error}>{errors.spec}</Text>
        ) : (
          <View style={{ height: 14 }} />
        )}

        <Label text="Hospital / Clinic Name" />
        <CustomInput placeholder="City Heart Care Hospital" value={hospital} onChangeText={(v) => { setHospital(v); clear('hospital'); }} error={errors.hospital} testID="reg-hospital" />

        <Label text="Address" />
        <CustomInput placeholder="123, MG Road, Andheri West" value={address} onChangeText={(v) => { setAddress(v); clear('address'); }} error={errors.address} testID="reg-address" />

        <Label text="Pincode" />
        <CustomInput placeholder="400053" value={pin} onChangeText={(v) => { setPin(v.replace(/\D/g, '')); clear('pin'); }} keyboardType="number-pad" maxLength={6} error={errors.pin} testID="reg-pincode" />

        <CustomButton title="Next" onPress={handleNext} style={s.btn} testID="reg-next" />
      </ScrollView>

      <Modal visible={picker} transparent animationType="fade" onRequestClose={() => setPicker(false)}>
        <Pressable style={s.backdrop} onPress={() => setPicker(false)}>
          <Pressable style={s.sheet} onPress={() => {}}>
            <Text style={s.sheetTitle}>Select Specialization</Text>
            <FlatList
              data={SPECIALIZATIONS}
              keyExtractor={(x) => x}
              renderItem={({ item }) => (
                <Pressable
                  style={[s.option, item === spec && s.optionActive]}
                  onPress={() => { setSpec(item); clear('spec'); setPicker(false); }}
                  testID={`spec-${item}`}
                >
                  <Text style={[s.optionText, item === spec && { color: colors.primary, fontWeight: '800' }]}>{item}</Text>
                  {item === spec ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
                </Pressable>
              )}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { paddingHorizontal: 22, paddingBottom: 36 },
  title: { fontSize: 24, fontWeight: '900', color: colors.text, textAlign: 'center' },
  sub: { color: colors.muted, textAlign: 'center', marginTop: 6, fontSize: 14 },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'center', marginTop: 12, backgroundColor: colors.greenLight, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  verifiedText: { color: colors.green, fontWeight: '700', fontSize: 12 },
  section: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 22, marginBottom: 12 },
  label: { fontSize: 13, color: colors.text, marginBottom: 6, fontWeight: '500' },
  select: { minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#fff' },
  selectError: { borderColor: colors.danger },
  selectText: { fontSize: 14, color: colors.black },
  error: { color: colors.danger, fontSize: 12, marginTop: 4, marginBottom: 14 },
  btn: { marginTop: 8, minHeight: 54 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,42,74,0.45)', justifyContent: 'center', padding: 24 },
  sheet: { backgroundColor: '#fff', borderRadius: 18, maxHeight: '75%', width: '100%', maxWidth: 440, alignSelf: 'center', paddingVertical: 14 },
  sheetTitle: { fontSize: 16, fontWeight: '800', color: colors.text, paddingHorizontal: 18, paddingBottom: 10 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 13, borderTopWidth: 1, borderTopColor: '#F0F4F8' },
  optionActive: { backgroundColor: colors.primarySoft },
  optionText: { fontSize: 14.5, color: colors.text },
});
