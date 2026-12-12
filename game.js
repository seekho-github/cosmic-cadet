/* ===================== COSMIC CADET — game.js ===================== */
(() => {
'use strict';
const LEVELS=window.CC_LEVELS, QUIZ=window.CC_QUIZ, DILEMMAS=window.CC_DILEMMAS;

/* ---------- Renderer / Scene / Camera ---------- */
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled = true;

const camera = new THREE.PerspectiveCamera(72, innerWidth/innerHeight, 0.1, 500);

const scene1 = new THREE.Group(); // Green Island
const scene2 = new THREE.Group(); // Moon Base
let activeGroup = scene1;
let world = new THREE.Scene();

function resize(){
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth/innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

/* ---------- Audio (procedural, no external assets) ---------- */
let actx;
function beep(freqs, dur=0.12, type='sine', gap=0.06){
  try{
    actx = actx || new (window.AudioContext||window.webkitAudioContext)();
    let t = actx.currentTime;
    freqs.forEach((f,i)=>{
      const o = actx.createOscillator(), g = actx.createGain();
      o.type=type; o.frequency.value=f;
      g.gain.value=0.001;
      o.connect(g); g.connect(actx.destination);
      const start = t + i*gap;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.18, start+0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, start+dur);
      o.start(start); o.stop(start+dur+0.02);
    });
  }catch(e){}
}
const SFX = {
  correct: ()=>beep([523,659,784],0.14,'triangle'),
  wrong: ()=>beep([220,180],0.16,'sawtooth'),
  levelup: ()=>beep([392,523,659,784,988],0.11,'triangle',0.07),
  pickup: ()=>beep([700,900],0.08,'square',0.05),
  recycle: ()=>beep([440,660],0.1,'sine'),
  sparkle: ()=>beep([880,1108,1318,1568],0.1,'triangle',0.06),
  fly: ()=>{},
  victory: ()=>beep([523,659,784,1046,1318],0.16,'triangle',0.1),
  banner: ()=>beep([600],0.08,'sine'),
};

/* ---------- View mode + astronaut skins ---------- */
const SKINS=[
  {name:'Classic White',suit:0xf2f2f7,visor:0x2a6fdb,accent:0xe0264b},
  {name:'Mission Orange',suit:0xff8a1f,visor:0x1b1464,accent:0xffffff},
  {name:'Blue Comet',suit:0x2f6bff,visor:0xffd93b,accent:0xffffff},
  {name:'Pink Nebula',suit:0xff7ac8,visor:0x5b2a86,accent:0xfff2a8},
  {name:'Green Ranger',suit:0x2fbf71,visor:0x0b3d2e,accent:0xffd93b},
  {name:'Golden Star',suit:0xffd23f,visor:0xe0264b,accent:0x1b1464}];
let view3p=false, skinIdx=0, avatar=null, avatarFace=Math.PI, walkPhase=0;
try{ view3p=localStorage.getItem('cc_view')==='3'; skinIdx=Math.min(SKINS.length-1,+localStorage.getItem('cc_skin')||0); }catch(e){}
function saveView(){ try{ localStorage.setItem('cc_view',view3p?'3':'1'); localStorage.setItem('cc_skin',skinIdx); }catch(e){} }
function makeAvatarGroup(si){
  const s=SKINS[si]||SKINS[0], g=new THREE.Group(), M=c=>new THREE.MeshLambertMaterial({color:c,emissive:c,emissiveIntensity:0.4});
  const add=(geo,mat,x,y,z)=>{ const m=new THREE.Mesh(geo,mat); m.position.set(x,y,z); g.add(m); return m; };
  add(new THREE.BoxGeometry(0.7,0.85,0.45),M(s.suit),0,1.05,0);
  add(new THREE.SphereGeometry(0.4,18,14),M(s.suit),0,1.8,0);
  const v=add(new THREE.SphereGeometry(0.3,16,12),new THREE.MeshLambertMaterial({color:s.visor,emissive:s.visor,emissiveIntensity:0.35}),0,1.82,0.27); v.scale.set(1,0.75,0.6);
  add(new THREE.BoxGeometry(0.5,0.7,0.28),M(s.accent),0,1.1,-0.36);
  add(new THREE.BoxGeometry(0.74,0.12,0.49),M(s.accent),0,0.68,0);
  const flame=add(new THREE.ConeGeometry(0.16,0.6,10),new THREE.MeshBasicMaterial({color:0xffa31a}),0,0.5,-0.36); flame.rotation.x=Math.PI; flame.visible=false;
  const limb=(w,h,x,y)=>{ const p=new THREE.Group(); const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),M(s.suit)); m.position.y=-h/2; p.add(m); p.position.set(x,y,0); g.add(p); return p; };
  g.userData={flame,armL:limb(0.22,0.7,-0.46,1.4),armR:limb(0.22,0.7,0.46,1.4),legL:limb(0.28,0.72,-0.18,0.72),legR:limb(0.28,0.72,0.18,0.72)};
  g.scale.setScalar(0.8); return g;
}
function buildAvatar(){
  if(avatar) world.remove(avatar);
  const g=makeAvatarGroup(skinIdx); g.visible=view3p; world.add(g); avatar=g; nameSprite=null; makeNameSprite();
}

function updateAvatar(dt){
  if(!avatar) return; avatar.visible=view3p; if(!view3p) return;
  avatar.position.set(player.x,player.y,player.z);
  const sp=Math.hypot(player.vx,player.vz);
  if(sp>0.4){ let d=Math.atan2(player.vx,player.vz)-avatarFace; d=Math.atan2(Math.sin(d),Math.cos(d)); avatarFace+=d*Math.min(1,dt*10); }
  avatar.rotation.y=avatarFace;
  walkPhase+=sp*dt*2.2; const u=avatar.userData, air=!player.grounded;
  const sw=air?0.6:Math.sin(walkPhase*3)*Math.min(1,sp/3)*0.8;
  u.armL.rotation.x=sw; u.armR.rotation.x=-sw; u.legL.rotation.x=-sw; u.legR.rotation.x=sw;
  const fl=state.scene!=='green'&&state.hasJetpack&&input.jumpHeld&&state.jetpackFuel>0;
  u.flame.visible=fl; if(fl) u.flame.scale.y=0.8+Math.random()*0.5;
}
function setView(v3){ view3p=v3; saveView(); document.getElementById('skinBtn').style.display=(v3&&started)?'block':'none';
  document.getElementById('viewBtn').textContent=v3?'👁 FIRST PERSON':'🧑‍🚀 THIRD PERSON'; if(avatar) avatar.visible=v3; refreshName(); }
function setSkin(i){ skinIdx=((i%SKINS.length)+SKINS.length)%SKINS.length; saveView(); buildAvatar();
  [...document.querySelectorAll('.skinChip')].forEach((c,k)=>c.classList.toggle('on',k===skinIdx)); }

/* ---------- Player name tag (floats over the astronaut's head) ---------- */
const FONTS=[
  {name:'Friendly', css:'"Fredoka","Trebuchet MS",sans-serif', w:'700'},
  {name:'Comic',    css:'"Bangers","Impact",sans-serif', w:'400'},
  {name:'Fancy',    css:'"Pacifico","Brush Script MT",cursive', w:'400'},
  {name:'Space',    css:'"Orbitron","Courier New",monospace', w:'800'},
  {name:'Retro',    css:'"Press Start 2P","Courier New",monospace', w:'400'},
  {name:'Storybook',css:'Georgia,"Times New Roman",serif', w:'700'}];
