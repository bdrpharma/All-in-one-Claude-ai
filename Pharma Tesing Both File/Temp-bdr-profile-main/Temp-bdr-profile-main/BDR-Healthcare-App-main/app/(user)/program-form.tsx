import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import CustomInput from '../../src/components/CustomInput';
import CustomButton from '../../src/components/CustomButton';
import { colors } from '../../src/constants/colors';
import { useAuthContext } from '../../src/context/AuthContext';
import { describeError, submitForm } from '../../src/services/formService';

export default function ProgramFormScreen() {
  const router = useRouter();
  const { programId, programTitle } = useLocalSearchParams();
  const { userProfile } = useAuthContext();
  const [patientName, setPatientName] = useState(userProfile?.name || '');
  const [contact, setContact] = useState(userProfile?.mobile || '');
  const [email, setEmail] = useState(userProfile?.email || '');
  const [age, setAge] = useState('');
  const [city, setCity] = useState('');
  const [details, setDetails] = useState('');
  const [agree, setAgree] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async () => {
    setMessage(null);
    if (!patientName.trim() || !contact.trim()) {
      setMessage({ type: 'error', text: 'Please enter Full Name and Mobile Number.' });
      Alert.alert('Required', 'Please enter Full Name and Mobile Number.');
      return;
    }
    if (!agree) {
      setMessage({ type: 'error', text: 'Please accept the terms & conditions to register.' });
      return;
    }
    if (!userProfile?.id) {
      setMessage({ type: 'error', text: 'Please sign in again to submit your application.' });
      Alert.alert('Sign in required', 'Please sign in again to submit your application.');
      return;
    }
    try {
      setSubmitting(true);
      // form_submissions has no per-field columns: answers go into submission_data (json).
      await submitForm({
        formId: null,
        userId: userProfile.id,
        data: {
          program_id: programId ? parseInt(programId as string, 10) : null,
          program_title: (programTitle as string) || 'Patient Support',
          name: patientName.trim(),
          age: age ? parseInt(age, 10) : null,
          phone: contact.trim(),
          email: email.trim(),
          city: city.trim(),
          details: details.trim(),
        },
      });
      setMessage({ type: 'success', text: 'Registration submitted successfully!' });
      const goToApplications = () => router.replace({ pathname: '/(user)/forms', params: { tab: 'applications' } });
      if (Platform.OS === 'web') {
        setTimeout(goToApplications, 1500);
      } else {
        Alert.alert('Success', 'Registration submitted successfully!', [{ text: 'OK', onPress: goToApplications }]);
      }
    } catch (err: any) {
      const text = describeError(err);
      setMessage({ type: 'error', text: `Could not submit: ${text}` });
      Alert.alert('Error', text || 'Could not submit form');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen>
      <Header title="Program Registration" subtitle={programTitle ? String(programTitle) : undefined} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <CustomInput label="Full Name" icon="person-outline" placeholder="Enter full name" value={patientName} onChangeText={setPatientName} />
        <CustomInput label="Mobile Number" icon="call-outline" placeholder="10 digit mobile" keyboardType="phone-pad" maxLength={10} value={contact} onChangeText={(t) => setContact(t.replace(/\D/g, ''))} />
        <CustomInput label="Email Address" icon="mail-outline" placeholder="name@example.com" keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} />
        <View style={styles.twoCol}>
          <CustomInput label="Age" icon="person-circle-outline" placeholder="Age" keyboardType="numeric" maxLength={3} value={age} onChangeText={(t) => setAge(t.replace(/\D/g, ''))} style={{ flex: 1 }} />
          <CustomInput label="City" icon="business-outline" placeholder="City" value={city} onChangeText={setCity} style={{ flex: 1.4 }} />
        </View>
        <CustomInput label="Any medical condition?" icon="medical-outline" placeholder="e.g. Diabetes, or your doctor's recommendation" value={details} onChangeText={setDetails} multiline />

        <Pressable style={styles.agree} onPress={() => setAgree(!agree)} accessibilityRole="checkbox" accessibilityState={{ checked: agree }} testID="program-agree">
          <Ionicons name={agree ? 'checkbox' : 'square-outline'} size={22} color={agree ? colors.primary : colors.muted} />
          <Text style={styles.agreeText}>I agree to the terms & conditions</Text>
        </Pressable>

        {message ? (
          <View style={[styles.banner, message.type === 'success' ? styles.bannerOk : styles.bannerErr]}>
            <Text style={message.type === 'success' ? styles.okText : styles.errText}>{message.text}</Text>
          </View>
        ) : null}

        <CustomButton title="Submit Registration" onPress={handleSubmit} loading={submitting} testID="program-submit" />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 96 },
  twoCol: { flexDirection: 'row', gap: 10 },
  agree: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6, marginBottom: 12 },
  agreeText: { color: colors.text, fontSize: 13 },
  banner: { borderRadius: 10, padding: 12, marginBottom: 12 },
  bannerOk: { backgroundColor: colors.greenLight },
  bannerErr: { backgroundColor: colors.dangerSoft },
  okText: { color: colors.green, fontWeight: '700' },
  errText: { color: colors.danger, fontWeight: '600' },
});
