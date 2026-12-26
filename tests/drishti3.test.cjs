'use strict';
const assert=require('node:assert/strict');
const S=require('../src/core/scenario');
const Sim=require('../src/simulation/engine');
const Vis=require('../src/vision/scanner');
const Sites=require('../src/planning/sites');
const I18n=require('../src/i18n/messages');

let checks=0;
function ok(cond,msg){assert.ok(cond,msg);checks++;}
function eq(a,b,msg){assert.deepEqual(a,b,msg);checks++;}
function near(a,b,tol=1e-2,msg){assert.ok(Math.abs(a-b)<tol,(msg||'')+' expected '+b+' got '+a);checks++;}

// 1. 3D sight-line tests: hidden, unobstructed, moving blocker, outside FOV, visibility cap
const busBox={id:'bus-1',label:'Stopped bus',x:-13.5,y:-1.25,z:0,length:11,width:2.5,height:3.1,blocksSight:true};
const hid=Sim.checkVisibility({x:-30,y:1.75,z:1.2,dir:1,fovDeg:105},{x:0,y:-1,z:0},{width:0.55,height:1.65},[busBox],150,new Set(['car-1']));
eq(hid.status,'hidden-geometry','Pedestrian should be hidden behind bus');
ok(hid.blocker==='Stopped bus','Blocker should be named');

const clear=Sim.checkVisibility({x:-30,y:1.75,z:1.2,dir:1,fovDeg:105},{x:0,y:-1,z:0},{width:0.55,height:1.65},[],150,new Set(['car-1']));
eq(clear.status,'visible','Unobstructed target should be visible');

const fov=Sim.checkVisibility({x:10,y:1.75,z:1.2,dir:1,fovDeg:90},{x:0,y:-1,z:0},{width:0.55,height:1.65},[],150,new Set(['car-1']));
eq(fov.status,'outside-fov','Target behind driver should be outside FOV');

const capped=Sim.checkVisibility({x:-50,y:1.75,z:1.2,dir:1,fovDeg:105},{x:0,y:-1,z:0},{width:0.55,height:1.65},[],25,new Set(['car-1']));
eq(capped.status,'beyond-range','Target beyond night cap should be beyond-range');

// 2. Speed at crossing line & stops-before-crossing
const sLine=Sim.speedAtLine(10,2.5,3.4,100);
eq(sLine.status,'stops-before','Should stop well before 100 m');
const sReach=Sim.speedAtLine(10,2.5,3.4,30);
eq(sReach.status,'reaches-line');
ok(sReach.speedMs>0 && sReach.speedMs<10);

// 3. Pedestrian behaviour profiles: waiting, turning back
const waitPos=Sim.samplePedestrianPos({startX:0,startY:-1,endY:6,startTime:2,speedKmh:4.8},1);
eq(waitPos.phase,'waiting');
const tbPos=Sim.samplePedestrianPos({startX:0,startY:-1,endY:6,startTime:0,speedKmh:3.6,pauseAt:1.5,pauseS:0.5,turnBack:true},3.0);
ok(tbPos.phase==='turning-back'||tbPos.phase==='returned','Turn-back profile should reverse');

// 4. Deterministic replay, immutable baseline, bidirectional LHT, branch comparison
const base=S.createVillageSchoolScenario();
const r1=Sim.simulateScenario(base);
const r2=Sim.simulateScenario(base);
eq(r1.pairs.length,2,'Car eastbound + motorcycle westbound against pedestrian');
eq(r1.pairs[0].firstVisibleT,r2.pairs[0].firstVisibleT,'Replay must be deterministic');

const trial=S.clone(base);
trial.obstacles[0].gapToCrossing=23;
trial.obstacles[0].x=trial.road.crossing.x-23-trial.obstacles[0].length/2;
const cmp=Sim.compareScenarios(base,trial);
ok(cmp.pairDeltas[0].trialView>cmp.pairDeltas[0].baseView,'Moving bus upstream should increase first-view distance');
eq(base.obstacles[0].gapToCrossing,8,'Baseline must remain immutable');

