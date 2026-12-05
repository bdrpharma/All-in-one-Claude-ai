import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Alert, ScrollView, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import CustomInput from '../../src/components/CustomInput';
import CustomButton from '../../src/components/CustomButton';
import Loading from '../../src/components/Loading';
import { Card, ListRow } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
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
  const [editing, setEditing] = useState(false);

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

      setEditing(false);
      Alert.alert('Success', 'Profile updated successfully!');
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

  if (loading) {
    return <Loading />;
  }

  const fullName = name || profile?.name || 'User';
  const initials = String(fullName).trim().split(/\s+/).map((w: string) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <Screen>
      <Header title="My Profile" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Card style={styles.headerCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials || 'U'}</Text>
          </View>
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={styles.userName} numberOfLines={1}>{fullName}</Text>
            {profile?.email ? <Text style={styles.userSub} numberOfLines={1}>{profile.email}</Text> : null}
            <Text style={styles.userSub}>{profile?.mobile || userProfile?.mobile || ''}</Text>
          </View>
          <Pressable style={styles.editBtn} onPress={() => setEditing(!editing)} testID="profile-edit">
            <Text style={styles.editText}>{editing ? 'Close' : 'Edit'}</Text>
          </Pressable>
        </Card>

        {editing ? (
          <Card style={styles.formCard}>
            <Text style={styles.formTitle}>Personal Information</Text>
            <CustomInput label="Full Name" icon="person-outline" value={name} onChangeText={setName} placeholder="Enter your name" />
            <CustomInput label="Email Address" icon="mail-outline" value={email} onChangeText={setEmail} placeholder="Enter email" keyboardType="email-address" autoCapitalize="none" />
            <CustomInput label="Residential Address" icon="location-outline" value={address} onChangeText={setAddress} placeholder="Enter full address" />
            <CustomButton title="Save Profile" onPress={handleSave} loading={saving} />
          </Card>
        ) : null}

        <Card style={styles.menu}>
          <ListRow icon="person-outline" title="Personal Information" subtitle="Name, email and mobile" onPress={() => setEditing(true)} />
          <View style={styles.sep} />
          <ListRow
            icon="location-outline"
            title="Address & Location"
            subtitle={[profile?.address, profile?.pin_code].filter(Boolean).join(', ') || 'Add your address'}
            color={colors.green}
            bg={colors.greenLight}
            onPress={() => setEditing(true)}
          />
          <View style={styles.sep} />
          <ListRow
            icon="document-text-outline"
            title="My Registrations"
            subtitle="Forms and program applications"
            color={colors.orange}
            bg={colors.orangeSoft}
            onPress={() => router.push({ pathname: '/(user)/forms', params: { tab: 'applications' } })}
            testID="profile-registrations"
          />
          <View style={styles.sep} />
          <ListRow icon="headset-outline" title="Help & Support" subtitle="FAQs, assistant and contact" color={colors.teal} bg={colors.tealSoft} onPress={() => router.push('/support/support')} />
          <View style={styles.sep} />
          <ListRow icon="log-out-outline" title="Logout" danger onPress={handleLogout} testID="profile-logout" />
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 96 },
  headerCard: { flexDirection: 'row', alignItems: 'center', padding: 16 },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#fff', fontSize: 20, fontWeight: '900' },
  userName: { fontSize: 18, fontWeight: '900', color: colors.text },
  userSub: { fontSize: 13, color: colors.muted, marginTop: 2 },
  editBtn: { backgroundColor: colors.primarySoft, paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 },
  editText: { color: colors.primary, fontWeight: '800', fontSize: 13 },
  formCard: { marginTop: 14, padding: 16 },
  formTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginBottom: 12 },
  menu: { marginTop: 14, padding: 0, overflow: 'hidden' },
  sep: { height: 1, backgroundColor: '#EEF2F7', marginLeft: 66 },
});
