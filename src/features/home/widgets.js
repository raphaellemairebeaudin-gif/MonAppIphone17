import * as db from '../../core/db.js?v=244';
import { today, fmtDate, num } from '../../core/ui.js?v=244';

const completed = () => db.all('workout').filter(w => w.data.date && w.data.date <= today() && (w.data.status === 'completed' || !w.data.status)).sort((a,b)=>b.data.date.localeCompare(a.data.date));
const upcoming = () => db.all('workout').filter(w=>w.data.date >= today() && (w.data.status==='planned' || (!w.data.status && w.data.date>today()))).sort((a,b)=>a.data.date.localeCompare(b.data.date));
const recentNotes = () => db.all('note').sort((a,b)=>(b.updated_at||'').localeCompare(a.updated_at||''));
const lowSupp = () => db.all('supp').filter(s=>num(s.data.remaining)<=10);
const weekStart = () => { const d=new Date(); d.setDate(d.getDate()-(d.getDay()+6)%7); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const weekly = () => completed().filter(w=>w.data.date>=weekStart());
const workoutName = w => w ? (w.data.name||'Séance')+' · '+fmtDate(w.data.date) : 'Aucune';
export const widgets = [
 {id:'train-summary',shortTitle:'Bilan gym',group:'Entraînement',title:'Bilan entraînement',icon:'barbell',route:'train',wide:true,read:()=>[[String(weekly().length),'Séances cette semaine'],['Prochaine',workoutName(upcoming()[0])],['Dernière',workoutName(completed()[0])]]},
 {id:'train-volume',shortTitle:'Activité',group:'Entraînement',title:'Activité de la semaine',icon:'activity',route:'train',wide:true,read:()=>{const ws=weekly();return [[String(ws.length),'Séances'],[String(ws.reduce((n,w)=>n+(w.data.exercises||[]).length,0)),'Exercices réalisés'],[String(completed().length),'Séances au total']];}},
 {id:'notes-summary',shortTitle:'Notes',group:'Notes',title:'Aperçu des notes',icon:'notes',route:'notes',wide:true,read:()=>[[String(recentNotes().length),'Notes'],[String(db.all('note_folder').length),'Dossiers'],['Dernière note',recentNotes()[0]?.data.title||'Aucune']]},
 {id:'notes-list',shortTitle:'Récentes',group:'Notes',title:'Notes récentes',icon:'note',route:'notes',wide:true,read:()=>{const ns=recentNotes().slice(0,3);return ns.length?ns.map(n=>[n.data.title||'Sans titre',n.updated_at?fmtDate(n.updated_at.slice(0,10)):'']):[['Aucune note','Tes notes apparaîtront ici']];}},
 {id:'supp-summary',shortTitle:'Suppléments',group:'Suppléments',title:'Bilan des suppléments',icon:'pill',route:'supp',wide:true,read:()=>[[String(db.all('supp').length),'Produits suivis'],[String(lowSupp().length),'À racheter'],[String(db.all('supp').filter(s=>(s.data.stars??(s.data.rating==='like'?5:0))>=4).length),'Produits aimés']]},
 {id:'supp-list',shortTitle:'Stocks',group:'Suppléments',title:'Stocks à surveiller',icon:'shopping-cart',route:'supp',wide:true,read:()=>{const ss=lowSupp().sort((a,b)=>num(a.data.remaining)-num(b.data.remaining));return ss.length?ss.slice(0,3).map(s=>[s.data.name||'Produit',num(s.data.remaining)+' '+(s.data.unit||'unités')+' restantes']):[['Aucun stock faible','Inventaire à jour']];}},
 {id:'budget-summary',shortTitle:'Budget',group:'Budget',title:'Aperçu financier',icon:'wallet',route:'budget',wide:true,read:()=>[[String(db.all('bank_account').length),'Comptes bancaires'],[String(db.all('investment_account').length),'Placements'],[String(db.all('bank_event').filter(e=>String(e.data.date||'').startsWith(today().slice(0,7))).length),'Opérations ce mois-ci']]},
 {id:'daily-summary',shortTitle:'Bilan',group:'Vue d’ensemble',title:'Mon tableau de bord',icon:'layout-grid',wide:true,read:()=>[[String(weekly().length),'Séances cette semaine'],[String(recentNotes().length),'Notes'],[String(lowSupp().length),'Suppléments à racheter'],[String(db.all('bank_account').length),'Comptes bancaires']]},

 {id:'train-week',shortTitle:'Séances',group:'Entraînement',title:'Séances cette semaine',icon:'barbell',route:'train',read:()=>[String(completed().filter(w=>w.data.date>=weekStart()).length),'Séances terminées']},
 {id:'train-next',shortTitle:'À venir',group:'Entraînement',title:'Prochaine séance',icon:'calendar',route:'train',read:()=>{const w=upcoming()[0];return w?[w.data.name||'Séance',fmtDate(w.data.date)]:['Aucune','Séance planifiée'];}},
 {id:'train-last',shortTitle:'Dernière',group:'Entraînement',title:'Dernière séance',icon:'history',route:'train',read:()=>{const w=completed()[0];return w?[w.data.name||'Séance',fmtDate(w.data.date)]:['Aucune','Séance terminée'];}},
 {id:'notes-recent',shortTitle:'Dernière note',group:'Notes',title:'Dernière note',icon:'note',route:'notes',read:()=>{const n=recentNotes()[0];return n?[n.data.title||'Sans titre','Dernière modification'] : ['Aucune','Note enregistrée'];}},
 {id:'notes-count',shortTitle:'Notes',group:'Notes',title:'Mes notes',icon:'notes',route:'notes',read:()=>[String(db.all('note').length),'Notes enregistrées']},
 {id:'supp-stock',shortTitle:'Inventaire',group:'Suppléments',title:'Inventaire',icon:'pill',route:'supp',read:()=>[String(db.all('supp').length),'Produits suivis']},
 {id:'supp-low',shortTitle:'À racheter',group:'Suppléments',title:'À racheter',icon:'shopping-cart',route:'supp',read:()=>[String(lowSupp().length),lowSupp().length?'Produits en stock faible':'Aucun stock faible']},
 {id:'budget-accounts',shortTitle:'Comptes',group:'Budget',title:'Mes comptes',icon:'wallet',route:'budget',read:()=>[String(db.all('bank_account').length),'Comptes bancaires']},
 {id:'budget-invest',shortTitle:'Placements',group:'Budget',title:'Placements',icon:'chart-line',route:'budget',read:()=>[String(db.all('investment_account').length),'Comptes de placement']}
];
