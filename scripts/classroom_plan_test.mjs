import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../docs/js/intmed-classroom-plan.js',import.meta.url),'utf8');
const window={};vm.runInNewContext(source,{window,Date,Number,Object,Array,Math,Error,Infinity});const api=window.IntMedClassroomPlan;
const units=Array.from({length:9},(_,i)=>({id:'unit-'+(i+1),sessionId:'day-'+String(i+1).padStart(2,'0'),title:'بخش '+(i+1),topicIds:['nephro-'+i],chapters:[54+i],objectives:['هدف '+i],estimatedMinutes:180}));
const base={startDate:'2026-11-29',examDate:'2026-12-15',dailyMinutes:210,targetFirstPassDays:10,timeZone:'Asia/Tehran',units};
const plain=value=>JSON.parse(JSON.stringify(value));
const plan=api.compute(base);
assert.equal(plan.daysAvailable,16);assert.equal(plan.firstPassDays,10);assert.equal(plan.reviewDays,6);assert.equal(plan.days.length,16);
assert.equal(plan.days[0].date,'2026-11-29');assert.equal(plan.days[9].date,'2026-12-08');assert.equal(plan.days[10].date,'2026-12-09');assert.equal(plan.days.at(-1).date,'2026-12-14');
assert.equal(plan.days[9].kind,'consolidate');assert.equal(plan.days[10].kind,'review');assert.equal(plan.days[10].id,'review-01');
assert.equal(plan.totalBudgetMinutes,16*210);assert.equal(plan.firstPassBudgetMinutes,2100);assert.equal(plan.estimatedMinutes,1782);assert.equal(plan.feasible,true);assert.equal(plan.recommendedDailyMinutes,180);
assert.equal(plan.warnings.length,0);assert.match(plan.planningNote,/برآورد/);
assert.deepEqual(plain(plan.days.flatMap(d=>d.unitIds)),units.map(u=>u.id));assert.equal(new Set(plan.days.flatMap(d=>d.unitIds)).size,9);assert.deepEqual(plain(plan.unassignedUnitIds),[]);
for(const day of plan.days){assert.equal(day.minutes,210);assert.equal(day.dailyBlocks.reduce((s,b)=>s+b.minutes,0),210);assert(day.dailyBlocks.every(b=>Number.isInteger(b.minutes)&&b.minutes>0));assert(api.daysBetween(day.date,base.examDate)>0);}
assert.equal(plan.days[0].sessionId,'day-01');assert.deepEqual(plain(plan.days[0].sessionIds),['day-01']);assert.equal(plan.days[9].sessionId,null);assert.equal(plan.days[10].sessionId,null);

// Real calendar boundaries, independent of the process/browser timezone.
assert.equal(api.daysBetween('2024-02-28','2024-03-01'),2);assert.equal(api.daysBetween('2025-02-28','2025-03-01'),1);
assert.equal(api.addDays('2024-02-28',1),'2024-02-29');assert.equal(api.addDays('2026-12-31',1),'2027-01-01');assert.equal(api.addDays('0001-01-01',1),'0001-01-02');
for(const date of ['2025-02-29','2026-02-30','2026-13-01','2026-00-01','2026-01-00','2026-01-32','2026-1-01','2026-01-01T00:00:00Z','0000-01-01','not-a-date'])assert.throws(()=>api.parseDay(date),e=>e.code==='invalid_date',date);
for(const examDate of ['2026-11-29','2026-11-28'])assert.throws(()=>api.compute({...base,examDate}),e=>e.code==='exam_not_after_start');
assert.throws(()=>api.compute({...base,examDate:'2028-01-01'}),e=>e.code==='too_many_days');
for(const minutes of [0,4,721,Infinity,NaN,'210',210.5])assert.throws(()=>api.compute({...base,dailyMinutes:minutes}),e=>e.code==='invalid_minutes');
assert.throws(()=>api.compute({...base,timeZone:'America/Los_Angeles'}),e=>e.code==='invalid_timezone');

