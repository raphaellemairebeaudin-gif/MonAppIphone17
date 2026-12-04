import {data} from '../core/data.js';
import {node,button,field,statusNode,idQuery} from '../core/dom.js';
import {domains} from './review-engine.js';
import {loadGoals,goalStatus} from './goals.js';
export function renderGoals(root,back){
 const box=node('section','','organizer'),list=node('div','','list'),status=statusNode(),form=node('form'),title=node('input'),domain=node('select'),unit=node('input'),target=node('input'),progress=node('input'),date=node('input'),step=node('textarea'),save=node('button','Enregistrer','primary'),cancel=button('Annuler'),backButton=button('← Ma vie');
 title.required=true;title.maxLength=200;unit.required=true;unit.maxLength=40;step.maxLength=500;date.type='date';
 for(const [key,name] of Object.entries(domains)){const o=node('option',name);o.value=key;domain.append(o);}
 for(const n of [target,progress]){n.type='number';n.min='0';n.max='1000000000';n.step='0.01';n.required=true;}
 target.min='0.01';progress.value='0';
 form.append(field('Objectif',title),field('Domaine',domain),field('Unité (ex. $, séances, heures)',unit),field('Cible',target),field('Progression actuelle',progress),field('Échéance (facultative)',date),field('Prochaine action',step),save,cancel);
 box.append(backButton,node('h1','Objectifs'),node('p','Mesure ta progression et indique ta prochaine action.'),status,list,form);root.append(box);backButton.onclick=back;
 let editing=null,busy=false;
 function reset(){editing=null;form.reset();progress.value='0';}cancel.onclick=reset;
 async function load(){try{const rows=await loadGoals();if(!box.isConnected)return;list.replaceChildren();status.textContent=rows.length+' objectif(s)'+(rows.length===5000?' (limite de lecture)':'');for(const g of rows){const s=goalStatus(g),item=node('section','','panel'),meter=node('progress'),edit=button('Modifier'),del=button('Supprimer');meter.max=100;meter.value=s.percent;meter.setAttribute('aria-label','Progression '+g.title);item.append(node('strong',g.title),node('p',s.percent+' % · '+g.progress+' / '+g.target+' '+g.unit),meter,node('small',s.state==='done'?'Atteint':s.state==='late'?'Échéance dépassée':g.due_date||'Sans échéance'),node('p',g.next_step),edit,del);edit.onclick=()=>{editing=g.id;title.value=g.title;domain.value=g.domain;unit.value=g.unit;target.value=g.target;progress.value=g.progress;date.value=g.due_date||'';step.value=g.next_step;title.focus();};del.onclick=async()=>{if(busy||!confirm('Supprimer cet objectif ?'))return;busy=true;try{await data('personal_goals',idQuery(g.id),'DELETE');if(editing===g.id)reset();await load();}catch{status.textContent='Suppression non confirmée.';}finally{busy=false;}};list.append(item);}}catch{status.textContent='Objectifs indisponibles.';}}
 form.onsubmit=async e=>{e.preventDefault();if(busy||!title.value.trim()||!unit.value.trim())return;busy=true;save.disabled=true;try{const rows=await data('personal_goals',editing?idQuery(editing):'',editing?'PATCH':'POST',{title:title.value.trim(),domain:domain.value,unit:unit.value.trim(),target:Number(target.value),progress:Number(progress.value),due_date:date.value||null,next_step:step.value.trim()});if(!rows?.length)throw Error();reset();await load();}catch{status.textContent='Enregistrement non confirmé.';}finally{busy=false;save.disabled=false;}};load();
}
