import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import { Card, IconTile, ListRow } from '../../src/components/ui';
import { colors } from '../../src/constants/colors';
import { getSupportConfig, type SupportConfig } from '../../src/services/chatService';

export default function SupportScreen() {
  const router = useRouter();
  // Official contacts come only from the server settings (never hard-coded).
  const [support, setSupport] = useState<SupportConfig | null>(null);
  useEffect(() => { getSupportConfig().then(setSupport); }, []);
  const phone = support?.phone || null;
  const email = support?.email || null;

  return (
    <Screen>
      <Header title="Support & Help" />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.banner}>
          <IconTile name="headset" size={60} iconSize={30} round color="#fff" bg="rgba(255,255,255,0.2)" />
          <View style={{ flex: 1, marginLeft: 14 }}>
            <Text style={styles.bannerTitle}>How can we help you?</Text>
            <Text style={styles.bannerSub}>Get instant answers or reach the BDR team.</Text>
          </View>
        </View>

        <Card style={styles.group}>
          <ListRow icon="chatbubbles-outline" title="Chat with Help" subtitle="Get instant answers from our assistant" onPress={() => router.push('/support/chatbot')} testID="support-chat" />
          <View style={styles.sep} />
          <ListRow icon="help-circle-outline" title="Frequently Asked Questions" subtitle="Find answers to common questions" color={colors.purple} bg={colors.purpleSoft} onPress={() => router.push('/support/faq')} testID="support-faq" />
        </Card>

        <Text style={styles.heading}>Contact Us</Text>
        <Card style={styles.group}>
          {phone || email ? (
            <>
              {phone ? (
                <ListRow icon="call-outline" title="Call Support" subtitle={phone} color={colors.green} bg={colors.greenLight} onPress={() => Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`)} testID="support-call" />
              ) : null}
              {phone && email ? <View style={styles.sep} /> : null}
              {email ? (
                <ListRow icon="mail-outline" title="Email Support" subtitle={email} onPress={() => Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('App Support Request')}`)} testID="support-email" />
              ) : null}
              {email ? (
                <>
                  <View style={styles.sep} />
                  <ListRow icon="warning-outline" title="Report an Issue" subtitle="Let us know about a problem" color={colors.orange} bg={colors.orangeSoft} onPress={() => Linking.openURL(`mailto:${email}?subject=${encodeURIComponent('Issue Report - BDR Healthcare App')}`)} testID="support-report" />
                </>
              ) : null}
            </>
          ) : (
            <View style={styles.pending} testID="support-contacts-pending">
              <IconTile name="time-outline" color={colors.muted} bg="#F1F4F8" size={40} round />
              <Text style={styles.pendingText}>Support phone and email are being set up. Meanwhile, use Chat with Help.</Text>
            </View>
          )}
        </Card>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 96 },
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.primary, borderRadius: 18, padding: 18, marginBottom: 16 },
  bannerTitle: { color: '#fff', fontSize: 18, fontWeight: '900' },
  bannerSub: { color: '#DCEBFF', fontSize: 12, marginTop: 4 },
  heading: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 20, marginBottom: 10 },
  group: { padding: 0, overflow: 'hidden' },
  sep: { height: 1, backgroundColor: '#EEF2F7', marginLeft: 66 },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  pendingText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 19 },
});
