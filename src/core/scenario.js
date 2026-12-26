/* DRISHTI 3.0 Core Scenario Schema, Clock, Seeded PRNG & History
 * World coordinate system: right-handed ENU-like planar road frame (metres)
 *   x = longitudinal along road (+x towards crossing / downstream for left-hand traffic lane 0)
 *   y = lateral across road (y=0 is kerb edge of the approach lane; +y into road lanes; -y onto pavement/shoulder)
 *   z = vertical height above road plane (z=0 is asphalt surface)
 * Internal units: metres (m), seconds (s), speed (m/s). Display converts speed to km/h.
 */
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports) module.exports=factory();
  else root.DrishtiScenario=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';

  const SCHEMA_VERSION='3.0.0';
  const FIXED_DT=1/60;

  const kmhToMs=v=>v/3.6;
  const msToKmh=v=>v*3.6;
  const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));

  function mulberry32(seed){
    let a=(Number(seed)||0)>>>0;
    return function(){
      a|=0; a=(a+0x6D2B79F5)|0;
      let t=Math.imul(a^(a>>>15),1|a);
      t=(t+Math.imul(t^(t>>>7),61|t))^t;
      return ((t^(t>>>14))>>>0)/4294967296;
    };
  }

  const WEATHER_PRESETS={
    Day:{label:'Day',decel:3.4,visibilityCap:150,ambient:'#e7ebd8',road:'#36494a',glare:false,source:'FHWA reference / illustrative cap'},
    Rain:{label:'Rain',decel:2.5,visibilityCap:60,ambient:'#d2dfde',road:'#2f4244',glare:true,source:'Illustrative stress input'},
    Night:{label:'Night',decel:3.4,visibilityCap:25,ambient:'#243f3e',road:'#162330',glare:true,source:'Illustrative stress input'},
    WetNight:{label:'Wet night',decel:2.5,visibilityCap:25,ambient:'#1c3234',road:'#101d28',glare:true,source:'Combined illustrative stress input'}
  };

  const VEHICLE_SPECS={
    car:{label:'Car',length:4.4,width:1.8,height:1.5,eyeHeight:1.2,eyeFrontOffset:1.9,lateralOffset:0,maxDecel:3.4,accel:2.2},
    bus:{label:'Bus',length:11.0,width:2.5,height:3.1,eyeHeight:2.3,eyeFrontOffset:1.3,lateralOffset:0.6,maxDecel:2.8,accel:1.1},
    truck:{label:'Truck',length:8.5,width:2.4,height:3.4,eyeHeight:2.4,eyeFrontOffset:1.5,lateralOffset:0.5,maxDecel:2.6,accel:1.0},
    motorcycle:{label:'Motorcycle',length:2.1,width:0.8,height:1.25,eyeHeight:1.45,eyeFrontOffset:0.9,lateralOffset:0,maxDecel:3.2,accel:2.8},
    auto:{label:'Auto-rickshaw',length:2.6,width:1.3,height:1.7,eyeHeight:1.3,eyeFrontOffset:1.0,lateralOffset:0,maxDecel:2.8,accel:1.6}
  };

  const PED_PROFILES={
    ghost_walk:{label:'Walking from behind bus',speedKmh:4.8,pauseS:0,pauseAt:null,turnBack:false,eyeHeight:1.55,seated:false,note:'Editable example profile'},
    child_run:{label:'Child running from behind bus',speedKmh:10.5,pauseS:0,pauseAt:null,turnBack:false,eyeHeight:1.15,seated:false,note:'Editable example profile (not fixed by age)'},
    slow_walk:{label:'Slow steady crossing',speedKmh:3.2,pauseS:0,pauseAt:null,turnBack:false,eyeHeight:1.55,seated:false,note:'Editable example profile'},
    distracted_pause:{label:'Pauses at kerb then crosses',speedKmh:4.5,pauseS:1.8,pauseAt:0.05,turnBack:false,eyeHeight:1.55,seated:false,note:'Editable example profile'},
    turn_back:{label:'Steps out then turns back',speedKmh:4.8,pauseS:0.4,pauseAt:1.6,turnBack:true,eyeHeight:1.55,seated:false,note:'Editable example profile'},
    seated_wheelchair:{label:'Seated viewpoint crossing',speedKmh:3.6,pauseS:0.3,pauseAt:0.05,turnBack:false,eyeHeight:1.05,seated:true,note:'Editable lower eye-height preset'}
  };

  function createId(prefix){
    return prefix+'-'+Math.random().toString(36).slice(2,8);
  }

  function clone(obj){
    return JSON.parse(JSON.stringify(obj));
  }

  function createVillageSchoolScenario(overrides){
    const base={
      id:'village-school-baseline',
      schemaVersion:SCHEMA_VERSION,
      name:'Odisha village school bus stop (Synthetic baseline)',
      seed:202601,
      siteId:'SYN-OD-01',
      dataOrigin:'synthetic',
      calibration:{
        status:'uncalibrated-template',
        label:'Illustrative dimensioned template (not measured from field media)',
        residualM:null,
        scaleVerified:false,
        correspondences:[]
      },
      duration:12,
      fixedDt:FIXED_DT,
      worldOrigin:{x:0,y:0,z:0,description:'x=0 at crossing centreline; y=0 at kerb edge of approach lane; Indian left-hand traffic'},
      road:{
        length:90,
        startX:-65,
        endX:25,
        laneWidth:3.5,
        shoulderWidth:1.8,
        pavementWidth:2.6,
        hasRefuge:false,
        refugeWidth:0,
        leftHandTraffic:true,
        crossing:{x:0,width:3.0},
        speedLimitSignKmh:30,
        signComplianceRate:1.0,
        speedHump:{present:false,x:-18,assumedSpeedCapKmh:null},
        streetlights:[]
      },
      weather:'Day',
      lighting:{
        headlampsOn:false,
        glareZones:[],
        visibilityCapOverride:null,
        assumedRecognitionDelayS:0.0,
        minVisibleFraction:0.3
      },
      reactionTimeS:2.5,
      compliance:1.0,
      baselineId:null,
      obstacles:[
        {id:'bus-1',type:'bus',label:'Stopped school/route bus',x:-13.5,y:-1.25,z:0,length:11.0,width:2.5,height:3.1,gapToCrossing:8.0,static:true,source:'assumed',blocksSight:true},
        {id:'tree-1',type:'tree',label:'Roadside tree',x:-36,y:-3.2,z:0,length:2.2,width:2.2,height:5.2,static:true,source:'assumed',blocksSight:true},
        {id:'pole-1',type:'streetlight',label:'School gate post',x:6.5,y:-2.1,z:0,length:0.35,width:0.35,height:4.2,static:true,source:'assumed',blocksSight:false},
        {id:'parked-1',type:'auto',label:'Parked auto-rickshaw',x:-26,y:-1.1,z:0,length:2.6,width:1.3,height:1.7,static:true,source:'assumed',blocksSight:true}
      ],
      actors:[
        {
          id:'car-1',type:'car',label:'Approaching car (Lane 1)',direction:'eastbound',
          startX:-56,y:1.75,z:0,speedKmh:46,length:4.4,width:1.8,height:1.5,
          eyeHeight:1.2,eyeFrontOffset:1.9,lateralOffset:0,fovDeg:105,
          reactionTimeS:2.5,decelMps2:null,startTime:0,source:'synthetic'
        },
        {
          id:'moto-1',type:'motorcycle',label:'Opposite motorcycle (Lane 2)',direction:'westbound',
          startX:24,y:5.25,z:0,speedKmh:42,length:2.1,width:0.8,height:1.25,
          eyeHeight:1.45,eyeFrontOffset:0.9,lateralOffset:0,fovDeg:115,
          reactionTimeS:2.0,decelMps2:null,startTime:0.6,source:'synthetic'
        }
      ],
      pedestrians:[
        {
          id:'ped-1',label:'Waiting/crossing pedestrian',profile:'ghost_walk',
          startX:0,startY:-1.0,endY:7.2,startTime:0.0,
          speedKmh:4.8,pauseS:0.0,pauseAt:null,turnBack:false,
          eyeHeight:1.55,seated:false,width:0.55,depth:0.4,height:1.65,
          lookMode:'forward',source:'synthetic'
        }
      ],
      interventions:[],
      costs:[],
      notes:'Simulation and site screening only. Qualified engineering review required.'
    };
    if(overrides) Object.assign(base,overrides);
    // Sync bus front position with gapToCrossing
    const bus=base.obstacles.find(o=>o.id==='bus-1');
    if(bus&&typeof bus.gapToCrossing==='number'){
      bus.x=base.road.crossing.x-bus.gapToCrossing-bus.length/2;
    }
    return base;
  }

  function createSchoolZoneScenario(){
    const s=createVillageSchoolScenario({
      id:'school-zone-dismissal',
      name:'School dismissal surge (Synthetic)',
      siteId:'SYN-OD-02',
      duration:14
    });
    s.obstacles.push(
      {id:'bike-park-1',type:'motorcycle',label:'Parked two-wheelers',x:-4.8,y:-0.8,z:0,length:2.2,width:1.4,height:1.25,static:true,source:'assumed',blocksSight:true},
      {id:'bus-2',type:'bus',label:'Second bus upstream',x:-31,y:-1.25,z:0,length:11.0,width:2.5,height:3.1,static:true,source:'assumed',blocksSight:true}
    );
    s.pedestrians.push(
      {id:'ped-2',label:'Student group B',profile:'child_run',startX:-0.8,startY:-1.1,endY:7.2,startTime:0.8,speedKmh:8.4,pauseS:0,pauseAt:null,turnBack:false,eyeHeight:1.2,seated:false,width:0.55,depth:0.4,height:1.35,lookMode:'forward',source:'synthetic'},
      {id:'ped-3',label:'Parent waiting',profile:'distracted_pause',startX:0.9,startY:-0.9,endY:7.2,startTime:1.4,speedKmh:4.2,pauseS:2.0,pauseAt:0.1,turnBack:false,eyeHeight:1.55,seated:false,width:0.55,depth:0.4,height:1.65,lookMode:'right',source:'synthetic'}
    );
    return s;
  }

  function fromAuditParams(params){
    const s=createVillageSchoolScenario({
      id:'from-audit-'+Date.now().toString(36),
      name:'Imported from Audit ('+(params.weather||'Day')+')',
      weather:WEATHER_PRESETS[params.weather]?params.weather:'Day',
      reactionTimeS:Number(params.time)||2.5,
      compliance:Number.isFinite(params.compliance)?clamp(params.compliance,0,1):1
    });
    const gap=clamp(Number(params.gap)||8,2,40);
    const setback=clamp(Number(params.back)||1,0.5,2.5);
    const bus=s.obstacles.find(o=>o.id==='bus-1');
    if(bus){bus.gapToCrossing=gap;bus.x=s.road.crossing.x-gap-bus.length/2;}
    const ped=s.pedestrians[0];
    if(ped){ped.startY=-setback;}
    const car=s.actors[0];
    if(car&&Number.isFinite(params.p85Speed)) car.speedKmh=params.p85Speed;
    if(car&&Number.isFinite(params.time)) car.reactionTimeS=params.time;
    return s;
  }

  function validateScenario(s){
    const errors=[];
    if(!s||typeof s!=='object') return {ok:false,errors:['Scenario must be an object']};
    if(!s.id||typeof s.id!=='string') errors.push('Missing scenario id');
    if(!s.schemaVersion) errors.push('Missing schemaVersion');
    if(!WEATHER_PRESETS[s.weather]) errors.push('Unsupported weather preset: '+s.weather);
    if(!s.road||!Number.isFinite(s.road.laneWidth)||s.road.laneWidth<=0) errors.push('Invalid laneWidth');
    if(!Array.isArray(s.actors)||!s.actors.length) errors.push('Scenario must include at least one vehicle actor');
    if(!Array.isArray(s.pedestrians)) errors.push('Missing pedestrians array');
    if(!Array.isArray(s.obstacles)) errors.push('Missing obstacles array');
    const seen=new Set();
    for(const list of [s.obstacles||[],s.actors||[],s.pedestrians||[]]){
      for(const item of list){
        if(!item.id||seen.has(item.id)) errors.push('Duplicate or missing id: '+item.id);
        seen.add(item.id);
        for(const k of ['x','y','z','startX','startY','speedKmh','length','width','height']){
          if(k in item && item[k]!==null && item[k]!==undefined && !Number.isFinite(Number(item[k]))){
            errors.push('Non-finite '+k+' on '+item.id);
          }
        }
      }
    }
    return {ok:errors.length===0,errors};
  }

  function sanitizeText(str){
    return String(str??'').replace(/[<>]/g,'');
  }

  function csvCell(v){
    const s=String(v??'');
    const safe=/^[=+\-@\t\r]/.test(s)?"'"+s:s;
    return /[",\n\r]/.test(safe)?'"'+safe.replace(/"/g,'""')+'"':safe;
  }

  function createHistory(initial){
    let past=[], present=clone(initial), future=[];
    return {
      get:()=>clone(present),
      canUndo:()=>past.length>0,
      canRedo:()=>future.length>0,
      push(next){
        past.push(clone(present));
        if(past.length>50) past.shift();
        present=clone(next);
        future=[];
        return clone(present);
      },
      undo(){
        if(!past.length) return clone(present);
        future.push(clone(present));
        present=past.pop();
        return clone(present);
      },
      redo(){
        if(!future.length) return clone(present);
        past.push(clone(present));
        present=future.pop();
        return clone(present);
      },
      reset(state){
        past=[];future=[];present=clone(state);return clone(present);
      }
    };
  }

  function exportScenarioJSON(scenario){
    return JSON.stringify({...scenario,exportedAt:new Date().toISOString(),mediaIncluded:false},null,2);
  }

  function importScenarioJSON(text){
    let parsed;
    try{parsed=JSON.parse(text)}catch(e){throw Error('Malformed JSON project file: '+e.message)}
    // Safe migration from older schema if needed
    if(!parsed.schemaVersion) parsed.schemaVersion=SCHEMA_VERSION;
    const check=validateScenario(parsed);
    if(!check.ok) throw Error('Invalid scenario: '+check.errors.join('; '));
    return parsed;
  }

  return {
    SCHEMA_VERSION,FIXED_DT,kmhToMs,msToKmh,clamp,mulberry32,
    WEATHER_PRESETS,VEHICLE_SPECS,PED_PROFILES,
    createId,clone,createVillageSchoolScenario,createSchoolZoneScenario,fromAuditParams,
    validateScenario,sanitizeText,csvCell,createHistory,exportScenarioJSON,importScenarioJSON
  };
});
