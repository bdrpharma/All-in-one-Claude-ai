// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
// ==================== GUIDELINES (Supabase table: guidelines) ====================
// Columns: id, created_at, title, version, file_url, status
var guidelineSearchQuery = '';
var guidelineStatusFilter = 'all';

function renderGuidelines(container) {
  const searchHtml = renderSearchBar('Search guidelines by title or version...', 'handleGuidelineSearch',
    `<select onchange="handleGuidelineCategoryFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm text-admin-700 focus:outline-none focus:border-pharma-400">
      <option value="all">All Status</option>
      <option value="active" ${guidelineStatusFilter === 'active' ? 'selected' : ''}>Active</option>
      <option value="inactive" ${guidelineStatusFilter === 'inactive' ? 'selected' : ''}>Inactive</option>
    </select>`);

  container.innerHTML = `
    <div class="animate-in space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row gap-3 flex-1">${searchHtml}</div>
        <button onclick="showAddGuidelineModal()" class="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold shadow-lg shadow-pharma-500/20">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"/></svg>
          Add Guideline
        </button>
      </div>
      <div id="guidelinesTable" class="bg-white rounded-2xl border border-admin-200 overflow-hidden">
        ${renderGuidelinesTable(getFilteredGuidelines())}
      </div>
    </div>
  `;
}

function getFilteredGuidelines() {
  let list = appState.guidelines || [];
  if (guidelineStatusFilter !== 'all') list = list.filter(g => normalizeStatus(g.status, 'active') === guidelineStatusFilter);
  if (guidelineSearchQuery) list = filterData(list, guidelineSearchQuery, ['title', 'version', 'file_url']);
  return list;
}

function renderGuidelinesTable(guidelines) {
  if (!guidelines.length) return renderEmptyState('No guidelines found');
  return `
    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-admin-100 bg-admin-50">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Title</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Version</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Document</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Status</th>
            <th class="text-right px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-admin-100">
          ${guidelines.map(g => {
            const id = Number(g.id);
            return `
            <tr class="table-row-hover transition">
              <td class="px-5 py-4">
                <p class="text-sm font-semibold text-admin-900">${escapeHtml(g.title || 'Untitled')}</p>
                <p class="text-xs text-admin-400">${formatDate(g.created_at)}</p>
              </td>
              <td class="px-5 py-4">
                <span class="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-50 text-cyan-600 border border-cyan-100">${escapeHtml(g.version || '-')}</span>
              </td>
              <td class="px-5 py-4 text-sm">${g.file_url ? `<a href="${escapeHtml(g.file_url)}" target="_blank" rel="noopener" class="text-blue-600 hover:underline">Open file</a>` : '<span class="text-admin-400">No file</span>'}</td>
              <td class="px-5 py-4">${getStatusBadge(normalizeStatus(g.status, 'active'))}</td>
              <td class="px-5 py-4 text-right">
                <div class="flex items-center justify-end gap-2">
                  <button onclick="viewGuideline(${id})" class="p-2 rounded-lg bg-admin-50 text-admin-500 hover:bg-admin-100 transition"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg></button>
                  <button onclick="editGuideline(${id})" class="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg></button>
                  <button onclick="deleteGuideline(${id})" class="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg></button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function refreshGuidelinesTable() {
  const el = document.getElementById('guidelinesTable');
  if (el) el.innerHTML = renderGuidelinesTable(getFilteredGuidelines());
}
function handleGuidelineSearch(query) { guidelineSearchQuery = query; refreshGuidelinesTable(); }
// Name kept for the existing select's onchange handler; now filters by status.
function handleGuidelineCategoryFilter(status) { guidelineStatusFilter = status; refreshGuidelinesTable(); }

