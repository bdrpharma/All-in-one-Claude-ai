import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Share, Linking, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import Loading from '../../src/components/Loading';
import { Badge, EmptyState, MetaLine, Thumb, formatDate, readTime } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { fetchBlog, type BlogItem } from '../../src/services/contentService';

export default function BlogDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [blog, setBlog] = useState<BlogItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) { setLoading(false); return; }
    fetchBlog(Number(id))
      .then(setBlog)
      .catch((err) => console.error('Error fetching blog:', err))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <Loading />;

  const shareText = blog ? `${blog.title}\n\n${blog.summary.slice(0, 200)}${blog.summary.length > 200 ? '…' : ''}\n\nShared from BDR Healthcare` : '';
  const shareTo = async (target: 'whatsapp' | 'email' | 'system') => {
    if (!blog) return;
    if (target === 'whatsapp') return Linking.openURL(`https://wa.me/?text=${encodeURIComponent(shareText)}`);
    if (target === 'email') return Linking.openURL(`mailto:?subject=${encodeURIComponent(blog.title)}&body=${encodeURIComponent(shareText)}`);
    if (Platform.OS === 'web' && !(navigator as any)?.share) return Linking.openURL(`https://wa.me/?text=${encodeURIComponent(shareText)}`);
    try { await Share.share({ message: shareText, title: blog.title }); } catch { /* cancelled */ }
  };

  return (
    <Screen>
      <Header title="Blogs" />
      {!blog ? (
        <EmptyState icon="newspaper-outline" title="Article not found" />
      ) : (
        <ScrollView contentContainerStyle={styles.container}>
          <View style={styles.hero}>
            <Thumb uri={blog.image} icon="newspaper-outline" size="100%" radius={18} />
          </View>
          {blog.category ? <Badge text={blog.category} /> : null}
          <Text style={styles.title} testID="blog-title">{blog.title}</Text>
          <MetaLine icon="time-outline" text={[readTime(blog.content), formatDate(blog.date), blog.author ? `By ${blog.author}` : ''].filter(Boolean).join(' · ')} />
          <Text style={styles.body}>{blog.content}</Text>

          <Text style={styles.share}>Share this article</Text>
          <View style={styles.shareRow}>
            <ShareBtn icon="logo-whatsapp" color="#25D366" onPress={() => shareTo('whatsapp')} label="Share on WhatsApp" />
            <ShareBtn icon="mail" color={colors.primary} onPress={() => shareTo('email')} label="Share by email" />
            <ShareBtn icon="share-social" color={colors.text} onPress={() => shareTo('system')} label="Share" />
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

function ShareBtn({ icon, color, onPress, label }: { icon: any; color: string; onPress: () => void; label: string }) {
  return (
    <Pressable onPress={onPress} style={[styles.shareBtn, { backgroundColor: color }]} accessibilityLabel={label}>
      <Ionicons name={icon} size={20} color="#fff" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 96 },
  hero: { height: 200, borderRadius: 18, overflow: 'hidden', backgroundColor: '#fff', marginBottom: 14 },
  title: { fontSize: 22, fontWeight: '900', color: colors.text, marginTop: 10, marginBottom: 4 },
  body: { fontSize: 15, color: '#33465C', lineHeight: 24, marginTop: 14 },
  share: { fontSize: 14, fontWeight: '800', color: colors.text, marginTop: 24 },
  shareRow: { flexDirection: 'row', gap: 12, marginTop: 10 },
  shareBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
