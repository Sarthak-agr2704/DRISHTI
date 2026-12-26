/* DRISHTI 3.0 Studio Controller */
(function(){
  'use strict';
  const S=window.DrishtiScenario, Sim=window.DrishtiSim, V=window.DrishtiView;
  const Vis=window.DrishtiVision, Sites=window.DrishtiSites, I18n=window.DrishtiI18n;
  const $=id=>document.getElementById(id);

  let baseline=S.createVillageSchoolScenario();
  const history=S.createHistory(S.clone(baseline));
  let scenario=history.get();
  let simResult=Sim.simulateScenario(scenario);
  let curT=0, playing=false, rafId=null, lastNow=0, playbackRate=1;
  let cameraMode='driver', pedLook='forward', observerId=scenario.actors[0].id;
  let lang=(()=>{try{return localStorage.getItem('drishti_lang')||'en'}catch{return 'en'}})();
  let activeSites=[...Sites.SYNTHETIC_SITES];

  function applyI18n(){
    const t=k=>I18n.t(lang,k);
    $('navAudit').textContent=t('navAudit');
    $('navStudio').textContent=t('navStudio');
    $('navCompare').textContent=t('navCompare');
    $('navSites').textContent=t('navSites');
    $('disclaimerText').textContent=t('disclaimer')+' · '+t('translationNote');
    $('btnPlay').textContent=playing?t('pause'):t('play');
    $('btnJumpFirst').textContent=t('jumpFirstView');
    $('btnFork').textContent=t('forkHere');
    $('btnRestoreBase').textContent=t('restoreBaseline');
    $('btnUndo').textContent=t('undo');
    $('btnRedo').textContent=t('redo');
    $('btnExportJson').textContent=t('exportJson');
    $('btnPrint').textContent=t('print');
    $('lblXray').textContent=t('xrayLabel');
    $('langSelect').value=lang;
    try{localStorage.setItem('drishti_lang',lang)}catch{}
  }

  function recompute(pushHistory=false){
    if(pushHistory) history.push(scenario);
    simResult=Sim.simulateScenario(scenario);
    if(!scenario.actors.some(a=>a.id===observerId)) observerId=scenario.actors[0].id;
    $('timeScrub').max=String(scenario.duration||12);
    curT=Math.min(curT,scenario.duration||12);
    syncControls();
    renderAll();
  }

  function syncControls(){
    const bus=scenario.obstacles.find(o=>o.id==='bus-1');
    const gap=bus?Math.round(bus.gapToCrossing??8):8;
    $('busGap').value=gap;$('busGapOut').textContent=gap+' m';
    $('weatherSel').value=scenario.weather;
    const ped=scenario.pedestrians[0];
    if(ped) $('pedProfile').value=ped.profile||'ghost_walk';
    const car=scenario.actors.find(a=>a.id==='car-1');
    if(car){$('carSpeed').value=Math.round(car.speedKmh);$('carSpeedOut').textContent=Math.round(car.speedKmh)+' km/h';}
    const moto=scenario.actors.find(a=>a.id==='moto-1');
    if(moto){$('motoSpeed').value=Math.round(moto.speedKmh);$('motoSpeedOut').textContent=Math.round(moto.speedKmh)+' km/h';}
    $('obsSelect').innerHTML=scenario.actors.map(a=>'<option value="'+a.id+'"'+(a.id===observerId?' selected':'')+'>'+S.sanitizeText(a.label)+'</option>').join('');
    $('statusOrigin').textContent=(scenario.dataOrigin==='synthetic'?'Synthetic':'Custom')+' · '+(scenario.calibration?.label||'Uncalibrated');
  }

  function getFrameAt(t){
    const idx=Math.max(0,Math.min(simResult.frames.length-1,Math.round(t/simResult.dt)));
    return simResult.frames[idx];
  }

  function renderStudio(){
    const frame=getFrameAt(curT);
    const showHeatmap=$('chkHeatmap').checked, xray=$('chkXray').checked;
    const ohCtx=$('cvOverhead').getContext('2d');
    V.drawOverhead(ohCtx,640,320,scenario,frame,simResult,{showHeatmap,observerId});
    const pCtx=$('cvPersp').getContext('2d');
    V.drawPerspective(pCtx,640,320,scenario,frame,{cameraMode,pedLook,xray,observerId});
    $('timeScrub').value=String(curT.toFixed(2));
    $('timeLabel').textContent=curT.toFixed(2)+' s';

    // Inspector for active observer + ped-1
    const pair=simResult.pairs.find(p=>p.actorId===observerId)||simResult.pairs[0];
    const vis=pair?frame.visStates[pair.actorId+'__'+pair.pedId]:null;
    const badge=$('visBadge');
    if(vis){
      const map={
        'visible':['Visible ('+Math.round(vis.visibleFraction*100)+'%)','good'],
        'partial':['Partly visible ('+Math.round(vis.visibleFraction*100)+'%)','warn'],
        'hidden-geometry':['Hidden by geometry','bad'],
        'beyond-range':['Beyond visibility limit','bad'],
        'outside-fov':['Outside field of view','warn']
      };
      const [txt,cls]=map[vis.status]||['Unknown','neutral'];
      badge.textContent=txt;badge.className='badge '+cls;
      $('blockerText').textContent=vis.blocker?'Blocker: '+vis.blocker:'Clear line of sight to target sample points.';
    }
    if(pair){
      const stopTxt=pair.stoppingMarginM===null?'Never visible':((pair.stoppingMarginM>=0?'+':'')+pair.stoppingMarginM.toFixed(1)+' m');
      const spTxt=pair.speedAtCrossing?(pair.speedAtCrossing.status==='stops-before'?'Stops before':pair.speedAtCrossing.speedKmh.toFixed(1)+' km/h'):'—';
      const petTxt=pair.pet===null?'No overlap':pair.pet==='Unknown'?'Unknown':pair.pet.toFixed(2)+' s';
      $('inspectorKpis').innerHTML=[
        ['First view dist.',pair.distanceAtFirstView!==null?pair.distanceAtFirstView.toFixed(1)+' m':'None'],
        ['Stopping margin',stopTxt],
        ['Hidden duration',pair.hiddenDurationS.toFixed(2)+' s'],
        ['Speed at crossing',spTxt],
        ['Min separation',Number.isFinite(pair.minSeparationM)?pair.minSeparationM.toFixed(1)+' m':'—'],
        ['PET (screening)',petTxt]
      ].map(([k,v])=>'<div class="kpi"><span>'+k+'</span><b>'+v+'</b></div>').join('');
      $('eventList').innerHTML=pair.events.length?pair.events.map(ev=>'<button type="button" class="event-item" data-seek="'+ev.t.toFixed(3)+'"><b>'+ev.t.toFixed(2)+' s</b> · '+S.sanitizeText(ev.label)+'</button>').join(''):'<span class="muted">No visibility events detected in window.</span>';
      $('eventList').querySelectorAll('[data-seek]').forEach(b=>b.onclick=()=>{curT=Number(b.dataset.seek);stopPlay();renderStudio();});
    }
    $('pairList').innerHTML=simResult.pairs.map(p=>{
      const m=p.stoppingMarginM===null?'Never':((p.stoppingMarginM>=0?'+':'')+p.stoppingMarginM.toFixed(1)+' m');
      return '<div class="event-item"><b>'+S.sanitizeText(p.direction)+'</b> · '+S.sanitizeText(p.pedLabel)+'<br>Margin: '+m+' · Hidden: '+p.hiddenDurationS.toFixed(2)+' s</div>';
    }).join('');
  }

  function renderCompare(){
    const cmp=Sim.compareScenarios(baseline,scenario);
    const bIdx=Math.min(cmp.baseline.frames.length-1,Math.round(curT/cmp.baseline.dt));
    const tIdx=Math.min(cmp.trial.frames.length-1,Math.round(curT/cmp.trial.dt));
    V.drawOverhead($('cvCmpBase').getContext('2d'),600,260,baseline,cmp.baseline.frames[bIdx],cmp.baseline,{observerId});
    V.drawOverhead($('cvCmpTrial').getContext('2d'),600,260,scenario,cmp.trial.frames[tIdx],cmp.trial,{observerId});
    const rows=cmp.pairDeltas.map(d=>{
      const fmt=v=>v===null?'—':v.toFixed(1)+' m';
      const dM=d.deltaMargin===null?'—':((d.deltaMargin>=0?'+':'')+d.deltaMargin.toFixed(1)+' m');
      return '<tr><td>'+S.sanitizeText(d.actorLabel)+' ('+d.direction+')</td><td>'+S.sanitizeText(d.pedLabel)+'</td><td>'+fmt(d.baseView)+'</td><td>'+fmt(d.trialView)+'</td><td>'+fmt(d.baseMargin)+'</td><td>'+fmt(d.trialMargin)+'</td><td><b>'+dM+'</b>'+(d.newConflict?' <span class="badge bad">New conflict</span>':'')+'</td></tr>';
    }).join('');
    $('cmpTableWrap').innerHTML='<table><thead><tr><th>Actor</th><th>Pedestrian</th><th>Base view</th><th>Trial view</th><th>Base margin</th><th>Trial margin</th><th>Delta margin</th></tr></thead><tbody>'+rows+'</tbody></table>';
    renderCompliance();
  }

  function renderCompliance(){
    const pct=Number($('cmpCompliance').value)||0;
    $('cmpCompOut').textContent=pct+'%';
    const bus=scenario.obstacles.find(o=>o.id==='bus-1');
    const gap=bus?Math.round(bus.gapToCrossing??8):8;
    const res=window.Kerb.bounds(window.Kerb.sample,gap,1,scenario.reactionTimeS||2.5,scenario.weather,30,pct/100,1.75);
    $('complianceResult').innerHTML='With <b>'+res.nComply+' of '+res.nAboveCap+'</b> above-cap drivers complying (30 km/h cap, '+gap+' m gap, '+scenario.weather+'): exact shortfall range is <b>'+res.lower+'–'+res.upper+' of 20</b> (baseline '+res.baselineShortfalls+', fixed by cap '+res.fixedByCap+').';
  }

  function renderSites(){
    const q=$('siteSearch').value||'';
    const list=Sites.filterSites(activeSites,q,false);
    const ev=Sites.summarizeEvidence(activeSites);
    $('evidenceBanner').textContent=ev.missingFieldData?'Synthetic data only — zero field observations recorded':'Field sites: '+ev.fieldCount+' · Synthetic: '+ev.syntheticCount;
    $('siteSummary').textContent='Showing '+list.length+' of '+activeSites.length+' sites. All flagged sites remain in "Needs engineering review" until verified on site.';
    $('siteTable').querySelector('tbody').innerHTML=list.map(s=>'<tr><td>'+S.sanitizeText(s.id)+'</td><td>'+S.sanitizeText(s.name)+'</td><td><span class="badge '+(s.source==='field'?'good':'neutral')+'">'+S.sanitizeText(s.source)+'</span></td><td>'+(s.simulatedShortfalls??'—')+'</td><td>'+(Number.isFinite(s.proposedCostINR)?'₹'+s.proposedCostINR.toLocaleString('en-IN'):'Unknown')+'</td><td><span class="badge warn">'+S.sanitizeText(s.status)+'</span></td><td>'+S.sanitizeText(s.rationale)+'</td></tr>').join('');
    // Offline coordinate grid pins
    const lats=list.map(s=>s.lat).filter(Number.isFinite), lons=list.map(s=>s.lon).filter(Number.isFinite);
    const minLat=Math.min(...lats,19.7), maxLat=Math.max(...lats,20.6);
    const minLon=Math.min(...lons,85.6), maxLon=Math.max(...lons,86.0);
    $('siteGrid').innerHTML=list.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)).map(s=>{
      const x=12+((s.lon-minLon)/Math.max(0.01,maxLon-minLon))*76;
      const y=88-((s.lat-minLat)/Math.max(0.01,maxLat-minLat))*76;
      return '<button type="button" class="site-pin" style="left:'+x+'%;top:'+y+'%" title="'+S.sanitizeText(s.id+': '+s.name)+'"></button>';
    }).join('');
  }

  function renderAll(){
    renderStudio();
    if($('tab-compare').classList.contains('active')) renderCompare();
    if($('tab-sites').classList.contains('active')) renderSites();
  }

  function stopPlay(){
    playing=false;if(rafId)cancelAnimationFrame(rafId);rafId=null;
    $('btnPlay').textContent=I18n.t(lang,'play');
  }

  function tick(now){
    if(!playing) return;
    const dt=(now-lastNow)/1000*playbackRate;
    lastNow=now;
    curT+=dt;
    if(curT>=scenario.duration){curT=scenario.duration;stopPlay();renderAll();return;}
    renderStudio();
    rafId=requestAnimationFrame(tick);
  }

  // Event bindings
  document.querySelectorAll('[data-tab]').forEach(btn=>{
    btn.onclick=()=>{
      document.querySelectorAll('[data-tab]').forEach(b=>b.classList.remove('active'));
      document.querySelectorAll('.tab-view').forEach(v=>v.classList.remove('active'));
      btn.classList.add('active');
      $('tab-'+btn.dataset.tab).classList.add('active');
      renderAll();
    };
  });
  $('langSelect').onchange=e=>{lang=e.target.value;applyI18n();};
  $('btnPlay').onclick=()=>{
    if(playing){stopPlay();return;}
    if(curT>=scenario.duration) curT=0;
    playing=true;lastNow=performance.now();$('btnPlay').textContent=I18n.t(lang,'pause');
    rafId=requestAnimationFrame(tick);
  };
  $('btnStepBack').onclick=()=>{stopPlay();curT=Math.max(0,curT-0.2);renderStudio();};
  $('btnStepFwd').onclick=()=>{stopPlay();curT=Math.min(scenario.duration,curT+0.2);renderStudio();};
  $('timeScrub').oninput=e=>{stopPlay();curT=Number(e.target.value);renderStudio();};
  $('speedSel').onchange=e=>{playbackRate=Number(e.target.value)||1;};
  $('btnJumpFirst').onclick=()=>{
    const p=simResult.pairs.find(x=>x.actorId===observerId)||simResult.pairs[0];
    if(p&&p.firstVisibleT!==null){stopPlay();curT=p.firstVisibleT;renderStudio();}
  };
  $('btnFork').onclick=()=>{
    baseline=S.clone(scenario);
    scenario=S.clone(scenario);
    scenario.id=S.createId('branch');
    scenario.baselineId=baseline.id;
    recompute(true);
  };
  $('busGap').oninput=e=>{
    const bus=scenario.obstacles.find(o=>o.id==='bus-1');
    if(bus){bus.gapToCrossing=Number(e.target.value);bus.x=scenario.road.crossing.x-bus.gapToCrossing-bus.length/2;recompute(true);}
  };
  $('weatherSel').onchange=e=>{scenario.weather=e.target.value;recompute(true);};
  $('pedProfile').onchange=e=>{
    const prof=S.PED_PROFILES[e.target.value];const ped=scenario.pedestrians[0];
    if(prof&&ped){Object.assign(ped,{profile:e.target.value,speedKmh:prof.speedKmh,pauseS:prof.pauseS,pauseAt:prof.pauseAt,turnBack:prof.turnBack,eyeHeight:prof.eyeHeight,seated:prof.seated});recompute(true);}
  };
  $('carSpeed').oninput=e=>{const c=scenario.actors.find(a=>a.id==='car-1');if(c){c.speedKmh=Number(e.target.value);recompute(true);}};
  $('motoSpeed').oninput=e=>{const m=scenario.actors.find(a=>a.id==='moto-1');if(m){m.speedKmh=Number(e.target.value);recompute(true);}};
  $('obsSelect').onchange=e=>{observerId=e.target.value;renderStudio();};
  $('camDriver').onclick=()=>{cameraMode='driver';$('camDriver').classList.add('primary');$('camPed').classList.remove('primary');$('pedLookRow').style.display='none';renderStudio();};
  $('camPed').onclick=()=>{cameraMode='ped';$('camPed').classList.add('primary');$('camDriver').classList.remove('primary');$('pedLookRow').style.display='flex';renderStudio();};
  document.querySelectorAll('[data-look]').forEach(b=>b.onclick=()=>{
    pedLook=b.dataset.look;document.querySelectorAll('[data-look]').forEach(x=>x.classList.remove('primary'));b.classList.add('primary');renderStudio();
  });
  $('chkXray').onchange=renderStudio;
  $('chkHeatmap').onchange=renderStudio;
  $('btnUndo').onclick=()=>{scenario=history.undo();recompute(false);};
  $('btnRedo').onclick=()=>{scenario=history.redo();recompute(false);};
  $('btnResetScene').onclick=()=>{scenario=S.clone(baseline);curT=0;recompute(true);};
  $('btnRestoreBase').onclick=()=>{scenario=S.clone(baseline);curT=0;recompute(true);};
  $('btnMoveBus15').onclick=()=>{
    const bus=scenario.obstacles.find(o=>o.id==='bus-1');
    if(bus){bus.gapToCrossing=Math.min(35,(bus.gapToCrossing||8)+15);bus.x=scenario.road.crossing.x-bus.gapToCrossing-bus.length/2;recompute(true);}
  };
  $('btnTogglePark').onclick=()=>{
    const idx=scenario.obstacles.findIndex(o=>o.id==='parked-1');
    if(idx>=0) scenario.obstacles.splice(idx,1);
    else scenario.obstacles.push({id:'parked-1',type:'auto',label:'Parked auto-rickshaw',x:-26,y:-1.1,z:0,length:2.6,width:1.3,height:1.7,static:true,source:'assumed',blocksSight:true});
    recompute(true);
  };
  $('btnToggleHump').onclick=()=>{
    const h=scenario.road.speedHump;
    scenario.road.speedHump=h&&h.present?{present:false,x:-18,assumedSpeedCapKmh:null}:{present:true,x:-18,assumedSpeedCapKmh:30};
    recompute(true);
  };
  $('presetVillage').onclick=()=>{baseline=S.createVillageSchoolScenario();scenario=S.clone(baseline);history.reset(scenario);curT=0;recompute(false);};
  $('presetSchoolZone').onclick=()=>{baseline=S.createSchoolZoneScenario();scenario=S.clone(baseline);history.reset(scenario);curT=0;recompute(false);};
  $('btnOptimize').onclick=()=>{
    const budget=Number($('budgetIn').value);
    const res=Sim.optimizeRedesign(baseline,{budgetINR:budget});
    if(res.status!=='ok'){$('optResults').innerHTML='<div class="badge bad">'+S.sanitizeText(res.message)+'</div>';return;}
    $('optResults').innerHTML=res.candidates.map((c,i)=>'<div class="event-item"><b>#'+(i+1)+' '+S.sanitizeText(c.label)+'</b><br>Cost: ₹'+c.totalCost.toLocaleString('en-IN')+' · Worst margin: '+(c.worstMargin>=0?'+':'')+c.worstMargin.toFixed(1)+' m · Remaining failures: '+c.remainingFailures+'</div>').join('')+'<p class="muted" style="margin-top:6px">'+S.sanitizeText(res.message)+'</p>';
  };
  $('cmpCompliance').oninput=renderCompliance;
  $('siteSearch').oninput=renderSites;
  $('btnExportGeo').onclick=()=>{
    const blob=new Blob([Sites.toGeoJSON(activeSites)],{type:'application/geo+json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='DRISHTI-sites.geojson';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  };
  $('btnExportJson').onclick=()=>{
    const blob=new Blob([S.exportScenarioJSON(scenario)],{type:'application/json'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='DRISHTI-scenario.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  };
  $('btnImportJson').onclick=()=>{
    const inp=document.createElement('input');inp.type='file';inp.accept='application/json';
    inp.onchange=()=>{
      const f=inp.files?.[0];if(!f)return;
      f.text().then(txt=>{scenario=S.importScenarioJSON(txt);recompute(true);}).catch(err=>alert(err.message));
    };inp.click();
  };
  $('btnPrint').onclick=()=>window.print?.();
  $('modelStatus').textContent='Detector status: '+Vis.MODEL_STATUS.reason;
  $('mediaInput').onchange=e=>{
    const f=e.target.files?.[0];
    const check=Vis.validateMediaFile(f);
    $('mediaStatus').textContent=check.ok?'Loaded locally: '+check.name+' ('+Math.round(check.size/1024)+' KB, '+check.kind+'). Processed locally — no upload. Manual annotation ready.':check.error;
  };
  $('btnRunCalib').onclick=()=>{
    const pts=[
      {ix:120,iy:220,wx:-20,wy:0},
      {ix:520,iy:220,wx:0,wy:0},
      {ix:580,iy:320,wx:0,wy:7},
      {ix:60,iy:320,wx:-20,wy:7}
    ];
    const res=Vis.computeHomography(pts);
    $('calibResult').textContent=res.ok?'Sample 4-point planar homography solved. Residual: '+res.residualM.toFixed(4)+' m. '+res.note:res.error;
  };

  window.addEventListener('keydown',e=>{
    if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA') return;
    if(e.code==='Space'){e.preventDefault();$('btnPlay').click();}
    if(e.code==='ArrowRight') $('btnStepFwd').click();
    if(e.code==='ArrowLeft') $('btnStepBack').click();
    if(e.key==='f'||e.key==='F') $('btnJumpFirst').click();
  });

  // Check if launched from Audit with query params
  const qs=new URLSearchParams(window.location.search);
  if(qs.get('from')==='audit'){
    baseline=S.fromAuditParams({gap:qs.get('gap'),weather:qs.get('weather'),back:qs.get('back'),time:qs.get('time'),p85Speed:qs.get('p85')});
    scenario=S.clone(baseline);history.reset(scenario);
  }
  applyI18n();
  recompute(false);
})();