let playerName='', fontIdx=0, nameSprite=null;
try{ playerName=cleanName(localStorage.getItem('cc_name')||''); fontIdx=Math.min(FONTS.length-1,+localStorage.getItem('cc_font')||0); }catch(e){}
function cleanName(s){ return String(s).replace(/[<>&"]/g,'').replace(/\s+/g,' ').trim().slice(0,14); }
function saveName(){ try{ localStorage.setItem('cc_name',playerName); localStorage.setItem('cc_font',fontIdx); }catch(e){} }
function createNameSprite(text,fi){
  const f=FONTS[fi]||FONTS[0], px=72, c=document.createElement('canvas'), x=c.getContext('2d');
  x.font=f.w+' '+px+'px '+f.css; const tw=Math.ceil(x.measureText(text).width);
  c.width=Math.max(160,tw+70); c.height=px+56;
  x.font=f.w+' '+px+'px '+f.css; x.textAlign='center'; x.textBaseline='middle';
  const r=c.height/2-4; x.beginPath(); x.moveTo(4+r,4); x.arcTo(c.width-4,4,c.width-4,c.height-4,r); x.arcTo(c.width-4,c.height-4,4,c.height-4,r); x.arcTo(4,c.height-4,4,4,r); x.arcTo(4,4,c.width-4,4,r); x.closePath();
  x.fillStyle='rgba(27,20,100,0.82)'; x.fill(); x.lineWidth=6; x.strokeStyle='#fff6e9'; x.stroke();
  x.lineWidth=8; x.strokeStyle='#1b1464'; x.strokeText(text,c.width/2,c.height/2+4); x.fillStyle='#ffc93c'; x.fillText(text,c.width/2,c.height/2+4);
  const tex=new THREE.CanvasTexture(c); if(THREE.SRGBColorSpace) tex.colorSpace=THREE.SRGBColorSpace;
  const spr=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthTest:false,fog:false}));
  spr.renderOrder=999; const hgt=0.62; spr.scale.set(hgt*c.width/c.height,hgt,1); spr.position.set(0,2.65,0);
  return spr;
}
function disposeSprite(s){ if(!s) return; if(s.parent) s.parent.remove(s); s.material.map.dispose(); s.material.dispose(); }
function fontReady(fi,cb){ const f=FONTS[fi]||FONTS[0]; try{ document.fonts.load(f.w+' 40px '+f.css.split(',')[0],'Aa').then(cb).catch(()=>{}); }catch(e){} }
// Basic kid-safety filter for names shown to other players. It is a short list, so extend it for your audience.
const BAD_WORDS=['fuck','fck','phuck','shit','bitch','cunt','dick','penis','vagina','pussy','slut','whore','porn','nude','boob','nazi','hitler','rape','nigg','fagg','retard','bastard','asshole','arsehole','suicide',
  // common Hindi/Hinglish
  'chutiya','chutia','madarchod','behenchod','bhenchod','bhosd','gaandu','harami','kutta','kamina'];
function nameOK(s){
  const t=String(s).toLowerCase().replace(/[@]/g,'a').replace(/[$]/g,'s').replace(/0/g,'o').replace(/[1!|]/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/7/g,'t').replace(/[^a-z]/g,'');
  const u=t.replace(/(.)\1+/g,'$1');                    // "fuuuck" -> "fuck"
  return !BAD_WORDS.some(w=>t.includes(w)||u.includes(w.replace(/(.)\1+/g,'$1')));
}
if(playerName&&!nameOK(playerName)) playerName='';     // ignore a saved name that fails the filter
function makeNameSprite(){
  disposeSprite(nameSprite); nameSprite=null;
  if(!playerName||!avatar) return;
  nameSprite=createNameSprite(playerName,fontIdx); avatar.add(nameSprite);
}
function refreshName(){
  const f=FONTS[fontIdx];
  const badge=document.getElementById('nameBadge');
  badge.textContent=playerName; badge.style.fontFamily=f.css; badge.style.fontWeight=f.w;
  badge.style.display=(playerName&&!view3p&&started)?'block':'none';
  makeNameSprite();
  // web fonts may still be downloading: redraw once the chosen font is ready (falls back to the stack if offline)
  try{ document.fonts.load(f.w+' 40px '+f.css.split(',')[0], playerName||'A').then(()=>{ if(FONTS[fontIdx]===f) makeNameSprite(); }).catch(()=>{}); }catch(e){}
}
function setName(n){
  let c=cleanName(n); const bad=!!c&&!nameOK(c); if(bad) c='';         // blocked names are never shown or sent
  playerName=c; saveName(); refreshName();
  document.querySelectorAll('.nameWarn').forEach(w=>{ w.textContent=bad?'Please pick a different name 🙂':''; });
  document.querySelectorAll('#nameInput,#nameInput2').forEach(i=>{ if(document.activeElement!==i) i.value=playerName; }); }
function setFont(i){ fontIdx=((i%FONTS.length)+FONTS.length)%FONTS.length; saveName(); refreshName();
  document.querySelectorAll('.fontChip').forEach(c=>c.classList.toggle('on',+c.dataset.f===fontIdx)); }

/* ---------- Helpers ---------- */
function box(w,h,d,color,x,y,z,opts={}){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshLambertMaterial({color, ...opts}));
  m.position.set(x,y,z); m.castShadow=true; m.receiveShadow=true;
  return m;
}
function cyl(r,h,color,x,y,z){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,20), new THREE.MeshLambertMaterial({color, emissive:color, emissiveIntensity:0.25}));
  m.position.set(x,y,z); m.castShadow=true;
  return m;
}
function starMesh(color,x,y,z){
  const shape = new THREE.Shape();
  const spikes=5, outerR=0.5, innerR=0.22;
  for(let i=0;i<spikes*2;i++){
    const r = i%2===0?outerR:innerR;
    const a = (i/(spikes*2))*Math.PI*2 - Math.PI/2;
    const px=Math.cos(a)*r, py=Math.sin(a)*r;
    i===0?shape.moveTo(px,py):shape.lineTo(px,py);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape,{depth:0.14,bevelEnabled:true,bevelSize:0.03,bevelThickness:0.03});
  const mat = new THREE.MeshStandardMaterial({color, emissive:color, emissiveIntensity:0.6, metalness:0.3, roughness:0.3});
  const m = new THREE.Mesh(geo,mat);
  m.position.set(x,y,z);
  m.rotation.x = Math.PI/2 * 0.15;
  return m;
}
function dist2D(a,b){ const dx=a.x-b.x, dz=a.z-b.z; return Math.sqrt(dx*dx+dz*dz); }

/* ================================================================
   PLAYER
   ================================================================ */
const player = {
  x:0, y:0, z:5, vy:0, vx:0, vz:0, yaw:Math.PI, pitch:0,
  grounded:false, radius:0.4, eyeHeight:1.6,
};
const state = {
  scene:'green', gravity:9.8, jetpackFuel:0, hasJetpack:false, jetpackPower:1.0,
  fuelDrain:15, carryingTrash:null, roverHelping:false, roverChosen:false,
  starsCollected:0, star1Done:false, star2Done:false, star3Done:false,
  scalePadDone:false, flying:false, victoryShown:false, level:-1, lvlDone:false, sorted:0, recycled:0, heat:0, friendMet:false,
};

/* ---------- Touch / mouse input ---------- */
function levelKey(){ return state.scene==='x'?'x'+state.level:state.scene==='moon'?'m':'g'; }
const input = { moveX:0, moveY:0, lookDX:0, lookDY:0, jumpHeld:false };

// Joystick
const joyZone = document.getElementById('joyZone');
const joyBase = document.getElementById('joyBase');
const joyStick = document.getElementById('joyStick');
let joyTouchId = null, joyOrigin = {x:0,y:0};
function joyStart(id,x,y){
  joyTouchId = id; joyOrigin = {x,y};
  joyBase.style.display='block';
  joyBase.style.left = (x-55)+'px'; joyBase.style.top=(y-55)+'px';
  joyStick.style.left='30px'; joyStick.style.top='30px';
}
function joyMove(x,y){
  let dx=x-joyOrigin.x, dy=y-joyOrigin.y;
  const max=55;
  const len=Math.hypot(dx,dy);
  if(len>max){ dx=dx/len*max; dy=dy/len*max; }
  joyStick.style.left=(30+dx)+'px'; joyStick.style.top=(30+dy)+'px';
  input.moveX = dx/max; input.moveY = dy/max;
}
function joyEnd(){
  joyTouchId=null; joyBase.style.display='none';
  input.moveX=0; input.moveY=0;
}
joyZone.addEventListener('touchstart', e=>{
  const t=e.changedTouches[0]; joyStart(t.identifier,t.clientX,t.clientY); e.preventDefault();
},{passive:false});
joyZone.addEventListener('touchmove', e=>{
  for(const t of e.changedTouches){ if(t.identifier===joyTouchId) joyMove(t.clientX,t.clientY); }
  e.preventDefault();
},{passive:false});
joyZone.addEventListener('touchend', e=>{
  for(const t of e.changedTouches){ if(t.identifier===joyTouchId) joyEnd(); }
});
// mouse fallback for desktop testing
let mouseDown=false;
joyZone.addEventListener('mousedown', e=>{ mouseDown=true; joyStart('m',e.clientX,e.clientY); });
addEventListener('mousemove', e=>{ if(mouseDown) joyMove(e.clientX,e.clientY); });
addEventListener('mouseup', ()=>{ if(mouseDown){ mouseDown=false; joyEnd(); }});

// Look zone
const lookZone = document.getElementById('lookZone');
let lookTouchId=null, lookLast={x:0,y:0};
lookZone.addEventListener('touchstart', e=>{
  const t=e.changedTouches[0]; lookTouchId=t.identifier; lookLast={x:t.clientX,y:t.clientY};
});
lookZone.addEventListener('touchmove', e=>{
  for(const t of e.changedTouches){
    if(t.identifier===lookTouchId){
      const dx=t.clientX-lookLast.x, dy=t.clientY-lookLast.y;
      lookLast={x:t.clientX,y:t.clientY};
      player.yaw -= dx*0.0032;
      player.pitch = Math.max(-0.6,Math.min(0.6, player.pitch - dy*0.0032));
    }
  }
  e.preventDefault();
},{passive:false});
lookZone.addEventListener('touchend', e=>{
  for(const t of e.changedTouches){ if(t.identifier===lookTouchId) lookTouchId=null; }
});
let dragLook=false;
lookZone.addEventListener('mousedown', e=>{ dragLook=true; lookLast={x:e.clientX,y:e.clientY}; });
addEventListener('mousemove', e=>{
  if(dragLook){
    const dx=e.clientX-lookLast.x, dy=e.clientY-lookLast.y;
    lookLast={x:e.clientX,y:e.clientY};
    player.yaw -= dx*0.0032;
    player.pitch = Math.max(-0.6,Math.min(0.6, player.pitch - dy*0.0032));
  }
});
addEventListener('mouseup', ()=>dragLook=false);

