import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import CustomInput from '../../src/components/CustomInput';
import CustomButton from '../../src/components/CustomButton';
import Loading from '../../src/components/Loading';
import { useAuthContext } from '../../src/context/AuthContext';
import { describeError, submitForm } from '../../src/services/formService';

export default function ProgramFormScreen() {
  const router = useRouter();
  const { programId, programTitle } = useLocalSearchParams();
  const { userProfile } = useAuthContext();

  const [patientName, setPatientName] = useState('');
  const [age, setAge] = useState('');
  const [contact, setContact] = useState(userProfile?.mobile || '');
  const [city, setCity] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleSubmit = async () => {
    setMessage(null);
    if (!patientName.trim() || !contact.trim()) {
      setMessage({ type: 'error', text: 'Please enter Patient Name and Contact number.' });
      Alert.alert('Required', 'Please enter Patient Name and Contact number.');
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
          city: city.trim(),
          details: details.trim(),
        },
      });

      setMessage({ type: 'success', text: 'Application submitted successfully!' });
      const goToApplications = () => router.replace({ pathname: '/(user)/forms', params: { tab: 'applications' } });
      if (Platform.OS === 'web') {
        setTimeout(goToApplications, 1500);
      } else {
        Alert.alert('Success', 'Application submitted successfully!', [{ text: 'OK', onPress: goToApplications }]);
      }
    } catch (err: any) {
      const text = describeError(err);
      setMessage({ type: 'error', text: `Could not submit form: ${text}` });
      Alert.alert('Error', text || 'Could not submit form');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitting) return <Loading />;

  return (
    <Screen>
      <Header title="Program Application" back />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.heading}>{programTitle ? `Applying for: ${programTitle}` : 'Patient Application'}</Text>
          <Text style={styles.subheading}>Fill the details below to register.</Text>

          <CustomInput
            label="Patient Full Name"
            placeholder="Enter full name"
            value={patientName}
            onChangeText={setPatientName}
          />

          <CustomInput
            label="Age"
            placeholder="Enter age"
            keyboardType="numeric"
            value={age}
            onChangeText={setAge}
          />

          <CustomInput
            label="Contact Mobile"
            placeholder="Enter 10-digit mobile"
            keyboardType="phone-pad"
            value={contact}
            onChangeText={setContact}
          />

          <CustomInput
            label="City"
            placeholder="Enter city"
            value={city}
            onChangeText={setCity}
          />

          <CustomInput
            label="Medical Details / Prescribed Doctor"
            placeholder="Enter diagnosis or doctor recommendation"
            value={details}
            onChangeText={setDetails}
          />

          {message && (
            <Text style={message.type === 'success' ? styles.success : styles.error}>{message.text}</Text>
          )}

          <CustomButton
            title="Submit Application"
            onPress={handleSubmit}
            style={styles.submitBtn}
          />
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  heading: { fontSize: 18, fontWeight: 'bold', color: '#111827' },
  subheading: { fontSize: 13, color: '#6b7280', marginTop: 2, marginBottom: 16 },
  submitBtn: { marginTop: 20 },
  success: { color: '#16a34a', fontWeight: '700', marginTop: 8 },
  error: { color: '#dc2626', fontWeight: '600', marginTop: 8 },
});