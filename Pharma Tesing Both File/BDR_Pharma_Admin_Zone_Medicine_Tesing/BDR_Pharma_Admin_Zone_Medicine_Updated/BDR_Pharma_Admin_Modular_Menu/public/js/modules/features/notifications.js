// ==================== NOTIFICATIONS (Supabase table: notifications) ====================
// Columns: id, created_at, title, message, target_audience, zone_id, status, scheduled_at, sent_at, created_by
// The mobile app lists rows from this table (doctor notifications screen reads title/message/created_at).
// This records notifications for in-app display; push delivery would need a separate server process.
const NOTIFICATION_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'sent', label: 'Sent' }
];

function notificationZoneOptions() {
  return [{ value: '', label: 'All Zones' }, ...(appState.zones || []).map(z => ({ value: z.id, label: z.zone_name || `Zone ${z.id}` }))];
}

function toLocalInputValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const pad = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

registerCrudModule({
  key: 'notifications',
  table: 'notifications',
  label: 'Notification',
  addText: 'New Notification',
  searchPlaceholder: 'Search notifications by title or message...',
  searchFields: ['title', 'message', 'target_audience', 'created_by'],
  statusOptions: NOTIFICATION_STATUSES,
  defaultStatus: 'draft',
  titleOf: r => r.title || 'Notification',
  columns: [
    { label: 'Notification', render: r => `<p class="font-semibold text-admin-900">${escapeHtml(r.title)}</p><p class="text-xs text-admin-400 max-w-[380px] truncate">${escapeHtml(r.message)}</p>` },
    { label: 'Audience', render: r => `<span class="capitalize">${escapeHtml(r.target_audience || 'all')}</span><p class="text-xs text-admin-400">${escapeHtml(r.zone_id ? (appState.zoneMap?.[r.zone_id] || 'Zone ' + r.zone_id) : 'All Zones')}</p>` },
    { label: 'Schedule / Sent', render: r => `<span class="text-xs">${r.sent_at ? 'Sent ' + formatDate(r.sent_at) : r.scheduled_at ? 'For ' + formatDate(r.scheduled_at) : '-'}</span>` },
    { label: 'Status', render: r => getStatusBadge(normalizeStatus(r.status, 'draft')) }
  ],
  rowActions: r => normalizeStatus(r.status, 'draft') === 'sent' ? '' :
    `<button onclick="markNotificationSent(${Number(r.id)})" class="px-2 py-1 rounded-lg bg-pharma-50 text-pharma-700 text-xs">Send now</button>`,
  formFields: r => `
    ${formInput('Title', 'title', r.title || '', { required: true })}
    ${formInput('Message', 'message', r.message || '', { required: true, textarea: true, rows: 4 })}
    <div class="grid grid-cols-2 gap-4">
      ${formSelect('Target Audience', 'target_audience', AUDIENCE_OPTIONS, r.target_audience || 'all')}
      ${formSelect('Zone', 'zone_id', notificationZoneOptions(), r.zone_id ?? '')}
    </div>
    <div class="grid grid-cols-2 gap-4">
      ${formSelect('Status', 'status', NOTIFICATION_STATUSES, normalizeStatus(r.status, 'draft'))}
      ${formInput('Schedule At (optional)', 'scheduled_at', toLocalInputValue(r.scheduled_at), { type: 'datetime-local' })}
    </div>`,
  payload: (fd, row) => {
    const title = fdText(fd, 'title');
    const message = fdText(fd, 'message');
    if (!title || !message) return 'Title and message are required';
    const status = fdText(fd, 'status') || 'draft';
    const sched = fdText(fd, 'scheduled_at');
    if (status === 'scheduled' && !sched) return 'Choose a schedule date/time for scheduled notifications';
    const zone = fdText(fd, 'zone_id');
    const payload = {
      title,
      message,
      status,
      target_audience: fdText(fd, 'target_audience') || 'all',
      zone_id: zone ? Number(zone) : null,
      scheduled_at: sched ? new Date(sched).toISOString() : null,
      sent_at: status === 'sent' ? (row?.sent_at || new Date().toISOString()) : null
    };
    if (!row) payload.created_by = currentUser?.email || currentUser?.name || 'admin';
    return payload;
  }
});

function markNotificationSent(id) {
  showConfirmDialog('Send Notification', 'Mark this notification as sent? It becomes visible in the app immediately.', () =>
    crudPatch('notifications', id, { status: 'sent', sent_at: new Date().toISOString() }, 'Notification sent'));
}

function renderNotificationsPage(container) {
  renderCrudModule('notifications', container);
}
