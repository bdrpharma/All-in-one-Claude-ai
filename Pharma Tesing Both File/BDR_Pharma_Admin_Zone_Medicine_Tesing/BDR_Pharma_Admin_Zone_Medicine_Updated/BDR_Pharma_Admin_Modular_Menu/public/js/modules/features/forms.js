// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
// ==================== FORMS (Supabase table: forms) ====================
// Columns: id, created_at, title, form_type, target_audience, status, created_by
var formSearchQuery = '';
const FORM_TYPE_OPTIONS = ['Program Enquiry', 'Patient Support', 'Feedback', 'Medicine Request', 'Registration', 'Survey', 'Other'];

function renderForms(container) {
  const searchHtml = renderSearchBar('Search forms by title, type or audience...', 'handleFormSearch');
  container.innerHTML = `
    <div class="animate-in space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row gap-3 flex-1">${searchHtml}</div>
        <button onclick="showAddFormModal()" class="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg shadow-pharma-500/20">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg>
          Create Form
        </button>
      </div>
      <div id="formsTable" class="bg-white rounded-2xl border border-admin-200 overflow-hidden">
        ${renderFormsTable(getFilteredForms())}
      </div>
    </div>
  `;
}

function getFilteredForms() {
  return filterData(appState.forms || [], formSearchQuery, ['title', 'form_type', 'target_audience', 'created_by']);
}

