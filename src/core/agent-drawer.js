import {icon} from './icons.js';
export function installAgentDrawer(app,navigate){
 const drawer=document.createElement('aside');drawer.className='agent-drawer';drawer.hidden=true;drawer.inert=true;drawer.setAttribute('role','dialog');drawer.setAttribute('aria-modal','true');drawer.setAttribute('aria-label','Navigation');
 const heading=document.createElement('h2');heading.textContent='Mon espace';drawer.append(heading);
 const label=document.createElement('p');label.className='drawer-label';label.textContent='ONGLETS';drawer.append(label);
 const items=document.createElement('div');items.className='drawer-items';drawer.append(items);
 const trigger=app.querySelector('#home-button');let opened=false,timer=0;
 const shade=document.createElement('button');shade.className='drawer-shade';shade.type='button';shade.setAttribute('aria-label','Fermer la navigation');shade.hidden=true;document.body.insertBefore(drawer,app);document.body.append(shade);
 function close(restore=true){if(!opened)return;opened=false;app.classList.remove('drawer-open');app.inert=false;drawer.inert=true;shade.hidden=true;trigger.setAttribute('aria-expanded','false');clearTimeout(timer);timer=setTimeout(()=>{if(!opened)drawer.hidden=true;},280);if(restore&&app.dataset.screen==='agent'&&!app.hidden)trigger.focus({preventScroll:true});}
 function go(page){close(false);navigate(page);}
 for(const [title,page] of [['Discussion principale','agent'],['Notes','notes'],['Objectifs','goals'],['Tâches','tasks'],['Ma vie','life']]){
 const b=document.createElement('button');b.type='button';b.className='drawer-row';b.append(icon(page),document.createTextNode(title));if(page==='agent')b.setAttribute('aria-current','page');b.onclick=()=>go(page);items.append(b);}
 const footer=document.createElement('div');footer.className='drawer-footer';const settings=document.createElement('button');settings.type='button';settings.className='drawer-settings';settings.setAttribute('aria-label','Paramètres');const gear=document.createElementNS('http://www.w3.org/2000/svg','svg');for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.65','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true'}))gear.setAttribute(k,v);const path=document.createElementNS(gear.namespaceURI,'path');path.setAttribute('d','M10 2h4l.7 2.8 2.1 1.2 2.8-.8 2 3.5-2 2.1v2.4l2 2.1-2 3.5-2.8-.8-2.1 1.2L14 22h-4l-.7-2.8-2.1-1.2-2.8.8-2-3.5 2-2.1v-2.4l-2-2.1 2-3.5 2.8.8 2.1-1.2L10 2Z');const c=document.createElementNS(gear.namespaceURI,'circle');c.setAttribute('cx','12');c.setAttribute('cy','12');c.setAttribute('r','3.2');gear.append(path,c);settings.append(gear);settings.onclick=()=>go('profile');footer.append(settings);drawer.append(footer);
 shade.onclick=()=>close();
 function open(){if(opened||app.hidden||app.dataset.screen!=='agent')return;document.activeElement?.blur();clearTimeout(timer);opened=true;drawer.hidden=false;drawer.inert=false;shade.hidden=false;app.inert=true;trigger.setAttribute('aria-expanded','true');app.classList.add('drawer-open');items.firstElementChild.focus({preventScroll:true});}
 document.addEventListener('keydown',e=>{if(!opened)return;if(e.key==='Escape'){e.preventDefault();close();}if(e.key==='Tab'){const buttons=[...drawer.querySelectorAll('button')];if(e.shiftKey&&document.activeElement===buttons[0]){e.preventDefault();buttons.at(-1).focus();}else if(!e.shiftKey&&document.activeElement===buttons.at(-1)){e.preventDefault();buttons[0].focus();}}});
 return {open,close};
}
export function installAgentKeyboard(app){
 const viewport=window.visualViewport;let frame=0;let wasEditing=false;
 function update(){cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
 const editing=app.classList.contains('agent-layout')&&document.activeElement?.matches('.chat-composer textarea');
 const inset=viewport?Math.max(0,window.innerHeight-viewport.height):0;
 const keyboard=app.classList.contains('agent-layout')&&(editing||wasEditing&&inset>90);
 const log=app.querySelector('.page-host:not([hidden]) .chat-log');const near=log&&log.scrollHeight-log.scrollTop-log.clientHeight<150;
 app.classList.toggle('agent-typing',keyboard);if(keyboard&&viewport)app.style.setProperty('--agent-visible-height',Math.round(viewport.height)+'px');else app.style.removeProperty('--agent-visible-height');
 wasEditing=keyboard;if(near&&log)requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight;});
 });}
 document.addEventListener('focusin',update);document.addEventListener('focusout',update);viewport?.addEventListener('resize',update);viewport?.addEventListener('scroll',update);return update;
}
