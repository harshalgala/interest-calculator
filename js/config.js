/*
 * Accounts & cloud saving (optional). Leave both blank to run without accounts:
 * everything still works and saves in this browser only.
 *
 * To turn accounts on, create a Supabase project (https://supabase.com, or self-host it),
 * run supabase/schema.sql in its SQL editor, then paste the two values from
 * Project Settings → API below. The anon key is public by design: row-level security in
 * schema.sql makes sure each user can only read and change their own calculations.
 */
window.APP_CONFIG = {
  supabaseUrl: '',      // e.g. 'https://abcdefghijklmno.supabase.co'
  supabaseAnonKey: '',  // the "anon" / "publishable" key, never the service_role key
};
