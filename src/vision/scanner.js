/* DRISHTI 3.0 Local Road Scanner, Calibration & Manual Review
 * Zero external uploads. Validates local images/videos, manages manual boxes/tracks,
 * solves 4-point planar homography (image px -> road plane metres), rejects collinear layouts,
 * reports reprojection residual, and transparently exposes detector availability.
 */
(function(root,factory){
  if(typeof module!=='undefined'&&module.exports) module.exports=factory();
  else root.DrishtiVision=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';

  const SUPPORTED_CLASSES=['person','car','bus','truck','motorcycle','auto-rickshaw'];
  const MODEL_STATUS={
    available:false,
    runtime:'none-bundled',
    onnxClassMap:null,
    reason:'Local ONNX model weights are not bundled in this offline package. Use manual annotation & calibration tools, or follow docs/METHODS_AND_SOURCES.md to supply permitted weights.'
  };

  function validateMediaFile(file){
    if(!file) return {ok:false,error:'No file selected.'};
    const allowed=['image/jpeg','image/png','image/webp','video/mp4','video/webm'];
    if(!allowed.includes(file.type)){
      return {ok:false,error:'Unsupported file type ('+(file.type||'unknown')+'). Use JPG, PNG, WebP, MP4 or WebM.'};
    }
    const maxBytes=200*1024*1024;
    if(file.size>maxBytes){
      return {ok:false,error:'File exceeds 200 MB local safety limit.'};
    }
    return {ok:true,kind:file.type.startsWith('video/')?'video':'image',name:file.name,size:file.size,type:file.type};
  }

  function triangleArea(a,b,c){
    return Math.abs((b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y))/2;
  }

  function isDegenerateQuad(pts,minArea=100){
    if(!Array.isArray(pts)||pts.length<4) return true;
    const p=pts.slice(0,4);
    for(let i=0;i<4;i++){
      for(let j=i+1;j<4;j++){
        for(let k=j+1;k<4;k++){
          if(triangleArea(p[i],p[j],p[k])<minArea) return true;
        }
      }
    }
    return false;
  }

  // Gaussian elimination solver for 8x8 linear system
  function solveLinear(A,b){
    const n=b.length;
    const M=A.map((row,i)=>[...row,b[i]]);
    for(let i=0;i<n;i++){
      let maxRow=i;
      for(let r=i+1;r<n;r++){
        if(Math.abs(M[r][i])>Math.abs(M[maxRow][i])) maxRow=r;
      }
      if(Math.abs(M[maxRow][i])<1e-10) return null;
      [M[i],M[maxRow]]=[M[maxRow],M[i]];
      const piv=M[i][i];
      for(let c=i;c<=n;c++) M[i][c]/=piv;
      for(let r=0;r<n;r++){
        if(r===i) continue;
        const f=M[r][i];
        for(let c=i;c<=n;c++) M[r][c]-=f*M[i][c];
      }
    }
    return M.map(row=>row[n]);
  }

  // Compute planar homography H mapping image {ix,iy} -> world {wx,wy}
  function computeHomography(correspondences){
    if(!Array.isArray(correspondences)||correspondences.length<4){
      return {ok:false,error:'Select at least 4 non-collinear image-to-ground correspondences.'};
    }
    const imgPts=correspondences.map(c=>({x:Number(c.ix),y:Number(c.iy)}));
    const worldPts=correspondences.map(c=>({x:Number(c.wx),y:Number(c.wy)}));
    if(isDegenerateQuad(imgPts,50)){
      return {ok:false,error:'Image calibration points are collinear or too close together. Spread 4 points across the road plane.'};
    }
    if(isDegenerateQuad(worldPts,0.5)){
      return {ok:false,error:'World ground points are collinear or too close together.'};
    }
    const A=[], b=[];
    for(let i=0;i<4;i++){
      const u=imgPts[i].x, v=imgPts[i].y, x=worldPts[i].x, y=worldPts[i].y;
      A.push([u,v,1,0,0,0,-u*x,-v*x]); b.push(x);
      A.push([0,0,0,u,v,1,-u*y,-v*y]); b.push(y);
    }
    const h=solveLinear(A,b);
    if(!h) return {ok:false,error:'Could not solve homography matrix (singular configuration).'};
    const H=[h[0],h[1],h[2],h[3],h[4],h[5],h[6],h[7],1];
    const apply=(u,v)=>{
      const w=H[6]*u+H[7]*v+H[8];
      return {x:(H[0]*u+H[1]*v+H[2])/w,y:(H[3]*u+H[4]*v+H[5])/w};
    };
    let errSum=0;
    for(const c of correspondences){
      const p=apply(Number(c.ix),Number(c.iy));
      errSum+=Math.hypot(p.x-Number(c.wx),p.y-Number(c.wy));
    }
    const residualM=errSum/correspondences.length;
    return {
      ok:true,H,apply,residualM,
      note:'Planar transform applies ONLY to road-plane contact points (z=0). Heights require separate measurement.'
    };
  }

  function createAnnotation(label,x,y,w,h,frameIdx=0){
    return {
      id:'ann-'+Math.random().toString(36).slice(2,7),
      trackId:'trk-'+Math.random().toString(36).slice(2,6),
      label:SUPPORTED_CLASSES.includes(label)?label:'unknown',
      x:Number(x)||0,y:Number(y)||0,w:Number(w)||40,h:Number(h)||40,
      frameIdx,confidence:1.0,source:'manual'
    };
  }

  return {
    SUPPORTED_CLASSES,MODEL_STATUS,
    validateMediaFile,isDegenerateQuad,computeHomography,createAnnotation
  };
});
