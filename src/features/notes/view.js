import * as db from '../../core/db.js?v=246';
import { h, icon, row, empty, fmtDate, toast, errMsg, sheet, field } from '../../core/ui.js?v=246';

export const meta = { label: 'Notes', icon: 'notes' };

const RICH = 'RICH_HTML:';
const PREFIX_RE = /^(#{1,3} |- \[[ xX]\] |[-*] |\d+\. |> )/;
let query = '';

const FOLDER_ICONS = [
  'folder','folder-open','folders','archive','book','book-2','notebook','notes','file-text','files',
  'briefcase','heart','star','bulb','school','wallet','music','camera','photo',
  'palette','brush','pencil','calendar','clock','bell','bookmark','tag','home','building',
  'car','plane','map-pin','world','compass','mountain','sun','moon','cloud','leaf',
  'plant','flower','paw','gift','shopping-bag','device-laptop','device-mobile','code',
  'chart-bar','chart-line','calculator','coin','credit-card','pig-money','trophy','target',
  'flame','bolt','shield','lock','key','user','users','friends','coffee','tools','hammer',
  'settings','medical-cross','first-aid-kit','apple','chef-hat','ball-football','bike','run'
];
const FOLDER_COLORS = [
  {name:'Par défaut',value:''},{name:'Rouge',value:'#E76F73'},
  {name:'Orange',value:'#ECA36A'},{name:'Jaune',value:'#E5C76A'},
  {name:'Vert',value:'#80C99A'},{name:'Menthe',value:'#6DCDBF'},
  {name:'Bleu',value:'#80B5E8'},{name:'Indigo',value:'#9299ED'},
  {name:'Violet',value:'#BC97E5'},{name:'Rose',value:'#E99DC1'},
  {name:'Cuivre',value:'#C39A7A'},{name:'Gris',value:'#A5A8AE'}
];
const noteFolders = data => [...new Set([...(Array.isArray(data.folderIds)?data.folderIds:[]),data.folderId].filter(Boolean))];
const hasFolder = (note,id) => noteFolders(note.data).includes(id);
async function pruneEmptyFolder(id) {
  if(!id || db.all('note').some(n=>hasFolder(n,id)))return;
  for(const c of db.all('note_category').filter(c=>c.data.folderId===id))await db.remove(c.id);
  if(db.get(id)?.kind==='note_folder')await db.remove(id);
}
const sortUpdated = (a,b) => (b.data.pinned ? 1 : 0) - (a.data.pinned ? 1 : 0) || b.updated_at.localeCompare(a.updated_at);
const noteRow = n => {
  const raw = n.data.body || '';
  const first = raw.startsWith(RICH) ? (new DOMParser().parseFromString(raw.slice(RICH.length), 'text/html').body.textContent || '') : (raw.split('\n').find(l => l.trim()) || '');
  return row(n.data.title || 'Sans titre', first.replace(PREFIX_RE, '').slice(0,80) || (n.data.collage?.length ? n.data.collage.length+' photo(s) · Collage' : '') || fmtDate(n.updated_at.slice(0,10)),
    n.data.pinned ? h('span', {class:'pos'},icon('pin')) : null,
    () => { window.appNavigate('#/notes/' + n.id); });
};

function editFolder(existing = null, onCreated = null) {
  sheet(existing ? 'Modifier le dossier' : 'Nouveau dossier', close => {
    const title = h('input', { value: existing?.data.title || '', placeholder:'Nom du dossier' });
    let chosen = existing?.data.icon || 'folder';
    let chosenColor = existing?.data.color || '';
    const choices = h('div', {class:'notes-icon-picker'});
    const drawChoices = () => choices.replaceChildren(...FOLDER_ICONS.map(key =>
      h('button', {type:'button',class:'notes-icon-choice' + (chosen===key?' selected':''),
        'aria-label':key,onclick:()=>{chosen=key;drawChoices();}},icon(key))));
    drawChoices();
    const colors = h('div',{class:'notes-color-picker'});
    const drawColors = () => colors.replaceChildren(...FOLDER_COLORS.map(c=>
      h('button',{type:'button',class:'notes-color-choice'+(chosenColor===c.value?' selected':''),
        'aria-label':c.name,title:c.name,style:{backgroundColor:c.value||'var(--card)'},
        onclick:()=>{chosenColor=c.value;drawColors();}},
        c.value?null:icon('letter-a'))));
    drawColors();
    let createdFolder=null, savingFolder=false;
    const save = async () => {
      if(savingFolder)return;
      const name=title.value.trim();
      if(!name){toast('Entre un nom de dossier.');return;}
      savingFolder=true;
      try {
        if(existing) await db.update(existing.id,{...existing.data,title:name,icon:chosen,color:chosenColor});
        else {
          createdFolder ||= await db.add('note_folder',{title:name,icon:chosen,color:chosenColor});
          if (onCreated) await onCreated(createdFolder);
        }
        close();
      }catch(e){toast(errMsg(e));}finally{savingFolder=false;}
    };
    return h('div',{},field('Nom',title),h('p',{class:'notes-picker-label'},'Icône du dossier'),choices,
      h('p',{class:'notes-picker-label'},'Couleur de l’icône et du nom'),colors,
      h('div',{class:'btnrow'},h('button',{class:'btn primary',onclick:save},'Enregistrer'),
      existing ? h('button',{class:'btn danger',onclick:async()=>{
        if(!confirm('Supprimer ce dossier ? Les catégories et les notes seront conservées, sans dossier.'))return;
        try {
          for(const n of db.all('note').filter(n=>hasFolder(n,existing.id))) {
            const ids=noteFolders(n.data).filter(id=>id!==existing.id);
            await db.update(n.id,{...n.data,folderIds:ids,folderId:ids[0]||null,categoryId:null});
          }
          for(const c of db.all('note_category').filter(c=>c.data.folderId===existing.id)) await db.remove(c.id);
          await db.remove(existing.id);close();window.appNavigate('#/notes');
        }catch(e){toast(errMsg(e));}
      }},'Supprimer') : null));
  });
}
let selectedFolderId = 'all';
export function render(ctx,param){
  if(param && !param.startsWith('folder-') && param!=='all')return editor(ctx,param);
  if(param?.startsWith('folder-'))selectedFolderId=param.slice(7);
  if(param==='all')selectedFolderId='all';
  ctx.setHead(meta.label,'');
  const body=h('div',{class:'notes-organizer'});
  const search=h('input',{class:'search',type:'search',placeholder:'Rechercher dans les notes',value:query,oninput:()=>{query=search.value;draw();}});
  ctx.main.append(search,body);
  const newNote=fid=>{window.appNavigate('#/notes/new~'+(fid||'')+'~');};
  ctx.setFab(()=>newNote(selectedFolderId==='all'?null:selectedFolderId));
  function draw(){
    const folders=db.all('note_folder').sort((a,b)=>a.created_at.localeCompare(b.created_at));
    if(selectedFolderId!=='all'&&!folders.some(f=>f.id===selectedFolderId))selectedFolderId='all';
    const allNotes=db.all('note'),q=query.trim().toLowerCase();
    const notes=allNotes.filter(n=>!q||(n.data.title||'').toLowerCase().includes(q)||(n.data.body||'').toLowerCase().includes(q)).sort(sortUpdated);
    ctx.setHead('Notes',allNotes.length+' note'+(allNotes.length>1?'s':''));
    const strip=h('div',{class:'notes-folder-strip'},
      h('button',{class:'notes-folder-tile notes-folder-all'+(selectedFolderId==='all'?' selected':''),onclick:()=>{selectedFolderId='all';draw();}},icon('layout-grid'),h('span',{},'Tout')),
      ...folders.map(f=>h('div',{class:'notes-folder-tile'+(selectedFolderId===f.id?' selected':''),style:(selectedFolderId===f.id&&f.data.color)?{borderColor:f.data.color,boxShadow:'inset 0 0 0 1px '+f.data.color}:null},
        h('button',{class:'notes-folder-open',style:f.data.color?{color:f.data.color}:null,onclick:()=>{selectedFolderId=f.id;draw();}},icon(f.data.icon||'folder'),h('span',{},f.data.title)),
        h('button',{class:'notes-folder-edit','aria-label':'Modifier '+f.data.title,onclick:()=>editFolder(f)},icon('dots')))));
    const visible=(selectedFolderId==='all'?notes:notes.filter(n=>hasFolder(n,selectedFolderId))).sort(sortUpdated);
    body.replaceChildren(h('div',{class:'dedicated-section-heading'},h('h2',{},'Dossiers'),h('button',{type:'button',class:'dedicated-text-action',onclick:()=>editFolder(null,f=>{selectedFolderId=f.id;draw();})},icon('plus'),'Ajouter')),strip,h('div',{class:'dedicated-section-heading'},h('h2',{},selectedFolderId==='all'?'Toutes les notes':folders.find(f=>f.id===selectedFolderId)?.data.title||'Notes'),h('span',{},String(visible.length))),...(visible.length?[h('div',{class:'native-list'},visible.map(noteRow))]:[empty('Aucune note','Crée une note pour commencer.')]));
  }
  ctx.onData(draw);draw();
}

function inline(text) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (t.startsWith('**')) out.push(h('strong', {}, t.slice(2, -2)));
    else if (t[0] === '`') out.push(h('code', {}, t.slice(1, -1)));
    else out.push(h('em', {}, t.slice(1, -1)));
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function renderMd(text, onToggle) {
  const lines = text.split('\n');
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const ln = lines[i];
    if (ln.startsWith('```')) {
      const code = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) { code.push(lines[i]); i++; }
      i++;
      out.push(h('pre', {}, h('code', {}, code.join('\n'))));
      continue;
    }
    let m;
    if ((m = /^(#{1,3}) (.*)$/.exec(ln))) out.push(h('h' + (m[1].length + 1), { class: 'md-h' }, inline(m[2])));
    else if ((m = /^- \[( |x)\] ?(.*)$/i.exec(ln))) {
      const idx = i;
      const done = m[1].toLowerCase() === 'x';
      out.push(h('label', { class: 'md-todo' + (done ? ' done' : '') },
        h('input', { type: 'checkbox', checked: done, onchange: () => onToggle(idx) }), h('span', {}, inline(m[2]))));
    } else if ((m = /^[-*] (.*)$/.exec(ln))) out.push(h('div', { class: 'md-li' }, h('span', { class: 'dot' }, '•'), h('span', {}, inline(m[1]))));
    else if ((m = /^(\d+)\. (.*)$/.exec(ln))) out.push(h('div', { class: 'md-li' }, h('span', { class: 'dot' }, m[1] + '.'), h('span', {}, inline(m[2]))));
    else if ((m = /^> ?(.*)$/.exec(ln))) out.push(h('blockquote', {}, inline(m[1])));
    else if (/^---+$/.test(ln.trim())) out.push(h('hr'));
    else if (ln.trim() === '') out.push(h('div', { class: 'md-gap' }));
    else out.push(h('p', { class: 'md-p' }, inline(ln)));
    i++;
  }
  return out;
}

function editor(ctx, id) {
  const isNew=id==='new'||id.startsWith('new~');
  const [,newFolderId='']=id.split('~');
  let record = isNew ? null : db.get(id);
  if (!isNew && !record) { window.appNavigate('#/notes'); return; }
  const data = record ? { title: '', body: '', pinned: false, ...record.data } : { title: '', body: '', pinned: false, folderId:newFolderId||null, folderIds:newFolderId?[newFolderId]:[], categoryId:null };
  const backTo = '#/notes';
  let timer = null;
  let chain = Promise.resolve();
  let deleted = false;
  let keyboardFrame = 0;

  ctx.setHead('', '', { back: backTo });
  const status = h('span', { class: 'status', role: 'alert', hidden: true });
  const titleIn = h('input', {
    class: 'note-title', placeholder: 'Titre', value: data.title, enterkeyhint: 'next',
    oninput: () => { data.title = titleIn.value; changed(); },
  });
  const editable = h('div', {
    class: 'note-body rich-editor', contenteditable: 'true', role: 'textbox',
    'aria-label': 'Contenu de la note', 'aria-multiline': 'true',
    'data-placeholder': 'Écris ici…',
    oninput: () => { sync(); },
    onpaste: (e) => {
      e.preventDefault();
      const plain = e.clipboardData?.getData('text/plain') || '';
      document.execCommand('insertText', false, plain);
    },
  });

  // Conserver les anciennes notes Markdown en les convertissant à l'affichage.
  // Leur contenu n'est remplacé par du HTML que lors d'une modification.
  if (data.body.startsWith(RICH)) {
    const parsed = new DOMParser().parseFromString(data.body.slice(RICH.length), 'text/html');
    const allowed = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'P', 'DIV', 'BR', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'H2', 'H3', 'H4', 'CODE', 'PRE', 'HR', 'SPAN', 'INPUT', 'LABEL', 'IMG']);
    const clean = (node) => {
      for (const child of [...node.childNodes]) {
        if (child.nodeType === Node.COMMENT_NODE) { child.remove(); continue; }
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        if (!allowed.has(child.tagName)) {
          if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'SVG', 'MATH'].includes(child.tagName)) child.remove();
          else { clean(child); child.replaceWith(...child.childNodes); }
          continue;
        }
        if(child.tagName==='IMG'){
          const src=child.getAttribute('src'),w=Number(child.dataset.photoWidth),x=Number(child.dataset.photoX),y=child.hasAttribute('data-photo-y')?Number(child.dataset.photoY):null,link=photoLink(child.dataset.photoLink);
          if(!safePhoto(src)){child.remove();continue;}
          for(const a of [...child.attributes])child.removeAttribute(a.name);
          configurePhoto(child,src,w,x,y);if(link)child.dataset.photoLink=link;continue;
        }
        if (child.tagName === 'INPUT') {
          if (child.getAttribute('type') !== 'checkbox') { child.remove(); continue; }
          const checked = child.hasAttribute('checked');
          for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
          child.type = 'checkbox';
          child.checked = checked;
          if (checked) child.setAttribute('checked', '');
          continue;
        }
        const safeTextSize = child.tagName === 'SPAN' && ['12', '16', '17', '20', '24', '30'].includes(child.dataset.textSize) ? child.dataset.textSize : '';
        const safeClass = child.tagName === 'UL' && child.classList.contains('check-list') ? 'check-list' : child.tagName === 'LI' && child.classList.contains('check-item') ? 'check-item' : child.tagName === 'LABEL' && child.classList.contains('md-todo') ? 'md-todo' : '';
        for (const attr of [...child.attributes]) child.removeAttribute(attr.name);
        if (safeClass) child.className = safeClass;
        if (safeTextSize) child.dataset.textSize = safeTextSize;
        clean(child);
      }
    };
    clean(parsed.body);
    editable.replaceChildren(...[...parsed.body.childNodes].map(n => document.importNode(n, true)));
  } else if (data.body) {
    editable.append(...renderMd(data.body, () => {}));
    // Les anciennes listes Markdown deviennent également cochables.
  }

  // Le curseur natif d'iOS suffit : aucun caractère flottant ni animation.
  let editingStarted = false;
  const hintFormat = { bold: null, italic: null, underline: null };
  const scheduleCaretHint = () => {};
  const resetHintFormat = () => { hintFormat.bold = null; hintFormat.italic = null; hintFormat.underline = null; };
  const toolbar = h('div', { class: 'toolbar note-keyboard-toolbar', hidden: true });
  editable.addEventListener('change', (e) => {
    if (e.target.matches('input[type="checkbox"]')) {
      e.target.toggleAttribute('checked', e.target.checked);
      sync();
    }
  });
  // Garder les listes actives même quand une ligne est vide.
  // Retour crée toujours un nouvel élément; effacer sur une ligne vide
  // retire seulement sa puce, son numéro ou sa case à cocher.
  editable.addEventListener('beforeinput', (e) => {
    if (e.inputType !== 'insertParagraph' && e.inputType !== 'deleteContentBackward') return;
    const selection = window.getSelection();
    if (!selection?.rangeCount || !selection.isCollapsed) return;
    const node = selection.anchorNode;
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    const item = element?.closest('li');
    if (!item || !editable.contains(item)) return;
    const list = item.parentElement;
    if (!list || !['OL', 'UL'].includes(list.tagName)) return;
    const isCheck = list.classList.contains('check-list') || !!item.querySelector(':scope > input[type="checkbox"]');
    const content = [...item.childNodes].filter(n => !(n.nodeType === 1 && n.matches('input[type="checkbox"]')));
    const isEmpty = content.every(n => !(n.textContent || '').trim());
    const setCaret = (target, end = false) => {
      const range = document.createRange();
      range.selectNodeContents(target);
      range.collapse(!end);
      selection.removeAllRanges(); selection.addRange(range);
    };
    if (e.inputType === 'deleteContentBackward') {
      if (!isEmpty) return;
      e.preventDefault();
      const previous = item.previousElementSibling;
      if (previous) {
        // Revenir à l'élément précédent, même s'il appartient à la même liste.
        item.remove();
        setCaret(previous, true);
      } else {
        // Première ligne : retirer son marqueur sans déplacer le curseur ailleurs.
        const paragraph = document.createElement('div');
        paragraph.append(document.createElement('br'));
        list.before(paragraph);
        item.remove();
        setCaret(paragraph);
      }
      if (!list.children.length) list.remove();
      sync();
      return;
    }
    e.preventDefault();
    if(isEmpty){removeListMarker(item);return;}
    const next = document.createElement('li');
    if (isCheck) {
      next.className = 'check-item';
      const check = document.createElement('input');
      check.type = 'checkbox'; check.contentEditable = 'false';
      next.append(check, document.createTextNode(' '));
    } else next.append(document.createElement('br'));
    item.after(next);
    setCaret(next, true);
    sync();
  });

  const sync = () => {
    const copy=editable.cloneNode(true);copy.querySelectorAll('.photo-tools').forEach(n=>n.remove());data.body = RICH + copy.innerHTML;
    changed();
  };
  function changed() {
    status.hidden = true; status.textContent = '';
    clearTimeout(timer);
    timer = setTimeout(flush, 950);
  }
  function flush() {
    clearTimeout(timer);
    timer = null;
    chain = chain.then(persist);
    return chain;
  }
  async function persist() {
    if (deleted) return;
    if (!record && !data.title.trim() && !editable.textContent.trim() && !data.collage?.length && !editable.querySelector('img') && !noteFolders(data).length) { status.textContent = ''; return; }
    try {
      if (record) record = await db.update(record.id, { ...data });
      else {
        record = await db.add('note', { ...data });
        history.replaceState(null, '', '#/notes/' + record.id);
      }
      status.hidden = true; status.textContent = '';
      drawActions();
    } catch (e) { status.hidden = false; status.textContent = 'Non enregistré'; toast(errMsg(e)); }
  }

  // Garder la sélection du texte quand on touche les outils au-dessus du clavier.
  let savedRange = null;
  const rememberSelection = () => {
    const selection = window.getSelection();
    if (selection?.rangeCount && editable.contains(selection.anchorNode)) savedRange = selection.getRangeAt(0).cloneRange();
  };
  // Lire les styles du texte réellement sélectionné, plutôt que ceux
  // du curseur (qui peuvent différer sur Safari iPhone).
  const selectedStyleActive = (key, selection = window.getSelection()) => {
    if (!selection?.rangeCount || selection.isCollapsed) return document.queryCommandState(key);
    const range = selection.getRangeAt(0);
    const root = range.commonAncestorContainer;
    const walker = document.createTreeWalker(root.nodeType === Node.TEXT_NODE ? root.parentNode : root, NodeFilter.SHOW_TEXT);
    const nodes = root.nodeType === Node.TEXT_NODE ? [root] : [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    const selected = nodes.filter(node => node.textContent.trim() && range.intersectsNode(node));
    if (!selected.length) return document.queryCommandState(key);
    return selected.every(node => {
      const style = getComputedStyle(node.parentElement);
      if (key === 'bold') return style.fontWeight === 'bold' || Number(style.fontWeight) >= 600;
      if (key === 'italic') return style.fontStyle === 'italic' || style.fontStyle === 'oblique';
      if (key === 'underline') return style.textDecorationLine.includes('underline') || !!node.parentElement.closest('u');
      return false;
    });
  };
  const format = (command, value) => {
    editingStarted = true;
    const toggled = ['bold', 'italic', 'underline'].includes(command);
    editable.focus({ preventScroll: true });
    if (savedRange) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(savedRange);
    }
    // Capturer les trois styles indépendamment AVANT de changer l'un d'eux.
    // Safari peut perdre l'état des autres styles sur un curseur vide.
    const selection = window.getSelection();
    const hasSelectedText = !!selection && !selection.isCollapsed;
    const activeStyles = {};
    for (const key of ['bold', 'italic', 'underline'])
      activeStyles[key] = hasSelectedText
        ? selectedStyleActive(key, selection)
        : (hintFormat[key] ?? document.queryCommandState(key));
    document.execCommand(command, false, value);
    if (toggled && !hasSelectedText) {
      activeStyles[command] = !activeStyles[command];
      Object.assign(hintFormat, activeStyles);
    } else if (hasSelectedText) resetHintFormat();
    rememberSelection();
    sync();
    scheduleCaretHint();
  };
  const currentItem = () => {
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    const item = element?.closest('li');
    return item && editable.contains(item) ? item : null;
  };
  const removeListMarker = (item) => {
    const list = item.parentElement;
    const before = [...list.children].slice(0, [...list.children].indexOf(item));
    const after = [...list.children].slice([...list.children].indexOf(item) + 1);
    const paragraph = document.createElement('div');
    const check = item.querySelector(':scope > input[type="checkbox"]');
    if (check) check.remove();
    paragraph.append(...[...item.childNodes]);
    if (!paragraph.childNodes.length) paragraph.append(document.createElement('br'));
    if (after.length) {
      const remainder = list.cloneNode(false);
      remainder.append(...after);
      list.after(remainder);
    }
    list.after(paragraph);
    item.remove();
    if (!before.length) list.remove();
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(paragraph); range.collapse(false);
    selection.removeAllRanges(); selection.addRange(range);
    rememberSelection(); sync(); scheduleCaretHint();
  };
  const replaceEmptyListItem = (item, kind) => {
    if (!item) return false;
    const parent = item.parentElement;
    if (!parent || !['OL', 'UL'].includes(parent.tagName)) return false;
    const wasCheckbox = parent.classList.contains('check-list') || !!item.querySelector(':scope > input[type="checkbox"]');
    if ((kind === 'CHECK' && wasCheckbox) || (kind !== 'CHECK' && !wasCheckbox && parent.tagName === kind)) return false;
    const siblings = [...parent.children];
    const index = siblings.indexOf(item);
    const nextItems = siblings.slice(index + 1);
    if (nextItems.length) {
      const after = parent.cloneNode(false);
      after.append(...nextItems);
      parent.after(after);
    }
    const newList = document.createElement(kind === 'CHECK' ? 'ul' : kind.toLowerCase());
    if (kind === 'CHECK') newList.className = 'check-list';
    const next = document.createElement('li');
    if (kind === 'CHECK') {
      next.className = 'check-item';
      const check = document.createElement('input');
      check.type = 'checkbox'; check.contentEditable = 'false';
      next.append(check, document.createTextNode(' '));
    }
    const selectionBefore=window.getSelection();
    const marker=document.createComment('list-cursor');
    if(selectionBefore?.rangeCount && item.contains(selectionBefore.anchorNode)){const pos=selectionBefore.getRangeAt(0).cloneRange();pos.collapse(true);pos.insertNode(marker);}
    for(const child of [...item.childNodes]){if(child.nodeType===1&&child.matches('input[type="checkbox"]'))continue;next.append(child);}
    if(!next.childNodes.length)next.append(document.createElement('br'));
    newList.append(next);
    parent.after(newList);
    item.remove();
    if (!parent.children.length) parent.remove();
    const selection = window.getSelection();
    const range = document.createRange();
    if(marker.parentNode){range.setStartBefore(marker);range.collapse(true);marker.remove();}else{range.selectNodeContents(next);range.collapse(false);}
    selection.removeAllRanges(); selection.addRange(range);
    rememberSelection(); sync();scheduleCaretHint();
    return true;
  };
  const toggleList = (kind) => {
    editable.focus({ preventScroll: true });
    if (savedRange) {
      const selection = window.getSelection();
      selection.removeAllRanges(); selection.addRange(savedRange);
    }
    const item = currentItem();
    if (replaceEmptyListItem(item, kind)) return;
    if (item && item.parentElement.tagName === kind && !item.parentElement.classList.contains('check-list')) {
      removeListMarker(item);
    } else if (!item) {
      const selection = window.getSelection();
      const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
      const element = range && (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement);
      const block = element?.closest('p, div, h2, h3, h4, blockquote');
      if (range && block && block !== editable && editable.contains(block)) {
        // Convertir la ligne courante plutôt que d'ajouter une liste en dessous.
        const marker = document.createComment('note-list-cursor');
        const position = range.cloneRange();
        position.collapse(true);
        position.insertNode(marker);
        const list = document.createElement(kind.toLowerCase());
        const li = document.createElement('li');
        while (block.firstChild) li.append(block.firstChild);
        list.append(li);
        block.replaceWith(list);
        const cursor = document.createRange();
        cursor.setStartAfter(marker);
        cursor.collapse(true);
        marker.remove();
        selection.removeAllRanges();
        selection.addRange(cursor);
        rememberSelection();
        sync();
        scheduleCaretHint();
      } else format(kind === 'OL' ? 'insertOrderedList' : 'insertUnorderedList');
    } else format(kind === 'OL' ? 'insertOrderedList' : 'insertUnorderedList');
  };
  const insertCheckbox = () => {
    editable.focus({ preventScroll: true });
    if (savedRange) {
      const selection = window.getSelection();
      selection.removeAllRanges(); selection.addRange(savedRange);
    }
    const existing = currentItem();
    if (replaceEmptyListItem(existing, 'CHECK')) return;
    if (existing && (existing.parentElement.classList.contains('check-list') || existing.querySelector(':scope > input[type="checkbox"]'))) {
      removeListMarker(existing);
      return;
    }
    const selection = window.getSelection();
    const li = document.createElement('li'); li.className = 'check-item';
    const check = document.createElement('input'); check.type = 'checkbox'; check.contentEditable = 'false';
    li.append(check, document.createTextNode(' '));
    const list = document.createElement('ul'); list.className = 'check-list'; list.append(li);
    if(!selection?.rangeCount || !editable.contains(selection.anchorNode))return;
    const range = selection.getRangeAt(0);
    const element = range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement;
    const block = element.closest('p, div, h2, h3, h4, blockquote');
    if (block && editable.contains(block) && block !== editable) {
      // Transformer la ligne actuelle en case à cocher, sans ajouter de ligne.
      // Conserver le texte et sa mise en forme, même si la ligne est déjà remplie.
      const marker = document.createComment('note-check-cursor');
      const position = range.cloneRange();
      position.collapse(true);
      position.insertNode(marker);
      while (block.firstChild) li.append(block.firstChild);
      // Retirer l'espace initial si la ligne contenait déjà du texte.
      if (li.textContent.trim()) {
        const initialSpace = check.nextSibling;
        if (initialSpace?.nodeType === Node.TEXT_NODE && initialSpace.textContent === ' ') initialSpace.remove();
      }
      block.replaceWith(list);
      const cursor = document.createRange();
      cursor.setStartAfter(marker);
      cursor.collapse(true);
      marker.remove();
      selection.removeAllRanges(); selection.addRange(cursor);
    } else {
      range.collapse(false);
      range.insertNode(list);
      const cursor = document.createRange();
      cursor.selectNodeContents(li); cursor.collapse(false);
      selection.removeAllRanges(); selection.addRange(cursor);
    }
    rememberSelection(); sync(); scheduleCaretHint();
    return;
  };
  const sizeMenu = h('div', { class: 'note-size-menu', hidden: true });
  const sizeChoices = [
    ['h2', 'Titre', '30 px'],
    ['h3', 'Sous-titre', '24 px'],
    ['div', 'Texte normal', '16 px'],
    ['h4', 'Petit texte', '12 px'],
  ];
  const closeSizeMenu = () => { sizeMenu.hidden = true; };
  const selectionTextSizes = (selection = window.getSelection()) => {
    if (!selection?.rangeCount || selection.isCollapsed) return [];
    const range = selection.getRangeAt(0);
    const root = range.commonAncestorContainer;
    const walker = document.createTreeWalker(root.nodeType === Node.TEXT_NODE ? root.parentNode : root, NodeFilter.SHOW_TEXT);
    const nodes = root.nodeType === Node.TEXT_NODE ? [root] : [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    return nodes.filter(node => node.textContent.trim() && range.intersectsNode(node))
      .map(node => Math.round(parseFloat(getComputedStyle(node.parentElement).fontSize) || 16));
  };
  let pendingTextSize = null;
  // La taille est appliquée aux prochains caractères, même au milieu d'une ligne.
  // Les caractères déjà écrits ne sont jamais reformatés.
  const applyTextSize = (tag) => {
    closeSizeMenu();
    editable.focus({ preventScroll: true });
    if (savedRange) {
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(savedRange);
    }
    const chosenSize = { h2: '30', h3: '24', h4: '12', div: '16' }[tag];
    const selection = window.getSelection();
    if (selection?.rangeCount && !selection.isCollapsed && editable.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      // Sur une sélection, changer la taille du texte existant.
      // Sur un curseur simple, seule la prochaine saisie est concernée.
      const fragment = range.extractContents();
      const span = document.createElement('span');
      span.dataset.textSize = chosenSize;
      span.append(fragment);
      range.insertNode(span);
      const restored = document.createRange();
      restored.selectNodeContents(span);
      selection.removeAllRanges();
      selection.addRange(restored);
      rememberSelection();
      sync();
      updateToolStates();
      scheduleCaretHint();
      return;
    }
    pendingTextSize = chosenSize;
    rememberSelection();
    updateToolStates();
    scheduleCaretHint();
  };
  editable.addEventListener('beforeinput', (event) => {
    if (!pendingTextSize || event.inputType !== 'insertText' || !event.data || event.isComposing) return;
    const selection = window.getSelection();
    if (!selection?.rangeCount || !editable.contains(selection.anchorNode)) return;
    event.preventDefault();
    const range = selection.getRangeAt(0);
    range.deleteContents();
    const span = document.createElement('span');
    span.dataset.textSize = pendingTextSize;
    const textNode = document.createTextNode(event.data);
    span.append(textNode);
    range.insertNode(span);
    const next = document.createRange();
    next.setStart(textNode, textNode.length);
    next.collapse(true);
    selection.removeAllRanges();
    selection.addRange(next);
    rememberSelection();
    sync();
    scheduleCaretHint();
  });
  sizeMenu.append(...sizeChoices.map(([tag, label, size]) =>
    h('button', {
      type: 'button', class: 'note-size-choice', 'aria-label': label + ' · ' + size, 'data-size': ({h2:'30',h3:'24',h4:'12',div:'16'})[tag],
      onpointerdown: (e) => { rememberSelection(); e.preventDefault(); },
      onmousedown: (e) => e.preventDefault(),
      onclick: () => applyTextSize(tag),
    }, h('span',{},label),h('small',{},size))));
  const positionSizeMenu = () => {
    if (sizeMenu.hidden || !toolbar.isConnected) return;
    const headingButton = toolButtons.get('heading');
    if (!headingButton) return;
    const buttonRect = headingButton.getBoundingClientRect();
    const bodyRect = document.body.getBoundingClientRect();
    const menuWidth = sizeMenu.offsetWidth || 164;
    const menuHeight = sizeMenu.offsetHeight;
    // Le body est fixé à l'écran dans cette PWA. Utiliser ses coordonnées
    // plutôt que celles du visualViewport, déplacé par le clavier iOS.
    const left = Math.max(8, Math.min(buttonRect.left - bodyRect.left, bodyRect.width - menuWidth - 8));
    const top = buttonRect.top - bodyRect.top - menuHeight - 8;
    sizeMenu.style.left = Math.round(left) + 'px';
    sizeMenu.style.top = Math.round(Math.max(4, top)) + 'px';
  };
  const toggleHeading = () => {
    rememberSelection();
    sizeMenu.hidden = !sizeMenu.hidden;
    if (!sizeMenu.hidden) {
      positionToolbar();
      positionSizeMenu();
      requestAnimationFrame(positionSizeMenu);
    }
  };
  const toggleBlock = tag => {
    const node=window.getSelection()?.anchorNode;
    const el=node?.nodeType===1?node:node?.parentElement;
    format('formatBlock',el?.closest(tag)&&editable.contains(el.closest(tag))?'div':tag);
  };
  const tools = [
    ['heading', 'Taille du texte', toggleHeading],
    ['bold', 'Gras', () => format('bold')],
    ['italic', 'Italique', () => format('italic')],
    ['underline', 'Souligné', () => format('underline')],
    ['checkbox', 'Case à cocher', insertCheckbox],
    ['list', 'Liste à puces', () => toggleList('UL')],
    ['list-numbers', 'Liste numérotée', () => toggleList('OL')],
    ['quote', 'Citation', () => toggleBlock('blockquote')],
    ['code', 'Code', () => toggleBlock('pre')],
    ['minus', 'Séparateur', () => format('insertHorizontalRule')],
  ];
  const toolButtons = new Map();
  const updateToolStates = () => {
    const selection = window.getSelection();
    const node = selection?.anchorNode;
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    if (!element || !editable.contains(element)) {
      for (const button of toolButtons.values()) {
        button.classList.remove('is-active');
        button.setAttribute('aria-pressed', 'false');
      }
      return;
    }
    const item = element.closest('li');
    const list = item?.parentElement;
    const block = element.closest('h2, h3, h4, blockquote, pre, p, div, li');
    const hasSelectedText = !selection.isCollapsed;
    const states = {
      heading: hasSelectedText
        ? selectionTextSizes(selection).some(size => size !== 16)
        : (!!pendingTextSize && pendingTextSize !== '16') || ['H2', 'H3', 'H4'].includes(block?.tagName) || !!element.closest('span[data-text-size]:not([data-text-size="16"])'),
      checkbox: !!item && (list?.classList.contains('check-list') || !!item.querySelector(':scope > input[type="checkbox"]')),
      list: !!item && list?.tagName === 'UL' && !list.classList.contains('check-list'),
      'list-numbers': !!item && list?.tagName === 'OL',
      bold: hasSelectedText ? selectedStyleActive('bold', selection) : (hintFormat.bold ?? document.queryCommandState('bold')),
      italic: hasSelectedText ? selectedStyleActive('italic', selection) : (hintFormat.italic ?? document.queryCommandState('italic')),
      underline: hasSelectedText ? selectedStyleActive('underline', selection) : (hintFormat.underline ?? document.queryCommandState('underline')),
      quote: block?.tagName === 'BLOCKQUOTE',
      code: block?.tagName === 'PRE',
      minus: false,
    };
    for (const choice of sizeMenu.querySelectorAll('.note-size-choice')) {
      const size = choice.dataset.size;
      const sizes = hasSelectedText ? selectionTextSizes(selection) : [];
      const active = hasSelectedText ? sizes.length > 0 && sizes.every(value => String(value) === size) : (pendingTextSize ? pendingTextSize === size : Math.round(parseFloat(getComputedStyle(element).fontSize)) === Number(size));
      choice.classList.toggle('is-active', active);
      choice.setAttribute('aria-pressed', String(active));
    }
    for (const [name, button] of toolButtons) {
      const active = !!states[name];
      button.classList.toggle('is-active', active);
      button.setAttribute('aria-pressed', String(active));
    }
  };
  toolbar.append(...tools.map(([ic, label, fn]) => {
    const button = h('button', {
      type: 'button', 'aria-label': label, 'aria-pressed': 'false',
      onpointerdown: (e) => { rememberSelection(); e.preventDefault(); },
      onmousedown: (e) => e.preventDefault(),
      onclick: () => { if(ic!=='heading')closeSizeMenu();fn(); requestAnimationFrame(updateToolStates); },
    }, icon(ic));
    toolButtons.set(ic, button);
    return button;
  }));
  document.addEventListener('selectionchange', updateToolStates);
  editable.addEventListener('input', updateToolStates);
  editable.addEventListener('keyup', updateToolStates);
  editable.addEventListener('keyup', rememberSelection);
  editable.addEventListener('mouseup', rememberSelection);
  document.addEventListener('selectionchange', rememberSelection);

  // Synchronisation clavier iOS : fonctionne avec clavier ouvert OU fermé,
  // y compris quand l'application revient du mode arrière-plan.
  let keyboardRecoveryTimers = [];
  let keyboardPoll = 0;
  let lastKeyboardGeometry = '';
  let trackingUntil = 0;
  let tracking = false;
  let toolbarHeight = 0;
  const screenHeightProbe = h('div', { 'aria-hidden': 'true', style: 'position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none;' });
  document.body.append(screenHeightProbe);
  let lastViewportHeight = -1;
  let lastViewportOffset = 0;
  const positionToolbar = () => {
    if (!toolbar.isConnected || document.hidden) return;
    const vp = window.visualViewport;
    const visibleBottom = vp ? vp.offsetTop + vp.height : window.innerHeight;
    const layoutHeight = screenHeightProbe.offsetHeight || document.documentElement.clientHeight || window.innerHeight;
    const keyboardOpen = layoutHeight - (vp?.height || window.innerHeight) > 100;
    const show=document.activeElement===editable && keyboardOpen;
    if(toolbar.hidden===show){toolbar.hidden=!show;toolbarHeight=0;}
    if(!show)closeSizeMenu();
    if (toolbar.classList.contains('keyboard-visible') !== keyboardOpen) {
      toolbar.classList.toggle('keyboard-visible', keyboardOpen);
      toolbarHeight = 0;
    }
    if (!show) toolbarHeight=0;else if (!toolbarHeight) toolbarHeight = toolbar.offsetHeight;
    const height = vp?.height || window.innerHeight;
    const offset = vp?.offsetTop || 0;
    // Recalculer aussi après la fermeture du clavier, même si le viewport est inchangé.
    lastViewportHeight = height;
    lastViewportOffset = offset;
    const toolbarMargin = 0;
    const top = Math.max(0, (keyboardOpen ? visibleBottom : layoutHeight) - toolbarHeight - toolbarMargin);
    const editorHeight = Math.max(0, (keyboardOpen ? visibleBottom : layoutHeight) - toolbarHeight - toolbarMargin);
    document.body.style.setProperty('--note-editor-height', editorHeight + 'px');
    toolbar.style.bottom = 'auto';
    const nextTop = top + 'px';
    if (toolbar.style.top !== nextTop) toolbar.style.top = nextTop;
    positionSizeMenu();
  };
  const clearKeyboardRecovery = () => {
    cancelAnimationFrame(keyboardFrame);
    tracking = false;
    trackingUntil = 0;
    clearInterval(keyboardPoll);
    keyboardRecoveryTimers.forEach(clearTimeout);
    keyboardRecoveryTimers = [];
    keyboardPoll = 0;
  };
  const followKeyboard = () => {
    if (document.hidden || !toolbar.isConnected) return;
    trackingUntil = performance.now() + 450;
    // Ne pas annuler la boucle à chaque événement resize : cela retardait
    // le placement pendant les animations et le défilement du clavier.
    positionToolbar();
    if (!tracking) {
      tracking = true;
      const tick = now => {
        if (!toolbar.isConnected || document.hidden) { tracking = false; return; }
        positionToolbar();
        if (now < trackingUntil) keyboardFrame = requestAnimationFrame(tick);
        else tracking = false;
      };
      keyboardFrame = requestAnimationFrame(tick);
    }
    if (!keyboardPoll) {
      keyboardPoll = setInterval(() => {
        if (document.hidden || !toolbar.isConnected) return;
        const vp = window.visualViewport;
        const geometry = [vp?.height, vp?.offsetTop, window.innerHeight,
          document.documentElement.clientHeight].join(':');
        if (geometry !== lastKeyboardGeometry) {
          lastKeyboardGeometry = geometry;
          followKeyboard();
        }
      }, 100);
    }
  };
  const onResume = () => {
    if (document.hidden) {
      clearKeyboardRecovery();
      lastKeyboardGeometry = '';
      return;
    }
    // Restaurer les éléments si une ancienne reprise iOS les a détachés.
    if (!toolbar.isConnected) document.body.append(toolbar);
    if (!sizeMenu.isConnected) document.body.append(sizeMenu);
    lastKeyboardGeometry = '';
    lastViewportHeight = -1;
    toolbarHeight = 0;
    followKeyboard();
    keyboardRecoveryTimers.forEach(clearTimeout);
    keyboardRecoveryTimers = [150, 400, 800, 1400, 2400, 3500].map(delay => setTimeout(followKeyboard, delay));
  };
  document.addEventListener('visibilitychange', onResume);
  window.addEventListener('pageshow', onResume);
  window.addEventListener('focus', onResume);
  window.addEventListener('orientationchange', followKeyboard);
  window.visualViewport?.addEventListener('resize', followKeyboard);
  window.visualViewport?.addEventListener('scroll', followKeyboard, { passive: true });
  window.addEventListener('resize', followKeyboard);
  // Le scroll interne de la note ne change pas la géométrie du clavier.
  toolbar.addEventListener('scroll', positionSizeMenu, { passive: true });
  editable.addEventListener('focus', followKeyboard);
  editable.addEventListener('blur', followKeyboard);
  titleIn.addEventListener('focus', followKeyboard);
  titleIn.addEventListener('blur', followKeyboard);

  async function setFolderMembership(folderId,include){
    const previous={folderIds:data.folderIds,folderId:data.folderId,categoryId:data.categoryId};
    const ids=include?[...new Set([...noteFolders(data),folderId])]:noteFolders(data).filter(id=>id!==folderId);
    data.folderIds=ids;data.folderId=ids[0]||null;data.categoryId=null;
    changed();await flush();
    if(!record || !status.hidden || noteFolders(record.data).includes(folderId)!==include){
      Object.assign(data,previous);
      throw Error('La modification du dossier n’a pas été enregistrée. Réessaie.');
    }
  }
  function openFolderMenu(){
    sheet('Ajouter au dossier',close=>{
      const list=h('div',{class:'notes-options'});
      let busy=false;
      const draw=()=>list.replaceChildren(
        h('button',{class:'notes-option-row',type:'button',disabled:busy,onclick:()=>{if(busy)return;close();editFolder(null,async created=>{await setFolderMembership(created.id,true);toast('Note ajoutée au dossier.');});}},icon('folder-plus'),'Créer un nouveau dossier'),
        ...db.all('note_folder').sort((a,b)=>String(a.data.title).localeCompare(String(b.data.title),'fr')).map(f=>{
          const checked=noteFolders(data).includes(f.id);
          return h('button',{class:'notes-option-row notes-folder-toggle',type:'button','aria-pressed':String(checked),disabled:busy,onclick:async()=>{
            if(busy)return;busy=true;draw();
            try{await setFolderMembership(f.id,!checked);}catch(err){toast(errMsg(err));}finally{busy=false;draw();}
          }},icon(f.data.icon||'folder'),h('span',{style:f.data.color?{color:f.data.color}:null},f.data.title),icon(checked?'check':'circle'));
        }));
      draw();return list;
    });
  }
  function drawActions(){
    if(!titleIn.isConnected)return;
    ctx.setActions([h('button',{class:'icon-btn',type:'button','aria-label':'Ajouter des photos',onclick:()=>photoInput.click()},icon('photo')),h('button',{class:'icon-btn',type:'button','aria-label':'Options de la note',onclick:()=>{
      sheet('Options de la note',close=>h('div',{class:'notes-options'},
        h('button',{class:'notes-option-row',onclick:()=>{close();openFolderMenu();}},
          icon('folder-plus'),'Ajouter au dossier'),
        h('button',{class:'notes-option-row',onclick:()=>{
          data.pinned=!data.pinned;changed();flush();drawActions();close();
          toast(data.pinned?'Note épinglée':'Note désépinglée');
        }},icon('pin'),data.pinned?'Désépingler':'Épingler'),
        record?h('button',{class:'notes-option-row danger',onclick:async()=>{
          if(!confirm('Supprimer cette note ?'))return;
          try{deleted=true;clearTimeout(timer);await chain;const ids=noteFolders(data);await db.remove(record.id);for(const fid of ids)await pruneEmptyFolder(fid);close();window.appNavigate(backTo);}
          catch(e){deleted=false;toast(errMsg(e));}
        }},icon('trash'),'Supprimer'):null));
    }},icon('dots'))]);
  }

  document.body.classList.add('note-editor-layout');
  ctx.main.classList.add('note-editing-host');
  const photoInput=attachPhotos(editable,data,sync,()=>savedRange);
  ctx.main.append(titleIn, editable, status,photoInput);
  // Le clavier et la barre restent dans le repère écran : le glissement
  // interactif transforme #app, donc la barre ne doit pas être son enfant.
  document.body.append(toolbar);
  // Hors du conteneur défilant : iOS positionne ainsi le menu en coordonnées écran.
  document.body.append(sizeMenu);
  let focusTimer=0;
  ctx.onSuspend(() => { if (timer) flush();clearKeyboardRecovery();clearTimeout(focusTimer); });
  ctx.onLeave(() => {
    clearTimeout(focusTimer);
    closeSizeMenu();
    sizeMenu.remove();
    toolbar.remove();
    screenHeightProbe.remove();
    ctx.main.classList.remove('note-editing-host');
    document.body.classList.remove('note-editor-layout');
    document.body.style.removeProperty('--note-editor-height');
    if (timer) flush();
    clearKeyboardRecovery();
    document.removeEventListener('visibilitychange', onResume);
    window.removeEventListener('pageshow', onResume);
    window.removeEventListener('focus', onResume);
    window.visualViewport?.removeEventListener('resize', followKeyboard);
    window.visualViewport?.removeEventListener('scroll', followKeyboard);

    window.removeEventListener('resize', followKeyboard);
    window.removeEventListener('orientationchange', followKeyboard);

    document.removeEventListener('selectionchange', updateToolStates);
    document.removeEventListener('selectionchange', rememberSelection);
  });
  drawActions();
  followKeyboard();
  if (!record) focusTimer=setTimeout(()=>{if(titleIn.isConnected&&!document.hidden)titleIn.focus();},50);
}

