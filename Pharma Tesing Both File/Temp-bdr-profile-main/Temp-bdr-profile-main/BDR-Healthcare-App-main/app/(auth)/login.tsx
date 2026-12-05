import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert, TextInput, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Header from '@/src/components/Header';
import Screen from '@/src/components/Screen';
import CustomButton from '@/src/components/CustomButton';
import { colors } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';

export default function Login() {
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const r = useRouter();
  const { role } = useAuthContext();
  const isDoctor = role === 'doctor';

  const fail = (title: string, message: string) => {
    setError(message);
    if (Platform.OS !== 'web') Alert.alert(title, message);
  };

  const handleSendOtp = () => {
    const mobile = phone.trim();
    if (!mobile) return fail('Mobile Number Required', 'Please enter your mobile number.');
    if (!/^\d+$/.test(mobile)) return fail('Invalid Mobile Number', 'Only numbers are allowed.');
    if (mobile.length !== 10) return fail('Invalid Mobile Number', 'Enter a valid 10 digit mobile number.');
    setError('');
    r.push({ pathname: '/(auth)/otp', params: { phone: mobile } });
  };

  return (
    <Screen nav={false} bg="#fff">
      <Header title="" />
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.title}>{isDoctor ? 'Login as Doctor' : 'Login as User'}</Text>
        <Text style={s.sub}>Enter your mobile number to continue</Text>

        <Text style={s.label}>Mobile Number</Text>
        <View style={[s.phoneRow, !!error && { borderColor: colors.danger }]}>
          <View style={s.cc}>
            <Text style={s.ccText}>+91</Text>
            <Ionicons name="chevron-down" size={14} color={colors.muted} />
          </View>
          <TextInput
            value={phone}
            onChangeText={(text) => { setPhone(text.replace(/\D/g, '')); if (error) setError(''); }}
            placeholder="9876543210"
            placeholderTextColor="#9AA8B8"
            keyboardType="phone-pad"
            maxLength={10}
            style={s.phoneInput}
            onSubmitEditing={handleSendOtp}
          />
        </View>
        {error ? <Text style={s.error}>{error}</Text> : null}

        <CustomButton title="Send OTP" onPress={handleSendOtp} style={{ marginTop: 18 }} />
        <Text style={s.note}>We will send a 6 digit OTP to your mobile number</Text>

        <View style={s.art}>
          <View style={s.phoneArt}>
            <Ionicons name="phone-portrait-outline" size={70} color={colors.primary} />
            <View style={s.bubble}>
              <Ionicons name="chatbox-ellipses" size={26} color={colors.green} />
            </View>
          </View>
        </View>
      </ScrollView>
    </Screen>
  );
}

const s = StyleSheet.create({
  content: { padding: 22, flexGrow: 1 },
  title: { fontSize: 22, fontWeight: '900', color: colors.text, textAlign: 'center' },
  sub: { color: colors.muted, textAlign: 'center', marginTop: 6, marginBottom: 28 },
  label: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 6 },
  phoneRow: { flexDirection: 'row', alignItems: 'center', height: 52, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: '#fff', overflow: 'hidden' },
  cc: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, height: '100%', borderRightWidth: 1, borderRightColor: colors.border, backgroundColor: '#F7FAFD' },
  ccText: { fontWeight: '800', color: colors.text },
  phoneInput: { flex: 1, height: '100%', paddingHorizontal: 14, fontSize: 16, color: colors.black, letterSpacing: 1, outlineStyle: 'none' as any },
  error: { color: colors.danger, fontSize: 12, marginTop: 6 },
  note: { textAlign: 'center', fontSize: 12, color: colors.muted, marginTop: 12 },
  art: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingTop: 30, minHeight: 160 },
  phoneArt: { width: 130, height: 130, borderRadius: 65, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  bubble: { position: 'absolute', right: 6, top: 14, width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 6 },
});
