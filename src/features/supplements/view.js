import * as db from '../../core/db.js?v=246';
import { h, icon, sheet, field, empty, num, toast, errMsg, haptic } from '../../core/ui.js?v=246';
export const meta={label:'Suppléments',icon:'pill'};
const UNITS=['capsules','portions','comprimés','gélules','sachets','g','kg','ml','gummies'];
const stars=d=>Math.max(0,Math.min(5,Number(d.stars??(d.rating==='like'?5:d.rating==='dislike'?2:0))||0));
const validPhoto=s=>typeof s==='string'&&s.length<=110000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
function picture(src){return validPhoto(src)?h('img',{class:'supp-picture',src,alt:'Photo du supplément'}):h('div',{class:'supp-picture supp-placeholder'},icon('pill'));}
function rating(d,onRate){return h('div',{class:'supp-stars',role:'group','aria-label':'Évaluation'},...[1,2,3,4,5].map(n=>h('button',{type:'button',class:n<=stars(d)?'rated':'','aria-label':n+' étoiles','aria-pressed':String(n<=stars(d)),onclick:e=>{e.stopPropagation();onRate(n===stars(d)?0:n,e.currentTarget);}},n<=stars(d)?'★':'☆')));}
async function photo(file){
 if(!file||file.size>25*1024*1024)throw Error('Photo trop volumineuse.');
 const url=URL.createObjectURL(file);
 try{const im=new Image();im.src=url;await im.decode();for(const max of [600,400,250]){const scale=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*scale));cv.height=Math.max(1,Math.round(im.naturalHeight*scale));const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);const src=cv.toDataURL('image/jpeg',.7);if(validPhoto(src))return src;}throw Error('Impossible de compresser la photo.');}finally{URL.revokeObjectURL(url);}
}
export function render(ctx){
 const body=h('div',{class:'supp-card-list'});ctx.main.append(body);ctx.setFab(()=>suppSheet());
 const busy=new Set();
 async function change(id,patch){if(busy.has(id))return;busy.add(id);try{const current=db.get(id);if(!current)return;await db.update(id,{...current.data,...patch(current.data),low:10});haptic();}catch(e){toast(errMsg(e));}finally{busy.delete(id);}}
 function draw(){const all=db.all('supp').sort((a,b)=>String(a.data.name||'').localeCompare(String(b.data.name||''),'fr'));ctx.setHead(meta.label,all.length+' produit'+(all.length>1?'s':''));if(!all.length){body.replaceChildren(empty('Ajoute ton premier supplément','Crée ton inventaire avec une photo et la quantité restante.'));return;}
 body.replaceChildren(...all.map(s=>{const d=s.data,low=num(d.remaining)<=10;
 return h('article',{class:'supp-product-card'},
 h('button',{type:'button',class:'supp-image-button','aria-label':'Modifier '+d.name,onclick:()=>suppSheet(s)},picture(d.photo)),
 h('div',{class:'supp-card-info'},h('button',{type:'button',class:'supp-name',onclick:()=>suppSheet(s)},d.name),
 d.notes?h('p',{class:'supp-note-preview',onclick:()=>suppSheet(s)},d.notes):null,
 h('div',{class:'supp-card-actions'},h('button',{type:'button',class:'pill','aria-label':'Retirer une unité',onclick:()=>change(s.id,v=>({remaining:Math.max(0,num(v.remaining)-1)}))},'−1'),
 h('div',{class:'supp-card-right'},h('div',{class:low?'supp-quantity warn':'supp-quantity'},h('strong',{class:'supp-quantity-number'},String(num(d.remaining))),h('span',{class:'supp-quantity-unit'},(d.unit||'')+' restant'+(num(d.remaining)>1?'s':''))),
 low?h('span',{class:'supp-low'},icon('alert-circle'),'À racheter'):null,
 rating(d,n=>change(s.id,()=>({stars:n})))))));}));}
 function fitNotes(){for(const card of body.querySelectorAll('.supp-product-card')){const note=card.querySelector('.supp-note-preview');if(!note)continue;const info=card.querySelector('.supp-card-info'),name=card.querySelector('.supp-name'),actions=card.querySelector('.supp-card-actions');const line=parseFloat(getComputedStyle(note).lineHeight)||18;const gap=parseFloat(getComputedStyle(info).rowGap)||5;const available=info.clientHeight-name.offsetHeight-actions.offsetHeight-gap*2;const lines=Math.max(1,Math.floor(available/line));note.style.webkitLineClamp=String(lines);note.style.maxHeight=lines*line+'px';}}
 const observer=new ResizeObserver(fitNotes);observer.observe(body);ctx.onLeave(()=>observer.disconnect());
 ctx.onData(()=>{draw();fitNotes();});draw();fitNotes();
}
function suppSheet(existing){
 const d=existing?{...existing.data}:{name:'',remaining:'',unit:'capsules',notes:'',stars:0};
 sheet(existing?'Modifier le supplément':'Nouveau supplément',close=>{
 const err=h('p',{class:'err'}),name=h('input',{placeholder:'Oméga 3',value:d.name}),remaining=h('input',{inputmode:'decimal',placeholder:'60',value:d.remaining}),unitId='units-'+Date.now(),unit=h('input',{list:unitId,value:d.unit}),notes=h('textarea',{rows:3,placeholder:'Goût, effets, marque…'});notes.value=d.notes||'';
 let src=d.photo,loading=false,selected=stars(d);
 const preview=h('div',{class:'supp-photo-preview'},picture(src)),file=h('input',{type:'file',accept:'image/*',hidden:true}),rate=h('div');
 function drawRate(){rate.replaceChildren(rating({stars:selected},n=>{selected=n;drawRate();}));}drawRate();
 file.addEventListener('change',async()=>{if(!file.files?.[0]||loading)return;loading=true;try{src=await photo(file.files[0]);preview.replaceChildren(picture(src));err.textContent='';}catch(e){err.textContent=errMsg(e);}finally{loading=false;file.value='';}});
 return h('div',{},preview,file,h('div',{class:'btnrow'},h('button',{type:'button',class:'btn',onclick:()=>file.click()},'Choisir une photo'),h('button',{type:'button',class:'btn',onclick:()=>{src='';preview.replaceChildren(picture(src));}},'Retirer la photo')),field('Nom',name),field('Quantité restante',remaining),field('Unité',unit),h('datalist',{id:unitId},UNITS.map(u=>h('option',{value:u}))),h('span',{class:'hint'},'Alerte automatique à 10 unités ou moins.'),rate,field('Notes',notes),err,h('div',{class:'btnrow'},existing?h('button',{type:'button',class:'btn danger',onclick:async()=>{if(!confirm('Supprimer ce supplément ?'))return;try{await db.remove(existing.id);close();}catch(e){toast(errMsg(e));}}},'Supprimer'):null,h('button',{type:'button',class:'btn primary',onclick:async e=>{const b=e.currentTarget;if(b.disabled||loading)return;const n=name.value.trim();if(!n){err.textContent='Donne un nom au produit.';return;}if(!/^\d+(?:[.,]\d+)?$/.test(remaining.value.trim())||!Number.isFinite(Number(remaining.value.replace(',','.')))){err.textContent='Entre une quantité positive ou nulle.';return;}b.disabled=true;try{const data={...(existing?db.get(existing.id)?.data||d:d),name:n,remaining:num(remaining.value),unit:unit.value.trim(),low:10,stars:selected,photo:src||'',notes:notes.value.trim()};if(existing)await db.update(existing.id,data);else await db.add('supp',data);haptic('success');close();}catch(e){err.textContent=errMsg(e);}finally{b.disabled=false;}}},'Enregistrer')));
 });
}
export function quickSupplement(){suppSheet();}
