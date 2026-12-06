// Rich notes are always reconstructed from an allowlist, never trusted HTML.
const tags=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','DEL','MARK','SPAN','H1','H2','H3','UL','OL','LI','BLOCKQUOTE','A','HR','TABLE','TBODY','THEAD','TR','TD','TH']);
const classes=new Set(['note-highlight','note-align-left','note-align-center','note-align-right','note-checklist','note-checked']);
export function safeLink(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:null;}catch{return null;}}
export function cleanRich(html){
 const template=document.createElement('template');template.innerHTML=String(html||'');
 const out=document.createElement('div');
 function copy(n,parent){
  if(n.nodeType===3){parent.append(document.createTextNode(n.data));return;}
  if(n.nodeType!==1||['SCRIPT','STYLE','IFRAME','OBJECT','SVG','MATH','FORM','TEMPLATE'].includes(n.tagName))return;
  if(!tags.has(n.tagName)){for(const child of n.childNodes)copy(child,parent);return;}
  const e=document.createElement(n.tagName.toLowerCase());
  for(const c of n.classList)if(classes.has(c))e.classList.add(c);
  if(n.tagName==='A'){const url=safeLink(n.getAttribute('href'));if(url){e.setAttribute('href',url);e.target='_blank';e.rel='noopener noreferrer';}}
  if(n.tagName==='LI'&&n.getAttribute('data-checked')==='true')e.setAttribute('data-checked','true');
  const align=n.getAttribute('align')||n.style.textAlign;if(['left','center','right'].includes(align))e.classList.add('note-align-'+align);
  let target=e;
  for(const [condition,tag] of [[/^(bold|[6-9]00)$/.test(n.style.fontWeight),'strong'],[n.style.fontStyle==='italic','em'],[n.style.textDecoration.includes('underline'),'u'],[n.style.textDecoration.includes('line-through'),'s'],[!!n.style.backgroundColor,'mark']])if(condition){const child=document.createElement(tag);target.append(child);target=child;}
  for(const child of n.childNodes)copy(child,target);parent.append(e);
 }
 for(const n of template.content.childNodes)copy(n,out);return out;
}
export function attachRichEditor(body,toolbar,onChange){
 let range=null,mode='main',busy=false;
 const commandButtons=[];
 function remember(){const s=getSelection();if(s?.rangeCount&&body.contains(s.anchorNode)&&body.contains(s.focusNode))range=s.getRangeAt(0).cloneRange();}
 function restore(){
  body.focus({preventScroll:true});const s=getSelection();if(!s)return false;
  if(!range||!body.contains(range.startContainer)||!body.contains(range.endContainer)){range=document.createRange();range.selectNodeContents(body);range.collapse(false);}
  s.removeAllRanges();s.addRange(range);return true;
 }
 function changed(){remember();onChange();refresh();}
 function run(cmd,value=null){if(busy||!restore())return;try{document.execCommand('styleWithCSS',false,false);document.execCommand(cmd,false,value);changed();}catch{}}
 function add(label,aria,fn,cmd){
  const b=document.createElement('button');b.type='button';b.className='note-tool';b.textContent=label;b.setAttribute('aria-label',aria);b.title=aria;
  // Preserve the editor selection and native keyboard during toolbar taps.
  b.addEventListener('pointerdown',e=>{remember();e.preventDefault();});b.addEventListener('mousedown',e=>e.preventDefault());
  b.addEventListener('click',()=>{if(!busy)fn();});toolbar.append(b);if(cmd)commandButtons.push([b,cmd]);return b;
 }
 function refresh(){for(const [b,cmd] of commandButtons){let selected=false;try{selected=body.contains(getSelection()?.anchorNode)&&document.queryCommandState(cmd);}catch{}b.setAttribute('aria-pressed',String(selected));}}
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
 function align(side){
  if(!restore())return;let e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;
  const block=e?.closest('p,div,h1,h2,h3,li,td,blockquote');
  if(!block||block===body){run('formatBlock','p');e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;}
  const p=e?.closest('p,div,h1,h2,h3,li,td,blockquote');if(p&&p!==body&&body.contains(p)){p.classList.remove('note-align-left','note-align-center','note-align-right');p.classList.add('note-align-'+side);changed();}
 }
 function checklist(){if(!restore())return;let e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;let list=e?.closest('ul');if(!list||!body.contains(list)){run('insertUnorderedList');e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;list=e?.closest('ul');}if(list&&body.contains(list)){list.classList.toggle('note-checklist');changed();}}
 function table(){insert('<table><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><p><br></p>');}
 function row(){if(!restore())return;let e=getSelection().anchorNode;if(e?.nodeType===3)e=e.parentElement;const tr=e?.closest('tr');if(!tr||!body.contains(tr))return;const n=tr.cloneNode(false);for(const cell of tr.cells){const td=document.createElement('td');td.append(document.createElement('br'));n.append(td);}tr.after(n);changed();}
 function build(){
  toolbar.replaceChildren();commandButtons.length=0;
  if(mode==='main'){
   add('Aa','Mise en forme',()=>{mode='format';build();});
   add('☑','Liste de vérification',checklist);
   add('▦','Insérer un tableau',table);
   add('↗','Ajouter un lien',link);
   add('―','Ligne de séparation',()=>run('insertHorizontalRule'));
   add('↶','Annuler',()=>run('undo'));add('↷','Rétablir',()=>run('redo'));
  }else{
   add('‹','Retour aux outils',()=>{mode='main';build();});
   add('B','Gras',()=>run('bold'),'bold').classList.add('note-bold-tool');
   add('I','Italique',()=>run('italic'),'italic').classList.add('note-italic-tool');
   add('U','Souligner',()=>run('underline'),'underline').classList.add('note-underline-tool');
   add('S','Barré',()=>run('strikeThrough'),'strikeThrough').classList.add('note-strike-tool');
   add('▰','Surligner',()=>{if(restore()&&!range.collapsed)insert('<mark>'+selectedHtml()+'</mark>');});
   add('T','Grand titre',()=>run('formatBlock','h1'));add('H','En-tête',()=>run('formatBlock','h2'));add('h','Sous-titre',()=>run('formatBlock','h3'));add('¶','Texte normal',()=>run('formatBlock','p'));
   add('•','Liste à puces',()=>run('insertUnorderedList'),'insertUnorderedList');add('1.','Liste numérotée',()=>run('insertOrderedList'),'insertOrderedList');
   add('⇤','Aligner à gauche',()=>align('left'));add('≡','Centrer',()=>align('center'));add('⇥','Aligner à droite',()=>align('right'));
   add('⇥+','Augmenter le retrait',()=>run('indent'));add('⇤−','Diminuer le retrait',()=>run('outdent'));
   add('+▦','Ajouter une ligne au tableau',row);add('Tx','Effacer la mise en forme',()=>run('removeFormat'));
  }
  toolbar.scrollLeft=0;refresh();
 }
 body.addEventListener('input',changed);
 body.addEventListener('paste',e=>{e.preventDefault();const text=e.clipboardData?.getData('text/plain')||'';run('insertText',text);});
 body.addEventListener('drop',e=>e.preventDefault());
 body.addEventListener('click',e=>{const a=e.target.closest('a');if(a)e.preventDefault();const li=e.target.closest('ul.note-checklist>li');if(li&&e.clientX<li.getBoundingClientRect().left+24){li.toggleAttribute('data-checked',!li.hasAttribute('data-checked'));if(li.hasAttribute('data-checked'))li.setAttribute('data-checked','true');changed();}});
 document.addEventListener('selectionchange',()=>{if(body.isConnected&&body.contains(getSelection()?.anchorNode)){remember();refresh();}});
 build();
 return {load(row){range=null;mode='main';body.replaceChildren();if(row?.rich_body)body.append(...cleanRich(row.rich_body).childNodes);else body.textContent=row?.body||'';build();},read(){const cleaned=cleanRich(body.innerHTML);return {body:body.innerText,rich_body:cleaned.innerHTML};},setBusy(value){busy=value;body.contentEditable=value?'false':'true';for(const b of toolbar.querySelectorAll('button'))b.disabled=value;},reset(){range=null;mode='main';build();}};
}
