
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';

import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import CustomInput from '../../src/components/CustomInput';
import CustomButton from '../../src/components/CustomButton';
import Loading from '../../src/components/Loading';

import { useAuthContext } from '../../src/context/AuthContext';
import { supabase } from '../../src/lib/supabase';

export default function DoctorProfileScreen() {
  const router = useRouter();
  const { doctorId, profileLoaded, logout, userProfile } = useAuthContext();

  const [doctor, setDoctor] = useState<any>(null);
  const [name, setName] = useState('');
  const [speciality, setSpeciality] = useState('');
  const [hospital, setHospital] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load ONLY the logged-in doctor's row (id saved at login).
  useEffect(() => {
    if (!profileLoaded) return;

    setDoctor(null);
    setName('');
    setSpeciality('');
    setHospital('');

    const fetchProfile = async () => {
      try {
        if (!supabase) return;

        if (!doctorId || !Number.isFinite(Number(doctorId))) {
          // (user)/profile and (doctor)/profile share the web URL /profile; on a page refresh hand off
          // to the screen of whoever is actually logged in instead of logging them out.
          router.replace(userProfile?.id ? '/(user)/profile' : '/(auth)/login');
          return;
        }

        const { data } = await supabase
          .from('doctors')
          .select('*')
          .eq('id', Number(doctorId))
          .maybeSingle();

        if (data) {
          setDoctor(data);
          setName(data.name || '');
          setSpeciality(
            data.speciality || data.specialization || ''
          );
          setHospital(
            data.hospital || data.clinic_name || ''
          );
        }
      } catch (err) {
        console.error('Error fetching doctor profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [profileLoaded, doctorId]);

  const handleSave = async () => {
    try {
      setSaving(true);

      if (!supabase) return;

      if (!doctorId || !Number.isFinite(Number(doctorId))) {
        throw new Error('You are not signed in. Please log in again.');
      }

      // Real column names (specialization, hospital_name); only this doctor's row.
      const { data, error } = await supabase
        .from('doctors')
        .update({
          name: name.trim(),
          specialization: speciality.trim(),
          hospital_name: hospital.trim(),
        })
        .eq('id', Number(doctorId))
        .select('*');

      if (error) throw error;
      if (!data || data.length !== 1) throw new Error('Profile not found. Please log in again.');
      setDoctor(data[0]);

      Alert.alert(
        'Success',
        'Doctor Profile updated successfully!'
      );
    } catch (err: any) {
      Alert.alert(
        'Error',
        err.message || 'Failed to update profile'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout(); // clears the saved identity and any Supabase session

    router.replace('/(auth)/login');
  };

  if (loading || saving) {
    return <Loading />;
  }

  return (
    <Screen>
      <Header title="Doctor Profile" />

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerCard}>
          <Text style={styles.userName}>
            {name ? `Dr. ${name}` : 'Doctor'}
          </Text>

          <Text style={styles.userPhone}>
            {doctor?.mobile || ''}
          </Text>

          <Text style={styles.verified}>
            Verified Medical Practitioner
          </Text>
        </View>

        <CustomInput
          label="Doctor Full Name"
          value={name}
          onChangeText={setName}
          placeholder="Enter full name"
        />

        <CustomInput
          label="Speciality / Department"
          value={speciality}
          onChangeText={setSpeciality}
          placeholder="e.g. Oncology, Cardiology"
        />

        <CustomInput
          label="Hospital / Clinic Name"
          value={hospital}
          onChangeText={setHospital}
          placeholder="e.g. Apollo, Lilavati"
        />

        <CustomButton
          title="Update Profile"
          onPress={handleSave}
          style={styles.saveBtn}
        />

        <CustomButton
          title="Sign Out"
          onPress={handleLogout}
          style={styles.logoutBtn}
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 90,
  },

  headerCard: {
    backgroundColor: '#f3f4f6',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 20,
  },

  userName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#111827',
  },

  userPhone: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },

  verified: {
    fontSize: 12,
    color: '#16a34a',
    marginTop: 4,
    fontWeight: '600',
  },

  saveBtn: {
    marginTop: 20,
  },

  logoutBtn: {
    marginTop: 12,
    backgroundColor: '#ef4444',
  },
});