// 5. Speed sign without compliance does NOT change vehicle speed
const signTrial=S.clone(base);
signTrial.road.speedLimitSignKmh=20;
const signSim=Sim.simulateScenario(signTrial);
near(signSim.pairs[0].distanceAtFirstView,r1.pairs[0].distanceAtFirstView,1e-6,'Speed sign alone must not change computed result');

// 6. Undo/redo & JSON round-trip
const hist=S.createHistory(base);
hist.push(trial);
ok(hist.canUndo(),'History should allow undo');
eq(hist.undo().obstacles[0].gapToCrossing,8,'Undo restores baseline gap');
eq(hist.redo().obstacles[0].gapToCrossing,23,'Redo restores trial gap');
const json=S.exportScenarioJSON(trial);
const reimported=S.importScenarioJSON(json);
eq(reimported.id,trial.id,'JSON round-trip preserves scenario id');
assert.throws(()=>S.importScenarioJSON('{bad json'),/Malformed/);checks++;

// 7. Calibration: valid quad vs collinear rejection
const goodCal=Vis.computeHomography([
  {ix:100,iy:200,wx:-20,wy:0},{ix:500,iy:200,wx:0,wy:0},
  {ix:560,iy:320,wx:0,wy:7},{ix:60,iy:320,wx:-20,wy:7}
]);
ok(goodCal.ok && goodCal.residualM<0.01,'Homography should solve cleanly with low residual');
const badCal=Vis.computeHomography([
  {ix:0,iy:0,wx:0,wy:0},{ix:100,iy:0,wx:10,wy:0},
  {ix:200,iy:0,wx:20,wy:0},{ix:300,iy:0,wx:30,wy:0}
]);
eq(badCal.ok,false,'Collinear calibration must be rejected');

// 8. Road redesign optimiser: feasible, zero budget, unknown cost
const optOk=Sim.optimizeRedesign(base,{budgetINR:150000});
eq(optOk.status,'ok');ok(optOk.candidates.length>=1&&optOk.candidates.length<=3,'Returns top 3 distinct options');
const optZero=Sim.optimizeRedesign(base,{budgetINR:0});
eq(optZero.status,'no-feasible','Zero budget should report no feasible option');
const optNeg=Sim.optimizeRedesign(base,{budgetINR:-10});
eq(optNeg.status,'invalid-budget','Negative budget rejected');

// 9. Municipal sites: synthetic separation from field evidence & GeoJSON round-trip
const ev=Sites.summarizeEvidence(Sites.SYNTHETIC_SITES);
eq(ev.fieldCount,0,'Synthetic sample must never count as field evidence');
eq(ev.missingFieldData,true);
const geo=Sites.toGeoJSON(Sites.SYNTHETIC_SITES);
eq(Sites.fromGeoJSON(geo).length,Sites.SYNTHETIC_SITES.length,'GeoJSON round-trip count');

// 10. i18n parity across EN, HI, OR
for(const key of Object.keys(I18n.MESSAGES.en)){
  ok(Boolean(I18n.t('hi',key)),'Missing HI translation for '+key);
  ok(Boolean(I18n.t('or',key)),'Missing OR translation for '+key);
}

// 11. CSV formula neutralization
ok(S.csvCell('=SUM(A1)').startsWith("'=SUM"),'CSV cell should neutralize spreadsheet formulas');

// 12. Swept TTC detects overlap
const ttc=Sim.computeTTC({x:-4,y:0,vx:4,vy:0},{length:4,width:2},{x:4,y:0,vx:-4,vy:0},{length:2,width:1},5);
ok(ttc!==null && ttc>0 && ttc<1.5,'Swept TTC should detect oncoming overlap');

console.log('Passed '+checks+' DRISHTI 3.0 acceptance checks.');
