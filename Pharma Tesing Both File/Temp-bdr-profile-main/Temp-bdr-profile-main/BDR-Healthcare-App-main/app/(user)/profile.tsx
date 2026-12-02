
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
import { getUserProfileById, updateUserProfile } from '../../src/services/userService';

export default function UserProfileScreen() {
  const router = useRouter();
  const { userProfile, profileLoaded, setUserProfile, logout, doctorId } = useAuthContext();

  const [profile, setProfile] = useState<any>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Load ONLY the logged-in user's row (id saved at login + matching mobile).
  useEffect(() => {
    if (!profileLoaded) return; // wait until the saved login is restored

    // Clear anything from a previous account before loading.
    setProfile(null);
    setName('');
    setEmail('');
    setAddress('');

    const fetchProfile = async () => {
      try {
        if (!userProfile?.id) {
          // (user)/profile and (doctor)/profile share the web URL /profile; on a page refresh hand off
          // to the screen of whoever is actually logged in instead of logging them out.
          router.replace(doctorId ? '/(doctor)/profile' : '/(auth)/login');
          return;
        }

        const data = await getUserProfileById(userProfile.id, userProfile.mobile);

        if (!data) {
          await logout();
          router.replace('/(auth)/login');
          return;
        }

        setProfile(data);
        setName(data.name || '');
        setEmail(data.email || '');
        setAddress(data.address || '');
      } catch (err) {
        console.error('Error fetching profile:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [profileLoaded, userProfile?.id]);

  const handleSave = async () => {
    if (!userProfile?.id) {
      Alert.alert('Error', 'You are not signed in. Please log in again.');
      return;
    }
    try {
      setSaving(true);

      const updated = await updateUserProfile(userProfile.id, userProfile.mobile, {
        name,
        email,
        address,
      });

      setProfile(updated);
      setUserProfile({
        id: Number(updated.id),
        name: updated.name ?? null,
        mobile: updated.mobile ?? null,
        email: updated.email ?? null,
      });

      Alert.alert('Success', 'Profile updated in Supabase!');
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
      <Header title="My Profile" />

      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.headerCard}>
          <Text style={styles.userName}>
            {name || 'Patient User'}
          </Text>

          <Text style={styles.userPhone}>
            {profile?.mobile || userProfile?.mobile || ''}
          </Text>
        </View>

        <CustomInput
          label="Full Name"
          value={name}
          onChangeText={setName}
          placeholder="Enter your name"
        />

        <CustomInput
          label="Email Address"
          value={email}
          onChangeText={setEmail}
          placeholder="Enter email"
        />

        <CustomInput
          label="Residential Address"
          value={address}
          onChangeText={setAddress}
          placeholder="Enter full address"
        />

        <CustomButton
          title="Save Profile"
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

  saveBtn: {
    marginTop: 20,
  },

  logoutBtn: {
    marginTop: 12,
    backgroundColor: '#ef4444',
  },
});
