import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Animated,
  Alert,
  Linking,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Screen from '../../src/components/Screen';
import Header from '../../src/components/Header';
import { colors } from '../../src/constants/colors';
import { useAuthContext } from '../../src/context/AuthContext';
import {
  ChatIdentity,
  ChatLang,
  ChatMessage,
  SupportConfig,
  askAssistant,
  clearHistory,
  getSupportConfig,
  loadHistory,
  loadLanguage,
  resolveChatIdentity,
  saveHistory,
  saveLanguage,
} from '../../src/services/chatService';

// ---------------------------------------------------------------------------
// Text (English / Hindi / Marathi)
// ---------------------------------------------------------------------------
const LANGS: { code: ChatLang; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'हिंदी' },
  { code: 'mr', label: 'मराठी' },
];

const T = {
  en: {
    greetUser: (n: string) =>
      `Hello${n ? ' ' + n : ''}! I'm your BDR Healthcare assistant. Ask me about registration, your profile, medicines, the store finder, forms, applications, programs or notifications.`,
    greetDoctor: (n: string) =>
      `Hello${n ? ' ' + n : ''}! I'm the BDR Healthcare assistant for doctors. Ask me about registration, verification, documents, guidelines, learning resources, programs or notifications.`,
    placeholder: 'Type your question...',
    quick: 'Quick questions',
    help: 'Need more help?',
    call: 'Call Support',
    email: 'Email Support',
    notSet: 'Support contact details are being set up. Please check again later.',
    offline: 'The assistant is not available right now. Please try again later, or contact support below.',
    expired: 'Your login could not be verified. Please log out and log in again.',
    clearTitle: 'Clear chat?',
    clearMsg: 'This deletes this conversation from this device.',
    cancel: 'Cancel',
    clear: 'Clear',
    disclaimer: 'AI assistant for app help only, not medical advice. In an emergency, call 112.',
    loginNeeded: 'Please log in to use the assistant.',
    login: 'Log in',
    typing: 'Assistant is typing',
  },
  hi: {
    greetUser: (n: string) =>
      `नमस्ते${n ? ' ' + n : ''}! मैं आपका BDR Healthcare सहायक हूँ। रजिस्ट्रेशन, प्रोफ़ाइल, दवाइयाँ, स्टोर फाइंडर, फ़ॉर्म, आवेदन, प्रोग्राम या सूचनाओं के बारे में पूछें।`,
    greetDoctor: (n: string) =>
      `नमस्ते${n ? ' ' + n : ''}! मैं डॉक्टरों के लिए BDR Healthcare सहायक हूँ। रजिस्ट्रेशन, वेरिफिकेशन, दस्तावेज़, गाइडलाइन्स, लर्निंग रिसोर्सेज़, प्रोग्राम या सूचनाओं के बारे में पूछें।`,
    placeholder: 'अपना सवाल लिखें...',
    quick: 'जल्दी पूछें',
    help: 'और मदद चाहिए?',
    call: 'Call Support',
    email: 'Email Support',
    notSet: 'सपोर्ट संपर्क विवरण अभी सेट किए जा रहे हैं। कृपया बाद में देखें।',
    offline: 'सहायक अभी उपलब्ध नहीं है। कृपया बाद में फिर कोशिश करें, या नीचे सपोर्ट से संपर्क करें।',
    expired: 'आपका लॉगिन सत्यापित नहीं हो सका। कृपया लॉग आउट करके फिर से लॉग इन करें।',
    clearTitle: 'चैट साफ़ करें?',
    clearMsg: 'यह बातचीत इस डिवाइस से हटा दी जाएगी।',
    cancel: 'रद्द करें',
    clear: 'साफ़ करें',
    disclaimer: 'यह AI सहायक केवल ऐप सहायता के लिए है, चिकित्सा सलाह नहीं। आपातकाल में 112 पर कॉल करें।',
    loginNeeded: 'सहायक का उपयोग करने के लिए कृपया लॉग इन करें।',
    login: 'लॉग इन',
    typing: 'सहायक लिख रहा है',
  },
  mr: {
    greetUser: (n: string) =>
      `नमस्कार${n ? ' ' + n : ''}! मी तुमचा BDR Healthcare सहाय्यक आहे. नोंदणी, प्रोफाइल, औषधे, स्टोअर फाइंडर, फॉर्म, अर्ज, प्रोग्राम किंवा सूचनांबद्दल विचारा.`,
    greetDoctor: (n: string) =>
      `नमस्कार${n ? ' ' + n : ''}! मी डॉक्टरांसाठी BDR Healthcare सहाय्यक आहे. नोंदणी, पडताळणी, कागदपत्रे, मार्गदर्शक सूचना, शिकण्याची संसाधने, प्रोग्राम किंवा सूचनांबद्दल विचारा.`,
    placeholder: 'तुमचा प्रश्न लिहा...',
    quick: 'झटपट प्रश्न',
    help: 'आणखी मदत हवी आहे?',
    call: 'Call Support',
    email: 'Email Support',
    notSet: 'सपोर्ट संपर्क तपशील सध्या तयार केले जात आहेत. कृपया नंतर पहा.',
    offline: 'सहाय्यक सध्या उपलब्ध नाही. कृपया नंतर पुन्हा प्रयत्न करा, किंवा खाली सपोर्टशी संपर्क करा.',
    expired: 'तुमचे लॉगिन पडताळता आले नाही. कृपया लॉग आउट करून पुन्हा लॉग इन करा.',
    clearTitle: 'चॅट साफ करायचे?',
    clearMsg: 'हे संभाषण या डिव्हाइसवरून हटवले जाईल.',
    cancel: 'रद्द करा',
    clear: 'साफ करा',
    disclaimer: 'हा AI सहाय्यक फक्त ॲप मदतीसाठी आहे, वैद्यकीय सल्ला नाही. आणीबाणीत 112 वर कॉल करा.',
    loginNeeded: 'सहाय्यक वापरण्यासाठी कृपया लॉग इन करा.',
    login: 'लॉग इन',
    typing: 'सहाय्यक लिहित आहे',
  },
} as const;

