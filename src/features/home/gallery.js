import { h, icon } from '../../core/ui.js?v=232';
import { widgets } from './widgets.js?v=232';
import { widgetFace } from './widget-face.js?v=232';

export function createWidgetGallery({selected,toggleWidget,getTrigger,getLayout}) {
  let size=2, category='all', query='', signature='';
  const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  function refreshGallery(){
    const list=gallery?.querySelector('.home-widget-catalog');if(!list)return;
    const ids=selected(), positions=getLayout();
    const matches=widgets.filter(w=>(category==='all'||w.group===category)&&normalize(w.title+' '+w.group).includes(normalize(query.trim())));
    const data=matches.map(w=>[w,w.read()]);
    const key=JSON.stringify([size,category,query,ids,positions,data.map(([w,v])=>[w.id,v])]);
    if(key===signature)return;
    list.replaceChildren(...[...new Set(matches.map(w=>w.group))].map(group=>h('section',{class:'home-widget-group'},h('h3',{},group),h('div',{class:'home-widget-choices home-gallery-size-'+size},...data.filter(([w])=>w.group===group).map(([w,values])=>{
      const added=ids.includes(w.id),same=added&&positions[w.id]?.width===size;
      return h('button',{type:'button',class:'home-widget-choice home-gallery-preview-'+size,disabled:same,'aria-label':(same?'Déjà ajouté : ':added?'Redimensionner : ':'Ajouter : ')+w.title,onclick:async e=>{
        const button=e.currentTarget;button.disabled=true;
        try{await toggleWidget(w.id,size);}finally{if(button.isConnected)button.disabled=same;}
      }},h('div',{class:'home-widget-face'+(size===1?' home-widget-small-face':'')},...widgetFace(w,values,size)),h('span',{class:'home-widget-add'},icon(same?'check':added?'arrows-maximize':'plus'),same?'Ajouté':added?'Modifier':'Ajouter'));
    })))));
    signature=key;
    if(!matches.length)list.append(h('p',{class:'home-gallery-empty'},'Aucun widget trouvé.'));
  }
  let gallery = null, galleryOpener = null;
  function closeGallery() {
    if (!gallery) return;
    const closing = gallery;
    gallery = null;
    closing.classList.add('closing');
    setTimeout(()=>closing.remove(),260);
    (galleryOpener?.isConnected?galleryOpener:getTrigger()).focus({preventScroll:true});
  }
  function openGallery(opener) {
    if (gallery) return;
    galleryOpener=opener||getTrigger();size=2;category='all';query='';signature='';
    const close = h('button',{type:'button',class:'home-gallery-close','aria-label':'Fermer la galerie',onclick:closeGallery},icon('x'));
    const search=h('input',{type:'search',placeholder:'Rechercher un widget','aria-label':'Rechercher un widget',oninput:e=>{query=e.target.value;refreshGallery();}});
    const filter=h('select',{'aria-label':'Catégorie',onchange:e=>{category=e.target.value;refreshGallery();}},h('option',{value:'all'},'Toutes les catégories'));
    filter.replaceChildren(h('option',{value:'all'},'Toutes les catégories'),...[...new Set(widgets.map(w=>w.group))].map(g=>h('option',{value:g},g)));
    const sizes=h('div',{class:'home-gallery-sizes',role:'group','aria-label':'Dimension du widget'},...[1,2,4].map((n,i)=>h('button',{type:'button','aria-pressed':String(n===size),onclick:e=>{size=n;for(const b of sizes.children)b.setAttribute('aria-pressed',String(b===e.currentTarget));refreshGallery();}},['Petit','Moyen','Grand'][i])));
    gallery = h('div',{class:'home-gallery-overlay',role:'dialog','aria-modal':'true','aria-label':'Ajouter un widget'},
      h('div',{class:'home-gallery-safe-probe','aria-hidden':'true'}),
      h('div',{class:'home-gallery-panel'},
        h('div',{class:'home-gallery-handle','aria-hidden':'true'}),
        h('header',{class:'home-gallery-head'},h('h2',{},'Ajouter un widget'),close),
        h('p',{class:'home-gallery-description'},'Choisis une dimension, puis ajoute un widget.'),h('div',{class:'home-gallery-filters'},search,filter,sizes),
        h('div',{class:'home-widget-catalog'})));
    gallery.addEventListener('click',e=>{if(e.target===gallery)closeGallery();});
      // Un seul scroller natif : le premier déplacement révèle la feuille,
    // puis le même geste défile dans le catalogue, avec inertie WebKit.
    document.body.append(gallery);
    gallery.scrollTop=0;
    refreshGallery();
    close.focus({preventScroll:true});
  }
  return {refresh:refreshGallery,open:openGallery,close:closeGallery,isOpen:()=>!!gallery};
}
