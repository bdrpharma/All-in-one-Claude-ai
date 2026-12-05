import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, FlatList, StyleSheet, RefreshControl, Text } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import { Card, Chips, EmptyState, MetaLine, Thumb, formatDate, readTime } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { fetchBlogs, type BlogItem } from '../../src/services/contentService';

export default function BlogsScreen() {
  const router = useRouter();
  const [blogs, setBlogs] = useState<BlogItem[]>([]);
  const [category, setCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      setBlogs(await fetchBlogs());
    } catch (err) {
      console.error('Error fetching blogs:', err);
      setError('Could not load articles. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);
  useEffect(() => { load(); }, [load]);

  const chips = useMemo(() => {
    const cats = [...new Set(blogs.map((b) => b.category).filter(Boolean))].sort();
    return [{ key: 'all', label: 'All' }, ...cats.map((c) => ({ key: c, label: c }))];
  }, [blogs]);
  const shown = blogs.filter((b) => category === 'all' || b.category === category);

  if (loading) return <Loading />;

  return (
    <Screen>
      <Header title="Health Blogs" />
      {chips.length > 1 ? <View style={styles.chips}><Chips items={chips} value={category} onChange={setCategory} /></View> : null}
      <FlatList
        data={shown}
        keyExtractor={(item) => String(item.id)}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<EmptyState icon="newspaper-outline" title={error || 'No articles yet'} message={error ? undefined : 'Health articles will appear here.'} />}
        renderItem={({ item }) => (
          <Card style={styles.card} onPress={() => router.push({ pathname: '/(user)/blog-details', params: { id: String(item.id) } })} testID="blog-card">
            <Thumb uri={item.image} icon="newspaper-outline" size={88} />
            <View style={styles.body}>
              {item.category ? <Text style={styles.cat}>{item.category}</Text> : null}
              <Text style={styles.title} numberOfLines={2}>{item.title}</Text>
              <MetaLine icon="time-outline" text={[readTime(item.content), formatDate(item.date)].filter(Boolean).join(' · ')} />
            </View>
          </Card>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { paddingHorizontal: 16, paddingTop: 12 },
  list: { padding: 16, paddingBottom: 90, gap: 12 },
  card: { flexDirection: 'row', padding: 10, alignItems: 'center' },
  body: { flex: 1, marginLeft: 12 },
  cat: { fontSize: 11, color: colors.primary, fontWeight: '800', textTransform: 'uppercase' },
  title: { fontSize: 15, fontWeight: '800', color: colors.text, marginTop: 2 },
});
