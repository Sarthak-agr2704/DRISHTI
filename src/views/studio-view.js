/* DRISHTI 3.0 Synchronised Overhead & 3D Perspective Renderer
 * Pure Canvas 2D + software 3D perspective projection (zero WebGL / CDN requirements).
 * Works smoothly on every laptop even offline without GPU drivers.
 */
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports) module.exports=factory();
  else root.DrishtiView=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';

  function drawOverhead(ctx,W,H,scenario,frame,sim,opts={}){
    const wPreset=(globalThis.DrishtiScenario?.WEATHER_PRESETS||{})[scenario.weather]||{ambient:'#e7ebd8',road:'#36494a'};
    const night=scenario.weather==='Night'||scenario.weather==='WetNight';
    const xMin=scenario.road.startX, xMax=scenario.road.endX;
    const yMin=-5.5, yMax=9.5;
    const sx=x=>((x-xMin)/(xMax-xMin))*W;
    const sy=y=>((y-yMin)/(yMax-yMin))*H;
    const sw=m=>(m/(xMax-xMin))*W;
    const sh=m=>(m/(yMax-yMin))*H;

    ctx.save();
    // Background / pavement
    ctx.fillStyle=wPreset.ambient;
    ctx.fillRect(0,0,W,H);

    // Road asphalt (y=0 to y=2*laneWidth)
    const lw=scenario.road.laneWidth||3.5;
    const roadTop=sy(0), roadBot=sy(lw*2);
    ctx.fillStyle=wPreset.road;
    ctx.fillRect(0,roadTop,W,roadBot-roadTop);

    // Refuge island if present
    if(scenario.road.hasRefuge){
      const rx=sx(scenario.road.crossing.x-1.2);
      ctx.fillStyle='#dce4d8';
      ctx.fillRect(rx,sy(lw-0.5),sw(2.4),sh(1.0));
      ctx.strokeStyle='#14725c';ctx.lineWidth=1.5;
      ctx.strokeRect(rx,sy(lw-0.5),sw(2.4),sh(1.0));
    }

    // Lane edge and centreline
    ctx.strokeStyle='#f3ecd5';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(0,roadTop);ctx.lineTo(W,roadTop);ctx.moveTo(0,roadBot);ctx.lineTo(W,roadBot);ctx.stroke();
    ctx.strokeStyle='#aebcb7';ctx.setLineDash([14,10]);
    ctx.beginPath();ctx.moveTo(0,sy(lw));ctx.lineTo(W,sy(lw));ctx.stroke();
    ctx.setLineDash([]);

    // Speed hump if present
    if(scenario.road.speedHump&&scenario.road.speedHump.present){
      const hx=sx(scenario.road.speedHump.x);
      ctx.fillStyle='#f4b93c';
      ctx.fillRect(hx-6,roadTop+2,12,roadBot-roadTop-4);
      ctx.fillStyle='#103b35';ctx.font='bold 9px Inter,sans-serif';ctx.textAlign='center';
      ctx.fillText('HUMP',hx,roadTop-5);
    }

    // Zebra crossing
    const cx=sx(scenario.road.crossing.x), cw=sw(scenario.road.crossing.width||3.0);
    ctx.fillStyle=night?'#c8d4cf':'#f0f2ea';
    for(let y=0.25;y<lw*2-0.2;y+=0.9){
      ctx.fillRect(cx-cw/2,sy(y),cw,sh(0.45));
    }

    // Spatial risk heatmap overlay (if enabled)
    if(opts.showHeatmap && sim.heatmap){
      const hm=sim.heatmap;
      const metric=opts.heatMetric||'hiddenS';
      const maxVal=opts.heatMax||Math.max(0.5,...hm.cells.map(c=>{
        if(metric==='blocked') return c.samples?c.blockedSamples/c.samples:0;
        if(metric==='negMargin') return c.negMarginMax;
        if(metric==='conflicts') return c.conflicts;
        return c.hiddenS;
      }));
      for(const c of hm.cells){
        const v=metric==='blocked'?(c.samples?c.blockedSamples/c.samples:0):metric==='negMargin'?c.negMarginMax:metric==='conflicts'?c.conflicts:c.hiddenS;
        if(v<=0) continue;
        const ratio=Math.min(1,v/maxVal);
        ctx.fillStyle=ratio>0.66?'rgba(195,55,34,0.48)':ratio>0.33?'rgba(235,145,25,0.42)':'rgba(20,130,100,0.30)';
        ctx.fillRect(sx(c.x),sy(c.y),sw(hm.cellSize),sh(hm.cellSize));
      }
    }

    // Obstacles
    for(const o of scenario.obstacles){
      const ox=sx(o.x-o.length/2), oy=sy(o.y-o.width/2);
      const ow=sw(o.length), oh=sh(o.width);
      ctx.fillStyle=o.type==='bus'?'#f9b83c':o.type==='tree'?'#4e7a56':o.type==='auto'?'#4ba386':'#7b8b87';
      ctx.beginPath();ctx.roundRect(ox,oy,Math.max(6,ow),Math.max(5,oh),4);ctx.fill();
      ctx.strokeStyle='#103b35';ctx.lineWidth=1.2;ctx.stroke();
      if(ow>28){
        ctx.fillStyle=o.type==='bus'?'#4a3008':'#fff';
        ctx.font='bold 10px Inter,sans-serif';ctx.textAlign='center';
        ctx.fillText(o.type.toUpperCase(),sx(o.x),sy(o.y)+3);
      }
    }

    // Sightline ray from selected actor to first pedestrian
    const selActor=scenario.actors.find(a=>a.id===opts.observerId)||scenario.actors[0];
    const selPed=scenario.pedestrians[0];
    if(selActor&&selPed&&frame){
      const st=frame.actorStates[selActor.id];
      const ps=frame.pedStates[selPed.id];
      const vis=frame.visStates[selActor.id+'__'+selPed.id];
      if(st&&ps&&vis){
        const isVis=vis.status==='visible'||vis.status==='partial';
        ctx.strokeStyle=isVis?'#13a677':'#e9502c';
        ctx.lineWidth=2.4;
        ctx.setLineDash(isVis?[]:[6,4]);
        ctx.beginPath();
        ctx.moveTo(sx(st.frontX-st.dir*(selActor.eyeFrontOffset||1.9)),sy(st.y));
        ctx.lineTo(sx(ps.x),sy(ps.y));
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // Moving actors
    for(const a of scenario.actors){
      const st=frame?.actorStates[a.id];if(!st) continue;
      const ax=sx(st.x-a.length/2), ay=sy(st.y-a.width/2);
      const aw=sw(a.length), ah=sh(a.width);
      // Headlamp cone at night
      if(night){
        const grad=ctx.createLinearGradient(sx(st.frontX),sy(st.y),sx(st.frontX+st.dir*18),sy(st.y));
        grad.addColorStop(0,'rgba(255,235,160,0.38)');
        grad.addColorStop(1,'rgba(255,235,160,0)');
        ctx.fillStyle=grad;
        ctx.beginPath();
        ctx.moveTo(sx(st.frontX),sy(st.y-a.width/3));
        ctx.lineTo(sx(st.frontX+st.dir*18),sy(st.y-2.6));
        ctx.lineTo(sx(st.frontX+st.dir*18),sy(st.y+2.6));
        ctx.lineTo(sx(st.frontX),sy(st.y+a.width/3));
        ctx.closePath();ctx.fill();
      }
      ctx.fillStyle=a.type==='motorcycle'?'#ff8f3c':a.type==='bus'?'#f9b83c':'#f4f7f5';
      ctx.beginPath();ctx.roundRect(ax,ay,Math.max(8,aw),Math.max(6,ah),3);ctx.fill();
      ctx.strokeStyle='#103b35';ctx.lineWidth=1.5;ctx.stroke();
      // Direction nose indicator
      ctx.fillStyle='#103b35';
      ctx.fillRect(st.dir>0?ax+aw-4:ax,ay+2,4,Math.max(2,ah-4));
    }

    // Pedestrians (dashed ghost ring when hidden from observer)
    for(const p of scenario.pedestrians){
      const ps=frame?.pedStates[p.id];if(!ps) continue;
      const vis=selActor?frame.visStates[selActor.id+'__'+p.id]:null;
      const hidden=vis&&(vis.status==='hidden-geometry'||vis.status==='beyond-range'||vis.status==='outside-fov');
      const px=sx(ps.x), py=sy(ps.y);
      ctx.beginPath();
      ctx.arc(px,py,hidden?8:6,0,Math.PI*2);
      if(hidden){
        ctx.fillStyle='rgba(233,80,44,0.28)';ctx.fill();
        ctx.strokeStyle='#e9502c';ctx.lineWidth=2;ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);
      }else{
        ctx.fillStyle='#14725c';ctx.fill();
        ctx.strokeStyle='#ffffff';ctx.lineWidth=1.5;ctx.stroke();
      }
    }

    // Legend bar
    ctx.fillStyle=night?'rgba(16,35,48,0.82)':'rgba(255,255,255,0.86)';
    ctx.fillRect(8,8,290,22);
    ctx.fillStyle=night?'#e3efe6':'#103b35';
    ctx.font='bold 10px Inter,sans-serif';ctx.textAlign='left';
    ctx.fillText('OVERHEAD (METRIC)  ·  LHT  ·  t = '+(frame?.t||0).toFixed(2)+' s',14,22);
    ctx.restore();
  }

  // Software 3D perspective camera (Driver/Rider eye view or Pedestrian view)
  function drawPerspective(ctx,W,H,scenario,frame,opts={}){
    const night=scenario.weather==='Night'||scenario.weather==='WetNight';
    const wet=scenario.weather==='Rain'||scenario.weather==='WetNight';
    const mode=opts.cameraMode||'driver'; // 'driver' | 'ped'
    const xray=Boolean(opts.xray);

    let cam={x:-40,y:1.75,z:1.2,yaw:0,fovDeg:95,label:'Driver view'};
    let selfId=null;
    if(mode==='ped'){
      const p=scenario.pedestrians[0];
      const ps=p&&frame?frame.pedStates[p.id]:{x:0,y:-1};
      const lookYaw=opts.pedLook==='left'?Math.PI:opts.pedLook==='right'?0:Math.PI/2;
      cam={x:ps.x,y:ps.y,z:p?.eyeHeight||1.55,yaw:lookYaw,fovDeg:96,label:'Pedestrian ('+(opts.pedLook||'forward')+')'};
    }else{
      const a=scenario.actors.find(x=>x.id===opts.observerId)||scenario.actors[0];
      const st=a&&frame?frame.actorStates[a.id]:null;
      if(a&&st){
        selfId=a.id;
        cam={
          x:st.frontX-st.dir*(a.eyeFrontOffset||1.9),
          y:st.y+(a.lateralOffset||0)*st.dir,
          z:a.eyeHeight||1.2,
          yaw:st.dir>0?0:Math.PI,
          fovDeg:a.fovDeg||100,
          label:a.label
        };
      }
    }

    const f=(W/2)/Math.tan((cam.fovDeg*Math.PI/180)/2);
    const cosY=Math.cos(-cam.yaw), sinY=Math.sin(-cam.yaw);
    function toCam(wx,wy,wz){
      const dx=wx-cam.x, dy=wy-cam.y, dz=wz-cam.z;
      const forward=dx*cosY-dy*sinY;
      const right=dx*sinY+dy*cosY;
      return {forward,right,up:dz};
    }
    function proj(p){
      if(p.forward<=0.25) return null;
      return {x:W/2+(p.right/p.forward)*f,y:H/2-(p.up/p.forward)*f,d:p.forward};
    }

    ctx.save();
    // Sky
    const sky=ctx.createLinearGradient(0,0,0,H*0.5);
    if(night){sky.addColorStop(0,'#091722');sky.addColorStop(1,'#1e3a42');}
    else if(wet){sky.addColorStop(0,'#8ea3a6');sky.addColorStop(1,'#c7d4d2');}
    else{sky.addColorStop(0,'#7bb0c9');sky.addColorStop(1,'#e2eee8');}
    ctx.fillStyle=sky;ctx.fillRect(0,0,W,H*0.52);

    // Ground & road plane
    ctx.fillStyle=night?'#192829':'#b9c4aa';
    ctx.fillRect(0,H*0.5,W,H*0.5);

    const lw=scenario.road.laneWidth||3.5;
    // Draw road quad slices for perspective foreshortening
    function drawGroundStrip(y0,y1,color){
      const pts=[];
      for(let i=-70;i<=40;i+=5){pts.push([i,y0]);}
      const left=[],right=[];
      for(const [x,y] of pts){
        const p0=proj(toCam(x,y0,0)), p1=proj(toCam(x,y1,0));
        if(p0&&p1){left.push(p0);right.push(p1);}
      }
      if(left.length<2) return;
      ctx.fillStyle=color;
      ctx.beginPath();
      ctx.moveTo(left[0].x,left[0].y);
      for(const p of left) ctx.lineTo(p.x,p.y);
      for(let i=right.length-1;i>=0;i--) ctx.lineTo(right[i].x,right[i].y);
      ctx.closePath();ctx.fill();
    }
    drawGroundStrip(0,lw*2,night?'#182530':'#36494a');
    // Zebra stripes
    const cx0=scenario.road.crossing.x-(scenario.road.crossing.width||3)/2;
    const cx1=scenario.road.crossing.x+(scenario.road.crossing.width||3)/2;
    for(let y=0.25;y<lw*2-0.3;y+=0.9){
      const cPts=[proj(toCam(cx0,y,0.01)),proj(toCam(cx1,y,0.01)),proj(toCam(cx1,y+0.45,0.01)),proj(toCam(cx0,y+0.45,0.01))];
      if(cPts.every(Boolean)){
        ctx.fillStyle=night?'rgba(210,220,215,0.7)':'rgba(245,245,235,0.92)';
        ctx.beginPath();ctx.moveTo(cPts[0].x,cPts[0].y);
        for(let k=1;k<4;k++) ctx.lineTo(cPts[k].x,cPts[k].y);
        ctx.closePath();ctx.fill();
      }
    }

    // Collect drawable 3D boxes sorted back-to-front (painter's algorithm)
    const drawables=[];
    for(const o of scenario.obstacles){
      const c=toCam(o.x,o.y,o.height/2);
      if(c.forward>0.4) drawables.push({dist:c.forward,kind:'box',item:o,color:o.type==='bus'?'#f4b233':o.type==='tree'?'#4e7a56':o.type==='auto'?'#48a384':'#7e8f8a',label:o.type.toUpperCase()});
    }
    for(const a of scenario.actors){
      if(a.id===selfId) continue;
      const st=frame?.actorStates[a.id];if(!st) continue;
      const c=toCam(st.x,st.y,a.height/2);
      if(c.forward>0.4) drawables.push({dist:c.forward,kind:'box',item:{x:st.x,y:st.y,z:0,length:a.length,width:a.width,height:a.height},color:a.type==='motorcycle'?'#ff8f3c':'#f2f5f0',label:a.type.toUpperCase()});
    }
    for(const p of scenario.pedestrians){
      const ps=frame?.pedStates[p.id];if(!ps) continue;
      const c=toCam(ps.x,ps.y,(p.height||1.65)/2);
      if(c.forward>0.4) drawables.push({dist:c.forward,kind:'ped',x:ps.x,y:ps.y,h:p.height||1.65,w:p.width||0.55});
    }
    drawables.sort((a,b)=>b.dist-a.dist);

    function drawBox3D(b,fill,alpha=1){
      const hx=b.length/2, hy=b.width/2, z0=b.z||0, z1=z0+b.height;
      const verts=[
        [b.x-hx,b.y-hy,z0],[b.x+hx,b.y-hy,z0],[b.x+hx,b.y+hy,z0],[b.x-hx,b.y+hy,z0],
        [b.x-hx,b.y-hy,z1],[b.x+hx,b.y-hy,z1],[b.x+hx,b.y+hy,z1],[b.x-hx,b.y+hy,z1]
      ].map(v=>proj(toCam(v[0],v[1],v[2])));
      if(verts.some(v=>!v)) return;
      const faces=[[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7]];
      ctx.save();ctx.globalAlpha=alpha;
      for(let fi=0;fi<faces.length;fi++){
        const fIdx=faces[fi];
        ctx.fillStyle=fi===4?'#ffe097':fill;
        if(fill!=='#f4b233'&&fi===4) ctx.fillStyle='#ffffff33';
        ctx.beginPath();ctx.moveTo(verts[fIdx[0]].x,verts[fIdx[0]].y);
        for(let k=1;k<4;k++) ctx.lineTo(verts[fIdx[k]].x,verts[fIdx[k]].y);
        ctx.closePath();ctx.fill();
        ctx.strokeStyle='#103b35';ctx.lineWidth=1;ctx.stroke();
      }
      ctx.restore();
    }

    function drawPed3D(d,overlay=false){
      const base=proj(toCam(d.x,d.y,0)), top=proj(toCam(d.x,d.y,d.h));
      if(!base||!top) return;
      const ph=Math.max(8,base.y-top.y), pw=Math.max(4,ph*0.32);
      ctx.save();
      if(overlay){ctx.strokeStyle='#ff6b45';ctx.lineWidth=2;ctx.setLineDash([4,3]);ctx.strokeRect(base.x-pw/2,top.y,pw,ph);ctx.restore();return;}
      ctx.fillStyle='#e9502c';ctx.fillRect(base.x-pw/2,top.y+ph*0.26,pw,ph*0.74);
      ctx.fillStyle='#f3c8a4';ctx.beginPath();ctx.arc(base.x,top.y+ph*0.14,pw*0.42,0,Math.PI*2);ctx.fill();
      ctx.restore();
    }

    for(const d of drawables){
      if(d.kind==='box') drawBox3D(d.item,d.color,1);
      else drawPed3D(d,false);
    }
    // Optional labelled X-ray analysis overlay
    if(xray){
      for(const d of drawables){if(d.kind==='ped') drawPed3D(d,true);}
      ctx.fillStyle='rgba(233,80,44,0.88)';ctx.fillRect(W-176,8,168,22);
      ctx.fillStyle='#fff';ctx.font='bold 10px Inter,sans-serif';ctx.textAlign='center';
      ctx.fillText('ANALYSIS OVERLAY (X-RAY)',W-92,22);
    }

    // Night visibility ceiling veil
    if(night){
      ctx.fillStyle='rgba(8,20,28,0.28)';ctx.fillRect(0,0,W,H);
    }

    // HUD overlay
    ctx.fillStyle='rgba(16,59,53,0.86)';ctx.fillRect(8,8,Math.min(310,W-190),22);
    ctx.fillStyle='#ffd16e';ctx.font='bold 10px Inter,sans-serif';ctx.textAlign='left';
    ctx.fillText(cam.label.toUpperCase()+'  ·  EYE '+cam.z.toFixed(2)+' m',14,22);
    ctx.restore();
  }

  return {drawOverhead,drawPerspective};
});
