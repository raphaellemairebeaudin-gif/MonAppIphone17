import { h, icon } from '../../core/ui.js?v=221';
import { widgets } from './widgets.js?v=221';
import { widgetFace } from './widget-face.js?v=221';

export function createWidgetGallery({selected,toggleWidget,getTrigger}) {
  function refreshGallery(){
    const list=gallery?.querySelector('.home-widget-catalog');if(!list)return;
    const ids=selected();
    list.replaceChildren(...[...new Set(widgets.map(w=>w.group))].map(group=>h('section',{class:'home-widget-group'},h('h3',{},group),h('div',{class:'home-widget-choices'},...widgets.filter(w=>w.group===group).map(w=>h('button',{type:'button',class:'home-widget-choice'+(w.wide?' home-widget-wide':''),'aria-pressed':String(ids.includes(w.id)),onclick:()=>toggleWidget(w.id)},h('div',{class:'home-widget-face'},...widgetFace(w)),h('span',{class:'home-widget-add'},icon(ids.includes(w.id)?'check':'plus'),ids.includes(w.id)?'Ajouté':'Ajouter')))))));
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
    galleryOpener=opener||getTrigger();
    const close = h('button',{type:'button',class:'home-gallery-close','aria-label':'Fermer la galerie',onclick:closeGallery},icon('x'));
    gallery = h('div',{class:'home-gallery-overlay',role:'dialog','aria-modal':'true','aria-label':'Ajouter un widget'},
      h('div',{class:'home-gallery-safe-probe','aria-hidden':'true'}),
      h('div',{class:'home-gallery-panel'},
        h('div',{class:'home-gallery-handle','aria-hidden':'true'}),
        h('header',{class:'home-gallery-head'},h('h2',{},'Ajouter un widget'),close),
        h('p',{class:'home-gallery-description'},'Personnalise ton écran d’accueil.'),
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
