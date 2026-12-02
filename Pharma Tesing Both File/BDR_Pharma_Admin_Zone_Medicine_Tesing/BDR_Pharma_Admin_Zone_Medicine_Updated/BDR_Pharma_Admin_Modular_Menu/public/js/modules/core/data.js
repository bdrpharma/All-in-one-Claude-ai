// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
// ==================== INITIALIZATION ====================
document.addEventListener('DOMContentLoaded', () => {
  initSupabase();
  loadSection(currentSection || 'dashboard');
  lucide.createIcons();
  if (typeof restoreAdminSession === 'function') restoreAdminSession();
});

function initSupabase() {
  try {
    if (!window.supabase || !SUPABASE_URL || SUPABASE_URL.includes('your-project')) {
      throw new Error('Supabase is not configured');
    }
    sbClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('Supabase initialized');
    loadRealData();
  } catch (e) {
    console.error('Supabase init failed:', e);
    appState.loadError = 'Unable to connect to Supabase. Check the project URL/key and your network.';
    renderSection(currentSection);
  }
}

// Fetch a table; returns [] and records the error instead of throwing.
async function fetchTable(table, select = '*', order = { column: 'created_at', ascending: false }) {
  let query = sbClient.from(table).select(select);
  if (order) query = query.order(order.column, { ascending: order.ascending });
  const { data, error } = await query;
  if (error) {
    console.error(`${table} load error:`, error);
    appState.loadErrors.push(`${table}: ${error.message}`);
    return null;
  }
  return data || [];
}

// Resolve zone names from zone_id, falling back to the pin_codes table by PIN.
async function buildPinZoneMap(records) {
  const pins = [...new Set(records.filter(r => !r.zone_id && r.pin_code).map(r => String(r.pin_code).trim()))];
  if (!pins.length) return {};
  const map = {};
  // Chunk to keep the request URL short.
  for (let i = 0; i < pins.length; i += 200) {
    const chunk = pins.slice(i, i + 200);
    const { data, error } = await sbClient.from('pin_codes').select('pin_code, zone_id').in('pin_code', chunk);
    if (error) { console.warn('pin_codes lookup failed:', error.message); break; }
    (data || []).forEach(p => { map[String(p.pin_code)] = p.zone_id; });
  }
  return map;
}

let loadRealDataPromise = null;

async function loadRealData({ silent = false } = {}) {
  if (!sbClient) return;
  if (loadRealDataPromise) return loadRealDataPromise; // de-duplicate concurrent refreshes

  loadRealDataPromise = (async () => {
    appState.loading = true;
    appState.loadErrors = [];
    appState.loadError = null;
    if (!silent) renderSection(currentSection);

    try {
      const [zonesData, doctorsData, usersData, medsData, chemistData, blogsData, programsData,
             formsData, subData, guidelinesData, faqData, notificationsData, resourcesData] = await Promise.all([
        fetchTable('zones', 'id, zone_name, zone_code, created_at', { column: 'id', ascending: true }),
        fetchTable('doctors'),
        fetchTable('users'),
        fetchTable('medicines'),
        fetchTable('medical_stores'),
        fetchTable('blogs'),
        fetchTable('programs'),
        fetchTable('forms'),
        fetchTable('form_submissions'),
        fetchTable('guidelines'),
        fetchTable('faq', '*', { column: 'display_order', ascending: true }),
        fetchTable('notifications'),
        fetchTable('learning_resources')
      ]);

      // ==================== ZONES ====================
      const zoneMap = {};
      if (zonesData) {
        appState.zonesList = zonesData;
        appState.zones = zonesData; // used by Programs/Notifications zone pickers
        if (zonesData.length) ZONES = zonesData.map(z => z.zone_name || `Zone ${z.id}`);
        zonesData.forEach(z => {
          const name = z.zone_name || `Zone ${z.id}`;
          zoneMap[z.id] = name;
          ZONE_LABELS[`Zone ${z.id}`] = name;
          ZONE_LABELS[name] = z.zone_code || '—';
        });
      }
      appState.zoneMap = zoneMap;
      if (currentUser?.pendingZoneId && zoneMap[currentUser.pendingZoneId]) {
        activeAccessZone = zoneMap[currentUser.pendingZoneId];
        delete currentUser.pendingZoneId;
      }

      const pinZone = await buildPinZoneMap([...(doctorsData || []), ...(usersData || []), ...(chemistData || [])]);
      const resolveZone = r => {
        const zid = r.zone_id || pinZone[String(r.pin_code || '').trim()];
        return zoneMap[zid] || (r.pin_code ? `PIN: ${r.pin_code}` : 'Unassigned');
      };

      // ==================== DOCTORS ====================
      if (doctorsData) {
        appState.doctors = doctorsData.map(d => ({
          ...d,
          status: normalizeStatus(d.status, 'pending'),
          full_name: d.name || 'Unnamed Doctor',
          phone: d.mobile || '-',
          email: d.email || '-',
          specialization: d.specialization || '-',
          license_no: d.registration_number || '-',
          zone: resolveZone(d)
        }));
      }

      // ==================== USERS ====================
      if (usersData) {
        appState.patients = usersData.map(u => ({
          ...u,
          status: normalizeStatus(u.status, 'active'),
          full_name: u.name || 'Unnamed User',
          phone: u.mobile || '-',
          email: u.email || '-',
          address: u.address || '-',
          zone: resolveZone(u),
          age: '-',
          gender: '-'
        }));
      }

      if (medsData) appState.medicines = medsData;

      // ==================== CHEMISTS ====================
      if (chemistData) {
        appState.chemists = chemistData.map(c => mapChemistRecord(c, resolveZone(c)));
      }

      if (blogsData) appState.blogs = blogsData;

      if (programsData) {
        appState.programs = programsData.map(p => ({ ...p, zone: zoneMap[p.zone_id] || 'All Zones' }));
      }

      // ==================== FORMS & SUBMISSIONS ====================
      if (subData) appState.submissions = subData;
      if (formsData) appState.forms = formsData;
      decorateFormsAndSubmissions();

      if (guidelinesData) appState.guidelines = guidelinesData;
      if (faqData) appState.faq = faqData;
      if (notificationsData) appState.notifications = notificationsData;
      if (resourcesData) appState.learningResources = resourcesData;

      appState.lastLoadedAt = new Date();

      if (appState.loadErrors.length) {
        showToast(`Some data could not be loaded (${appState.loadErrors.length}). See console for details.`, 'warning');
      }
    } catch (e) {
      console.error('Load data error:', e);
      appState.loadError = 'Failed to load data: ' + (e.message || e);
      showToast(appState.loadError, 'error');
    } finally {
      appState.loading = false;
      loadRealDataPromise = null;
      renderSection(currentSection);
    }
  })();

  return loadRealDataPromise;
}

