self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith('mon-app-'))await caches.delete(key);await self.clients.claim();})()));

self.addEventListener('push',e=>{
 let body='Tu as un rappel à consulter.',kind='daily';
 try{const p=e.data?.json();if(typeof p?.body==='string'&&p.body.length<=200)body=p.body;if(['tasks','goals','life','agent_advice','overdue_tasks','overdue_goals'].includes(p?.kind))kind=p.kind;}catch{}
 const overdue=kind.startsWith('overdue_'),page=['tasks','overdue_tasks'].includes(kind)?'tasks':['goals','overdue_goals'].includes(kind)?'goals':['life','agent_advice'].includes(kind)?'agent':'tasks';
 const title=({tasks:'Rappel de tâche',goals:'Rappel d’objectif',life:'Conseil de ton agent',agent_advice:'Conseil de ton agent',daily:'Rappel',overdue_tasks:'⚠️ Tâches en retard',overdue_goals:'⚠️ Objectifs en retard'})[kind];
 e.waitUntil(self.registration.showNotification(title,{body,tag:overdue?'mon-espace-'+kind:['tasks','agent_advice'].includes(kind)?'mon-espace-'+kind+'-'+Date.now():'mon-espace-'+kind,data:{page},...(overdue?{renotify:true,silent:false}: {})}));
});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{const target=new URL('./',self.registration.scope).href;for(const c of await self.clients.matchAll({type:'window',includeUncontrolled:true})){if(c.url.startsWith(target)){await c.focus();c.postMessage({type:'notification-navigation',page:['tasks','goals','life','agent'].includes(e.notification.data?.page)?e.notification.data.page:'life'});return;}}await self.clients.openWindow(target+'?page='+(['tasks','goals','life','agent'].includes(e.notification.data?.page)?e.notification.data.page:'life'));})());});
