import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Alert, Pressable, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import CustomButton from '../../src/components/CustomButton';
import Loading from '../../src/components/Loading';
import DynamicField from '../../src/components/DynamicField';
import { colors, shadow } from '../../src/constants/colors';
import { useAuthContext } from '../../src/context/AuthContext';
import {
  buildSubmissionData,
  describeError,
  fetchFormById,
  initialValues,
  submitForm,
  validateForm,
} from '../../src/services/formService';
import type { FieldValue, FormDefinition, FormValues } from '../../src/types/form';

// Pre-fill obvious fields from the signed-in user's profile.
function prefill(form: FormDefinition, values: FormValues, profile: { name: string | null; mobile: string | null; email: string | null } | null) {
  if (!profile) return values;
  const next = { ...values };
  form.fields.forEach((f) => {
    const key = `${f.name} ${f.label}`.toLowerCase();
    if (f.type === 'email' && profile.email) next[f.name] = profile.email;
    else if (f.type === 'phone' && profile.mobile) next[f.name] = profile.mobile;
    else if (f.type === 'text' && /(full[ _]?name|^name|patient name)/.test(key) && profile.name) next[f.name] = profile.name;
  });
  return next;
}

export default function FormFillScreen() {
  const router = useRouter();
  const { formId } = useLocalSearchParams<{ formId: string }>();
  const { userProfile, profileLoaded } = useAuthContext();

  const [form, setForm] = useState<FormDefinition | null>(null);
  const [values, setValues] = useState<FormValues>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const def = await fetchFormById(Number(formId));
      if (!def || String(def.status || 'active').toLowerCase() !== 'active') {
        setForm(null);
        setLoadError('This form is no longer available.');
      } else {
        setForm(def);
        setValues(prefill(def, initialValues(def.fields), userProfile));
      }
    } catch (err) {
      console.error('Load form error:', err);
      setLoadError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, [formId, userProfile]);

  useEffect(() => { if (profileLoaded) load(); }, [load, profileLoaded]);

  const setValue = (name: string, v: FieldValue) => {
    setValues((prev) => ({ ...prev, [name]: v }));
    if (errors[name]) setErrors((prev) => { const n = { ...prev }; delete n[name]; return n; });
  };

  const handleSubmit = async () => {
    if (!form || submitting) return;
    setBanner(null);
    if (!userProfile?.id) {
      setBanner({ type: 'error', text: 'Please sign in again to submit this form.' });
      return;
    }
    const found = validateForm(form.fields, values);
    setErrors(found);
    if (Object.keys(found).length) {
      setBanner({ type: 'error', text: 'Please fix the highlighted fields.' });
      return;
    }
    setSubmitting(true);
    try {
      await submitForm({ formId: form.id, userId: userProfile.id, data: buildSubmissionData(form.fields, values) });
      setBanner({ type: 'success', text: 'Form submitted successfully!' });
      const goToApplications = () => router.replace({ pathname: '/(user)/forms', params: { tab: 'applications' } });
      if (Platform.OS === 'web') {
        setTimeout(goToApplications, 1500); // Alert is a no-op on web
      } else {
        Alert.alert('Success', 'Form submitted successfully!', [{ text: 'View My Applications', onPress: goToApplications }]);
      }
    } catch (err) {
      console.error('Submit form error:', err);
      const text = describeError(err);
      setBanner({ type: 'error', text: `Could not submit: ${text}` });
      Alert.alert('Error', text);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading || !profileLoaded) return <Loading />;

  return (
    <Screen>
      <Header title="Fill Form" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        {loadError ? (
          <View style={styles.card}>
            <Text style={styles.heading}>Unable to open form</Text>
            <Text style={styles.subheading}>{loadError}</Text>
            <CustomButton title="Try Again" onPress={load} />
          </View>
        ) : form ? (
          <View style={styles.card}>
            <Text style={styles.heading}>{form.title}</Text>
            {form.form_type ? <Text style={styles.subheading}>{form.form_type}</Text> : <View style={{ height: 12 }} />}

            {!userProfile?.id && (
              <Pressable onPress={() => router.replace('/(auth)/login')} style={[styles.banner, styles.bannerError]}>
                <Text style={styles.bannerErrorText}>You are not signed in. Tap here to sign in before submitting.</Text>
              </Pressable>
            )}

            {form.fields.length === 0 ? (
              <Text style={styles.empty}>This form has no fields configured yet. Please check back later.</Text>
            ) : (
              form.fields.map((field) => (
                <DynamicField
                  key={field.name}
                  field={field}
                  value={values[field.name]}
                  error={errors[field.name]}
                  onChange={(v) => setValue(field.name, v)}
                />
              ))
            )}

            {banner && (
              <View style={[styles.banner, banner.type === 'success' ? styles.bannerSuccess : styles.bannerError]}>
                <Text style={banner.type === 'success' ? styles.bannerSuccessText : styles.bannerErrorText}>{banner.text}</Text>
              </View>
            )}

            {form.fields.length > 0 && (
              <CustomButton
                title={submitting ? 'Submitting...' : 'Submit'}
                onPress={handleSubmit}
                style={styles.submitBtn}
              />
            )}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 100 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EEF2F7',
    ...shadow,
  },
  heading: { fontSize: 20, fontWeight: '900', color: colors.text },
  subheading: { fontSize: 13, color: colors.muted, marginTop: 4, marginBottom: 16 },
  empty: { color: '#9ca3af', textAlign: 'center', marginVertical: 20 },
  submitBtn: { marginTop: 8 },
  banner: { borderRadius: 10, padding: 12, marginBottom: 12 },
  bannerSuccess: { backgroundColor: colors.greenLight },
  bannerError: { backgroundColor: '#FDECEC' },
  bannerSuccessText: { color: colors.green, fontWeight: '700' },
  bannerErrorText: { color: colors.danger, fontWeight: '600' },
});
