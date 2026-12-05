import React, { useCallback, useState } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl, Pressable } from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import CustomButton from '../../src/components/CustomButton';
import { Badge, Card, Chips, EmptyState, IconTile, MetaLine, PillButton, formatDate } from '../../src/components/ui';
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
  const [formType, setFormType] = useState('all');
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

  const types = [...new Set(forms.map((f) => f.form_type || '').filter(Boolean))].sort();
  const typeChips = [{ key: 'all', label: 'All' }, ...types.map((t) => ({ key: t, label: t }))];
  const shownForms = forms.filter((f) => formType === 'all' || f.form_type === formType);

  const tabs = (
    <View style={styles.tabs}>
      {([['forms', `Forms (${forms.length})`], ['applications', `My Applications (${submissions.length})`]] as [Tab, string][]).map(([key, label]) => (
        <Pressable key={key} onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.tabActive]} testID={`tab-${key}`}>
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
      <Header title={tab === 'forms' ? 'Forms & Surveys' : 'My Applications'} />
      {tabs}
      {tab === 'forms' ? (
        <FlatList
          data={shownForms}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <>
              {errorView}
              {typeChips.length > 2 ? <View style={{ marginBottom: 12 }}><Chips items={typeChips} value={formType} onChange={setFormType} /></View> : null}
            </>
          }
          ListEmptyComponent={!error ? <EmptyState icon="document-text-outline" title="No forms right now" message="Forms and surveys from BDR will appear here." /> : null}
          renderItem={({ item, index }) => {
            const tone = TONES[index % TONES.length];
            const open = () => router.push({ pathname: '/(user)/form-fill', params: { formId: String(item.id) } });
            return (
              <Card style={styles.formCard} onPress={open} testID="form-card">
                <IconTile name={tone.icon} color={tone.color} bg={tone.bg} size={46} />
                <View style={{ flex: 1, marginHorizontal: 12 }}>
                  <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
                  <Text style={styles.desc}>
                    {[item.form_type, `${item.fields.length} question${item.fields.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <PillButton title="Fill Now" onPress={open} />
              </Card>
            );
          }}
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
              <EmptyState
                icon="folder-open-outline"
                title={userProfile?.id ? 'No applications yet' : 'Sign in to see your applications'}
                message={userProfile?.id ? 'Forms and program registrations you submit will appear here with their status.' : undefined}
              />
            ) : null
          }
          renderItem={({ item }) => {
            const status = String(item.status || 'pending').toLowerCase();
            const st = STATUS_STYLE[status] || STATUS_STYLE.pending;
            return (
              <Card style={styles.appCard} testID="application-card">
                <View style={styles.cardHeader}>
                  <Text style={[styles.title, { flex: 1 }]}>{item.form_title}</Text>
                  <Badge text={status.charAt(0).toUpperCase() + status.slice(1)} color={st.fg} bg={st.bg} />
                </View>
                {previewData(item.submission_data) ? <Text style={styles.desc}>{previewData(item.submission_data)}</Text> : null}
                {item.remarks ? <Text style={styles.remarks}>Remarks: {item.remarks}</Text> : null}
                <MetaLine icon="calendar-outline" text={`Submitted on ${item.created_at ? formatDate(item.created_at) : 'recently'}`} />
              </Card>
            );
          }}
        />
      )}
    </Screen>
  );
}

const TONES: { icon: any; color: string; bg: string }[] = [
  { icon: 'clipboard-outline', color: colors.danger, bg: colors.dangerSoft },
  { icon: 'people-outline', color: colors.purple, bg: colors.purpleSoft },
  { icon: 'medkit-outline', color: colors.green, bg: colors.greenLight },
  { icon: 'document-text-outline', color: colors.primary, bg: colors.primarySoft },
];

const styles = StyleSheet.create({
  list: { padding: 16, paddingBottom: 90, gap: 10 },
  tabs: { flexDirection: 'row', marginHorizontal: 16, marginTop: 12, backgroundColor: '#E8EEF5', borderRadius: 12, padding: 4 },
  tab: { flex: 1, paddingVertical: 9, borderRadius: 9, alignItems: 'center' },
  tabActive: { backgroundColor: '#ffffff' },
  tabText: { fontSize: 13, fontWeight: '700', color: colors.muted },
  tabTextActive: { color: colors.primary },
  formCard: { flexDirection: 'row', alignItems: 'center', padding: 12 },
  appCard: { padding: 14 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  title: { fontSize: 15, fontWeight: '800', color: colors.text },
  desc: { fontSize: 12, color: colors.muted, marginTop: 4 },
  remarks: { fontSize: 13, color: colors.text, marginTop: 6, backgroundColor: '#F5F8FC', borderRadius: 8, padding: 8 },
  errorBox: { backgroundColor: colors.dangerSoft, borderRadius: 10, padding: 12, marginBottom: 12 },
  errorText: { color: colors.danger, fontWeight: '600' },
});
