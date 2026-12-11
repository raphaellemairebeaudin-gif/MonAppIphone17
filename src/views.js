import {renderActivity} from './features/activity-ui.js?v=10.11';
import {renderFinance} from './features/finance-ui.js?v=10.19';
import {icon} from './core/icons.js';
import {renderSettings} from './features/settings-ui.js?v=10.14';
import {startMessage} from './features/goal-chat.js';
import {renderGoals} from './features/goals-ui.js?v=9.63';
import {renderTasks} from './features/tasks.js?v=10.0';
import {renderNotes} from './features/notes.js?v=10.0';
import {renderAgent} from './features/agent.js?v=10.22';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function panel(title,body){const n=el('section','','panel');n.append(el('strong',title),el('p',body));return n;}
export function render(page,root,user,onLogout,navigate,initialMessage=null,onClose=()=>navigate('agent'),threadId=null,settingsInitial={}){root.replaceChildren();if(page==='agent'){return renderAgent(root,initialMessage,threadId);}else if(page==='finance'){return renderFinance(root,{settings:()=>navigate('profile',{connectors:true}),budget:()=>navigate('gym'),goals:()=>navigate('goals')});}else if(page==='goals'){return renderGoals(root,()=>navigate('gym'),domain=>navigate('agent',startMessage(domain)));}else if(page==='gym'){const screen=el('section','','organizer gym-screen');const links=el('div','','life-grid');for(const [title,kind,action] of [['Entraînements','health',()=>{root.replaceChildren();renderActivity(root,()=>render('gym',root,user,onLogout,navigate));}],['Objectifs','goals',()=>navigate('goals')]]){const tile=el('button','','tile');tile.type='button';const mark=el('span','','life-symbol');mark.append(icon(kind));tile.append(mark,el('strong',title),icon('chevron'));tile.onclick=action;links.append(tile);}screen.append(links);root.append(screen);return {create(){links.firstElementChild.click();},resume(){if(!screen.isConnected){render('gym',root,user,onLogout,navigate);}}};}else if(page==='tasks'){return renderTasks(root);}else if(page==='notes'){return renderNotes(root);}else{renderSettings(root,user,onLogout,onClose,settingsInitial);}}
