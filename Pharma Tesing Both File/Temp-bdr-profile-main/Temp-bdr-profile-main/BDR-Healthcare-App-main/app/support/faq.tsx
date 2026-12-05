import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, FlatList, StyleSheet, RefreshControl, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import CustomButton from '../../src/components/CustomButton';
import { Card, EmptyState, SearchBar } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { supabase } from '../../src/lib/supabase';
import { useAuthContext } from '../../src/context/AuthContext';

export default function FAQScreen() {
  const router = useRouter();
  const { role } = useAuthContext();
  const [faqs, setFaqs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<number | string | null>(null);
  const [search, setSearch] = useState('');

  const fetchFaqs = useCallback(async () => {
    try {
      const { data, error } = await supabase.from('faq').select('*').order('id', { ascending: true });
      if (error) throw error;
      // Only FAQs meant for this role (users/doctors/both); hidden ones are skipped.
      const mine = role === 'doctor' ? 'doctors' : 'users';
      setFaqs((data || []).filter((f: any) => {
        const a = String(f.target_audience ?? '').toLowerCase();
        const st = String(f.status ?? '').toLowerCase();
        return (!a || a === mine || a === 'both' || a === 'all') && !['inactive', 'draft', 'archived'].includes(st);
      }));
    } catch (err) {
      console.error('Error fetching FAQs:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [role]);
  useEffect(() => { fetchFaqs(); }, [fetchFaqs]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return faqs.filter((f) => !q || `${f.question || ''} ${f.answer || ''}`.toLowerCase().includes(q));
  }, [faqs, search]);

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="FAQs" />
      {faqs.length ? <View style={styles.top}><SearchBar placeholder="Search questions..." value={search} onChangeText={setSearch} /></View> : null}
      <FlatList
        data={shown}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchFaqs(); }} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <EmptyState
            icon="help-circle-outline"
            title={search ? 'No matching questions' : 'No FAQs yet'}
            message="Our assistant can answer questions about the app right away."
            action={<CustomButton title="Chat with Help" icon="chatbubbles-outline" variant="outline" onPress={() => router.push('/support/chatbot')} />}
          />
        }
        renderItem={({ item }) => {
          const open = expandedId === item.id;
          return (
            <Card style={styles.card} onPress={() => setExpandedId(open ? null : item.id)}>
              <View style={styles.qRow}>
                <Text style={styles.question}>{item.question || item.title || 'Question'}</Text>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
              </View>
              {open ? <Text style={styles.answer}>{item.answer || item.description || ''}</Text> : null}
            </Card>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12 },
  list: { padding: 16, paddingBottom: 90, gap: 10 },
  card: { padding: 14 },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  question: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.text },
  answer: { marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: '#EEF2F7', fontSize: 14, color: '#4B5B6E', lineHeight: 21 },
});
