import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

let rows = [];
let userId = null;
let profileQueue = Promise.resolve();
let syncedUser = null;
let generation = 0;
let queue = Promise.resolve();
const enqueue = fn => { const task = queue.then(fn); queue = task.catch(()=>{}); return task; };
const scope = () => ({uid:userId, generation});
const valid = s => !!s.uid && s.uid===userId && s.generation===generation;
const assertScope = s => { if(!valid(s)) throw new Error('Compte modifié.'); };
export function clearUser() {
  if(userId) { try { localStorage.removeItem(cacheKey()); } catch {} }
  generation++; rows=[]; userId=null; syncedUser=null;
}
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
  const {error}=await sb.auth.signOut();
  if(error) throw error;
  clearUser();
  emit();
}

export function useUser(uid) {
  generation++;
  userId = uid;
  syncedUser = null;
  try { rows = JSON.parse(localStorage.getItem(cacheKey()) || '[]'); } catch (e) { rows = []; }
  emit();
}

export function refresh() {
  const s=scope();
  return enqueue(()=>refreshNow(s));
}
async function refreshNow(s) {
  if (!valid(s)) return false;
  const uid=s.uid;
  try {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('entries').select('*')
        .order('created_at', { ascending: true }).order('id', { ascending: true }).range(from, from + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) break;
    }
    if (!valid(s)) return false;
    rows = all;
    syncedUser = uid;
    saveCache();
    emit();
    return true;
  } catch (e) { return false; }
}

export const all = (kind) => rows.filter((r) => r.kind === kind);
export const get = (id) => rows.find((r) => r.id === id);

export function add(kind, data) {
  const s=scope();
  return enqueue(()=>addNow(s,kind, data));
}
async function addNow(s,kind, data) {
  assertScope(s);
  const { data: row, error } = await sb.from('entries').insert({ kind, data }).select().single();
  if (error) throw error;
  assertScope(s);
  rows = [...rows, row];
  saveCache(); emit();
  return row;
}

export function update(id, data) {
  const s=scope();
  return enqueue(()=>updateNow(s,id, data));
}
async function updateNow(s,id, data) {
  assertScope(s);
  const { data: row, error } = await sb.from('entries')
    .update({ data, updated_at: new Date().toISOString() }).eq('id', id).select().single();
  if (error) throw error;
  assertScope(s);
  rows = rows.map((r) => (r.id === id ? row : r));
  saveCache(); emit();
  return row;
}

export function remove(id) {
  const s=scope();
  return enqueue(()=>removeNow(s,id));
}
async function removeNow(s,id) {
  assertScope(s);
  const { error } = await sb.from('entries').delete().eq('id', id);
  if (error) throw error;
  assertScope(s);
  rows = rows.filter((r) => r.id !== id);
  saveCache(); emit();
}

export function getProfile() {
  const row = rows.find((r) => r.kind === 'profile');
  return { row, data: row ? row.data : {} };
}

export function saveProfile(patch) {
  const s=scope(), uid=s.uid;
  const task = profileQueue.then(async () => {
    if (!valid(s)) throw new Error('Reconnecte-toi à ton compte.');
    if (!(await refresh())) throw new Error('Synchronisation impossible. Réessaie avec Internet.');
    assertScope(s);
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
