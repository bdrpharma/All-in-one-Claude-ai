// AI chat assistant: talks to the `chat-assistant` Supabase Edge Function.
// The Claude API key lives only in the Edge Function's secrets; nothing secret is in the app.
//
// Chat history is stored on the device per role AND per account
// (bdr_chat_user_<id> / bdr_chat_doctor_<id>), so User and Doctor
// conversations are never mixed, and switching accounts never shows another person's chat.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { supabase } from '@/src/lib/supabase';

export type ChatRole = 'user' | 'doctor';
export type ChatLang = 'en' | 'hi' | 'mr';

export type ChatMessage = {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  at: number;
  error?: boolean; // local fallback message, not sent back to the AI as history
};

export type ChatIdentity = { role: ChatRole; id: number; mobile: string; name: string | null };

export type SupportConfig = { phone: string | null; email: string | null; aiEnabled: boolean };

const FUNCTION_NAME = 'chat-assistant';
const MAX_STORED = 60;
const MAX_SENT = 12;

const historyKey = (who: Pick<ChatIdentity, 'role' | 'id'>) => `bdr_chat_${who.role}_${who.id}`;
const langKey = (who: Pick<ChatIdentity, 'role' | 'id'>) => `bdr_chat_lang_${who.role}_${who.id}`;

/** Resolve the logged-in identity for the chat. Doctors are looked up by the id saved at login. */
export async function resolveChatIdentity(
  doctorId: string | null,
  userProfile: { id: number; mobile: string | null; name: string | null } | null
): Promise<ChatIdentity | null> {
  if (doctorId && Number.isFinite(Number(doctorId))) {
    const { data, error } = await supabase.from('doctors').select('id, name, mobile').eq('id', Number(doctorId)).maybeSingle();
    if (error || !data?.mobile) return null;
    return { role: 'doctor', id: Number(data.id), mobile: String(data.mobile), name: data.name ?? null };
  }
  if (userProfile?.id && userProfile.mobile) {
    return { role: 'user', id: Number(userProfile.id), mobile: String(userProfile.mobile), name: userProfile.name ?? null };
  }
  return null;
}

export async function loadHistory(who: ChatIdentity): Promise<ChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(historyKey(who));
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((m) => m && typeof m.text === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveHistory(who: ChatIdentity, messages: ChatMessage[]) {
  try {
    await AsyncStorage.setItem(historyKey(who), JSON.stringify(messages.slice(-MAX_STORED)));
  } catch {
    // storage full or unavailable: chat still works for this session
  }
}

export async function clearHistory(who: ChatIdentity) {
  await AsyncStorage.removeItem(historyKey(who));
}

export async function loadLanguage(who: ChatIdentity): Promise<ChatLang> {
  const v = await AsyncStorage.getItem(langKey(who)).catch(() => null);
  return v === 'hi' || v === 'mr' ? v : 'en';
}

export async function saveLanguage(who: ChatIdentity, lang: ChatLang) {
  await AsyncStorage.setItem(langKey(who), lang).catch(() => undefined);
}

let supportCache: SupportConfig | null = null;

/** Official support contacts come only from the server configuration. Null when not configured. */
export async function getSupportConfig(): Promise<SupportConfig> {
  if (supportCache) return supportCache;
  try {
    const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, { body: { action: 'config' } });
    if (error) throw error;
    supportCache = {
      phone: typeof data?.support?.phone === 'string' && data.support.phone.trim() ? data.support.phone.trim() : null,
      email: typeof data?.support?.email === 'string' && data.support.email.trim() ? data.support.email.trim() : null,
      aiEnabled: Boolean(data?.ai_enabled),
    };
    return supportCache;
  } catch {
    return { phone: null, email: null, aiEnabled: false }; // not cached: retry next time
  }
}

/**
 * Send the conversation to the assistant. Returns the reply text and whether it is a
 * fallback (assistant unavailable). Never throws.
 */
export async function askAssistant(
  who: ChatIdentity,
  language: ChatLang,
  history: ChatMessage[]
): Promise<{ reply: string | null; fallback: boolean; status?: number }> {
  const messages = history
    .filter((m) => !m.error)
    .slice(-MAX_SENT)
    .map((m) => ({ role: m.sender === 'user' ? 'user' : 'assistant', content: m.text }));

  try {
    const { data, error } = await supabase.functions.invoke(FUNCTION_NAME, {
      body: { action: 'chat', role: who.role, identity: { id: who.id, mobile: who.mobile }, language, messages },
    });

    if (error) {
      // Non-2xx: the function still returns a localized fallback reply in the body when it can.
      const ctx: any = (error as any).context;
      let body: any = null;
      try {
        body = ctx && typeof ctx.json === 'function' ? await ctx.json() : null;
      } catch {
        body = null;
      }
      return { reply: typeof body?.reply === 'string' ? body.reply : null, fallback: true, status: ctx?.status };
    }

    if (typeof data?.reply === 'string' && data.reply.trim()) {
      return { reply: data.reply.trim(), fallback: Boolean(data.fallback) };
    }
    return { reply: null, fallback: true };
  } catch {
    return { reply: null, fallback: true };
  }
}