function mapChemistRecord(c, zoneName) {
  const status = normalizeStatus(c.status, 'pending');
  return {
    ...c,
    status,
    name: c.store_name || c.name || '-',
    owner_name: c.owner_name || '-',
    license_no: c.license_no || c.dl_number || '-',
    phone: c.mobile || c.phone || '-',
    zone: zoneName || c.zone || 'Unassigned',
    is_active: status === 'active' || status === 'approved'
  };
}

// Joins forms ↔ submissions ↔ users/doctors so the UI can show readable values.
function decorateFormsAndSubmissions() {
  const forms = appState.forms || [];
  const subs = appState.submissions || [];
  const formById = Object.fromEntries(forms.map(f => [String(f.id), f]));
  const userById = Object.fromEntries((appState.patients || []).map(u => [String(u.id), u]));
  const doctorById = Object.fromEntries((appState.doctors || []).map(d => [String(d.id), d]));

  appState.submissions = subs.map(s => {
    const data = parseSubmissionData(s.submission_data);
    const user = s.user_id != null ? userById[String(s.user_id)] : null;
    const doctor = s.doctor_id != null ? doctorById[String(s.doctor_id)] : null;
    const person = user || doctor;
    return {
      ...s,
      status: normalizeStatus(s.status, 'pending'),
      data,
      form_title: formById[String(s.form_id)]?.title || data.program_title || data.form_title || (s.form_id ? `Form #${s.form_id}` : 'General'),
      submitted_by: person?.full_name || data.name || data.full_name || (user ? 'User' : doctor ? 'Doctor' : 'Anonymous'),
      submitter_type: doctor ? 'Doctor' : user ? 'User' : '-',
      email: person?.email && person.email !== '-' ? person.email : (data.email || data.phone || person?.phone || '-')
    };
  });

  appState.forms = forms.map(f => ({
    ...f,
    status: normalizeStatus(f.status, 'active'),
    is_active: isActiveStatus(f.status ?? 'active'),
    submissions_count: appState.submissions.filter(s => String(s.form_id) === String(f.id)).length
  }));
}

function parseSubmissionData(raw) {
  if (raw == null) return {};
  if (typeof raw === 'object') return raw;
  try { const v = JSON.parse(raw); return v && typeof v === 'object' ? v : { value: v }; }
  catch { return { value: String(raw) }; }
}
