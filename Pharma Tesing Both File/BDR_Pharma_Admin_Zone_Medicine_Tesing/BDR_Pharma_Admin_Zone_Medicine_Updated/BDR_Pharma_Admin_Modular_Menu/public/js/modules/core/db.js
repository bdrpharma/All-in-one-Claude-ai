// ==================== SHARED DATABASE HELPERS ====================
// Classic script (loaded after state.js). Provides safe HTML escaping, a guarded
// Supabase call wrapper with toast feedback, button loading states and generic
// CRUD helpers used by every admin module.

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

// Normalise any status value coming from the database to lowercase text.
function normalizeStatus(value, fallback = 'inactive') {
  const s = String(value ?? '').trim().toLowerCase();
  return s || fallback;
}

function isActiveStatus(value) {
  return ['active', 'approved', 'verified', 'published'].includes(normalizeStatus(value, ''));
}

// Blocks writes when no admin session is present.
function requireAdmin() {
  if (!currentUser || currentUser.role !== 'admin') {
    showToast('Admin session required. Please sign in again.', 'error');
    return false;
  }
  if (!sbClient) {
    showToast('Supabase is not connected', 'error');
    return false;
  }
  return true;
}

function setButtonLoading(button, loading, loadingText = 'Saving...') {
  if (!button) return;
  if (loading) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.classList.add('opacity-60', 'cursor-not-allowed');
    button.textContent = loadingText;
  } else {
    button.disabled = false;
    button.classList.remove('opacity-60', 'cursor-not-allowed');
    if (button.dataset.originalText) button.textContent = button.dataset.originalText;
  }
}

// Turns Supabase/PostgREST errors into a readable message.
function describeDbError(error) {
  if (!error) return 'Unknown error';
  const msg = error.message || String(error);
  if (error.code === '42501' || /row-level security/i.test(msg)) {
    return 'Permission denied by database security policy (RLS). Sign in with a Supabase admin account.';
  }
  if (error.code === '23503') return 'This record is referenced by other data and cannot be changed/deleted.';
  if (error.code === '23505') return 'A record with the same unique value already exists.';
  if (error.code === 'PGRST204' || error.code === '42703') return 'Database column mismatch: ' + msg;
  return msg;
}

/**
 * Runs a Supabase query builder and returns rows, showing an error toast on failure.
 * When `expectRows` is true an empty result is treated as an RLS block (the usual
 * cause of silent update/delete no-ops with the anon key).
 */
async function runDb(builderFn, { errorPrefix = 'Operation failed', expectRows = false } = {}) {
  try {
    const { data, error } = await builderFn(sbClient);
    if (error) throw error;
    if (expectRows && (!data || (Array.isArray(data) && data.length === 0))) {
      throw { message: 'No rows were changed. The record may not exist or the database security policy (RLS) blocked the change.' };
    }
    return { data, ok: true };
  } catch (error) {
    console.error(errorPrefix, error);
    showToast(`${errorPrefix}: ${describeDbError(error)}`, 'error');
    return { data: null, ok: false, error };
  }
}

// Generic insert / update / delete helpers. All return { ok, data }.
async function dbInsert(table, payload, label) {
  if (!requireAdmin()) return { ok: false };
  return runDb(sb => sb.from(table).insert([payload]).select().single(), { errorPrefix: `Failed to create ${label}` });
}

async function dbUpdate(table, id, payload, label) {
  if (!requireAdmin()) return { ok: false };
  const res = await runDb(sb => sb.from(table).update(payload).eq('id', id).select(), { errorPrefix: `Failed to update ${label}`, expectRows: true });
  if (res.ok) res.data = res.data[0];
  return res;
}

async function dbDelete(table, id, label) {
  if (!requireAdmin()) return { ok: false };
  return runDb(sb => sb.from(table).delete().eq('id', id).select(), { errorPrefix: `Failed to delete ${label}`, expectRows: true });
}

// Best-effort audit trail. Never blocks the main action.
let auditLogDisabled = false; // set after the first permission refusal to avoid repeated failing calls
async function writeAuditLog(action, entity, entityId) {
  if (!sbClient || auditLogDisabled) return;
  try {
    // audit_logs columns: id, created_at, action, performed_by, remarks
    const { error } = await sbClient.from('audit_logs').insert([{
      action,
      performed_by: currentUser?.email || currentUser?.name || 'admin',
      remarks: `${entity}#${entityId}`
    }]);
    if (error) {
      console.warn('Audit log not written:', error.message);
      if (error.code === '42501' || /security|permission|jwt|api key/i.test(error.message || '')) auditLogDisabled = true;
    }
  } catch (e) {
    console.warn('Audit log not written:', e);
  }
}

