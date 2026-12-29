/*
 * Accounts and saved calculations, backed by Supabase (Postgres + Auth).
 * Exposes window.Cloud. When js/config.js is blank, Cloud.enabled is false and
 * the app works without accounts.
 */
(function () {
  'use strict';
  const cfg = { ...(window.APP_CONFIG || {}) };
  // Accept the URL with a pasted API path or trailing slash: the client wants the bare project URL.
  cfg.supabaseUrl = String(cfg.supabaseUrl || '').trim().replace(/\/(rest|auth)\/v1\/?.*$/, '').replace(/\/+$/, '');
  cfg.supabaseAnonKey = String(cfg.supabaseAnonKey || '').trim();
  const enabled = !!(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase && window.supabase.createClient);

  // Read what an email link brought back before the client tidies the URL.
  const hash = new URLSearchParams(location.hash.slice(1));
  const fromLink = {
    type: hash.get('type'), // 'signup' | 'recovery' | 'magiclink' | 'email_change'
    error: hash.get('error_description') ? hash.get('error_description').replace(/\+/g, ' ') : null,
  };
  if (fromLink.error) history.replaceState(null, '', location.pathname + location.search);

  let client = null;
  let user = null;
  let ready = false;
  const subs = new Set();
  const emit = (event) => subs.forEach((f) => { try { f(event, user); } catch (e) { console.error(e); } });

  if (enabled) {
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: 'cic.auth' },
    });
    client.auth.onAuthStateChange((event, session) => {
      user = session?.user ?? null;
      ready = true;
      // Defer so callbacks may call Supabase again without deadlocking its auth lock.
      setTimeout(() => emit(event), 0);
    });
  }

  const redirectUrl = () => window.pageUrl; // links in account emails open the website
  const need = () => { if (!enabled) throw new Error('Accounts are not set up on this site.'); };

  /** Turn Supabase / network errors into plain messages. */
  function friendly(err) {
    const m = String(err?.message || err || '');
    if (/invalid login credentials/i.test(m)) return 'Wrong email or password.';
    if (/email not confirmed/i.test(m)) return 'Please confirm your email first. Check your inbox for the link we sent.';
    if (/user already registered/i.test(m)) return 'An account with this email already exists. Sign in instead.';
    if (/password should be at least|weak password/i.test(m)) return 'Choose a longer, stronger password (at least 8 characters).';
    if (/rate limit|security purposes|too many/i.test(m)) return 'Too many attempts. Please wait a minute and try again.';
    if (/failed to fetch|network|load failed/i.test(m)) return 'Can’t reach the server. Check your connection and try again.';
    if (/jwt|refresh token|not authenticated|session/i.test(m)) return 'Your session has ended. Please sign in again.';
    if (/calculations_type_check|violates check constraint/i.test(m)) return 'Saving this kind of calculation to accounts isn’t switched on for this site yet. Use “Copy link” to keep it for now.';
    return m || 'Something went wrong. Please try again.';
  }
  async function call(promise) {
    const { data, error } = await promise;
    if (error) { const e = new Error(friendly(error)); e.raw = error; throw e; }
    return data;
  }

  const COLS = 'id,name,type,inputs,summary,created_at,updated_at';
  window.Cloud = {
    enabled,
    fromLink,
    friendly,
    get user() { return user; },
    get ready() { return ready || !enabled; },
    onChange(f) { subs.add(f); return () => subs.delete(f); },

    /**
     * Returns { exists: true } when the email already has an account. With "Confirm email" on,
     * Supabase doesn't report that as an error (so emails can't be probed); it returns a
     * placeholder user with no identities. With it off, it returns a "user already registered" error.
     */
    async signUp(email, password) {
      need();
      const { data, error } = await client.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl() } });
      if (error) {
        if (error.code === 'user_already_exists' || /already registered|already exists/i.test(error.message || '')) return { exists: true };
        const e = new Error(friendly(error)); e.raw = error; throw e;
      }
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return { exists: true };
      return { signedIn: !!data?.session };
    },
    async signIn(email, password) { need(); await call(client.auth.signInWithPassword({ email, password })); },
    async signOut() { need(); await client.auth.signOut(); },
    async resendConfirmation(email) { need(); await call(client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectUrl() } })); },
    async sendPasswordReset(email) { need(); await call(client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() })); },
    async setPassword(password) { need(); await call(client.auth.updateUser({ password })); },

    /** Remember on the account that the tour was finished or skipped (user metadata, no table needed). */
    async setTourDone() { need(); await call(client.auth.updateUser({ data: { tour: 'done' } })); },

    async list() { need(); return call(client.from('calculations').select(COLS).order('updated_at', { ascending: false })); },
    async create({ name, type, inputs, summary }) {
      need();
      return call(client.from('calculations').insert({ name, type, inputs, summary: (summary || '').slice(0, 300) }).select(COLS).single());
    },
    async update(id, patch) {
      need();
      const p = { ...patch };
      if (p.summary != null) p.summary = String(p.summary).slice(0, 300);
      return call(client.from('calculations').update(p).eq('id', id).select(COLS).single());
    },
    async remove(id) { need(); await call(client.from('calculations').delete().eq('id', id)); },
  };
})();
