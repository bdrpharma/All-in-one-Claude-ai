
// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
// ==================== CHEMISTS ====================

chemistZoneFilter = 'all';
var chemistSearchQuery = '';
var chemistStatusFilter = 'all';

// Resolve zone_id for a PIN code from the pin_codes table (null when unknown).
async function lookupZoneIdForPin(pin) {
  if (!pin || !sbClient) return null;
  const { data, error } = await sbClient.from('pin_codes').select('zone_id').eq('pin_code', String(pin).trim()).maybeSingle();
  if (error) { console.warn('PIN lookup failed:', error.message); return null; }
  return data?.zone_id || null;
}

// ==================== RENDER CHEMISTS ====================

function renderChemists(container) {
  const searchHtml = renderSearchBar(
    'Search chemists by name, owner, pincode or zone...',
    'handleChemistSearch',
    `<select onchange="handleChemistZoneFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm">
      ${zoneOptions(chemistZoneFilter)}
    </select>
    <select onchange="handleChemistStatusFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm">
      <option value="all">All Status</option>
      <option value="active" ${chemistStatusFilter === 'active' ? 'selected' : ''}>Active</option>
      <option value="pending" ${chemistStatusFilter === 'pending' ? 'selected' : ''}>Pending</option>
      <option value="inactive" ${chemistStatusFilter === 'inactive' ? 'selected' : ''}>Inactive</option>
    </select>`
  );

  container.innerHTML = `
    <div class="animate-in space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="flex flex-col sm:flex-row gap-3 flex-1">
          ${searchHtml}
        </div>

        <button onclick="showAddChemistModal()" class="btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-white text-sm font-semibold">
          + Add Chemist
        </button>
      </div>

      <div id="chemistsTable" class="bg-white rounded-2xl border border-admin-200 overflow-hidden">
        ${renderChemistsTable(appState.chemists)}
      </div>
    </div>
  `;

  applyChemistFilters();
}

// ==================== CHEMISTS TABLE ====================

