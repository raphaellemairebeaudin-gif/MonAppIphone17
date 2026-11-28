import * as db from './db.js';
import { h, icon, initials, toast, errMsg, sheet, field, today, fmtMoney } from './ui.js';

import { balance } from './view-budget-banks.js';
import { investmentBalance } from './view-budget-extra.js';

export const meta = { label: 'Accueil', icon: 'home' };

export function render(ctx) {
  ctx.setHead('', '');
  const menu = h('div', { class: 'home-glass-menu', hidden: true },
    h('button', { class: 'home-glass-option', type: 'button', onclick: () => { closeMenu(); location.hash = '#/settings'; } }, 'Réglages'));
  const trigger = h('button', { class: 'icon-btn home-glass-trigger', type: 'button', 'aria-label': 'Plus d’options', 'aria-expanded': 'false', onclick: () => {
    if (!menu.hidden) closeMenu();
    else { menu.hidden = false; trigger.setAttribute('aria-expanded', 'true'); }
  } }, h('span', { class: 'home-glass-dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i')));
  const options = h('div', { class: 'home-glass-anchor' }, trigger, menu);
  function closeMenu() { menu.hidden = true; trigger.setAttribute('aria-expanded', 'false'); }
  const outside = e => { if (!options.contains(e.target)) closeMenu(); };
  const escape = e => { if (e.key === 'Escape') closeMenu(); };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('keydown', escape);
  ctx.onLeave(() => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); });
  ctx.setActions([options]);
  ctx.setFab(null);
  const root = h('section', { class: 'home-dashboard' });
  const photoInput = h('input', {
    type: 'file', accept: 'image/*', class: 'home-photo-input',
    'aria-label': 'Choisir une photo de profil'
  });
  const draw = () => {
    const profile = db.getProfile().data;
    const parts = String(profile.name || '').trim().split(/\s+/).filter(Boolean);
    const firstName = profile.firstName || parts[0] || (ctx.session.user.email || '').split('@')[0] || 'Moi';
    const lastName = profile.lastName || parts.slice(1).join(' ');
    const name = [firstName, lastName].filter(Boolean).join(' ');
    const avatar = h('button', { type: 'button', class: 'home-avatar',
      'aria-label': 'Changer ma photo de profil', onclick: () => photoInput.click()
    }, profile.avatarDataUrl
      ? h('img', { src: profile.avatarDataUrl, alt: 'Photo de profil' })
      : h('span', {}, initials(name)));
    const editName = () => sheet('Modifier mon nom', close => {
      const first = h('input', { value: firstName, placeholder: 'Prénom', autocomplete: 'given-name' });
      const last = h('input', { value: lastName, placeholder: 'Nom de famille', autocomplete: 'family-name' });
      return h('div', {}, field('Prénom', first), field('Nom de famille', last),
        h('div', { class: 'btnrow' }, h('button', { class: 'btn primary', type: 'button',
          onclick: async () => {
            try {
              const given = first.value.trim();
              const family = last.value.trim();
              if (!given) { toast('Entre ton prénom.'); return; }
              await db.saveProfile({ firstName: given, lastName: family, name: [given, family].filter(Boolean).join(' ') });
              close();
            } catch (error) { toast(errMsg(error)); }
          }
        }, 'Enregistrer')));
    });
    const date = today();
    const now = new Date();
    const monday = new Date(now.getFullYear(),now.getMonth(),now.getDate() - (now.getDay()+6)%7);
    const weekStart = [monday.getFullYear(),String(monday.getMonth()+1).padStart(2,'0'),String(monday.getDate()).padStart(2,'0')].join('-');
    const workouts = db.all('workout');
    const completed = workouts.filter(w=>w.data.date && w.data.date<=date && (w.data.status==='completed'||!w.data.status));
    const weekCount = completed.filter(w=>w.data.date>=weekStart).length;
    const upcoming = workouts.filter(w=>w.data.date>=date && (w.data.status==='planned'||(!w.data.status&&w.data.date>date))).sort((a,b)=>a.data.date.localeCompare(b.data.date))[0];
    const notes = db.all('note');
    const supplements = db.all('supp');
    const low = supplements.filter(s=>Number(s.data.remaining||0)<=Number(s.data.low||0)).length;
    const accounts = db.all('bank_account');
    const investments = db.all('investment_account');
    const worth = accounts.filter(a=>a.data.type==='checking'||a.data.type==='credit').reduce((sum,a)=>sum+(a.data.type==='credit'?-1:1)*balance(a),0)+investments.reduce((sum,a)=>sum+investmentBalance(a),0);
    const tile = (route, glyph, title, value, detail) => h('button',{class:'home-module',type:'button',onclick:()=>{location.hash='#/'+route;}},
      h('div',{class:'home-module-top'},h('span',{class:'home-module-icon'},icon(glyph)),icon('chevron-right')),
      h('span',{class:'home-module-label'},title),h('strong',{class:'home-module-value'},value),h('span',{class:'home-module-detail'},detail));
    root.replaceChildren(
      h('div',{class:'home-profile-line'},
        h('div',{class:'home-profile-copy'},h('span',{class:'home-date'},new Intl.DateTimeFormat('fr-CA',{weekday:'long',day:'numeric',month:'long'}).format(now)),
          h('button',{type:'button',class:'home-name-button','aria-label':'Modifier mon nom',onclick:editName},h('span',{class:'home-name'},'Bonjour, '+firstName),h('span',{class:'home-surname'},'Ton espace personnel'))),
        avatar),
      h('button',{class:'home-feature',type:'button',onclick:()=>{location.hash='#/train';}},
        h('div',{class:'home-feature-top'},h('span',{class:'home-eyebrow'},'ENTRAÎNEMENT'),icon('barbell')),
        h('strong',{class:'home-feature-number'},String(weekCount)),
        h('span',{class:'home-feature-caption'},'séance'+(weekCount===1?'':'s')+' cette semaine'),
        h('div',{class:'home-feature-bottom'},h('span',{},upcoming?'À venir : '+(upcoming.data.name||'Séance'):'Voir mes entraînements'),icon('chevron-right'))),
      h('h2',{class:'home-section-title'},'Mon espace'),
      h('div',{class:'home-module-grid'},
        tile('notes','notes','Notes',String(notes.length),'Mes notes'),
        tile('supp','pill','Suppléments',String(supplements.length),low?low+' à racheter':'Inventaire'),
        tile('budget','wallet','Budget',accounts.length||investments.length?fmtMoney(worth):'—','Patrimoine net estimé')),
      photoInput);

  };
  photoInput.addEventListener('change', async () => {
    const file = photoInput.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast('Choisis une image valide.'); return; }
    if (file.size > 12 * 1024 * 1024) { toast('Image trop volumineuse (maximum 12 Mo).'); return; }
    try {
      const image = await createImageBitmap(file);
      const canvas = document.createElement('canvas');
      const size = 320;
      canvas.width = size; canvas.height = size;
      const context = canvas.getContext('2d');
      const side = Math.min(image.width, image.height);
      context.drawImage(image, (image.width - side) / 2, (image.height - side) / 2,
        side, side, 0, 0, size, size);
      image.close?.();
      await db.saveProfile({ avatarDataUrl: canvas.toDataURL('image/jpeg', 0.78) });
      toast('Photo mise à jour.');
    } catch (error) {
      toast('Impossible d’enregistrer la photo : ' + errMsg(error));
    }
    photoInput.value = '';
  });
  ctx.main.replaceChildren(root);
  ctx.onData(draw);
  draw();
}
