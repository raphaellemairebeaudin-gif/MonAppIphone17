import { h } from './ui.js';

export const meta = { label: 'Réglages', icon: 'settings' };

export function render(ctx) {
  ctx.setHead(meta.label, '', { back: '#/home', close: true });
  ctx.setFab(null);
  ctx.main.replaceChildren(h('section', { class: 'settings-empty' }));
}
