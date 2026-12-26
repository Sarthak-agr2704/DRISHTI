// Optional video build. Run from this directory with FFmpeg on PATH.
const {createCanvas,GlobalFonts}=require('@napi-rs/canvas');
const K=require('./model'),road=require('./road'),replay=require('./replay'),fs=require('node:fs');
for(const f of ['400Regular','700Bold'])GlobalFonts.registerFromPath('fonts/Inter_'+f+'.ttf','Inter');
const canvas=createCanvas(1440,810),ctx=canvas.getContext('2d');
if(process.argv[2]==='stills'){
 for(let t of [2,12,30,43,53,62,68,82]){
   replay(ctx,t,K,road);fs.writeFileSync('frame'+t+'.png',canvas.toBuffer('image/png'));
 }
}else{
 const fps=15;
 const ff=require('node:child_process').spawn('ffmpeg',['-v','error','-f','rawvideo','-pix_fmt','rgba','-s','1440x810','-r',String(fps),'-i','-','-an','-c:v','libx264','-threads','4','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','-n','DRISHTI_Demo.mp4'],{stdio:['pipe','inherit','inherit']});
 (async()=>{for(let frame=0;frame<84*fps;frame++){
   replay(ctx,frame/fps,K,road);
   if(!ff.stdin.write(Buffer.from(canvas.data())))await require('node:events').once(ff.stdin,'drain')
 }ff.stdin.end()})();
 ff.on('close',code=>process.exitCode=code);
}
