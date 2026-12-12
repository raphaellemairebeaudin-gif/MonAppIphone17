import {node,button} from '../core/dom.js';
import {sessionIdentity} from '../core/auth.js';
import {gameProgress,scoreHabits,localDay} from './finance-game-logic.js';
const currency=v=>(Number(v)/100).toLocaleString('fr-CA',{style:'currency',currency:'CAD'});
const tasks=[['review','Vérifier mes achats','J’ai regardé mes transactions.','list'],['plan','Prévoir mes dépenses','J’ai prévu mes prochains achats nécessaires.','calendar'],['pause','Réfléchir avant un achat','J’ai pris le temps de décider si un achat était utile.','shield']];
function bar(ratio,label){const p=node('div','','game-track');p.setAttribute('role','progressbar');p.setAttribute('aria-label',label);p.setAttribute('aria-valuemin','0');p.setAttribute('aria-valuemax','100');p.setAttribute('aria-valuenow',String(Math.floor(ratio*100)));const f=node('div','','game-fill');f.style.width=Math.min(100,Math.max(0,ratio*100))+'%';p.append(f);return p;}
export function createFinanceGame(parent){
 const uid=sessionIdentity()?.uid;const key='mon-espace.finance-game.test.v1:'+uid;
 let state={goal:50000,days:{}},report=null;
 try{const x=JSON.parse(localStorage.getItem(key)||'null');if(x&&Number.isSafeInteger(x.goal)&&x.goal>=100&&x.goal<=100000000&&x.days&&typeof x.days==='object')state=x;}catch{}
 const save=()=>{try{localStorage.setItem(key,JSON.stringify(state));}catch{}};
 const screen=node('section','','game-screen');parent.append(screen);
 function draw(){
  screen.replaceChildren();const today=localDay(),done=Array.isArray(state.days[today])?state.days[today]:[],score=scoreHabits(state.days),p=gameProgress(report,state.goal);
  const header=node('div','','game-top');header.append(node('span','MODE TEST · ÉPARGNE','game-eyebrow'),node('h1','Mon empire','game-title'),node('p','Un petit progrès vaut mieux que la perfection.','game-sub'));screen.append(header);
  const hero=node('section','','game-card game-hero');const head=node('div','','game-between');head.append(node('small','Mon objectif du mois'),node('span',p.estimate?'Estimé':'Vérifié','game-tag'));hero.append(head,node('strong',p.saved==null?'—':currency(p.saved),'game-amount'),node('small','sur '+currency(p.goal)+' à garder ou placer'),bar(p.ratio,'Objectif mensuel'));
  const row=node('div','','game-between');row.append(node('span',p.saved==null?'Données indisponibles':p.percent+' %'),node('span',p.saved==null?'':p.saved>=p.goal?'Objectif atteint':currency(p.goal-p.saved)+' à atteindre'));hero.append(row);
  if(p.net!=null&&p.net<0)hero.append(node('small','Les dépenses sont supérieures aux entrées ce mois-ci. Les dépenses essentielles restent prioritaires.'));
  hero.append(node('small','Estimation du mois : entrées moins dépenses, placements conservés. Aucun gain de marché ni argent qu’on te doit.'));
  const edit=button('Modifier mon objectif','game-action');edit.onclick=()=>{const raw=prompt('Objectif mensuel en dollars',String(state.goal/100));if(raw==null)return;const v=Number(raw.trim().replace(',','.'));if(!Number.isFinite(v)||v<1||v>1000000){alert('Entre un montant de 1 à 1 000 000 $.');return;}state.goal=Math.round(v*100);save();draw();};hero.append(edit);screen.append(hero);
  const level=node('section','','game-card');const levelHead=node('div','','game-between');levelHead.append(node('strong','Niveau '+score.level),node('span',score.points+' XP','game-tag'));level.append(levelHead,bar(score.progress/100,'Progression du niveau'),node('small',score.next+' XP avant le prochain niveau. Les XP ne sont pas de l’argent.'));screen.append(level);
  const mission=node('section','','game-card');const mh=node('div','','game-between');mh.append(node('strong','Missions du jour'),node('small',done.filter(x=>tasks.some(t=>t[0]===x)).length+'/3'));mission.append(mh);
  for(const [id,title,description] of tasks){const checked=done.includes(id),b=button('','game-mission');b.type='button';b.setAttribute('aria-pressed',String(checked));const mark=node('span',checked?'✓':'○','game-check');const copy=node('span','','game-mission-copy');copy.append(node('strong',title),node('small',description));b.append(mark,copy,node('span',checked?'Fait':'+10 XP','game-xp'));b.onclick=()=>{const d=localDay(),current=Array.isArray(state.days[d])?state.days[d]:[];state.days[d]=current.includes(id)?current.filter(x=>x!==id):[...current,id];save();draw();};mission.append(b);}mission.append(node('small','Facultatif · aucun malus si tu prends une journée de pause.'));screen.append(mission);
  const badges=node('section','','game-card');badges.append(node('strong','Mes réussites'));const grid=node('div','','game-badges');for(const [label,active,symbol] of [['Premier pas',score.points>=10,'✦'],['Habitudes',score.points>=100,'◆'],['Mi-parcours',p.saved!=null&&p.ratio>=.5,'◐'],['Objectif atteint',p.saved!=null&&p.ratio>=1,'★']]){const b=node('div','','game-badge'+(active?' unlocked':''));b.append(node('span',symbol),node('small',label),node('small',active?'Acquis':'À découvrir'));grid.append(b);}badges.append(grid);screen.append(badges);
  screen.append(node('small','Version expérimentale : objectif et missions sauvegardés sur cet appareil. Aucun virement, achat ou abonnement.','game-disclaimer'));
 }
 draw();return {update(value){report=value;draw();}};
}