async function compressPhoto(file){
 if(!/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type)&&!(/\.(heic|heif)$/i.test(file.name)))throw Error('Choisis une photo compatible.');
 if(file.size>25*1024*1024)throw Error('Photo trop volumineuse (25 Mo maximum).');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
  if(!ctx||!img.naturalWidth||!img.naturalHeight)throw Error('Photo illisible.');
  for(const max of [1000,800,600,400]){
   const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
   canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
   ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
   for(const q of [.8,.65,.5]){const src=canvas.toDataURL('image/jpeg',q);if(src.length<=110000)return {src,ratio:canvas.width/canvas.height};}
  }
  throw Error('Impossible de compresser cette photo.');
 }finally{URL.revokeObjectURL(url);}
}

function safePhoto(src){return typeof src==='string'&&src.length<=110000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(src);}

function photoLink(value){try{const u=new URL(String(value||'').trim());return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u.href:'';}catch{return '';}}
function configurePhoto(img,src,w=48,x=0,y=null){
 w=Math.max(15,Math.min(100,w||48));x=Math.max(0,Math.min(100-w,x||0));
 img.src=src;img.alt='Photo de la note';img.draggable=false;img.contentEditable='false';
 img.className='note-inline-photo';img.dataset.photoWidth=w;img.dataset.photoX=x;
 img.style.width=w+'%';img.style.marginLeft=x+'%';
 if(y!==null&&Number.isFinite(y)){img.dataset.photoY=Math.max(0,y);img.style.position='absolute';img.style.left=x+'%';img.style.top=Math.max(0,y)+'px';img.style.margin='0';}
}
function attachPhotos(editor,data,sync,getRange){
 const input=h('input',{type:'file',accept:'image/*',multiple:true,hidden:true});
 const make=(src,w,x,y)=>{const img=document.createElement('img');configurePhoto(img,src,w,x,y);return img;};
 let selected=null,busy=false,gesture=null;const points=new Map();
 const images=()=>[...editor.querySelectorAll('img.note-inline-photo')];
 const controls=new Map();
 function updateControls(){
  const current=images();for(const [im,tools] of controls)if(!current.includes(im)){tools.remove();controls.delete(im);}
  for(const im of current){let tools=controls.get(im);if(!tools){
   const del=h('button',{type:'button',class:'photo-delete','aria-label':'Supprimer la photo',onclick:e=>{e.preventDefault();e.stopPropagation();if(confirm('Supprimer cette photo ?')){im.remove();if(selected===im)select(null);save();}}},icon('trash'));
   const link=h('a',{class:'photo-link','aria-label':'Ouvrir le lien',target:'_blank',rel:'noopener noreferrer'},icon('link'));
   tools=h('div',{class:'photo-tools',contenteditable:'false'},del,link);controls.set(im,tools);editor.append(tools);
   for(const type of ['pointerdown','mousedown','touchstart'])tools.addEventListener(type,e=>{e.stopPropagation();if(type==='mousedown')e.preventDefault();if(document.activeElement===editor)editor.blur();},{passive:false});
   im.addEventListener('load',extent);
  }
  const url=photoLink(im.dataset.photoLink),link=tools.querySelector('a');link.hidden=!url;if(url)link.href=url;else link.removeAttribute('href');
  tools.style.left=im.offsetLeft+'px';tools.style.top=im.offsetTop+'px';tools.style.width=im.offsetWidth+'px';tools.style.height=im.offsetHeight+'px';// Each photo owns two consecutive stacking levels; the next photo covers both.
  const level=10+current.indexOf(im)*2;im.style.zIndex=String(level);tools.style.zIndex=String(level+1);tools.hidden=im!==selected;
  }
 }
 function extent(){let bottom=240;for(const im of images())if(im.hasAttribute('data-photo-y'))bottom=Math.max(bottom,Number(im.dataset.photoY)+im.offsetHeight+32);editor.style.minHeight=bottom+'px';updateControls();}
 function select(im){selected=im;for(const i of images())i.classList.toggle('photo-selected',i===im);updateControls();}
 function save(){extent();sync();}
 function migrate(){if(!editor.isConnected)return;const rect=editor.getBoundingClientRect();const old=images().filter(i=>!i.hasAttribute('data-photo-y'));const positions=old.map(i=>[i,i.getBoundingClientRect().top-rect.top]);for(const [i,y] of positions){configurePhoto(i,i.src,Number(i.dataset.photoWidth),Number(i.dataset.photoX),Math.max(0,y));editor.append(i);}if(old.length)save();else extent();}
 if(Array.isArray(data.collage)&&data.collage.length&&data.collage.every(p=>safePhoto(p.src))){for(const p of data.collage)editor.append(make(p.src,p.w*100,p.x*100,p.y*400));delete data.collage;sync();}
 requestAnimationFrame(migrate);
 input.addEventListener('change',async()=>{
  if(busy)return;busy=true;
  try{for(const f of Array.from(input.files||[])){
   const p=await compressPhoto(f);if(!editor.isConnected)break;
   const rect=editor.getBoundingClientRect(),range=getRange(),caret=range?.getBoundingClientRect();
   const y=caret&&editor.contains(range.commonAncestorContainer)?Math.max(0,caret.top-rect.top):Math.max(0,Math.min(editor.clientHeight-80,100+images().length*32));
   const im=make(p.src,48,Math.min(40,images().length*7),y);const raw=prompt('Lien Internet facultatif (https://…)','');const url=photoLink(raw);if(raw&&!url)toast('Lien invalide : photo ajoutée sans lien.');if(url)im.dataset.photoLink=url;if(!editor.isConnected)break;editor.append(im);select(im);im.addEventListener('load',extent,{once:true});save();
  }}catch(e){toast(errMsg(e));}finally{busy=false;input.value='';}
 });
 function baseline(){if(!selected||!points.size)return;const a=[...points.values()],r=editor.getBoundingClientRect();gesture={x:Number(selected.dataset.photoX)*r.width/100,y:Number(selected.dataset.photoY)||0,w:Number(selected.dataset.photoWidth)*r.width/100,cx:a.reduce((s,p)=>s+p.x,0)/a.length,cy:a.reduce((s,p)=>s+p.y,0)/a.length,d:a.length===2?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y):0};}
 // Safari can synthesize a focus-producing click after a touch gesture.
 for(const type of ['touchstart','mousedown','click']){
  editor.addEventListener(type,e=>{
   if(!e.target.closest('img.note-inline-photo'))return;
   if(type!=='touchstart')e.preventDefault();
   if(document.activeElement===editor)editor.blur();
  },{capture:true,passive:false});
 }
 editor.addEventListener('pointerdown',e=>{
  const im=e.target.closest('img.note-inline-photo');if(!im||e.button!==0||points.size>=2)return;
  if(points.size&&im!==selected)return;e.preventDefault();e.stopPropagation();
  if(document.activeElement===editor)editor.blur();
  window.getSelection()?.removeAllRanges();
  if(!points.size){editor.append(im);select(im);}
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});editor.setPointerCapture(e.pointerId);baseline();
 });
 editor.addEventListener('pointermove',e=>{
  if(!points.has(e.pointerId)||!gesture||!selected)return;e.preventDefault();
  points.set(e.pointerId,{x:e.clientX,y:e.clientY});const a=[...points.values()],r=editor.getBoundingClientRect(),g=gesture;if(!r.width)return;
  const cx=a.reduce((s,p)=>s+p.x,0)/a.length,cy=a.reduce((s,p)=>s+p.y,0)/a.length;
  const scale=a.length===2&&g.d>0?Math.hypot(a[0].x-a[1].x,a[0].y-a[1].y)/g.d:1;
  const w=Math.max(r.width*.15,Math.min(r.width,g.w*scale)),factor=w/g.w;
  const x=g.x+cx-g.cx+(g.cx-r.left-g.x)*(1-factor),y=g.y+cy-g.cy+(g.cy-r.top-g.y)*(1-factor);
  configurePhoto(selected,selected.src,w/r.width*100,x/r.width*100,Math.min(10000,Math.max(0,y)));selected.classList.add('photo-selected');extent();
 });
 function end(e){if(!points.delete(e.pointerId))return;if(points.size)baseline();else{gesture=null;save();}}
 for(const type of ['pointerup','pointercancel','lostpointercapture'])editor.addEventListener(type,end);
 editor.addEventListener('pointerdown',e=>{if(!e.target.closest('img.note-inline-photo,.photo-tools')&&!points.size)select(null);});
 editor.addEventListener('focus',()=>{if(!points.size)select(null);});
 editor.addEventListener('contextmenu',e=>{const im=e.target.closest('img.note-inline-photo');if(!im)return;e.preventDefault();if(points.size)return;sheet('Photo',close=>h('div',{class:'notes-options'},h('button',{class:'notes-option-row',onclick:()=>{const raw=prompt('Lien Internet (vide pour retirer)',im.dataset.photoLink||'');if(raw===null)return;const url=photoLink(raw);if(raw&&!url){toast('Lien invalide.');return;}if(url)im.dataset.photoLink=url;else delete im.dataset.photoLink;save();close();}},icon('link'),'Modifier le lien'),h('button',{class:'notes-option-row danger',onclick:()=>{if(confirm('Retirer cette photo ?')){im.remove();select(null);save();close();}}},'Supprimer')));});
 return input;
}

export function quickFolder(){editFolder();}
