// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
    // ==================== DOCTORS ====================
    function zoneOptions(selected = 'all') {
      return (activeAccessZone === 'all' ? `<option value="all">All Zones</option>` : '') + ZONES.filter(z => activeAccessZone === 'all' || z === activeAccessZone).map(z => `<option value="${z}" ${selected === z || (selected === 'all' && activeAccessZone === z) ? 'selected' : ''}>${z}${ZONE_LABELS[z] ? ' · '+ZONE_LABELS[z] : ''}</option>`).join('');
    }

    // var doctorStatusFilter = 'all';
    var doctorZoneFilter = 'all';
    // var doctorSearchQuery = '';

    function renderDoctors(container) {
      const searchHtml = renderSearchBar('Search doctors by name, email, specialization or zone...', 'handleDoctorSearch',
        `<select onchange="handleDoctorFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm"><option value="all">All Status</option><option value="verified">Verified</option><option value="pending">Pending</option><option value="rejected">Rejected</option><option value="suspended">Suspended</option></select>
         <select onchange="handleDoctorZoneFilter(this.value)" class="px-3 py-2.5 bg-white border border-admin-200 rounded-xl text-sm">${zoneOptions(doctorZoneFilter)}</select>`);
      container.innerHTML = `<div class="animate-in space-y-4"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">${searchHtml}</div><div id="doctorsTable" class="bg-white rounded-2xl border border-admin-200 overflow-hidden">${renderDoctorsTable(appState.doctors)}</div></div>`;
      applyDoctorFilters();
    }

    
    function renderDoctorsTable(doctors) {
      if (!doctors.length) return renderEmptyState('No doctors found');
      return `<div class="overflow-x-auto"><table class="w-full"><thead><tr class="border-b border-admin-100 bg-admin-50">
        <th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Doctor</th><th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Zone</th><th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Specialization</th><th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">License</th><th class="text-left px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Status</th><th class="text-right px-5 py-3.5 text-xs font-semibold text-admin-500 uppercase">Actions</th>
      </tr></thead><tbody class="divide-y divide-admin-100">${doctors.map(d => {
        const id = Number(d.id);
        const actions = d.status === 'pending'
          ? `<button onclick="verifyDoctor(${id})" class="px-2 py-1 rounded-lg bg-pharma-50 text-pharma-700 text-xs">Verify</button><button onclick="rejectDoctor(${id})" class="px-2 py-1 rounded-lg bg-red-50 text-red-600 text-xs">Reject</button>`
          : (d.status === 'verified' || d.status === 'approved')
            ? `<button onclick="setDoctorStatus(${id}, 'suspended')" class="px-2 py-1 rounded-lg bg-amber-50 text-amber-700 text-xs">Suspend</button>`
            : `<button onclick="verifyDoctor(${id})" class="px-2 py-1 rounded-lg bg-pharma-50 text-pharma-700 text-xs">Verify</button>`;
        return `<tr class="table-row-hover"><td class="px-5 py-4"><p class="text-sm font-semibold text-admin-900">${escapeHtml(d.full_name)}</p><p class="text-xs text-admin-400">${escapeHtml(d.email)} · ${escapeHtml(d.phone)}</p></td><td class="px-5 py-4"><span class="px-2 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold">${escapeHtml(d.zone || 'Unassigned')}</span></td><td class="px-5 py-4 text-sm text-admin-700">${escapeHtml(d.specialization)}</td><td class="px-5 py-4 text-sm font-mono text-admin-500">${escapeHtml(d.license_no)}</td><td class="px-5 py-4">${getStatusBadge(d.status)}</td><td class="px-5 py-4 text-right"><div class="flex justify-end gap-2">${actions}<button onclick="viewDoctorDetails(${id})" class="px-2 py-1 rounded-lg bg-admin-100 text-admin-600 text-xs">View</button></div></td></tr>`;
      }).join('')}</tbody></table></div>`;
    }
    function applyDoctorFilters(){ let x=appState.doctors; if(doctorStatusFilter!=='all') x=x.filter(d=>d.status===doctorStatusFilter); if(doctorZoneFilter!=='all') x=x.filter(d=>String(d.zone || '').trim().toLowerCase()===doctorZoneFilter.toLowerCase()); if(doctorSearchQuery) x=filterData(x,doctorSearchQuery,['full_name','email','specialization','license_no','zone']); const el=document.getElementById('doctorsTable'); if(el) el.innerHTML=renderDoctorsTable(x); }
    function handleDoctorSearch(query){ doctorSearchQuery=query; applyDoctorFilters(); }
    function handleDoctorFilter(status){ doctorStatusFilter=status; applyDoctorFilters(); }
    function handleDoctorZoneFilter(zone){ doctorZoneFilter=zone; applyDoctorFilters(); }

 
