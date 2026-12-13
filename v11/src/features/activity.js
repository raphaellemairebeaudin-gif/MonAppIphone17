import {data} from '../core/data.js';
import {dateKey} from '../core/dom.js';
const types={TraditionalStrengthTraining:'Musculation',FunctionalStrengthTraining:'Entraînement fonctionnel',Walking:'Marche',Running:'Course',Cycling:'Vélo',Swimming:'Natation',Yoga:'Yoga',HighIntensityIntervalTraining:'HIIT',Elliptical:'Elliptique',Rowing:'Rameur',Hiking:'Randonnée',Other:'Autre'};
export function validDate(s){if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const d=new Date(s+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
export function parseWorkout(attrs){
 const raw=attrs.workoutActivityType||'',type=raw.replace(/^HKWorkoutActivityType/,'');
 const start=attrs.startDate||'',end=attrs.endDate||'',day=start.slice(0,10);
 const unit=attrs.durationUnit||'',amount=Number(attrs.duration);
 const mins=Math.round(amount*(unit==='min'?1:unit==='s'?1/60:unit==='hr'||unit==='h'?60:NaN));
 if(!/^HKWorkoutActivityType[A-Za-z]{1,80}$/.test(raw)||!validDate(day)||!validDate(end.slice(0,10))||!Number.isFinite(mins)||mins<1||mins>1440||start.length>50||end.length>50)return null;
 if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [+-]\d{4}$/.test(start)||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [+-]\d{4}$/.test(end))return null;
 return {activity_date:day,activity_type:Object.hasOwn(types,type)?types[type]:type.replace(/([a-z])([A-Z])/g,'$1 $2'),duration_minutes:mins,source:'apple_export',source_key:raw+'|'+start+'|'+end};
}
export function extractWorkouts(xml){
 if(typeof xml!=='string'||xml.length>20000000)throw Error('Fichier XML trop volumineux (20 Mo maximum)');
 // Read only Workout opening tags, without constructing a DOM, resolving entities or processing other health records.
 const rows=[],seen=new Set();let skipped=0;
 for(const m of xml.matchAll(/<Workout(?=\s|\/?>)(?:[^>"']|"[^"]*"|'[^']*')*>/g)){
  if(rows.length+skipped>=5000)throw Error('Maximum 5 000 entraînements par import');
  const attrs=Object.create(null);for(const a of m[0].matchAll(/([A-Za-z][\w]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)){if(['workoutActivityType','startDate','endDate','duration','durationUnit'].includes(a[1]))attrs[a[1]]=a[2]??a[3];}
  const row=parseWorkout(attrs);if(!row){skipped++;continue;}if(seen.has(row.source_key)){skipped++;continue;}seen.add(row.source_key);rows.push(row);
 }
 return {rows,skipped};
}
export function activitySummary(rows){const minutes=rows.reduce((s,x)=>s+x.duration_minutes,0);return {sessions:rows.length,minutes,days:new Set(rows.map(x=>x.activity_date)).size};}
export async function loadActivity(start,end){
 if(!validDate(start)||!validDate(end)||start>end)throw Error('Période invalide');
 const rows=[];for(let offset=0;offset<5000;offset+=500){const batch=await data('personal_activity','?select=id,activity_date,activity_type,duration_minutes,source&activity_date=gte.'+start+'&activity_date=lte.'+end+'&order=activity_date.desc,id.desc&limit=500&offset='+offset);rows.push(...batch);if(batch.length<500)return {rows,partial:false};}return {rows,partial:true};
}
export function activityRange(now=new Date(),week=true){const start=new Date(now);if(week)start.setDate(start.getDate()-(start.getDay()+6)%7);return [dateKey(start),dateKey(now)];}
export async function activityReport(week=true){
 const [a,b]=activityRange(new Date(),week),{rows,partial}=await loadActivity(a,b),s=activitySummary(rows);
 return 'Activité enregistrée du '+a+' au '+b+' : '+s.sessions+' séance(s), '+s.minutes+' minute(s), '+s.days+' jour(s) actif(s).'+(rows.length?'\n\n'+rows.slice(0,10).map(x=>'• '+x.activity_date+' : '+x.activity_type+' — '+x.duration_minutes+' min').join('\n'):'\nAucun entraînement enregistré sur cette période.')+(partial?'\nAnalyse partielle.':'')+'\nLes séances manuelles et importées peuvent se chevaucher. Ce bilan n’est pas une évaluation médicale.';
}
