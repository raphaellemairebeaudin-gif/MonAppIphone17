import {data} from '../core/data.js';
import {node,button,statusNode} from '../core/dom.js';
export function renderBank(root,back){
 const box=node('section','','organizer'),goBack=button('← Finances'),status=statusNode(),panel=node('section','','panel');
 const link=node('a','Configurer le compte développeur Plaid');link.href='https://dashboard.plaid.com/';link.target='_blank';link.rel='noopener noreferrer';link.referrerPolicy='no-referrer';
 const check=button('Vérifier la connexion');
 panel.append(node('strong','Desjardins · Plaid'),node('p','Lecture seule : transactions bancaires. Aucun paiement ni transfert.'),status,check,link);
 box.append(goBack,node('h1','Connexion bancaire'),panel,node('p','La configuration serveur et le test avec un compte fictif doivent être terminés avant d’autoriser une connexion réelle. Ne saisis aucun identifiant AccèsD ici.'),node('p','Les données synchronisées seront distinctes des imports CSV pour éviter de les compter deux fois.'));
 root.append(box);goBack.onclick=back;
 async function load(){check.disabled=true;try{const rows=await data('bank_connections','?select=institution,environment,status,last_synced_at&limit=10');if(!box.isConnected)return;status.textContent=rows.length?rows.map(r=>r.institution+' · '+(r.environment==='sandbox'?'Test fictif':'Connexion réelle')+' · '+(r.status==='connected'?'Connecté':r.status==='reauthentication'?'Reconnexion requise':'Erreur')).join(' / '):'Aucune banque connectée — configuration requise.';}catch{if(box.isConnected)status.textContent='État temporairement indisponible.';}finally{check.disabled=false;}}
 check.onclick=load;load();
}
