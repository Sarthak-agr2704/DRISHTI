'use strict';
const $=id=>document.getElementById(id);
const params=[
  ['base','Current bus gap',2,40,1,8,'m'],
  ['test','Trial bus gap',2,40,1,18,'m'],
  ['limit','Trial speed cap',15,60,5,30,'km/h'],
  ['back','Pedestrian setback',0.5,2,0.1,1,'m'],
  ['time','Reaction time',1,4,0.1,2.5,'s']
];
const names=['Current stop','Move bus only','Move bus + cap speeds'];
const weatherKeys=['Day','Rain','Night','WetNight'];
const weatherLabels={Day:'Day',Rain:'Rain',Night:'Night',WetNight:'Rain + Night'};
let speeds=Kerb.sample,weather='Day',selected=0,results,raf,playing=false,snapshots=loadSnapshots();
const val=id=>+$(id).value, fmt=x=>x.toFixed(1)+' m';
function loadSnapshots(){
  try{return JSON.parse(localStorage.getItem('drishti_snapshots')||'[]').slice(0,8)}catch{return []}
}
function saveSnapshots(){
  try{localStorage.setItem('drishti_snapshots',JSON.stringify(snapshots))}catch{}
}
for(const [id,label,min,max,step,initial,unit] of params){
  $('controls').insertAdjacentHTML('beforeend','<div><label for="'+id+'">'+label+'<output id="'+id+'Out"></output></label><input id="'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+initial+'"></div>');
  $(id).oninput=()=>{if(id==='base')selected=0;if(id==='test'&&!selected)selected=1;if(id==='limit')selected=2;render()};
}
const weatherButtons=[...$('weather').children];
weatherButtons.forEach((b,i)=>{
  const key=weatherKeys[i]||b.textContent;
  b.onclick=()=>{weather=key;render()};
});
function run(gap,limit,cond=weather){
  return {...Kerb.evaluate(speeds,gap,val('back'),val('time'),cond,limit),gap};
}
function renderChart(s){
  const W=380,H=195,pl=40,pr=14,pt=16,pb=30,pw=W-pl-pr,ph=H-pt-pb;
  const maxS=Math.max(...s.runs.map(r=>r.speed),s.p85.speed,35)+5;
  const minS=Math.max(0,Math.min(...s.runs.map(r=>r.speed))-5);
  const maxD=Math.max(s.sight,...s.runs.map(r=>r.need),15)*1.12;
  const sx=v=>pl+(v-minS)/(Math.max(1,maxS-minS))*pw;
  const sy=d=>pt+ph-(d/maxD)*ph;
  const viewY=sy(s.sight);
  const dots=s.runs.map(r=>{
    const bad=r.margin<-1e-9, isP=r.id===s.p85.id;
    return '<circle cx="'+sx(r.speed).toFixed(1)+'" cy="'+sy(r.need).toFixed(1)+'" r="'+(isP?5.5:3.5)+'" fill="'+(bad?'#d45b34':'#14725c')+'" fill-opacity="'+(isP?1:.78)+'" stroke="'+(isP?'#103f38':'none')+'" stroke-width="1.5"><title>#'+r.id+': '+r.speed+' km/h → '+r.need.toFixed(1)+' m ('+(bad?'shortfall ':'margin ')+r.margin.toFixed(1)+' m)</title></circle>';
  }).join('');
  const curve=[];
  for(let i=0;i<=24;i++){
    const v=minS+(maxS-minS)*i/24;
    curve.push((i?'L':'M')+sx(v).toFixed(1)+' '+sy(v>0?Kerb.stop(v,val('time'),s.a):0).toFixed(1));
  }
  const yTicks=[0,maxD/2,maxD].map(d=>'<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+sy(d).toFixed(1)+'" y2="'+sy(d).toFixed(1)+'" stroke="#e4ebe5"/><text x="'+(pl-5)+'" y="'+(sy(d)+4).toFixed(1)+'" text-anchor="end" font-size="10" fill="#526d64">'+Math.round(d)+'</text>').join('');
  const xTicks=[minS,(minS+maxS)/2,maxS].map(v=>'<text x="'+sx(v).toFixed(1)+'" y="'+(H-10)+'" text-anchor="middle" font-size="10" fill="#526d64">'+Math.round(v)+'</text>').join('');
  $('chart').innerHTML='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Stopping distance versus available view">'+yTicks+'<path d="'+curve.join(' ')+'" fill="none" stroke="#8fa69d" stroke-width="1.5"/><line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+viewY.toFixed(1)+'" y2="'+viewY.toFixed(1)+'" stroke="#14725c" stroke-width="2" stroke-dasharray="5 3"/><text x="'+(W-pr)+'" y="'+Math.max(pt+10,viewY-4).toFixed(1)+'" text-anchor="end" font-size="10" font-weight="bold" fill="#14725c">View '+s.sight.toFixed(1)+' m</text>'+dots+xTicks+'<text x="'+(pl+pw/2)+'" y="'+(H-1)+'" text-anchor="middle" font-size="9" fill="#61756d">Speed (km/h)</text><text x="11" y="'+(pt+ph/2)+'" text-anchor="middle" font-size="9" fill="#61756d" transform="rotate(-90 11 '+(pt+ph/2)+')">Stop (m)</text></svg>';
  $('chartNote').textContent=s.count+' shortfall'+(s.count===1?'':'s');
}
function renderMatrix(){
  const head='<div class="mrow mhead"><span>Layout</span>'+weatherKeys.map(k=>'<span>'+weatherLabels[k].replace('Rain + Night','Wet night')+'</span>').join('')+'</div>';
  const body=[0,1,2].map(i=>{
    const gap=i===0?val('base'):val('test'), lim=i===2?val('limit'):Infinity;
    const cells=weatherKeys.map(k=>{
      const r=run(gap,lim,k), act=i===selected&&k===weather;
      const cls=r.count===0?'good':r.count===speeds.length?'bad':'warn';
      return '<button data-i="'+i+'" data-w="'+k+'" class="mcell '+cls+(act?' active':'')+'" aria-label="'+names[i]+' in '+weatherLabels[k]+': '+r.count+' of '+speeds.length+' shortfalls">'+r.count+'/'+speeds.length+'</button>';
    }).join('');
    return '<div class="mrow"><span>'+names[i].replace('Move bus + cap speeds','Move + cap')+'</span>'+cells+'</div>';
  }).join('');
  $('matrix').innerHTML=head+body;
  for(const el of $('matrix').children){
    for(const btn of el.children||[]){
      if(btn.onclick!==undefined||btn.tagName==='BUTTON'){
        btn.onclick=()=>{
          const m=btn.dataset;
          if(m){selected=+m.i;weather=m.w;render()}
        };
      }
    }
  }
}
function renderSnapshots(){
  if(!snapshots.length){
    $('snapshots').innerHTML='<p class="fine empty">No snapshots pinned yet. Pin a setup to compare sites or keep options side by side.</p>';
    return;
  }
  $('snapshots').innerHTML=snapshots.map((sn,i)=>{
    const w=weatherLabels[sn.weather]||sn.weather;
    return '<div class="snap"><button class="snap-load" data-idx="'+i+'"><b>'+sn.label+'</b><span>'+w+' · '+sn.base+'m / '+sn.test+'m · cap '+sn.limit+' km/h · '+sn.count+'/'+sn.n+' shortfalls</span></button><button class="snap-del" data-del="'+i+'" aria-label="Remove snapshot">×</button></div>';
  }).join('');
  if(typeof $('snapshots').querySelectorAll==='function'){
    $('snapshots').querySelectorAll('[data-idx]').forEach(b=>b.onclick=()=>{
      const sn=snapshots[+b.dataset.idx];if(!sn)return;
      $('base').value=sn.base;$('test').value=sn.test;$('limit').value=sn.limit;$('back').value=sn.back;$('time').value=sn.time;
      weather=sn.weather;selected=sn.selected;render();
    });
    $('snapshots').querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
      snapshots.splice(+b.dataset.del,1);saveSnapshots();renderSnapshots();
    });
  }
}
function render(){
  cancelAnimationFrame(raf); playing=false;$('play').textContent='▶  Replay approach';
  weatherButtons.forEach((b,i)=>{const active=weather===(weatherKeys[i]||b.textContent);b.classList.toggle('selected',active);b.setAttribute('aria-pressed',active)});
  for(const [id,,,,,,unit] of params) $(id+'Out').textContent=val(id)+' '+unit;
  $('origin').textContent=(speeds===Kerb.sample?'Synthetic':'Custom')+' speeds ('+speeds.length+')';
  results=[run(val('base')),run(val('test')),run(val('test'),val('limit'))];
  const s=results[selected],p=s.p85,wLabel=weatherLabels[weather]||weather;
  $('scenario').textContent=names[selected];
  $('condition').innerHTML='<b>'+wLabel+' assumptions</b><br>'+s.cap+' m visibility limit, '+s.a+' m/s² deceleration. '+(weather==='Day'?'Level road reference.':'Illustrative stress test only.');
  $('metrics').innerHTML=[
    ['Available view',fmt(s.sight)],
    ['Stopping distance',fmt(p.need)],
    ['Margin at '+p.speed+' km/h',(p.margin>0?'+':'')+fmt(p.margin),p.margin<0?'bad':'good'],
    ['Max safe speed',s.maxSafe.toFixed(1)+' km/h',s.maxSafe<p.speed?'bad':'good']
  ].map(([k,v,c])=>'<div>'+k+'<b class="'+(c||'')+'">'+v+'</b></div>').join('');
  if(s.threshold===null){
    $('conclusion').innerHTML='<span><b>Moving the bus alone cannot close the gap.</b> The visibility limit ('+s.cap+' m) is below the stopping distance ('+fmt(p.need)+').</span>';
  }else{
    const canApply=s.threshold<=40;
    $('conclusion').innerHTML='<span><b>'+fmt(s.threshold)+' bus gap</b> would match the stopping distance at the 85th percentile, rounded up to 0.1 m.'+(canApply?'':' (Exceeds 40 m slider limit.)')+'</span>'+(canApply?'<button id="applyGap" class="chip">Set trial gap to '+Math.ceil(s.threshold)+' m</button>':'');
    if(canApply&&$('applyGap')) $('applyGap').onclick=()=>{$('test').value=Math.min(40,Math.ceil(s.threshold));selected=1;render()};
  }
  $('rows').innerHTML=results.map((r,i)=>'<button aria-pressed="'+(i===selected)+'" class="row '+(i===selected?'selected':'')+'"><span>'+names[i]+'</span><span>'+r.gap+' m</span><span>'+r.p85.speed+' km/h</span><span class="score"><span class="track"><i style="width:'+100*r.count/speeds.length+'%"></i></span><b class="'+(r.count?'bad':'good')+'">'+r.count+' / '+speeds.length+'</b></span></button>').join('');
  [...$('rows').children].forEach((b,i)=>b.onclick=()=>{selected=i;render();$('rows').children[i].focus({preventScroll:true})});
  renderChart(s);
  renderMatrix();
  renderSnapshots();
  draw(s.sight);
}
function draw(distance){
 const ctx=$('road').getContext('2d');
 ctx.setTransform(2,0,0,2,0,0);
 drawRoad(ctx,results[selected],weather,val('back'),distance);
}
$('play').onclick=()=>{
  if(playing){render();return}
  playing=true;$('play').textContent='■  Stop replay';
  const s=results[selected],start=performance.now(),extra=Math.min(20,s.p85.speed/3.6*2);
  function tick(t){
    const f=Math.min(1,(t-start)/5500);
    draw(s.sight+extra*(1-f));
    if(f<1)raf=requestAnimationFrame(tick);else render();
  }
  raf=requestAnimationFrame(tick);
};
$('saveSnap').onclick=()=>{
  const s=results[selected];
  snapshots.unshift({
    label:names[selected],
    weather,selected,
    base:val('base'),test:val('test'),limit:val('limit'),back:val('back'),time:val('time'),
    count:s.count,n:speeds.length
  });
  snapshots=snapshots.slice(0,8);
  saveSnapshots();renderSnapshots();
};
if($('print')) $('print').onclick=()=>typeof window!=='undefined'&&window.print?.();
function show(html){$('body').innerHTML=html;$('popup').showModal()}
$('how').onclick=()=>show('<h2>How the audit works</h2><p>The bus gap runs from the bus nose to the crossing along the kerb. A waiting person stands b metres back from the lane. The driver travels 1.75 m inside the lane. The bus side sits on its edge.</p><p><b>Available view</b> is the smaller of the visibility limit and gap × (1.75 + b) / b. The diagram stretches the road width for clarity. Replay slows the approach and stops at first visibility.</p><p><b>Stopping distance</b> = v × reaction time + v² / (2 × deceleration), with v in m/s. <b>Max safe speed</b> inverts that formula for the current available view. The speed cap assumes every faster vehicle slows to that cap. The 85th percentile uses nearest rank.</p><p><b>Shortfalls</b> count speeds where stopping distance exceeds the view. Zero cannot certify safety. This model omits hills, other lanes, moving people, vehicle length and driver recognition. Rain, night and combined wet-night assumptions need local checks.</p>');
$('data').onclick=()=>{
  const st=Kerb.stats(speeds);
  const summary=st?'<p class="stats-line">Count: <b>'+st.count+'</b> · Min: <b>'+st.min+'</b> · Median: <b>'+st.median.toFixed(1)+'</b> · P85: <b>'+st.p85+'</b> · Max: <b>'+st.max+'</b> km/h</p>':'';
  show('<h2>Approach speeds</h2><p>Enter anonymous speeds in km/h, separated by spaces, commas or new lines. Each value represents one vehicle. Inputs stay in this tab.</p>'+summary+'<textarea id="paste" aria-label="Speeds"></textarea><p class="bad" id="err" role="alert"></p><button class="primary" id="apply">Apply speeds</button><button id="sample">Use synthetic sample</button>');
  $('paste').value=speeds.join(', ');
  $('apply').onclick=()=>{try{speeds=Kerb.parse($('paste').value);$('popup').close();render()}catch(e){$('err').textContent=e.message}};
  $('sample').onclick=()=>{speeds=Kerb.sample;$('popup').close();render()};
};
$('reset').onclick=()=>{for(const [id,,,,,v] of params)$(id).value=v;speeds=Kerb.sample;weather='Day';selected=0;render()};
$('export').onclick=()=>{
  const rows=['source,condition,layout,gap_m,setback_m,reaction_s,visibility_limit_m,decel_m_s2,assumed_cap_kmh,run,input_kmh,model_kmh,view_m,stop_m,margin_m,shortfall'];
  results.forEach((s,i)=>s.runs.forEach(r=>rows.push([speeds===Kerb.sample?'synthetic':'custom',weather,names[i],s.gap,val('back'),val('time'),s.cap,s.a,i===2?val('limit'):'none',r.id,r.input,r.speed,s.sight.toFixed(4),r.need.toFixed(4),r.margin.toFixed(4),+(r.margin< -1e-9)].join(','))));
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([rows.join('\r\n')],{type:'text/csv'}));a.download='DRISHTI-'+weather+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
render();document.fonts.ready.then(render);
