import { supabase } from '@/src/lib/supabase';
import type {
  FieldValue,
  FormDefinition,
  FormField,
  FormFieldType,
  FormSubmission,
  FormValues,
} from '@/src/types/form';

const FIELD_TYPES: FormFieldType[] = [
  'text', 'email', 'phone', 'number', 'date', 'textarea', 'dropdown', 'radio', 'checkbox',
];

// Accept common aliases the admin JSON might use.
const TYPE_ALIASES: Record<string, FormFieldType> = {
  select: 'dropdown',
  tel: 'phone',
  mobile: 'phone',
  multiline: 'textarea',
  long_text: 'textarea',
  string: 'text',
  boolean: 'checkbox',
};

const slug = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field';

/** Converts the forms.fields JSON (array or JSON string) into validated FormField objects. */
export function normalizeFields(raw: unknown): FormField[] {
  let list: unknown = raw;
  if (typeof list === 'string') {
    try { list = JSON.parse(list); } catch { return []; }
  }
  if (!Array.isArray(list)) return [];

  const used = new Set<string>();
  return list
    .filter((f): f is Record<string, any> => !!f && typeof f === 'object')
    .map((f, i) => {
      const rawType = String(f.type ?? 'text').toLowerCase().trim();
      const type: FormFieldType = (FIELD_TYPES as string[]).includes(rawType)
        ? (rawType as FormFieldType)
        : TYPE_ALIASES[rawType] ?? 'text';
      const label = String(f.label ?? f.name ?? `Field ${i + 1}`).trim();
      let name = slug(String(f.name ?? label));
      while (used.has(name)) name = `${name}_${i}`;
      used.add(name);
      const options = Array.isArray(f.options)
        ? f.options.map((o: any) => String(typeof o === 'object' && o ? o.label ?? o.value ?? '' : o).trim()).filter(Boolean)
        : typeof f.options === 'string'
          ? f.options.split(',').map((o: string) => o.trim()).filter(Boolean)
          : [];
      return {
        name,
        label,
        type,
        required: f.required === true || f.required === 'true',
        placeholder: f.placeholder ? String(f.placeholder) : undefined,
        options,
      };
    });
}

const isMissingFieldsColumn = (error: any) =>
  !!error && (error.code === '42703' || /fields/i.test(error.message || '') && /does not exist|could not find/i.test(error.message || ''));

const toDefinition = (row: any): FormDefinition => ({
  id: Number(row.id),
  title: row.title || 'Untitled form',
  form_type: row.form_type ?? null,
  target_audience: row.target_audience ?? null,
  status: row.status ?? null,
  created_at: row.created_at,
  fields: normalizeFields(row.fields),
});

/** Active forms for the given audience ('users' or 'doctors'), newest first. */
export async function fetchActiveForms(audience: 'users' | 'doctors' = 'users'): Promise<FormDefinition[]> {
  const run = (columns: string) =>
    supabase
      .from('forms')
      .select(columns)
      .ilike('status', 'active')
      .or(`target_audience.is.null,target_audience.eq.all,target_audience.eq.${audience}`)
      .order('created_at', { ascending: false });

  let { data, error } = await run('id, title, form_type, target_audience, status, created_at, fields');
  if (isMissingFieldsColumn(error)) {
    // forms.fields not created yet: forms still list, but have no inputs.
    ({ data, error } = await run('id, title, form_type, target_audience, status, created_at'));
  }
  if (error) throw error;
  return (data || []).map(toDefinition);
}

export async function fetchFormById(id: number): Promise<FormDefinition | null> {
  let { data, error } = await supabase.from('forms').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data ? toDefinition(data) : null;
}

export function initialValues(fields: FormField[]): FormValues {
  const values: FormValues = {};
  fields.forEach((f) => {
    values[f.name] = f.type === 'checkbox' ? (f.options?.length ? [] : false) : '';
  });
  return values;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isEmpty(v: FieldValue | undefined) {
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === 'boolean') return v === false;
  return !String(v ?? '').trim();
}

