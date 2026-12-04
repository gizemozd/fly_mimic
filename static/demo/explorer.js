const $ = (id) => document.getElementById(id);
const stage = $('mujoco-demo');
const status = $('demo-status');
const activationColor = (value) => {
  const colors = [[.18,.48,1],[.13,.8,.89],[1,.68,.27],[1,.23,.2]];
  const t = Math.max(0,Math.min(1,value))*3, i = Math.min(2,Math.floor(t));
  return colors[i].map((v,k)=>v+(colors[i+1][k]-v)*(t-i));
};
let app, recording, experiment, replayPassive, physicsElapsed=0, mode='experiment', playing=true, frame=0, elapsed=0, last=0, speed=1, group='coxa', selected=-1, visible=true;
let controls=[];
const pretty = (name) => name.replace(/^LF(C|F|Tibia)_/,'').replaceAll('_',' ').replace('accesory','accessory').replace(/ (93434|93932)$/,'').replace('sterno-tergo-trochanter','sternal / tergal').replace(/^flex$/,'flexor');
const groupFor = name=>name.startsWith('LFC_')?'coxa':name.startsWith('LFF_')?'trochanter':'tibia';
function drawControls(){
  $('muscle-controls').replaceChildren();controls=[];
  recording.names.forEach((name,i)=>{
    if(groupFor(name)!==group)return;
    const row=document.createElement('div');row.className='muscle-control';
    const label=document.createElement('label');label.htmlFor=`muscle-${i}`;label.textContent=pretty(name);label.title=name;
    const value=document.createElement('output');value.htmlFor=`muscle-${i}`;
    const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='1';slider.step='.01';slider.id=`muscle-${i}`;slider.disabled=mode==='replay';
    slider.addEventListener('input',()=>{app.data.ctrl[i]=Number(slider.value);value.value=Number(slider.value).toFixed(2);});
    row.addEventListener('pointerenter',()=>selected=i);row.addEventListener('pointerleave',()=>selected=-1);
    slider.addEventListener('focus',()=>selected=i);slider.addEventListener('blur',()=>selected=-1);
    row.append(label,value,slider);$('muscle-controls').append(row);controls.push({i,slider,value});
  });
  updateReadout();
}
function updateReadout(){
 if(!app?.data)return;
 for(const c of controls){const a=mode==='replay'?app.data.act[c.i]:app.data.ctrl[c.i];c.slider.value=a;c.value.value=Number(a).toFixed(2);c.slider.style.setProperty('--fill',`${a*100}%`);c.slider.style.setProperty('--activation',`rgb(${activationColor(a).map(v=>Math.round(v*255)).join(',')})`);}
 $('frame-time').textContent=`${(mode==='replay'?recording.frames[frame].time:app.data.time).toFixed(3)} s`;
 $('timeline').value=frame;
 $('frame-count').textContent=`${frame+1} / ${recording.frames.length}`;
}
function setView(view){
 const presets={whole:[90,-10,5.4,[-.55,0,3.35]],side:[90,-5,5.4,[-.55,0,3.35]],top:[90,-88,6.7,[-.55,0,3.35]],muscles:[100,-12,3.1,[.12,.25,3.55]]};
 const [az,el,baseDistance,target]=presets[view];const d=baseDistance*Math.max(1,1.35/app.camera.aspect);const a=az*Math.PI/180,e=-el*Math.PI/180;
 app.controls.target.set(...target);app.camera.position.set(target[0]+d*Math.cos(a)*Math.cos(e),target[1]+d*Math.sin(a)*Math.cos(e),target[2]+d*Math.sin(e));app.camera.updateProjectionMatrix();app.controls.update();
 document.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
}
function syncPlay(){
 const replay=mode==='replay';
 $('demo-play').hidden=!replay;$('live-indicator').hidden=replay;
 $('timeline').hidden=!replay;$('frame-time').hidden=!replay;$('playback-speed').hidden=!replay;
 $('demo-play').textContent=playing?'Pause':'Play';$('demo-play').setAttribute('aria-label',playing?'Pause replay':'Play replay');
}
function setMode(value){
 mode=value;playing=mode==='experiment';elapsed=frame/recording.playback_fps;last=0;
 const passive=mode==='experiment'?experiment:replayPassive;
 app.model.dof_damping.set(passive.damping);
 app.model.jnt_stiffness.set(passive.stiffness);
 app.model.qpos_spring.set(passive.spring_reference);
 app.model.actuator_ctrlrange.set(passive.control_range);
 physicsElapsed=0;
 $('timeline').disabled=mode!=='replay';$('frame-count').hidden=mode!=='replay';
 document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
 $('control-label').textContent=mode==='replay'?'Activation a(t)':'Excitation u(t)';
 $('mode-note').textContent=mode==='replay'?'Saved PPO trajectory. Colors and values show simulated activation.':'Move a slider to stimulate a muscle. The leg responds immediately; colors show its resulting activation.';
 $('demo-status').textContent=mode==='replay'?'Policy replay':'Muscle experiment';
 $('zero-muscles').hidden=mode==='replay';
 if(mode==='experiment') resetExperiment();
 else {frame=0;elapsed=0;app.data.qvel.fill(0);}
 drawControls();syncPlay();
}
function resetExperiment(){
 app.mujoco.mj_resetData(app.model,app.data);
 app.data.qpos.set(experiment.rest_qpos);app.data.qpos.fill(0,7);app.data.qvel.fill(0);app.data.ctrl.fill(0);app.data.act.fill(0);physicsElapsed=0;app.mujoco.mj_forward(app.model,app.data);
}
try{
 status.textContent='Loading anatomy and physics…';
 const [engine,res,experimentRes]=await Promise.all([import('./assets/index-DyQUKGAi.js'),fetch('./static/demo/assets/rollout.json'),fetch('./static/demo/assets/experiment.json')]);
 if(!res.ok)throw new Error('The saved trajectory could not be loaded.');recording=await res.json();
 if(!experimentRes.ok)throw new Error('The muscle experiment could not be loaded.');experiment=await experimentRes.json();
 const {FlySimulation,mujoco,Texture,MeshBasicMaterial,RepeatWrapping}=engine;
 const resizeViewport=FlySimulation.prototype.onWindowResize;
 FlySimulation.prototype.onWindowResize=function(){
  const oldFit=Math.max(1,1.35/this.camera.aspect);
  resizeViewport.call(this);
  const newFit=Math.max(1,1.35/this.camera.aspect);
  this.camera.position.sub(this.controls.target).multiplyScalar(newFit/oldFit).add(this.controls.target);
  this.camera.updateProjectionMatrix();
 };
 // Dispose geometry no longer used by the current tendon meshes; bound long experiments.
 const updateDynamicMeshes=FlySimulation.prototype.updateDynMeshes;
 FlySimulation.prototype.updateDynMeshes=function(){
  updateDynamicMeshes.call(this);
  if(this.dynGeomCache.size>300){
   const live=new Set(this.dynMeshes.map(mesh=>mesh.geometry));
   for(const [key,geometry] of this.dynGeomCache)if(!live.has(geometry)){geometry.dispose();this.dynGeomCache.delete(key);}
  }
 };
 FlySimulation.prototype.render=function(now){
  if(!this.model||!this.data||!app)return;
  const dt=last?Math.min((now-last)/1000,.05):0;last=now;
  if(!visible)return;
  this.controls.update();
  if(mode==='replay'){
    if(playing)elapsed=(elapsed+dt*speed)%(recording.frames.length/recording.playback_fps);
    frame=Math.min(recording.frames.length-1,Math.floor(elapsed*recording.playback_fps));
    const row=recording.frames[frame];this.data.qpos.set(row.qpos);this.data.qpos.fill(0,7);this.data.act.set(row.activation);this.data.ctrl.set(row.excitation);mujoco.mj_forward(this.model,this.data);
  }else if(playing){
    physicsElapsed+=dt*.06;
    const steps=Math.min(100,Math.floor(physicsElapsed/this.model.opt.timestep));
    physicsElapsed-=steps*this.model.opt.timestep;
    for(let i=0;i<steps;i++)mujoco.mj_step(this.model,this.data);
    this.data.qpos.fill(0,7);this.data.qvel.fill(0,7);mujoco.mj_forward(this.model,this.data);
    if(!Array.from(this.data.qpos).every(Number.isFinite)){resetExperiment();status.textContent='Experiment reset';syncPlay();}
  }
  for(let i=0;i<this.model.nu;i++){
    const tid=this.model.actuator_trnid[2*i],c=activationColor(this.data.act[i]);
    this.model.tendon_rgba.set([...c,selected<0||selected===i?1:.35],tid*4);
  }
  mujoco.mjv_updateScene(this.model,this.data,this.mjvOption,this.mjvPerturb,this.mjvCamera,mujoco.mjtCatBit.mjCAT_ALL.value,this.mjvScene);
  this.updateBodyTransforms();this.updateDynMeshes();this.renderer.render(this.scene,this.camera);updateReadout();
 };
 app=new FlySimulation(stage);
 await app.loadScene('Fly');
 replayPassive={damping:Array.from(app.model.dof_damping),stiffness:Array.from(app.model.jnt_stiffness),spring_reference:Array.from(app.model.qpos_spring),control_range:Array.from(app.model.actuator_ctrlrange)};
 app.renderer.setPixelRatio(Math.min(devicePixelRatio,2));app.onWindowResize();
 app.scene.background.setRGB(.055,.18,.20);
 app.scene.children.filter(x=>x.isAmbientLight).forEach(x=>x.intensity=2.5);
 app.mjvOption.sitegroup.fill(0);app.mjvOption.geomgroup[3]=0;
 app.controls.minDistance=1.6;app.controls.maxDistance=12;app.controls.enablePan=false;
 app.scene.children.filter(x=>x.isSpotLight).forEach(x=>{x.intensity=22;x.position.set(1,4,8);x.castShadow=false;});
 app.geomMeshes.forEach(mesh=>{mesh.material.depthWrite=!mesh.material.transparent;mesh.material.shininess=28;});
 // A visual reference surface only: the fixed-body experiment remains contact-free.
 const floor=app.geomMeshes.find(mesh=>mesh.geometry.type==='PlaneGeometry');
 if(floor){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#17383e';ctx.fillRect(0,0,512,512);
  for(let y=0;y<4;y++)for(let x=0;x<4;x++)if((x+y)%2){ctx.fillStyle='#193b41';ctx.fillRect(x*128,y*128,128,128);}
  ctx.strokeStyle='#294b51';ctx.lineWidth=1;
  for(let i=0;i<=512;i+=128){ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,512);ctx.moveTo(0,i);ctx.lineTo(512,i);ctx.stroke();}
  ctx.strokeStyle='#3b5b61';ctx.lineWidth=2;ctx.strokeRect(0,0,512,512);
  const texture=new Texture(canvas);texture.wrapS=texture.wrapT=RepeatWrapping;texture.repeat.set(20,20);texture.anisotropy=Math.min(8,app.renderer.capabilities.getMaxAnisotropy());texture.needsUpdate=true;
  floor.material.dispose();floor.material=new MeshBasicMaterial({map:texture});floor.castShadow=false;
  floor.matrix.elements[14]=1.4;floor.matrixWorldNeedsUpdate=true;floor.name='Reference ground';
 }
 app.renderer.shadowMap.enabled=false;
 $('loading').remove();$('demo-controls').inert=false;
 $('timeline').max=recording.frames.length-1;
 setView('whole');setMode('experiment');
 $('demo-play').addEventListener('click',()=>{playing=!playing;last=0;syncPlay();});
 $('demo-reset').addEventListener('click',()=>{frame=0;elapsed=0;playing=mode==='experiment';if(mode==='experiment')resetExperiment();setView('whole');syncPlay();updateReadout();});
 $('timeline').addEventListener('input',e=>{frame=Number(e.target.value);elapsed=frame/recording.playback_fps;playing=false;syncPlay();});
 $('playback-speed').addEventListener('change',e=>speed=Number(e.target.value));
 $('zero-muscles').addEventListener('click',()=>{app.data.ctrl.fill(0);updateReadout();});
 document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
 document.querySelectorAll('[data-mode]').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
 document.querySelectorAll('[data-group]').forEach(b=>b.addEventListener('click',()=>{group=b.dataset.group;document.querySelectorAll('[data-group]').forEach(t=>t.setAttribute('aria-pressed',String(t===b)));drawControls();}));
 $('cuticle').addEventListener('input',e=>{
   const alpha=Number(e.target.value);let mi=0;
   for(let g=0;g<app.model.ngeom;g++){
    if(app.model.geom_group[g]>=3)continue;
    const mesh=app.geomMeshes[mi++];if(!mesh)continue;
    const n=String.fromCharCode(...app.model.names.subarray(app.model.name_geomadr[g],app.model.names.indexOf(0,app.model.name_geomadr[g])));
    if(n.startsWith('LF')||n.startsWith('Thorax')){mesh.material.opacity=alpha;mesh.material.transparent=alpha<1;mesh.material.depthWrite=alpha===1;mesh.material.needsUpdate=true;}
   }
   $('cuticle-value').value=`${Math.round(alpha*100)}%`;
 });
 new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;last=0;},{rootMargin:'150px'}).observe(stage);
 matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',e=>{if(e.matches&&mode==='replay'){playing=false;syncPlay();}});
 document.addEventListener('visibilitychange',()=>{visible=!document.hidden;last=0;});
 window.flyExplorer={app,get mode(){return mode},get frame(){return frame},get playing(){return playing}};
}catch(error){
 console.error(error);status.textContent='Demo unavailable';$('loading').innerHTML='<strong>The 3D demo could not start.</strong><p>Please reload in a browser with WebGL enabled. You can still watch all videos below.</p><button type="button" id="demo-retry">Try again</button>';$('demo-retry').onclick=()=>location.reload();
}
