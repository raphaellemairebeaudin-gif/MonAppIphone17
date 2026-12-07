import {data} from './data.js?v=6.2';
export function threadFilter(id){if(id===null)return 'thread_id=is.null';if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))throw Error('Discussion invalide');return 'thread_id=eq.'+id;}
export async function listThreads(){return await data('agent_threads','?select=id,title,created_at&order=created_at.desc,id.desc&limit=500');}
export async function newThread(){const rows=await data('agent_threads','','POST',{title:'Nouvelle discussion'});if(!rows?.length)throw Error();return rows[0];}
export async function nameThread(id,text){if(!id)return;const title=text.trim().replace(/\s+/g,' ').slice(0,80);if(title)await data('agent_threads','?id=eq.'+id+'&title=eq.Nouvelle%20discussion','PATCH',{title});}

export async function deleteThread(id){threadFilter(id);if(id===null)throw Error('La discussion principale est protégée');await data('agent_threads','?id=eq.'+id,'DELETE');const rows=await data('agent_threads','?select=id&id=eq.'+id+'&limit=1');if(!Array.isArray(rows)||rows.length)throw Error('Suppression non confirmée');}
