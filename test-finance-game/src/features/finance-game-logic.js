// All rewards are non-monetary; no bank writes or network calls.
export function gameProgress(report,targetCents){
 const valid=!!report&&Number(report.count)>0&&Number.isFinite(Number(report.wealth_flow))&&report.wealth_flow!=null;
 const saved=valid?Math.max(0,Number(report.wealth_flow)):null;
 const goal=Math.max(100,Number(targetCents)||50000);
 const ratio=valid?Math.min(1,saved/goal):0;
 return {saved,goal,ratio,percent:Math.floor(ratio*100),estimate:report?.source!=='statement'||!!report?.review||!!report?.other_in,net:valid?Number(report.wealth_flow):null};
}
export function scoreHabits(days){const points=Object.values(days||{}).reduce((n,arr)=>n+(Array.isArray(arr)?new Set(arr.filter(x=>['review','plan','pause'].includes(x))).size*10:0),0);return {points,level:Math.floor(points/100)+1,next:100-points%100,progress:points%100};}
export function localDay(){return new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());}
