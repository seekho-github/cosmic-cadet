/* ================================================================
   Cosmic Cadet — friends rooms (Firebase Realtime Database)
   - Optional: if firebase-config.js has no config, the whole feature stays hidden.
   - The Firebase SDK is only downloaded when a player taps Create / Join,
     so single-player and offline play are unaffected.
   - Players are "ghosts": you see each other (name, font, skin, position) but
     quests and collisions stay individual.
   ================================================================ */
window.MP=(()=>{
  const SDK='https://www.gstatic.com/firebasejs/10.14.1/';
  const MAX_PLAYERS=8, STALE_MS=20000, SEND_MS=180, BEAT_MS=5000;
  const ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';          // no I, O, 0, 1 (easy to mix up)
  const CODE_RE=/^[A-HJ-NP-Z2-9]{5}$/;
  const cfg=window.FIREBASE_CONFIG, G=window.CC_API;
  const {player,state,input,world,SKINS,FONTS,makeAvatarGroup,createNameSprite,disposeSprite,fontReady,cleanName,nameOK,levelKey,openModal,closeModal}=G;
  const $=id=>document.getElementById(id);

  let db=null, uid=null, room=null, roomRef=null, meRef=null, onVal=null, connRef=null, onConn=null;
  let lastSend=0, lastSig='', lastX=0, lastY=0, lastZ=0, lastR=0, busy=false;
  const peers=new Map();

  /* ---------- helpers ---------- */
  const r2=v=>Math.round(v*100)/100;
  const num=(v,lo,hi,d)=>(typeof v==='number'&&isFinite(v))?Math.max(lo,Math.min(hi,v)):d;
  const safeName=()=>{ const n=cleanName(G.playerName); return (n&&nameOK(n))?n:'Cadet'; };
  const myKey=()=>G.started?levelKey():'-';
  const faceNow=()=>G.view3p?G.avatarFace:player.yaw;
  const jetting=()=>state.scene!=='green'&&state.hasJetpack&&input.jumpHeld&&state.jetpackFuel>0;
  function randCode(){ let s=''; const a=new Uint32Array(5); crypto.getRandomValues(a); for(const n of a) s+=ALPHA[n%ALPHA.length]; return s; }
  function loadScript(src){ return new Promise((res,rej)=>{ const s=document.createElement('script'); s.src=src; s.onload=res; s.onerror=()=>rej(new Error('script')); document.head.appendChild(s); }); }

  async function init(){
    if(db) return;
    if(!window.firebase){ for(const f of ['app','auth','database']) await loadScript(SDK+'firebase-'+f+'-compat.js'); }
    if(!firebase.apps.length) firebase.initializeApp(cfg);
    db=firebase.database();
    const cred=await firebase.auth().signInAnonymously();
    uid=cred.user.uid;
  }

  /* ---------- what we publish about ourselves ---------- */
  function payload(){
    return {n:safeName(), f:G.fontIdx, s:G.skinIdx, l:myKey(), x:r2(player.x), y:r2(player.y), z:r2(player.z),
            r:r2(faceNow()), j:jetting()?1:0, t:firebase.database.ServerValue.TIMESTAMP};
  }
  function send(){
    if(!meRef) return;
    lastSend=performance.now(); lastX=player.x; lastY=player.y; lastZ=player.z; lastR=faceNow();
    lastSig=[safeName(),G.fontIdx,G.skinIdx,myKey()].join('|');
    meRef.set(payload()).catch(e=>console.warn('[MP] write failed',e&&e.code||e));
  }

  /* ---------- join / create / leave ---------- */
  async function connect(code,mustExist){
    if(busy) return; busy=true;
    try{
      await init();
      const snap=await db.ref('rooms/'+code).once('value');
      const v=snap.val();
      if(mustExist&&!v) throw new Error('nosuch');
      if(!mustExist&&v) return 'taken';
      if(v&&Object.keys(v).filter(k=>k!==uid).length>=MAX_PLAYERS) throw new Error('full');
      room=code; roomRef=db.ref('rooms/'+code); meRef=roomRef.child(uid);
      await meRef.onDisconnect().remove();
      await meRef.set(payload());
      lastSend=performance.now(); lastSig=[safeName(),G.fontIdx,G.skinIdx,myKey()].join('|');
      onVal=roomRef.on('value',onSnap,e=>{ console.warn('[MP] read failed',e); ui.status('Lost the room. Tap Leave and try again.'); });
      // after a network blip the server forgets our "remove me on disconnect" request: register it again
      connRef=db.ref('.info/connected');
      onConn=connRef.on('value',s=>{ if(s.val()===true&&meRef){ meRef.onDisconnect().remove(); send(); } });
      return 'ok';
    } finally { busy=false; }
  }
  async function create(){
    await init();
    for(let i=0;i<6;i++){ const r=await connect(randCode(),false); if(r==='ok') return room; }
    throw new Error('busy');
  }
  async function join(raw){
    const code=String(raw||'').toUpperCase().replace(/[^A-Z0-9]/g,'');
    if(!CODE_RE.test(code)) throw new Error('badcode');
    await connect(code,true); return room;
  }
  function leave(){
    if(!room) return;
    const rr=roomRef, me=meRef, ov=onVal, cr=connRef, oc=onConn;
    room=null; roomRef=null; meRef=null; onVal=null; connRef=null; onConn=null;
    for(const id of [...peers.keys()]) removePeer(id);
    try{ if(cr&&oc) cr.off('value',oc); if(rr&&ov) rr.off('value',ov); if(me){ me.onDisconnect().cancel(); me.remove(); } }catch(e){}
    ui.refresh();
  }

  /* ---------- other players ---------- */
  function validPeer(d){ return d&&typeof d==='object'&&typeof d.n==='string'&&typeof d.l==='string'&&typeof d.x==='number'&&typeof d.z==='number'; }
  function peerName(n){ const c=cleanName(n); return (c&&nameOK(c))?c:'Cadet'; }
  function setPeerLook(p,d){
    const s=Math.round(num(d.s,0,SKINS.length-1,0)), f=Math.round(num(d.f,0,FONTS.length-1,0)), n=peerName(d.n);
    if(!p.grp||p.s!==s){
      if(p.grp){ disposeSprite(p.spr); p.spr=null; world.remove(p.grp); }
      p.grp=makeAvatarGroup(s); p.grp.visible=false; p.grp.position.set(p.tx,p.ty,p.tz); p.grp.rotation.y=p.tr; world.add(p.grp); p.s=s; p.n=null;
    }
    if(p.n!==n||p.f!==f){
      p.n=n; p.f=f; disposeSprite(p.spr); p.spr=createNameSprite(n,f); p.grp.add(p.spr);
      fontReady(f,()=>{ if(peers.get(p.id)===p&&p.f===f&&p.n===n){ disposeSprite(p.spr); p.spr=createNameSprite(n,f); p.grp.add(p.spr); } });
    }
  }
  function removePeer(id){ const p=peers.get(id); if(!p) return; disposeSprite(p.spr); if(p.grp) world.remove(p.grp); peers.delete(id); }
  function onSnap(snap){
    const v=snap.val()||{}, now=performance.now();
    let n=0;
    for(const [id,d] of Object.entries(v)){
      if(id===uid||!validPeer(d)) continue;
      if(++n>=MAX_PLAYERS) break;
      let p=peers.get(id);
      const x=num(d.x,-300,300,0), y=num(d.y,-60,300,0), z=num(d.z,-300,300,0), r=num(d.r,-20,20,0);
      if(!p){ p={id,grp:null,spr:null,s:-1,f:-1,n:null,tx:x,ty:y,tz:z,tr:r,seen:now,ts:null,l:'-',j:0,phase:0,fresh:true}; peers.set(id,p); }
      p.tx=x; p.ty=y; p.tz=z; p.tr=r; p.l=String(d.l).slice(0,8); p.j=d.j?1:0;
      if(p.ts!==d.t){ p.ts=d.t; p.seen=now; }
      setPeerLook(p,d);
    }
    for(const id of [...peers.keys()]) if(!(id in v)) removePeer(id);
    ui.refresh();
  }
  function updatePeers(dt,now){
    const here=myKey();
    peers.forEach(p=>{
      const g=p.grp; if(!g) return;
      const alive=now-p.seen<STALE_MS, vis=alive&&p.l===here&&p.l!=='-';
      if(!vis||p.fresh){ g.position.set(p.tx,p.ty,p.tz); g.rotation.y=p.tr; g.visible=vis; if(vis) p.fresh=false; return; }
      g.visible=true;
      const k=1-Math.exp(-dt*10), ox=g.position.x, oy=g.position.y, oz=g.position.z;
      if(Math.hypot(p.tx-ox,p.tz-oz)>14){ g.position.set(p.tx,p.ty,p.tz); }
      else g.position.set(ox+(p.tx-ox)*k, oy+(p.ty-oy)*k, oz+(p.tz-oz)*k);
      let d=p.tr-g.rotation.y; d=Math.atan2(Math.sin(d),Math.cos(d)); g.rotation.y+=d*Math.min(1,dt*10);
      const sp=dt>0?Math.hypot(g.position.x-ox,g.position.z-oz)/dt:0, vy=dt>0?(g.position.y-oy)/dt:0, air=Math.abs(vy)>0.8;
      p.phase+=sp*dt*2.2; const u=g.userData, sw=air?0.6:Math.sin(p.phase*3)*Math.min(1,sp/3)*0.8;
      u.armL.rotation.x=sw; u.armR.rotation.x=-sw; u.legL.rotation.x=-sw; u.legR.rotation.x=sw;
      u.flame.visible=!!p.j; if(p.j) u.flame.scale.y=0.8+Math.random()*0.5;
    });
  }

  /* ---------- called every frame by the game ---------- */
  function tick(dt){
    if(!meRef) return;
    const now=performance.now();
    updatePeers(dt,now);
    const sinceSend=now-lastSend;
    if(sinceSend<SEND_MS) return;
    const moved=Math.hypot(player.x-lastX,player.z-lastZ)>0.05||Math.abs(player.y-lastY)>0.05||Math.abs(faceNow()-lastR)>0.1;
    const changed=[safeName(),G.fontIdx,G.skinIdx,myKey()].join('|')!==lastSig;
    if(moved||changed||sinceSend>=BEAT_MS) send();
  }

  /* ---------- UI ---------- */
  const ui={
    status(t){ const el=$('fbStatus'); if(el) el.textContent=t||''; },
    refresh(){
      const inRoom=!!room, n=peers.size+1;
      if($('fbRow')) $('fbRow').style.display=inRoom?'none':'flex';
      if($('fbIn')) $('fbIn').style.display=inRoom?'flex':'none';
      if($('fbRoomCode')) $('fbRoomCode').textContent=room||'';
      if($('fbCount')) $('fbCount').textContent=n+(n===1?' cadet here':' cadets here');
      const b=$('mpBtn'); if(b){ b.style.display=(inRoom&&G.started)?'block':'none'; b.textContent='👫 '+(room||'')+' · '+n; }
      const list=$('mpList'); if(list){ list.textContent=''; const add=(t,me)=>{ const li=document.createElement('div'); li.textContent=(me?'⭐ ':'🧑‍🚀 ')+t; list.appendChild(li); };
        add(safeName()+' (you)',true); peers.forEach(p=>add(p.n||'Cadet',false)); }
      if($('mpCode')) $('mpCode').textContent=room||'';
    },
    error(e){
      console.warn('[MP]',e);
      const m=String(e&&e.message||''), c=String(e&&e.code||'');
      if(m==='nosuch') return 'No room with that code. Check the letters!';
      if(m==='badcode') return 'Room codes have 5 letters or numbers.';
      if(m==='full') return 'That room is full ('+MAX_PLAYERS+' cadets).';
      if(/operation-not-allowed|admin-restricted|configuration-not-found|api-key|PERMISSION_DENIED/i.test(c+m)) return "Friends rooms aren't switched on yet. Ask the game owner!";
      return "Can't reach the friends server right now. You can still play solo!";
    }
  };
  let running=false;
  async function run(fn){
    if(running) return; running=true; ui.status('Connecting…');
    try{ await fn(); ui.status(''); ui.refresh(); }
    catch(e){ ui.status(ui.error(e)); }
    finally{ running=false; }
  }
  function wire(){
    if(!cfg||!cfg.databaseURL||!$('friendsBox')) return;            // not configured: keep the feature hidden
    $('friendsBox').style.display='flex';
    $('fbCreate').onclick=()=>run(create);
    $('fbJoin').onclick=()=>run(()=>join($('fbCode').value));
    $('fbCode').addEventListener('keydown',e=>{ if(e.key==='Enter') $('fbJoin').click(); });
    $('fbCode').addEventListener('input',e=>{ e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,''); });
    $('fbLeave').onclick=leave;
    const modal=$('mpModal');
    $('mpBtn').addEventListener('click',()=>{ ui.refresh(); openModal(modal); });
    $('mpClose').addEventListener('click',()=>closeModal(modal));
    $('mpLeave').addEventListener('click',()=>{ leave(); closeModal(modal); });
    window.addEventListener('pagehide',()=>{ try{ meRef&&meRef.remove(); }catch(e){} });
    ui.refresh();
  }
  wire();
  return {tick,create,join,leave,refreshUI:ui.refresh,get room(){return room;},get peers(){return peers;}};
})();
