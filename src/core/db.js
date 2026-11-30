import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=244';

export const sb = createClient(SUPABASE_URL, SUPABASE_KEY);

let rows = [];
let pending=[];
const journalKey=()=> 'pending:'+userId;
const offline=()=>navigator.onLine===false;
const persistPending=next=>{localStorage.setItem(journalKey(),JSON.stringify(next));pending=next;};
const overlay=(base,ops)=>{let result=[...base];for(const op of ops){if(op.type==='remove')result=result.filter(r=>r.id!==op.id);else result=[...result.filter(r=>r.id!==op.row.id),op.row];}return result;};
function stage(op){persistPending([...pending,op]);rows=overlay(rows,[op]);saveCache();emit();return op.row;}
export const pendingCount=()=>pending.length;

let userId = null;
let syncedUser = null;
let generation = 0;
let queue = Promise.resolve();
const enqueue = fn => { const task = queue.then(fn); queue = task.catch(()=>{}); return task; };
const scope = () => ({uid:userId, generation});
const valid = s => !!s.uid && s.uid===userId && s.generation===generation;
const assertScope = s => { if(!valid(s)) throw new Error('Compte modifié.'); };
export function clearUser() {
  if(userId) { try { localStorage.removeItem(cacheKey()); } catch {} }
  generation++; rows=[]; pending=[]; userId=null; syncedUser=null;
}
const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const emit = () => listeners.forEach(f=>{try{f();}catch(error){console.error('Erreur de rendu après sauvegarde',error);}});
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
  if(pending.length) throw new Error('Des sauvegardes locales attendent Internet. Synchronise avant de te déconnecter.');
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
  try { pending=JSON.parse(localStorage.getItem(journalKey())||'[]'); } catch { pending=[]; }
  rows=overlay(rows,pending);
  emit();
}

export function refresh() {
  const s=scope();
  return enqueue(async()=>{if(!valid(s)||offline())return false;await flush(s);return refreshNow(s);});
}
async function refreshNow(s) {
  if (!valid(s)) return false;
  const uid=s.uid;
  try {
    const all = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb.from('entries').select('*').eq('user_id',s.uid)
        .order('created_at', { ascending: true }).order('id', { ascending: true }).range(from, from + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) break;
    }
    if (!valid(s)) return false;
    const next=overlay(all,pending);
    syncedUser=uid;
    if(canonical(rows)!==canonical(next)){rows=next;saveCache();emit();}
    return true;
  } catch (e) { return false; }
}

let indexedRows=null, byKind=new Map(), byId=new Map();
function indexRows(){
 if(indexedRows===rows)return;
 indexedRows=rows;byKind=new Map();byId=new Map();
 for(const row of rows){byId.set(row.id,row);if(!byKind.has(row.kind))byKind.set(row.kind,[]);byKind.get(row.kind).push(row);}
}
export const all=kind=>{indexRows();return [...(byKind.get(kind)||[])];};
export const get=id=>{indexRows();return byId.get(id);};

export function add(kind, data) {
  const s=scope();
  return enqueue(()=>addNow(s,kind, data));
}
async function addNow(s,kind, data) {
  assertScope(s);
  if(offline()||pending.length){const now=new Date().toISOString();return stage({type:'add',row:{id:crypto.randomUUID(),user_id:s.uid,kind,data,created_at:now,updated_at:now}});}
  const { data: row, error } = await sb.from('entries').insert({ kind, data, user_id:s.uid }).select().single();
  if (error) throw error;
  assertScope(s);
  rows = [...rows, row];
  saveCache(); emit();
  return row;
}

// Compare the version observed when the action was requested, not after waiting in the queue.
const conflict = () => new Error('Cette donnée a changé sur un autre appareil. Actualise puis réessaie.');
export function update(id, data) {
  const s=scope(), expected=get(id)?.updated_at;
  return enqueue(()=>updateNow(s,id,data,expected));
}
async function updateNow(s,id,data,expected) {
  assertScope(s);
  if(!expected) throw conflict();
  if(offline()||pending.length){const old=get(id);if(!old||old.updated_at!==expected)throw conflict();return stage({type:'update',expected,row:{...old,data,updated_at:new Date(Math.max(Date.now(),Date.parse(expected)+1)).toISOString()}});}
  const {data:row,error}=await sb.from('entries')
    .update({data,updated_at:new Date().toISOString()})
    .eq('id',id).eq('user_id',s.uid).eq('updated_at',expected).select().maybeSingle();
  if(error) throw error;
  assertScope(s);
  if(!row) throw conflict();
  rows=rows.map(r=>r.id===id?row:r);
  saveCache(); emit();
  return row;
}
export function remove(id) {
  const s=scope(), expected=get(id)?.updated_at;
  return enqueue(async()=>{
    assertScope(s);
    if(!expected) throw conflict();
    if(offline()||pending.length){if(get(id)?.updated_at!==expected)throw conflict();stage({type:'remove',id,expected});return;}
    const {data:row,error}=await sb.from('entries').delete()
      .eq('id',id).eq('user_id',s.uid).eq('updated_at',expected).select('id').maybeSingle();
    if(error) throw error;
    assertScope(s);
    if(!row) throw conflict();
    rows=rows.filter(r=>r.id!==id);
    saveCache(); emit();
  });
}