function renderChemistsTable(chemists) {
  if (!chemists.length) {
    return renderEmptyState('No chemists found');
  }

  return `
    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-admin-100 bg-admin-50">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Chemist</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Zone</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Owner</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Pincode</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Status</th>
            <th class="text-right px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Actions</th>
          </tr>
        </thead>

        <tbody class="divide-y divide-admin-100">
          ${chemists.map(c => {
            const isActive = c.is_active === true;
            const badge = isActive ? 'active' : (c.status === 'pending' ? 'pending' : 'inactive');

            return `
              <tr class="table-row-hover">
                <td class="px-5 py-4">
                  <p class="text-sm font-semibold text-admin-900">
                    ${escapeHtml(c.name || c.store_name || '-')}
                  </p>
                  <p class="text-xs text-admin-400">
                    ${escapeHtml(c.address || '-')} · ${escapeHtml(c.phone || c.mobile || '-')}
                  </p>
                </td>

                <td class="px-5 py-4">
                  <span class="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold">
                    ${escapeHtml(c.zone || 'Unassigned')}
                  </span>
                </td>

                <td class="px-5 py-4 text-sm text-admin-700">
                  ${escapeHtml(c.owner_name || '-')}
                </td>

                <td class="px-5 py-4 text-sm font-mono text-admin-700">
                  ${escapeHtml(c.pin_code || '-')}
                </td>

                <td class="px-5 py-4">
                  ${getStatusBadge(badge)}
                </td>

                <td class="px-5 py-4 text-right">
                  ${c.status === 'pending' ? `<button onclick="approveChemist(${Number(c.id)})" class="px-2 py-1 rounded-lg bg-pharma-50 text-pharma-700 text-xs mr-2">Approve</button>` : ''}
                  <button onclick="editChemist(${c.id})" class="px-2 py-1 rounded-lg bg-blue-50 text-blue-600 text-xs mr-2">
                    Edit
                  </button>

                  <button onclick="deleteChemist(${c.id})" class="px-2 py-1 rounded-lg bg-red-50 text-red-600 text-xs">
                    Delete
                  </button>
                </td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

// ==================== FILTERS ====================

function applyChemistFilters() {
  let x = appState.chemists;

  if (activeAccessZone !== 'all') {
    x = x.filter(c => c.zone === activeAccessZone);
  }

  if (chemistStatusFilter !== 'all') {
    x = x.filter(c => chemistStatusFilter === 'active' ? c.is_active : c.status === chemistStatusFilter);
  }

  if (chemistZoneFilter !== 'all') {
    x = x.filter(c =>
      String(c.zone || '').trim().toLowerCase() ===
      chemistZoneFilter.toLowerCase()
    );
  }

  if (chemistSearchQuery) {
    x = filterData(x, chemistSearchQuery, [
      'name',
      'store_name',
      'owner_name',
      'address',
      'zone',
      'pin_code',
      'phone',
      'mobile',
      'email'
    ]);
  }

  const el = document.getElementById('chemistsTable');

  if (el) {
    el.innerHTML = renderChemistsTable(x);
  }
}

function handleChemistSearch(query) {
  chemistSearchQuery = query;
  applyChemistFilters();
}

function handleChemistStatusFilter(status) {
  chemistStatusFilter = status;
  applyChemistFilters();
}

function approveChemist(id) {
  const c = appState.chemists.find(ch => String(ch.id) === String(id));
  if (!c) return;
  showConfirmDialog('Approve Chemist', `Approve "${c.name}"? It will become visible in the app's store finder.`, async () => {
    const res = await dbUpdate('medical_stores', id, { status: 'active' }, 'chemist');
    if (!res.ok) return;
    const idx = appState.chemists.findIndex(ch => String(ch.id) === String(id));
    if (idx >= 0) appState.chemists[idx] = mapChemistRecord(res.data, appState.chemists[idx].zone);
    writeAuditLog('Chemist APPROVED', 'medical_stores', id);
    showToast('Chemist approved');
    renderChemists(document.getElementById('contentArea'));
  });
}

function handleChemistZoneFilter(zone) {
  chemistZoneFilter = zone;
  applyChemistFilters();
}

// ==================== ADD CHEMIST MODAL ====================

function showAddChemistModal() {
  showModal('Add New Chemist', `
    <form onsubmit="handleAddChemist(event)" class="space-y-4">

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Chemist Name</label>
          <input type="text" name="name" required
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>

        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Owner Name</label>
          <input type="text" name="owner_name" required
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Email</label>
          <input type="email" name="email"
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>

        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Phone</label>
          <input type="tel" name="phone" required
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>
      </div>

      <div>
        <label class="block text-sm font-medium text-admin-700 mb-1">Address</label>
        <textarea name="address" rows="2"
          class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400"></textarea>
      </div>

      <div>
        <label class="block text-sm font-medium text-admin-700 mb-1">Pincode</label>
        <input type="text" name="pin_code" maxlength="6" pattern="[0-9]{6}"
          inputmode="numeric" placeholder="Enter 6 digit Pincode" required
          class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
      </div>

      <div class="flex justify-end gap-3 pt-2">
        <button type="button" onclick="closeModal()"
          class="px-4 py-2 rounded-lg text-sm font-medium text-admin-600 hover:bg-admin-100 transition">
          Cancel
        </button>

        <button type="submit"
          class="btn-primary px-4 py-2 rounded-lg text-sm font-medium text-white">
          Add Chemist
        </button>
      </div>

    </form>
  `);
}

// ==================== ADD CHEMIST HANDLER ====================

async function handleAddChemist(e) {
  e.preventDefault();
  if (!requireAdmin()) return;

  const fd = new FormData(e.target);
  const btn = e.target.querySelector('button[type="submit"]');
  const pin = fdText(fd, 'pin_code');
  if (!/^\d{6}$/.test(pin || '')) { showToast('Pincode must be 6 digits', 'error'); return; }

  setButtonLoading(btn, true);
  const zoneId = await lookupZoneIdForPin(pin);
  const newChemist = {
    store_name: fdText(fd, 'name'),
    owner_name: fdText(fd, 'owner_name'),
    email: fdText(fd, 'email'),
    mobile: fdText(fd, 'phone'),
    address: fdText(fd, 'address'),
    pin_code: pin,
    zone_id: zoneId,
    status: 'active'
  };

  const res = await dbInsert('medical_stores', newChemist, 'chemist');
  setButtonLoading(btn, false);
  if (!res.ok) return;

  appState.chemists.unshift(mapChemistRecord(res.data, appState.zoneMap?.[zoneId] || `PIN: ${pin}`));
  writeAuditLog('Chemist CREATED', 'medical_stores', res.data.id);
  closeModal();
  showToast(zoneId ? 'Chemist added successfully' : 'Chemist added (PIN is not mapped to any zone yet)', zoneId ? 'success' : 'warning');
  renderChemists(document.getElementById('contentArea'));
}

// ==================== EDIT CHEMIST MODAL ====================

function editChemist(id) {
  const c = appState.chemists.find(ch => ch.id === id);

  if (!c) return;

  showModal('Edit Chemist', `
    <form onsubmit="handleEditChemist(event, ${id})" class="space-y-4">

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Chemist Name</label>
          <input type="text" name="name" value="${escapeHtml(c.name || c.store_name || '')}" required
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>

        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Owner Name</label>
          <input type="text" name="owner_name" value="${escapeHtml(c.owner_name === '-' ? '' : c.owner_name || '')}" required
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>
      </div>

      <div class="grid grid-cols-2 gap-4">
        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Email</label>
          <input type="email" name="email" value="${escapeHtml(c.email || '')}"
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>

        <div>
          <label class="block text-sm font-medium text-admin-700 mb-1">Phone</label>
          <input type="tel" name="phone" value="${escapeHtml(c.mobile || '')}" required
            class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
        </div>
      </div>

      <div>
        <label class="block text-sm font-medium text-admin-700 mb-1">Address</label>
        <textarea name="address" rows="2"
          class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">${escapeHtml(c.address || '')}</textarea>
      </div>

      <div>
        <label class="block text-sm font-medium text-admin-700 mb-1">Pincode</label>
        <input type="text" name="pin_code" value="${escapeHtml(c.pin_code || '')}"
          maxlength="6" pattern="[0-9]{6}" inputmode="numeric" required
          class="w-full px-3 py-2 border border-admin-200 rounded-lg text-sm focus:outline-none focus:border-pharma-400">
      </div>

      ${formSelect('Status', 'status', [{ value: 'active', label: 'Active' }, { value: 'pending', label: 'Pending' }, { value: 'inactive', label: 'Inactive' }], c.status === 'approved' ? 'active' : c.status)}

      <div class="flex justify-end gap-3 pt-2">
        <button type="button" onclick="closeModal()"
          class="px-4 py-2 rounded-lg text-sm font-medium text-admin-600 hover:bg-admin-100 transition">
          Cancel
        </button>

        <button type="submit"
          class="btn-primary px-4 py-2 rounded-lg text-sm font-medium text-white">
          Save Changes
        </button>
      </div>

    </form>
  `);
}

// ==================== EDIT CHEMIST HANDLER ====================

async function handleEditChemist(e, id) {
  e.preventDefault();
  if (!requireAdmin()) return;

  const fd = new FormData(e.target);
  const btn = e.target.querySelector('button[type="submit"]');
  const pin = fdText(fd, 'pin_code');
  if (!/^\d{6}$/.test(pin || '')) { showToast('Pincode must be 6 digits', 'error'); return; }

  setButtonLoading(btn, true);
  const zoneId = await lookupZoneIdForPin(pin);
  const updatedChemist = {
    store_name: fdText(fd, 'name'),
    owner_name: fdText(fd, 'owner_name'),
    email: fdText(fd, 'email'),
    mobile: fdText(fd, 'phone'),
    address: fdText(fd, 'address'),
    pin_code: pin,
    status: fdText(fd, 'status') || 'active'
  };
  if (zoneId) updatedChemist.zone_id = zoneId;

  const res = await dbUpdate('medical_stores', id, updatedChemist, 'chemist');
  setButtonLoading(btn, false);
  if (!res.ok) return;

  const idx = appState.chemists.findIndex(c => String(c.id) === String(id));
  if (idx >= 0) {
    const zid = res.data.zone_id;
    appState.chemists[idx] = mapChemistRecord(res.data, appState.zoneMap?.[zid] || `PIN: ${pin}`);
  }
  writeAuditLog('Chemist UPDATED', 'medical_stores', id);
  closeModal();
  showToast('Chemist updated successfully');
  renderChemists(document.getElementById('contentArea'));
}

// ==================== DELETE CHEMIST ====================

function deleteChemist(id) {
  const c = appState.chemists.find(ch => String(ch.id) === String(id));

  showConfirmDialog(
    'Delete Chemist',
    `Delete "${c?.name || 'this chemist'}"?`,
    async () => {
      const res = await dbDelete('medical_stores', id, 'chemist');
      if (!res.ok) return;
      appState.chemists = appState.chemists.filter(ch => String(ch.id) !== String(id));
      writeAuditLog('Chemist DELETED', 'medical_stores', id);
      showToast('Chemist deleted successfully', 'warning');
      renderChemists(document.getElementById('contentArea'));
    }
  );
}
