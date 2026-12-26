/* DRISHTI 3.0 Simulation Engine
 * Pure computation (no DOM / rendering dependencies). Works in Browser & Node.js.
 * Fixed timestep (1/60 s), deterministic seeded trajectories, 3D ray-AABB occlusion,
 * Ghost Crossing event timelines, swept TTC, PET, spatial risk heatmap, paired comparisons,
 * and budget-constrained algorithmic road redesign optimiser.
 */
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports){
    const Scenario=require('../core/scenario');
    module.exports=factory(Scenario);
  }else{
    root.DrishtiSim=factory(root.DrishtiScenario);
  }
})(typeof globalThis!=='undefined'?globalThis:this,function(S){
  'use strict';

  function getWeather(s){
    return S.WEATHER_PRESETS[s.weather]||S.WEATHER_PRESETS.Day;
  }

  function effectiveVisCap(s){
    const w=getWeather(s);
    if(s.lighting && Number.isFinite(s.lighting.visibilityCapOverride) && s.lighting.visibilityCapOverride>0){
      return s.lighting.visibilityCapOverride;
    }
    return w.visibilityCap;
  }

  // Exact 3D ray-AABB intersection (slab method) on segment t in [0,1]
  function rayIntersectsBox(ox,oy,oz,tx,ty,tz,box){
    const dx=tx-ox, dy=ty-oy, dz=tz-oz;
    const minX=box.x-box.length/2, maxX=box.x+box.length/2;
    const minY=box.y-box.width/2,  maxY=box.y+box.width/2;
    const minZ=box.z||0,           maxZ=(box.z||0)+box.height;
    let tmin=0.0, tmax=1.0;
    const axes=[[ox,dx,minX,maxX],[oy,dy,minY,maxY],[oz,dz,minZ,maxZ]];
    for(const [o,d,lo,hi] of axes){
      if(Math.abs(d)<1e-12){
        if(o<lo||o>hi) return null;
      }else{
        const inv=1/d;
        let t1=(lo-o)*inv, t2=(hi-o)*inv;
        if(t1>t2){const tmp=t1;t1=t2;t2=tmp;}
        if(t1>tmin) tmin=t1;
        if(t2<tmax) tmax=t2;
        if(tmin>tmax) return null;
      }
    }
    return tmin>1e-5 && tmin<1-1e-5 ? tmin : null;
  }

  function getActorBox(a,state){
    return {id:a.id,label:a.label||a.type,x:state.x,y:state.y,z:a.z||0,length:a.length,width:a.width,height:a.height,blocksSight:true};
  }

  function samplePedestrianPos(ped,t){
    const start=ped.startTime||0;
    if(t<=start) return {x:ped.startX,y:ped.startY,z:0,vy:0,phase:'waiting'};
    const v=S.kmhToMs(ped.speedKmh||4.5);
    const dir=ped.endY>=ped.startY?1:-1;
    const totalDist=Math.abs(ped.endY-ped.startY);
    const pauseAt=ped.pauseAt;
    const pauseS=Math.max(0,ped.pauseS||0);
    let elapsed=t-start;
    let d=0, phase='walking', curDir=dir;

    if(pauseAt!==null && pauseAt!==undefined && pauseAt>=0){
      const tToPause=pauseAt/Math.max(0.01,v);
      if(elapsed<=tToPause){
        d=elapsed*v;
      }else if(elapsed<=tToPause+pauseS){
        d=pauseAt; phase='paused';
      }else{
        const rem=elapsed-tToPause-pauseS;
        if(ped.turnBack){
          d=Math.max(0,pauseAt-rem*v);
          phase=d>0.01?'turning-back':'returned';
          curDir=-dir;
        }else{
          d=Math.min(totalDist,pauseAt+rem*v);
          phase=d>=totalDist-1e-4?'crossed':'walking';
        }
      }
    }else{
      d=Math.min(totalDist,elapsed*v);
      phase=d>=totalDist-1e-4?'crossed':'walking';
    }
    const vy=(phase==='paused'||phase==='crossed'||phase==='returned')?0:curDir*v;
    return {x:ped.startX,y:ped.startY+dir*d,z:0,vy,phase};
  }

  function sampleActorPos(actor,scenario,t){
    const start=actor.startTime||0;
    const w=getWeather(scenario);
    const decel=actor.decelMps2||w.decel;
    // Speed sign / hump does NOT alter speed without explicit assumed speed response!
    let baseKmh=actor.speedKmh;
    if(scenario.road.speedHump && scenario.road.speedHump.present && Number.isFinite(scenario.road.speedHump.assumedSpeedCapKmh)){
      baseKmh=Math.min(baseKmh,scenario.road.speedHump.assumedSpeedCapKmh);
    }
    const v0=S.kmhToMs(Math.max(0,baseKmh));
    const dir=actor.direction==='westbound'?-1:1;
    if(t<=start) return {x:actor.startX,y:actor.y,z:actor.z||0,vx:0,v:0,decel,frontX:actor.startX+dir*actor.length/2,dir};
    const dt=t-start;
    const x=actor.startX+dir*v0*dt;
    return {x,y:actor.y,z:actor.z||0,vx:dir*v0,v:v0,decel,frontX:x+dir*actor.length/2,dir};
  }

  function getObserverEye(actor,state){
    const frontOffset=Number.isFinite(actor.eyeFrontOffset)?actor.eyeFrontOffset:actor.length*0.4;
    const eyeX=state.frontX - state.dir*frontOffset;
    const eyeY=state.y + (actor.lateralOffset||0)*state.dir;
    const eyeZ=actor.eyeHeight||1.2;
    return {x:eyeX,y:eyeY,z:eyeZ,dir:state.dir,fovDeg:actor.fovDeg||105};
  }

  function checkVisibility(eye,targetCenter,targetDims,obstacles,visCap,selfIds){
    const dx=targetCenter.x-eye.x, dy=targetCenter.y-eye.y, dz=targetCenter.z-eye.z;
    const dist=Math.hypot(dx,dy,dz);
    // FOV check (horizontal angle relative to forward heading along x)
    const forwardX=eye.dir||1;
    const horizLen=Math.hypot(dx,dy);
    if(horizLen>1e-6){
      const cosAng=(dx*forwardX)/horizLen;
      const angDeg=Math.acos(S.clamp(cosAng,-1,1))*180/Math.PI;
      if(angDeg>(eye.fovDeg||105)/2){
        return {status:'outside-fov',visibleFraction:0,blocker:null,distance:dist};
      }
    }
    if(dist>visCap){
      return {status:'beyond-range',visibleFraction:0,blocker:'Visibility ceiling ('+visCap+' m)',distance:dist};
    }
    // 5 sample points across target height/width for partial occlusion
    const w=(targetDims.width||0.5)*0.4, h=targetDims.height||1.65;
    const pts=[
      {x:targetCenter.x,y:targetCenter.y,z:h*0.88}, // head
      {x:targetCenter.x,y:targetCenter.y,z:h*0.60}, // chest
      {x:targetCenter.x,y:targetCenter.y,z:h*0.30}, // legs
      {x:targetCenter.x-w,y:targetCenter.y,z:h*0.60},
      {x:targetCenter.x+w,y:targetCenter.y,z:h*0.60}
    ];
    let clear=0, nearestT=Infinity, nearestBlocker=null;
    for(const pt of pts){
      let hit=null, hitT=Infinity;
      for(const box of obstacles){
        if(!box.blocksSight) continue;
        if(selfIds && selfIds.has(box.id)) continue;
        const t=rayIntersectsBox(eye.x,eye.y,eye.z,pt.x,pt.y,pt.z,box);
        if(t!==null && t<hitT){hitT=t;hit=box;}
      }
      if(!hit){
        clear++;
      }else if(hitT<nearestT){
        nearestT=hitT;nearestBlocker=hit.label||hit.id;
      }
    }
    const frac=clear/pts.length;
    if(frac===0) return {status:'hidden-geometry',visibleFraction:0,blocker:nearestBlocker,distance:dist};
    if(frac<1)   return {status:'partial',visibleFraction:frac,blocker:nearestBlocker,distance:dist};
    return {status:'visible',visibleFraction:1,blocker:null,distance:dist};
  }

  function stoppingDistance(vMs,reactionS,decel){
    if(vMs<=0) return 0;
    return vMs*reactionS + (vMs*vMs)/(2*decel);
  }

  // Speed at crossing line D (metres from vehicle front at recognition)
  function speedAtLine(vMs,reactionS,decel,D){
    if(vMs<=0) return {status:'stationary',speedMs:0,speedKmh:0};
    if(D<=0)   return {status:'passed',speedMs:vMs,speedKmh:S.msToKmh(vMs)};
    const reactDist=vMs*reactionS;
    if(D<=reactDist) return {status:'during-reaction',speedMs:vMs,speedKmh:S.msToKmh(vMs)};
    const vSq=vMs*vMs - 2*decel*(D-reactDist);
    if(vSq<=0) return {status:'stops-before',speedMs:0,speedKmh:0};
    const v=Math.sqrt(vSq);
    return {status:'reaches-line',speedMs:v,speedKmh:S.msToKmh(v)};
  }

  function aabbOverlap2D(ax,ay,al,aw,bx,by,bl,bw){
    return Math.abs(ax-bx)<(al+bl)/2 && Math.abs(ay-by)<(aw+bw)/2;
  }

  // Swept constant-velocity footprint overlap test within horizon (returns TTC in seconds or null)
  function computeTTC(aPos,aDims,bPos,bDims,horizon=6.0){
    const steps=120, dt=horizon/steps;
    for(let i=0;i<=steps;i++){
      const t=i*dt;
      const ax=aPos.x+(aPos.vx||0)*t, ay=aPos.y+(aPos.vy||0)*t;
      const bx=bPos.x+(bPos.vx||0)*t, by=bPos.y+(bPos.vy||0)*t;
      if(aabbOverlap2D(ax,ay,aDims.length,aDims.width,bx,by,bDims.length,bDims.width)){
        return t;
      }
    }
    return null;
  }

  function simulateScenario(scenario){
    const dt=scenario.fixedDt||S.FIXED_DT;
    const duration=scenario.duration||12;
    const steps=Math.round(duration/dt);
    const visCap=effectiveVisCap(scenario);
    const w=getWeather(scenario);
    const minFrac=(scenario.lighting&&scenario.lighting.minVisibleFraction)||0.3;
    const recDelay=(scenario.lighting&&scenario.lighting.assumedRecognitionDelayS)||0;

    const frames=[];
    const pairStats=new Map();
    for(const a of scenario.actors){
      for(const p of scenario.pedestrians){
        pairStats.set(a.id+'__'+p.id,{
          actorId:a.id,actorLabel:a.label,direction:a.direction,
          pedId:p.id,pedLabel:p.label,
          firstVisibleT:null,firstRecognitionT:null,brakeOnsetT:null,
          distanceAtFirstView:null,eyeToFrontOffset:a.eyeFrontOffset||a.length*0.4,
          blockerAtHidden:null,hiddenDurationS:0,hiddenDistanceM:0,
          minSeparationM:Infinity,closestT:null,minTTC:null,
          actorEntryT:null,actorExitT:null,pedEntryT:null,pedExitT:null,
          simultaneousOccupancy:false,
          stoppingDistAtView:null,stoppingMarginM:null,speedAtCrossing:null,
          events:[]
        });
      }
    }

    // Spatial heatmap grid (2 m x 2 m cells along road)
    const cellSize=2, hmMinX=-60, hmMaxX=20, hmMinY=-2, hmMaxY=8;
    const cols=Math.round((hmMaxX-hmMinX)/cellSize), rows=Math.round((hmMaxY-hmMinY)/cellSize);
    const heatCells=new Map();
    const cellKey=(cx,cy)=>cx+','+cy;
    function markCell(x,y,field,val){
      const cx=Math.floor((x-hmMinX)/cellSize), cy=Math.floor((y-hmMinY)/cellSize);
      if(cx<0||cx>=cols||cy<0||cy>=rows) return;
      const k=cellKey(cx,cy);
      if(!heatCells.has(k)) heatCells.set(k,{cx,cy,x:hmMinX+cx*cellSize,y:hmMinY+cy*cellSize,hiddenS:0,samples:0,blockedSamples:0,negMarginMax:0,conflicts:0,sampleT:null});
      const c=heatCells.get(k);
      if(field==='hidden'){c.hiddenS+=val;c.blockedSamples++;}
      if(field==='sample') c.samples+=val;
      if(field==='negMargin'&&val>c.negMarginMax) c.negMarginMax=val;
      if(field==='conflict') c.conflicts+=val;
      return c;
    }

    for(let i=0;i<=steps;i++){
      const t=i*dt;
      const actorStates={}, pedStates={}, obsBoxes=[...scenario.obstacles];
      for(const a of scenario.actors){
        const st=sampleActorPos(a,scenario,t);
        actorStates[a.id]=st;
        obsBoxes.push(getActorBox(a,st));
      }
      for(const p of scenario.pedestrians){
        pedStates[p.id]=samplePedestrianPos(p,t);
      }

      const visStates={};
      for(const a of scenario.actors){
        const st=actorStates[a.id];
        const eye=getObserverEye(a,st);
        const selfIds=new Set([a.id]);
        for(const p of scenario.pedestrians){
          const ps=pedStates[p.id];
          const res=checkVisibility(eye,{x:ps.x,y:ps.y,z:0},{width:p.width||0.55,height:p.height||1.65},obsBoxes,visCap,selfIds);
          const pk=a.id+'__'+p.id;
          visStates[pk]=res;
          const stats=pairStats.get(pk);
          const isUsable=res.visibleFraction>=minFrac && res.status!=='outside-fov' && res.status!=='beyond-range';

          if(!isUsable){
            stats.hiddenDurationS+=dt;
            stats.hiddenDistanceM+=Math.abs(st.vx)*dt;
            if(!stats.blockerAtHidden && res.blocker) stats.blockerAtHidden=res.blocker;
            const c=markCell(st.x,st.y,'hidden',dt);
            if(c&&c.sampleT===null) c.sampleT=t;
          }
          markCell(st.x,st.y,'sample',1);

          if(isUsable && stats.firstVisibleT===null){
            stats.firstVisibleT=t;
            stats.firstRecognitionT=t+recDelay;
            const rx=a.reactionTimeS||scenario.reactionTimeS||2.5;
            stats.brakeOnsetT=stats.firstRecognitionT+rx;
            const dFront=Math.abs(scenario.road.crossing.x-st.frontX);
            stats.distanceAtFirstView=dFront;
            const stopD=stoppingDistance(st.v,rx,st.decel);
            stats.stoppingDistAtView=stopD;
            stats.stoppingMarginM=dFront-stopD;
            stats.speedAtCrossing=speedAtLine(st.v,rx,st.decel,dFront);
            stats.events.push({t,type:'first-visible',label:'First geometric line of sight',distanceM:dFront});
            if(recDelay>0) stats.events.push({t:stats.firstRecognitionT,type:'recognition',label:'Assumed recognition'});
            stats.events.push({t:stats.brakeOnsetT,type:'brake-onset',label:'Brake onset (after '+rx.toFixed(1)+' s reaction)'});
            if(stats.stoppingMarginM<0){
              const c=markCell(st.x,st.y,'negMargin',Math.abs(stats.stoppingMarginM));
              if(c&&c.sampleT===null) c.sampleT=t;
            }
          }

          // Separation
          const sep=Math.hypot(st.x-ps.x,st.y-ps.y);
          if(sep<stats.minSeparationM){stats.minSeparationM=sep;stats.closestT=t;}

          // Conflict zone occupancy (crossing x band and actor lane y band)
          const czHalfX=scenario.road.crossing.width/2;
          const aIn=(st.x+a.length/2>=scenario.road.crossing.x-czHalfX)&&(st.x-a.length/2<=scenario.road.crossing.x+czHalfX);
          const pIn=Math.abs(ps.y-st.y)<=a.width/2+0.6;
          if(aIn){if(stats.actorEntryT===null)stats.actorEntryT=t;stats.actorExitT=t;}
          if(pIn){if(stats.pedEntryT===null)stats.pedEntryT=t;stats.pedExitT=t;}
          if(aIn&&pIn){
            stats.simultaneousOccupancy=true;
            const c=markCell(scenario.road.crossing.x,st.y,'conflict',1);
            if(c&&c.sampleT===null) c.sampleT=t;
          }

          // Check TTC sparsely for performance (every 10 steps)
          if(i%10===0 && st.v>0){
            const ttc=computeTTC({x:st.x,y:st.y,vx:st.vx,vy:0},{length:a.length,width:a.width},{x:ps.x,y:ps.y,vx:0,vy:ps.vy},{length:p.width||0.55,width:p.depth||0.4},5.0);
            if(ttc!==null && (stats.minTTC===null||ttc<stats.minTTC)) stats.minTTC=ttc;
          }
        }
      }
      frames.push({t,actorStates,pedStates,visStates});
    }

    // Finalize PET for each pair
    const pairs=[...pairStats.values()].map(st=>{
      let pet='Unknown', petStatus='insufficient-data';
      if(st.simultaneousOccupancy){
        pet=0; petStatus='simultaneous';
      }else if(st.actorExitT!==null && st.pedEntryT!==null && st.pedEntryT>st.actorExitT){
        pet=st.pedEntryT-st.actorExitT; petStatus='actor-first';
      }else if(st.pedExitT!==null && st.actorEntryT!==null && st.actorEntryT>st.pedExitT){
        pet=st.actorEntryT-st.pedExitT; petStatus='ped-first';
      }else{
        pet=null; petStatus='no-shared-occupancy';
      }
      return {...st,pet,petStatus};
    });

    return {
      scenarioId:scenario.id,
      weather:scenario.weather,
      visibilityCap:visCap,
      decel:w.decel,
      dt,duration,frames,pairs,
      heatmap:{cellSize,minX:hmMinX,maxX:hmMaxX,minY:hmMinY,maxY:hmMaxY,cols,rows,cells:[...heatCells.values()]}
    };
  }

  function compareScenarios(baseline,trial){
    const baseRes=simulateScenario(baseline);
    const trialRes=simulateScenario(trial);
    const pairDeltas=trialRes.pairs.map((tp,i)=>{
      const bp=baseRes.pairs[i]||null;
      return {
        actorId:tp.actorId,actorLabel:tp.actorLabel,direction:tp.direction,pedLabel:tp.pedLabel,
        baseView:bp?.distanceAtFirstView??null,trialView:tp.distanceAtFirstView,
        deltaView:(bp?.distanceAtFirstView!=null&&tp.distanceAtFirstView!=null)?tp.distanceAtFirstView-bp.distanceAtFirstView:null,
        baseMargin:bp?.stoppingMarginM??null,trialMargin:tp.stoppingMarginM,
        deltaMargin:(bp?.stoppingMarginM!=null&&tp.stoppingMarginM!=null)?tp.stoppingMarginM-bp.stoppingMarginM:null,
        newConflict:Boolean(tp.stoppingMarginM!==null&&tp.stoppingMarginM<0&&(bp?.stoppingMarginM===null||bp?.stoppingMarginM>=0))
      };
    });
    const worstBase=Math.min(...baseRes.pairs.map(p=>p.stoppingMarginM??Infinity));
    const worstTrial=Math.min(...trialRes.pairs.map(p=>p.stoppingMarginM??Infinity));
    return {
      baseline:baseRes,trial:trialRes,pairDeltas,
      worstBase:Number.isFinite(worstBase)?worstBase:null,
      worstTrial:Number.isFinite(worstTrial)?worstTrial:null,
      anyNewConflict:pairDeltas.some(d=>d.newConflict)
    };
  }

  // Transparent algorithmic road redesign optimiser (F08 + F15)
  const DEFAULT_INTERVENTIONS=[
    {id:'bus-15',label:'Move bus stop 15 m upstream',type:'bus-move',gapDelta:15,costINR:45000,recurringINR:0,source:'Sample estimate',excludes:['bus-10']},
    {id:'bus-10',label:'Move bus stop 10 m upstream',type:'bus-move',gapDelta:10,costINR:32000,recurringINR:0,source:'Sample estimate',excludes:['bus-15']},
    {id:'clear-park',label:'Clear parked auto-rickshaw',type:'parking',costINR:8000,recurringINR:4000,source:'Sample estimate',excludes:[]},
    {id:'hump-30',label:'Raised table / speed hump (assumed 30 km/h)',type:'hump',speedCapKmh:30,costINR:65000,recurringINR:5000,source:'Sample estimate',excludes:[]},
    {id:'lamp-led',label:'Overhead crossing LED light (assumed +15 m night cap)',type:'lighting',visBonusM:15,costINR:38000,recurringINR:3000,source:'Sample estimate',excludes:[]},
    {id:'refuge',label:'Central pedestrian refuge island',type:'refuge',costINR:85000,recurringINR:4000,source:'Sample estimate',excludes:[]}
  ];

  function optimizeRedesign(baseline,options={}){
    const budget=Number.isFinite(options.budgetINR)?options.budgetINR:150000;
    const catalog=options.interventions||DEFAULT_INTERVENTIONS;
    const targetMargin=Number.isFinite(options.targetMarginM)?options.targetMarginM:0;
    const maxCandidates=3;

    if(budget<0) return {status:'invalid-budget',candidates:[],message:'Budget cannot be negative.'};
    const unknownPriced=catalog.filter(it=>!Number.isFinite(it.costINR));

    // Enumerate valid bundles (2^n, n is small)
    const bundles=[];
    const n=catalog.length;
    for(let mask=1;mask<(1<<n);mask++){
      const items=[];
      let valid=true, totalCost=0, recurring=0;
      for(let i=0;i<n;i++){
        if(!(mask&(1<<i))) continue;
        const it=catalog[i];
        if(!Number.isFinite(it.costINR)){valid=false;break;}
        items.push(it);
        totalCost+=it.costINR;
        recurring+=it.recurringINR||0;
      }
      if(!valid || totalCost>budget) continue;
      // Check mutual exclusions
      const ids=new Set(items.map(it=>it.id));
      if(items.some(it=>(it.excludes||[]).some(ex=>ids.has(ex)))) continue;

      // Apply bundle to cloned scenario
      const cand=S.clone(baseline);
      cand.id=baseline.id+'-opt-'+mask;
      cand.baselineId=baseline.id;
      for(const it of items){
        if(it.type==='bus-move'){
          const bus=cand.obstacles.find(o=>o.id==='bus-1');
          if(bus){bus.gapToCrossing=(bus.gapToCrossing||8)+it.gapDelta;bus.x=cand.road.crossing.x-bus.gapToCrossing-bus.length/2;}
        }
        if(it.type==='parking'){
          cand.obstacles=cand.obstacles.filter(o=>o.id!=='parked-1');
        }
        if(it.type==='hump'){
          cand.road.speedHump={present:true,x:-18,assumedSpeedCapKmh:it.speedCapKmh};
        }
        if(it.type==='lighting'){
          const baseCap=effectiveVisCap(cand);
          if(cand.weather==='Night'||cand.weather==='WetNight'){
            cand.lighting.visibilityCapOverride=baseCap+it.visBonusM;
          }
        }
        if(it.type==='refuge'){
          cand.road.hasRefuge=true;
          cand.road.refugeWidth=1.5;
        }
      }
      const sim=simulateScenario(cand);
      const margins=sim.pairs.map(p=>p.stoppingMarginM??-999);
      const worstMargin=Math.min(...margins);
      const remainingFailures=sim.pairs.filter(p=>p.stoppingMarginM!==null&&p.stoppingMarginM<0).length;
      bundles.push({
        label:items.map(i=>i.label).join(' + '),
        items,totalCost,recurring,worstMargin,remainingFailures,
        meetsTarget:worstMargin>=targetMargin,
        reason:'Algorithmic enumeration over '+catalog.length+' candidate interventions ranked by worst-case directional stopping margin, then lowest cost.'
      });
    }

    if(!bundles.length){
      return {
        status:'no-feasible',
        candidates:[],
        cheapestTarget:null,
        unknownPriced:unknownPriced.map(i=>i.label),
        message:'No feasible option under these constraints (budget ₹'+budget.toLocaleString('en-IN')+').'
      };
    }

    bundles.sort((a,b)=>b.worstMargin-a.worstMargin || a.totalCost-b.totalCost);
    const top=bundles.slice(0,maxCandidates);
    const targetBundles=bundles.filter(b=>b.meetsTarget).sort((a,b)=>a.totalCost-b.totalCost);
    return {
      status:'ok',
      evaluatedCount:bundles.length,
      candidates:top,
      cheapestTarget:targetBundles[0]||null,
      unknownPriced:unknownPriced.map(i=>i.label),
      message:'Algorithmic search only — qualified engineering review required before any road change.'
    };
  }

  return {
    getWeather,effectiveVisCap,rayIntersectsBox,samplePedestrianPos,sampleActorPos,
    getObserverEye,checkVisibility,stoppingDistance,speedAtLine,computeTTC,
    simulateScenario,compareScenarios,DEFAULT_INTERVENTIONS,optimizeRedesign
  };
});