// Re-render the current section after a mutation.
function rerenderCurrent() {
  if (typeof renderSection === 'function') renderSection(currentSection);
}

// Standard label/input markup reused by the new module forms.
function formInput(label, name, value = '', opts = {}) {
  const { type = 'text', required = false, placeholder = '', textarea = false, rows = 3 } = opts;
  const cls = 'w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400';
  const field = textarea
    ? `<textarea name="${name}" rows="${rows}" ${required ? 'required' : ''} placeholder="${escapeHtml(placeholder)}" class="${cls}">${escapeHtml(value)}</textarea>`
    : `<input type="${type}" name="${name}" value="${escapeHtml(value)}" ${required ? 'required' : ''} placeholder="${escapeHtml(placeholder)}" class="${cls}">`;
  return `<div><label class="block text-sm font-medium text-admin-700 mb-1">${label}${required ? ' *' : ''}</label>${field}</div>`;
}

function formSelect(label, name, options, selected = '') {
  const cls = 'w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400';
  return `<div><label class="block text-sm font-medium text-admin-700 mb-1">${label}</label><select name="${name}" class="${cls}">${options.map(o => {
    const value = typeof o === 'object' ? o.value : o;
    const text = typeof o === 'object' ? o.label : o;
    return `<option value="${escapeHtml(value)}" ${String(selected) === String(value) ? 'selected' : ''}>${escapeHtml(text)}</option>`;
  }).join('')}</select></div>`;
}

function formActions(submitText) {
  return `<div class="flex justify-end gap-3 pt-2">
    <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-lg text-sm font-medium text-admin-600 hover:bg-admin-100 transition">Cancel</button>
    <button type="submit" class="btn-primary px-4 py-2 rounded-lg text-sm font-medium text-white">${submitText}</button>
  </div>`;
}

// Read a FormData field as trimmed text or null.
function fdText(fd, name) {
  const v = String(fd.get(name) ?? '').trim();
  return v === '' ? null : v;
}

const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'users', label: 'Users' },
  { value: 'doctors', label: 'Doctors' },
  { value: 'chemists', label: 'Chemists' }
];
const ACTIVE_OPTIONS = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' }
];

// ==================== GENERIC CRUD SCREEN ====================
// Used by FAQ, Notifications and Learning Resources. Config:
//  key        appState key holding the rows
//  table      Supabase table
//  label      singular label ("FAQ")
//  addText    button text
//  searchFields  fields used by the search box
//  statusOptions [{value,label}] for the status filter
//  columns    [{ label, align, render(row) }]
//  formFields(row) -> html,  payload(FormData, row) -> object|string(error)
//  rowActions(row) -> extra html (optional)
const crudModules = {};

function registerCrudModule(cfg) {
  crudModules[cfg.key] = { search: '', status: 'all', ...cfg };
}

