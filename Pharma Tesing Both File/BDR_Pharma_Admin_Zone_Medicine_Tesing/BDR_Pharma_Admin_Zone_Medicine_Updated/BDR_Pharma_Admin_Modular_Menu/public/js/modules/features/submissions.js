// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
// ==================== SUBMISSIONS (Supabase table: form_submissions) ====================
// Columns: id, created_at, form_id, user_id, doctor_id, status, remarks, submission_data (json)
// Display fields (form_title, submitted_by, email, data) are derived in decorateFormsAndSubmissions().
var submissionFormFilter = 'all';
var submissionStatusFilter = 'all';
var submissionSearchQuery = '';
const SUBMISSION_STATUSES = ['pending', 'reviewed', 'approved', 'rejected'];

function renderSubmissions(container) {
  const forms = appState.forms || [];
  const searchHtml = renderSearchBar('Search submissions by form or submitter...', 'handleSubmissionSearch',
    `<select onchange="handleSubmissionFormFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm">
      <option value="all">All Forms</option>
      ${forms.map(f => `<option value="${Number(f.id)}" ${submissionFormFilter === String(f.id) ? 'selected' : ''}>${escapeHtml(f.title || 'Form #' + f.id)}</option>`).join('')}
    </select>
    <select onchange="handleSubmissionStatusFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm">
      <option value="all">All Status</option>
      ${SUBMISSION_STATUSES.map(s => `<option value="${s}" ${submissionStatusFilter === s ? 'selected' : ''}>${s.charAt(0).toUpperCase() + s.slice(1)}</option>`).join('')}
    </select>`);
  container.innerHTML = `
    <div class="animate-in space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        ${searchHtml}
      </div>
      <div id="submissionsTable" class="bg-white rounded-2xl border border-admin-200 overflow-hidden">
        ${renderSubmissionsTable(getFilteredSubmissions())}
      </div>
    </div>
  `;
}

function getFilteredSubmissions() {
  let list = appState.submissions || [];
  if (submissionFormFilter !== 'all') list = list.filter(s => String(s.form_id) === submissionFormFilter);
  if (submissionStatusFilter !== 'all') list = list.filter(s => s.status === submissionStatusFilter);
  if (submissionSearchQuery) list = filterData(list, submissionSearchQuery, ['form_title', 'submitted_by', 'email', 'remarks']);
  return list;
}

// Maps submission_data keys to the form's field labels (falls back to the key).
function submissionLabel(formId, key) {
  const form = (appState.forms || []).find(f => String(f.id) === String(formId));
  const field = form && typeof parseFormFields === 'function' ? parseFormFields(form.fields).find(x => x.name === key) : null;
  return field ? field.label : key.replace(/_/g, ' ');
}

