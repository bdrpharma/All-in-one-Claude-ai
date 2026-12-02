import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl, Pressable } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import CustomButton from '../../src/components/CustomButton';
import { colors } from '../../src/constants/colors';
import { useAuthContext } from '../../src/context/AuthContext';
import {
  describeError,
  fetchActiveForms,
  fetchMySubmissions,
  type MySubmission,
} from '../../src/services/formService';
import type { FormDefinition } from '../../src/types/form';

type Tab = 'forms' | 'applications';

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  approved: { bg: '#dcfce7', fg: '#16a34a' },
  rejected: { bg: '#fee2e2', fg: '#dc2626' },
  reviewed: { bg: '#dbeafe', fg: '#2563eb' },
  pending: { bg: '#fef3c7', fg: '#d97706' },
};

// Readable preview of the submitted answers (first few values).
function previewData(data: Record<string, any> | null) {
  const entries = Object.entries(data || {}).filter(([k]) => !['program_id'].includes(k));
  return entries
    .slice(0, 3)
    .map(([k, v]) => `${k.replace(/_/g, ' ')}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
    .join('  |  ');
}

export default function UserFormsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { userProfile, profileLoaded } = useAuthContext();

  const [tab, setTab] = useState<Tab>(params.tab === 'applications' ? 'applications' : 'forms');
  const [forms, setForms] = useState<FormDefinition[]>([]);
  const [submissions, setSubmissions] = useState<MySubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    setError(null);
    try {
      const [formRows, subRows] = await Promise.all([
        fetchActiveForms('users'),
        userProfile?.id ? fetchMySubmissions(userProfile.id) : Promise.resolve([] as MySubmission[]),
      ]);
      setForms(formRows);
      setSubmissions(subRows);
    } catch (err) {
      console.error('Error fetching forms/submissions:', err);
      setError(describeError(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userProfile?.id]);

  // Reload every time the screen is shown so admin status changes appear.
  useFocusEffect(
    useCallback(() => {
      if (profileLoaded) fetchAll();
    }, [fetchAll, profileLoaded])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchAll();
  };

  if (loading) return <Loading />;

  const tabs = (
    <View style={styles.tabs}>
      {([['forms', `Forms (${forms.length})`], ['applications', `My Applications (${submissions.length})`]] as [Tab, string][]).map(([key, label]) => (
        <Pressable key={key} onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.tabActive]}>
          <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );

  const errorView = error ? (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{error}</Text>
      <CustomButton title="Retry" variant="outline" onPress={onRefresh} style={{ marginTop: 10 }} />
    </View>
  ) : null;

  return (
    <Screen>
      <Header title={tab === 'forms' ? 'Forms' : 'My Applications'} back />
      {tabs}

      {tab === 'forms' ? (
        <FlatList
          data={forms}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={styles.list}
          ListHeaderComponent={errorView}
          ListEmptyComponent={!error ? <Text style={styles.empty}>No forms are available right now.</Text> : null}
          renderItem={({ item }) => (
            <Pressable
              style={styles.card}
              onPress={() => router.push({ pathname: '/(user)/form-fill', params: { formId: String(item.id) } })}
            >
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{item.title}</Text>
                  {item.form_type ? <Text style={styles.desc}>{item.form_type}</Text> : null}
                  <Text style={styles.date}>
                    {item.fields.length} field{item.fields.length === 1 ? '' : 's'}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color={colors.muted} />
              </View>
            </Pressable>
          )}
        />
      ) : (
        <FlatList
          data={submissions}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={styles.list}
          ListHeaderComponent={errorView}
          ListEmptyComponent={
            !error ? (
              <Text style={styles.empty}>
                {userProfile?.id ? 'No applications submitted yet.' : 'Sign in to see your applications.'}
              </Text>
            ) : null
          }
          renderItem={({ item }) => {
            const status = String(item.status || 'pending').toLowerCase();
            const st = STATUS_STYLE[status] || STATUS_STYLE.pending;
            return (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Text style={[styles.title, { flex: 1 }]}>{item.form_title}</Text>
                  <View style={[styles.badge, { backgroundColor: st.bg }]}>
                    <Text style={[styles.badgeText, { color: st.fg }]}>
                      {status.charAt(0).toUpperCase() + status.slice(1)}
                    </Text>
                  </View>
                </View>

                {previewData(item.submission_data) ? (
                  <Text style={styles.desc}>{previewData(item.submission_data)}</Text>
                ) : null}

                {item.remarks ? (
                  <Text style={styles.detailsText}>Remarks: {item.remarks}</Text>
                ) : null}

                <Text style={styles.date}>
                  Submitted on:{' '}
                  {item.created_at ? new Date(item.created_at).toLocaleDateString() : 'Recent'}
                </Text>
              </View>
            );
          }}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 90 },
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, backgroundColor: '#EEF2F7', borderRadius: 10, padding: 4 },
  tab: { flex: 1, paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  tabActive: { backgroundColor: '#ffffff' },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  tabTextActive: { color: colors.primary },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: { fontSize: 16, fontWeight: '700', color: '#111827' },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  badgeText: { fontSize: 12, fontWeight: 'bold' },
  desc: { fontSize: 13, color: '#4b5563', marginTop: 6 },
  detailsText: { fontSize: 13, color: '#6b7280', marginTop: 4 },
  date: { fontSize: 12, color: '#9ca3af', marginTop: 10 },
  empty: { textAlign: 'center', marginTop: 40, color: '#9ca3af' },
  errorBox: { backgroundColor: '#FDECEC', borderRadius: 10, padding: 12, marginBottom: 12 },
  errorText: { color: colors.danger, fontWeight: '600' },
});