// Jump / Fly button
const jumpBtn = document.getElementById('jumpBtn');
function setJump(v){ input.jumpHeld=v; }
jumpBtn.addEventListener('touchstart', e=>{ setJump(true); e.preventDefault(); },{passive:false});
jumpBtn.addEventListener('touchend', e=>{ setJump(false); e.preventDefault(); },{passive:false});
jumpBtn.addEventListener('mousedown', ()=>setJump(true));
addEventListener('mouseup', ()=>setJump(false));

// Interact button
const interactBtn = document.getElementById('interactBtn');
let interactPressed=false;
interactBtn.addEventListener('touchstart', e=>{ interactPressed=true; e.preventDefault(); },{passive:false});
interactBtn.addEventListener('mousedown', ()=>interactPressed=true);
joyZone.addEventListener('touchcancel', joyEnd);
lookZone.addEventListener('touchcancel', ()=>{lookTouchId=null;});
jumpBtn.addEventListener('touchcancel', ()=>setJump(false));
const keys={};
function kb(){ if(joyTouchId!==null||mouseDown) return;
  input.moveX=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0);
  input.moveY=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0); }
addEventListener('keydown',e=>{ if(e.target.tagName==='INPUT') return; keys[e.code]=true;
  if(e.code==='Space'){ setJump(true); e.preventDefault(); } if(e.code==='KeyE') interactPressed=true; if(e.code==='KeyR') player.pitch=0; if(e.code==='KeyV') setView(!view3p); kb(); });
// If the mouse button was released outside the window (or focus was lost) the game never hears 'mouseup' - recover.
addEventListener('mousemove',e=>{ if(!(e.buttons&1)){ if(mouseDown){ mouseDown=false; joyEnd(); } dragLook=false; if(!keys.Space) setJump(false); } });
addEventListener('blur',()=>{ mouseDown=false; dragLook=false; joyEnd(); setJump(false); for(const k in keys) keys[k]=false; });
addEventListener('keyup',e=>{ keys[e.code]=false; if(e.code==='Space') setJump(false); kb(); });

/* ---------- Banner ---------- */
const bannerEl = document.getElementById('banner');
let bannerTimer=null;
function showBanner(msg, playSound=true){
  bannerEl.textContent = msg;
  bannerEl.classList.add('show');
  if(playSound) SFX.banner();
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(()=>bannerEl.classList.remove('show'), 3200);
}

/* ---------- HUD updates ---------- */
const starCountEl = document.getElementById('starCount');
const fuelFillEl = document.getElementById('fuelFill');
const fuelBadge = document.getElementById('fuelBadge');
function updateHud(){
  starCountEl.textContent = state.starsCollected;
  const need=(state.scene==='x'&&curDef)?(curDef.need!==undefined?curDef.need:curDef.stars.length):3;
  document.getElementById('starMax').textContent=need;
  document.getElementById('heatBadge').style.display=(state.scene==='x'&&curDef&&curDef.kind==='ice')?'flex':'none';
  fuelFillEl.style.width = Math.max(0,Math.min(100,state.jetpackFuel))+'%';
  fuelBadge.style.display = state.scene!=='green' ? 'flex' : 'none';
  document.getElementById('starBadge').style.display = (state.scene==='green'||(state.scene==='x'&&curDef&&need===0)) ? 'none' : 'flex';
  jumpBtn.classList.toggle('flying', state.hasJetpack);
  jumpBtn.textContent = state.hasJetpack ? 'FLY' : 'JUMP';
}

/* ================================================================
   LEVEL 1 — GREEN ISLAND
   ================================================================ */
const l1 = { platforms:[{minX:-7.5,maxX:7.5,minZ:-7.5,maxZ:7.5,topY:0}], walls:[], triggers:[] };

function buildGreenIsland(){
  const sky = new THREE.Mesh(new THREE.SphereGeometry(120,16,16), new THREE.MeshBasicMaterial({color:0x6ec3ff, side:THREE.BackSide}));
  scene1.add(sky);
  scene1.add(new THREE.HemisphereLight(0xffffff,0x557733,1.0));
  const sun = new THREE.DirectionalLight(0xffffff,0.9); sun.position.set(10,20,6); sun.castShadow=true;
  scene1.add(sun);

  const floor = box(15,0.4,15, 0x4fae4f, 0,-0.2,0); floor.receiveShadow=true;
  scene1.add(floor);
  // simple grass block texture look via grid lines
  const grid = new THREE.GridHelper(15,15,0x2f8a3d,0x2f8a3d);
  grid.position.y=0.01; scene1.add(grid);

  // decorative bushes
  for(let i=0;i<10;i++){
    const bx=(Math.random()-0.5)*13, bz=(Math.random()-0.5)*13;
    if(Math.hypot(bx,bz)<2) continue;
    const bush = cyl(0.5,0.6,0x2f8a3d,bx,0.3,bz);
    bush.geometry = new THREE.SphereGeometry(0.5,8,8);
    scene1.add(bush);
  }

  const scalePad = box(2,0.15,2, 0xfff23c, 0,0.08,-3,{emissive:0xfff23c,emissiveIntensity:0.4});
  scene1.add(scalePad);
  l1.triggers.push({mesh:scalePad, x:0,z:-3, r:1.4, type:'scalepad'});

  const coin = cyl(0.5,0.18, 0xffd93b, 3,0.9,3);
  coin.rotation.z = Math.PI/2;
  coin.material.emissive = new THREE.Color(0xffbb00); coin.material.emissiveIntensity=0.5;
  coin.visible=false;
  scene1.add(coin);
  l1.triggers.push({mesh:coin, x:3,z:3, r:1.1, type:'coin'});
  l1.coin = coin;

  // portal ring decoration under coin spot (subtle glow disc)
  const portal = new THREE.Mesh(new THREE.RingGeometry(0.9,1.1,24), new THREE.MeshBasicMaterial({color:0xffd93b, side:THREE.DoubleSide, transparent:true, opacity:0.5}));
  portal.rotation.x=-Math.PI/2; portal.position.set(3,0.05,3); portal.visible=false;
  scene1.add(portal); l1.portal = portal;
}

/* ================================================================
   LEVEL 2 — MOON BASE
   ================================================================ */
const l2 = { platforms:[{minX:-15,maxX:15,minZ:-15,maxZ:15,topY:0}], walls:[], triggers:[] };

function moonBlockGrid(parent){
  const g = new THREE.GridHelper(30,30,0x777788,0x555566);
  g.position.y=0.011; parent.add(g);
}

