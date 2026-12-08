
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  Alert,
  Pressable,
  ScrollView,
  Platform,
} from 'react-native';
import Screen from '@/src/components/Screen';
import {
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import Header from '@/src/components/Header';
import CustomButton from '@/src/components/CustomButton';
import { colors } from '@/src/constants/colors';
import { useAuthContext } from '@/src/context/AuthContext';
import { BackLink, DoctorBadge } from '@/src/components/doctor/AuthBits';
import * as UserService from '@/src/services/userService';
import * as DoctorService from '@/src/services/doctorService';
export default function Otp() {
  const [otp, setOtp] = useState('');
  const router = useRouter();
  const { phone } = useLocalSearchParams();
  const {
    role,
    setRole,
    setDoctorId,
    setUserProfile,
    logout,
  } = useAuthContext();
  const [error, setError] = useState('');
  const [seconds, setSeconds] = useState(30);
  const [verifying, setVerifying] = useState(false);
  const inputRef = useRef<TextInput>(null);
  // Resend countdown (OTP delivery is handled by the auth provider once Phone OTP is enabled).
  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((v) => v - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);
  const handleVerify = async () => {
    setError('');
    if (!otp.trim()) {
      setError('Please enter the OTP.');
      Alert.alert('OTP Required', 'Please enter the OTP.');
      return;
    }
    if (otp !== '123456') {
      setError('Please enter a valid OTP.');
      Alert.alert('Invalid OTP', 'Please enter a valid OTP.');
      return;
    }
    setVerifying(true);
    try {
      // DOCTOR LOGIN FLOW
      if (role === 'doctor') {
        const doctor =
          await DoctorService.getDoctorByMobile(
            String(phone)
          );
        console.log('Doctor Found:', doctor);
        console.log('Doctor Login Phone:', phone);
        // A different account is being opened: forget any previous identity.
        await logout();
        setRole('doctor');
        if (!doctor) {
          console.log('Doctor not found. Opening registration.');
          router.replace({
            pathname: '/(auth)/doctor-registration',
            params: { phone: String(phone) },
          });
          return;
        }
        const status = String(doctor.status ?? '')
          .trim()
          .toLowerCase();
        console.log('DOCTOR STATUS:', status);
        console.log('DOCTOR ID:', doctor.id);
        if (status === 'pending' || status === 'under_review' || status === 'under review') {
          // Pending doctors only ever see the Under Review screen.
          router.replace({ pathname: '/(auth)/pending-review', params: { phone: String(phone) } });
          return;
        }
        if (
          status === 'verified' ||
          status === 'approved'
        ) {
          const id = String(doctor.id);
          // SAVE DOCTOR ROLE AND ID
          setRole('doctor');
          setDoctorId(id); // also clears any saved user identity
          console.log('Saved Doctor ID:', id);
          router.replace({
            pathname: '/(doctor)/home',
            params: {
              doctorId: id,
            },
          });
          return;
        }
        if (status === 'rejected') {
          setError('Your doctor application was rejected. Please contact support.');
          Alert.alert(
            'Application Rejected',
            'Please contact support.'
          );
          return;
        }
        Alert.alert(
          'Doctor Status',
          `Your current status is "${doctor.status ?? 'Unknown'}". Please contact support if your account has been verified.`
        );
        return;
      }
      // USER LOGIN FLOW
      const user =
        await UserService.getUserByMobile(
          String(phone)
        );
      console.log('User Found:', user ? { id: user.id } : null);
      // A different account is being opened: forget any previous identity
      // (otherwise an unregistered number would keep the last user's profile).
      await logout();
      setRole('user');
      if (user) {
        // Remember the users-table identity (used to link form submissions).
        setUserProfile({ id: Number(user.id), name: user.name ?? null, mobile: user.mobile ?? null, email: user.email ?? null });
        router.replace('/(user)/home');
        return;
      }
      router.replace({
        pathname: '/(auth)/user-registration',
        params: {
          phone: String(phone),
        },
      });
    } catch (error) {
      console.error('OTP VERIFY ERROR:', error);
      setError('Unable to verify your account. Please try again.');
      Alert.alert(
        'Login Error',
        'Unable to verify your account. Please try again.'
      );
    } finally {
      setVerifying(false);
    }
  };

  const digits = otp.padEnd(6, ' ').split('').slice(0, 6);
  const isDoctor = role === 'doctor';
  return (
    <Screen nav={false} bg="#fff">
      {isDoctor ? <BackLink fallback="/(auth)/login" /> : <Header title="" />}
      <ScrollView contentContainerStyle={[styles.content, isDoctor && styles.contentDoctor]} keyboardShouldPersistTaps="handled">
        {isDoctor ? (
          <>
            <DoctorBadge />
            <Text style={[styles.heading, styles.headingDoctor]}>Verify OTP</Text>
            <Text style={styles.title}>
              We have sent a 6-digit OTP to{'\n'}
              <Text style={styles.phone}>+91 {phone || ''}</Text>
            </Text>
          </>
        ) : (
          <>
            <Text style={styles.heading}>Verify OTP</Text>
            <Text style={styles.title}>
              Enter the 6 digit code sent to{'\n'}
              <Text style={styles.phone}>+91 {phone || ''}</Text>
            </Text>
          </>
        )}

        {/* Six boxes; one real input sits on top so typing, paste and SMS autofill all work. */}
        <Pressable style={styles.boxes} onPress={() => inputRef.current?.focus()}>
          {digits.map((d, i) => (
            <View
              key={i}
              style={[styles.box, i === otp.length && styles.boxActive, d.trim() !== '' && styles.boxFilled, !!error && styles.boxError]}
            >
              <Text style={styles.boxText}>{d.trim()}</Text>
            </View>
          ))}
          <TextInput
            ref={inputRef}
            maxLength={6}
            keyboardType="number-pad"
            value={otp}
            onChangeText={(t) => {
              setOtp(t.replace(/\D/g, ''));
              if (error) setError('');
            }}
            placeholder="1 2 3 4 5 6"
            placeholderTextColor="transparent"
            style={styles.hiddenInput}
            autoFocus
            textContentType="oneTimeCode"
            autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
            onSubmitEditing={handleVerify}
            caretHidden
          />
        </Pressable>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text style={styles.resend}>
          {isDoctor ? "Didn't receive OTP?  " : null}
          {seconds > 0 ? (
            <>
              {isDoctor ? 'Resend in ' : 'Resend OTP in '}<Text style={styles.timer}>00:{String(seconds).padStart(2, '0')}</Text>
            </>
          ) : (
            <Text style={styles.resendLink} onPress={() => setSeconds(30)}>
              Resend OTP
            </Text>
          )}
        </Text>

        <CustomButton
          title={isDoctor ? 'Verify OTP' : 'Verify & Continue'}
          onPress={handleVerify}
          loading={verifying}
          style={isDoctor ? { minHeight: 54 } : undefined}
          testID="otp-verify"
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 22 },
  contentDoctor: { paddingHorizontal: 24, paddingTop: 8 },
  headingDoctor: { fontSize: 24, marginTop: 18 },
  heading: { fontSize: 22, fontWeight: '900', color: colors.text, textAlign: 'center' },
  title: { textAlign: 'center', color: colors.muted, lineHeight: 22, marginTop: 8, marginBottom: 28 },
  phone: { color: colors.text, fontWeight: '800' },
  boxes: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, position: 'relative' },
  box: { flex: 1, maxWidth: 52, height: 56, borderWidth: 1.5, borderColor: colors.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' },
  boxActive: { borderColor: colors.primary },
  boxFilled: { borderColor: '#9CC4EF', backgroundColor: '#F7FBFF' },
  boxError: { borderColor: colors.danger },
  boxText: { fontSize: 22, fontWeight: '800', color: colors.text },
  hiddenInput: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.011, color: 'transparent', fontSize: 16 },
  error: { color: colors.danger, fontSize: 12, marginTop: 10, textAlign: 'center' },
  resend: { textAlign: 'center', color: colors.muted, fontSize: 13, marginVertical: 22 },
  timer: { color: colors.primary, fontWeight: '800' },
  resendLink: { color: colors.primary, fontWeight: '800' },
});
