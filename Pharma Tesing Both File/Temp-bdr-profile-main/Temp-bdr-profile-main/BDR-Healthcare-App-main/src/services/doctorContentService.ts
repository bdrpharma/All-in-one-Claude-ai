// Live content for the doctor dashboard (guidelines, learning resources, notifications).
import { supabase } from '@/src/lib/supabase';

const lc = (v: unknown) => String(v ?? '').trim().toLowerCase();
const FOR_DOCTORS = new Set(['', 'doctors', 'doctor', 'hcp', 'both', 'all']);
const PUBLISHED = new Set(['', 'published', 'active']);
const SENT = new Set(['', 'sent', 'published', 'active']);

export type DoctorUpdate = {
  key: string;
  kind: 'guideline' | 'resource' | 'notification';
  title: string;
  subtitle: string;
  date: string | null;
  isNew: boolean;
};

const WEEK = 7 * 24 * 3600 * 1000;
const isRecent = (d?: string | null) => !!d && Date.now() - new Date(d).getTime() < WEEK;

/** Newest items for doctors across guidelines, learning resources and notifications. */
export async function fetchDoctorUpdates(limit = 4): Promise<{ updates: DoctorUpdate[]; newNotifications: number }> {
  const [g, r, n] = await Promise.all([
    supabase.from('guidelines').select('id,title,summary,status,target_audience,published_at,created_at').order('id', { ascending: false }).limit(20),
    supabase.from('learning_resources').select('id,title,summary,resource_type,status,target_audience,published_at,created_at').order('id', { ascending: false }).limit(20),
    supabase.from('notifications').select('id,title,message,status,target_audience,sent_at,created_at').order('id', { ascending: false }).limit(30),
  ]);

  const out: DoctorUpdate[] = [];
  (g.data || [])
    .filter((x: any) => PUBLISHED.has(lc(x.status)) && FOR_DOCTORS.has(lc(x.target_audience)))
    .forEach((x: any) => {
      const date = x.published_at || x.created_at;
      out.push({ key: `g${x.id}`, kind: 'guideline', title: x.title || 'Clinical Guideline', subtitle: date ? `Published on ${fmt(date)}` : x.summary || '', date, isNew: isRecent(date) });
    });
  (r.data || [])
    .filter((x: any) => PUBLISHED.has(lc(x.status)) && FOR_DOCTORS.has(lc(x.target_audience)))
    .forEach((x: any) => {
      const date = x.published_at || x.created_at;
      out.push({ key: `r${x.id}`, kind: 'resource', title: x.title || 'Learning Resource', subtitle: x.summary || 'New in the Learning Centre', date, isNew: isRecent(date) });
    });
  const notes = (n.data || []).filter((x: any) => SENT.has(lc(x.status)) && FOR_DOCTORS.has(lc(x.target_audience)));
  notes.forEach((x: any) => {
    const date = x.sent_at || x.created_at;
    out.push({ key: `n${x.id}`, kind: 'notification', title: x.title || 'Notification', subtitle: x.message || '', date, isNew: isRecent(date) });
  });

  out.sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime());
  return { updates: out.slice(0, limit), newNotifications: notes.filter((x: any) => isRecent(x.sent_at || x.created_at)).length };
}

export async function fetchZoneName(zoneId?: number | string | null): Promise<string> {
  const id = Number(zoneId);
  if (!Number.isFinite(id) || id <= 0) return '';
  const { data } = await supabase.from('zones').select('zone_name').eq('id', id).maybeSingle();
  return data?.zone_name || '';
}

function fmt(d: string) {
  const x = new Date(d);
  return Number.isNaN(x.getTime()) ? '' : x.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}