function buildMoonBase(){
  scene2.add(new THREE.AmbientLight(0x8888ff,0.55));
  const starLight = new THREE.DirectionalLight(0xffffff,0.8); starLight.position.set(-10,25,10); starLight.castShadow=true;
  scene2.add(starLight);

  // starfield
  const starsGeo = new THREE.BufferGeometry();
  const starPos = [];
  for(let i=0;i<800;i++){
    starPos.push((Math.random()-0.5)*300,Math.random()*150+5,(Math.random()-0.5)*300);
  }
  starsGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos,3));
  scene2.add(new THREE.Points(starsGeo, new THREE.PointsMaterial({color:0xffffff,size:0.7})));

  const floor = box(30,0.4,30, 0xb9b9c4, 0,-0.2,0);
  scene2.add(floor);
  moonBlockGrid(scene2);

  // craters (decor)
  for(let i=0;i<14;i++){
    const cx=(Math.random()-0.5)*26, cz=(Math.random()-0.5)*26;
    const cr = 0.5+Math.random()*1.3;
    const ring = new THREE.Mesh(new THREE.RingGeometry(cr*0.6,cr,16), new THREE.MeshLambertMaterial({color:0x9a9aa6, side:THREE.DoubleSide}));
    ring.rotation.x=-Math.PI/2; ring.position.set(cx,0.02,cz);
    scene2.add(ring);
  }

  /* ---- Spawn / launch pad [0,0] ---- */
  const pad = box(4,0.3,4, 0xcfd3e6, 0,0.15,0);
  scene2.add(pad); l2.platforms.push({minX:-2,maxX:2,minZ:-2,maxZ:2,topY:0.3});
  const jetpack = new THREE.Group();
  jetpack.add(box(0.5,0.7,0.3, 0xe0264b, 0,0,0));
  jetpack.add(box(0.5,0.7,0.3, 0xffffff, 0,0,-0.18));
  jetpack.position.set(0,1.1,0);
  scene2.add(jetpack);
  l2.triggers.push({mesh:jetpack, x:0,z:0, r:1.2, type:'jetpack'});
  l2.jetpackMesh = jetpack;

  /* ---- Zone A: Rover Ditch [-10,-10] ---- */
  const dgx=-10, dgz=-10;
  scene2.add(box(10,0.3,10, 0xa2a2ae, dgx,0.15,dgz)); l2.platforms.push({minX:dgx-5,maxX:dgx+5,minZ:dgz-5,maxZ:dgz+5,topY:0.3});
  const wallH=3, wallY=wallH/2+0.15;
  const wN = box(10,wallH,0.6, 0x8d8d99, dgx,wallY,dgz-5);
  const wE = box(0.6,wallH,10, 0x8d8d99, dgx+5,wallY,dgz);
  const wW = box(0.6,wallH,10, 0x8d8d99, dgx-5,wallY,dgz);
  scene2.add(wN,wE,wW);
  l2.walls.push({minX:dgx-5.3,maxX:dgx-4.7,minZ:dgz-5,maxZ:dgz+5,topY:wallH});
  l2.walls.push({minX:dgx+4.7,maxX:dgx+5.3,minZ:dgz-5,maxZ:dgz+5,topY:wallH});
  l2.walls.push({minX:dgx-5,maxX:dgx+5,minZ:dgz-5.3,maxZ:dgz-4.7,topY:wallH});

  const rover = new THREE.Group();
  const roverBody = box(0.9,0.6,1.1, 0xdedede, 0,0.4,0);
  const roverHead = box(0.5,0.4,0.4, 0xff8fc7, 0,0.85,0.3);
  const antenna = cyl(0.03,0.5,0xe0264b, 0,1.2,0.3);
  rover.add(roverBody, roverHead, antenna);
  rover.position.set(dgx+1.5, 0, dgz+1.5);
  scene2.add(rover);
  l2.roverGroup = rover;
  l2.triggers.push({mesh:rover, x:dgx+1.5, z:dgz+1.5, r:1.6, type:'rover'});

  const star1 = starMesh(0xffd93b, dgx-1.5, 1.1, dgz-1.5);
  scene2.add(star1);
  l2.triggers.push({mesh:star1, x:dgx-1.5, z:dgz-1.5, r:1.0, type:'star1'});
  l2.star1 = star1;

  /* ---- Zone B: High Peaks [10,-10] ---- */
  const px=10, pz=-10;
  let prevTopY=0;
  const tierDefs = [ {s:9,h:1.6}, {s:6.5,h:1.6}, {s:4,h:1.6}, {s:2.2,h:1.6} ];
  tierDefs.forEach(t=>{
    const topY = prevTopY + t.h;
    const centerY = prevTopY + t.h/2;
    const m = box(t.s,t.h,t.s, 0xbfbfcc, px,centerY,pz);
    scene2.add(m);
    l2.platforms.push({minX:px-t.s/2,maxX:px+t.s/2,minZ:pz-t.s/2,maxZ:pz+t.s/2,topY});
    prevTopY = topY;
  });
  const star2 = starMesh(0xff8fc7, px, prevTopY+0.9, pz);
  scene2.add(star2);
  l2.triggers.push({mesh:star2, x:px, z:pz, r:1.2, type:'star2'});
  l2.star2 = star2;

  /* ---- Zone C: Recycling Depot [10,10] ---- */
  const rx=10, rz=10;
  scene2.add(box(9,0.25,9, 0x8fd3ff, rx,0.12,rz)); l2.platforms.push({minX:rx-4.5,maxX:rx+4.5,minZ:rz-4.5,maxZ:rz+4.5,topY:0.25});
  const bin = new THREE.Group();
  bin.add(box(1.2,1.4,1.2, 0x2196d8, 0,0.7,0));
  bin.add(box(1.4,0.15,1.4, 0x1565a0, 0,1.42,0));
  bin.position.set(rx+2.5, 0, rz+2.5);
  scene2.add(bin);
  l2.triggers.push({mesh:bin, x:rx+2.5, z:rz+2.5, r:1.5, type:'bin'});

  l2.trashItems = [];
  const trashSpots = [[-2.5,-2.5],[-1,1.5],[2,-1.5],[0.5,2.5],[-2.8,1]];
  trashSpots.forEach(([ox,oz],i)=>{
    const t = box(0.5,0.5,0.5, 0x3ee06a, rx+ox, 0.3, rz+oz, {emissive:0x3ee06a, emissiveIntensity:0.35});
    scene2.add(t);
    const trig = {mesh:t, x:rx+ox, z:rz+oz, r:0.9, type:'trash', id:i, active:true};
    l2.triggers.push(trig);
    l2.trashItems.push(trig);
  });

  /* ---- Zone D: Deep Crater [-10,10] ---- */
  const cx=-10, cz=10;
  scene2.add(box(9,0.2,9, 0x9a9aa8, cx,0.1,cz)); l2.platforms.push({minX:cx-4.5,maxX:cx+4.5,minZ:cz-4.5,maxZ:cz+4.5,topY:0.2});
  // low decorative rim
  for(let a=0;a<16;a++){
    const ang=(a/16)*Math.PI*2, rr=5;
    const rx2=cx+Math.cos(ang)*rr, rz2=cz+Math.sin(ang)*rr;
    scene2.add(box(0.8,0.5,0.8, 0x87879a, rx2,0.25,rz2));
  }
  const star3 = starMesh(0x9dff8f, cx, 1.1, cz);
  scene2.add(star3);
  l2.triggers.push({mesh:star3, x:cx, z:cz, r:1.1, type:'star3'});
  l2.star3 = star3;

  /* ---- celebration stage (hidden until finale) ---- */
  const stage = new THREE.Group();
  stage.add(box(4,0.6,4, 0xffc93c, 0,0.3,0));
  stage.add(box(1,1.4,1, 0xe0264b, 0,1.3,0));
  stage.visible=false;
  stage.position.set(cx,0,cz+3);
  scene2.add(stage);
  l2.stage = stage;
}

/* ================================================================
   Ground / collision resolution
   ================================================================ */
function groundHeight(levelData, x, z){
  let top = levelData.void ? -999 : 0;
  levelData.platforms.forEach(p=>{
    if(x>=p.minX && x<=p.maxX && z>=p.minZ && z<=p.maxZ) top = Math.max(top, p.topY);
  });
  return top;
}
function resolveWalls(levelData, pos){
  levelData.walls.forEach(w=>{
    if(pos.y+1.4 < w.topY && pos.x>w.minX-player.radius && pos.x<w.maxX+player.radius && pos.z>w.minZ-player.radius && pos.z<w.maxZ+player.radius){
      // push out along smallest overlap axis
      const overlaps = [
        {axis:'x', dir:-1, val: (w.minX-player.radius)-pos.x},
        {axis:'x', dir:1, val: (w.maxX+player.radius)-pos.x},
        {axis:'z', dir:-1, val: (w.minZ-player.radius)-pos.z},
        {axis:'z', dir:1, val: (w.maxZ+player.radius)-pos.z},
      ].sort((a,b)=>Math.abs(a.val)-Math.abs(b.val));
      const best = overlaps[0];
      if(best.axis==='x') pos.x += best.val; else pos.z += best.val;
    }
  });
}

/* ================================================================
   Modals
   ================================================================ */
const quizModal = document.getElementById('quizModal');
const roverModal = document.getElementById('roverModal');
const victoryModal = document.getElementById('victoryModal');
let modalOpen = false;
function openModal(el){ el.classList.add('show'); modalOpen=true; }
function closeModal(el){ el.classList.remove('show'); modalOpen=false; }

