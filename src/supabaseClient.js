import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isConfigured = Boolean(url && anonKey);

// The anon key is public by design; all protection comes from Row Level Security
// and the server-side functions in supabase/migrations.
export const supabase = isConfigured
  ? createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    })
  : null;

// Turn a Postgres / Supabase error into a friendly message.
export function errorMessage(error) {
  if (!error) return '';
  const msg = error.message || String(error);
  return msg.replace(/^CONFIRM_REQUIRED:\s*/, '');
}