const QUICK: Record<'user' | 'doctor', Record<ChatLang, string[]>> = {
  user: {
    en: [
      'How do I register?',
      'How do I update my profile?',
      'How do I search medicines?',
      'Find a medical store near me',
      'How do I fill a form?',
      'Check my application status',
      'How do I apply for a program?',
      'Where are my notifications?',
    ],
    hi: [
      'मैं रजिस्टर कैसे करूँ?',
      'प्रोफ़ाइल कैसे अपडेट करें?',
      'दवाइयाँ कैसे खोजें?',
      'नज़दीकी मेडिकल स्टोर खोजें',
      'फ़ॉर्म कैसे भरें?',
      'मेरे आवेदन की स्थिति',
      'प्रोग्राम में आवेदन कैसे करें?',
      'सूचनाएँ कहाँ देखें?',
    ],
    mr: [
      'नोंदणी कशी करावी?',
      'प्रोफाइल कसे अपडेट करावे?',
      'औषधे कशी शोधावी?',
      'जवळचे मेडिकल स्टोअर शोधा',
      'फॉर्म कसा भरावा?',
      'माझ्या अर्जाची स्थिती',
      'प्रोग्रामसाठी अर्ज कसा करावा?',
      'सूचना कुठे पाहाव्या?',
    ],
  },
  doctor: {
    en: [
      'How do I register as a doctor?',
      'What is my verification status?',
      'Which documents are required?',
      'Where are the guidelines?',
      'Show learning resources',
      'Health programs for doctors',
      'Where are my notifications?',
    ],
    hi: [
      'डॉक्टर के रूप में रजिस्टर कैसे करें?',
      'मेरा वेरिफिकेशन स्टेटस क्या है?',
      'कौन से दस्तावेज़ ज़रूरी हैं?',
      'गाइडलाइन्स कहाँ हैं?',
      'लर्निंग रिसोर्सेज़ दिखाएँ',
      'डॉक्टरों के लिए हेल्थ प्रोग्राम',
      'सूचनाएँ कहाँ देखें?',
    ],
    mr: [
      'डॉक्टर म्हणून नोंदणी कशी करावी?',
      'माझी पडताळणी स्थिती काय आहे?',
      'कोणती कागदपत्रे आवश्यक आहेत?',
      'मार्गदर्शक सूचना कुठे आहेत?',
      'शिकण्याची संसाधने दाखवा',
      'डॉक्टरांसाठी आरोग्य कार्यक्रम',
      'सूचना कुठे पाहाव्या?',
    ],
  },
};