const quizOpts=document.getElementById('quizOpts'), quizFb=document.getElementById('feedback'), quizHint=document.getElementById('quizHint');
let quizItem=null;
function shuffle(a){ for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
const pools=new Map();
function pick(bank){ let p=pools.get(bank); if(!p||!p.length){ p=shuffle(bank.slice()); pools.set(bank,p); } return p.pop(); } // no repeats until the bank is used up
function showHint(){ if(quizItem) quizHint.textContent='💡 Hint: '+quizItem[3]; }
function askQuiz(title,item,onRight){
  quizItem=item;
  document.getElementById('quizTitle').textContent=title; document.getElementById('quizQ').textContent=item[0];
  quizFb.textContent=''; quizHint.textContent=''; quizOpts.innerHTML='';
  shuffle([item[1],...item[2]].map((t,i)=>({t,ok:i===0}))).forEach(o=>{
    const b=document.createElement('button'); b.className='choiceBtn'; b.textContent=o.t;
    b.onclick=()=>{
      if(o.ok){ SFX.correct(); quizFb.style.color='#1b8a3a'; quizFb.textContent='Correct! 🎉';
        [...quizOpts.children].forEach(x=>x.disabled=true);
        setTimeout(()=>{ closeModal(quizModal); player.pitch=0; onRight(); },700); }
      else { SFX.wrong(); b.disabled=true; b.style.opacity=.4; quizFb.style.color='#e0264b'; quizFb.textContent='Not quite. Try again!'; showHint(); }
    };
    quizOpts.appendChild(b);
  });
  openModal(quizModal);
}
document.getElementById('hintBtn').onclick=showHint;
document.getElementById('laterBtn').onclick=()=>{ closeModal(quizModal); player.pitch=0; };

document.getElementById('roverA').addEventListener('click', ()=>{
  closeModal(roverModal);
  state.jetpackFuel = Math.max(0, state.jetpackFuel-20);
  state.roverHelping = true;
  SFX.recycle();
  SFX.sparkle(); showBanner('Ding-ding! 🔔 The Rover chimes happily. It is your new friend and will follow you! 🤖💛');
});
document.getElementById('roverB').addEventListener('click', ()=>{
  closeModal(roverModal);
  showBanner('The Rover powers down sadly. Maybe next time...');
});

document.getElementById('nextBtn').addEventListener('click', ()=>{ closeModal(victoryModal); loadExtra(state.level+1); });
document.getElementById('playAgainBtn').addEventListener('click', ()=>resetGame(true));
document.getElementById('keepFlyingBtn').addEventListener('click', ()=>{
  closeModal(victoryModal);
});

/* ================================================================
   Fireworks (finale particles)
   ================================================================ */
let fireworkPoints=null, fireworkVel=[], fireworkLife=0;
function launchFireworks(){
  const N=300;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(N*3);
  fireworkVel = [];
  for(let i=0;i<N;i++){
    pos[i*3]=0; pos[i*3+1]=8; pos[i*3+2]=0;
    const theta=Math.random()*Math.PI*2, phi=Math.random()*Math.PI;
    const speed=2+Math.random()*4;
    fireworkVel.push([Math.sin(phi)*Math.cos(theta)*speed, Math.cos(phi)*speed, Math.sin(phi)*Math.sin(theta)*speed]);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos,3));
  const mat = new THREE.PointsMaterial({color:0xffc93c, size:0.25});
  fireworkPoints = new THREE.Points(geo, mat);
  fireworkPoints.position.set(player.x,player.y,player.z);
  activeGroup.add(fireworkPoints);
  fireworkLife = 2.5;
}
function updateFireworks(dt){
  if(!fireworkPoints) return;
  fireworkLife -= dt;
  const pos = fireworkPoints.geometry.attributes.position;
  for(let i=0;i<fireworkVel.length;i++){
    pos.array[i*3] += fireworkVel[i][0]*dt;
    pos.array[i*3+1] += fireworkVel[i][1]*dt - 2*dt;
    pos.array[i*3+2] += fireworkVel[i][2]*dt;
  }
  pos.needsUpdate = true;
  if(fireworkLife<=0){ if(fireworkPoints.parent) fireworkPoints.parent.remove(fireworkPoints); fireworkPoints=null; }
}

/* ================================================================
   Finale
   ================================================================ */
function moonSummary(){
  const bits=['told the truth'];
  if(state.roverHelping) bits.push('shared your fuel with the Rover');
  if(state.recycled>0) bits.push('recycled '+state.recycled+' piece'+(state.recycled>1?'s':'')+' of space trash');
  let s='You '+(bits.length>1?bits.slice(0,-1).join(', ')+' and '+bits[bits.length-1]:bits[0])+'!';
  if(!state.roverHelping) s+=state.roverChosen?' You kept your fuel this time, and the little Rover is still waiting for a friend.':' A little Rover is still waiting in the ditch for a friend.';
  return s+' Next stop: '+LEVELS[0].name+'!';
}
function checkFinale(){
  if(state.starsCollected>=3 && !state.victoryShown){
    state.victoryShown = true; state.jetpackFuel = 100; l2.stage.visible = true;
    levelEnd('🌕 Moon Base cleared!',moonSummary(),true);
  }
}
function endText(d){ return typeof d.end==='object' ? (state.roverHelping?d.end.rover:d.end.plain) : d.end; }
function checkLevelDone(){
  const d=curDef; if(state.lvlDone||!d) return;
  const need=d.need!==undefined?d.need:d.stars.length;
  if(state.starsCollected>=need && state.sorted>=(d.trash?d.trash.length:0) && (!d.friend||state.friendMet)){
    state.lvlDone=true; const last=state.level>=LEVELS.length-1;
    levelEnd(d.endTitle||(last?'🏆 MISSION ACCOMPLISHED!':'🌟 '+d.name+' cleared!'), endText(d), !last);
    if(last){ state.fuelDrain=0; state.jetpackFuel=100; }
  }
}
function levelEnd(title,text,hasNext){
  SFX.victory(); launchFireworks();
  document.getElementById('vTitle').textContent=title; document.getElementById('vText').textContent=text;
  document.getElementById('nextBtn').style.display=hasNext?'block':'none';
  setTimeout(()=>openModal(victoryModal),900);
}

/* ---------- Story cards ---------- */
const storyModal=document.getElementById('storyModal'); let storyCb=null;
function showStory(title,text,btn,cb){
  document.getElementById('storyTitle').textContent=title; document.getElementById('storyText').textContent=text;
  document.getElementById('storyBtn').textContent=btn||"LET'S GO ➜"; storyCb=cb||null; openModal(storyModal);
}
document.getElementById('storyBtn').addEventListener('click',()=>{ closeModal(storyModal); player.pitch=0; const f=storyCb; storyCb=null; if(f) f(); });

