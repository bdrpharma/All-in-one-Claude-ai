// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
// ==================== USERS (legacy data key: patients, Supabase table: users) ====================
var userSearchQuery = '';
var userStatusFilter = 'all';

function renderPatients(container) {
  const searchHtml = renderSearchBar('Search users by name, email, phone, PIN or zone...', 'handlePatientSearch',
    `<select onchange="handleUserStatusFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm">
      <option value="all" ${userStatusFilter === 'all' ? 'selected' : ''}>All Status</option>
      <option value="active" ${userStatusFilter === 'active' ? 'selected' : ''}>Active</option>
      <option value="suspended" ${userStatusFilter === 'suspended' ? 'selected' : ''}>Suspended</option>
    </select>`);
  container.innerHTML = `
    <div class="animate-in space-y-4">
      <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        ${searchHtml}
      </div>
      <div id="patientsTable" class="bg-white rounded-2xl border border-admin-200 overflow-hidden">
        ${renderPatientsTable(getFilteredUsers())}
      </div>
    </div>
  `;
}

function getFilteredUsers() {
  let list = appState.patients || [];
  if (activeAccessZone !== 'all') list = list.filter(u => u.zone === activeAccessZone);
  if (userStatusFilter !== 'all') list = list.filter(u => u.status === userStatusFilter);
  if (userSearchQuery) list = filterData(list, userSearchQuery, ['full_name', 'email', 'phone', 'address', 'pin_code', 'zone']);
  return list;
}

