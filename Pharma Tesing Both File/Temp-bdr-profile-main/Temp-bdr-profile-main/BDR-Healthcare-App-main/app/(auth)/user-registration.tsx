import React, { useState } from 'react';
import { ScrollView, Text, StyleSheet, Alert, Platform, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { createUser } from '@/src/services/userService';
import Header from '@/src/components/Header';
import Screen from '@/src/components/Screen';
import CustomInput from '@/src/components/CustomInput';
import CustomButton from '@/src/components/CustomButton';
import { colors } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';

export default function Registration() {
  const r = useRouter();
  const { phone } = useLocalSearchParams<{ phone: string }>();
  const { setUserProfile, setRole } = useAuthContext();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fail = (title: string, message: string) => {
    setError(message);
    if (Platform.OS !== 'web') Alert.alert(title, message);
  };

  const handleCreateAccount = async () => {
    setError('');
    if (!name.trim()) return fail('Name Required', 'Please enter your full name.');
    if (name.trim().length < 3) return fail('Invalid Name', 'Name must be at least 3 characters.');
    if (!email.trim()) return fail('Email Required', 'Please enter your email address.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail('Invalid Email', 'Please enter a valid email address.');
    if (!address.trim()) return fail('Address Required', 'Please enter your address.');
    if (address.trim().length < 10) return fail('Invalid Address', 'Please enter a complete address.');
    if (!pinCode.trim()) return fail('PIN Code Required', 'Please enter your PIN code.');
    if (!/^\d{6}$/.test(pinCode)) return fail('Invalid PIN Code', 'PIN code must be 6 digits.');

    setLoading(true);
    try {
      const user = await createUser({ name, mobile: String(phone || ''), email, address, pin_code: pinCode });
      if (user?.id) {
        setRole('user');
        setUserProfile({ id: Number(user.id), name: user.name ?? null, mobile: user.mobile ?? null, email: user.email ?? null });
      }
      r.replace('/(auth)/registration-success');
    } catch (err: any) {
      console.error('CREATE USER ERROR:', err);
      fail('Registration Failed', err?.message || 'Unable to create account. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen nav={false} bg="#fff">
      <Header title="" />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>Complete Your Profile</Text>
        <Text style={s.sub}>Tell us a bit about yourself</Text>

        <View style={s.mobileRow}>
          <Text style={s.mobileLabel}>Mobile number</Text>
          <Text style={s.mobileValue}>+91 {phone}</Text>
        </View>

        <CustomInput label="Full Name" icon="person-outline" placeholder="Enter your full name" value={name} onChangeText={setName} autoCapitalize="words" />
        <CustomInput label="Email Address" icon="mail-outline" placeholder="name@example.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <CustomInput label="Address" icon="location-outline" placeholder="House, street, area, city" value={address} onChangeText={setAddress} />
        <CustomInput
          label="PIN Code"
          icon="navigate-outline"
          placeholder="6 digit PIN code"
          value={pinCode}
          onChangeText={(text) => setPinCode(text.replace(/\D/g, ''))}
          keyboardType="number-pad"
          maxLength={6}
        />
        {error ? <Text style={s.error}>{error}</Text> : null}

        <CustomButton title="Create Account" onPress={handleCreateAccount} loading={loading} style={{ marginTop: 6 }} />
        <Text style={s.terms}>
          By creating an account you agree to our <Text style={s.link}>Terms</Text> & <Text style={s.link}>Privacy Policy</Text>
        </Text>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 22 },
  title: { fontSize: 22, fontWeight: '900', color: colors.text },
  sub: { color: colors.muted, marginTop: 4, marginBottom: 18 },
  mobileRow: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: colors.primarySoft, borderRadius: 12, padding: 12, marginBottom: 16 },
  mobileLabel: { color: colors.muted, fontSize: 13 },
  mobileValue: { color: colors.text, fontWeight: '800' },
  error: { color: colors.danger, fontSize: 13, marginBottom: 10 },
  terms: { textAlign: 'center', fontSize: 11, color: colors.muted, marginTop: 14, lineHeight: 17 },
  link: { color: colors.primary, fontWeight: '700' },
});