/* ---------- Levels 3+ (data-driven, see levels.js) ---------- */
const scene3=new THREE.Group(); let curDef=null; const lx={platforms:[],walls:[],triggers:[],zones:[],aliens:[],void:false,friendMesh:null};
const BINC=[0x2196d8,0xffc93c,0x3ee06a,0x9aa0a6], BINN=['blue Paper','yellow Plastic','green Glass','Dustbin'];
const ALIENC=[0x7be07b,0xffa6d5,0xa9a6ff,0xffd36b];
function lvl(){ return state.scene==='green'?l1: state.scene==='moon'?l2: lx; }
function inHazard(){ return lx.zones.find(z=>!z.fixed&&dist2D(player,z)<z.r&&player.y<1.2); }
function gripNow(){ if(state.scene!=='x'||!curDef) return 60; if(curDef.kind==='heat') return inHazard()?curDef.slip:60; return curDef.grip||60; }
function makeAlien(c){
  const g=new THREE.Group(), m=new THREE.MeshLambertMaterial({color:c});
  const body=new THREE.Mesh(new THREE.SphereGeometry(0.38,14,12),m); body.position.y=0.45; g.add(body);
  [-0.14,0.14].forEach(x=>{
    const e=new THREE.Mesh(new THREE.SphereGeometry(0.09,8,8),new THREE.MeshBasicMaterial({color:0xffffff})); e.position.set(x,0.55,0.32); g.add(e);
    const p=new THREE.Mesh(new THREE.SphereGeometry(0.045,8,8),new THREE.MeshBasicMaterial({color:0x111111})); p.position.set(x,0.55,0.39); g.add(p); });
  const a=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,0.3,6),m); a.position.y=0.95; g.add(a);
  const t=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,8),new THREE.MeshBasicMaterial({color:0xffe14a})); t.position.y=1.12; g.add(t);
  return g;
}
function addBeam(x,y,z){
  const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.22,0.22,18,10,1,true),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.55,fog:false,depthWrite:false,side:THREE.DoubleSide}));
  beam.position.set(x,y+9,z); scene3.add(beam); return beam;
}
function fixZone(i){
  const z=lx.zones[i]; if(!z||z.fixed) return; z.fixed=true;
  z.mesh.material.color.set(z.hot?0x8fe3ff:0xf4c98a); z.mesh.material.emissive.set(z.hot?0x3aa8d8:0xd98a3a); z.mesh.material.emissiveIntensity=0.35;
  showBanner(z.hot?'The ground cools into magic ice! The aliens cheer! 🧊':'The ground warms up! The aliens are cosy! 🔥');
}
function loadExtra(i){
  const d=LEVELS[i]; curDef=d; state.level=i; state.scene='x'; state.lvlDone=false; state.sorted=0; state.carryingTrash=null; carryMesh=null; carryC=null;
  scene3.clear(); lx.platforms=[]; lx.walls=[]; lx.triggers=[]; lx.zones=[]; lx.aliens=[]; lx.friendMesh=null; lx.void=!!d.void;
  world.remove(scene1); world.remove(scene2); world.add(scene3); activeGroup=scene3;
  world.background=new THREE.Color(d.sky); world.fog=d.fog?new THREE.Fog(d.sky,d.fog[0],d.fog[1]):null;
  Object.assign(state,{gravity:d.g,fuelDrain:d.drain,starsCollected:0,hasJetpack:true,jetpackFuel:100,heat:0,friendMet:false});
  scene3.add(new THREE.HemisphereLight(0xffffff,d.ground,1.0));
  const sl=new THREE.DirectionalLight(0xffffff,0.8); sl.position.set(-10,25,10); scene3.add(sl);
  if(d.space){ const p=[]; for(let k=0;k<600;k++) p.push((Math.random()-.5)*300,Math.random()*150-20,(Math.random()-.5)*300);
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); scene3.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xffffff,size:0.7}))); }
  const S=d.size;
  if(!d.void){ scene3.add(box(S*2,0.4,S*2,d.ground,0,-0.2,0)); const g=new THREE.GridHelper(S*2,S*2,0x888899,0x666677); g.position.y=0.011; scene3.add(g);
    lx.platforms.push({minX:-S,maxX:S,minZ:-S,maxZ:S,topY:0}); }
  d.plats.forEach(([x,z,w,h,c])=>{ const th=d.void?0.4:h; scene3.add(box(w,th,w,c,x,h-th/2,z)); lx.platforms.push({minX:x-w/2,maxX:x+w/2,minZ:z-w/2,maxZ:z+w/2,topY:h}); });
  // hot / cold patches with little aliens waiting beside them
  const hot=d.kind==='ice';
  (d.zones||[]).forEach(([x,z,r],k)=>{
    const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,0.06,40),new THREE.MeshLambertMaterial({color:hot?0xff5a1f:0xbfe9ff,emissive:hot?0xff3300:0x6fc3ff,emissiveIntensity:hot?0.55:0.25}));
    m.position.set(x,0.04,z); scene3.add(m);
    const zone={x,z,r,fixed:false,mesh:m,hot}; lx.zones.push(zone);
    for(let a=0;a<2;a++){ const ang=a*Math.PI+0.9+k; const al=makeAlien(ALIENC[(k+a)%4]); al.position.set(x+Math.cos(ang)*(r+0.9),0,z+Math.sin(ang)*(r+0.9)); scene3.add(al); lx.aliens.push({m:al,zone,n:k*2+a}); } });
  // stars (quiz) or magic ice cubes / heaters (quiz)
  d.stars.forEach(([x,z,h],k)=>{
    const col=[0xffd93b,0xff8fc7,0x9dff8f][k%3]; let s;
    if(d.kind==='ice') s=box(0.8,0.8,0.8,0xaeeaff,x,h+1.0,z,{emissive:0x7fd4ff,emissiveIntensity:0.6});
    else if(d.kind==='heat'){ s=new THREE.Mesh(new THREE.CylinderGeometry(0.4,0.5,0.9,16),new THREE.MeshLambertMaterial({color:0xff9a3c,emissive:0xff6a00,emissiveIntensity:0.7})); s.position.set(x,h+1.0,z); }
    else s=starMesh(col,x,h+1.1,z);
    s.material.fog=false; scene3.add(s);
    lx.triggers.push({mesh:s,beam:addBeam(x,h+1.1,z),x,z,r:1.3,type:'gstar',zone:d.zones?k:undefined}); });
  if(d.friend){ const [fx,fz,fh]=d.friend; const f=makeAlien(0x5ee0c8); f.scale.setScalar(2.2); f.position.set(fx,fh,fz); scene3.add(f); lx.friendMesh=f;
    lx.triggers.push({mesh:f,beam:addBeam(fx,fh+3,fz),x:fx,z:fz,r:2.4,type:'friend'}); }
  (d.trash||[]).forEach(([x,z,c],k)=>{ const m=box(0.5,0.5,0.5,BINC[c],x,0.3,z,{emissive:BINC[c],emissiveIntensity:0.35}); scene3.add(m); lx.triggers.push({mesh:m,x,z,r:0.9,type:'trash',id:k,c,active:true}); });
  (d.bins||[]).forEach(([x,z,c])=>{ const b=box(1.4,1.4,1.4,BINC[c],x,0.7,z); scene3.add(b); lx.triggers.push({mesh:b,x,z,r:1.6,type:'gbin',c}); });
  Object.assign(player,{x:d.spawn[0],z:d.spawn[1],y:0,vy:0,vx:0,vz:0,yaw:Math.PI,pitch:0});
  SFX.levelup(); updateHud();
  showStory('Level '+(i+3)+': '+d.name,d.story,"LET'S GO ➜");
}

/* ================================================================
   Scene transition
   ================================================================ */
function goToMoonBase(){
  world.remove(scene1);
  world.add(scene2);
  activeGroup = scene2;
  state.scene = 'moon';
  state.gravity = 3.7;
  player.x=0; player.z=5; player.y=0; player.vy=0; player.yaw=Math.PI; player.pitch=0;
  SFX.levelup();
  showBanner('🌕 Welcome to Moon Base! Gravity is much lower here.');
  updateHud();
  showStory('Level 2: Moon Base','🌕 You blast off to Moon Base! Gravity is low here, so grab the jetpack in the middle and fly. Somewhere in the ditch, a little rover needs a friend. Find the 3 stars!',"LET'S GO ➜");
}

function resetGame(fromVictory){
  closeModal(victoryModal);
  // reset state
  Object.assign(state, {
    scene:'green', gravity:9.8, jetpackFuel:0, hasJetpack:false, jetpackPower:1.0,
    fuelDrain:15, carryingTrash:null, roverHelping:false, roverChosen:false,
    starsCollected:0, star1Done:false, star2Done:false, star3Done:false,
    scalePadDone:false, flying:false, victoryShown:false, level:-1, lvlDone:false, sorted:0, recycled:0, heat:0, friendMet:false,
  });
  world.remove(scene2); world.remove(scene1); world.remove(scene3); scene3.clear(); world.background=null; world.fog=null; curDef=null; carryMesh=null; carryC=null;
  scene1.clear(); scene2.clear();
  l1.triggers=[]; l1.platforms=[{minX:-7.5,maxX:7.5,minZ:-7.5,maxZ:7.5,topY:0}];
  l2.triggers=[]; l2.walls=[]; l2.platforms=[{minX:-15,maxX:15,minZ:-15,maxZ:15,topY:0}];
  buildGreenIsland(); buildMoonBase();
  world.add(scene1); activeGroup=scene1;
  player.x=0; player.y=0; player.z=5; player.yaw=Math.PI; player.pitch=0; player.vy=0;
  updateHud();
  showBanner('New mission started — good luck, Cadet!');
}

/* ================================================================
   Main loop
   ================================================================ */
let lastT = performance.now();
function loop(){
  const now = performance.now();
  const dt = Math.min(0.05,(now-lastT)/1000);
  lastT = now;
  update(dt);
  renderer.render(world, camera);
  requestAnimationFrame(loop);
}

const skipBtn=document.getElementById('skipBtn');
function refreshSkip(){
  const last=state.scene==='x'&&state.level>=LEVELS.length-1;
  const ready=(state.scene==='moon'&&state.victoryShown)||(state.scene==='x'&&state.lvlDone);
  const txt=ready?'NEXT LEVEL ➜':'SKIP LEVEL ⏭';
  if(skipBtn.textContent!==txt) skipBtn.textContent=txt;
  skipBtn.classList.toggle('ready',ready);
  skipBtn.style.visibility=last?'hidden':'visible';
}
skipBtn.addEventListener('click',()=>{ if(modalOpen) return;
  if(state.scene==='green') goToMoonBase(); else if(state.scene==='moon') loadExtra(0); else if(state.level<LEVELS.length-1) loadExtra(state.level+1); });
