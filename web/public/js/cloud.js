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
  const early = []; // events from before app.js was there to hear them: it may arrive much later than this file
  const tell = (f, event) => { try { f(event, user); } catch (e) { console.error(e); } };
  const emit = (event) => { if (subs.size) subs.forEach((f) => tell(f, event)); else early.push(event); };
  function setUser(event, who) {
    user = who;
    ready = true;
    // Defer so callbacks may call Supabase again without deadlocking its auth lock.
    setTimeout(() => emit(event), 0);
  }
  const LOGIN = 'cic.auth';
  /** Whose login is kept on this device. It stays when it has run out and can't be renewed without a connection. */
  function keptUser() {
    try { const s = JSON.parse(localStorage.getItem(LOGIN)); return s?.refresh_token && s.user?.id ? s.user : null; } catch { return null; }
  }

  if (enabled) {
    client = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'implicit', storageKey: LOGIN },
    });
    // Don't wait for the server to say who is signed in: it may be slow, or out of reach. An email link may be for someone else.
    if (!fromLink.type && keptUser()) setUser('KEPT', keptUser());
    client.auth.onAuthStateChange((event, session) => setUser(event, session?.user ?? (event === 'SIGNED_OUT' ? null : keptUser())));
    // Signed out in another tab without a connection.
    window.addEventListener('storage', (e) => { if (e.key === LOGIN && !e.newValue && user) setUser('SIGNED_OUT', null); });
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
    if (/failed to fetch|network|load failed|abort|timed? ?out/i.test(m)) return 'Can’t reach the server. Check your connection and try again.';
    if (/jwt|refresh token|not authenticated|session/i.test(m)) return 'Your session has ended. Please sign in again.';
    if (/calculations_type_check|violates check constraint/i.test(m)) return 'Saving this kind of calculation to accounts isn’t switched on for this site yet. Use “Copy link” to keep it for now.';
    return m || 'Something went wrong. Please try again.';
  }
  const problem = (error, more) => Object.assign(new Error(friendly(error)), { raw: error }, more);
  async function call(promise) {
    const { data, error } = await promise;
    if (error) throw problem(error);
    return data;
  }

  const COLS = 'id,name,type,inputs,summary,created_at,updated_at';
  /**
   * Reads or changes the table of calculations. The error says `later` if the same request may work another
   * time, and `duplicate` if the id is already there. sync.js does the trying again, so nothing here does.
   */
  async function table(query) {
    need();
    const who = user?.id;
    // A login that ran out is renewed first. After a failed try the library waits a minute; sync.js has its own pauses.
    client.auth.lastRefreshFailure = null;
    const { data: { session }, error: lapsed } = await client.auth.getSession();
    const away = 'Can’t reach your account right now.';
    if (!session || session.user.id !== who) throw problem(lapsed?.name === 'AuthRetryableFetchError' ? away : lapsed || 'No session', { later: true });
    const { data, error, status } = await query(client.from('calculations')).retry(false).abortSignal(AbortSignal.timeout?.(20000));
    if (!error) return data;
    // Not an answer from the database: the server is down, or a Wi-Fi sign-in page came back instead.
    const broken = status >= 500 || (status >= 200 && status < 400);
    throw problem(broken ? 'The account server isn’t answering properly right now.' : status ? error : away, { later: broken || [0, 401, 408, 429].includes(status), duplicate: error.code === '23505' });
  }
  /** Only if nobody changed it since `base`, its updated_at. */
  const unchanged = (query, id, base) => (base ? query.eq('id', id).eq('updated_at', base) : query.eq('id', id));
  window.Cloud = {
    enabled,
    fromLink,
    friendly,
    get user() { return user; },
    get ready() { return ready || !enabled; },
    onChange(f) {
      subs.add(f);
      setTimeout(() => early.splice(0).forEach((event) => tell(f, event)), 0);
    },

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
        throw problem(error);
      }
      if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) return { exists: true };
      return { signedIn: !!data?.session };
    },
    async signIn(email, password) { need(); await call(client.auth.signInWithPassword({ email, password })); },
    async signOut() {
      need();
      const slow = new Promise((done) => { setTimeout(done, 5000, { error: true }); });
      const { error } = await Promise.race([client.auth.signOut(), slow]);
      // The server can't be told without a connection. Forget the login on this device all the same.
      if (error) { localStorage.removeItem(LOGIN); setUser('SIGNED_OUT', null); }
    },
    async resendConfirmation(email) { need(); await call(client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: redirectUrl() } })); },
    async sendPasswordReset(email) { need(); await call(client.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() })); },
    async setPassword(password) { need(); await call(client.auth.updateUser({ password })); },

    /** Remember on the account that the tour was finished or skipped (user metadata, no table needed). */
    async setTourDone() { need(); await call(client.auth.updateUser({ data: { tour: 'done' } })); },

    list: () => table((t) => t.select(COLS).order('updated_at', { ascending: false })),
    create: (row) => table((t) => t.insert(row).select(COLS).single()),
    /** Returns the new row, or null if it is gone or someone changed it since `base`. */
    update: async (id, patch, base) => (await table((t) => unchanged(t.update(patch), id, base).select(COLS)))[0] ?? null,
    /** Returns { id }, or null like update. */
    remove: async (id, base) => (await table((t) => unchanged(t.delete(), id, base).select('id')))[0] ?? null,
  };
})();
