// Metric rig (metres, +Y up, +X travel, +Z anatomical right).
// Procedural synthetic animation — NOT human motion capture.
// All functions are deterministic functions of absolute time so scrubbing, BVH and video agree.
const moves = {
 'walk':'Walk', 'sprint':'Sprint', 'speed-vault':'Speed vault', 'kong-vault':'Kong vault',
 'precision-jump':'Precision jump', 'wall-climb':'Wall climb',
 'ledge-pull':'Ledge pull-up', 'slide':'Slide', 'landing-roll':'Landing roll', 'custom':'Custom clip'
};
const MOVE_IDS = Object.keys(moves);
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion(), X=V(1),Y=V(0,1),Z=V(0,0,1);
const rot=(axis,a)=>Q().setFromAxisAngle(axis,a), rz=a=>rot(Z,a), ry=a=>rot(Y,a), rx=a=>rot(X,a);
const pi=Math.PI, sin=Math.sin, cos=Math.cos, mix=(a,b,u)=>a+(b-a)*u;
const sat=x=>Math.min(1,Math.max(0,x)), step=(a,b,x)=>{if(b===a)return x>=b?1:0;let s=sat((x-a)/(b-a));return s*s*(3-2*s)};
const gate=(a,b,c,d,x)=>step(a,b,x)*(1-step(c,d,x));
function keys(t,points){
 if(t<=points[0][0])return points[0][1];
 for(let j=1;j<points.length;j++){
  const [b,y]=points[j], [a,x]=points[j-1];
  if(t<=b)return mix(x,y,step(a,b,t));
 }
 return points.at(-1)[1];
}
function smoothMaxReach(rawLen, maxLen, softFrac=.982, hardFrac=.997){
 const soft=maxLen*softFrac, hard=maxLen*hardFrac;
 if(rawLen<=soft)return rawLen;
 const span=hard-soft;
 return soft+span*(1-Math.exp(-(rawLen-soft)/span));
}
const rig=[];
function bone(name,parent,off,end){
 const b={name,parent,off,end,p:V(),q:Q(),local:Q(),kids:[]};
 if(parent)parent.kids.push(b);
 rig.push(b);return b;
}
const hips=bone('Hips',null,V()), spine=bone('Spine',hips,V(0,.18)),
 chest=bone('Chest',spine,V(0,.23)), neck=bone('Neck',chest,V(0,.185)),
 head=bone('Head',neck,V(0,.105),V(0,.16));