// Shared status writer for doctors (verify / reject / suspend) with audit trail.
async function updateDoctorStatus(id, status, remarks) {
  const doctor = appState.doctors.find(d => String(d.id) === String(id));
  if (!doctor) { showToast('Doctor not found', 'error'); return; }
  const payload = { status };
  if (status === 'verified') payload.approval_date = new Date().toISOString();
  if (remarks !== undefined) payload.remarks = remarks || null;

  const res = await dbUpdate('doctors', id, payload, 'doctor');
  if (!res.ok) return;
  Object.assign(doctor, res.data, { status: normalizeStatus(res.data.status, status) });
  writeAuditLog(`Doctor ${status.toUpperCase()}`, 'doctors', id);
  const msg = { verified: 'Doctor verified successfully', rejected: 'Doctor rejected', suspended: 'Doctor suspended' }[status] || 'Doctor updated';
  showToast(msg, status === 'verified' ? 'success' : 'warning');
  renderDoctors(document.getElementById('contentArea'));
}

function verifyDoctor(id) {
  showConfirmDialog('Verify Doctor', 'Are you sure you want to verify this doctor?', () => updateDoctorStatus(id, 'verified'));
}

function setDoctorStatus(id, status) {
  showConfirmDialog('Update Doctor', `Change this doctor's status to "${status}"? The doctor will lose app access until verified again.`, () => updateDoctorStatus(id, status));
}

function rejectDoctor(id) {
  const d = appState.doctors.find(doc => String(doc.id) === String(id));
  if (!d) return;
  showModal('Reject Doctor', `
    <form onsubmit="handleRejectDoctor(event, ${Number(id)})" class="space-y-4">
      <p class="text-sm text-admin-600">Reject <strong>${escapeHtml(d.full_name)}</strong>? The reason is shown to the doctor in the app.</p>
      ${formInput('Reason / Remarks', 'remarks', d.remarks || '', { textarea: true, rows: 3, placeholder: 'e.g. Registration certificate is not readable' })}
      ${formActions('Reject Doctor')}
    </form>`);
}

async function handleRejectDoctor(e, id) {
  e.preventDefault();
  const btn = e.target.querySelector('button[type="submit"]');
  setButtonLoading(btn, true, 'Rejecting...');
  await updateDoctorStatus(id, 'rejected', fdText(new FormData(e.target), 'remarks'));
  setButtonLoading(btn, false);
  closeModal();
}

function docLink(label, url) {
  return url ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener" class="inline-flex items-center px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 text-xs font-medium hover:bg-blue-100">${label}</a>` : '';
}

function viewDoctorDetails(id) {
  const d = appState.doctors.find(doc => String(doc.id) === String(id));
  if (!d) return;
  const docs = [docLink('Profile Photo', d.profile_photo_url), docLink('Qualification Certificate', d.qualification_certificate_url), docLink('Medical Council Certificate', d.medical_council_certificate_url), docLink('ID Proof', d.id_proof_url)].filter(Boolean).join(' ');
  showModal('Doctor Details', `
    <div class="space-y-4">
      <div class="flex items-center gap-4">
        <div class="w-16 h-16 rounded-full bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center text-white text-xl font-bold">${escapeHtml(getInitials(d.full_name))}</div>
        <div>
          <h3 class="text-lg font-bold text-admin-900">${escapeHtml(d.full_name)}</h3>
          <p class="text-sm text-admin-500">${escapeHtml(d.specialization)} · ${escapeHtml(d.zone || 'Unassigned')}</p>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-4 text-sm">
        <div><span class="text-admin-400">Email:</span> <span class="text-admin-700">${escapeHtml(d.email)}</span></div>
        <div><span class="text-admin-400">Phone:</span> <span class="text-admin-700">${escapeHtml(d.phone)}</span></div>
        <div><span class="text-admin-400">License:</span> <span class="text-admin-700 font-mono">${escapeHtml(d.license_no)}</span></div>
        <div><span class="text-admin-400">Status:</span> ${getStatusBadge(d.status)}</div>
        <div><span class="text-admin-400">Hospital:</span> <span class="text-admin-700">${escapeHtml(d.hospital_name || '-')}</span></div>
        <div><span class="text-admin-400">PIN:</span> <span class="text-admin-700">${escapeHtml(d.pin_code || '-')}</span></div>
        <div class="col-span-2"><span class="text-admin-400">Address:</span> <span class="text-admin-700">${escapeHtml(d.address || '-')}</span></div>
        <div><span class="text-admin-400">Joined:</span> <span class="text-admin-700">${formatDate(d.created_at)}</span></div>
        <div><span class="text-admin-400">Approved:</span> <span class="text-admin-700">${formatDate(d.approval_date)}</span></div>
        ${d.remarks ? `<div class="col-span-2"><span class="text-admin-400">Remarks:</span> <span class="text-admin-700">${escapeHtml(d.remarks)}</span></div>` : ''}
      </div>
      ${docs ? `<div class="border-t border-admin-100 pt-4"><h4 class="text-sm font-semibold text-admin-700 mb-2">Documents</h4><div class="flex flex-wrap gap-2">${docs}</div></div>` : ''}
    </div>
  `);
}
