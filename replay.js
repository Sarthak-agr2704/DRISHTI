// Both the in-app guided replay and the video export call this function.
// The timeline only selects inputs. The audit model computes all results.
function replay(ctx,t,K,road){
 const dark='#103b35',green='#126959',muted='#546b64',orange='#b13d1b';
 const events=[
 [0,'A passenger waits to cross in front of a stopped bus. Watch the driver’s view.'],
 [7,'The bus hides the passenger until the car is only 22 metres from the crossing.'],
 [14,'At 46 km/h, the model needs 56 metres to react and stop. That leaves a 34 m shortfall.'],
 [21,'We test the same 20 speeds with the bus 10 metres farther from the crossing.'],
 [28,'The passenger comes into view earlier. Seven approaches still fall short.'],
 [35,'Now assume every vehicle travels at 30 km/h or less. The stopping distance falls.'],
 [42,'All 20 now fit the model in daylight. A posted sign alone cannot guarantee those speeds.'],
 [49,'In the rain scenario, weaker braking raises the number of shortfalls for the bus move alone.'],
 [56,'At night, try a 25 m visibility limit. Even the slower vehicles need more distance.'],
 [63,'Moving the bus farther cannot fix this limit. The engineer needs to check visibility on site.'],
 [70,'A pilot would compare these estimates with measured sight distances at three stops.'],
 [77,'Then count sudden braking events per 100 crossings. The simulation cannot prove fewer injuries.']
 ];
 const idx=events.findLastIndex(e=>t>=e[0]),weather=t<49?'Day':t<56?'Rain':t<70?'Night':'Day';
 const sel=t<21?0:t<35||(t>=49&&t<56)?1:2,gap=t<63?18:t<70?18+Math.round(12*Math.min(1,(t-63)/3)):18;
 const trial=gap,rows=[[8,Infinity],[trial,Infinity],[trial,30]].map(([g,l])=>({...K.evaluate(K.sample,g,1,2.5,weather,l),gap:g}));
 const s=rows[sel],p=s.p85, names=['Current stop','Bus moved','Bus moved + 30 km/h cap'];
 const box=(x,y,w,h,c,r=0)=>{ctx.fillStyle=c;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()};
 function txt(text,x,y,size=20,color=dark,bold=true,align='left',max=1400){
   ctx.font=(bold?'bold ':'')+size+'px Inter';ctx.fillStyle=color;ctx.textAlign=align;
   if(ctx.measureText(text).width>max)ctx.font=(bold?'bold ':'')+Math.floor(size*max/ctx.measureText(text).width)+'px Inter';
   ctx.fillText(text,x,y)
 }
 box(0,0,1440,810,'#f6f6ef');box(0,0,1440,74,dark);
 txt('DRISHTI',44,49,34,'#ffcf71');txt('Bus stop visibility audit',260,46,23,'white',false);
 txt('TEAM NIRVANA     /     SYNTHETIC DATA',1395,45,16,'#d4e9dd',true,'right');
 txt(names[sel],44,133,33);txt('Slow replay at the 85th percentile speed',44,166,18,muted,false);
 ['Day','Rain','Night'].forEach((w,i)=>{box(1034+i*123,104,112,46,w===weather?dark:'#e2e9df',9);txt(w,1090+i*123,134,20,w===weather?'white':dark,true,'center')});
 let elapsed=t-[0,21,35,49,56,63,70].filter(n=>t>=n).at(-1);
 const distance=s.sight+Math.max(0,1-elapsed/6)*Math.min(20,p.speed/3.6*2);
 ctx.save();ctx.translate(44,190);ctx.scale(1.12,1.12);road(ctx,s,weather,1,distance);ctx.restore();
 box(1072,190,324,256,'white',12);
 [['Available view',s.sight],['Stopping distance',p.need],['Stopping margin',p.margin]].forEach(([label,n],i)=>{
   txt(label,1098,222+i*81,18,muted,false);txt((i===2&&n>0?'+':'')+n.toFixed(1)+' m',1098,261+i*81,34,i===2?(n<0?orange:green):dark);
 });
 txt('Layout',48,490,18,muted);txt('Bus gap',564,490,18,muted,true,'right');txt('85th percentile',837,490,18,muted,true,'right');txt('Stopping shortfalls',1372,490,18,muted,true,'right');
 rows.forEach((r,i)=>{
   const y=504+54*i;
   box(44,y,1352,50,sel===i?'#daede1':'#ffffff',6);
   if(sel===i)box(44,y,6,50,green);
   txt(names[i],68,y+33,21,dark,sel===i);txt(r.gap+' m',564,y+33,21,dark,true,'right');txt(r.p85.speed+' km/h',837,y+33,21,dark,true,'right');
   box(957,y+19,270,13,'#d4dfd9',5);
   if(r.count)box(957,y+19,270*r.count/K.sample.length,13,'#d26036',5);
   txt(r.count+' / '+K.sample.length,1372,y+33,22,r.count?orange:green,true,'right');
 });
 txt('Visibility limit  '+s.cap+' m      /      Deceleration  '+s.a+' m/s²      /      Reaction  2.5 s      /      Setback  1 m',48,699,17,muted,false);
 txt('Screening model only',1392,699,17,muted,true,'right');
 box(0,720,1440,90,dark);txt(events[idx][1],720,773,26,'white',true,'center',1350);
 box(0,804,1440*t/84,6,'#ffc457');
}
if(typeof module!=='undefined') module.exports=replay;
