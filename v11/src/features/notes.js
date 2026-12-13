import {sessionIdentity} from '../core/auth.js';
import {RICH_LIMIT} from './note-photo.js?v=9.37';
import {attachRichEditor} from './note-rich.js?v=9.43';
import {icon} from '../core/icons.js';import {data} from '../core/data.js';import {node,button,field,statusNode,idQuery} from '../core/dom.js';
export function renderNotes(root){const box=node('section','','organizer notes-screen'),status=statusNode(),list=node('div','','list'),search=node('input'),add=button('','notes-add'),form=node('form'),title=node('input'),body=node('div'),actions=node('div','','actions'),save=node('button','Enregistrer','primary'),cancel=button('Fermer'),del=button('Supprimer');const prefKey='mon-espace:notes-ui:'+sessionIdentity()?.uid;let prefs={};try{prefs=JSON.parse(localStorage.getItem(prefKey)||'{}')||{};}catch{}let layout=prefs.layout==='grid'?'grid':'list',pinned=new Set(Array.isArray(prefs.pinned)?prefs.pinned:[]),rows=[],selected=null,busy=false,dirty=false,lastLoad=0,loading=null,loadRevision=0;search.type='search';search.placeholder='Rechercher une note';search.setAttribute('aria-label','Rechercher');title.required=true;title.maxLength=200;body.contentEditable='true';body.setAttribute('role','textbox');body.setAttribute('aria-multiline','true');body.setAttribute('spellcheck','true');const editorBar=node('div','','note-editor-bar'),editorLabel=node('span','Note','note-editor-label');
const glyph=(name,path)=>{const svg=icon(name);if(path)svg.querySelector('path').setAttribute('d',path);return svg;};
cancel.className='note-editor-control';cancel.replaceChildren(glyph('back'));cancel.setAttribute('aria-label','Retour aux notes');
del.className='note-editor-control note-editor-delete';del.replaceChildren(glyph('notes','M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7'));del.setAttribute('aria-label','Supprimer la note');
save.className='note-editor-save';save.replaceChildren(glyph('tasks','m5 12 4 4 10-10'),node('span','Enregistrer'));actions.className='actions note-editor-actions';actions.append(save);editorBar.append(cancel,editorLabel,del);title.placeholder='Titre';title.setAttribute('aria-label','Titre');body.dataset.placeholder='Commence à écrire…';body.setAttribute('aria-label','Note');form.id='note-editor-form';save.setAttribute('form',form.id);title.classList.add('note-title-input');body.classList.add('note-body-input');
const writingScroll=node('div','','note-writing-scroll'),writingSurface=node('div','','note-writing-surface'),tools=node('div','','note-format-toolbar');
tools.setAttribute('role','toolbar');tools.setAttribute('aria-label','Outils d’écriture');
writingSurface.append(body);writingScroll.append(title,writingSurface);form.append(editorBar,writingScroll,tools,actions);
const rich=attachRichEditor(body,tools,()=>{dirty=true;scheduleAuto();},(message,pending)=>{status.textContent=message;save.disabled=pending||busy;});
form.hidden=true;const browse=node('div','','notes-browser'),toolbar=node('div','','notes-toolbar'),searchShell=node('div','','notes-search'),count=node('p','','notes-count'),footer=node('div','','notes-footer');
const magnifier=icon('notes');magnifier.querySelector('path').setAttribute('d','M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0Zm-1 5 5 5');searchShell.append(magnifier,search);const heading=node('h1','Notes','v10-title'),layoutToggle=button('Grille','notes-layout-toggle');layoutToggle.setAttribute('aria-label','Alterner entre liste et grille');function storePrefs(){try{localStorage.setItem(prefKey,JSON.stringify({layout,pinned:[...pinned]}));}catch{}}layoutToggle.textContent=layout==='list'?'Grille':'Liste';browse.classList.toggle('notes-grid-mode',layout==='grid');layoutToggle.onclick=()=>{layout=layout==='list'?'grid':'list';layoutToggle.textContent=layout==='list'?'Grille':'Liste';browse.classList.toggle('notes-grid-mode',layout==='grid');storePrefs();showList();};toolbar.append(count,layoutToggle);
add.append(icon('plus'));add.setAttribute('aria-label','Créer une note');footer.classList.add('everyday-dock');footer.append(add);browse.append(heading,searchShell,toolbar,list,footer);box.append(status,browse,form);root.append(box);
const monthFormat=new Intl.DateTimeFormat('fr-CA',{month:'long',year:'numeric'}),dateFormat=new Intl.DateTimeFormat('fr-CA',{day:'numeric',month:'short'});
function dateInfo(value){const date=new Date(value);if(!value||!Number.isFinite(date.getTime()))return {key:'unknown',label:'Sans date',short:''};return {key:date.getFullYear()+'-'+date.getMonth(),label:monthFormat.format(date),short:dateFormat.format(date)};}
function showList(){
 const term=search.value.trim().toLocaleLowerCase('fr');list.replaceChildren();
 const found=rows.filter(x=>(String(x.title||'')+' '+String(x.body||'')).toLocaleLowerCase('fr').includes(term));
 count.textContent=found.length+' '+(found.length===1?'note':'notes')+(term?' trouvée'+(found.length===1?'':'s'):'');
 if(!found.length){const empty=node('div','','empty-state');const symbol=node('span','','empty-symbol');symbol.append(icon('notes'));empty.append(symbol,node('strong',term?'Aucun résultat':'Tes idées commencent ici'),node('p',term?'Essaie une autre recherche.':'Crée ta première note.'));list.append(empty);return;}
 let key=null,group=null;
 for(const row of [...found].sort((a,b)=>Number(pinned.has(b.id))-Number(pinned.has(a.id)))){const info=pinned.has(row.id)?{key:'pinned',label:'Épinglées',short:dateInfo(row.created_at).short}:dateInfo(row.created_at);if(info.key!==key){key=info.key;const section=node('section','','notes-month');section.append(node('h2',info.label,'notes-month-title'));group=node('div','','notes-month-list');section.append(group);list.append(section);}
 const b=button('','note-open');const copy=node('span','','notes-preview-copy'),meta=node('span','','notes-preview-meta');copy.append(node('strong',row.title||'Sans titre'),node('small',String(row.body||'').replace(/\s+/g,' ').trim().slice(0,140)||'Note vide'));if(info.short)meta.append(node('span',info.short));meta.append(icon('chevron'));b.append(copy,meta);b.addEventListener('click',()=>open(row));const wrap=node('div','','note-card-wrap'),pin=button(pinned.has(row.id)?'Désépingler':'Épingler','note-pin');pin.setAttribute('aria-label',(pinned.has(row.id)?'Désépingler ':'Épingler ')+(row.title||'Note'));pin.onclick=()=>{if(pinned.has(row.id))pinned.delete(row.id);else pinned.add(row.id);storePrefs();showList();};wrap.append(b,pin);group.append(wrap);}
}
function load(force=false){if(loading&&!force)return loading;const revision=++loadRevision;const promise=(async()=>{try{const next=await data('personal_notes','?select=id,title,body,created_at&order=created_at.desc,id.desc&limit=500');if(!box.isConnected||revision!==loadRevision)return;const changed=!lastLoad||JSON.stringify(next)!==JSON.stringify(rows);rows=next;lastLoad=Date.now();if(changed)showList();status.textContent='';}catch{if(box.isConnected&&revision===loadRevision)status.textContent='Impossible d’actualiser les notes.';}})();loading=promise;promise.finally(()=>{if(loading===promise)loading=null;});return promise;}
async function open(row=null){if(busy)return;if(row){busy=true;status.textContent='';try{const full=await data('personal_notes',idQuery(row.id)+'&select=id,title,body,rich_body,created_at&limit=1');if(!box.isConnected||box.closest('[hidden]'))return;if(!full?.length)throw Error();row=full[0];}catch{status.textContent='Impossible d’ouvrir la note.';return;}finally{busy=false;}}selected=row?.id||null;title.value=row?.title||'';rich.load(row);dirty=false;editorLabel.textContent=row?'Modifier la note':'Nouvelle note';form.hidden=false;if(!matchMedia('(prefers-reduced-motion: reduce)').matches)form.animate?.([{opacity:.2,transform:'scale(.985)'},{opacity:1,transform:'none'}],{duration:220,easing:'ease-out'});box.classList.add('editing-note');browse.hidden=true;del.hidden=!selected;status.textContent='';root.closest('#page').scrollTop=0;writingScroll.scrollTop=0;if(!row)title.focus({preventScroll:true});}
function close(){clearTimeout(autoTimer);rich.clearPhotoSelection();rich.cancelPhoto();document.activeElement?.blur();form.hidden=true;box.classList.remove('editing-note');browse.hidden=false;selected=null;dirty=false;root.closest('#page').scrollTop=0;}
let autoTimer=0;function scheduleAuto(){clearTimeout(autoTimer);if(selected&&!form.hidden)autoTimer=setTimeout(autoSave,1600);}async function autoSave(){if(!selected||form.hidden||!dirty||busy||rich.isPhotoPending()||!title.value.trim())return;const id=selected,content=rich.read(),name=title.value.trim();if(content.body.length>50000||new TextEncoder().encode(content.rich_body).length>RICH_LIMIT)return;busy=true;save.disabled=true;try{const result=await data('personal_notes',idQuery(id),'PATCH',{title:name,...content});if(!result?.length)throw Error();if(selected===id){const now=rich.read();dirty=title.value.trim()!==name||now.rich_body!==content.rich_body;status.textContent=dirty?'':'Enregistrée automatiquement';}}catch{status.textContent='Enregistrement automatique indisponible.';}finally{busy=false;save.disabled=false;if(dirty&&selected===id&&title.value.trim()!==name)scheduleAuto();}}form.addEventListener('input',()=>{dirty=true;scheduleAuto();});search.addEventListener('input',showList);add.onclick=()=>open();let discardDialog=null;
cancel.onclick=()=>{
 if(busy||discardDialog?.open)return;
 if(!dirty){close();load(true);return;}
 document.activeElement?.blur();
 const dialog=node('dialog','','thread-context thread-confirm'),card=node('div','','thread-confirm-content'),h=node('h3','Quitter sans enregistrer ?'),p=node('p','Les modifications non enregistrées seront perdues.','thread-confirm-description'),buttons=node('div','','thread-confirm-actions'),stay=button('Continuer','thread-confirm-cancel'),leave=button('Quitter','thread-delete');
 buttons.append(stay,leave);card.append(h,p,buttons);dialog.append(card);dialog.setAttribute('aria-label','Quitter sans enregistrer');discardDialog=dialog;document.body.append(dialog);
 stay.onclick=()=>dialog.close();leave.onclick=()=>{dialog.close();close();};dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});dialog.addEventListener('close',()=>{discardDialog=null;dialog.remove();if(cancel.isConnected&&!cancel.closest('[hidden]'))cancel.focus({preventScroll:true});},{once:true});dialog.showModal();stay.focus({preventScroll:true});
};
form.addEventListener('submit',async e=>{e.preventDefault();if(busy||rich.isPhotoPending()||!title.value.trim())return;busy=true;save.disabled=true;const content=rich.read();if(content.body.length>50000||new TextEncoder().encode(content.rich_body).length>RICH_LIMIT){busy=false;save.disabled=false;status.textContent='La note dépasse la limite de stockage (4 Mo).';return;}const payload={title:title.value.trim(),...content};title.disabled=true;rich.setBusy(true);try{const result=await data('personal_notes',selected?idQuery(selected):'',selected?'PATCH':'POST',payload);if(!result?.length)throw Error();close();await load(true);status.textContent='Note enregistrée.';}catch{status.textContent='Note non enregistrée.';}finally{busy=false;save.disabled=false;title.disabled=false;rich.setBusy(false);}});
// Reuse the exact discussion-confirmation classes and top-layer dialog.
let deleteDialog=null;
del.onclick=()=>{
 if(busy||!selected||deleteDialog?.open)return;
 const id=selected,note=rows.find(r=>r.id===id);
 document.activeElement?.blur();
 const dialog=node('dialog','','thread-context thread-confirm');
 const card=node('div','','thread-confirm-content');
 const heading=node('h3','Supprimer la note ?');
 const description=node('p','La note « '+(note?.title||'Sans titre')+' » sera supprimée définitivement.','thread-confirm-description');
 const feedback=node('p','','thread-confirm-status');feedback.setAttribute('role','status');
 const buttons=node('div','','thread-confirm-actions');
 const back=button('Annuler','thread-confirm-cancel'),remove=button('Supprimer','thread-delete');
 buttons.append(back,remove);card.append(heading,description,feedback,buttons);dialog.append(card);
 dialog.setAttribute('aria-label','Supprimer la note');
 deleteDialog=dialog;document.body.append(dialog);
 back.onclick=()=>{if(!busy)dialog.close();};
 dialog.addEventListener('click',e=>{if(e.target===dialog&&!busy)dialog.close();});
 dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});
 dialog.addEventListener('close',()=>{if(deleteDialog===dialog)deleteDialog=null;dialog.remove();if(del.isConnected&&!del.closest('[hidden]'))del.focus({preventScroll:true});},{once:true});
 remove.onclick=async()=>{
  if(busy||selected!==id||!box.isConnected||!dialog.open)return;
  busy=true;del.disabled=back.disabled=remove.disabled=true;save.disabled=true;remove.textContent='Suppression…';dialog.setAttribute('aria-busy','true');feedback.textContent='';
  try{
   await data('personal_notes',idQuery(id),'DELETE');
   const remaining=await data('personal_notes',idQuery(id)+'&select=id&limit=1');
   if(!Array.isArray(remaining)||remaining.length)throw Error('Suppression non confirmée');
   if(dialog.open)dialog.close();
   pinned.delete(id);storePrefs();if(box.isConnected&&selected===id){close();await load(true);}
  }catch{if(dialog.open)feedback.textContent='La suppression n’a pas été confirmée. Tu peux réessayer.';}
  finally{busy=false;del.disabled=back.disabled=remove.disabled=save.disabled=false;remove.textContent='Supprimer';dialog.removeAttribute('aria-busy');}
 };
 dialog.showModal();back.focus({preventScroll:true});
};
load();return {create(){if(form.hidden)add.click();},suspend(){clearTimeout(autoTimer);rich.clearPhotoSelection();rich.cancelPhoto();if(deleteDialog?.open&&!busy)deleteDialog.close();if(discardDialog?.open)discardDialog.close();},resume(){if(!busy&&form.hidden&&Date.now()-lastLoad>15000)load();}};}
