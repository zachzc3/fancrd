// Sign in with a username instead of an email.
// The browser sends { username, password }; this looks up the account's email with the service role
// (which never leaves Supabase) and signs in through Supabase Auth, so its password checks and rate
// limits still apply. Only session tokens come back, never the email, so usernames can't be used to
// look up anyone's email address.
//
// Deploy: Supabase dashboard -> Edge Functions -> Deploy a new function -> name "username-sign-in",
// paste this file, and turn OFF "Verify JWT" (the site's publishable key is not a JWT).
// SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
// Same answer for an unknown username and a wrong password
const noMatch = () => reply({ error: 'Invalid login credentials' }, 400);

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);

  const { username, password } = await req.json().catch(() => ({}));
  if (typeof username !== 'string' || typeof password !== 'string' || !password) return noMatch();
  const name = username.trim().replace(/^@/, '').toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(name)) return noMatch();

  const url = Deno.env.get('SUPABASE_URL')!;
  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, opts);
  const auth = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, opts);
  // The logs say which step failed (never the email or password), for the dashboard only.
  // Usernames are public, so the profile lookup uses the public role (schema.sql grants only
  // anon/authenticated on profiles); the service role is used for the email alone.
  const { data: profile, error: pErr } = await auth.from('profiles').select('id').eq('username', name).maybeSingle();
  if (!profile) { console.log('no profile', pErr?.message ?? ''); return noMatch(); }
  const { data: found, error: uErr } = await admin.auth.admin.getUserById(profile.id);
  const email = found?.user?.email;
  if (!email) { console.log('no email', uErr?.message ?? ''); return noMatch(); }

  const { data, error } = await auth.auth.signInWithPassword({ email, password });
  if (error) console.log('sign-in failed', error.status, error.message);
  if (error) return reply({ error: error.message }, error.status && error.status < 500 ? error.status : 400);
  return reply({ access_token: data.session.access_token, refresh_token: data.session.refresh_token });
});