function renderFormsTable(forms) {
  if (!forms.length) return renderEmptyState('No forms found');
  return `
    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-admin-100 bg-admin-50">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Form</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Type</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Audience</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Submissions</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Status</th>
            <th class="text-right px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-admin-100">
          ${forms.map(f => {
            const id = Number(f.id);
            return `
            <tr class="table-row-hover transition">
              <td class="px-5 py-4">
                <p class="text-sm font-semibold text-admin-900">${escapeHtml(f.title || 'Untitled form')}</p>
                <p class="text-xs text-admin-400">${formatDate(f.created_at)}${f.created_by ? ' · ' + escapeHtml(f.created_by) : ''}</p>
              </td>
              <td class="px-5 py-4 text-sm text-admin-600">${escapeHtml(f.form_type || '-')}<p class="text-xs text-admin-400">${parseFormFields(f.fields).length} field(s)</p></td>
              <td class="px-5 py-4 text-sm text-admin-700 capitalize">${escapeHtml(f.target_audience || 'all')}</td>
              <td class="px-5 py-4">
                <span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-pharma-50 text-pharma-600">${f.submissions_count || 0}</span>
              </td>
              <td class="px-5 py-4">${getStatusBadge(f.is_active ? 'active' : 'inactive')}</td>
              <td class="px-5 py-4 text-right">
                <div class="flex items-center justify-end gap-2">
                  <button onclick="viewFormSubmissions(${id})" class="p-2 rounded-lg bg-pharma-50 text-pharma-600 hover:bg-pharma-100 transition" title="View Submissions"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"/></svg></button>
                  <button onclick="editForm(${id})" class="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition" title="Edit"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg></button>
                  <button onclick="deleteForm(${id})" class="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition" title="Delete"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function handleFormSearch(query) {
  formSearchQuery = query;
  document.getElementById('formsTable').innerHTML = renderFormsTable(getFilteredForms());
}

// ==================== FIELD BUILDER ====================
// forms.fields (jsonb) = [{ name, label, type, required, placeholder, options[] }]
// The mobile app renders these fields dynamically (Temp-bdr-profile-main: src/services/formService.ts).
const FORM_FIELD_TYPES = [
  { value: 'text', label: 'Text' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'textarea', label: 'Textarea' },
  { value: 'dropdown', label: 'Dropdown' },
  { value: 'radio', label: 'Radio' },
  { value: 'checkbox', label: 'Checkbox' }
];
const OPTION_TYPES = ['dropdown', 'radio', 'checkbox'];
let formBuilderFields = [];

function parseFormFields(raw) {
  let list = raw;
  if (typeof list === 'string') { try { list = JSON.parse(list); } catch { list = []; } }
  return Array.isArray(list) ? list.filter(f => f && typeof f === 'object').map(f => ({
    name: f.name || '',
    label: f.label || f.name || '',
    type: FORM_FIELD_TYPES.some(t => t.value === f.type) ? f.type : 'text',
    required: !!f.required,
    placeholder: f.placeholder || '',
    options: Array.isArray(f.options) ? f.options.map(String) : []
  })) : [];
}

function fieldSlug(label) {
  return String(label || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'field';
}

function renderFieldBuilder() {
  const el = document.getElementById('formFieldBuilder');
  if (!el) return;
  const cls = 'w-full px-2 py-1.5 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400';
  el.innerHTML = formBuilderFields.length ? formBuilderFields.map((f, i) => `
    <div class="border border-admin-200 rounded-xl p-3 space-y-2 bg-admin-50">
      <div class="flex items-center justify-between">
        <span class="text-xs font-semibold text-admin-500">Field ${i + 1}</span>
        <div class="flex gap-1">
          <button type="button" onclick="fbMove(${i}, -1)" ${i === 0 ? 'disabled' : ''} class="px-2 py-0.5 rounded bg-white border border-admin-200 text-xs disabled:opacity-40" title="Move up">↑</button>
          <button type="button" onclick="fbMove(${i}, 1)" ${i === formBuilderFields.length - 1 ? 'disabled' : ''} class="px-2 py-0.5 rounded bg-white border border-admin-200 text-xs disabled:opacity-40" title="Move down">↓</button>
          <button type="button" onclick="fbRemove(${i})" class="px-2 py-0.5 rounded bg-red-50 text-red-600 text-xs" title="Remove">Remove</button>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2">
        <input value="${escapeHtml(f.label)}" oninput="fbSet(${i}, 'label', this.value)" placeholder="Label (e.g. Full Name)" class="${cls}">
        <select onchange="fbSet(${i}, 'type', this.value, true)" class="${cls}">
          ${FORM_FIELD_TYPES.map(t => `<option value="${t.value}" ${f.type === t.value ? 'selected' : ''}>${t.label}</option>`).join('')}
        </select>
      </div>
      ${OPTION_TYPES.includes(f.type) ? `<input value="${escapeHtml(f.options.join(', '))}" oninput="fbSet(${i}, 'options', this.value)" placeholder="${f.type === 'checkbox' ? 'Options, comma separated (leave empty for a single yes/no box)' : 'Options, comma separated (e.g. Mumbai, Pune)'}" class="${cls}">`
        : `<input value="${escapeHtml(f.placeholder)}" oninput="fbSet(${i}, 'placeholder', this.value)" placeholder="Placeholder (optional)" class="${cls}">`}
      <label class="inline-flex items-center gap-2 text-xs text-admin-700"><input type="checkbox" ${f.required ? 'checked' : ''} onchange="fbSet(${i}, 'required', this.checked)" class="w-4 h-4"> Required</label>
    </div>`).join('')
    : '<p class="text-xs text-admin-400 text-center py-3 border border-dashed border-admin-200 rounded-xl">No fields yet. Add the inputs users should fill in.</p>';
}

function initFieldBuilder(fields) {
  formBuilderFields = parseFormFields(fields);
  renderFieldBuilder();
}

function fbAdd() {
  formBuilderFields.push({ name: '', label: '', type: 'text', required: false, placeholder: '', options: [] });
  renderFieldBuilder();
}
function fbRemove(i) { formBuilderFields.splice(i, 1); renderFieldBuilder(); }
function fbMove(i, dir) {
  const j = i + dir;
  if (j < 0 || j >= formBuilderFields.length) return;
  [formBuilderFields[i], formBuilderFields[j]] = [formBuilderFields[j], formBuilderFields[i]];
  renderFieldBuilder();
}
function fbSet(i, key, value, rerender = false) {
  const f = formBuilderFields[i];
  if (!f) return;
  if (key === 'options') f.options = String(value).split(',').map(o => o.trim()).filter(Boolean);
  else f[key] = value;
  if (rerender) renderFieldBuilder();
}

// Validates the builder and returns the JSON to store, or an error string.
function collectBuilderFields() {
  const used = new Set();
  const out = [];
  for (let i = 0; i < formBuilderFields.length; i++) {
    const f = formBuilderFields[i];
    const label = String(f.label || '').trim();
    if (!label) return `Field ${i + 1}: label is required`;
    if ((f.type === 'dropdown' || f.type === 'radio') && !f.options.length) return `"${label}": add at least one option`;
    let name = f.name || fieldSlug(label); // keep existing names so old submissions still match
    while (used.has(name)) name = `${name}_${i + 1}`;
    used.add(name);
    const field = { name, label, type: f.type, required: !!f.required };
    if (OPTION_TYPES.includes(f.type)) field.options = f.options;
    else if (String(f.placeholder || '').trim()) field.placeholder = String(f.placeholder).trim();
    out.push(field);
  }
  return out;
}

function fieldsColumnHint(res) {
  const msg = res?.error?.message || '';
  if (/fields/i.test(msg) && (res.error.code === 'PGRST204' || /column/i.test(msg))) {
    showToast('The forms.fields column is missing. Run supabase/sql/forms_fields_column.sql in Supabase, then try again.', 'error');
  }
}

function formFormFields(f = {}) {
  const types = [...new Set([...FORM_TYPE_OPTIONS, ...(appState.forms || []).map(x => x.form_type).filter(Boolean)])];
  return `
    ${formInput('Form Title', 'title', f.title || '', { required: true })}
    <div class="grid grid-cols-2 gap-4">
      <div>
        <label class="block text-sm font-medium text-admin-700 mb-1">Form Type</label>
        <input name="form_type" list="formTypeOptions" value="${escapeHtml(f.form_type || '')}" class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        <datalist id="formTypeOptions">${types.map(t => `<option value="${escapeHtml(t)}"></option>`).join('')}</datalist>
      </div>
      ${formSelect('Target Audience', 'target_audience', AUDIENCE_OPTIONS, f.target_audience || 'all')}
    </div>
    ${formSelect('Status', 'status', ACTIVE_OPTIONS, f.status === 'inactive' ? 'inactive' : 'active')}
    <div class="border-t border-admin-100 pt-4">
      <div class="flex items-center justify-between mb-2">
        <label class="text-sm font-semibold text-admin-700">Form Fields</label>
        <button type="button" onclick="fbAdd()" class="px-3 py-1 rounded-lg bg-pharma-50 text-pharma-700 text-xs font-semibold">+ Add Field</button>
      </div>
      <div id="formFieldBuilder" class="space-y-2"></div>
    </div>
  `;
}

function getFormPayload(form) {
  const fd = new FormData(form);
  const fields = collectBuilderFields();
  if (typeof fields === 'string') return fields;
  return {
    title: fdText(fd, 'title'),
    form_type: fdText(fd, 'form_type'),
    target_audience: fdText(fd, 'target_audience') || 'all',
    status: fdText(fd, 'status') || 'active',
    fields
  };
}

function showAddFormModal() {
  showModal('Create New Form', `
    <form onsubmit="handleAddForm(event)" class="space-y-4">
      ${formFormFields()}
      ${formActions('Create Form')}
    </form>
  `);
  initFieldBuilder([]);
}

async function handleAddForm(e) {
  e.preventDefault();
  const payload = getFormPayload(e.target);
  if (typeof payload === 'string') { showToast(payload, 'error'); return; }
  if (!payload.title) { showToast('Form title is required', 'error'); return; }
  payload.created_by = currentUser?.email || currentUser?.name || 'admin';
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true);
  const res = await dbInsert('forms', payload, 'form');
  setButtonLoading(btn, false);
  if (!res.ok) { fieldsColumnHint(res); return; }
  appState.forms.unshift(res.data);
  decorateFormsAndSubmissions();
  writeAuditLog('Form CREATED', 'forms', res.data.id);
  closeModal();
  showToast('Form created successfully');
  renderForms(document.getElementById('contentArea'));
}

function editForm(id) {
  const f = (appState.forms || []).find(frm => String(frm.id) === String(id));
  if (!f) return;
  showModal('Edit Form', `
    <form onsubmit="handleEditForm(event, ${Number(id)})" class="space-y-4">
      ${formFormFields(f)}
      ${formActions('Save Changes')}
    </form>
  `);
  initFieldBuilder(f.fields);
}

async function handleEditForm(e, id) {
  e.preventDefault();
  const payload = getFormPayload(e.target);
  if (typeof payload === 'string') { showToast(payload, 'error'); return; }
  if (!payload.title) { showToast('Form title is required', 'error'); return; }
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true);
  const res = await dbUpdate('forms', id, payload, 'form');
  setButtonLoading(btn, false);
  if (!res.ok) { fieldsColumnHint(res); return; }
  appState.forms = appState.forms.map(f => String(f.id) === String(id) ? res.data : f);
  decorateFormsAndSubmissions();
  writeAuditLog('Form UPDATED', 'forms', id);
  closeModal();
  showToast('Form updated successfully');
  renderForms(document.getElementById('contentArea'));
}

function deleteForm(id) {
  const f = (appState.forms || []).find(frm => String(frm.id) === String(id));
  if (!f) return;
  const count = f.submissions_count || 0;
  showConfirmDialog('Delete Form',
    count ? `"${f.title}" has ${count} submission(s). Deleting it may fail if submissions are linked, or remove them if the database cascades. Set the form to Inactive instead to keep history. Continue?` : `Delete "${f.title}"?`,
    async () => {
      const res = await dbDelete('forms', id, 'form');
      if (!res.ok) return;
      appState.forms = appState.forms.filter(frm => String(frm.id) !== String(id));
      writeAuditLog('Form DELETED', 'forms', id);
      showToast('Form deleted', 'warning');
      // Reload so cascaded submission deletes are reflected.
      if (count) loadRealData({ silent: true });
      else renderForms(document.getElementById('contentArea'));
    });
}

function viewFormSubmissions(formId) {
  submissionFormFilter = String(formId);
  navigateTo('submissions');
}