const limbs=[-1,1].map(s=>{
 const n=s<0?'Left':'Right',thigh=bone(n+'UpLeg',hips,V(0,0,s*.099)),shin=bone(n+'Leg',thigh,V(0,-.45)),
 foot=bone(n+'Foot',shin,V(0,-.445)),toe=bone(n+'ToeBase',foot,V(.153,-.06),V(.08,0)),
 arm=bone(n+'Arm',chest,V(0,.108,s*.208)),fore=bone(n+'ForeArm',arm,V(0,-.295)),
 hand=bone(n+'Hand',fore,V(0,-.273),V(0,-.10));
 return {s,thigh,shin,foot,toe,arm,fore,hand};
});
const restLengths=rig.filter(b=>b.parent).map(b=>({bone:b,name:b.name,len:b.off.length()}));
function base(b){return b.off.clone().applyQuaternion(b.parent.q).add(b.parent.p)}
function setBone(b,q){
 if(b.parent)b.p.copy(base(b));
 b.q.copy(q).normalize(); b.local.copy(b.parent?b.parent.q.clone().invert().multiply(b.q):b.q);
}
// Two-link positional IK with soft reach clamping and bend-plane twist framing.
// bendSign=+1 for knees (forward +X bend), -1 for elbows (backward -X bend).
// Preserves exact fixed bone lengths and avoids the global +/-Z roll singularity.
function reach(a,b,c,target,pole,tip,bendSign=1){
 const start=base(a), l=b.off.length(), m=c.off.length(), raw=target.clone().sub(start);
 const rawLen=raw.length();
 const v=rawLen<1e-5?V(0,-1,0):raw.clone().divideScalar(rawLen);
 const minD=Math.max(Math.abs(l-m)+.004,(l+m)*.22);
 const d=Math.max(minD,smoothMaxReach(rawLen,l+m));
 const e=(d*d+l*l-m*m)/(2*d);
 const ort=pole.clone().addScaledVector(v,-v.dot(pole));
 if(ort.lengthSq()<1e-6){
  const ref=Math.abs(v.dot(Z))>.85?X:Z;
  ort.crossVectors(v,ref);
 }
 ort.normalize();
 const h=Math.sqrt(Math.max(0,l*l-e*e));
 const mid=v.clone().multiplyScalar(e).addScaledVector(ort,h);
 const endVec=v.clone().multiplyScalar(d).sub(mid);
 // Use the bend-plane normal as the lateral (+Z) axis so limbs never hit a Z-axis twist flip.
 const hinge=V().crossVectors(bendSign>=0?v:ort,bendSign>=0?ort:v);
 if(hinge.lengthSq()<1e-6){
  hinge.copy(Z).addScaledVector(v,-v.dot(Z));
  if(hinge.lengthSq()<1e-6)hinge.crossVectors(X,v);
 }
 hinge.normalize();
 function point(dir){
  const up=dir.clone().normalize().negate();
  let side=hinge.clone().addScaledVector(up,-up.dot(hinge));
  if(side.lengthSq()<1e-6){
   side.copy(Z).addScaledVector(up,-up.dot(Z));
   if(side.lengthSq()<1e-6)side.crossVectors(X,up);
  }
  side.normalize();
  return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(up,side),up,side));
 }
 setBone(a,point(mid)); setBone(b,point(endVec)); setBone(c,tip);
}
// Constant speed in the action window. Ease to or from the short studio marks.
function travel(t,limit){
 let v=Math.abs(t),k=Math.max(0,limit-.47);
 if(v>k){let u=Math.min(1,(v-k)/.94);v=k+.94*(u-u*u*.5)}
 return Math.sign(t)*v;
}
function mergeParams(raw){
 const p=raw&&typeof raw==='object'?raw:{};
 const num=(k,d,lo,hi)=>typeof p[k]==='number'&&Number.isFinite(p[k])?Math.min(hi,Math.max(lo,p[k])):d;
 return {
  speed:num('speed',1,.5,1.6),
  strideScale:num('strideScale',1,.7,1.3),
  jumpScale:num('jumpScale',1,.7,1.3),
  gravity:num('gravity',9.81,5,15),
  leanOffset:num('leanOffset',0,-.25,.25),
  vaultHeight:num('vaultHeight',.91,.75,1.1),
  obstacle:typeof p.obstacle==='string'?p.obstacle:null
 };
}
function vec3Param(arr,fallback){
 return Array.isArray(arr)&&arr.length===3&&arr.every(n=>typeof n==='number'&&Number.isFinite(n))?V(arr[0],arr[1],arr[2]):fallback.clone();
}
function interpVec3(t,pts,key,fallback){
 const found=pts.filter(k=>Array.isArray(k[key]));
 if(!found.length)return fallback.clone();
 if(t<=found[0].t)return vec3Param(found[0][key],fallback);
 for(let i=1;i<found.length;i++){
  if(t<=found[i].t){
   const u=step(found[i-1].t,found[i].t,t);
   return vec3Param(found[i-1][key],fallback).lerp(vec3Param(found[i][key],fallback),u);
  }
 }
 return vec3Param(found.at(-1)[key],fallback);
}
function interpScalar(t,pts,key,fallback){
 const found=pts.filter(k=>typeof k[key]==='number'&&Number.isFinite(k[key]));
 if(!found.length)return fallback;
 if(t<=found[0].t)return found[0][key];
 for(let i=1;i<found.length;i++){
  if(t<=found[i].t)return mix(found[i-1][key],found[i][key],step(found[i-1].t,found[i].t,t));
 }
 return found.at(-1)[key];
}
function sampleCustom(t,duration,keyframes,params){
 const localT=sat((t+duration/2)/duration)*duration;
 const sorted=(Array.isArray(keyframes)&&keyframes.length?keyframes:[{t:0},{t:duration}]).slice().sort((a,b)=>a.t-b.t);
 const hx=interpScalar(localT,sorted,'x',0);
 const hy=interpScalar(localT,sorted,'y',.93);
 const hz=interpScalar(localT,sorted,'z',0);
 const lean=interpScalar(localT,sorted,'lean',.06)+params.leanOffset;
 const twist=interpScalar(localT,sorted,'twist',0);
 const rollA=interpScalar(localT,sorted,'roll',0);
 hips.p.set(hx,hy,hz);
 const torso=rz(-lean).multiply(ry(twist));
 const pelvisQ=rz(-.4*(lean-rollA)-rollA).multiply(ry(twist*.45));
 setBone(hips,pelvisQ);setBone(spine,torso);setBone(chest,torso);
 const gaze=rz(-lean*.55-rollA*.35);
 setBone(neck,gaze);setBone(head,gaze);
 for(const {s,thigh,shin,foot,toe,arm,fore,hand} of limbs){
  const prefix=s<0?'left':'right';
  const defFoot=V(hx,Math.max(.096,0),s*.112);
  const footT=interpVec3(localT,sorted,prefix+'Foot',defFoot);
  footT.y=Math.max(footT.y,.096);
  const footPitch=interpScalar(localT,sorted,prefix+'FootPitch',0);
  const kneePole=interpVec3(localT,sorted,prefix+'KneePole',V(1,.2,s*.08));
  const sh=base(arm);
  const defHand=sh.clone().add(V(.06,-.50,s*.04));
  const handT=interpVec3(localT,sorted,prefix+'Hand',defHand);
  const elbowPole=interpVec3(localT,sorted,prefix+'ElbowPole',V(-1,-.4,s*.42));
  const handQ=rz(interpScalar(localT,sorted,prefix+'HandPitch',.2));
  reach(thigh,shin,foot,footT,kneePole,rz(footPitch),1);
  setBone(toe,foot.q.clone().multiply(rz(Math.max(0,-footPitch*.4))));
  reach(arm,fore,hand,handT,elbowPole,handQ,-1);
 }
 return {x:hx,py:hy,ground:0,stunt:0,isStance:[false,false],vaultHeight:params.vaultHeight,obstacle:params.obstacle||'none'};
}
function sample(id,t,mode,opts){
 const params=mergeParams(opts&&opts.params);
 if(id==='custom'){
  const dur=(opts&&typeof opts.seconds==='number'&&opts.seconds>0)?opts.seconds:6;
  return sampleCustom(t,dur,opts&&opts.keyframes,params);
 }
 const game=mode==='gameplay';
 const isWalk=id==='walk', vault=id==='speed-vault'||id==='kong-vault',
 kong=id==='kong-vault', jump=id==='precision-jump', roll=id==='landing-roll',
 climb=id==='wall-climb', pull=id==='ledge-pull', slide=id==='slide';
 const baseSpeed=(isWalk?1.32:2.55)*params.speed;
 const L=game?20:id==='sprint'?1.23:isWalk?1.55:1.05, u=travel(t,L);
 let x=baseSpeed*u, ground=0, lean=(isWalk?.06:.20)+params.leanOffset, crouch=0, bump=0, rollA=0, twist=0;
 let walk=game?1:1-step(L-.47,L+.42,Math.abs(t));
 let hang=0, stunt=0;
 const halfG=params.gravity*.5;
 if(vault||jump){
  const a=(jump?.399:.424)*Math.sqrt(params.jumpScale);
  bump=halfG*Math.max(0,a*a-t*t);
  crouch=.192*gate(-a-.4,-a-.13,-a-.07,-a+.1,t)+.225*gate(a-.08,a+.08,a+.11,a+.38,t);
  stunt=gate(-a-.2,-a+.11,a-.10,a+.19,t);
  lean+=stunt*(jump?.38:kong?1.04:.67)+crouch*.9;
  if(vault&&!kong)twist=.48*stunt;
  if(vault){
   const vhDelta=params.vaultHeight-.91;
   const support=gate(-.42,-.3,-.174,.06,t);
   bump=bump*.83-(kong?.212:.249)*support+vhDelta*stunt;
   if(kong)bump+=.032*gate(-.212,-.16,-.137,-.075,t);
   lean+=(kong?.37:.68)*support;
  }
 } else if(climb||pull){
  const h=climb?1.46:2.02;
  const enter=pull?1:step(-.93,-.35,t), exit=step(.41,.96,t);
  // Keep hips slightly back from the wall face during the pull so arms stay extended and knees clear the vertical wall.
  x=mix(baseSpeed*u+.82,-.48,enter)+1.08*step(.37,.97,t)+Math.max(0,2.45*(u-.97));
  x+=.07*gate(-.38,.09,.44,.76,t);
  hang=enter*(1-exit);
  ground=h*step(.02,.42,t);
  walk*=1-hang;
  const pelvis=keys(t,[[-.92,pull?h-.84:.93],[-.69,pull?h-.84:.76],[-.36,h-.72],[-.22,h-.78],[.10,h-.24],[.38,h+.26],[.64,h+.57],[1.02,h+.94]]);
  bump=(pelvis-.925-ground)*enter*(1-step(.85,1.04,t));
  lean=mix(lean,keys(t,[[-.6,.12],[-.24,.18],[.12,.45],[.45,1.00],[.79,.52],[1,.12]]),hang);
  if(pull&&t<-.6){bump+=.022*sin(t*3);lean=.12+params.leanOffset}
 } else if(slide){
  stunt=gate(-1,-.42,.42,.98,t); crouch=.72*stunt;
  lean=mix(.19,-.86,stunt);
 } else if(roll){
  ground=.46*(1-step(-.89,-.59,t));
  bump=.24*gate(-1.22,-.94,-.89,-.61,t);
  stunt=gate(-.82,-.45,.54,.98,t);
  rollA=2*pi*step(-.61,.63,t);
  // Modest lift during the inverted arc so the helmet clears the floor without floating high off the deck.
  const invArc=.11*gate(-.56,-.16,.16,.56,t);
  bump+=invArc;
  lean+=rollA+.32*gate(-.65,-.39,.47,.74,t);
  crouch=keys(t,[[-.75,0],[-.53,.42],[-.31,.28],[-.08,.06],[.03,.08],[.19,.44],[.36,.52],[.6,.48],[.94,0]]);
  x=baseSpeed*u-.36;
 }
 const strideLen=(isWalk?1.36:1.76)*params.strideScale;
 const phase=x/strideLen, stride=phase*2*pi, run=walk*(1-stunt);
 // Lower nominal sprint pelvis height slightly so stance ankles remain well inside fixed leg reach (no clamp-induced foot slip).
 const rH=isWalk?.930+.022*cos(2*stride+pi)*run-.008*(1-walk):mix(.884, .935, stunt)+.028*cos(2*stride+pi)*run-.01*(1-walk);
 const py=rH+ground+bump-crouch;
 const lateralSway=isWalk?.020*sin(stride)*run:0;
 hips.p.set(x,py,vault&&!kong?-.13*stunt:lateralSway);
 const bend=(lean-rollA)*walk+(1-walk)*(climb||pull?lean:.04)+rollA;
 const torsoYaw=(isWalk?-.10:-.19)*sin(stride)*run+twist;
 const pelvisYaw=(isWalk?.09:.16)*sin(stride)*run+twist*.5;
 const torso=rz(-bend).multiply(ry(torsoYaw));
 const pelvisQ=rz(-.38*(bend-rollA)-rollA).multiply(ry(pelvisYaw));
 setBone(hips,pelvisQ);setBone(spine,torso);setBone(chest,torso);
 const gaze=rz(-bend*.57-rollA*.43-(roll?.68*stunt:0));
 setBone(neck,gaze);setBone(head,gaze);
 const isStance=[false,false];
 const stanceFrac=isWalk?.62:.36;
 const swingFrac=1-stanceFrac;
 for(let li=0;li<limbs.length;li++){
  const {s,thigh,shin,foot,toe,arm,fore,hand}=limbs[li];
  const f=((phase+(s===1?0:.5)+(isWalk?.31:.18))%1+1)%1;
  const inStance=f<stanceFrac;
  if(isWalk){
   isStance[li]=inStance&&f>.14&&f<stanceFrac*.72&&walk>.95&&stunt<.05&&hang<.05&&!roll&&!slide;
  } else {
   isStance[li]=inStance&&f>.04&&f<stanceFrac*.72&&walk>.95&&stunt<.002&&hang<.05&&!roll&&!slide;
  }
  const swing=sat((f-stanceFrac)/swingFrac), kick=sin(pi*swing);
  let dx, height, tilt, toeAngle=0;
  if(isWalk){
   if(inStance){
    const sf=f/stanceFrac;
    dx=(stanceFrac*.5-f)*strideLen;
    // Flat-foot stance phase between heel-strike (0..0.18) and toe-off (0.72..1).
    height=.096+.022*step(.74,1,sf);
    tilt=.14*(1-step(0,.18,sf))-.24*step(.74,1,sf);
    toeAngle=.24*step(.74,1,sf);
   } else {
    dx=mix(-.5*stanceFrac*strideLen,.5*stanceFrac*strideLen,step(.08,.92,swing));
    height=.096+.135*kick*kick;
    tilt=-.24*(1-step(0,.28,swing))+.14*step(.65,1,swing);
    toeAngle=.16*(1-step(0,.35,swing));
   }
  } else {
   dx=inStance?(.18-f)*strideLen:mix(-.317*params.strideScale,.317*params.strideScale,step(.18,.85,swing))-.27*sin(2*pi*swing)*kick*params.strideScale;
   height=inStance?.098+.024*step(.28,.36,f):.098+.36*kick*kick*(1.22-swing);
   tilt=inStance?.10*(1-step(0,.09,f))-.30*step(.26,.36,f):-.82*kick*(1-swing)+.13*kick*swing;
   toeAngle=inStance?.30*step(.26,.36,f):.24*kick*(1-swing);
  }
  let ankle=V(x+mix(s*.105,dx,walk),ground+mix(.098,height,walk),s*.115);
  let pole=V(1,.22,s*.075);
  const sh=base(arm), z=s*.234, pump=sin(stride+(s<0?pi:0)+.42);
  let wrist=isWalk
   ?V(sh.x+mix(.03,.05-.26*pump,run),sh.y+mix(-.52,-.46-.04*Math.abs(pump),run),z)
   :V(sh.x+mix(.045,.084-.42*pump,run),sh.y+mix(-.55,-.28-.12*pump,run),z);
  let elbow=V(-1,-.5,s*.36), handQ=rz(isWalk?.16-.22*pump*run:.38-.48*pump*run);
  if(vault||jump){
   const vhDelta=params.vaultHeight-.91;
   const lead=s===1, flight=step(-.38,.38,t);
   const lift=gate(-.44,-.13,.10,.42,t);
   const ax=kong?mix(-.52,.29,flight):mix(lead?-.12:-.62,lead?.5:.04,flight);
   const ay=jump?(lead?-.52:-.46):kong?-.40:-.43;
   const side=vault&&!kong?-.52*lift+s*.103:s*(kong?.142:.113);
   const tuck=V(x+ax,py+ay-.16*(1-lift),side);
   ankle.lerp(tuck,stunt);
   if(vault&&ankle.x>-.53&&ankle.x<.42)ankle.y=Math.max(ankle.y,(1.117+vhDelta)*gate(-.55,-.39,.26,.42,ankle.x));
   if(vault&&!kong)pole.lerp(V(.82,.5,-.55),stunt);
   tilt=mix(tilt,-.48*(1-flight),stunt);
   toeAngle*=1-stunt;
   const plant=gate(-.57,-.296,-.162,.04,t);
   if(vault&&(kong||s>0)){
    const handT=V(-.084,.987+vhDelta,kong?s*.196:.187);
    wrist.lerp(handT,plant);
    elbow=V(-.55,-.12,s*.72);
    wrist.y+=.168*gate(-.57,-.42,-.405,-.29,t)+.014*gate(-.17,-.137,-.1,-.045,t);
    handQ.slerp(rz(1.005),plant);
   } else wrist.lerp(sh.clone().add(V(jump?.43:.16,jump?.21:-.23,s*(jump?.13:.44))),stunt);
  } else if(climb||pull){
   const h=climb?1.46:2.02;
   const plant=(pull?1:step(-.76,-.42,t))*(1-step(.4,.78,t));
   wrist.lerp(V(.06,h+.075,s*.245),plant);handQ.slerp(rz(.36),plant);
   // Keep elbow pole slightly outward and downward to prevent arm collapse over the wrist at t=0.
   elbow=V(-0.88,-.34,s*.68);
   const kneeUp=step(s>0?.115:.275,s>0?.575:.768,t);
   const kneeFwd=step(s>0?.27:.44,s>0?.64:.82,t);
   const target=V(mix(-.30,s>0?.26:.05,kneeFwd)-.18*sin(pi*kneeUp),mix(py-.52+(s>0?.16:-.13),h+.11,step(0,.71,kneeUp))+.082*sin(pi*kneeUp),s*.162);
   const support=(pull?1:step(-.93,-.35,t))*(1-step(s>0?.74:.78,.99,t));
   ankle.lerp(target,support); tilt=mix(tilt,-.8*(1-kneeUp),support);
   toeAngle*=1-support;
   // Smoothly lift ankle over the ledge lip instead of a hard step at x = -0.145.
   const lipClear=step(-.28,-.06,ankle.x)*step(.12,.30,t);
   ankle.y=mix(ankle.y,Math.max(ankle.y,h+.102),lipClear);
   // Keep knee pole angled outward against the wall face, then smoothly swing forward/up over the ledge.
   const wallPole=V(.38,.45,s*.78).lerp(V(.80,.54,s*.24),step(.04,.78,kneeUp));
   pole.lerp(wallPole,hang);
  } else if(slide){
   ankle.lerp(V(x+(s>0?.86:.47),.116,s*.148),stunt);
   pole.lerp(V(.1,1,s*.16),stunt);tilt=mix(tilt,.68,stunt);
   toeAngle*=1-stunt;
   wrist.lerp(V(x+(s>0?.17:-.57),s>0?.48:.105,z),stunt);
  } else if(roll){
   const q=rz(-rollA);
   const a=V(s>0?.16:-.16,-.44,s*.15).applyQuaternion(q).add(hips.p);
   a.y=Math.max(.12,a.y);ankle.lerp(a,stunt);
   pole.lerp(V(.95,.47,s*.21).applyQuaternion(q),stunt);
   // Place tucked hands relative to the rolling torso/shoulder so wrists stay at a smooth, comfortable distance.
   const b=sh.clone().add(V(.32,-.14,s*.18).applyQuaternion(q));
   const plantW=gate(-.52,-.30,-.21,.08,t);
   b.lerp(V(x+.54,.13,s*.30),plantW);
   b.y=Math.max(.12,b.y);
   wrist.lerp(b,stunt);elbow.lerp(V(-.45,-.35,s*.82).applyQuaternion(q),stunt);
   tilt=mix(tilt,-rollA,stunt);
   toeAngle*=1-stunt;
  }
  ankle.y=Math.max(ankle.y,.096+.196*Math.max(0,-sin(tilt)));
  reach(thigh,shin,foot,ankle,pole,rz(tilt),1);
  setBone(toe,foot.q.clone().multiply(rz(toeAngle)));
  reach(arm,fore,hand,wrist,elbow,handQ,-1);
 }
 return {x,py,ground,stunt,isStance,vaultHeight:params.vaultHeight,obstacle:null};
}
// Winter/Dempster-inspired approximate segment mass fractions (summing to 1.0).
const comSegments=[
 [hips,.142],[spine,.140],[chest,.215],[head,.081],
 [limbs[0].thigh,.100],[limbs[1].thigh,.100],
 [limbs[0].shin,.0465],[limbs[1].shin,.0465],
 [limbs[0].foot,.0145],[limbs[1].foot,.0145],
 [limbs[0].arm,.028],[limbs[1].arm,.028],
 [limbs[0].fore,.016],[limbs[1].fore,.016],
 [limbs[0].hand,.006],[limbs[1].hand,.006]
];
function computeCOM(){
 const sum=V();let mass=0;
 for(const [b,w] of comSegments){
  const p=b.p.clone();
  if(b.kids.length){
   const child=b.kids[0];
   p.lerp(child.p,.45);
  } else if(b.end){
   p.add(b.end.clone().multiplyScalar(.45).applyQuaternion(b.q));
  }
  sum.addScaledVector(p,w);mass+=w;
 }
 return sum.divideScalar(mass);
}
function checkJointLimits(){
 const flags=[];
 for(const {s,thigh,shin,foot,arm,fore} of limbs){
  const side=s<0?'Left':'Right';
  const thighAxis=shin.p.clone().sub(thigh.p).normalize();
  const shinAxis=foot.p.clone().sub(shin.p).normalize();
  const kneeDot=sat(thighAxis.dot(shinAxis));
  const kneeAngle=Math.acos(Math.min(1,Math.max(-1,thighAxis.dot(shinAxis))))*180/pi;
  const kneeCross=V().crossVectors(thighAxis,shinAxis);
  const localCross=kneeCross.clone().applyQuaternion(thigh.q.clone().invert());
  if(kneeAngle>12&&localCross.z>0.25)flags.push(side+'Knee reverse bend');
  if(kneeDot>.99995&&kneeAngle<.5)flags.push(side+'Knee fully locked');
  const armSpan=limbs[s<0?0:1].hand.p.distanceTo(arm.p);
  if(armSpan<.16)flags.push(side+'Arm over-compressed (<0.16m)');
  if(fore.p.distanceTo(arm.p)<0)flags.push(side+'Invalid arm length');
 }
 return flags;
}
function checkObstacleClearance(id,res){
 const flags=[];
 if(id==='wall-climb'||id==='ledge-pull'){
  const h=id==='wall-climb'?1.46:2.02;
  for(const b of [hips,spine,chest,head,...limbs.flatMap(l=>[l.shin,l.foot])]){
   if(b.p.x>0.03&&b.p.y<h-0.08)flags.push(b.name+' penetrates wall');
  }
 } else if(id==='slide'){
  // Only check rail clearance when the actor's head is passing directly beneath the rail bar at x = 0.
  if(Math.abs(head.p.x)<.35&&head.p.y>1.04)flags.push('Head above slide rail clearance');
 }
 return flags;
}
// Unwrap ZXY Euler angles choosing the closest equivalent branch:
// (z, x, y) === (z + pi, pi - x, y + pi).
function unwrapZXY(euler,prev){
 const d1=[euler.z*180/pi,euler.x*180/pi,euler.y*180/pi];
 const d2=[euler.z*180/pi+180,180-euler.x*180/pi,euler.y*180/pi+180];
 if(!prev)return d1;
 const fit=cand=>cand.map((deg,j)=>deg+360*Math.round((prev[j]-deg)/360));
 const c1=fit(d1), c2=fit(d2);
 const cost=c=>c.reduce((acc,v,j)=>acc+(v-prev[j])*(v-prev[j]),0);
 return cost(c2)<cost(c1)?c2:c1;
}
function bvh(clip,mode,fps,inPlace=false){
 const names=[],out=['HIERARCHY'],fmt=n=>Math.abs(n)<.000005?'0':n.toFixed(5),vec=v=>v.toArray().map(n=>fmt(n*100)).join(' ');
 function emit(b,tab){
  names.push(b);
  out.push(tab+(b.parent?'JOINT ':'ROOT ')+b.name,tab+'{',tab+'  OFFSET '+vec(b.off),
  tab+'  CHANNELS '+(b.parent?'3 ':'6 Xposition Yposition Zposition ')+'Zrotation Xrotation Yrotation');
  for(const child of b.kids)emit(child,tab+'  ');
  if(b.end)out.push(tab+'  End Site',tab+'  {',tab+'    OFFSET '+vec(b.end),tab+'  }');
  out.push(tab+'}');
 }
 emit(hips,'');
 const N=Math.round(clip.seconds*fps);
 out.push('MOTION','Frames: '+N,'Frame Time: '+(1/fps).toFixed(10));
 const last=new Map();let origin;
 for(let i=0;i<N;i++){
  sample(clip.id,i/fps-clip.seconds/2,mode,clip);
  origin??=hips.p.clone();
  let root=hips.p.clone();
  root.x=inPlace?0:root.x-origin.x;
  root.z-=origin.z;
  const line=[vec(root)];
  for(const b of names){
   const a=new T.Euler().setFromQuaternion(b.local,'ZXY');
   const values=unwrapZXY(a,last.get(b));
   last.set(b,values);line.push(...values.map(fmt));
  }
  out.push(line.join(' '));
 }
 return out.join('\n')+'\n';
}
function auditClip(clip,mode,fps,projectPoint){
 const N=Math.round(clip.seconds*fps);
 let extent=0,minY=10,minHeadY=10,peak=0,maxBoneErr=0,maxAng=0,maxSlip=0;
 let firstX=null,lastX=null,lastPts=null,lastQ=null,lastFeet=null,lastStance=[false,false],lastGround=0;
 const limitSet=new Set(), obsSet=new Set();
 for(let k=0;k<N;k++){
  const res=sample(clip.id,k/fps-clip.seconds/2,mode,clip);
  if(firstX===null)firstX=hips.p.x;
  lastX=hips.p.x;
  minHeadY=Math.min(minHeadY,head.p.y);
  const pts=rig.map(b=>b.p.clone());
  for(const b of rig)if(b.end)pts.push(b.end.clone().applyQuaternion(b.q).add(b.p));
  for(const rl of restLengths){
   const err=Math.abs(rl.bone.p.distanceTo(rl.bone.parent.p)-rl.len);
   if(err>maxBoneErr)maxBoneErr=err;
  }
  const curQ=rig.map(b=>b.local.clone());
  if(lastQ){
   for(let j=0;j<curQ.length;j++){
    const ang=lastQ[j].angleTo(curQ[j])*180/pi;
    if(ang>maxAng)maxAng=ang;
   }
  }
  lastQ=curQ;
  const curFeet=limbs.map(l=>l.foot.p.clone());
  if(lastFeet&&Math.abs(res.ground-lastGround)<1e-4){
   for(let li=0;li<2;li++){
    // Only measure slip between two consecutive stance frames (not airborne -> touchdown).
    if(res.isStance[li]&&lastStance[li]){
     const slip=Math.hypot(curFeet[li].x-lastFeet[li].x,curFeet[li].z-lastFeet[li].z)*fps;
     if(slip>maxSlip)maxSlip=slip;
    }
   }
  }
  lastFeet=curFeet;lastStance=[res.isStance[0],res.isStance[1]];lastGround=res.ground;
  pts.forEach((p,j)=>{
   if(![p.x,p.y,p.z].every(Number.isFinite))throw Error('Invalid joint on frame '+k);
   minY=Math.min(minY,p.y);
   if(lastPts)peak=Math.max(peak,lastPts[j].distanceTo(p));
   if(projectPoint){
    const q=projectPoint(p);
    extent=Math.max(extent,Math.abs(q.x),Math.abs(q.y));
   }
  });
  for(const w of checkJointLimits())limitSet.add(w);
  for(const w of checkObstacleClearance(clip.id,res))obsSet.add(w);
  lastPts=pts;
 }
 const warnings=[];
 if(projectPoint&&extent>=.98)warnings.push('Framing near screen edge ('+extent.toFixed(2)+')');
 if(minY<-.02)warnings.push('Joint below ground ('+minY.toFixed(3)+'m)');
 if(clip.id==='landing-roll'&&minHeadY<.14)warnings.push('Low head clearance during roll ('+minHeadY.toFixed(3)+'m)');
 if(maxBoneErr>1e-4)warnings.push('Bone-length drift ('+maxBoneErr.toExponential(1)+'m)');
 if(maxAng>65)warnings.push('Sharp rotation jump ('+maxAng.toFixed(1)+'°/frame)');
 if(maxSlip>.25)warnings.push('Stance foot slip ('+maxSlip.toFixed(2)+'m/s)');
 for(const w of limitSet)warnings.push(w);
 for(const w of obsSet)warnings.push(w);
 return {
  frames:N,
  extent:projectPoint?+extent.toFixed(4):null,
  minJointHeight:+minY.toFixed(4),
  minHeadHeight:+minHeadY.toFixed(4),
  maxJointStep:+peak.toFixed(4),
  maxAngleDeltaDeg:+maxAng.toFixed(2),
  maxBoneLengthError:+maxBoneErr.toExponential(2),
  maxFootSlipMps:+maxSlip.toFixed(3),
  rootDisplacementX:+(lastX-firstX).toFixed(4),
  warnings,
  status:warnings.length?'warn':'pass'
 };
}
