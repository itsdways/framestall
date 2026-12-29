import {recordFrames, summarize} from './frame-stall.mjs';
const $ = id => document.getElementById(id);
const start = $('start'), stop = $('stop'), stall = $('stall'), out = $('export'), target = $('hz');
const stats = $('stats'), status = $('status'), canvas = $('graph'), ctx = canvas.getContext('2d');
let recorder, timer, data = {samplesMs:[], discarded:0};
const labels = ['Average FPS','p95 frame','p99 frame','Worst frame','Over budget','100 ms+ stalls'];
const fields = labels.map(label => {
  const div = document.createElement('div'), caption = document.createElement('span'), value = document.createElement('strong');
  caption.textContent = label; div.append(caption,value); stats.append(div); return value;
});
const metric = (value, suffix='') => value == null ? '–' : value.toFixed(1) + suffix;

function draw() {
  const budget = 1000/Number(target.value), summary = summarize(data.samplesMs, budget);
  const values = [metric(summary.fps), metric(summary.p95,' ms'), metric(summary.p99,' ms'),
    metric(summary.max,' ms'), summary.overBudget, summary.stalls];
  fields.forEach((field,i) => { field.textContent = values[i]; });
  if (!ctx) return;
  const width = Math.max(1, canvas.clientWidth), height = 205, scale = window.devicePixelRatio || 1;
  const w = Math.round(width*scale), h = Math.round(height*scale);
  if (canvas.width !== w || canvas.height !== h) { canvas.width=w; canvas.height=h; }
  ctx.setTransform(scale,0,0,scale,0,0); ctx.clearRect(0,0,width,height);
  const series = data.samplesMs.slice(-180);
  const limit = Math.max(50,budget*1.25,...series);
  const plotHeight = height-17, cell = width/180;
  const y = v => height-plotHeight*v/limit;
  series.forEach((v,i) => {
    ctx.fillStyle = v>=100 ? '#ff9584' : v>budget+.5 ? '#7dbef5' : '#8ff3c8';
    ctx.fillRect((180-series.length+i)*cell,y(v),Math.max(1,cell-.6),height-y(v));
  });
  ctx.strokeStyle='#f2d895'; ctx.setLineDash([5,4]);ctx.beginPath();
  ctx.moveTo(0,y(budget));ctx.lineTo(width,y(budget));ctx.stroke();ctx.setLineDash([]);
  ctx.fillStyle='#d2e1eb';ctx.font='12px system-ui';
  ctx.fillText(limit.toFixed(0)+' ms',4,12);
}
start.onclick=()=>{
  data={samplesMs:[],discarded:0}; recorder=recordFrames(); draw();
  start.disabled=out.disabled=true; stop.disabled=stall.disabled=false;
  status.textContent='Recording. Keep this tab in the foreground.';
  timer=setInterval(()=>{data=recorder.snapshot();draw();},400);
};
stop.onclick=()=>{
  data=recorder.stop();recorder=null;clearInterval(timer);draw();
  start.disabled=false;stop.disabled=stall.disabled=true;out.disabled=!data.samplesMs.length;
  status.textContent='Recorded '+data.samplesMs.length+' intervals'+(data.discarded ? ' ('+data.discarded+' oldest intervals discarded).' : '.');
};
stall.onclick=()=>{const until=performance.now()+140; while(performance.now()<until) {/* deliberate demo stall */}};
out.onclick=()=>{
  const csv='sample,interval_ms\n'+data.samplesMs.map((v,i)=>(i+1)+','+v.toFixed(3)).join('\n')+'\n';
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})), a=document.createElement('a');
  a.href=url;a.download='framestall.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
target.onchange=draw;
window.addEventListener('resize',draw);
draw();
