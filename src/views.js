import {renderPush} from './features/push-ui.js';
import {startMessage} from './features/goal-chat.js';
import {renderGoals} from './features/goals-ui.js';
import {renderInsights} from './features/insights.js';
import {renderReview} from './features/review-ui.js';
import {domains} from './features/review-engine.js';
import {renderTasks} from './features/tasks.js';
import {renderNotes} from './features/notes.js';
import {renderAgent} from './features/agent.js';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function panel(title,body){const n=el('section','','panel');n.append(el('strong',title),el('p',body));return n;}
export function render(page,root,user,onLogout,navigate,initialMessage=null){root.replaceChildren();if(page==='agent'){renderAgent(root,initialMessage);}else if(page==='goals'){renderGoals(root,()=>navigate('life'),domain=>navigate('agent',startMessage(domain)));}else if(page==='life'){root.append(el('h1','Ma vie'),el('p','Tes objectifs et tes domaines personnels.'));renderInsights(root);const grid=el('div','','grid');for(const [domain,title] of Object.entries(domains)){const tile=el('button','','tile');tile.type='button';tile.append(el('strong',title),el('small','Priorités et analyse'));tile.onclick=()=>{root.replaceChildren();if(domain==='goals')navigate('goals');else renderReview(root,domain,()=>navigate('life'));};grid.append(tile);}root.append(grid);}else if(page==='tasks'){renderTasks(root);}else if(page==='notes'){renderNotes(root);}else{root.append(el('h1','Profil'),panel('Compte connecté',user.email||'Compte personnel'),panel('Confidentialité','Aucune donnée personnelle n’est envoyée à une IA dans cette version.'));renderPush(root);const button=el('button','Se déconnecter','primary');button.addEventListener('click',onLogout);const p=el('div','','panel');p.append(button);root.append(p);}}