const MAX_INPUT = 1000;

const displayName = (who: ChatIdentity) => {
  const first = (who.name ?? '').trim();
  if (!first) return '';
  if (who.role === 'doctor') return /^dr\.?\s/i.test(first) ? first : `Dr. ${first}`;
  return first.split(/\s+/)[0];
};

// ---------------------------------------------------------------------------
// Typing indicator
// ---------------------------------------------------------------------------
function TypingDots({ label }: { label: string }) {
  const dots = useRef([new Animated.Value(0.3), new Animated.Value(0.3), new Animated.Value(0.3)]).current;
  useEffect(() => {
    const loops = dots.map((v, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 160),
          Animated.timing(v, { toValue: 1, duration: 320, useNativeDriver: Platform.OS !== 'web' }),
          Animated.timing(v, { toValue: 0.3, duration: 320, useNativeDriver: Platform.OS !== 'web' }),
          Animated.delay((2 - i) * 160),
        ])
      )
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [dots]);
  return (
    <View style={[styles.bubble, styles.botBubble, styles.typingBubble]} accessibilityLabel={label} testID="typing-indicator">
      {dots.map((v, i) => (
        <Animated.View key={i} style={[styles.dot, { opacity: v }]} />
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------
export default function ChatbotScreen() {
  const router = useRouter();
  const { doctorId, userProfile, profileLoaded } = useAuthContext();

  const [who, setWho] = useState<ChatIdentity | null>(null);
  const [resolving, setResolving] = useState(true);
  const [lang, setLang] = useState<ChatLang>('en');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [support, setSupport] = useState<SupportConfig | null>(null);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const whoKey = who ? `${who.role}_${who.id}` : '';
  const whoKeyRef = useRef(whoKey);
  whoKeyRef.current = whoKey;

  const t = T[lang];

  // Detect the logged-in role and load ONLY that account's chat.
  useEffect(() => {
    if (!profileLoaded) return;
    let alive = true;
    setResolving(true);
    setMessages([]); // never show a previous account's chat
    setWho(null);
    (async () => {
      const identity = await resolveChatIdentity(doctorId, userProfile);
      if (!alive) return;
      setWho(identity);
      if (identity) {
        const [history, savedLang] = await Promise.all([loadHistory(identity), loadLanguage(identity)]);
        if (!alive) return;
        setMessages(history);
        setLang(savedLang);
      }
      setResolving(false);
    })();
    return () => {
      alive = false;
    };
  }, [profileLoaded, doctorId, userProfile?.id, userProfile?.mobile]);

  useEffect(() => {
    getSupportConfig().then(setSupport);
  }, []);

  const greeting: ChatMessage | null = useMemo(() => {
    if (!who) return null;
    const n = displayName(who);
    return { id: 'greeting', sender: 'bot', text: who.role === 'doctor' ? t.greetDoctor(n) : t.greetUser(n), at: 0 };
  }, [who, t]);

  const data = useMemo(() => (greeting ? [greeting, ...messages] : messages), [greeting, messages]);

  const changeLang = (code: ChatLang) => {
    setLang(code);
    if (who) saveLanguage(who, code);
  };

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim().slice(0, MAX_INPUT);
      if (!text || !who || sending) return;
      const key = `${who.role}_${who.id}`;
      const userMsg: ChatMessage = { id: `u${Date.now()}`, sender: 'user', text, at: Date.now() };
      const next = [...messages, userMsg];
      setMessages(next);
      setInputText('');
      setSending(true);
      saveHistory(who, next);

      const res = await askAssistant(who, lang, next);
      if (whoKeyRef.current !== key) return; // account changed while waiting: drop the reply

      const botMsg: ChatMessage = {
        id: `b${Date.now()}`,
        sender: 'bot',
        text: res.status === 401 ? t.expired : res.reply ?? t.offline,
        at: Date.now(),
        error: res.fallback || undefined,
      };
      const withReply = [...next, botMsg];
      setMessages(withReply);
      setSending(false);
      saveHistory(who, withReply);
    },
    [who, sending, messages, lang, t]
  );

  const doClear = async () => {
    if (!who) return;
    await clearHistory(who);
    setMessages([]);
  };

  const confirmClear = () => {
    if (!messages.length) return;
    if (Platform.OS === 'web') {
      // Alert with buttons is not supported on web
      if (typeof window !== 'undefined' && window.confirm(`${t.clearTitle}\n${t.clearMsg}`)) doClear();
      return;
    }
    Alert.alert(t.clearTitle, t.clearMsg, [
      { text: t.cancel, style: 'cancel' },
      { text: t.clear, style: 'destructive', onPress: doClear },
    ]);
  };

  const callSupport = () => {
    if (support?.phone) Linking.openURL(`tel:${support.phone.replace(/[^\d+]/g, '')}`);
  };
  const emailSupport = () => {
    if (support?.email) Linking.openURL(`mailto:${support.email}`);
  };

  // ----- not logged in
  if (!resolving && !who) {
    return (
      <Screen>
        <Header title="BDR Assistant"
        subtitle="AI help for the app" back />
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={48} color={colors.primary} />
          <Text style={styles.centerText}>{t.loginNeeded}</Text>
          <TouchableOpacity style={styles.loginButton} onPress={() => router.replace('/(auth)/login')}>
            <Text style={styles.loginButtonText}>{t.login}</Text>
          </TouchableOpacity>
        </View>
      </Screen>
    );
  }

  const quick = who ? QUICK[who.role][lang] : [];

  return (
    <Screen>
      <Header
        title="BDR Assistant"
        subtitle="AI help for the app"
        back
        right={
          <TouchableOpacity
            onPress={confirmClear}
            disabled={!messages.length}
            accessibilityLabel="Clear chat"
            testID="clear-chat"
          >
            <Ionicons name="trash-outline" size={22} color={messages.length ? colors.danger : '#cbd5e1'} />
          </TouchableOpacity>
        }
      />

      {/* Language */}
      <View style={styles.langRow}>
        {LANGS.map((l) => (
          <TouchableOpacity
            key={l.code}
            style={[styles.langChip, lang === l.code && styles.langChipActive]}
            onPress={() => changeLang(l.code)}
            testID={`lang-${l.code}`}
          >
            <Text style={[styles.langText, lang === l.code && styles.langTextActive]}>{l.label}</Text>
          </TouchableOpacity>
        ))}
        {who ? (
          <View style={styles.roleTag}>
            <Ionicons name={who.role === 'doctor' ? 'medkit-outline' : 'person-outline'} size={12} color={colors.primary} />
            <Text style={styles.roleText} testID="chat-role">{who.role === 'doctor' ? 'Doctor' : 'User'}</Text>
          </View>
        ) : null}
      </View>

      <KeyboardAvoidingView style={styles.keyboardContainer} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {resolving ? (
          <View style={styles.center}>
            <ActivityIndicator color={colors.primary} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={data}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.messageList}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
            renderItem={({ item }) => (
              <View
                style={[styles.bubble, item.sender === 'user' ? styles.userBubble : styles.botBubble, item.error && styles.errorBubble]}
                testID={item.sender === 'user' ? 'msg-user' : 'msg-bot'}
              >
                <Text style={[styles.messageText, item.sender === 'user' ? styles.userText : styles.botText]}>{item.text}</Text>
              </View>
            )}
            ListFooterComponent={
              <>
                {sending ? <TypingDots label={t.typing} /> : null}
                <View style={styles.supportCard} testID="support-card">
                  <Text style={styles.supportTitle}>{t.help}</Text>
                  {support?.phone || support?.email ? (
                    <View style={styles.supportRow}>
                      {support?.phone ? (
                        <TouchableOpacity style={styles.supportButton} onPress={callSupport} testID="call-support">
                          <Ionicons name="call-outline" size={16} color={colors.primary} />
                          <Text style={styles.supportButtonText}>{t.call}</Text>
                        </TouchableOpacity>
                      ) : null}
                      {support?.email ? (
                        <TouchableOpacity style={styles.supportButton} onPress={emailSupport} testID="email-support">
                          <Ionicons name="mail-outline" size={16} color={colors.primary} />
                          <Text style={styles.supportButtonText}>{t.email}</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : (
                    <Text style={styles.supportNote}>{t.notSet}</Text>
                  )}
                  <Text style={styles.disclaimer}>{t.disclaimer}</Text>
                </View>
              </>
            }
          />
        )}

        {/* Quick replies */}
        {who ? (
          <View style={styles.quickWrap}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickRow}>
              {quick.map((q) => (
                <TouchableOpacity
                  key={q}
                  style={[styles.quickChip, sending && { opacity: 0.5 }]}
                  onPress={() => send(q)}
                  disabled={sending}
                  testID="quick-reply"
                >
                  <Text style={styles.quickText}>{q}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder={t.placeholder}
            placeholderTextColor="#9ca3af"
            value={inputText}
            onChangeText={setInputText}
            maxLength={MAX_INPUT}
            editable={!!who}
            onSubmitEditing={() => send(inputText)}
            returnKeyType="send"
          />
          <TouchableOpacity
            style={[styles.sendButton, (sending || !inputText.trim()) && { opacity: 0.5 }]}
            onPress={() => send(inputText)}
            disabled={sending || !inputText.trim()}
            accessibilityLabel="Send"
            testID="send"
          >
            <Ionicons name="send" size={18} color="#ffffff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  keyboardContainer: { flex: 1 },
  messageList: { padding: 16, paddingBottom: 16 },
  bubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 14,
    marginBottom: 10,
  },
  botBubble: {
    backgroundColor: '#ffffff',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  errorBubble: { borderColor: '#fcd34d', backgroundColor: '#fffbeb' },
  userBubble: {
    backgroundColor: colors.primary,
    alignSelf: 'flex-end',
  },
  messageText: { fontSize: 14, lineHeight: 20 },
  botText: { color: '#111827' },
  userText: { color: '#ffffff' },
  typingBubble: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary, marginHorizontal: 3 },

  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  langChip: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    marginRight: 6,
    backgroundColor: '#f9fafb',
  },
  langChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  langText: { fontSize: 12, color: '#374151', fontWeight: '600' },
  langTextActive: { color: '#ffffff' },
  roleTag: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  roleText: { fontSize: 11, color: colors.primary, fontWeight: '700' },

  supportCard: {
    marginTop: 6,
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  supportTitle: { fontSize: 14, fontWeight: '700', color: '#111827', marginBottom: 10 },
  supportRow: { flexDirection: 'row', gap: 10 },
  supportButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: '#eff6ff',
  },
  supportButtonText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
  supportNote: { fontSize: 13, color: '#6b7280' },
  disclaimer: { fontSize: 11, color: '#9ca3af', marginTop: 10 },

  quickWrap: { backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#e5e7eb' },
  quickRow: { paddingHorizontal: 12, paddingVertical: 8, gap: 8 },
  quickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#eff6ff',
    borderWidth: 1,
    borderColor: '#bfdbfe',
  },
  quickText: { fontSize: 13, color: colors.primary, fontWeight: '600' },

  inputContainer: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e5e7eb',
    alignItems: 'center',
  },
  input: {
    flex: 1,
    height: 42,
    backgroundColor: '#f3f4f6',
    borderRadius: 21,
    paddingHorizontal: 16,
    fontSize: 14,
    color: '#111827',
  },
  sendButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  centerText: { fontSize: 15, color: '#374151', marginTop: 12, textAlign: 'center' },
  loginButton: { marginTop: 16, backgroundColor: colors.primary, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 10 },
  loginButtonText: { color: '#ffffff', fontWeight: '700' },
});
