// Studio lighting stays fixed throughout a take. The roof set uses a separate camera.
const surface=document.querySelector('canvas');
const render3D=new T.WebGLRenderer({canvas:surface,antialias:true,alpha:false,preserveDrawingBuffer:true});
render3D.setPixelRatio(1); render3D.setSize(cfg.width,cfg.height,false);
surface.addEventListener('webglcontextlost',e=>{
 e.preventDefault();
 const err=document.getElementById('error');
 if(err)err.textContent='WebGL context lost. Reload the page or reduce resolution.';
});
const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,cfg.width/cfg.height,.04,160);
const studio=new T.Group(),city=new T.Group(),body=new T.Group(),course=new T.Group();
scene.add(body,studio,city,course);
const mats=new Map(),unit=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,20,14);
function mat(c,flat=false){
 if(typeof c==='object')return c;
 const key=c+'-'+flat;
 if(!mats.has(key))mats.set(key,flat?new T.MeshBasicMaterial({color:c}):new T.MeshStandardMaterial({color:c,roughness:.74}));
 return mats.get(key);
}
function piece(parent,g,c,x,y,z,a=1,b=1,d=1){
 const m=new T.Mesh(g,mat(c)); m.position.set(x,y,z);m.scale.set(a,b,d);parent.add(m);return m;
}
function box(p,c,x,y,z,a,b,d){return piece(p,unit,c,x,y,z,a,b,d)}
function oval(p,c,x,y,z,a,b,d){return piece(p,sphere,c,x,y,z,a,b,d)}
function tube(p,c,x,y,z,r1,r2,h){return piece(p,new T.CylinderGeometry(r1,r2,h,20),c,x,y,z)}
function group(p,x=0,y=0,z=0){const g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
const gold=0xff692c,ash=0x19283b,black=0x101927,blue=0x314863,cream=0xffedd5,lime=0xe2fd6e;
const worn=0x596979;
for(const b of rig)b.g=group(body);
oval(hips.g,ash,0,.024,0,.145,.146,.193);
tube(spine.g,ash,0,-.028,0,.142,.137,.18).scale.z=1.26;
tube(spine.g,gold,0,.092,0,.162,.136,.285).scale.z=1.28;
oval(chest.g,gold,0,.033,0,.164,.159,.238);
tube(chest.g,black,0,.14,0,.091,.107,.067);
tube(neck.g,ash,0,.015,0,.073,.08,.123);
oval(head.g,ash,.014,.028,0,.119,.144,.116);
oval(head.g,black,.069,.028,0,.092,.127,.106);
oval(head.g,0x4f8997,.093,.062,0,.078,.052,.109);
oval(head.g,cream,-.013,.111,0,.15,.108,.137);
box(head.g,cream,.127,.114,0,.105,.022,.216);
const bag=group(chest.g,-.199,-.021,0);
box(bag,ash,0,0,0,.192,.373,.325);box(bag,gold,-.101,.004,0,.03,.30,.29);
box(bag,black,0,.128,0,.221,.064,.349);box(bag,lime,-.119,-.042,0,.01,.035,.28);
for(const {s,thigh,shin,foot,arm,fore,hand} of limbs){
 const a=thigh.g,k=shin.g,f=foot.g,r=arm.g,e=fore.g;
 oval(a,ash,0,-.026,0,.108,.119,.105);
 tube(a,ash,0,-.212,0,.109,.073,.397);oval(a,blue,0,-.44,0,.076,.079,.078);
 box(a,blue,0,-.21,s*.086,.123,.142,.029);box(a,gold,0,-.167,s*.102,.122,.014,.006);
 tube(k,ash,-.008,-.21,0,.077,.045,.41);oval(k,ash,-.012,-.137,0,.079,.148,.075);
 tube(k,cream,0,-.385,0,.052,.053,.123);tube(k,gold,0,-.348,0,.055,.055,.023);
 oval(f,black,.066,-.016,0,.159,.074,.071);
 oval(f,cream,.071,-.068,0,.166,.03,.076);
 box(f,gold,.065,-.025,s*.065,.098,.024,.015);
 oval(r,gold,0,-.019,0,.083,.097,.082);tube(r,gold,0,-.105,0,.084,.067,.18);
 tube(r,ash,0,-.236,0,.058,.05,.116);
 tube(r,cream,0,-.172,0,.071,.071,.024);
 oval(e,ash,0,0,0,.056,.054,.055);tube(e,blue,0,-.128,0,.059,.038,.257);
 tube(e,lime,0,-.227,0,.046,.047,.025);
 oval(hand.g,black,.01,-.041,0,.052,.084,.043);
 oval(hand.g,worn,.055,-.033,0,.022,.042,.023);
 box(chest.g,ash,.126,.069,s*.123,.03,.193,.038).rotation.z=.26;
 box(chest.g,lime,.15,.069,s*.123,.02,.027,.041);
}
const hemi=new T.HemisphereLight(0xfff6eb,0x9aacc4,1.9),sun=new T.DirectionalLight(0xffead3,2.24),rim=new T.DirectionalLight(0xc8eaff,1.1);
sun.position.set(5,8,4);rim.position.set(-4,4,-3);scene.add(hemi,sun,rim);
function shadow(){
 const c=document.createElement('canvas');c.width=c.height=128;
 const g=c.getContext('2d'),rad=g.createRadialGradient(64,64,0,64,64,64);
 rad.addColorStop(0,'rgba(7,19,28,.7)');rad.addColorStop(.58,'rgba(7,19,28,.22)');rad.addColorStop(1,'rgba(7,19,28,0)');
 g.fillStyle=rad;g.fillRect(0,0,128,128);
 const m=piece(scene,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(c),transparent:true,depthWrite:false}),0,.006,0);
 m.rotation.x=-pi/2;return m;
}
const contact=[shadow(),shadow(),shadow()];
box(studio,0xb9c8ce,0,-.102,0,72,.2,70);
const grid=new T.GridHelper(36,36,0xabbfc6,0xabbfc6);grid.material.transparent=true;grid.material.opacity=.41;studio.add(grid);
// Warm industrial skyline. Batch static boxes by material for software WebGL.
const batch=new Map();
function block(c,x,y,z,w,h,d){
 if(!batch.has(c))batch.set(c,[]);
 batch.get(c).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
}
let rngState=731;
function random(){rngState=(rngState*1664525+1013904223)>>>0;return rngState/4294967296}
const stone=[0x687482,0x6a7179,0x556578,0x495b71,0x6d7787];
for(let i=0;i<180;i++){
 let x=random()*116-53,z=random()*104-52;
 if(Math.abs(z)<8&&Math.abs(x)<18)continue;
 let h=random()*14-6,w=2+random()*4,d=2+random()*3;
 block(stone[i%5],x,h-16,z,w,32,d);
 block(0x344a63,x,h+.08,z,w+.15,.16,d+.15);
 if(i%3===0){
  block(0x51647b,x+.25,h+.52,z,1.2,1,1.6);
  block(0x354559,x,h+2,z,.065,3,.065);
 }
 for(let j=0;j<6;j++){
  block(i%8?0x344962:0xf9bd78,x,h-1.1-j*1.32,z+Math.sign(-z)*(d*.5+.025),w*.86,.43,.06);
  block(0x3a5061,x-Math.sign(x)*(w*.5+.02),h-1.1-j*1.32,z,.07,.43,d*.87);
 }
}
for(const s of [-1,1]){
 for(let i=-5;i<=5;i++){
  const x=i*5+.4;
  block(0x434f60,x,-5.75,s*6.8,4.9,10+random()*1.2,4.2);
  block(0x566476,x,-.54,s*6.8,4.96,.25,4.23);
  if(i%2===0){
   block(0x566479,x,.02,s*6.1,2.1,1.22,1.4);
   for(let j=0;j<7;j++)block(0x2e4153,x,.49-j*.129,s*5.39,1.82,.057,.032);
  }else{
   tube(city,0x405469,x,.52,s*6.8,.76,.76,2.04);
   for(let j=0;j<3;j++)tube(city,0x8494a0,x,1.24-.61*j,s*6.8,.772,.772,.056);
  }
 }
}
for(const [color,transforms] of batch){
 const m=new T.InstancedMesh(unit,mat(color),transforms.length);
 transforms.forEach((a,i)=>m.setMatrixAt(i,a));city.add(m);
}
const sky=piece(city,new T.SphereGeometry(118,36,26),new T.ShaderMaterial({
 side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 p;
 void main(){vec3 n=normalize(p);float h=smoothstep(-.09,.55,n.y);
 vec3 col=mix(vec3(1.,.66,.41),vec3(.23,.57,.81),h);
 float d=distance(n,normalize(vec3(.90,.18,-.42)));
 col+=vec3(1.,.7,.33)*(.5*exp(-d*7.)+1.8*(1.-smoothstep(.052,.055,d)));
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
 }`
}),0,0,0);
const mist=new T.FogExp2(0xffcfab,.028),whiteFog=new T.Fog(0xe4ecee,6,22);

// Skeleton visualization overlay (19 joints + parent-child bone segments + end sites).
const skelGroup=group(scene);
skelGroup.visible=false;
const skelLineMat=new T.LineBasicMaterial({color:0xdcfa70,depthTest:false,transparent:true,opacity:.95});
const skelPairs=rig.filter(b=>b.parent).map(b=>[b.parent,b]);
const skelEndBones=rig.filter(b=>b.end);
const skelPos=new Float32Array((skelPairs.length+skelEndBones.length)*2*3);
const skelGeo=new T.BufferGeometry();skelGeo.setAttribute('position',new T.BufferAttribute(skelPos,3));
const skelLines=new T.LineSegments(skelGeo,skelLineMat);skelLines.frustumCulled=false;skelLines.renderOrder=10;
skelGroup.add(skelLines);
const jointGeo=new T.SphereGeometry(.026,12,8);
const jointDots=rig.map(b=>{
 const c=b===hips?0xe9602b:b.name.startsWith('Left')?0x237dce:b.name.startsWith('Right')?0x008773:0xdcfa70;
 const m=new T.Mesh(jointGeo,new T.MeshBasicMaterial({color:c,depthTest:false,transparent:true}));
 m.renderOrder=11;skelGroup.add(m);return m;
});
function updateSkeleton(show){
 skelGroup.visible=show;
 body.traverse(o=>{if(o.isMesh)o.material.transparent=show;});
 for(const m of mats.values()){
  if(m.isMeshStandardMaterial){m.transparent=show;m.opacity=show?.32:1;}
 }
 if(!show)return;
 let k=0;
 for(const [p,c] of skelPairs){
  skelPos[k++]=p.p.x;skelPos[k++]=p.p.y;skelPos[k++]=p.p.z;
  skelPos[k++]=c.p.x;skelPos[k++]=c.p.y;skelPos[k++]=c.p.z;
 }
 for(const b of skelEndBones){
  const tip=b.end.clone().applyQuaternion(b.q).add(b.p);
  skelPos[k++]=b.p.x;skelPos[k++]=b.p.y;skelPos[k++]=b.p.z;
  skelPos[k++]=tip.x;skelPos[k++]=tip.y;skelPos[k++]=tip.z;
 }
 skelGeo.attributes.position.needsUpdate=true;
 rig.forEach((b,i)=>jointDots[i].position.copy(b.p));
}

// Center-of-mass (COM) marker and ground plumb line.
const comGroup=group(scene);comGroup.visible=false;
const comBall=new T.Mesh(new T.SphereGeometry(.052,16,12),new T.MeshBasicMaterial({color:0xff4d6d,depthTest:false,transparent:true,opacity:.95}));
comBall.renderOrder=12;comGroup.add(comBall);
const comGroundRing=new T.Mesh(new T.RingGeometry(.07,.10,24),new T.MeshBasicMaterial({color:0xff4d6d,side:T.DoubleSide,depthTest:false,transparent:true,opacity:.85}));
comGroundRing.rotation.x=-pi/2;comGroundRing.renderOrder=12;comGroup.add(comGroundRing);
const comPlumbPos=new Float32Array(6);
const comPlumbGeo=new T.BufferGeometry();comPlumbGeo.setAttribute('position',new T.BufferAttribute(comPlumbPos,3));
const comPlumb=new T.Line(comPlumbGeo,new T.LineBasicMaterial({color:0xff4d6d,depthTest:false,transparent:true,opacity:.8}));
comPlumb.frustumCulled=false;comPlumb.renderOrder=11;comGroup.add(comPlumb);
function updateCOM(show,groundLevel){
 comGroup.visible=show;
 if(!show)return;
 const c=computeCOM();
 comBall.position.copy(c);
 comGroundRing.position.set(c.x,groundLevel+.02,c.z);
 comPlumbPos[0]=c.x;comPlumbPos[1]=c.y;comPlumbPos[2]=c.z;
 comPlumbPos[3]=c.x;comPlumbPos[4]=groundLevel+.02;comPlumbPos[5]=c.z;
 comPlumbGeo.attributes.position.needsUpdate=true;
}

// Motion trajectories (last ~0.36 s of hips, hands, feet).
const traces=group(scene),trackBones=[hips,...limbs.flatMap(l=>[l.hand,l.foot])];
const tracks=trackBones.map((b,i)=>{
 const color=[0xe9602b,0x237dce,0x237dce,0x008773,0x008773][i];
 const points=new T.BufferAttribute(new Float32Array(18*3),3);
 const geo=new T.BufferGeometry();geo.setAttribute('position',points);
 const line=new T.Line(geo,new T.LineBasicMaterial({color,transparent:true,opacity:.84,depthTest:false}));
 line.frustumCulled=false;line.renderOrder=2;traces.add(line);
 const dot=oval(traces,new T.MeshBasicMaterial({color,depthTest:false,transparent:true}),0,0,0,.036,.036,.036);
 dot.renderOrder=3;
 return {b,points,dot};
});
function study(clip,t,mode,start,show){
 traces.visible=show;
 if(!show)return;
 for(let k=0;k<18;k++){
  sample(clip.id,Math.max(start,t-(17-k)/42),mode,clip);
  for(const {b,points,dot} of tracks){
   points.setXYZ(k,b.p.x,b.p.y,b.p.z);
   if(k===17){points.needsUpdate=true;dot.position.copy(b.p)}
  }
 }
}

function layout(clip,mode){
 course.clear();
 const id=clip.id, game=mode==='gameplay';
 const p=mergeParams(clip.params);
 const obs=id==='custom'?(p.obstacle||'none'):id;
 studio.visible=!game;city.visible=game;bag.visible=game&&id!=='landing-roll';
 scene.background=new T.Color(game?0xffcfab:0xe4ecee);scene.fog=game?mist:whiteFog;
 sun.color.set(game?0xffdbb0:0xfff3e3);
 function deck(a,b,y,trimA=0,trimB=0){
  const xa=a+trimA, xb=b-trimB;
  const w=xb-xa, m=(xa+xb)/2;
  if(!game&&y===0)return;
  const d=game?6.7:1.68;
  const innerD=game?d-.16:d;
  // Separate body slab and top cap vertically so side/front faces are never coplanar (eliminates z-fighting).
  box(course,game?0x566576:0x79929e,m,y-1.842,0,w,3.416,d);
  box(course,game?0x89949c:0x9bb4bb,m,y-.067,0,w,.134,d+.009);
  for(const z of [-1,1]){
   box(course,game?cream:0x3d6274,m,y+.005,z*(d/2-.095),w,.003,.045);
   box(course,gold,m,y-.135,z*(d/2+.014),w,.058,.017);
   if(game){
    box(course,0x5b6976,m,y+.1055,3.32*z,w,.21,.126);
    box(course,0xe3975a,m,y+.005,z*1.08,w,.003,.043);
    for(let j=Math.ceil(xa)+1;j<xb-.5;j+=2)
     box(course,0xffe3b6,j,y+.0125,z*.147,.42,.004,.072).rotation.y=z*.74;
   }
  }
  for(const x of [xa+.05,xb-.05])box(course,gold,x,y+.0095,0,.084,.005,innerD);
  if(game)for(let j=Math.ceil(xa);j<xb;j+=1.5)box(course,0x596774,j,y+.002,0,.014,.002,innerD);
 }
 if(obs==='precision-jump'||obs==='gap'){
  if(game){deck(-16,-.69,0);deck(.69,16,0)}
  else for(const x of [-.69,.69])box(course,0xda5c34,x,.004,0,.083,.008,1.5);
 } else if(obs==='wall-climb'||obs==='wall'||obs==='ledge-pull'||obs==='ledge'){
  const isLedge=obs==='ledge-pull'||obs==='ledge';
  deck(-16,0,0,0,.006);deck(0,16,isLedge?2.02:1.46);
 } else if(obs==='landing-roll'||obs==='drop'){
  deck(-16,-2.58,.46);deck(-2.58,16,0,.006,0);
 } else {
  deck(-16,16,0);
 }
 if(obs.includes('vault')){
  const vh=p.vaultHeight;
  const bodyH=vh-.034;
  box(course,0x38586c,0,bodyH/2,0,.48,bodyH,1.36);
  box(course,gold,0,bodyH,0,.498,.068,1.384);
  for(const z of [-1,1])box(course,0xbacace,0,.16,z*.686,.48,.042,.014);
 }
 if(obs==='slide'||obs==='rail'){
  for(const z of (game?[-1,1]:[-1]))box(course,0x364a5d,0,.57,z*.82,.096,1.14,.094);
  box(course,gold,0,1.092,game?0:-.21,.116,.108,game?1.77:1.34);
 }
}

// Optional interactive orbit state used only when view === 'free'.
const orbit={yaw:.45,pitch:.22,dist:6.6,targetY:1.15};
let dragging=false,lastPtr=[0,0];
surface.addEventListener('pointerdown',e=>{
 if(typeof currentView==='function'&&currentView()!=='free')return;
 dragging=true;lastPtr=[e.clientX,e.clientY];surface.setPointerCapture(e.pointerId);
});
surface.addEventListener('pointermove',e=>{
 if(!dragging)return;
 const dx=e.clientX-lastPtr[0], dy=e.clientY-lastPtr[1];
 lastPtr=[e.clientX,e.clientY];
 orbit.yaw-=dx*.007;
 orbit.pitch=Math.min(1.35,Math.max(-.15,orbit.pitch+dy*.006));
 if(typeof rerender==='function')rerender();
});
surface.addEventListener('pointerup',()=>{dragging=false});
surface.addEventListener('pointercancel',()=>{dragging=false});
surface.addEventListener('wheel',e=>{
 if(typeof currentView==='function'&&currentView()!=='free')return;
 e.preventDefault();
 orbit.dist=Math.min(18,Math.max(2.2,orbit.dist+e.deltaY*.005));
 if(typeof rerender==='function')rerender();
},{passive:false});

const cameraYaws={
 'walk':-.85,'sprint':-.97,'speed-vault':-.51,'kong-vault':-.72,
 'precision-jump':-1.13,'wall-climb':-.62,'ledge-pull':-.24,
 'slide':-.9,'landing-roll':-.38,'custom':-.6
};
let active='';
function draw(clip,local,mode,view,overlays={}){
 const id=clip.id, t=local-clip.seconds/2;
 const key=id+'|'+mode+'|'+JSON.stringify(clip.params||{});
 if(active!==key){layout(clip,mode);active=key}
 const showTrails=overlays.trails!==undefined?overlays.trails:mode==='reference';
 const showSkel=Boolean(overlays.skeleton);
 const showCOM=Boolean(overlays.com);
 study(clip,t,mode,-clip.seconds/2,showTrails);
 const {x,py,ground}=sample(id,t,mode,clip);
 for(const b of rig){b.g.position.copy(b.p);b.g.quaternion.copy(b.q)}
 updateSkeleton(showSkel);
 updateCOM(showCOM,ground);
 const game=mode==='gameplay',high=id==='ledge-pull'||id==='wall-climb';
 let ey=high?(id==='wall-climb'?1.75:2.04):id==='landing-roll'?1.12:1.22;
 if(game){
  const baseYaw=cameraYaws[id]??-.65;
  const idx=Math.max(0,MOVE_IDS.indexOf(id));
  const yaw=baseYaw+.18*sin(t*.66);
  const dist=(high?5.7:4.55)+.2*cos(t*.98);
  const rootY=high?(id==='wall-climb'?1.46:2.02)*step(-.7,.94,t):id==='landing-roll'?.45*(1-step(-1.1,-.35,t)):0;
  cam.fov=39;cam.position.set(x+dist*sin(yaw),2.04+rootY+.32*sin(t*.89+idx),dist*cos(yaw));
  cam.lookAt(x+.50,1.02+rootY+(id.includes('vault')||id==='precision-jump'?.38*gate(-1,-.25,.21,1,t):0),0);
  sky.position.copy(cam.position);
 } else if(view==='free'){
  const cx=id==='custom'?x:id==='ledge-pull'?.15:id==='landing-roll'?-.36:0;
  const cy=high?ey:orbit.targetY;
  cam.fov=36;
  cam.position.set(
   cx+orbit.dist*cos(orbit.pitch)*sin(orbit.yaw),
   Math.max(.18,cy+orbit.dist*sin(orbit.pitch)),
   orbit.dist*cos(orbit.pitch)*cos(orbit.yaw)
  );
  cam.lookAt(cx,cy,0);
 } else if(view==='top'){
  const middle=id==='ledge-pull'?.15:id==='landing-roll'?-.36:0;
  cam.fov=36;
  cam.position.set(middle,high?10.5:8.2,.01);
  cam.lookAt(middle,high?1.2:.4,0);
 } else {
  const middle=id==='ledge-pull'?.15:id==='landing-roll'?-.36:0;
  const sign=high?-1:1;
  let a=0, radius=high?6.84:id==='sprint'||id==='walk'?7.55:6.40;
  if(view==='side'){a=0;}
  else if(view==='left-side'){a=pi;}
  else if(view==='front'){a=sign*.97;radius=high?8.6:8.1;}
  else if(view==='back'){a=sign*2.45;radius=high?8.0:7.4;}
  else {a=sign*.39;}
  cam.fov=36;cam.position.set(middle+sin(a)*radius,ey+.42,radius*cos(a));cam.lookAt(middle,ey,0);
 }
 cam.updateProjectionMatrix();cam.updateMatrixWorld();
 for(let i=0;i<3;i++){
  const foot=i===0?hips:limbs[i-1].foot;
  const p=foot.p;
  const level=high&&p.x>=0?(id==='wall-climb'?1.46:2.02):id==='landing-roll'&&p.x<-2.58?.46:0;
  const gap=game&&id==='precision-jump'&&Math.abs(p.x)<.69;
  contact[i].visible=!gap;
  contact[i].position.set(p.x+.035,level+.016,p.z);
  contact[i].scale.set(i?.59:1.89,i?.25:.84,1);
  contact[i].material.opacity=i?.86*(1-step(.11,.42,p.y-level)):.57*(1-step(.86,2.22,py-level));
 }
 render3D.render(scene,cam);
}
