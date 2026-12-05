import assert from 'node:assert/strict';
import {examplesFor,train,examine,validationReport,evaluateRows,auditRows,safeImprovement,heldOutKeys} from './model.js';
import {lessons} from './curriculum.js';
const score=plan=>{const model=train(examplesFor(plan));return [...examine(model).results,...validationReport(plan),...evaluateRows(auditRows,model)];};
const key=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const base=score([]);assert.equal(base.length,80);let improved=0;const ids=lessons.map(l=>l.id),held=heldOutKeys(),audit=new Set(auditRows.map(e=>key(e.text)));
for(let p=0;p<16;p++)for(let mask=0;mask<64;mask++){const plan=ids.filter((_,i)=>mask&(1<<i)).concat(p?['profile:'+p]:[]);assert.ok(examplesFor(plan).every(e=>!(p%2?held:audit).has(key(e.text))));const candidate=score(plan);if(safeImprovement(base,candidate)){improved++;assert.ok(candidate.every((e,i)=>!base[i].ok||e.ok));assert.ok(candidate.every(e=>e.expected!==null||e.ok));}}
assert.ok(improved>0);console.log('1024 variants tested; '+improved+' non-regressing improvements from baseline.');