function renderCrudModule(key, container) {
  const m = crudModules[key];
  const statusSelect = m.statusOptions ? `<select onchange="crudSetStatus('${key}', this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm">
      <option value="all">All Status</option>
      ${m.statusOptions.map(o => `<option value="${o.value}" ${m.status === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}
    </select>` : '';
  container.innerHTML = `
    <div class="animate-in space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row gap-3 flex-1">${renderSearchBar(m.searchPlaceholder || 'Search...', `(q => crudSetSearch('${key}', q))`, statusSelect)}</div>
        <button onclick="crudShowForm('${key}')" class="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg shadow-pharma-500/20">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg>
          ${m.addText}
        </button>
      </div>
      <div id="crudTable-${key}" class="bg-white rounded-2xl border border-admin-200 overflow-hidden">${crudTableHtml(key)}</div>
    </div>`;
}

function crudRows(key) {
  const m = crudModules[key];
  let rows = appState[key] || [];
  if (m.status !== 'all') rows = rows.filter(r => normalizeStatus(r.status, m.defaultStatus || 'active') === m.status);
  if (m.search) rows = filterData(rows, m.search, m.searchFields);
  return rows;
}

function crudTableHtml(key) {
  const m = crudModules[key];
  const rows = crudRows(key);
  if (!rows.length) return renderEmptyState(`No ${m.labelPlural || m.label + 's'} found`);
  return `<div class="overflow-x-auto"><table class="w-full"><thead><tr class="border-b border-admin-100 bg-admin-50">
    ${m.columns.map(c => `<th class="text-${c.align || 'left'} px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">${c.label}</th>`).join('')}
    <th class="text-right px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Actions</th>
  </tr></thead><tbody class="divide-y divide-admin-100">
    ${rows.map(r => `<tr class="table-row-hover transition">
      ${m.columns.map(c => `<td class="px-5 py-4 text-sm text-admin-700 text-${c.align || 'left'}">${c.render(r)}</td>`).join('')}
      <td class="px-5 py-4 text-right"><div class="flex items-center justify-end gap-2">
        ${m.rowActions ? m.rowActions(r) : ''}
        <button onclick="crudShowForm('${key}', ${Number(r.id)})" class="px-2 py-1 rounded-lg bg-blue-50 text-blue-600 text-xs">Edit</button>
        <button onclick="crudDelete('${key}', ${Number(r.id)})" class="px-2 py-1 rounded-lg bg-red-50 text-red-600 text-xs">Delete</button>
      </div></td>
    </tr>`).join('')}
  </tbody></table></div>`;
}

function crudRefresh(key) {
  const el = document.getElementById(`crudTable-${key}`);
  if (el) el.innerHTML = crudTableHtml(key);
}
function crudSetSearch(key, q) { crudModules[key].search = q; crudRefresh(key); }
function crudSetStatus(key, v) { crudModules[key].status = v; crudRefresh(key); }

function crudShowForm(key, id) {
  const m = crudModules[key];
  const row = id != null ? (appState[key] || []).find(r => String(r.id) === String(id)) : null;
  if (id != null && !row) { showToast(`${m.label} not found`, 'error'); return; }
  showModal(row ? `Edit ${m.label}` : m.addText, `
    <form onsubmit="crudSubmit(event, '${key}', ${row ? Number(row.id) : 'null'})" class="space-y-4">
      ${m.formFields(row || {})}
      ${formActions(row ? 'Save Changes' : m.addText)}
    </form>`);
}

async function crudSubmit(e, key, id) {
  e.preventDefault();
  const m = crudModules[key];
  const row = id != null ? (appState[key] || []).find(r => String(r.id) === String(id)) : null;
  const payload = m.payload(new FormData(e.target), row);
  if (typeof payload === 'string') { showToast(payload, 'error'); return; }
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true);
  const res = id != null ? await dbUpdate(m.table, id, payload, m.label) : await dbInsert(m.table, payload, m.label);
  setButtonLoading(btn, false);
  if (!res.ok) return;
  appState[key] = id != null
    ? (appState[key] || []).map(r => String(r.id) === String(id) ? res.data : r)
    : [res.data, ...(appState[key] || [])];
  if (m.sort) appState[key].sort(m.sort);
  writeAuditLog(`${m.label} ${id != null ? 'UPDATED' : 'CREATED'}`, m.table, res.data.id);
  closeModal();
  showToast(`${m.label} ${id != null ? 'updated' : 'created'} successfully`);
  renderSection(currentSection);
}

function crudDelete(key, id) {
  const m = crudModules[key];
  const row = (appState[key] || []).find(r => String(r.id) === String(id));
  if (!row) return;
  showConfirmDialog(`Delete ${m.label}`, `Delete "${m.titleOf(row)}"? This cannot be undone.`, async () => {
    const res = await dbDelete(m.table, id, m.label);
    if (!res.ok) return;
    appState[key] = (appState[key] || []).filter(r => String(r.id) !== String(id));
    writeAuditLog(`${m.label} DELETED`, m.table, id);
    showToast(`${m.label} deleted`, 'warning');
    renderSection(currentSection);
  });
}

// Quick status update used by row actions (e.g. "Mark as sent").
async function crudPatch(key, id, patch, successMsg) {
  const m = crudModules[key];
  const res = await dbUpdate(m.table, id, patch, m.label);
  if (!res.ok) return;
  appState[key] = (appState[key] || []).map(r => String(r.id) === String(id) ? res.data : r);
  writeAuditLog(`${m.label} ${String(patch.status || 'UPDATED').toUpperCase()}`, m.table, id);
  showToast(successMsg || `${m.label} updated`);
  renderSection(currentSection);
}
