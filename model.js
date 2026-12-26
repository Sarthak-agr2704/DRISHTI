/* DRISHTI: SI units internally. The geometry describes one side of a level road. */
'use strict';
const Kerb = (()=>{
  const sample = [28,30,32,33,34,35,36,38,39,40,40,41,42,43,44,45,46,48,50,55];
  const conditions = {
    Day:{a:3.4,cap:150}, Rain:{a:2.5,cap:60}, Night:{a:3.4,cap:25}, WetNight:{a:2.5,cap:25}
  };
  function parse(text) {
    const list = text.trim().split(/[\s,]+/);
    if(list.length<1 || list.length>5000 || list.some(x=>!/^\d+(\.\d+)?$/.test(x)||+x<5||+x>120))
      throw Error('Enter 1 to 5,000 speeds between 5 and 120 km/h. Use commas, spaces or new lines.');
    return list.map(Number);
  }
  function stop(kmh,t,a){
    if(![kmh,t,a].every(n=>Number.isFinite(n)&&n>0)) throw Error('Invalid braking inputs');
    const v=kmh/3.6;
    return v*t+v*v/(2*a);
  }
  function maxSafeSpeed(sight,t,a){
    if(![sight,t,a].every(n=>Number.isFinite(n)&&n>0)) return 0;
    const at=a*t;
    return (-at+Math.sqrt(at*at+2*a*sight))*3.6;
  }
  function stats(speeds){
    const s=[...speeds].sort((x,y)=>x-y), n=s.length;
    if(!n) return null;
    const mid=Math.floor(n/2);
    return {
      count:n,
      min:s[0],
      max:s[n-1],
      median:n%2?s[mid]:(s[mid-1]+s[mid])/2,
      p85:s[Math.ceil(.85*n)-1],
      mean:s.reduce((acc,v)=>acc+v,0)/n
    };
  }
  function evaluate(speeds,gap,setback,time,condition,limit=Infinity,offset=1.75){
    if(!speeds.length||!conditions[condition]||![gap,setback,time,offset].every(n=>Number.isFinite(n)&&n>0)||!(limit>0)) throw Error('Invalid scenario');
    const {cap,a}=conditions[condition], ratio=(offset+setback)/setback;
    const geometry=gap*ratio, sight=Math.min(geometry,cap);
    const runs=speeds.map((input,i)=>{
      const speed=Math.min(input,limit), need=stop(speed,time,a);
      return {id:i+1,input,speed,need,margin:sight-need};
    });
    const p85=[...runs].sort((x,y)=>x.speed-y.speed)[Math.ceil(.85*runs.length)-1];
    return {runs,p85,sight,geometry,count:runs.filter(r=>r.margin< -1e-9).length,
      threshold:p85.need>cap?null:Math.ceil(10*p85.need/ratio)/10,
      maxSafe:maxSafeSpeed(sight,time,a),cap,a,offset};
  }
  function bounds(speeds,gap,setback,time,condition,limit=Infinity,compliance=1,offset=1.75){
    if(!(compliance>=0&&compliance<=1)) throw Error('Compliance must be between 0 and 1');
    const base=evaluate(speeds,gap,setback,time,condition,Infinity,offset);
    const capped=evaluate(speeds,gap,setback,time,condition,limit,offset);
    let N=0,F=0;
    for(let i=0;i<speeds.length;i++){
      if(speeds[i]>limit+1e-9){
        N++;
        const baseShort=base.runs[i].margin<-1e-9;
        const capShort=capped.runs[i].margin<-1e-9;
        if(baseShort&&!capShort) F++;
      }
    }
    const K=Math.round(N*compliance), B=base.count;
    return {
      nAboveCap:N,
      nComply:K,
      baselineShortfalls:B,
      fixedByCap:F,
      lower:B-Math.min(K,F),
      upper:B-Math.max(0,K-(N-F)),
      compliance,
      sight:base.sight,
      cap:base.cap
    };
  }
  function grid(speeds,setback,time,condition,gaps=[8,12,16,20,24],caps=[Infinity,50,40,30,20],offset=1.75){
    const cells=[];
    for(const gap of gaps){
      for(const limit of caps){
        const r=evaluate(speeds,gap,setback,time,condition,limit,offset);
        cells.push({gap,limit,count:r.count,total:speeds.length,sight:r.sight,p85Margin:r.p85.margin,p85Speed:r.p85.speed});
      }
    }
    return {gaps,caps,cells,condition};
  }
  function example(){
    return [
      {site_id:'SYN-01',source:'synthetic',condition:'Day',gap_m:8,setback_m:1,offset_m:1.75,observed_view_m:18,predicted_view_m:22},
      {site_id:'SYN-02',source:'synthetic',condition:'Day',gap_m:10,setback_m:1,offset_m:1.75,observed_view_m:25.5,predicted_view_m:27.5},
      {site_id:'SYN-03',source:'synthetic',condition:'Day',gap_m:12,setback_m:1,offset_m:1.75,observed_view_m:31,predicted_view_m:33},
      {site_id:'SYN-04',source:'synthetic',condition:'Day',gap_m:15,setback_m:1,offset_m:1.75,observed_view_m:39.75,predicted_view_m:41.25},
      {site_id:'SYN-05',source:'synthetic',condition:'Day',gap_m:18,setback_m:1,offset_m:1.75,observed_view_m:51,predicted_view_m:49.5}
    ];
  }
  function validate(rows){
    if(!Array.isArray(rows)||!rows.length) throw Error('No field-check rows supplied');
    let absSum=0,overestimates=0,maxOverestimate=0;
    const checked=rows.map((r,i)=>{
      const obs=Number(r.observed_view_m), pred=Number(r.predicted_view_m);
      if(!Number.isFinite(obs)||!Number.isFinite(pred)||obs<0||pred<0) throw Error('Invalid distance in row '+(i+1));
      const err=pred-obs;
      absSum+=Math.abs(err);
      if(err>1e-9){overestimates++;if(err>maxOverestimate)maxOverestimate=err;}
      return {...r,error_m:err,overestimate:err>1e-9};
    });
    return {count:checked.length,mae:absSum/checked.length,overestimates,maxOverestimate,rows:checked};
  }
  return {sample,conditions,parse,evaluate,stop,maxSafeSpeed,stats,bounds,grid,example,validate};
})();
if(typeof module!=='undefined') module.exports=Kerb;