function update(dt){
  refreshSkip();
  updateFireworks(dt);

  // rotate collectibles
  if(l1.coin && l1.coin.visible) l1.coin.rotation.y += dt*2.5;
  [l2.star1,l2.star2,l2.star3].forEach(s=>{ if(s && s.parent) s.rotation.z += dt*1.6; });
  if(state.scene==='x') lx.triggers.forEach(t=>{ if(t.type==='gstar'&&t.mesh.parent) t.mesh.rotation.z+=dt*1.6; });
  if(l2.jetpackMesh && l2.jetpackMesh.parent) l2.jetpackMesh.rotation.y += dt*1.8;

  if(!modalOpen){
    // movement
    const speed = 4.4;
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    const rx = -Math.sin(player.yaw+Math.PI/2), rz = -Math.cos(player.yaw+Math.PI/2); // screen-right (fixes inverted strafe)
    const tx = (-input.moveY*fx + input.moveX*rx) * speed, tz = (-input.moveY*fz + input.moveX*rz) * speed;
    const k = Math.min(1, dt*gripNow());   // low grip = slippery ice
    player.vx += (tx-player.vx)*k; player.vz += (tz-player.vz)*k;
    const ox=player.x, oz=player.z;
    player.x += player.vx*dt; player.z += player.vz*dt;

    const levelData = lvl();
    resolveWalls(levelData, player);
    const bound = state.scene==='green'?7.3:state.scene==='moon'?14.6:curDef.size-0.4;
    player.x = Math.max(-bound,Math.min(bound,player.x));
    player.z = Math.max(-bound,Math.min(bound,player.z));

    let gH = groundHeight(levelData, player.x, player.z);
    if(gH > player.y+0.5){ player.x=ox; player.z=oz; player.vx=player.vz=0; gH = groundHeight(levelData, player.x, player.z); } // can't walk up tall steps

    // vertical physics
    if(state.scene!=='green' && state.hasJetpack && input.jumpHeld && state.jetpackFuel>0){
      player.vy += 9 * state.jetpackPower * dt;
      state.jetpackFuel = Math.max(0, state.jetpackFuel - state.fuelDrain*dt);
      state.flying = true;
    } else {
      state.flying = false;
      if(input.jumpHeld && player.grounded && state.scene==='green'){
        player.vy = 5.0; // simple hop on green island
      }
    }
    player.vy -= state.gravity*dt;
    player.y += player.vy*dt;
    if(player.y <= gH){ player.y = gH; player.vy=0; player.grounded=true; }
    else player.grounded=false;
    if(player.y<-12){ const sp=curDef?curDef.spawn:[0,5]; Object.assign(player,{x:sp[0],z:sp[1],y:0,vy:0,vx:0,vz:0}); state.jetpackFuel=100; showBanner('Oops! Back to the start. You can do it! 💪',false); }

    // fuel regen when grounded on moon
    if(state.scene!=='green' && player.grounded && state.hasJetpack){
      state.jetpackFuel = Math.min(100, state.jetpackFuel + 15*dt);
    }

    checkTriggers();
    if(state.scene==='x' && performance.now()>jetHintAt){
      const t=lx.triggers.find(t=>t.type==='gstar'&&!t.done&&dist2D(player,t)<5&&t.mesh.position.y-player.y>1.8);
      if(t){ jetHintAt=performance.now()+15000; showBanner('The star is up high! Hold FLY to jet up to it! 🚀'); } }
    if(state.scene==='x' && curDef && curDef.kind==='ice'){
      if(inHazard()&&player.grounded) state.heat=Math.min(100,state.heat+curDef.heatRate*dt); else state.heat=Math.max(0,state.heat-30*dt);
      if(state.heat>60&&performance.now()>heatMsgAt){ heatMsgAt=performance.now()+4000; showBanner('Ouch, it is hot! Hop out or fly over it! 🔥',false); }
      if(state.heat>=100){ state.heat=0; Object.assign(player,{x:curDef.spawn[0],z:curDef.spawn[1],y:0,vy:0,vx:0,vz:0}); SFX.wrong(); showBanner('Too hot! Back to a cool spot. Use your jetpack to fly over the hot ground! 🧊',false); }
      document.getElementById('heatFill').style.width=state.heat+'%';
    }
  }

  // camera
  updateAvatar(dt);
  if(window.MP) MP.tick(dt);
  if(view3p){   // third person: orbit behind the astronaut
    const cp=Math.cos(player.pitch), sp=Math.sin(player.pitch), dist=3.6, ty=player.y+1.4;
    camera.position.set(player.x-Math.sin(player.yaw)*cp*dist, Math.max(0.4,ty-sp*dist+0.5), player.z-Math.cos(player.yaw)*cp*dist);
    camera.lookAt(player.x,ty,player.z);
  } else {
    camera.position.set(player.x, player.y+player.eyeHeight, player.z);
    const lookX = player.x + Math.sin(player.yaw)*Math.cos(player.pitch);
    const lookY = player.y+player.eyeHeight + Math.sin(player.pitch);
    const lookZ = player.z + Math.cos(player.yaw)*Math.cos(player.pitch);
    camera.lookAt(lookX,lookY,lookZ);
  }

  // little aliens: wait politely, then hop onto their patch once it has been fixed
  if(state.scene==='x'){ const tt=performance.now()/1000;
    lx.aliens.forEach(a=>{ const m=a.m, z=a.zone;
      if(z.fixed){ const dx=z.x-m.position.x, dz=z.z-m.position.z, dd=Math.hypot(dx,dz);
        if(dd>1.6){ m.position.x+=dx/dd*Math.min(dd,2.2*dt); m.position.z+=dz/dd*Math.min(dd,2.2*dt); }
        m.position.y=Math.abs(Math.sin(tt*6+a.n))*0.35; m.rotation.y=Math.atan2(dx,dz); }
      else { m.position.y=Math.abs(Math.sin(tt*2+a.n))*0.06; m.rotation.y=Math.atan2(player.x-m.position.x,player.z-m.position.z); } });
    if(lx.friendMesh) lx.friendMesh.rotation.y=Math.atan2(player.x-lx.friendMesh.position.x,player.z-lx.friendMesh.position.z); }

  // rover follow
  if(l2.roverGroup && state.roverHelping){
    const target = new THREE.Vector3(player.x - Math.sin(player.yaw)*2, 0, player.z - Math.cos(player.yaw)*2);
    l2.roverGroup.position.x += (target.x-l2.roverGroup.position.x)*Math.min(1,dt*2);
    l2.roverGroup.position.z += (target.z-l2.roverGroup.position.z)*Math.min(1,dt*2);
    l2.roverGroup.rotation.y += dt*3; // happy spin-ish bob
  }
  if(state.victoryShown && l2.roverGroup){
    l2.roverGroup.position.y = Math.abs(Math.sin(now()*0.005))*0.4;
  }

  updateCompass();
  updateHud();
  interactPressed = false;
}
function now(){ return performance.now(); }

/* ---------- Compass: points toward the next objective on the Moon Base ---------- */
const compassEl = document.getElementById('compass');
const compassArrow = document.getElementById('compassArrow');
function currentObjective(){
  if(state.scene==='green') return state.scalePadDone ? {x:3,z:3} : {x:0,z:-3};   // Level 1: yellow pad, then the gold coin
  if(state.scene==='x'){ const T=lx.triggers; let t=T.find(t=>t.type==='friend'&&!state.friendMet); if(t) return t;
    if(curDef.trash && state.sorted<curDef.trash.length){
      if(state.carryingTrash!==null){ t=T.find(t=>t.type==='gbin'&&t.c===carryC); if(t) return t; }
      else { t=T.filter(t=>t.type==='trash'&&t.active).sort((a,b)=>dist2D(player,a)-dist2D(player,b))[0]; if(t) return t; } }
    t=T.find(t=>t.type==='gstar'&&!t.done); return t?{x:t.x,z:t.z}:null; }
  if(state.scene!=='moon') return null;
  if(!state.hasJetpack) return {x:0,z:0};
  if(!state.star1Done) return {x:l2.star1.position.x, z:l2.star1.position.z};
  if(!state.star2Done) return {x:l2.star2.position.x, z:l2.star2.position.z};
  if(!state.star3Done) return {x:l2.star3.position.x, z:l2.star3.position.z};
  return null;
}
const compassDist=document.getElementById('compassDist');
function updateCompass(){
  const obj = currentObjective();
  if(!obj){ compassEl.style.display='none'; compassDist.textContent=''; return; }
  compassEl.style.display='flex';
  const dx = obj.x-player.x, dz = obj.z-player.z;
  const angleToTarget = Math.atan2(dx,dz);
  const rel = angleToTarget - player.yaw;
  compassArrow.style.transform = `rotate(${-rel}rad)`;
  compassDist.textContent = Math.round(Math.hypot(dx,dz))+' m';
}

