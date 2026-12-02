// ==================== FAQ (Supabase table: faq) ====================
// Columns: id, created_at, question, answer, category, target_audience, display_order, status
// The mobile app reads this table ordered by id (support/faq.tsx).
registerCrudModule({
  key: 'faq',
  table: 'faq',
  label: 'FAQ',
  labelPlural: 'FAQs',
  addText: 'Add FAQ',
  searchPlaceholder: 'Search FAQs by question, answer or category...',
  searchFields: ['question', 'answer', 'category', 'target_audience'],
  statusOptions: ACTIVE_OPTIONS,
  sort: (a, b) => (a.display_order ?? 9999) - (b.display_order ?? 9999) || a.id - b.id,
  titleOf: r => r.question || 'FAQ',
  columns: [
    { label: 'Question', render: r => `<p class="font-semibold text-admin-900">${escapeHtml(r.question)}</p><p class="text-xs text-admin-400 max-w-[420px] truncate">${escapeHtml(r.answer)}</p>` },
    { label: 'Category', render: r => `<span class="inline-flex px-2.5 py-1 rounded-full text-xs font-medium bg-cyan-50 text-cyan-600 border border-cyan-100">${escapeHtml(r.category || 'General')}</span>` },
    { label: 'Audience', render: r => `<span class="capitalize">${escapeHtml(r.target_audience || 'all')}</span>` },
    { label: 'Order', align: 'right', render: r => escapeHtml(r.display_order ?? '-') },
    { label: 'Status', render: r => getStatusBadge(normalizeStatus(r.status, 'active')) }
  ],
  formFields: r => `
    ${formInput('Question', 'question', r.question || '', { required: true })}
    ${formInput('Answer', 'answer', r.answer || '', { required: true, textarea: true, rows: 5 })}
    <div class="grid grid-cols-2 gap-4">
      ${formInput('Category', 'category', r.category || '', { placeholder: 'e.g. Account, Orders' })}
      ${formSelect('Target Audience', 'target_audience', AUDIENCE_OPTIONS, r.target_audience || 'all')}
    </div>
    <div class="grid grid-cols-2 gap-4">
      ${formInput('Display Order', 'display_order', r.display_order ?? ((appState.faq || []).length + 1), { type: 'number' })}
      ${formSelect('Status', 'status', ACTIVE_OPTIONS, normalizeStatus(r.status, 'active'))}
    </div>`,
  payload: fd => {
    const question = fdText(fd, 'question');
    const answer = fdText(fd, 'answer');
    if (!question || !answer) return 'Question and answer are required';
    const order = fdText(fd, 'display_order');
    return {
      question,
      answer,
      category: fdText(fd, 'category'),
      target_audience: fdText(fd, 'target_audience') || 'all',
      display_order: order === null ? null : Number(order),
      status: fdText(fd, 'status') || 'active'
    };
  }
});

function renderFaq(container) {
  renderCrudModule('faq', container);
}
