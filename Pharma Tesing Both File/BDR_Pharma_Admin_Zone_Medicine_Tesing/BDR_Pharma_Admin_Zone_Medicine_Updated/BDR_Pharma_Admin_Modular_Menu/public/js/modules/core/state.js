// Modularized from legacy.html; classic script intentionally preserves legacy global handlers.
   // ==================== SUPABASE CONFIG & GLOBAL STATE ====================
    const SUPABASE_URL = 'https://lvmemzsxqadlvmmoqxmq.supabase.co';
    const SUPABASE_ANON_KEY = 'sb_publishable_PxoSPumuTmxaQv6jpw_hbA_B-C1VlIQ';

    let sbClient = null;
    let currentUser = null;
    let currentSection = 'dashboard';

    // Keep the 12 operational zones available even when the Supabase zones table is empty.
    let ZONES = Array.from({ length: 12 }, (_, i) => `Zone ${i + 1}`);
    let ZONE_LABELS = {
      'Zone 1': 'Mumbai', 'Zone 2': 'Pune', 'Zone 3': 'Nashik',
      'Zone 4': 'Nagpur', 'Zone 5': 'Thane', 'Zone 6': 'Kolhapur',
      'Zone 7': 'Chhatrapati Sambhajinagar', 'Zone 8': 'Solapur',
      'Zone 9': 'Amravati', 'Zone 10': 'Satara', 'Zone 11': 'Ratnagiri',
      'Zone 12': 'Jalgaon'
    };
    var doctorStatusFilter = 'all';
    var doctorSearchQuery = '';
    var doctorZoneFilter = 'all';

    var activeAccessZone = 'all';
    var chemistZoneFilter = 'all';
    // ==================== STATE ====================
    let appState = {
      doctors: [],
      patients: [],
      medicines: [],
      chemists: [],
      blogs: [],
      programs: [],
      forms: [],
      submissions: [],
      guidelines: [],
      faq: [],
      notifications: [],
      learningResources: [],
      zones: [],
      zonesList: [],
      zoneMap: {},
      loading: false,
      loadError: null,
      loadErrors: [],
      lastLoadedAt: null,
      searchQuery: '',
      filterStatus: 'all',
      chartInstances: {}
    };

    // ==================== ADMIN AUTHENTICATION ====================
    // Two sign-in paths:
    //  1. Supabase Auth (email + password). The email must exist in public.admin_users
    //     with an active status. This gives the browser an authenticated JWT, so RLS
    //     policies can restrict writes to real admins (see supabase/sql/admin_rls_policies.sql).
    //  2. Legacy demo login (admin / BDR@2026). Client-side only — keep it only while
    //     testing. Set ALLOW_DEMO_LOGIN = false once a Supabase admin account exists.
    const ALLOW_DEMO_LOGIN = true;
    const ADMIN_ROLES = ['admin', 'super_admin', 'superadmin', 'zone_admin'];
    const ADMIN_SESSION_KEY = 'bdrAdminSession';

    function showLoginError(message) {
      const errEl = document.getElementById('loginError');
      if (!errEl) return;
      errEl.textContent = message || 'Incorrect credentials. Please try again.';
      errEl.classList.remove('hidden');
    }

    // Looks the signed-in email up in admin_users and returns the admin row or null.
    async function fetchAdminProfile(email) {
      const { data, error } = await sbClient
        .from('admin_users')
        .select('id, name, email, role, status, zone_id')
        .ilike('email', email)
        .limit(1);
      if (error) throw error;
      const row = (data || [])[0];
      if (!row) return null;
      const status = String(row.status || 'active').toLowerCase();
      const role = String(row.role || 'admin').toLowerCase();
      if (status !== 'active' || !ADMIN_ROLES.includes(role)) return null;
      return row;
    }

    function applyAdminSession(user) {
      currentUser = user;
      // Zone-scoped admins only see their zone; super admins / unscoped admins see all.
      activeAccessZone = 'all';
      if (user.zone_id && user.adminRole !== 'super_admin' && user.adminRole !== 'superadmin') {
        const zoneName = appState.zoneMap?.[user.zone_id];
        if (zoneName) activeAccessZone = zoneName;
        else user.pendingZoneId = user.zone_id;
      }

      const nameEl = document.getElementById('userName');
      if (nameEl) nameEl.textContent = user.name;
      const avatarEl = document.getElementById('userAvatar');
      if (avatarEl) avatarEl.textContent = (user.name || 'A').charAt(0).toUpperCase();

      const gate = document.getElementById('loginGate');
      if (gate) gate.style.setProperty('display', 'none', 'important');

      try { if (typeof renderSection === 'function') renderSection(currentSection || 'dashboard'); }
      catch (err) { console.warn('Render fallback:', err); }
      if (typeof lucide !== 'undefined') lucide.createIcons();
    }

    // Kept under the original name because legacy.html calls handleDemoLogin() on submit.
    async function handleDemoLogin() {
      const userEl = document.getElementById('loginUsername');
      const passEl = document.getElementById('loginPassword');
      const errEl = document.getElementById('loginError');
      const btn = document.querySelector('#loginGate button[type="submit"]');

      const user = userEl ? userEl.value.trim() : '';
      const pass = passEl ? passEl.value : '';
      if (errEl) errEl.classList.add('hidden');

      // ---- Supabase Auth (email) ----
      if (user.includes('@')) {
        if (!sbClient) { showLoginError('Supabase is not connected.'); return; }
        setButtonLoading(btn, true, 'Signing in...');
        try {
          const { data, error } = await sbClient.auth.signInWithPassword({ email: user, password: pass });
          if (error) throw error;
          const admin = await fetchAdminProfile(data.user.email);
          if (!admin) {
            await sbClient.auth.signOut();
            showLoginError('This account is not an active admin in admin_users.');
            return;
          }
          sbClient.from('admin_users').update({ last_login: new Date().toISOString() }).eq('id', admin.id).then(() => {});
          applyAdminSession({ name: admin.name || admin.email, email: admin.email, role: 'admin', adminRole: String(admin.role || '').toLowerCase(), zone_id: admin.zone_id, authMode: 'supabase' });
          loadRealData({ silent: true }); // reload with the authenticated JWT (RLS may expose more rows)
        } catch (err) {
          console.error('Admin sign-in failed:', err);
          showLoginError(err.message === 'Invalid login credentials' ? 'Incorrect email or password.' : (err.message || 'Sign-in failed.'));
        } finally {
          setButtonLoading(btn, false);
        }
        return;
      }

      // ---- Legacy demo login ----
      if (!ALLOW_DEMO_LOGIN || user !== 'admin' || pass.trim() !== 'BDR@2026') {
        showLoginError(ALLOW_DEMO_LOGIN ? 'Incorrect credentials. Please try again.' : 'Sign in with your admin email and password.');
        return;
      }
      try { sessionStorage.setItem(ADMIN_SESSION_KEY, 'demo'); } catch (e) {}
      applyAdminSession({ name: 'BDR Admin', role: 'admin', adminRole: 'super_admin', zone: 'all', authMode: 'demo' });
    }

    // Restores an existing session after a page refresh.
    async function restoreAdminSession() {
      try {
        if (sbClient) {
          const { data } = await sbClient.auth.getSession();
          const email = data?.session?.user?.email;
          if (email) {
            const admin = await fetchAdminProfile(email);
            if (admin) {
              applyAdminSession({ name: admin.name || admin.email, email: admin.email, role: 'admin', adminRole: String(admin.role || '').toLowerCase(), zone_id: admin.zone_id, authMode: 'supabase' });
              return;
            }
            await sbClient.auth.signOut();
          }
        }
        if (ALLOW_DEMO_LOGIN && sessionStorage.getItem(ADMIN_SESSION_KEY) === 'demo') {
          applyAdminSession({ name: 'BDR Admin', role: 'admin', adminRole: 'super_admin', zone: 'all', authMode: 'demo' });
        }
      } catch (err) {
        console.warn('Session restore failed:', err);
      }
    }
