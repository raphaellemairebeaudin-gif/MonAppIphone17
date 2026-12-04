// CSV parsed locally, with explicit column mapping and no inferred account identifiers.
export function parseCSV(text,delimiter){
 if(typeof text!=='string'||text.length>2000000||![',',';','\t'].includes(delimiter))throw Error('Fichier trop volumineux ou format invalide');
 const rows=[];let row=[],cell='',quoted=false,closed=false;
 function push(){if(cell.length>20000)throw Error('Cellule trop longue');row.push(cell);cell='';closed=false;}
 function finish(){push();if(row.some(v=>v.trim()))rows.push(row);row=[];if(rows.length>5001)throw Error('Maximum 5 000 transactions par import');}
 for(let i=0;i<text.length;i++){
  const c=text[i];if(i===0&&c==='\uFEFF')continue;
  if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=c;continue;}
  if(c===delimiter){push();continue;}
  if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;finish();continue;}
  if(closed)throw Error('Guillemets CSV invalides');
  if(c==='"'){if(cell)throw Error('Guillemets CSV invalides');quoted=true;}else cell+=c;
 }
 if(quoted)throw Error('Guillemets non fermés');if(row.length||cell)finish();return rows;
}
export function parseDate(value){
 const m=value.trim().match(/^(\d{4})[-/](\d{2})[-/](\d{2})$/);
 if(!m)return null;
 const [_,y,mo,d]=m;const iso=y+'-'+mo+'-'+d;const dt=new Date(iso+'T12:00:00Z');
 return Number.isFinite(dt.getTime())&&dt.toISOString().slice(0,10)===iso?iso:null;
}
export function parseAmount(value,decimal){
 let s=value.trim().replace(/[\s\u00a0\u202f$]/g,'');
 if(/^\(.+\)$/.test(s))s='-'+s.slice(1,-1);
 const re=decimal===','?/^[+-]?\d+(?:,\d{1,2})?$/:/^[+-]?\d+(?:\.\d{1,2})?$/;
 if(!re.test(s))return null;const cents=Math.round(Number(s.replace(',','.'))*100);
 return Number.isSafeInteger(cents)&&cents!==0&&Math.abs(cents)<=100000000?cents:null;
}
export function mapRows(rows,config){
 const out=[],errors=[];const start=config.header?1:0;
 const columns=[config.date,config.description,config.amount];
 if(columns.some(x=>!Number.isInteger(x)||x<0)||new Set(columns).size!==3)throw Error('Choisis trois colonnes distinctes');
 for(let i=start;i<rows.length;i++){
  const row=rows[i],occurred_on=parseDate(row[config.date]||''),description=(row[config.description]||'').trim(),value=parseAmount(row[config.amount]||'',config.decimal);
  if(!occurred_on||!description||description.length>250||value===null){errors.push(i+1);continue;}
  out.push({occurred_on,description,amount_cents:value*(config.reverse?-1:1),line_no:i-start+1});
 }
 return {rows:out,errors};
}
export function summarizeTransactions(rows){
 const credits=rows.filter(x=>x.amount_cents>0).reduce((s,x)=>s+x.amount_cents,0);
 const debits=-rows.filter(x=>x.amount_cents<0).reduce((s,x)=>s+x.amount_cents,0);
 const groups=new Map();for(const row of rows){if(row.amount_cents>=0)continue;const key=row.description.trim().toLocaleLowerCase('fr-CA');const g=groups.get(key)||{description:row.description,total:0,count:0};g.total-=row.amount_cents;g.count++;groups.set(key,g);}
 return {credits,debits,net:credits-debits,groups:[...groups.values()].sort((a,b)=>b.total-a.total)};
}