const short=api.compute({...base,examDate:'2026-12-03'});
assert.equal(short.daysAvailable,4);assert.equal(short.firstPassDays,3);assert.equal(short.reviewDays,1);assert.equal(short.days.length,4);assert.equal(short.feasible,false);
assert.deepEqual(plain(short.days.flatMap(d=>d.unitIds)),units.map(u=>u.id),'compression retains the complete ordered scope');
assert(short.days.some(d=>d.sessionIds.length>1),'compressed day retains every prepared session reference');
assert(short.warnings.some(w=>w.includes('ظرفیت')));assert(short.warnings.some(w=>w.includes('دو روز')));
const one=api.compute({...base,examDate:'2026-11-30',dailyMinutes:5});assert.equal(one.firstPassDays,1);assert.equal(one.reviewDays,0);assert.equal(one.days[0].kind,'learn');assert.equal(one.days[0].dailyBlocks.reduce((n,b)=>n+b.minutes,0),5);assert.equal(one.feasible,false);
const low=api.compute({...base,dailyMinutes:60});assert.equal(low.feasible,false);assert(low.recommendedDailyMinutes>low.dailyMinutes);assert(low.days.filter(d=>d.kind==='learn').every(d=>d.overloaded));
const uneven=api.compute({...base,units:units.map((u,i)=>({...u,estimatedMinutes:i===4?500:90}))});assert.equal(uneven.feasible,false,'a single overloaded unit is not hidden by spare days');assert(uneven.recommendedDailyMinutes>=500);
const balanced=api.compute({...base,examDate:'2026-12-03',dailyMinutes:500,units:units.slice(0,4).map((u,i)=>({...u,estimatedMinutes:[100,400,100,100][i]}))});
assert.deepEqual(plain(balanced.days.filter(d=>d.kind==='learn').map(d=>d.unitIds)),[['unit-1','unit-2'],['unit-3','unit-4']],'contiguous workload balancing keeps related ordered units together');assert.equal(balanced.recommendedDailyMinutes,500);assert.equal(balanced.feasible,true);
const small=api.compute({...base,units:units.slice(0,2)});assert.equal(small.firstPassDays,3);assert.equal(small.reviewDays,13);assert.equal(small.days.length,16);
const noSession=api.compute({...base,units:units.map(u=>({...u,sessionId:null}))});assert.equal(noSession.days[0].sessionId,null);assert.deepEqual(plain(noSession.days[0].sessionIds),[]);
const fallback=api.compute({...base,units:units.map(({sessionId,...u})=>u)});assert.equal(fallback.days[0].sessionId,'unit-1');

for(const bad of [[],Array.from({length:101},(_,i)=>({...units[0],id:'x'+i})),[units[0],units[0]],[{...units[0],id:'__proto__'}],[{...units[0],estimatedMinutes:0}],[{...units[0],topicIds:[]}],[{...units[0],chapters:[{}]}]])assert.throws(()=>api.compute({...base,units:bad}),/./);
let read=false;const getter={...units[0]};Object.defineProperty(getter,'title',{get(){read=true;return 'unsafe';}});assert.throws(()=>api.compute({...base,units:[getter]}),e=>e.code==='invalid_input');assert.equal(read,false,'untrusted accessors must not execute');
const before=JSON.stringify(base);api.compute(base);assert.equal(JSON.stringify(base),before,'calculation must not modify saved course data');
const max=api.compute({...base,startDate:'2024-01-01',examDate:'2025-01-01',dailyMinutes:720});assert.equal(max.daysAvailable,366);assert.equal(max.days.length,366);
console.log('Classroom planner passed: 10+6-day exam plan, civil dates/leap boundaries, capacity warnings, ordered scope/session preservation, budgeted blocks, malicious-input rejection and nonmutation.');
