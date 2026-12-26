/* DRISHTI 3.0 Municipal Sites, Offline Coordinate Grid & GeoJSON Export
 * Separates synthetic sample sites from real field observations.
 */
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports) module.exports=factory();
  else root.DrishtiSites=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';

  const SYNTHETIC_SITES=[
    {
      id:'SYN-OD-01',name:'Bhubaneswar Outskirts School Stop (Synthetic)',district:'Khordha (Sample)',
      lat:20.2961,lon:85.8245,source:'synthetic',lastSurveyDate:null,
      evidenceQuality:'synthetic-only',observedEvents:null,simulatedShortfalls:20,
      proposedCostINR:45000,status:'Needs engineering review',nextInspection:'Pending pilot approval',
      rationale:'Baseline 8 m bus gap yields 22 m view vs ~56 m stopping distance at p85 (46 km/h).'
    },
    {
      id:'SYN-OD-02',name:'Rural High School Crossing (Synthetic)',district:'Cuttack (Sample)',
      lat:20.4625,lon:85.8828,source:'synthetic',lastSurveyDate:null,
      evidenceQuality:'synthetic-only',observedEvents:null,simulatedShortfalls:12,
      proposedCostINR:65000,status:'Needs engineering review',nextInspection:'Pending site visit',
      rationale:'Dismissal group crossings combined with double-parked two-wheelers.'
    },
    {
      id:'SYN-OD-03',name:'Market Junction Bus Bay (Synthetic)',district:'Puri (Sample)',
      lat:19.8135,lon:85.8312,source:'synthetic',lastSurveyDate:null,
      evidenceQuality:'synthetic-only',observedEvents:null,simulatedShortfalls:20,
      proposedCostINR:85000,status:'Needs engineering review',nextInspection:'Pending survey',
      rationale:'Night visibility ceiling (25 m) limits stopping margin even at 30 km/h.'
    },
    {
      id:'SYN-OD-04',name:'Canal Road Primary School (Synthetic)',district:'Khordha (Sample)',
      lat:20.3420,lon:85.7890,source:'synthetic',lastSurveyDate:null,
      evidenceQuality:'synthetic-only',observedEvents:null,simulatedShortfalls:7,
      proposedCostINR:32000,status:'Needs engineering review',nextInspection:'Pending speed count',
      rationale:'Daylight 18 m gap still leaves 7 of 20 synthetic approaches short.'
    }
  ];

  function filterSites(sites,query='',onlyReview=false){
    const q=(query||'').trim().toLowerCase();
    return sites.filter(s=>{
      if(onlyReview && s.status!=='Needs engineering review') return false;
      if(!q) return true;
      return (s.name+' '+s.id+' '+s.district+' '+s.rationale).toLowerCase().includes(q);
    });
  }

  function summarizeEvidence(sites){
    let fieldCount=0, syntheticCount=0, observedTotal=0;
    for(const s of sites){
      if(s.source==='field'){
        fieldCount++;
        if(Number.isFinite(s.observedEvents)) observedTotal+=s.observedEvents;
      }else{
        syntheticCount++;
      }
    }
    return {fieldCount,syntheticCount,observedTotal,missingFieldData:fieldCount===0};
  }

  function toGeoJSON(sites){
    return JSON.stringify({
      type:'FeatureCollection',
      metadata:{attribution:'DRISHTI / Team Nirvana — Synthetic sample locations only',synthetic:true},
      features:sites.filter(s=>Number.isFinite(s.lat)&&Number.isFinite(s.lon)).map(s=>({
        type:'Feature',
        geometry:{type:'Point',coordinates:[s.lon,s.lat]},
        properties:{id:s.id,name:s.name,district:s.district,source:s.source,status:s.status,simulatedShortfalls:s.simulatedShortfalls,proposedCostINR:s.proposedCostINR}
      }))
    },null,2);
  }

  function fromGeoJSON(text){
    const data=JSON.parse(text);
    if(!data||data.type!=='FeatureCollection'||!Array.isArray(data.features)){
      throw Error('Invalid GeoJSON FeatureCollection');
    }
    return data.features.map((f,i)=>{
      const p=f.properties||{};
      const [lon,lat]=(f.geometry&&f.geometry.coordinates)||[null,null];
      return {
        id:String(p.id||'IMP-'+i),
        name:String(p.name||'Imported site '+(i+1)),
        district:String(p.district||'Unspecified'),
        lat:Number.isFinite(lat)?lat:null,
        lon:Number.isFinite(lon)?lon:null,
        source:p.source==='field'?'field':'imported',
        lastSurveyDate:p.lastSurveyDate||null,
        evidenceQuality:p.source==='field'?'field-imported':'unverified-import',
        observedEvents:Number.isFinite(p.observedEvents)?p.observedEvents:null,
        simulatedShortfalls:Number.isFinite(p.simulatedShortfalls)?p.simulatedShortfalls:null,
        proposedCostINR:Number.isFinite(p.proposedCostINR)?p.proposedCostINR:null,
        status:'Needs engineering review',
        nextInspection:'Unscheduled',
        rationale:String(p.rationale||'Imported GeoJSON site — verify locally.')
      };
    });
  }

  return {SYNTHETIC_SITES,filterSites,summarizeEvidence,toGeoJSON,fromGeoJSON};
});
