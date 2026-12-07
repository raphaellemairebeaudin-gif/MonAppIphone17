const key='mon-espace-icon-style-v1';
export function iconStyle(){try{const s=localStorage.getItem(key);if(s==='light'||s==='dark')return s;}catch{}return matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}
export function iconAsset(style){return './assets/app-icon-'+(style==='dark'?'dark':'light')+'.png';}
export function installHref(style){return new URL('./installer-'+(style==='dark'?'dark':'light')+'.html',document.baseURI).href;}
export function applyIcon(style=iconStyle(),persist=false){if(style!=='light'&&style!=='dark')return; if(persist)try{localStorage.setItem(key,style);}catch{}for(const el of document.querySelectorAll('link[rel="apple-touch-icon"],link[rel="icon"]')){el.href=iconAsset(style);el.setAttribute('sizes','120x120');}const m=document.querySelector('link[rel="manifest"]');if(m)m.href='./manifest-'+style+'.webmanifest?v=9.81';}
const requested=new URL(location.href).searchParams.get('icon');if(requested==='light'||requested==='dark'){applyIcon(requested,true);}else applyIcon();
