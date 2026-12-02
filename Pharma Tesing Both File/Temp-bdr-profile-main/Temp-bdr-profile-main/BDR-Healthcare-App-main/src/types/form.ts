// Shapes shared with the Admin Panel (backend is the source of truth).
//
// public.forms
//   id bigint, created_at, title, form_type, target_audience ('all'|'users'|'doctors'|'chemists'),
//   status ('active'|'inactive'), created_by, fields jsonb (array of FormField)
//
// public.form_submissions
//   id bigint, created_at, form_id bigint, user_id bigint (public.users.id), doctor_id bigint,
//   status ('pending'|'reviewed'|'approved'|'rejected'), remarks text, submission_data json

export type FormFieldType =
  | 'text'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'textarea'
  | 'dropdown'
  | 'radio'
  | 'checkbox';

export interface FormField {
  name: string; // key used inside submission_data
  label: string;
  type: FormFieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[]; // dropdown / radio / checkbox (checkbox without options = single yes/no)
}

export interface FormDefinition {
  id: number;
  title: string;
  form_type: string | null;
  target_audience: string | null;
  status: string | null;
  created_at: string;
  fields: FormField[];
}

export type FieldValue = string | boolean | string[];
export type FormValues = Record<string, FieldValue>;

export interface FormSubmission {
  id: number;
  created_at: string;
  form_id: number | null;
  user_id: number | null;
  doctor_id: number | null;
  status: string | null;
  remarks: string | null;
  submission_data: Record<string, any> | null;
}
