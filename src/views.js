import {renderSettings} from './features/settings-ui.js?v=5.4';
import {startMessage} from './features/goal-chat.js';
import {renderGoals} from './features/goals-ui.js';
import {renderInsights} from './features/insights.js';
import {renderReview} from './features/review-ui.js';
import {domains} from './features/review-engine.js';
import {renderTasks} from './features/tasks.js';
import {renderNotes} from './features/notes.js';
import {renderAgent} from './features/agent.js?v=5.1';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n};
function panel(title,body){const n=el('section','','panel');n.append(el('strong',title),el('p',body));return n;}
export function render(page,root,user,onLogout,navigate,initialMessage=null,onClose=()=>navigate('agent')){root.replaceChildren();if(page==='agent'){return renderAgent(root,initialMessage);}else if(page==='goals'){renderGoals(root,()=>navigate('life'),domain=>navigate('agent',startMessage(domain)));}else if(page==='life'){root.append(el('h1','Ma vie'),el('p','Tout ce qui compte pour toi.','life-intro'));renderInsights(root);root.append(el('h2','Mes domaines'));const grid=el('div','','life-grid');const symbols={finance:'$',health:'♡',goals:'◎',tasks:'✓',notes:'▤',mail:'✉',interests:'✳',daily:'⌂'};for(const [domain,title] of Object.entries(domains)){const tile=el('button','','tile');tile.type='button';tile.append(el('span',symbols[domain]||'·','life-symbol'),el('strong',title),el('span','›','life-chevron'));tile.onclick=()=>{root.replaceChildren();if(root.closest('#page'))root.closest('#page').scrollTop=0;if(domain==='goals')navigate('goals');else renderReview(root,domain,()=>navigate('life'));};grid.append(tile);}root.append(grid);}else if(page==='tasks'){return renderTasks(root);}else if(page==='notes'){return renderNotes(root);}else{renderSettings(root,user,onLogout,onClose);}}
