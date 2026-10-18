import { supabase } from './supabase'

// Admin login via Supabase Auth. The password is checked by Supabase — nothing secret
// ships in the frontend bundle — and writes are only allowed for users listed in
// public.admins (see supabase-admin-auth.sql).

export async function login(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error('E-Mail oder Passwort falsch.')

  const { data: isAdmin, error: checkError } = await supabase.rpc('is_admin')
  if (checkError) {
    await supabase.auth.signOut()
    throw new Error('Admin-Prüfung fehlgeschlagen – ist supabase-admin-auth.sql (Teil 1) ausgeführt?')
  }
  if (!isAdmin) {
    await supabase.auth.signOut()
    throw new Error('Dieses Konto hat keinen Admin-Zugang.')
  }
}

export async function logout() {
  await supabase.auth.signOut()
}

export async function getSession() {
  const { data } = await supabase.auth.getSession()
  return data.session
}

// Calls back with the current session (or null) whenever it changes; returns unsubscribe
export function onSessionChange(callback) {
  const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session))
  return () => data.subscription.unsubscribe()
}
