// Coordinates use different scales along and across the road. The line of sight
// intersects the road edge at the bus nose when distance = gap*(1.75+b)/b.
function drawRoad(ctx,s,weather,back,distance){
  const night=weather==='Night'||weather==='WetNight', wet=weather==='Rain'||weather==='WetNight';
  ctx.save();
  function rect(x,y,w,h,c,r=0){ctx.beginPath();ctx.fillStyle=c;ctx.roundRect(x,y,w,h,r);ctx.fill()}
  function line(x,y,x2,y2,c,w=2,d=[]){ctx.beginPath();ctx.strokeStyle=c;ctx.lineWidth=w;ctx.setLineDash(d);ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([])}
  function label(t,x,y,c,align='center',size=13){ctx.font='bold '+size+'px Inter, sans-serif';ctx.textAlign=align;ctx.fillStyle=c;ctx.fillText(t,x,y)}
  const end=797,edge=91,py=edge-back*20,cy=126;
  const maxD=Math.max(65,s.sight+20,s.gap+14,s.p85.need+12);
  const scale=700/maxD,x=d=>end-scale*d;
  const bus=x(s.gap),bw=11*scale,car=x(distance);
  const visible=distance<=s.sight+.00001,blocked=distance>s.geometry+.00001;
  const ink=night?'#e3efe6':'#143c34';
  rect(0,0,900,228,night?(wet?'#1c3234':'#243f3e'):wet?'#d2dfde':'#e7ebd8');
  for(let i=0;i<900;i+=40)line(i,39,i,90,night?'#2c4748':'#cdd6c4',1);
  rect(0,edge,900,137,night?(wet?'#101d28':'#162330'):'#36494a');
  line(0,91,900,91,'#f3ecd5',2);line(0,161,900,161,'#aebcb7',2,[26,20]);
  for(let i=0;i<5;i++)rect(end-12,98+i*18,24,9,'#d7ddcf');
  // Subtle occluded sight-line wedge from bus corner when driver is blocked
  const occX=x(s.geometry);
  if(occX<end){
    ctx.beginPath();
    ctx.moveTo(bus,edge);
    ctx.lineTo(Math.max(0,occX),cy);
    ctx.lineTo(0,cy);
    ctx.lineTo(0,edge);
    ctx.closePath();
    ctx.fillStyle=night?'rgba(233,80,44,0.12)':'rgba(233,80,44,0.10)';
    ctx.fill();
  }
  line(bus,25,end,25,ink,1.3);for(let xx of [bus,end])line(xx,20,xx,31,ink,1.4);
  const middle=(end+bus)/2,tx=(end-bus<120?bus-62:middle);
  rect(tx-53,12,106,24,night?(wet?'#1c3234':'#243f3e'):wet?'#d2dfde':'#e7ebd8',5);
  label(s.gap+' m gap',tx,29,ink);
  label('BUS BAY',20,28,ink,'left',12);
  rect(bus-bw,41,bw,50,'#f9b83c',Math.min(7,bw*.25));rect(bus-bw+3,45,bw-6,42,'#ffe097',4);
  rect(bus-bw*.20,46,bw*.15,40,'#193f3b',2);
  for(let j=0;j<4;j++){rect(bus-bw*(.94-j*.18),43,bw*.14,5,'#45625e',1);rect(bus-bw*(.94-j*.18),84,bw*.14,5,'#45625e',1)}
  if(bw>50) label('BUS',bus-bw*.57,71,'#664215');
  const color=visible?'#75f5bd':'#ff8967';
  line(car,cy,end,py,visible?'#13a677':'#e9502c',3,visible?[]:[8,5]);
  rect(end-10,py-10,20,20,'#fc6335',10);rect(end-6,py-6,12,12,'#542d25',6);
  label('Waiting',815,py-1,ink,'left',12);label('person',815,py+14,ink,'left',12);
  rect(car-31,cy-15,56,30,'#fffdf0',8);rect(car-22,cy-12,35,24,'#648184',5);rect(car-16,cy-12,21,24,'#f2f1e4',3);
  for(let yy of [cy-11,cy+6])rect(car+21,yy,5,6,'#ffce57',2);
  rect(car-4,cy-4,8,8,'#ffb721',4);
  // Available view bar (green) and p85 stopping distance bar (orange if shortfall)
  const marker=x(s.sight),stopX=Math.max(20,x(s.p85.need));
  const shortfall=s.p85.need>s.sight+1e-9;
  line(marker,149,marker,185,'#a1dfbd',2,[4,4]);line(marker,180,end,180,'#92e6b8',3);line(end,174,end,186,'#92e6b8');
  if(shortfall){
    line(stopX,170,marker,170,'#ff8967',3,[5,3]);line(stopX,165,stopX,175,'#ff8967',2);
  }
  label(visible?'In view':blocked?'Bus blocks view':'Beyond visibility limit',21,205,color,'left',15);
  label(distance.toFixed(1)+' m to crossing',876,205,'#ffffff','right',14);
  label('85th percentile speed   '+s.p85.speed+' km/h  ·  Stop '+s.p85.need.toFixed(1)+' m',450,205,'#cedad5','center',12);ctx.restore();
}
if(typeof module!=='undefined') module.exports=drawRoad;
