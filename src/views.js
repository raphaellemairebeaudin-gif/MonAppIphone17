import {renderFinance} from './features/finance-ui.js?v=9.79';
import {icon} from './core/icons.js';
import {renderSettings} from './features/settings-ui.js?v=9.81';
import {startMessage} from './features/goal-chat.js';
import {renderGoals} from './features/goals-ui.js?v=9.63';
import {renderInsights} from './features/insights.js?v=9.63';
import {renderReview} from './features/review-ui.js?v=6.0';
import {domains} from './features/review-engine.js';
import {renderTasks} from './features/tasks.js?v=9.69';
import {renderNotes} from './features/notes.js?v=9.69';
import {renderAgent} from './features/agent.js?v=9.63';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function panel(title,body){const n=el('section','','panel');n.append(el('strong',title),el('p',body));return n;}
export function render(page,root,user,onLogout,navigate,initialMessage=null,onClose=()=>navigate('agent'),threadId=null,settingsInitial={}){root.replaceChildren();if(page==='agent'){return renderAgent(root,initialMessage,threadId);}else if(page==='finance'){return renderFinance(root,{settings:()=>navigate('profile',{connectors:true}),budget:()=>navigate('life'),goals:()=>navigate('goals')});}else if(page==='goals'){return renderGoals(root,()=>navigate('life'),domain=>navigate('agent',startMessage(domain)));}else if(page==='life'){root.append(el('h1','Ma vie','screen-title'),el('p','Un regard sur ce qui compte.','life-intro'));const insights=renderInsights(root);root.append(el('h2','Mes domaines'));const grid=el('div','','life-grid');const symbols={finance:'$',health:'♡',goals:'◎',tasks:'✓',notes:'▤',mail:'✉',interests:'✳',daily:'⌂'};for(const [domain,title] of Object.entries(domains)){const tile=el('button','','tile');tile.type='button';const mark=el('span','','life-symbol');mark.append(icon(domain));tile.append(mark,el('strong',title),icon('chevron'));tile.onclick=()=>{root.replaceChildren();if(root.closest('#page'))root.closest('#page').scrollTop=0;if(domain==='goals')navigate('goals');else if(domain==='finance')navigate('finance');else renderReview(root,domain,()=>render('life',root,user,onLogout,navigate));};grid.append(tile);}root.append(grid);return {resume(){if(grid.isConnected)insights?.resume?.();else render('life',root,user,onLogout,navigate);}};}else if(page==='tasks'){return renderTasks(root);}else if(page==='notes'){return renderNotes(root);}else{renderSettings(root,user,onLogout,onClose,settingsInitial);}}
