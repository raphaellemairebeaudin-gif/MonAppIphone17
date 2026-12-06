import {safePhoto,compressPhoto,RICH_LIMIT} from './note-photo.js?v=9.37';
// Rich notes are always reconstructed from an allowlist, never trusted HTML.
const tags=new Set(['IMG','P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','DEL','MARK','SPAN','H1','H2','H3','UL','OL','LI','BLOCKQUOTE','A','HR','TABLE','TBODY','THEAD','TR','TD','TH']);
const palette={blue:'#a4d5f5',mint:'#9ee5cc',orange:'#ffd09a',pink:'#f6afd1',violet:'#d9b8f7'};
const colorName=value=>Object.keys(palette).find(k=>{const h=palette[k];const rgb=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)).join(',');return String(value).toLowerCase().replace(/\s/g,'')===h||String(value).replace(/\s/g,'')==='rgb('+rgb+')';});
const classes=new Set(['note-highlight','note-align-left','note-align-center','note-align-right','note-checklist','note-checked','note-dash-list','note-mono',...Object.keys(palette).map(k=>'note-highlight-'+k)]);
export function safeLink(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function cleanRich(html){
 const template=document.createElement('template');template.innerHTML=String(html||'');
 const out=document.createElement('div');
 function copy(n,parent){
  if(n.nodeType===3){parent.append(document.createTextNode(n.data));return;}
  if(n.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH','FORM','TEMPLATE'].includes(n.tagName))return;
  if(!tags.has(n.tagName)){for(const child of n.childNodes)copy(child,parent);return;}
  const e=document.createElement(n.tagName.toLowerCase());
  if(n.tagName==='IMG'){const src=safePhoto(n.getAttribute('src'));if(!src)return;e.src=src;e.alt='Photo';e.draggable=false;parent.append(e);return;}
  for(const c of n.classList)if(classes.has(c))e.classList.add(c);
  if(n.tagName==='A'){const url=safeLink(n.getAttribute('href'));if(url){e.setAttribute('href',url);e.target='_blank';e.rel='noopener noreferrer';}}
  if(n.tagName==='LI'&&n.getAttribute('data-checked')==='true')e.setAttribute('data-checked','true');
  const align=n.getAttribute('align')||n.style.textAlign;if(['left','center','right'].includes(align))e.classList.add('note-align-'+align);
  let target=e;
  const highlight=colorName(n.style.backgroundColor);if(highlight)e.classList.add('note-highlight-'+highlight);
  if(/monospace|courier/i.test(n.style.fontFamily))e.classList.add('note-mono');
  for(const [condition,tag] of [[/^(bold|[6-9]00)$/.test(n.style.fontWeight),'strong'],[n.style.fontStyle==='italic','em'],[n.style.textDecoration.includes('underline'),'u'],[n.style.textDecoration.includes('line-through'),'s'],[!!n.style.backgroundColor&&!highlight&&n.style.backgroundColor!=='transparent','mark']])if(condition){const child=document.createElement(tag);target.append(child);target=child;}
  for(const child of n.childNodes)copy(child,target);parent.append(e);
 }
 for(const n of template.content.childNodes)copy(n,out);return out;
}
export function attachRichEditor(body,toolbar,onChange,onPhotoStatus=()=>{}){
 let range=null,mode='main',busy=false,highlightColor='violet',paletteOpen=false;
 const commandButtons=[];
 let photoEpoch=0,photoPending=false,photoDialog=null;
 function remember(){const s=getSelection();if(s?.rangeCount&&body.contains(s.anchorNode)&&body.contains(s.focusNode))range=s.getRangeAt(0).cloneRange();}
 function restore(){
  body.focus({preventScroll:true});const s=getSelection();if(!s)return false;
  if(!range||!body.contains(range.startContainer)||!body.contains(range.endContainer)){range=document.createRange();range.selectNodeContents(body);range.collapse(false);}
  s.removeAllRanges();s.addRange(range);return true;
 }
 function changed(){remember();onChange();refresh();}
 function run(cmd,value=null){if(busy||!restore())return;try{document.execCommand('styleWithCSS',false,false);document.execCommand(cmd,false,value);changed();}catch{}}
 const icons={
 close:'M6 6l12 12M18 6L6 18',check:'M3 6l2 2 4-4M3 15h5v5H3zM12 6h9M12 18h9',
 table:'M3 4h18v16H3zM3 10h18M3 15h18M9 4v16M15 4v16',
 link:'M10 13a4 4 0 0 0 6 0l4-4a4 4 0 0 0-6-6l-2 2M14 11a4 4 0 0 0-6 0l-4 4a4 4 0 0 0 6 6l2-2',
 undo:'M9 6l-5 5 5 5M4 11h10a5 5 0 0 1 5 5',redo:'M15 6l5 5-5 5M20 11H10a5 5 0 0 0-5 5',
 highlight:'M4 16l11-11 4 4L8 20H4zM13 7l4 4M3 22h18',
 bullets:'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1',
 dashes:'M9 5h12M9 12h12M9 19h12M2 5h4M2 12h4M2 19h4',
 numbered:'M10 5h11M10 12h11M10 19h11M3 3l2-1v6M3 8h4M3 12c4-3 5 1 0 4h4M3 19h4l-2 2h2',
 indent:'M3 4h18M3 20h18M11 9h10M11 15h10M3 8l5 4-5 4z',
 outdent:'M3 4h18M3 20h18M11 9h10M11 15h10M8 8l-5 4 5 4z',
 left:'M3 5h18M3 10h12M3 15h18M3 20h12',center:'M3 5h18M6 10h12M3 15h18M6 20h12',right:'M3 5h18M9 10h12M3 15h18M9 20h12',
 separator:'M3 12h18',quote:'M4 5v14M9 6h12M9 12h12M9 18h12',row:'M3 3h18v12H3zM3 9h18M12 3v12M12 17v6M9 20h6',
 photo:'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M16 9h.1',camera:'M3 7h4l2-3h6l2 3h4v13H3zM12 10a4 4 0 1 0 0 8 4 4 0 1 0 0-8',more:'M4 12h.1M12 12h.1M20 12h.1'
 };
 let group=toolbar;
 function svg(name){const ns='http://www.w3.org/2000/svg',v=document.createElementNS(ns,'svg'),p=document.createElementNS(ns,'path');v.setAttribute('viewBox','0 0 24 24');v.setAttribute('aria-hidden','true');v.setAttribute('fill','none');v.setAttribute('stroke','currentColor');v.setAttribute('stroke-width',name==='more'?'3':'1.8');v.setAttribute('stroke-linecap','round');v.setAttribute('stroke-linejoin','round');p.setAttribute('d',icons[name]);v.append(p);return v;}
 function add(label,aria,fn,cmd){
  const b=document.createElement('button');b.type='button';b.className='note-tool';if(icons[label])b.append(svg(label));else b.textContent=label;b.setAttribute('aria-label',aria);b.title=aria;
  b.addEventListener('pointerdown',e=>{remember();e.preventDefault();});b.addEventListener('mousedown',e=>e.preventDefault());
  b.addEventListener('click',()=>{if(!busy)fn();});group.append(b);if(cmd)commandButtons.push([b,cmd]);return b;
 }
 function refresh(){
  for(const [b,cmd] of commandButtons){let selected=false;try{if(typeof cmd==='function')selected=cmd();else selected=body.contains(getSelection()?.anchorNode)&&document.queryCommandState(cmd);}catch{}b.setAttribute('aria-pressed',String(!!selected));}
 }
 function currentBlock(){let e=getSelection()?.anchorNode;if(e?.nodeType===3)e=e.parentElement;return e&&body.contains(e)?e.closest('h1,h2,h3,p,div,li,blockquote'):null;}
 function currentList(){let e=getSelection()?.anchorNode;if(e?.nodeType===3)e=e.parentElement;return e&&body.contains(e)?e.closest('ul,ol'):null;}
 function styleBlock(tag){run('formatBlock',tag);}
 function listKind(kind){
  if(!restore())return;let list=currentList();
  if(kind==='dash'){
   if(!list||list.tagName!=='UL'){run('insertUnorderedList');list=currentList();}
   if(list&&body.contains(list)){list.classList.remove('note-checklist');list.classList.toggle('note-dash-list');changed();}
  }else{
   if(list?.classList.contains('note-dash-list')&&kind==='ul'){list.classList.remove('note-dash-list');changed();}
   else run(kind==='ul'?'insertUnorderedList':'insertOrderedList');
  }
 }
 function paint(value){
  if(!restore())return;
  highlightColor=value||highlightColor;
  try{document.execCommand('styleWithCSS',false,true);document.execCommand('hiliteColor',false,value?palette[value]:'transparent');}finally{document.execCommand('styleWithCSS',false,false);}
  changed();
 }
 function mono(){if(!restore())return;try{document.execCommand('styleWithCSS',false,true);document.execCommand('fontName',false,'monospace');}finally{document.execCommand('styleWithCSS',false,false);}changed();}
 function insert(html){run('insertHTML',html);}
 function selectedHtml(){const wrap=document.createElement('div');if(range&&!range.collapsed)wrap.append(range.cloneContents());return cleanRich(wrap.innerHTML).innerHTML;}
 function link(){
  remember();const old=range?.cloneRange();const dialog=document.createElement('dialog');dialog.className='thread-context thread-confirm';
  const card=document.createElement('div');card.className='thread-confirm-content';const h=document.createElement('h3');h.textContent='Ajouter un lien';
  const input=document.createElement('input');input.type='url';input.placeholder='https://…';input.setAttribute('aria-label','Adresse du lien');input.className='note-link-input';
  const msg=document.createElement('p');msg.className='thread-confirm-status';
  const buttons=document.createElement('div');buttons.className='thread-confirm-actions';
  const cancel=document.createElement('button'),ok=document.createElement('button');cancel.textContent='Annuler';ok.textContent='Ajouter';cancel.type=ok.type='button';buttons.append(cancel,ok);card.append(h,input,msg,buttons);dialog.append(card);document.body.append(dialog);
  cancel.onclick=()=>dialog.close();dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  ok.onclick=()=>{const url=safeLink(input.value.trim());if(!url){msg.textContent='Entre une adresse HTTP ou HTTPS valide.';return;}dialog.close();range=old;if(!restore())return;const a=document.createElement('a');a.href=url;a.textContent=getSelection()?.toString()||url;insert(a.outerHTML);};
  dialog.showModal();input.focus();
 }
 function cancelPhoto(){
  photoEpoch++;photoPending=false;if(photoDialog?.open)photoDialog.close();photoDialog=null;onPhotoStatus('',false);
 }
 function choosePhoto(){
  if(busy||photoPending||photoDialog?.open)return;
  remember();const position=range?.cloneRange();const epoch=++photoEpoch;
  const dialog=document.createElement('dialog');dialog.className='thread-context thread-confirm note-photo-dialog';photoDialog=dialog;
  dialog.setAttribute('aria-label','Ajouter une photo');
  const card=document.createElement('div');card.className='thread-confirm-content';
  const h=document.createElement('h3');h.textContent='Ajouter une photo';card.append(h);
  const choices=document.createElement('div');choices.className='note-photo-choices';card.append(choices);
  for(const [camera,label,ico] of [[true,'Prendre une photo','camera'],[false,'Photothèque','photo']]){
   const input=document.createElement('input');input.type='file';input.accept='image/*';input.hidden=true;if(camera)input.setAttribute('capture','environment');
   const button=document.createElement('button');button.type='button';button.append(svg(ico),document.createTextNode(label));
   button.onclick=()=>{input.value='';input.click();};
   input.addEventListener('change',async()=>{
    const file=input.files?.[0];if(!file||epoch!==photoEpoch)return;
    photoPending=true;onPhotoStatus('Préparation de la photo…',true);
    dialog.close();
    try{
     const src=await compressPhoto(file);
     if(epoch!==photoEpoch||!body.isConnected||body.closest('[hidden]'))return;
     const img=document.createElement('img');img.src=src;img.alt='Photo';img.draggable=false;
     if(new TextEncoder().encode(cleanRich(body.innerHTML).innerHTML).length+src.length+256>RICH_LIMIT)throw Error('La note a atteint sa limite de stockage. Supprime une photo ou crée une autre note.');
     // Insert without replacing selected text or forcing the keyboard to reopen.
     const r=position&&body.contains(position.startContainer)&&body.contains(position.endContainer)?position:document.createRange();
     if(r!==position)r.selectNodeContents(body);
     r.collapse(false);
     const fragment=document.createDocumentFragment(),after=document.createElement('br');
     fragment.append(document.createElement('br'),img,after);r.insertNode(fragment);r.setStartAfter(after);r.collapse(true);range=r;
     onChange();refresh();onPhotoStatus('',false);
    }catch(e){if(epoch===photoEpoch)onPhotoStatus(e?.message||'Impossible d’ajouter cette photo.',false);}
    finally{if(epoch===photoEpoch)photoPending=false;}
   });
   choices.append(button,input);
  }
  const cancel=document.createElement('button');cancel.type='button';cancel.className='note-photo-cancel';cancel.textContent='Annuler';cancel.onclick=()=>dialog.close();card.append(cancel);
  dialog.append(card);document.body.append(dialog);
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  dialog.addEventListener('close',()=>{if(photoDialog===dialog)photoDialog=null;dialog.remove();},{once:true});
  dialog.showModal();
 }
 function removePhoto(img){
  if(busy||photoPending)return;
  const dialog=document.createElement('dialog');dialog.className='thread-context thread-confirm';
  const card=document.createElement('div');card.className='thread-confirm-content';
  const h=document.createElement('h3');h.textContent='Supprimer cette photo ?';
  const actions=document.createElement('div');actions.className='thread-confirm-actions';
  const back=document.createElement('button'),remove=document.createElement('button');back.type=remove.type='button';back.textContent='Annuler';remove.textContent='Supprimer';remove.className='thread-delete';
  back.onclick=()=>dialog.close();remove.onclick=()=>{if(body.contains(img)){img.remove();range=null;onChange();refresh();}dialog.close();};
  actions.append(back,remove);card.append(h,actions);dialog.append(card);document.body.append(dialog);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.showModal();
 }
 function align(side){
  if(!restore())return;let e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;
  const block=e?.closest('p,div,h1,h2,h3,li,td,blockquote');
  if(!block||block===body){run('formatBlock','p');e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;}
  const p=e?.closest('p,div,h1,h2,h3,li,td,blockquote');if(p&&p!==body&&body.contains(p)){p.classList.remove('note-align-left','note-align-center','note-align-right');p.classList.add('note-align-'+side);changed();}
 }
 function checklist(){if(!restore())return;let e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;let list=e?.closest('ul');if(!list||!body.contains(list)){run('insertUnorderedList');e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;list=e?.closest('ul');}if(list&&body.contains(list)){list.classList.toggle('note-checklist');changed();}}
 function table(){insert('<table><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><p><br></p>');}
 function row(){if(!restore())return;let e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;const tr=e?.closest('tr');if(!tr||!body.contains(tr))return;const n=tr.cloneNode(false);for(const cell of tr.cells){const td=document.createElement('td');td.append(document.createElement('br'));n.append(td);}tr.after(n);changed();}
 function line(cls){const r=document.createElement('div');r.className=cls;toolbar.append(r);group=r;return r;}
 function switchMode(next){remember();mode=next;paletteOpen=false;build();}
 function inlineTools(){
  add('B','Gras',()=>run('bold'),'bold').classList.add('note-bold-tool');
  add('I','Italique',()=>run('italic'),'italic').classList.add('note-italic-tool');
  add('U','Souligner',()=>run('underline'),'underline').classList.add('note-underline-tool');
  add('S','Barré',()=>run('strikeThrough'),'strikeThrough').classList.add('note-strike-tool');
  add('highlight','Surligner',()=>paint(highlightColor));
  const color=add('','Couleur du surlignage',()=>{paletteOpen=!paletteOpen;build();});
  color.classList.add('note-color-tool','note-swatch-'+highlightColor);
  add('link','Ajouter un lien',link);
 }
 function lists(){
  add('bullets','Liste à puces',()=>listKind('ul'),()=>currentList()?.tagName==='UL'&&!currentList()?.classList.contains('note-dash-list')&&!currentList()?.classList.contains('note-checklist'));
  add('dashes','Liste à tirets',()=>listKind('dash'),()=>currentList()?.classList.contains('note-dash-list'));
  add('numbered','Liste numérotée',()=>listKind('ol'),'insertOrderedList');
  add('outdent','Diminuer le retrait',()=>run('outdent'));
  add('indent','Augmenter le retrait',()=>run('indent'));
  add('quote','Citation',()=>styleBlock('blockquote'),()=>currentBlock()?.tagName==='BLOCKQUOTE');
 }
 function colors(){
  if(!paletteOpen)return;
  const r=line('note-color-row');r.setAttribute('aria-label','Couleurs de surlignage');
  add('×','Aucun surlignage',()=>{paint(null);paletteOpen=false;build();});
  for(const [key,label] of Object.entries({blue:'Bleu',mint:'Menthe',orange:'Orange',pink:'Rose',violet:'Violet'})){
   const b=add('',label,()=>{paint(key);paletteOpen=false;build();},()=>highlightColor===key);
   b.classList.add('note-color-tool','note-swatch-'+key);
  }
 }
 function build(){
  toolbar.replaceChildren();commandButtons.length=0;toolbar.classList.toggle('note-format-panel',mode!=='main');
  if(mode==='main'){
   line('note-tools-strip');
   add('Aa','Format',()=>switchMode('format')).classList.add('note-aa');
   add('check','Liste de vérification',checklist);
   add('table','Insérer un tableau',table);
   add('photo','Ajouter une photo',choosePhoto);
   add('link','Ajouter un lien',link);
   add('undo','Annuler',()=>run('undo'));add('redo','Rétablir',()=>run('redo'));
   inlineTools();lists();
   add('left','Aligner à gauche',()=>align('left'));add('center','Centrer',()=>align('center'));add('right','Aligner à droite',()=>align('right'));
   add('separator','Séparateur',()=>run('insertHorizontalRule'));add('row','Ajouter une ligne au tableau',row);
   colors();
  }else{
   const head=line('note-format-heading'),title=document.createElement('strong');title.textContent='Format';head.append(title);
   add('close','Fermer le format',()=>switchMode('main'));
   line('note-format-styles');
   for(const [label,tag] of [['Titre','h1'],['Sous-titre','h2'],['Sous-titre secondaire','h3'],['Corps','p']])add(label,label,()=>styleBlock(tag),()=>currentBlock()?.tagName===tag.toUpperCase()||(tag==='p'&&!['H1','H2','H3'].includes(currentBlock()?.tagName)));
   add('Style à largeur fixe','Style à largeur fixe',mono);
   line('note-format-group');inlineTools();
   colors();
   line('note-format-group');lists();
   line('note-format-group note-format-extra');add('left','Aligner à gauche',()=>align('left'));add('center','Centrer',()=>align('center'));add('right','Aligner à droite',()=>align('right'));add('row','Ajouter une ligne au tableau',row);add('Tx','Effacer la mise en forme',()=>run('removeFormat'));
  }
  refresh();
 }
 body.addEventListener('input',changed);
 body.addEventListener('paste',e=>{e.preventDefault();const text=e.clipboardData?.getData('text/plain')||'';run('insertText',text);});
 body.addEventListener('drop',e=>e.preventDefault());
 body.addEventListener('click',e=>{if(e.target.tagName==='IMG'){e.preventDefault();removePhoto(e.target);return;}const a=e.target.closest('a');if(a)e.preventDefault();const li=e.target.closest('ul.note-checklist>li');if(li&&e.clientX<li.getBoundingClientRect().left+24){li.toggleAttribute('data-checked',!li.hasAttribute('data-checked'));if(li.hasAttribute('data-checked'))li.setAttribute('data-checked','true');changed();}});
 document.addEventListener('selectionchange',()=>{if(body.isConnected&&body.contains(getSelection()?.anchorNode)){remember();refresh();}});
 build();
 return {cancelPhoto,isPhotoPending:()=>photoPending,load(row){cancelPhoto();range=null;mode='main';paletteOpen=false;highlightColor='violet';body.replaceChildren();if(row?.rich_body)body.append(...cleanRich(row.rich_body).childNodes);else body.textContent=row?.body||'';build();},read(){const cleaned=cleanRich(body.innerHTML);return {body:body.innerText,rich_body:cleaned.innerHTML};},setBusy(value){busy=value;body.contentEditable=value?'false':'true';for(const b of toolbar.querySelectorAll('button'))b.disabled=value;},reset(){range=null;mode='main';paletteOpen=false;build();}};
}
