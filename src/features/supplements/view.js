import * as db from '../../core/db.js?v=246';
import { h, icon, sheet, field, empty, num, toast, errMsg, haptic } from '../../core/ui.js?v=246';
export const meta={label:'Suppléments',icon:'pill'};
const UNITS=['capsules','portions','comprimés','gélules','sachets','g','kg','ml','gummies'];
const stars=d=>Math.max(0,Math.min(5,Number(d.stars??(d.rating==='like'?5:d.rating==='dislike'?2:0))||0));
const validPhoto=s=>typeof s==='string'&&s.length<=110000&&/^data:image\/(?:jpeg|webp|png);base64,[A-Za-z0-9+/=]+$/.test(s);
function picture(src){return validPhoto(src)?h('img',{class:'supp-picture',src,alt:'Photo du supplément'}):h('div',{class:'supp-picture supp-placeholder'},icon('pill'));}
function rating(d,onRate){return h('div',{class:'supp-stars',role:'group','aria-label':'Évaluation'},...[1,2,3,4,5].map(n=>h('button',{type:'button',class:n<=stars(d)?'rated':'','aria-label':n+' étoiles','aria-pressed':String(n<=stars(d)),onclick:e=>{e.stopPropagation();onRate(n===stars(d)?0:n,e.currentTarget);}},n<=stars(d)?'★':'☆')));}
async function photo(file){
 if(!file||file.size>25*1024*1024)throw Error('Photo trop volumineuse.');
 const url=URL.createObjectURL(file);
 try{const im=new Image();im.src=url;await deadline(im.decode(),15000);for(const max of [600,400,250]){const scale=Math.min(1,max/Math.max(im.naturalWidth,im.naturalHeight));const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*scale));cv.height=Math.max(1,Math.round(im.naturalHeight*scale));const g=cv.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,cv.width,cv.height);g.drawImage(im,0,0,cv.width,cv.height);const src=cv.toDataURL('image/jpeg',.7);if(validPhoto(src))return src;}throw Error('Impossible de compresser la photo.');}finally{URL.revokeObjectURL(url);}
}
// Lazy local inference; no photo is sent to a segmentation server.
let engineJob=null;
function deadline(job,ms){let timer;return Promise.race([job,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Délai de traitement dépassé')),ms);})]).finally(()=>clearTimeout(timer));}
async function segment(input){
 if(engineJob)throw Error('Un traitement est déjà en cours');
 const job=(async()=>{const {removeBackground}=await import('https://esm.sh/@imgly/background-removal@1.7.0');return removeBackground(input);})();
 engineJob=job;
 job.then(()=>{if(engineJob===job)engineJob=null;},()=>{if(engineJob===job)engineJob=null;});
 return deadline(job,90000);
}
async function cutout(file,original){
 original=original||await photo(file);
 try{
  const input=await (await fetch(original)).blob();
  const result=await segment(input);
  const url=URL.createObjectURL(result);
  try{
   const im=new Image();im.src=url;await im.decode();
   const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;
   const g=cv.getContext('2d');g.drawImage(im,0,0);
   const pixels=g.getImageData(0,0,cv.width,cv.height),data=pixels.data;
   // Reject ambiguous masks rather than removing parts of a product.
   const total=cv.width*cv.height,seen=new Uint8Array(total),queue=new Int32Array(total);
   let largest=0,foreground=0,second=0;
   for(let i=0;i<total;i++){
    if(data[i*4+3]<=96)continue;
    foreground++;if(seen[i])continue;
    let head=0,tail=1;queue[0]=i;seen[i]=1;
    while(head<tail){const j=queue[head++],x=j%cv.width;
     for(const k of [x>0?j-1:-1,x<cv.width-1?j+1:-1,j-cv.width,j+cv.width]){
      if(k>=0&&k<total&&!seen[k]&&data[k*4+3]>96){seen[k]=1;queue[tail++]=k;}
     }
    }
    if(tail>largest){second=largest;largest=tail;}else second=Math.max(second,tail);
   }
   if(!foreground||largest/foreground<.88||second/foreground>.08)throw Error('Plusieurs sujets détectés');
   let x0=cv.width,y0=cv.height,x1=-1,y1=-1,count=0;
   for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++)if(data[(y*cv.width+x)*4+3]>48){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);count++;}
   if(count<cv.width*cv.height*.015||count>cv.width*cv.height*.98)throw Error('Détourage incertain');
   // Estimate the container axis from the central silhouette, not the label.
   const rows=[],height=y1-y0+1,width=x1-x0+1;
   for(let y=Math.ceil(y0+height*.22);y<=y0+height*.78;y++){
    let l=cv.width,r=-1;for(let x=x0;x<=x1;x++)if(data[(y*cv.width+x)*4+3]>160){l=Math.min(l,x);r=Math.max(r,x);}
    if(r-l>width*.45)rows.push([y,(l+r)/2]);
   }
   let angle=0;
   if(rows.length>height*.35&&height>width*1.05&&x0>1&&x1<cv.width-2&&y0>1&&y1<cv.height-2){
    const my=rows.reduce((s,p)=>s+p[0],0)/rows.length,mx=rows.reduce((s,p)=>s+p[1],0)/rows.length;
    const den=rows.reduce((s,p)=>s+(p[0]-my)**2,0);
    const slope=den?rows.reduce((s,p)=>s+(p[0]-my)*(p[1]-mx),0)/den:0;
    const error=Math.sqrt(rows.reduce((s,p)=>s+(p[1]-mx-slope*(p[0]-my))**2,0)/rows.length);
    const candidate=Math.atan(slope);
    if(error<width*.025&&Math.abs(candidate)>=Math.PI/180&&Math.abs(candidate)<=12*Math.PI/180)angle=candidate;
   }
   // Mild horizontal keystone correction from reliable silhouette edges.
   // A cylindrical container's actual yaw cannot be inferred from its outline.
   const w=x1-x0+1,h=y1-y0+1;
   let keystone=0;
   if(rows.length>height*.35&&x0>1&&x1<cv.width-2&&y0>1&&y1<cv.height-2){
    const samples=[];
    for(let y=Math.ceil(y0+h*.28);y<y0+h*.72;y++){
     let l=cv.width,r=-1;for(let x=x0;x<=x1;x++)if(data[(y*cv.width+x)*4+3]>160){l=Math.min(l,x);r=Math.max(r,x);}
     if(r-l>w*.65)samples.push([(y-y0)/h,(r-l)/w]);
    }
    if(samples.length>h*.35){
     const mt=samples.reduce((s,p)=>s+p[0],0)/samples.length,mv=samples.reduce((s,p)=>s+p[1],0)/samples.length;
     const den=samples.reduce((s,p)=>s+(p[0]-mt)**2,0);
     const slope=den?samples.reduce((s,p)=>s+(p[0]-mt)*(p[1]-mv),0)/den:0;
     const error=Math.sqrt(samples.reduce((s,p)=>s+(p[1]-mv-slope*(p[0]-mt))**2,0)/samples.length);
     if(error<.012&&Math.abs(slope)>.035&&Math.abs(slope)<.14)keystone=slope;
    }
   }
   const corrected=keystone?document.createElement('canvas'):null;
   if(corrected){corrected.width=w;corrected.height=h;
   const cg=corrected.getContext('2d');cg.imageSmoothingQuality='high';
   for(let y=0;y<h;y++){
    const factor=1/(1+keystone*(y/Math.max(1,h-1)-.5));
    const dw=w*factor/(1/(1-Math.abs(keystone)*.5));
    cg.drawImage(cv,x0,y0+y,w,1,(w-dw)/2,y,dw,1);
   }
   }
   for(const size of [384,256,192,128]){
    const out=document.createElement('canvas');out.width=out.height=size;
    const rw=Math.abs(w*Math.cos(angle))+Math.abs(h*Math.sin(angle)),rh=Math.abs(h*Math.cos(angle))+Math.abs(w*Math.sin(angle));
    const scale=size*.92/Math.max(rw,rh),dw=w*scale,dh=h*scale;
    const og=out.getContext('2d');og.imageSmoothingQuality='high';og.translate(size/2,size/2);og.rotate(angle);og.drawImage(keystone?corrected:cv,keystone?0:x0,keystone?0:y0,w,h,-dw/2,-dh/2,dw,dh);
    for(const mime of ['image/webp','image/png']){
     const src=out.toDataURL(mime,.85);if(validPhoto(src)&&!src.startsWith('data:image/jpeg'))return {src,detached:true};
    }
   }
   throw Error('Image détourée trop volumineuse');
  }finally{URL.revokeObjectURL(url);}
 }catch(e){console.warn('Supplement cutout unavailable',e);return {src:original,detached:false};}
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
 d.notes?h('p',{class:'supp-note-preview',onclick:()=>suppSheet(s)},d.notes):null),
 h('div',{class:'supp-card-right'},h('div',{class:low?'supp-quantity warn':'supp-quantity'},h('strong',{class:'supp-quantity-number'},String(num(d.remaining)))),
 low?h('span',{class:'supp-low'},'À racheter'):null,
 rating(d,n=>change(s.id,()=>({stars:n})))));}));}
 ctx.onData(draw);draw();
}
function suppSheet(existing){
 const d=existing?{...existing.data}:{name:'',remaining:'',unit:'capsules',notes:'',stars:0};
 sheet(existing?'Modifier le supplément':'Nouveau supplément',close=>{
 const err=h('p',{class:'err'}),name=h('input',{placeholder:'Oméga 3',value:d.name}),remaining=h('input',{inputmode:'decimal',placeholder:'60',value:d.remaining}),unitId='units-'+Date.now(),unit=h('input',{list:unitId,value:d.unit}),notes=h('textarea',{rows:3,placeholder:'Goût, effets, marque…'});notes.value=d.notes||'';
 let src=d.photo,loading=false,saving=false,selected=stars(d),originalChoice=null;
 const preview=h('div',{class:'supp-photo-preview'},picture(src)),file=h('input',{type:'file',accept:'image/*',hidden:true}),rate=h('div');
 function drawRate(){rate.replaceChildren(rating({stars:selected},n=>{selected=n;drawRate();}));}drawRate();
 const status=h('p',{class:'hint',role:'status','aria-live':'polite'});
 const choose=h('button',{type:'button',class:'btn',onclick:()=>{if(!loading&&!saving)file.click();}},'Choisir une photo');
 const remove=h('button',{type:'button',class:'btn',onclick:()=>{if(loading||saving)return;src='';originalChoice=null;restore.hidden=true;preview.replaceChildren(picture(src));status.textContent='';}},'Retirer la photo');
 const restore=h('button',{type:'button',class:'btn',hidden:true,onclick:()=>{if(loading||saving||!originalChoice)return;src=originalChoice;preview.replaceChildren(picture(src));restore.hidden=true;status.textContent='Photo originale conservée.';}},'Utiliser l’originale');
 function lock(value){loading=value;choose.disabled=value;remove.disabled=value;restore.disabled=value;const save=preview.closest('.sheet')?.querySelector('.btn.primary');if(save)save.disabled=value; if(value)preview.setAttribute('aria-busy','true');else preview.removeAttribute('aria-busy');}
 file.addEventListener('change',async()=>{const picked=file.files?.[0];file.value='';if(!picked||loading||saving)return;lock(true);status.textContent='Préparation de la photo…';err.textContent='';try{const original=await photo(picked);if(!preview.isConnected)return;status.textContent='Détourage en cours…';const result=await cutout(picked,original);if(!preview.isConnected)return;src=result.src;originalChoice=original;restore.hidden=!result.detached;preview.replaceChildren(picture(src));status.textContent=result.detached?'':'Détourage indisponible : photo originale conservée.';}catch(e){if(preview.isConnected)err.textContent=errMsg(e);}finally{lock(false);}});
 return h('div',{},preview,file,h('div',{class:'btnrow'},choose,remove,restore),status,field('Nom',name),field('Quantité restante',remaining),field('Unité',unit),h('datalist',{id:unitId},UNITS.map(u=>h('option',{value:u}))),h('span',{class:'hint'},'Alerte automatique à 10 unités ou moins.'),rate,field('Notes',notes),err,h('div',{class:'btnrow'},existing?h('button',{type:'button',class:'btn danger',onclick:async()=>{if(loading||saving||!confirm('Supprimer ce supplément ?'))return;try{await db.remove(existing.id);close();}catch(e){toast(errMsg(e));}}},'Supprimer'):null,h('button',{type:'button',class:'btn primary',onclick:async e=>{const b=e.currentTarget;if(b.disabled||loading||saving)return;const n=name.value.trim();if(!n){err.textContent='Donne un nom au produit.';return;}if(!/^\d+(?:[.,]\d+)?$/.test(remaining.value.trim())||!Number.isFinite(Number(remaining.value.replace(',','.')))){err.textContent='Entre une quantité positive ou nulle.';return;}b.disabled=true;saving=true;choose.disabled=true;remove.disabled=true;restore.disabled=true;try{if(existing&&!db.get(existing.id))throw Error('Ce supplément a été supprimé.');const data={...(existing?db.get(existing.id)?.data||d:d),name:n,remaining:num(remaining.value),unit:unit.value.trim(),low:10,stars:selected,photo:src||'',notes:notes.value.trim()};if(existing)await db.update(existing.id,data);else await db.add('supp',data);haptic('success');close();}catch(e){err.textContent=errMsg(e);}finally{saving=false;b.disabled=false;choose.disabled=false;remove.disabled=false;restore.disabled=false;}}},'Enregistrer')));
 });
}
export function quickSupplement(){suppSheet();}