/** Returns a map of field name → error message (empty object when valid). */
export function validateForm(fields: FormField[], values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  fields.forEach((f) => {
    const v = values[f.name];
    if (isEmpty(v)) {
      if (f.required) {
        errors[f.name] = f.type === 'checkbox' && !f.options?.length
          ? 'This must be checked'
          : `${f.label} is required`;
      }
      return;
    }
    const s = String(v).trim();
    switch (f.type) {
      case 'email':
        if (!EMAIL_RE.test(s)) errors[f.name] = 'Enter a valid email address';
        break;
      case 'phone':
        if (!/^(\+?91)?[6-9]\d{9}$/.test(s.replace(/[\s-]/g, ''))) errors[f.name] = 'Enter a valid 10-digit mobile number';
        break;
      case 'number':
        if (isNaN(Number(s))) errors[f.name] = 'Enter a valid number';
        break;
      case 'date': {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
        const d = m ? new Date(`${s}T00:00:00`) : null;
        if (!m || !d || isNaN(d.getTime()) || d.getMonth() + 1 !== Number(m[2])) {
          errors[f.name] = 'Enter a valid date (YYYY-MM-DD)';
        }
        break;
      }
      case 'dropdown':
      case 'radio':
        if (f.options?.length && !f.options.includes(s)) errors[f.name] = 'Choose one of the options';
        break;
    }
  });
  return errors;
}

/** Shapes the values for form_submissions.submission_data (keys = field names). */
export function buildSubmissionData(fields: FormField[], values: FormValues) {
  const data: Record<string, any> = {};
  fields.forEach((f) => {
    const v = values[f.name];
    if (f.type === 'checkbox' && !f.options?.length) data[f.name] = v === true ? 'Yes' : 'No';
    else if (f.type === 'number' && !isEmpty(v)) data[f.name] = Number(v);
    else if (typeof v === 'string') data[f.name] = v.trim();
    else data[f.name] = v;
  });
  return data;
}

/**
 * Inserts a submission linked to the signed-in user's public.users id.
 * Insert-only: the row is not read back, because the app has no SELECT access
 * to form_submissions (RLS: "app insert pending submission").
 */
export async function submitForm(params: {
  formId: number | null;
  userId: number;
  data: Record<string, any>;
}): Promise<void> {
  const { error } = await supabase.from('form_submissions').insert([
    {
      form_id: params.formId,
      user_id: params.userId,
      status: 'pending',
      submission_data: params.data,
    },
  ]);
  if (error) throw error;
}

export type MySubmission = FormSubmission & { form_title: string };

/**
 * The user's submissions with their latest status and the form title.
 * Uses the my_form_submissions() RPC (title, status, remarks, dates only —
 * submitted answers are not returned). Falls back to the table read if the
 * RPC has not been created yet.
 */
export async function fetchMySubmissions(userId: number): Promise<MySubmission[]> {
  const rpc = await supabase.rpc('my_form_submissions', { p_user_id: userId });
  if (!rpc.error) {
    return ((rpc.data || []) as any[]).map((r) => ({
      id: Number(r.id),
      created_at: r.created_at,
      form_id: r.form_id == null ? null : Number(r.form_id),
      user_id: userId,
      doctor_id: null,
      status: r.status,
      remarks: r.remarks,
      submission_data: null,
      form_title: r.form_title || 'Application',
    }));
  }
  // PGRST202 = function not found (SQL not run yet); anything else is a real error.
  if (rpc.error.code !== 'PGRST202') throw rpc.error;

  const { data, error } = await supabase
    .from('form_submissions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw error;

  const rows = (data || []) as FormSubmission[];
  const formIds = [...new Set(rows.map((r) => r.form_id).filter((id): id is number => id != null))];
  const titles: Record<number, string> = {};
  if (formIds.length) {
    const { data: forms } = await supabase.from('forms').select('id, title').in('id', formIds);
    (forms || []).forEach((f: any) => { titles[Number(f.id)] = f.title; });
  }

  return rows.map((r) => {
    const sd = (typeof r.submission_data === 'string' ? safeParse(r.submission_data) : r.submission_data) || {};
    return {
      ...r,
      submission_data: sd,
      form_title:
        (r.form_id != null && titles[r.form_id]) ||
        sd.program_title ||
        sd.form_title ||
        'Application',
    };
  });
}

function safeParse(s: string) {
  try { return JSON.parse(s); } catch { return { value: s }; }
}

export function describeError(err: any): string {
  const msg = err?.message || String(err || 'Unknown error');
  if (err?.code === '42501' || /row-level security/i.test(msg)) {
    return 'This form is not accepting submissions right now (it may be closed or not meant for your account). Please contact support if this continues.';
  }
  if (/network|fetch/i.test(msg)) return 'Network error. Check your internet connection and try again.';
  return msg;
}