/* ---------- Trigger / trash-carry visuals ---------- */
let carryMesh = null, carryC = null, jetHintAt = 0, heatMsgAt = 0;
function checkTriggers(){
  const levelData = lvl();
  let nearTrash = null;

  levelData.triggers.forEach(t=>{
    if(t.type==='trash' && !t.active) return;
    const d = dist2D(player, t);
    if(d>t.r){ t.locked=false; return; }

    switch(t.type){
      case 'scalepad':
        if(!state.scalePadDone && !modalOpen && !t.locked){ t.locked=true;
          askQuiz('🧮 Brain Puzzle', pick(QUIZ), ()=>{ state.scalePadDone=true; l1.coin.visible=true; l1.portal.visible=true; showBanner('The Gold Coin appeared! Go touch it to launch! 🚀'); }); }
        break;
      case 'coin':
        if(l1.coin.visible){
          goToMoonBase();
        }
        break;
      case 'jetpack':
        if(!state.hasJetpack){
          state.hasJetpack = true; state.jetpackFuel = 100;
          scene2.remove(l2.jetpackMesh);
          SFX.pickup();
          showBanner('Jetpack acquired! Hold FLY to boost upward. 🚀');
        }
        break;
      case 'rover':
        if(!state.roverChosen && state.jetpackFuel>=20 && !modalOpen){
          state.roverChosen = true;
          openModal(roverModal);
        }
        break;
      case 'star1':
        if(!state.star1Done && !modalOpen && !t.locked){ t.locked=true;
          askQuiz('⭐ Honesty Star', pick(DILEMMAS), ()=>{ scene2.remove(l2.star1); state.star1Done=true; state.jetpackPower=1.25; state.starsCollected++;
            SFX.sparkle(); showBanner('Honesty supercharges your jetpack! +25% flight power! ⭐'); updateHud(); checkFinale(); }); }
        break;
      case 'star2':
        if(!state.star2Done){
          state.star2Done = true;
          scene2.remove(l2.star2);
          state.starsCollected++;
          SFX.sparkle();
          showBanner('Flight Star collected! Great piloting! ⭐');
          checkFinale();
        }
        break;
      case 'star3':
        if(!state.star3Done){
          if(state.star1Done && state.star2Done){
            state.star3Done = true;
            scene2.remove(l2.star3);
            state.starsCollected++;
            SFX.sparkle();
            showBanner('Final Star collected! ⭐⭐⭐');
            checkFinale();
          } else {
            showBanner('This star is locked — complete the other trials first!', false);
          }
        }
        break;
      case 'gstar':
        if(!t.done && !modalOpen && !t.locked){ t.locked=true;
          askQuiz('⭐ Star Quiz', pick(QUIZ), ()=>{ t.done=true; scene3.remove(t.mesh); scene3.remove(t.beam); state.starsCollected++; SFX.sparkle(); if(t.zone!==undefined) fixZone(t.zone); else showBanner('Star collected! ⭐ '+state.starsCollected+'/'+(curDef.need!==undefined?curDef.need:curDef.stars.length)); updateHud(); checkLevelDone(); }); }
        break;
      case 'friend':
        if(!state.friendMet && !modalOpen && !t.locked){ t.locked=true;
          showStory('👽 A Space Friend!','"Hello, Cadet! I will help you get home, but only if you solve the problems on Saturn, Venus, Uranus, Neptune and Mercury. Do you agree?"','I HAPPILY AGREE! 🤝',()=>{ state.friendMet=true; SFX.sparkle(); checkLevelDone(); }); }
        break;
      case 'gbin':
        if(state.carryingTrash!==null){
          if(carryC===t.c){ state.carryingTrash=null; scene3.remove(carryMesh); carryMesh=null; state.sorted++; SFX.recycle(); showBanner('Sorted! '+state.sorted+'/'+curDef.trash.length+' ♻️'); checkLevelDone(); }
          else if(!t.warned){ t.warned=true; setTimeout(()=>{t.warned=false;},2000); SFX.wrong(); showBanner('Oops! This goes in the '+BINN[carryC]+' bin.',false); }
        }
        break;
      case 'bin':
        if(state.carryingTrash!==null){
          state.carryingTrash = null;
          if(carryMesh){ scene2.remove(carryMesh); carryMesh=null; }
          state.jetpackFuel = Math.min(100, state.jetpackFuel+30); state.recycled++;
          SFX.recycle();
          showBanner('Recycled! +30 fuel. Thanks for keeping the Moon clean! ♻️');
        }
        break;
      case 'trash':
        if(state.carryingTrash===null) nearTrash = t;
        break;
    }
  });

  interactBtn.style.display = (nearTrash && state.carryingTrash===null) ? 'flex' : 'none';
  if(nearTrash && interactPressed && state.carryingTrash===null){
    nearTrash.active = false;
    if(nearTrash.mesh.parent) nearTrash.mesh.parent.remove(nearTrash.mesh);
    state.carryingTrash = nearTrash.id; carryC = nearTrash.c;
    carryMesh = box(0.3,0.3,0.3, nearTrash.c===undefined?0x3ee06a:BINC[nearTrash.c], 0,0,0);
    activeGroup.add(carryMesh);
    SFX.pickup();
    showBanner('Picked up space trash — find the Recycle Bin!');
  }
  if(carryMesh){
    if(view3p) carryMesh.position.set(player.x, player.y+2.2, player.z); else carryMesh.position.set(player.x + Math.sin(player.yaw)*0.6, player.y+1.3, player.z + Math.cos(player.yaw)*0.6);
    carryMesh.rotation.y += 0.05;
  }
}

/* ================================================================
   Boot
   ================================================================ */
let started=false, startLevel=0;
buildAvatar();
const viewPickEl=document.getElementById('viewPick'), skinPickEl=document.getElementById('skinPick');
SKINS.forEach((s,i)=>{ const b=document.createElement('button'); b.className='skinChip'+(i===skinIdx?' on':'');
  b.innerHTML='<span class="sw" style="background:linear-gradient(135deg,#'+s.suit.toString(16).padStart(6,'0')+' 55%,#'+s.visor.toString(16).padStart(6,'0')+' 55%);border-color:#'+s.accent.toString(16).padStart(6,'0')+'"></span>'+s.name;
  b.onclick=()=>setSkin(i); skinPickEl.appendChild(b); });
[...viewPickEl.children].forEach(b=>b.onclick=()=>{ const v=b.dataset.v==='3'; view3p=v; saveView(); syncViewPick(); });
function syncViewPick(){ [...viewPickEl.children].forEach(b=>b.classList.toggle('on',(b.dataset.v==='3')===view3p)); skinPickEl.style.display=view3p?'flex':'none'; }
syncViewPick();

// name + font pickers (start screen and in-game NAME button)
[['fontPick'],['fontPick2']].forEach(([id])=>{ const box=document.getElementById(id);
  FONTS.forEach((f,i)=>{ const b=document.createElement('button'); b.className='fontChip'+(i===fontIdx?' on':''); b.dataset.f=i; b.textContent=f.name; b.style.fontFamily=f.css; b.style.fontWeight=f.w; b.onclick=()=>setFont(i); box.appendChild(b); }); });
['nameInput','nameInput2'].forEach(id=>{ const el=document.getElementById(id); el.value=playerName; el.addEventListener('input',()=>setName(el.value)); });
const nameModal=document.getElementById('nameModal');
document.getElementById('nameBtn').addEventListener('click',()=>{ document.getElementById('nameInput2').value=playerName; openModal(nameModal); });
document.getElementById('nameDone').addEventListener('click',()=>closeModal(nameModal));
refreshName();
document.getElementById('viewBtn').addEventListener('click',()=>setView(!view3p));
document.getElementById('skinBtn').addEventListener('click',()=>setSkin(skinIdx+1));
const lvlPickEl=document.getElementById('lvlPick');
['1 Green Island','2 Moon Base',...LEVELS.map((l,i)=>(i+3)+' '+l.name)].forEach((n,i)=>{
  const b=document.createElement('button'); b.className='lvlBtn'+(i===0?' on':''); b.textContent=n;
  b.onclick=()=>{ startLevel=i+1; [...lvlPickEl.children].forEach(c=>c.classList.remove('on')); b.classList.add('on'); };
  lvlPickEl.appendChild(b); });
document.getElementById('startBtn').addEventListener('click', async ()=>{
  document.getElementById('startScreen').style.display='none';
  try{ await document.documentElement.requestFullscreen?.(); }catch(e){}
  try{ actx = new (window.AudioContext||window.webkitAudioContext)(); }catch(e){}
  // Testing shortcut: open the game with ?level=2 (Moon) up to ?level=6 (Space Station) to jump straight there.
  const lv = startLevel>1 ? startLevel : parseInt(new URLSearchParams(location.search).get('level'),10);
  skipBtn.style.display='block'; started=true; document.getElementById('viewBtn').style.display='block'; document.getElementById('nameBtn').style.display='block'; setView(view3p); if(window.MP) MP.refreshUI();
  if(lv===2) goToMoonBase(); else if(lv>=3 && lv<=2+LEVELS.length) loadExtra(lv-3);
  else showStory('⚡ GLITCH!','On a Saturday morning you were playing your favourite game, Cosmic Cadet. As you opened it... ZAP! A glitch sucked you right INTO the game! 😱 Don\'t panic! If you play the whole game and win, you can get back out. Let\'s go, Cadet!',"LET'S GO ➜");
});

buildGreenIsland();
buildMoonBase();
world.add(scene1);
updateHud();
loop();

if('serviceWorker' in navigator){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}

/* Small bridge for multiplayer.js (which lives outside this closure). */
window.CC_API={
  player, state, input, world, SKINS, FONTS,
  makeAvatarGroup, createNameSprite, disposeSprite, fontReady, cleanName, nameOK, levelKey, openModal, closeModal,
  get playerName(){return playerName;}, get fontIdx(){return fontIdx;}, get skinIdx(){return skinIdx;},
  get view3p(){return view3p;}, get avatarFace(){return avatarFace;}, get started(){return started;}
};
})();