export function getProfile() {
  const row = rows.find((r) => r.kind === 'profile');
  return { row, data: row ? row.data : {} };
}

export function saveProfile(patch) {
  const s=scope();
  return enqueue(async()=>{
    assertScope(s);
    if(!offline()&&!pending.length&&!(await refreshNow(s))) throw new Error('Synchronisation impossible. Réessaie avec Internet.');
    assertScope(s);
    const {row,data}=getProfile();
    const next={...data,...patch};
    return row?updateNow(s,row.id,next,row.updated_at):addNow(s,'profile',next);
  });
}

// Replay exact IDs and timestamps; a lost acknowledgement must not duplicate an insert.
const canonical=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
async function flush(s){
  while(valid(s)&&pending.length&&!offline()){
    const op=pending[0], id=op.row?.id||op.id;
    const {data:remote,error:readError}=await sb.from('entries').select('*').eq('user_id',s.uid).eq('id',id).maybeSingle();
    if(readError)throw readError;
    assertScope(s);
    const same=remote&&op.row&&Date.parse(remote.updated_at)===Date.parse(op.row.updated_at)&&canonical(remote.data)===canonical(op.row.data);
    if(op.type==='add'&&!same){
      if(remote)throw conflict();
      const {error}=await sb.from('entries').insert(op.row);if(error)throw error;
    }else if(op.type==='update'&&!same){
      if(!remote||Date.parse(remote.updated_at)!==Date.parse(op.expected))throw conflict();
      const {data,error}=await sb.from('entries').update({data:op.row.data,updated_at:op.row.updated_at}).eq('id',id).eq('user_id',s.uid).eq('updated_at',remote.updated_at).select('id').maybeSingle();
      if(error)throw error;if(!data)throw conflict();
    }else if(op.type==='remove'&&remote){
      if(Date.parse(remote.updated_at)!==Date.parse(op.expected))throw conflict();
      const {data,error}=await sb.from('entries').delete().eq('id',id).eq('user_id',s.uid).eq('updated_at',remote.updated_at).select('id').maybeSingle();
      if(error)throw error;if(!data)throw conflict();
    }
    assertScope(s);persistPending(pending.slice(1));
  }
}

export const exportAll = () => ({
  exporté_le: new Date().toISOString(),
  entrées: rows.map(({ kind, data, created_at, updated_at }) => ({ kind, data, created_at, updated_at })),
});

export async function listRecovery(){
 const s=scope();assertScope(s);
 const {data,error}=await sb.from('entry_recovery').select('archive_id,entry_id,kind,deleted_at').eq('user_id',s.uid).order('deleted_at',{ascending:false}).limit(100);
 if(error)throw error;assertScope(s);return data;
}
export function restoreEntry(archiveId){
 const s=scope();
 return enqueue(async()=>{
  assertScope(s);
  if(offline()||pending.length)throw new Error('Synchronise tes sauvegardes avant de restaurer.');
  const {data:a,error}=await sb.from('entry_recovery').select('*').eq('user_id',s.uid).eq('archive_id',archiveId).single();
  if(error)throw error;assertScope(s);
  if(a.kind==='profile')throw new Error('La restauration du profil nécessite une vérification manuelle.');
  const {data:row,error:err}=await sb.from('entries').insert({id:a.entry_id,user_id:s.uid,kind:a.kind,data:a.data,created_at:a.created_at}).select().single();
  if(err){if(err.code==='23505')throw new Error('Cette donnée existe déjà. Aucun écrasement effectué.');throw err;}
  assertScope(s);rows=[...rows.filter(r=>r.id!==row.id),row];saveCache();emit();return row;
 });
}
