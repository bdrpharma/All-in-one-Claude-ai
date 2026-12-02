// ==================== LEARNING RESOURCES (Supabase table: learning_resources) ====================
// Columns: id, created_at, title, resource_type, file_url, thumbnail_url, status
// The doctor app reads this table (resources.tsx) ordered by id.
const RESOURCE_TYPES = ['Article', 'PDF', 'Video', 'Presentation', 'Case Study', 'Webinar', 'Other'];

registerCrudModule({
  key: 'learningResources',
  table: 'learning_resources',
  label: 'Resource',
  addText: 'Add Resource',
  searchPlaceholder: 'Search resources by title or type...',
  searchFields: ['title', 'resource_type', 'file_url'],
  statusOptions: ACTIVE_OPTIONS,
  titleOf: r => r.title || 'Resource',
  columns: [
    { label: 'Resource', render: r => `<div class="flex items-center gap-3">
        ${r.thumbnail_url ? `<img src="${escapeHtml(r.thumbnail_url)}" alt="" class="w-12 h-12 rounded-lg object-cover bg-admin-100" onerror="this.style.display='none'">` : '<div class="w-12 h-12 rounded-lg bg-pharma-50"></div>'}
        <div><p class="font-semibold text-admin-900">${escapeHtml(r.title)}</p><p class="text-xs text-admin-400">${formatDate(r.created_at)}</p></div></div>` },
    { label: 'Type', render: r => `<span class="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-purple-50 text-purple-600 border border-purple-100">${escapeHtml(r.resource_type || '-')}</span>` },
    { label: 'File', render: r => r.file_url ? `<a href="${escapeHtml(r.file_url)}" target="_blank" rel="noopener" class="text-blue-600 hover:underline">Open</a>` : '<span class="text-admin-400">-</span>' },
    { label: 'Status', render: r => getStatusBadge(normalizeStatus(r.status, 'active')) }
  ],
  formFields: r => {
    const types = [...new Set([...RESOURCE_TYPES, ...(appState.learningResources || []).map(x => x.resource_type).filter(Boolean)])];
    return `
    ${formInput('Title', 'title', r.title || '', { required: true })}
    <div class="grid grid-cols-2 gap-4">
      ${formSelect('Resource Type', 'resource_type', types, r.resource_type || 'Article')}
      ${formSelect('Status', 'status', ACTIVE_OPTIONS, normalizeStatus(r.status, 'active'))}
    </div>
    ${formInput('File / Link URL', 'file_url', r.file_url || '', { type: 'url', required: true, placeholder: 'https://...' })}
    ${formInput('Thumbnail URL (optional)', 'thumbnail_url', r.thumbnail_url || '', { type: 'url', placeholder: 'https://...' })}`;
  },
  payload: fd => {
    const title = fdText(fd, 'title');
    const file_url = fdText(fd, 'file_url');
    if (!title || !file_url) return 'Title and file URL are required';
    return {
      title,
      file_url,
      resource_type: fdText(fd, 'resource_type'),
      thumbnail_url: fdText(fd, 'thumbnail_url'),
      status: fdText(fd, 'status') || 'active'
    };
  }
});

function renderLearningResources(container) {
  renderCrudModule('learningResources', container);
}
