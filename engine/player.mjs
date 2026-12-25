const el=id=>document.getElementById(id),segments=cfg.clips;
let total=0;
segments.forEach((c,i)=>{
 c.start=total;total+=c.seconds;
 const label=(i+1)+' · '+(c.label||moves[c.id]||c.id);
 el('shot').add(new Option(label,i));
});
document.title=el('title').textContent=cfg.title;
el('seek').max=total;el('mode').value=cfg.mode;el('view').value=cfg.view;
let now=0,index=0,loop=false,prev=performance.now();
let play=!location.search.includes('batch');
let showSkel=Boolean(cfg.showSkeleton);
let showTrails=cfg.mode==='reference';
let showCOM=false;
const currentView=()=>el('view').value;
const rerender=()=>frame(now);

function setToggle(btn,on,onText,offText){
 btn.setAttribute('aria-pressed',String(on));
 btn.classList.toggle('active',on);
 if(onText&&offText)btn.textContent=on?onText:offText;
}
function syncOverlayButtons(){
 setToggle(el('skel'),showSkel);
 setToggle(el('trails'),showTrails);
 setToggle(el('com'),showCOM);
}
function renderValidation(audit){
 const box=el('validation-body');
 if(!box||!audit)return;
 const statusEl=el('val-status');
 statusEl.textContent=audit.status==='pass'?'PASS':'WARN';
 statusEl.className='badge '+(audit.status==='pass'?'ok':'warn');
 const rows=[
  ['Frames',audit.frames+' ('+cfg.fps+' fps)'],
  ['Bone-length drift',audit.maxBoneLengthError+' m'],
  ['Min joint height',audit.minJointHeight+' m'],
  ['Min head height',audit.minHeadHeight+' m'],
  ['Max joint step',audit.maxJointStep+' m/frame'],
  ['Max angle delta',audit.maxAngleDeltaDeg+'°/frame'],
  ['Stance foot slip',audit.maxFootSlipMps+' m/s'],
  ['Root travel X',audit.rootDisplacementX+' m'],
  ['Framing extent',audit.extent===null?'n/a (moving cam)':audit.extent]
 ];
 const lines=rows.map(([k,v])=>k+': '+v);
 if(audit.warnings.length)lines.push('','Warnings:','• '+audit.warnings.join('\n• '));
 else lines.push('','No automated warnings for this clip.');
 box.textContent=lines.join('\n');
}
let lastAuditKey='';
function maybeAudit(){
 const panel=el('validation');
 if(!panel||!panel.open)return;
 const mode=el('mode').value,view=el('view').value;
 const key=index+'|'+mode+'|'+view;
 if(key===lastAuditKey)return;
 lastAuditKey=key;
 renderValidation(runAudit(index,mode));
}
function runAudit(i,mode=el('mode').value){
 const c=segments[i];
 const prevNow=now;
 draw(c,0,mode,el('view').value,{skeleton:showSkel,trails:false,com:false});
 const proj=mode==='gameplay'?null:p=>p.clone().project(cam);
 const res=auditClip(c,mode,cfg.fps,proj);
 // Restore interactive pose cleanly after sampling every frame for validation.
 now=prevNow;
 const curIdx=segments.findIndex(s=>now<s.start+s.seconds);
 const cur=segments[curIdx<0?segments.length-1:curIdx];
 draw(cur,now-cur.start,el('mode').value,el('view').value,{skeleton:showSkel,trails:showTrails,com:showCOM});
 return res;
}
function frame(t,mode=el('mode').value,view=el('view').value){
 now=Math.min(Math.max(0,total-1e-6),Math.max(0,t));
 index=segments.findIndex(c=>now<c.start+c.seconds);
 if(index<0)index=segments.length-1;
 const c=segments[index];
 const localT=now-c.start;
 draw(c,localT,mode,view,{skeleton:showSkel,trails:showTrails,com:showCOM});
 el('seek').value=now;el('shot').value=index;
 el('view').disabled=mode==='gameplay';
 const totalFrames=Math.round(c.seconds*cfg.fps);
 const curFrame=Math.min(totalFrames,Math.max(1,Math.floor(localT*cfg.fps)+1));
 el('clock').textContent=now.toFixed(2)+' / '+total+' s · f'+curFrame+'/'+totalFrames;
 const modeLabel=mode==='gameplay'?'Rooftop concept':mode==='mocap'?'Clean fixed camera':'Motion reference';
 const viewHint=view==='free'&&mode!=='gameplay'?' (drag to orbit, scroll to zoom)':'';
 el('info').textContent=modeLabel+viewHint+' · '+cfg.width+'×'+cfg.height+' · '+cfg.fps+' fps · Synthetic procedural animation (not mocap)';
 maybeAudit();
}
function pause(p){play=!p;el('go').textContent=play?'Pause':'Play';el('go').setAttribute('aria-pressed',String(play));prev=performance.now()}
function stepBy(n){pause(true);frame((Math.round(now*cfg.fps)+n)/cfg.fps)}
function restart(){const c=segments[index];frame(loop?c.start:0)}
function downloadBlob(blob,filename){
 const href=URL.createObjectURL(blob);
 const a=document.createElement('a');a.href=href;a.download=filename;a.click();
 setTimeout(()=>URL.revokeObjectURL(href),5000);
}
// Build timeline clip markers proportionally along the seek bar.
const ticksEl=el('ticks');
if(ticksEl){
 segments.forEach(c=>{
  const pct=(c.start/total)*100;
  const mark=document.createElement('span');
  mark.style.left=pct+'%';
  mark.title=(c.label||moves[c.id]||c.id)+' ('+c.seconds+'s)';
  ticksEl.appendChild(mark);
 });
}
el('go').onclick=()=>pause(play);
el('restart').onclick=restart;
el('prev').onclick=()=>stepBy(-1);el('next').onclick=()=>stepBy(1);
el('repeat').onclick=()=>{loop=!loop;setToggle(el('repeat'),loop,'Loop on','Loop clip')};
el('skel').onclick=()=>{showSkel=!showSkel;syncOverlayButtons();frame(now)};
el('trails').onclick=()=>{showTrails=!showTrails;syncOverlayButtons();frame(now)};
el('com').onclick=()=>{showCOM=!showCOM;syncOverlayButtons();frame(now)};
el('shot').onchange=()=>frame(segments[+el('shot').value].start);
el('seek').oninput=()=>{pause(true);frame(+el('seek').value)};
el('mode').onchange=()=>{
 const m=el('mode').value;
 showTrails=m==='reference';
 syncOverlayButtons();
 lastAuditKey='';
 frame(now);
};
el('view').onchange=()=>{lastAuditKey='';frame(now)};
el('validation').addEventListener('toggle',()=>{lastAuditKey='';maybeAudit()});
el('save').onclick=()=>{
 const c=segments[index],mode=el('mode').value,ip=el('root').value==='in-place';
 downloadBlob(new Blob([bvh(c,mode,cfg.fps,ip)],{type:'text/plain'}),c.id+'-'+mode+(ip?'-ip':'-root')+'.bvh');
 frame(now);
};
el('save-png').onclick=()=>{
 frame(now);
 surface.toBlob(b=>{if(b)downloadBlob(b,segments[index].id+'-'+el('mode').value+'.png')},'image/png');
};
el('save-plan').onclick=()=>{
 const clean={...cfg,clips:segments.map(({start,...rest})=>rest)};
 downloadBlob(new Blob([JSON.stringify(clean,null,2)],{type:'application/json'}),'plan.json');
};
el('copy-report').onclick=async()=>{
 const report=runAudit(index,el('mode').value);
 renderValidation(report);
 el('validation').open=true;
 const text=JSON.stringify(report,null,2);
 if(navigator.clipboard&&navigator.clipboard.writeText){
  try{await navigator.clipboard.writeText(text);el('copy-report').textContent='Copied!';setTimeout(()=>el('copy-report').textContent='Copy report JSON',1500);return}catch{}
 }
 downloadBlob(new Blob([text],{type:'application/json'}),segments[index].id+'-report.json');
};
document.addEventListener('keydown',e=>{
 if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName))return;
 if(e.code==='Space'){e.preventDefault();pause(play)}
 else if(e.code==='ArrowLeft'||e.code==='ArrowRight'){e.preventDefault();stepBy(e.code==='ArrowLeft'?-1:1)}
 else if(e.key==='r'||e.key==='R'){e.preventDefault();restart()}
 else if(e.key==='l'||e.key==='L'){e.preventDefault();el('repeat').click()}
 else if(e.key==='s'||e.key==='S'){e.preventDefault();el('skel').click()}
});
function tick(stamp){
 if(play){
  const c=segments[index],dt=Math.min(.25,Math.max(0,(stamp-prev)/1000))*Number(el('speed').value);
  const t=now+dt;
  if(loop){
   const u=(((t-c.start)%c.seconds)+c.seconds)%c.seconds;
   frame(c.start+u);
  } else {
   frame(((t%total)+total)%total);
  }
 }
 prev=stamp;requestAnimationFrame(tick);
}
syncOverlayButtons();
frame(0);
window.director={
 image:(i,f)=>{frame(i/cfg.fps);return surface.toDataURL('image/jpeg',f||.95).split(',')[1]},
 bvh:(i,ip,mode)=>bvh(segments[i],mode||cfg.mode,cfg.fps,ip),
 audit:(i,mode)=>runAudit(i,mode||cfg.mode),
 validateAll:(mode)=>segments.map((_,i)=>runAudit(i,mode||cfg.mode))
};
if(play)requestAnimationFrame(tick);else pause(true);
