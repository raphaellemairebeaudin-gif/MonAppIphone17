export function node(tag,text='',cls=''){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
export function button(text,cls='secondary'){const b=node('button',text,cls);b.type='button';return b;}
export function field(label,input){const n=node('label',label);n.append(input);return n;}
export function statusNode(){const n=node('p','','status');n.setAttribute('role','status');return n;}
export function dateKey(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
export function idQuery(id){return '?id=eq.'+encodeURIComponent(id);}