function submissionPreview(data, formId) {
  const entries = Object.entries(data || {});
  if (!entries.length) return '-';
  return entries.slice(0, 3).map(([k, v]) => `${submissionLabel(formId, k)}: ${Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ');
}

function renderSubmissionsTable(submissions) {
  if (!submissions.length) return renderEmptyState('No submissions yet');
  return `
    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-admin-100 bg-admin-50">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Form</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Submitted By</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Email</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Data Preview</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Date</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Status</th>
            <th class="text-right px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-admin-100">
          ${submissions.map(s => {
            const id = Number(s.id);
            return `
            <tr class="table-row-hover transition">
              <td class="px-5 py-4">
                <p class="text-sm font-semibold text-admin-900">${escapeHtml(s.form_title)}</p>
              </td>
              <td class="px-5 py-4 text-sm text-admin-700">${escapeHtml(s.submitted_by)}<p class="text-xs text-admin-400">${escapeHtml(s.submitter_type)}</p></td>
              <td class="px-5 py-4 text-sm text-admin-500">${escapeHtml(s.email)}</td>
              <td class="px-5 py-4 text-sm text-admin-600 max-w-[220px] truncate">${escapeHtml(submissionPreview(s.data, s.form_id))}</td>
              <td class="px-5 py-4 text-sm text-admin-500">${formatDate(s.created_at)}</td>
              <td class="px-5 py-4">${getStatusBadge(s.status)}</td>
              <td class="px-5 py-4 text-right">
                <div class="flex items-center justify-end gap-2">
                  <button onclick="viewSubmissionDetails(${id})" title="View / Review" class="p-2 rounded-lg bg-admin-50 text-admin-500 hover:bg-admin-100 transition">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                  </button>
                  <button onclick="deleteSubmission(${id})" title="Delete" class="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
                  </button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function refreshSubmissionsTable() {
  const el = document.getElementById('submissionsTable');
  if (el) el.innerHTML = renderSubmissionsTable(getFilteredSubmissions());
}

function handleSubmissionSearch(query) { submissionSearchQuery = query; refreshSubmissionsTable(); }
function handleSubmissionFormFilter(v) { submissionFormFilter = v; refreshSubmissionsTable(); }
function handleSubmissionStatusFilter(v) { submissionStatusFilter = v; refreshSubmissionsTable(); }

function viewSubmissionDetails(id) {
  const s = (appState.submissions || []).find(sub => String(sub.id) === String(id));
  if (!s) return;
  const rows = Object.entries(s.data || {});
  showModal('Submission Details', `
    <div class="space-y-4">
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div><span class="text-admin-400">Form:</span> <span class="text-admin-700 font-medium">${escapeHtml(s.form_title)}</span></div>
        <div><span class="text-admin-400">Submitted:</span> <span class="text-admin-700">${formatDate(s.created_at)}</span></div>
        <div><span class="text-admin-400">By:</span> <span class="text-admin-700">${escapeHtml(s.submitted_by)} (${escapeHtml(s.submitter_type)})</span></div>
        <div><span class="text-admin-400">Contact:</span> <span class="text-admin-700">${escapeHtml(s.email)}</span></div>
        <div><span class="text-admin-400">Status:</span> ${getStatusBadge(s.status)}</div>
      </div>
      <div class="border-t border-admin-100 pt-4">
        <h4 class="text-sm font-semibold text-admin-700 mb-3">Submitted Data</h4>
        ${rows.length ? `<div class="bg-admin-50 rounded-xl divide-y divide-admin-100">${rows.map(([k, v]) => `
          <div class="grid grid-cols-3 gap-3 px-4 py-2 text-sm"><span class="text-admin-400 capitalize">${escapeHtml(submissionLabel(s.form_id, k))}</span><span class="col-span-2 text-admin-700 break-words">${escapeHtml(Array.isArray(v) ? v.join(', ') : typeof v === 'object' && v !== null ? JSON.stringify(v) : v)}</span></div>`).join('')}</div>`
          : '<p class="text-sm text-admin-400">No data captured.</p>'}
      </div>
      <form onsubmit="handleReviewSubmission(event, ${Number(id)})" class="border-t border-admin-100 pt-4 space-y-3">
        <h4 class="text-sm font-semibold text-admin-700">Review</h4>
        ${formSelect('Status', 'status', SUBMISSION_STATUSES.map(v => ({ value: v, label: v.charAt(0).toUpperCase() + v.slice(1) })), s.status)}
        ${formInput('Remarks', 'remarks', s.remarks || '', { textarea: true, rows: 2, placeholder: 'Visible to the submitter in the app' })}
        ${formActions('Save Review')}
      </form>
    </div>
  `);
}

async function handleReviewSubmission(e, id) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true);
  const res = await dbUpdate('form_submissions', id, { status: fdText(fd, 'status') || 'pending', remarks: fdText(fd, 'remarks') }, 'submission');
  setButtonLoading(btn, false);
  if (!res.ok) return;
  const idx = appState.submissions.findIndex(s => String(s.id) === String(id));
  if (idx >= 0) {
    appState.submissions[idx] = { ...appState.submissions[idx], ...res.data, data: appState.submissions[idx].data, status: normalizeStatus(res.data.status, 'pending') };
  }
  writeAuditLog(`Submission ${String(res.data.status || '').toUpperCase()}`, 'form_submissions', id);
  closeModal();
  showToast('Submission updated');
  renderSubmissions(document.getElementById('contentArea'));
}

function deleteSubmission(id) {
  const s = (appState.submissions || []).find(sub => String(sub.id) === String(id));
  if (!s) return;
  showConfirmDialog('Delete Submission', `Delete this submission from ${s.submitted_by}? This cannot be undone.`, async () => {
    const res = await dbDelete('form_submissions', id, 'submission');
    if (!res.ok) return;
    appState.submissions = appState.submissions.filter(sub => String(sub.id) !== String(id));
    decorateFormsAndSubmissions();
    writeAuditLog('Submission DELETED', 'form_submissions', id);
    showToast('Submission deleted', 'warning');
    renderSubmissions(document.getElementById('contentArea'));
  });
}
