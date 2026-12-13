
// Render text safely without HTML injection or external dependencies.
const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
export function safeURL(value){try{const u=new URL(value);return ['https:','http:'].includes(u.protocol)&&!u.username&&!u.password?u:null;}catch{return null;}}
function link(label,url){const u=safeURL(url);if(!u)return document.createTextNode(label);const a=make('a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.referrerPolicy='no-referrer';return a;}
function inline(parent,text,depth=0){
 if(depth>3){parent.append(document.createTextNode(text));return;}
 const re=/(\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s<>"\x60]+)/g;
 let from=0;for(const m of text.matchAll(re)){const t=m[0];parent.append(document.createTextNode(text.slice(from,m.index)));let e;
 if(t.startsWith('**')||t.startsWith('__')){e=make('strong',undefined,'answer-emphasis');inline(e,t.slice(2,-2),depth+1);}
 else if(t.startsWith('*')){e=make('em');inline(e,t.slice(1,-1),depth+1);}
 else if(t.startsWith('\x60'))e=make('code',t.slice(1,-1));
 else if(t.startsWith('[')){const p=t.match(/^\[([^\]]+)\]\((.+)\)$/);e=link(p[1],p[2]);}
 else{const url=t.replace(/[.,;!?)]+$/,'');parent.append(link(url,url),document.createTextNode(t.slice(url.length)));from=m.index+t.length;continue;}
 parent.append(e);from=m.index+t.length;}parent.append(document.createTextNode(text.slice(from)));
}
const heading=/^(?:#{1,6}\s+(.+)|\*\*(.+)\*\*|__(.+)__)$/;
const item=/^\s*(?:(\d+)[.)]|([-*+•]))\s+(.+)$/;
const sourceHeader=/^\s*(?:#{1,6}\s*)?(?:\*\*|__)?Sources Web\s*:?(?:\*\*|__)?\s*$/i;
export function splitSources(text){
 const lines=String(text??'').replace(/\r\n?/g,'\n').split('\n'),ix=lines.findLastIndex(l=>sourceHeader.test(l)),sources=[];
 if(ix<0)return {body:lines.join('\n'),sources};
 for(const line of lines.slice(ix+1).filter(l=>l.trim())){const m=line.match(/^(.*?)\s+—\s+(https?:\/\/\S+)\s*$/);if(!m||!safeURL(m[2]))return {body:lines.join('\n'),sources:[]};sources.push({title:m[1].trim(),url:m[2]});}
 return sources.length?{body:lines.slice(0,ix).join('\n').trimEnd(),sources}:{body:lines.join('\n'),sources:[]};
}
const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(s=>s.trim());
const divider=line=>{const a=cells(line||'');return a.length>=2&&a.every(s=>/^:?-{3,}:?$/.test(s));};
export function parseBlocks(text){
 const lines=String(text??'').split('\n'),blocks=[];let i=0;
 while(i<lines.length){const line=lines[i],trim=line.trim();if(!trim){i++;continue;}
 if(/^\x60{3}/.test(trim)){const body=[];i++;while(i<lines.length&&!/^\x60{3}/.test(lines[i].trim()))body.push(lines[i++]);if(i<lines.length)i++;blocks.push({kind:'code',text:body.join('\n')});continue;}
 if(line.includes('|')&&divider(lines[i+1])){const head=cells(line),rows=[];i+=2;while(i<lines.length&&lines[i].includes('|')&&lines[i].trim())rows.push(cells(lines[i++]));blocks.push({kind:'table',head,rows});continue;}
 const h=trim.match(heading);if(h){blocks.push({kind:'heading',text:h[1]||h[2]||h[3]});i++;continue;}
 if(/^[-*_]{3,}$/.test(trim)){blocks.push({kind:'rule'});i++;continue;}
 const li=line.match(item);if(li){const items=[],ordered=!!li[1],start=Number(li[1])||1;while(i<lines.length){const m=lines[i].match(item);if(!m||!!m[1]!==ordered)break;items.push(m[3]);i++;}blocks.push({kind:ordered?'ol':'ul',items,start});continue;}
 const para=[line];i++;while(i<lines.length&&lines[i].trim()&&!heading.test(lines[i].trim())&&!item.test(lines[i])&&!/^\s*\x60{3}/.test(lines[i])&&!/^[-*_]{3,}$/.test(lines[i].trim())&&!(lines[i].includes('|')&&divider(lines[i+1])))para.push(lines[i++]);
 blocks.push({kind:'paragraph',text:para.join('\n')});
 }return blocks;
}
export function renderAssistant(parent,content){
 const {body,sources}=splitSources(content);parent.classList.add('assistant-reading');
 for(const b of parseBlocks(body)){let e;
 if(b.kind==='heading'){e=make('h3');inline(e,b.text);}
 else if(b.kind==='code'){e=make('pre');e.append(make('code',b.text));}
 else if(b.kind==='rule')e=make('hr');
 else if(b.kind==='ul'||b.kind==='ol'){e=make(b.kind);if(b.kind==='ol')e.start=b.start;for(const text of b.items){const li=make('li');inline(li,text);e.append(li);}}
 else if(b.kind==='table'){e=make('div',undefined,'answer-table-scroll');const table=make('table'),head=make('thead'),tr=make('tr');for(const c of b.head){const th=make('th');th.scope='col';inline(th,c);tr.append(th);}head.append(tr);const tbody=make('tbody');for(const row of b.rows){const tr=make('tr');for(const c of row){const td=make('td');inline(td,c);tr.append(td);}tbody.append(tr);}table.append(head,tbody);e.append(table);}
 else{e=make('p');inline(e,b.text);}parent.append(e);}
 if(sources.length){const section=make('section',undefined,'answer-sources');section.append(make('h3','Sources · '+sources.length));const list=make('ol');for(const s of sources){const li=make('li'),a=link(s.title||safeURL(s.url).hostname,s.url);a.className='answer-source-link';a.append(make('small',safeURL(s.url).hostname.replace(/^www\./,'')));li.append(a);list.append(li);}section.append(list);parent.append(section);}
}