function renderPatientsTable(patients) {
  if (!patients.length) return renderEmptyState('No users found');
  return `
    <div class="overflow-x-auto">
      <table class="w-full">
        <thead>
          <tr class="border-b border-admin-100 bg-admin-50">
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">User</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Zone / Status</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Phone</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Address</th>
            <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Joined</th>
            <th class="text-right px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-admin-100">
          ${patients.map(p => {
            const id = Number(p.id);
            const suspended = p.status === 'suspended';
            return `
            <tr class="table-row-hover transition">
              <td class="px-5 py-4">
                <div class="flex items-center gap-3">
                  <div class="w-10 h-10 rounded-full bg-gradient-to-br from-pharma-400 to-pharma-600 flex items-center justify-center text-white text-sm font-bold">${escapeHtml(getInitials(p.full_name))}</div>
                  <div>
                    <p class="text-sm font-semibold text-admin-900">${escapeHtml(p.full_name)}</p>
                    <p class="text-xs text-admin-400">${escapeHtml(p.email)}</p>
                  </div>
                </div>
              </td>
              <td class="px-5 py-4 text-sm text-admin-700"><span class="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold">${escapeHtml(p.zone)}</span> ${getStatusBadge(p.status)}</td>
              <td class="px-5 py-4 text-sm text-admin-500">${escapeHtml(p.phone)}</td>
              <td class="px-5 py-4 text-sm text-admin-500 max-w-[200px] truncate">${escapeHtml(p.address)}</td>
              <td class="px-5 py-4 text-sm text-admin-500">${formatDate(p.created_at)}</td>
              <td class="px-5 py-4 text-right">
                <div class="flex items-center justify-end gap-2">
                  <button onclick="viewPatientDetails(${id})" title="View" class="p-2 rounded-lg bg-admin-50 text-admin-500 hover:bg-admin-100 transition">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/></svg>
                  </button>
                  <button onclick="editUser(${id})" title="Edit" class="px-2 py-1 rounded-lg bg-blue-50 text-blue-600 text-xs">Edit</button>
                  <button onclick="toggleUserStatus(${id})" class="px-2 py-1 rounded-lg ${suspended ? 'bg-pharma-50 text-pharma-700' : 'bg-amber-50 text-amber-700'} text-xs">${suspended ? 'Activate' : 'Suspend'}</button>
                </div>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
  `;
}

function refreshUsersTable() {
  const el = document.getElementById('patientsTable');
  if (el) el.innerHTML = renderPatientsTable(getFilteredUsers());
}

function handlePatientSearch(query) {
  userSearchQuery = query;
  refreshUsersTable();
}

function handleUserStatusFilter(status) {
  userStatusFilter = status;
  refreshUsersTable();
}

function viewPatientDetails(id) {
  const p = appState.patients.find(pt => String(pt.id) === String(id));
  if (!p) return;
  showModal('User Details', `
    <div class="space-y-4">
      <div class="flex items-center gap-4">
        <div class="w-16 h-16 rounded-full bg-gradient-to-br from-pharma-400 to-pharma-600 flex items-center justify-center text-white text-xl font-bold">${escapeHtml(getInitials(p.full_name))}</div>
        <div>
          <h3 class="text-lg font-bold text-admin-900">${escapeHtml(p.full_name)}</h3>
          <p class="text-sm text-admin-500">${escapeHtml(p.email)}</p>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div><span class="text-admin-400">Phone:</span> <span class="text-admin-700">${escapeHtml(p.phone)}</span></div>
        <div><span class="text-admin-400">Status:</span> ${getStatusBadge(p.status)}</div>
        <div><span class="text-admin-400">PIN:</span> <span class="text-admin-700">${escapeHtml(p.pin_code || '-')}</span></div>
        <div><span class="text-admin-400">Zone:</span> <span class="text-admin-700">${escapeHtml(p.zone)}</span></div>
        <div class="col-span-2"><span class="text-admin-400">Address:</span> <span class="text-admin-700">${escapeHtml(p.address)}</span></div>
        <div><span class="text-admin-400">Joined:</span> <span class="text-admin-700">${formatDate(p.created_at)}</span></div>
        <div><span class="text-admin-400">Last login:</span> <span class="text-admin-700">${formatDate(p.last_login)}</span></div>
      </div>
    </div>
  `);
}

function editUser(id) {
  const u = appState.patients.find(pt => String(pt.id) === String(id));
  if (!u) return;
  showModal('Edit User', `
    <form onsubmit="handleEditUser(event, ${Number(id)})" class="space-y-4">
      <div class="grid grid-cols-2 gap-4">
        ${formInput('Name', 'name', u.name || '', { required: true })}
        ${formInput('Mobile', 'mobile', u.mobile || '', { required: true, type: 'tel' })}
      </div>
      <div class="grid grid-cols-2 gap-4">
        ${formInput('Email', 'email', u.email && u.email !== '-' ? u.email : '', { type: 'email' })}
        ${formInput('PIN Code', 'pin_code', u.pin_code || '', { placeholder: '6 digits' })}
      </div>
      ${formInput('Address', 'address', u.address && u.address !== '-' ? u.address : '', { textarea: true, rows: 2 })}
      ${formSelect('Status', 'status', [{ value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }], u.status)}
      ${formActions('Save Changes')}
    </form>`);
}

async function handleEditUser(e, id) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const pin = fdText(fd, 'pin_code');
  if (pin && !/^\d{6}$/.test(pin)) { showToast('PIN code must be 6 digits', 'error'); return; }
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true);
  const payload = {
    name: fdText(fd, 'name'),
    mobile: fdText(fd, 'mobile'),
    email: fdText(fd, 'email'),
    address: fdText(fd, 'address'),
    pin_code: pin,
    status: fdText(fd, 'status') || 'active',
    updated_at: new Date().toISOString()
  };
  // Keep zone in sync with the PIN using the pin_codes table.
  if (pin) {
    const { data } = await sbClient.from('pin_codes').select('zone_id').eq('pin_code', pin).maybeSingle();
    if (data?.zone_id) payload.zone_id = data.zone_id;
  }
  const res = await dbUpdate('users', id, payload, 'user');
  setButtonLoading(btn, false);
  if (!res.ok) return;
  applyUserRow(id, res.data);
  writeAuditLog('User UPDATED', 'users', id);
  closeModal();
  showToast('User updated successfully');
  renderPatients(document.getElementById('contentArea'));
}

function applyUserRow(id, row) {
  const idx = appState.patients.findIndex(u => String(u.id) === String(id));
  if (idx < 0) return;
  const zid = row.zone_id;
  appState.patients[idx] = {
    ...appState.patients[idx], ...row,
    status: normalizeStatus(row.status, 'active'),
    full_name: row.name || 'Unnamed User',
    phone: row.mobile || '-',
    email: row.email || '-',
    address: row.address || '-',
    zone: appState.zoneMap?.[zid] || (row.pin_code ? `PIN: ${row.pin_code}` : 'Unassigned')
  };
}

function toggleUserStatus(id) {
  const u = appState.patients.find(pt => String(pt.id) === String(id));
  if (!u) return;
  const next = u.status === 'suspended' ? 'active' : 'suspended';
  showConfirmDialog(next === 'suspended' ? 'Suspend User' : 'Activate User',
    `${next === 'suspended' ? 'Suspend' : 'Activate'} "${u.full_name}"?`, async () => {
      const res = await dbUpdate('users', id, { status: next, updated_at: new Date().toISOString() }, 'user');
      if (!res.ok) return;
      applyUserRow(id, res.data);
      writeAuditLog(`User ${next.toUpperCase()}`, 'users', id);
      showToast(next === 'suspended' ? 'User suspended' : 'User activated', next === 'suspended' ? 'warning' : 'success');
      renderPatients(document.getElementById('contentArea'));
    });
}
