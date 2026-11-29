import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

let rows = [];
let userId = null;
let profileQueue = Promise.resolve();
let syncedUser = null;
const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach((f) => f());
const cacheKey = () => 'cache:' + userId;
const saveCache = () => { try { localStorage.setItem(cacheKey(), JSON.stringify(rows)); } catch (e) { /* plein ou bloqué */ } };

export async function getSession() {
  try {
    const { data } = await sb.auth.getSession();
    return data.session;
  } catch (e) { return null; }
}

export async function signIn(email, password) {
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

export async function signOut() {
  await sb.auth.signOut();
  rows = [];
  userId = null;
  syncedUser = null;
  emit();
}

export function useUser(uid) {
  userId = uid;
  syncedUser = null;
  try { rows = JSON.parse(localStorage.getItem(cacheKey()) || '[]'); } catch (e) { rows = []; }
  emit();
}

export async function refresh() {
  const uid = userId;
  if (!uid) return false;
  try {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('entries').select('*')
        .order('created_at', { ascending: true }).range(from, from + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) break;
    }
    if (userId !== uid) return false;
    rows = all;
    syncedUser = uid;
    saveCache();
    emit();
    return true;
  } catch (e) { return false; }
}

export const all = (kind) => rows.filter((r) => r.kind === kind);
export const get = (id) => rows.find((r) => r.id === id);

export async function add(kind, data) {
  const { data: row, error } = await sb.from('entries').insert({ kind, data }).select().single();
  if (error) throw error;
  rows = [...rows, row];
  saveCache(); emit();
  return row;
}

export async function update(id, data) {
  const { data: row, error } = await sb.from('entries')
    .update({ data, updated_at: new Date().toISOString() }).eq('id', id).select().single();
  if (error) throw error;
  rows = rows.map((r) => (r.id === id ? row : r));
  saveCache(); emit();
  return row;
}

export async function remove(id) {
  const { error } = await sb.from('entries').delete().eq('id', id);
  if (error) throw error;
  rows = rows.filter((r) => r.id !== id);
  saveCache(); emit();
}

export function getProfile() {
  const row = rows.find((r) => r.kind === 'profile');
  return { row, data: row ? row.data : {} };
}

export function saveProfile(patch) {
  const uid = userId;
  const task = profileQueue.then(async () => {
    if (!uid || uid !== userId) throw new Error('Reconnecte-toi à ton compte.');
    if (syncedUser !== uid && !(await refresh())) throw new Error('Synchronisation impossible. Réessaie avec Internet.');
    if (uid !== userId) throw new Error('Compte modifié.');
    const { row, data } = getProfile();
    const next = { ...data, ...patch };
    return row ? update(row.id, next) : add('profile', next);
  });
  profileQueue = task.catch(() => {});
  return task;
}

export const exportAll = () => ({
  exporté_le: new Date().toISOString(),
  entrées: rows.map(({ kind, data, created_at, updated_at }) => ({ kind, data, created_at, updated_at })),
});