function guidelineFormFields(g = {}) {
  return `
    ${formInput('Title', 'title', g.title || '', { required: true })}
    <div class="grid grid-cols-2 gap-4">
      ${formInput('Version', 'version', g.version || '', { placeholder: 'e.g. 2026.1' })}
      ${formSelect('Status', 'status', ACTIVE_OPTIONS, normalizeStatus(g.status, 'active'))}
    </div>
    ${formInput('Document URL (PDF / link)', 'file_url', g.file_url || '', { type: 'url', placeholder: 'https://...' })}
  `;
}

function getGuidelinePayload(form) {
  const fd = new FormData(form);
  return { title: fdText(fd, 'title'), version: fdText(fd, 'version'), file_url: fdText(fd, 'file_url'), status: fdText(fd, 'status') || 'active' };
}

function showAddGuidelineModal() {
  showModal('Add New Guideline', `<form onsubmit="handleAddGuideline(event)" class="space-y-4">${guidelineFormFields()}${formActions('Add Guideline')}</form>`);
}

async function handleAddGuideline(e) {
  e.preventDefault();
  const payload = getGuidelinePayload(e.target);
  if (!payload.title) { showToast('Title is required', 'error'); return; }
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true);
  const res = await dbInsert('guidelines', payload, 'guideline');
  setButtonLoading(btn, false);
  if (!res.ok) return;
  appState.guidelines.unshift(res.data);
  writeAuditLog('Guideline CREATED', 'guidelines', res.data.id);
  closeModal();
  showToast('Guideline added successfully');
  renderGuidelines(document.getElementById('contentArea'));
}

function viewGuideline(id) {
  const g = (appState.guidelines || []).find(gl => String(gl.id) === String(id));
  if (!g) return;
  showModal(escapeHtml(g.title || 'Guideline'), `
    <div class="space-y-4 text-sm">
      <div class="flex items-center gap-2">
        <span class="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-50 text-cyan-600 border border-cyan-100">Version ${escapeHtml(g.version || '-')}</span>
        ${getStatusBadge(normalizeStatus(g.status, 'active'))}
        <span class="text-xs text-admin-400">${formatDate(g.created_at)}</span>
      </div>
      ${g.file_url ? `<a href="${escapeHtml(g.file_url)}" target="_blank" rel="noopener" class="btn-primary inline-flex px-4 py-2 rounded-lg text-white text-sm font-medium">Open document</a>` : '<p class="text-admin-400">No document attached.</p>'}
    </div>
  `);
}

function editGuideline(id) {
  const g = (appState.guidelines || []).find(gl => String(gl.id) === String(id));
  if (!g) return;
  showModal('Edit Guideline', `<form onsubmit="handleEditGuideline(event, ${Number(id)})" class="space-y-4">${guidelineFormFields(g)}${formActions('Save Changes')}</form>`);
}

async function handleEditGuideline(e, id) {
  e.preventDefault();
  const payload = getGuidelinePayload(e.target);
  if (!payload.title) { showToast('Title is required', 'error'); return; }
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true);
  const res = await dbUpdate('guidelines', id, payload, 'guideline');
  setButtonLoading(btn, false);
  if (!res.ok) return;
  appState.guidelines = appState.guidelines.map(g => String(g.id) === String(id) ? res.data : g);
  writeAuditLog('Guideline UPDATED', 'guidelines', id);
  closeModal();
  showToast('Guideline updated successfully');
  renderGuidelines(document.getElementById('contentArea'));
}

function deleteGuideline(id) {
  const g = (appState.guidelines || []).find(gl => String(gl.id) === String(id));
  if (!g) return;
  showConfirmDialog('Delete Guideline', `Delete "${g.title}"?`, async () => {
    const res = await dbDelete('guidelines', id, 'guideline');
    if (!res.ok) return;
    appState.guidelines = appState.guidelines.filter(gl => String(gl.id) !== String(id));
    writeAuditLog('Guideline DELETED', 'guidelines', id);
    showToast('Guideline deleted', 'warning');
    renderGuidelines(document.getElementById('contentArea'));
  });
}
