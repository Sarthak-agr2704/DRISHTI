'use strict';
const assert=require('node:assert/strict'), K=require('./model');
let checks=0;
function eq(x,y){assert.deepEqual(x,y);checks++}
function near(x,y,tol=1e-6){assert.ok(Math.abs(x-y)<tol);checks++}
const run=(g,c='Day',l=Infinity)=>K.evaluate(K.sample,g,1,2.5,c,l);
near(K.stop(36,2.5,5),35);
near(run(8).sight,22);
near(run(18).sight,49.5);
near(run(8).p85.need,55.95497458);
eq(run(8).p85.speed,46);
eq(run(8).threshold,20.4);
eq(run(18,'Rain').threshold,null);
eq(run(30,'Night',30).sight,25);
eq(run(30,'Night',30).threshold,null);
eq(run(18,'Day',30).p85.speed,30);
for(const [condition,expected] of Object.entries({Day:[20,7,0],Rain:[20,12,0],Night:[20,20,20],WetNight:[20,20,20]}))
  eq([run(8,condition).count,run(18,condition).count,run(18,condition,30).count],expected);
near(K.stop(K.maxSafeSpeed(49.5,2.5,3.4),2.5,3.4),49.5);
near(K.stop(K.maxSafeSpeed(25,2.5,2.5),2.5,2.5),25);
eq(K.maxSafeSpeed(0,2.5,3.4),0);
eq(K.stats(K.sample).count,20);
eq(K.stats(K.sample).min,28);
eq(K.stats(K.sample).max,55);
eq(K.stats(K.sample).p85,46);
eq(K.stats([10,20,30,40]).median,25);
// DRISHTI 3.0 baseline regression fixtures
near(run(18,'Day',30).p85.margin,18.45,1e-2);
const b75=K.bounds(K.sample,18,1,2.5,'Day',30,0.75,1.75);
eq(b75.nAboveCap,18);eq(b75.nComply,14);eq(b75.lower,0);eq(b75.upper,4);
const day075=K.evaluate(K.sample,18,1,2.5,'Day',30,0.75);
near(day075.sight,31.5);near(day075.p85.margin,0.45,1e-2);
const rain075=K.evaluate(K.sample,18,1,2.5,'Rain',30,0.75);
near(rain075.p85.margin,-3.22,1e-2);eq(rain075.count,20);
const wn175=K.evaluate(K.sample,18,1,2.5,'WetNight',30,1.75);
near(wn175.p85.margin,-9.72,1e-2);eq(wn175.count,20);
const exVal=K.validate(K.example());
eq(exVal.count,5);near(exVal.mae,2.2);eq(exVal.overestimates,4);near(exVal.maxOverestimate,4);
const g25=K.grid(K.sample,1,2.5,'Day');
eq(g25.cells.length,25);
eq(K.parse('24, 32.5\n50'),[24,32.5,50]);
for (const text of ['','0','-1','121','40 mph','NaN','1e2',Array(5001).fill('30').join(' ')]){assert.throws(()=>K.parse(text));checks++}
eq(K.evaluate([30,25,12,8],15,1,2.5,'Day').p85.speed,30);
eq(K.evaluate([36],K.stop(36,2.5,3.4)/2.75,1,2.5,'Day').count,0);
for (const cond of Object.keys(K.conditions)){
 let last=21;
 for(let g=2;g<=40;g++){const r=run(g,cond);assert.ok(r.count<=last);last=r.count;checks++}
}
console.log('Passed '+checks+' model and input checks. No field observations.');
