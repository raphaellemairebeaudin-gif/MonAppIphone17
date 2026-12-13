export function iconStyle(){return 'dark';}
export function iconAsset(){return './assets/app-icon-gold-edge-180.png';}
export function installHref(){return new URL('./installer-dark.html',document.baseURI).href;}
export function applyIcon(){for(const el of document.querySelectorAll('link[rel="apple-touch-icon"],link[rel="icon"]')){el.href=iconAsset();el.setAttribute('sizes','180x180');}const m=document.querySelector('link[rel="manifest"]');if(m)m.href='./manifest.webmanifest?v=9.83';}
applyIcon();
