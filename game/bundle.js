// GUILD HALL SHADOWS — one hall, three locks, sixteen steps before dawn.
// Painting is the room; code is only the living layer: labels, panels, HUD.
const cv = document.getElementById('cv'), ctx = cv.getContext('2d');
const W = 1280, H = 800;
const img = new Image(); img.src = './hall.jpg';
const qs = new URLSearchParams(location.search);
const SHOT = +(qs.get('shot') || 0);

const S = {
  t0: performance.now(), moves: 0, hints: 0, won: false, lost: false,
  inv: [], sel: null, panel: null, log: ['The guildmaster locked you in at midnight.'],
  msg: 'Search the hall. Three locks stand between you and dawn.',
  f: { ledger:false, map:false, poker:false, barrel:false, oil:false, goblet:false,
       smallKey:false, drawer:false, crank:false, clockH:9, clockM:15, clockOpen:false,
       silver:false, dial:[0,0,0], safe:false, iron:false, oiled:false, turns:0,
       lock1:false, lock2:false, lock3:false, banner:0 },
};
const DAWN = 8 * 60; // seconds
const SYMS = ['LION','DRAGON','GRIFFIN','STAG'];
const ITEMS = {
  ledger:['Guild Ledger','📕'], map:['Road Map','🗺'], poker:['Iron Poker','🪝'],
  oil:['Oil Flask','🫙'], smallKey:['Small Key','🗝'], crank:['Crank Handle','⚙'],
  silver:['Silver Key','🔑'], iron:['Iron Key','🗝'],
};
function give(id){ if(!S.inv.includes(id)){ S.inv.push(id); } }
function has(id){ return S.inv.includes(id); }
function say(m){ S.msg = m; S.log.unshift(m); S.log = S.log.slice(0,5); }
function step(){ S.moves++; }
function locksOpen(){ return (S.f.lock1?1:0)+(S.f.lock2?1:0)+(S.f.lock3?1:0); }

// ---- audio (synth, starts on first click) ----
let AC = null;
function tone(f, d=0.12, type='sine', g=0.05){ try{
  AC = AC || new (window.AudioContext||window.webkitAudioContext)();
  const o=AC.createOscillator(), gn=AC.createGain();
  o.type=type; o.frequency.value=f; gn.gain.setValueAtTime(g,AC.currentTime);
  gn.gain.exponentialRampToValueAtTime(0.0001,AC.currentTime+d);
  o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime+d);
}catch(e){} }
const sClick=()=>tone(660,.06,'triangle',.03), sGood=()=>{tone(523,.15);setTimeout(()=>tone(784,.2),110);},
      sBad=()=>tone(160,.18,'sawtooth',.03), sBell=()=>tone(392,.7,'sine',.06);

// ---- hotspots over the painting [x,y,w,h,label,id] ----
const SPOTS = [
  [150,150,190,190,'BOOKSHELF','shelf'], [355,250,70,300,'CLOCK','clock'],
  [455,170,150,290,'WINDOW','window'], [60,470,230,190,'FIREPLACE','fire'],
  [250,560,560,220,'LONG TABLE','table'], [575,470,95,110,'BARREL','barrel'],
  [1040,390,170,270,'CABINET','cabinet'], [700,190,330,430,'GUILD DOOR · 3 LOCKS','door'],
  [600,210,85,190,'BANNER','banner'], [520,30,240,150,'CHANDELIER','chand'],
];
let regions = []; // {x,y,w,h,fn} — world (painting) coords
let sRegions = []; // screen coords (HUD/panel)
function reg(x,y,w,h,fn){ regions.push({x,y,w,h,fn}); }
function regS(x,y,w,h,fn){ sRegions.push({x,y,w,h,fn}); }

// ---- camera zoom panel: klik objek -> kamera geser+zoom; klik luar/Kembali -> zoom out ----
const EASE = t => t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t+2,3)/2;
const cam = { x:0, y:0, z:1 }, camFrom = { x:0, y:0, z:1 }, camTo_ = { x:0, y:0, z:1 };
let camT = 1, camLast = 0, camSpot = null;
const camBusy = () => camT < 1;
const camZoomed = () => cam.z > 1.04 && camTo_.z > 1.04;
// Hand-framed close-ups [centre-x, centre-y, zoom] in painting coords, so
// each object — not its hotspot box — sits in the middle of the frame.
const CAM = { shelf:[245,240,2.15], clock:[392,345,2.55], window:[528,315,2.0],
  fire:[178,558,2.15], table:[635,625,1.55], barrel:[622,478,2.25],
  cabinet:[1128,520,2.0], door:[865,398,1.65], banner:[642,300,2.35],
  chand:[640,112,2.1] };
function camTarget(spot){
  const [cx,cy,z] = CAM[spot[5]] || [spot[0]+spot[2]/2, spot[1]+spot[3]/2, 1.8];
  // clamp so the painting always covers the whole frame (no black edges)
  return { z, x: Math.min(0, Math.max(W-W*z, W/2-cx*z)),
              y: Math.min(0, Math.max(H-H*z, H/2-cy*z)) };
}
function camGo(spot){
  camFrom.x=cam.x; camFrom.y=cam.y; camFrom.z=cam.z;
  camSpot = spot[5];
  Object.assign(camTo_, camTarget(spot));
  camT = 0;
}
function camSet(id){ const spot=spotOf(id); if(!spot) return;
  camSpot=id; Object.assign(cam, camTarget(spot));
  Object.assign(camFrom, cam); Object.assign(camTo_, cam); camT=1; }
function camOut(){ camFrom.x=cam.x; camFrom.y=cam.y; camFrom.z=cam.z;
  camSpot = null;
  camTo_.x=0; camTo_.y=0; camTo_.z=1; camT=0; }
function camStep(now){
  if(!camLast) camLast = now;
  const dt = Math.min(0.05, (now-camLast)/1000); camLast = now;
  if(camT >= 1){ cam.x=camTo_.x; cam.y=camTo_.y; cam.z=camTo_.z; return; }
  camT = Math.min(1, camT + dt/0.38);
  const e = EASE(camT);
  cam.x = camFrom.x + (camTo_.x-camFrom.x)*e;
  cam.y = camFrom.y + (camTo_.y-camFrom.y)*e;
  cam.z = camFrom.z + (camTo_.z-camFrom.z)*e;
}
function spotOf(id){ for(const s of SPOTS) if(s[5]===id) return s; return null; }

// ---- interactions ----
function act(id){
  if(S.won||S.lost) return;
  const spot = spotOf(id);
  if(spot && !S.panel) camGo(spot); // zoom panel: kamera mendekat ke benda yang diklik
  const f=S.f; step(); sClick();
  if(id==='shelf'){
    if(!f.ledger){ f.ledger=true; give('ledger');
      say('Ledger found: "Founded 1347. The bell last tolled at eleven forty-seven."'); sGood(); }
    else say('Ledger: founded 1347 — the bell tolled at 11:47. Banners: lion, dragon, griffin.');
  }
  else if(id==='clock'){ S.panel='clock'; }
  else if(id==='window'){ say('Moon over the rooftops. Dawn in ' + fmt(left()) + '. The watch patrols below — no shouting.'); }
  else if(id==='fire'){
    if(!f.poker){ f.poker=true; give('poker'); say('You take the iron poker from the hearth. Still warm.'); sGood(); }
    else say('Embers, ash, and a guild seal melted into the grate. Nothing else.');
  }
  else if(id==='table'){ S.panel='table'; }
  else if(id==='barrel'){
    if(f.oil) say('The barrel is empty now, smelling of lamp oil.');
    else if(has('poker')){ f.barrel=true; f.oil=true; give('oil');
      say('Poker under the lid — pop. Inside: a flask of lamp oil.'); sGood(); }
    else { say('The barrel lid is nailed shut. You need leverage.'); sBad(); }
  }
  else if(id==='cabinet'){ S.panel='cabinet'; }
  else if(id==='banner'){ f.banner++;
    say('Three banners, three beasts: LION, DRAGON, GRIFFIN — in that order, oldest first.'); }
  else if(id==='chand'){ say('Candles gutter. One chain hangs lower than the rest, ending in a square socket.'); }
  else if(id==='door'){ S.panel='door'; }
}
function fmt(s){ s=Math.max(0,Math.ceil(s)); return Math.floor(s/60)+':'+String(s%60).padStart(2,'0'); }
function left(){ return DAWN - (performance.now()-S.t0)/1000; }

function objective(){
  const f=S.f;
  if(S.won) return 'You are out. Dawn over the guild yard.';
  if(!f.ledger) return 'Objective: learn this hall — search the bookshelf.';
  if(!f.silver) return 'Objective: the clock remembers 11:47. Set its hands.';
  if(!f.iron) return 'Objective: the cabinet safe wants three beasts, oldest first.';
  if(!f.crank) return 'Objective: something small hides on the long table.';
  if(locksOpen()<3) return 'Objective: open the three locks — silver, iron, then the bar.';
  return 'Objective: push the guild door open.';
}
function hint(){ S.hints++; step();
  const f=S.f;
  if(!f.ledger) say('Hint: the bookshelf, upper left.');
  else if(!f.silver) say('Hint: set the grandfather clock to 11:47, then open its belly.');
  else if(!f.iron) say('Hint: safe dials — LION, DRAGON, GRIFFIN. Read the banners.');
  else if(!f.crank) say('Hint: lift a goblet on the table; unlock the cabinet drawer.');
  else if(!f.oil) say('Hint: pry the barrel with the poker for lamp oil.');
  else if(!f.lock3) say('Hint: oil the bar mechanism, fit the crank, turn three times.');
  else say('Hint: the door. Push.');
}

// ---- drawing helpers ----
function rr(x,y,w,h,r){ ctx.beginPath(); ctx.roundRect(x,y,w,h,r); }
function box(x,y,w,h,fill,stroke){ rr(x,y,w,h,10); ctx.fillStyle=fill; ctx.fill();
  if(stroke){ ctx.strokeStyle=stroke; ctx.lineWidth=1.5; ctx.stroke(); } }
function txt(s,x,y,size=16,color='#f3e9d2',align='left',bold=false){
  ctx.fillStyle=color; ctx.font=(bold?'700 ':'')+size+'px Georgia,serif';
  ctx.textAlign=align; ctx.textBaseline='middle'; ctx.fillText(s,x,y); }
function wrap(s,x,y,maxW,size=15,color='#e8dcc0',lh=20){
  const words=s.split(' '); let line='',yy=y;
  ctx.font=size+'px Georgia,serif';
  for(const w of words){ const t=line?line+' '+w:w;
    if(ctx.measureText(t).width>maxW&&line){ txt(line,x,yy,size,color); line=w; yy+=lh; } else line=t; }
  if(line) txt(line,x,yy,size,color); return yy; }
function btn(x,y,w,h,label,fn,hot=false){
  box(x,y,w,h,hot?'#7a2e2e':'rgba(24,20,32,.92)',hot?'#e8b34b':'#8a7648');
  txt(label,x+w/2,y+h/2,15,'#f6ecd4','center',true); regS(x,y,w,h,fn); }

let flick=0;
function draw(now){
  regions=[]; sRegions=[]; flick+=0.06;
  camStep(now);
  ctx.fillStyle='#0a0d12'; ctx.fillRect(0,0,W,H);
  ctx.save();
  ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  if(img.complete&&img.naturalWidth) ctx.drawImage(img,0,0,W,H);
  // candle warmth + moon cool, breathing
  const g=ctx.createRadialGradient(640,300,80,640,300,760);
  g.addColorStop(0,'rgba(255,180,90,'+(0.10+0.03*Math.sin(flick))+')');
  g.addColorStop(1,'rgba(10,16,40,0.28)'); ctx.fillStyle=g; ctx.fillRect(0,0,W,H);
  if(S.won){ const wg=ctx.createRadialGradient(865,400,40,865,400,430);
    wg.addColorStop(0,'rgba(255,238,200,.75)'); wg.addColorStop(.55,'rgba(255,220,160,.35)');
    wg.addColorStop(1,'rgba(255,220,160,0)'); ctx.fillStyle=wg; ctx.fillRect(430,0,850,800); }
  ctx.restore();
  // Hotspot labels are drawn in SCREEN space at a constant size, so they
  // never balloon with the camera. While zoomed, only the active object's
  // label stays; the rest would just be clutter over the close-up.
  if(!S.panel&&!S.won) for(const [x,y,w,h,label,id] of SPOTS){
    reg(x,y,w,h,()=>act(id));
    if(cam.z>1.04 && id!==camSpot) continue;
    ctx.font='700 11px Georgia,serif';
    const lw=ctx.measureText(label).width+16;
    const sx=cam.x+(x+w/2)*cam.z, sy=cam.y+(y+6)*cam.z;
    const lx=Math.min(W-lw-6, Math.max(6, sx-lw/2));
    const ly=Math.min(632, Math.max(62, sy));
    box(lx,ly,lw,20,'rgba(12,10,20,.72)','rgba(232,179,75,.55)');
    txt(label,lx+lw/2,ly+10,11,'#f0d9a0','center',true);
  }
  if(camZoomed()&&!S.panel&&!S.won&&!S.lost) btn(20,66,170,40,'◀ KEMBALI',()=>{ camOut(); sClick(); },true);
  drawHUD();
  if(S.panel) drawPanel();
  if(S.won) drawEnd(true); if(S.lost) drawEnd(false);
  requestAnimationFrame(draw);
}
function drawHUD(){
  // top bar
  box(0,0,W,54,'rgba(10,10,18,.88)'); ctx.fillStyle='#e8b34b'; ctx.fillRect(0,54,W,2);
  txt('GUILD HALL SHADOWS',18,20,22,'#f6ecd4','left',true);
  txt('one hall · three locks · out before dawn',18,42,12,'#c9b98f');
  txt(objective(),430,27,15,'#ffe9b0','left',true);
  const L=left();
  txt('DAWN '+fmt(L),1030,20,19,L<90?'#ff8a7a':'#f6ecd4','center',true);
  txt('MOVES '+S.moves+' · HINTS '+S.hints,1030,42,12,'#c9b98f','center');
  btn(1140,10,58,34,'HINT',hint); btn(1206,10,58,34,'RESET',()=>location.reload());
  // right rail: locks + log
  box(1052,66,216,300,'rgba(12,11,20,.86)','rgba(232,179,75,.5)');
  txt('THE THREE LOCKS',1160,86,14,'#e8b34b','center',true);
  const rows=[['I · Silver lock',S.f.lock1],['II · Iron lock',S.f.lock2],['III · The bar',S.f.lock3]];
  rows.forEach((r,i)=>{ const y=118+i*34;
    txt(r[1]?'🔓':'🔒',1072,y,17); txt(r[0],1096,y,14,r[1]?'#9fe8a8':'#e8dcc0');
    txt(r[1]?'OPEN':'SHUT',1248,y,11,r[1]?'#9fe8a8':'#ff9a8a','right',true); });
  ctx.fillStyle='rgba(232,179,75,.4)'; ctx.fillRect(1066,222,188,1);
  txt('HALL LOG',1160,240,12,'#e8b34b','center',true);
  S.log.slice(0,4).forEach((l,i)=>wrap('· '+l,1066,262+i*26,190,11,'#cfc2a2',13));
  // message strip
  box(180,664,920,34,'rgba(12,11,20,.88)','rgba(232,179,75,.55)');
  txt(S.msg,640,681,15,'#ffe9b0','center');
  // inventory
  box(180,706,920,84,'rgba(12,11,20,.9)','rgba(232,179,75,.5)');
  txt('SATCHEL',196,724,11,'#e8b34b','left',true);
  for(let i=0;i<8;i++){ const x=196+i*112,y=734,id=S.inv[i];
    box(x,y,104,48,S.sel===id?'rgba(122,46,46,.95)':'rgba(30,26,42,.95)',
        S.sel===id?'#e8b34b':'#5a4c30');
    if(id){ txt(ITEMS[id][1],x+52,y+16,18,'#fff','center');
      txt(ITEMS[id][0],x+52,y+37,11,'#f0d9a0','center',true);
      regS(x,y,104,48,()=>{ S.sel=S.sel===id?null:id; sClick();
        say(ITEMS[id][0]+(S.sel?' selected. Click where to use it.':' put away.')); }); }
    else txt('—',x+52,y+24,14,'#6a5f47','center'); }
}

function panelBase(title,sub){
  ctx.fillStyle='rgba(6,6,12,.62)'; ctx.fillRect(0,0,W,H);
  box(340,120,600,470,'rgba(18,15,26,.97)','#e8b34b');
  txt(title,640,156,26,'#f6ecd4','center',true);
  txt(sub,640,186,14,'#c9b98f','center');
  btn(856,132,64,34,'✕ CLOSE',()=>{S.panel=null;});
}
function drawPanel(){
  const f=S.f;
  if(S.panel==='clock'){ panelBase('GRANDFATHER CLOCK','Its belly only opens when the hands remember the bell.');
    // clock face
    ctx.beginPath(); ctx.arc(640,330,95,0,7); ctx.fillStyle='#efe3c2'; ctx.fill();
    ctx.lineWidth=8; ctx.strokeStyle='#6a4a22'; ctx.stroke();
    for(let i=0;i<12;i++){ const a=i*Math.PI/6;
      txt(String(i===0?12:i),640+76*Math.sin(a),330-76*Math.cos(a),16,'#3a2c14','center',true); }
    const ha=((f.clockH%12)+f.clockM/60)*Math.PI/6, ma=f.clockM*Math.PI/30;
    ctx.strokeStyle='#2a1e0c'; ctx.lineWidth=7; ctx.beginPath();
    ctx.moveTo(640,330); ctx.lineTo(640+52*Math.sin(ha),330-52*Math.cos(ha)); ctx.stroke();
    ctx.lineWidth=4; ctx.beginPath(); ctx.moveTo(640,330);
    ctx.lineTo(640+78*Math.sin(ma),330-78*Math.cos(ma)); ctx.stroke();
    txt(String(f.clockH).padStart(2,'0')+':'+String(f.clockM).padStart(2,'0'),640,452,30,'#ffe9b0','center',true);
    btn(376,486,96,42,'HOUR −',()=>{f.clockH=(f.clockH+23)%24;step();sClick();});
    btn(480,486,96,42,'HOUR +',()=>{f.clockH=(f.clockH+1)%24;step();sClick();});
    btn(584,486,96,42,'MIN −',()=>{f.clockM=(f.clockM+59)%60;step();sClick();});
    btn(688,486,96,42,'MIN +',()=>{f.clockM=(f.clockM+1)%60;step();sClick();});
    btn(792,486,96,42,'MIN +5',()=>{f.clockM=(f.clockM+5)%60;step();sClick();});
    btn(490,538,300,42,f.clockOpen?'BELLY OPEN — SILVER KEY TAKEN':'OPEN THE CLOCK BELLY',()=>{
      step();
      if(f.clockOpen){ say('Empty now, but for dust and a dead moth.'); return; }
      if(f.clockH===11&&f.clockM===47){ f.clockOpen=true; f.silver=true; give('silver');
        sBell(); say('Click. The belly springs open — a SILVER KEY on red velvet.'); S.panel=null; }
      else { sBad(); say('The belly will not budge. Wrong hour. The ledger knows.'); }
    },true);
  }
  else if(S.panel==='table'){ panelBase('THE LONG TABLE','Maps, goblets, candle wax — and whatever hides beneath.');
    wrap('The road map is marked in three inks. A route out of the guild yard, '+
      'past the watch post, to the river gate. Useless while the door is shut.',400,240,480,16);
    btn(420,310,440,46,f.map?'MAP TAKEN':'TAKE THE ROAD MAP',()=>{ step();
      if(!f.map){ f.map=true; give('map'); sGood();
        say('Map taken. River gate, past the watch — noted.'); } },true);
    btn(420,372,440,46,f.goblet?'GOBLETS SEARCHED':'LIFT EACH GOBLET',()=>{ step();
      if(!f.goblet){ f.goblet=true; f.smallKey=true; give('smallKey'); sGood();
        say('Under the third goblet: a SMALL KEY, taped to the wood.'); }
      else say('Wine dregs and candle wax. Nothing more.'); },true);
    btn(420,434,440,46,'READ THE MAP ALOUD',()=>{ step();
      say(f.map?'“Lion gate, dragon bridge, griffin tower.” The beasts again, in order.'
               :'Take the map first.'); });
  }
  else if(S.panel==='cabinet'){ panelBase('GUILD CABINET','A drawer, and below it a safe with three beast dials.');
    btn(420,232,440,46,f.drawer?'DRAWER OPEN — CRANK TAKEN':
        (has('smallKey')?'UNLOCK DRAWER WITH SMALL KEY':'DRAWER — LOCKED, SMALL KEYHOLE'),()=>{
      step();
      if(f.drawer){ say('Empty but for string and sealing wax.'); return; }
      if(has('smallKey')){ f.drawer=true; f.crank=true; give('crank'); sGood();
        say('Drawer open: a CRANK HANDLE with a square socket.'); }
      else { sBad(); say('Locked. A small key, somewhere small.'); } },true);
    txt('SAFE — THREE BEAST DIALS, OLDEST FIRST',640,322,15,'#e8b34b','center',true);
    for(let i=0;i<3;i++){ const x=452+i*140;
      btn(x,348,120,64,SYMS[f.dial[i]],()=>{ step(); f.dial[i]=(f.dial[i]+1)%4; sClick(); }); }
    btn(490,436,300,46,f.safe?'SAFE OPEN — IRON KEY TAKEN':'TURN THE SAFE HANDLE',()=>{
      step();
      if(f.safe){ say('The safe holds only the guild seal now.'); return; }
      if(f.dial[0]===0&&f.dial[1]===1&&f.dial[2]===2){ f.safe=true; f.iron=true; give('iron');
        sGood(); say('Thock. The safe opens — an IRON KEY, heavy as a hammer.'); S.panel=null; }
      else { sBad(); say('The handle refuses. Three beasts, oldest first — the banners know.'); }
    },true);
    txt('Tap a dial to change its beast.',640,512,13,'#c9b98f','center');
  }
  else if(S.panel==='door'){ panelBase('THE GUILD DOOR','Oak, iron bands, three locks. Dawn is coming.');
    const rows=[
      ['I · SILVER LOCK', f.lock1, has('silver')?'TURN THE SILVER KEY':'NO SILVER KEY YET',
       ()=>{ if(has('silver')){ f.lock1=true; sGood(); say('Silver lock turns smooth as butter. One down.'); }
             else { sBad(); say('A silver keyhole. The clock is keeping something.'); } }],
      ['II · IRON LOCK', f.lock2, has('iron')?'TURN THE IRON KEY':'NO IRON KEY YET',
       ()=>{ if(has('iron')){ f.lock2=true; sGood(); say('Iron lock groans open. Two down.'); }
             else { sBad(); say('A brute of a keyhole. Something heavy opens this.'); } }],
      ['III · THE BAR', f.lock3,
       f.lock3?'BAR LIFTED':(!f.oiled?'OIL THE BAR MECHANISM':(f.turns<3?'FIT CRANK · TURN ('+f.turns+'/3)':'BAR LIFTED')),
       ()=>{ if(f.lock3){ say('The bar is up.'); return; }
             if(!f.oiled){ if(has('oil')){ f.oiled=true; sGood();
                 say('Oil into the mechanism. It sighs like an old dog.'); }
               else { sBad(); say('Rusted solid. It wants oil before force.'); } return; }
             if(!has('crank')){ sBad(); say('A square socket, no handle. The cabinet drawer?'); return; }
             f.turns++; tone(220+f.turns*60,.25,'triangle',.05);
             if(f.turns>=3){ f.lock3=true; sGood(); say('Third turn — the bar lifts with a clang. ALL THREE OPEN.'); }
             else say('The bar rises a finger-width. Turn again.'); }],
    ];
    rows.forEach((r,i)=>{ const y=232+i*92;
      txt(r[1]?'🔓':'🔒',420,y+24,26);
      txt(r[0],452,y+24,18,r[1]?'#9fe8a8':'#f6ecd4','left',true);
      btn(640,y,300,48,r[1]?'OPEN':r[2],()=>{ step(); r[3](); },!r[1]); });
    btn(440,516,400,50,locksOpen()===3?'PUSH THE DOOR — OUT BEFORE DAWN':'THE DOOR WILL NOT MOVE',()=>{
      step();
      if(locksOpen()===3){ S.won=true; S.panel=null; sBell();
        say('Cold air, river mist, first light. You are out.'); }
      else { sBad(); say(locksOpen()+' of 3 locks open. The door laughs at you.'); }
    },locksOpen()===3);
  }
}
function drawEnd(won){
  ctx.fillStyle='rgba(6,6,12,.55)'; ctx.fillRect(0,0,W,H);
  box(340,220,600,340,'rgba(18,15,26,.97)','#e8b34b');
  txt(won?'OUT BEFORE DAWN':'DAWN. THE GUILDMASTER RETURNS.',640,290,30,'#f6ecd4','center',true);
  txt(won?'Three locks, one hall, no witnesses.':'The key turns in the lock — from the outside.',640,332,16,'#c9b98f','center');
  txt('Moves '+S.moves+' · Hints '+S.hints+' · Time left '+fmt(left()),640,386,18,'#ffe9b0','center',true);
  txt('Locks opened '+locksOpen()+'/3 · Items found '+S.inv.length+'/8',640,422,15,'#e8dcc0','center');
  btn(490,462,300,48,'PLAY AGAIN',()=>location.reload(),true);
}
cv.addEventListener('click',e=>{
  const r=cv.getBoundingClientRect();
  const x=(e.clientX-r.left)*W/r.width, y=(e.clientY-r.top)*H/r.height;
  for(let i=sRegions.length-1;i>=0;i--){ const g=sRegions[i];
    if(x>=g.x&&x<=g.x+g.w&&y>=g.y&&y<=g.y+g.h){ g.fn(); return; } }
  if(S.won||S.lost) return;
  if(camZoomed()&&!S.panel){ camOut(); return; } // klik di luar saat zoom = zoom out
  const wx=(x-cam.x)/cam.z, wy=(y-cam.y)/cam.z;
  for(let i=regions.length-1;i>=0;i--){ const g=regions[i];
    if(wx>=g.x&&wx<=g.x+g.w&&wy>=g.y&&wy<=g.y+g.h){ g.fn(); return; } }
});
setInterval(()=>{ if(!S.won&&!S.lost&&left()<=0&&!SHOT){ S.lost=true; S.panel=null; } },500);

// deterministic staging for screenshots
if(SHOT===1){ S.f.ledger=true; S.f.poker=true; give('ledger'); give('poker');
  S.moves=4; say('Ledger found: the bell last tolled at eleven forty-seven.'); }
if(SHOT===2){ S.f.ledger=true; give('ledger');
  S.moves=2; camSet('shelf');
  say('Ledger: founded 1347 — the bell tolled at 11:47.'); }
if(SHOT===3){ ['ledger','poker','map','smallKey','crank','silver'].forEach(give);
  Object.assign(S.f,{ledger:true,poker:true,map:true,goblet:true,smallKey:true,drawer:true,crank:true,
    clockH:11,clockM:47,clockOpen:true,silver:true,lock1:true,dial:[0,1,2]});
  S.moves=11; S.panel='cabinet'; camSet('cabinet'); say('Silver lock open. The safe wants three beasts, oldest first.'); }
if(SHOT===4){ ['ledger','poker','map','oil','smallKey','crank','silver','iron'].forEach(give);
  Object.assign(S.f,{ledger:true,poker:true,map:true,oil:true,crank:true,silver:true,iron:true,
    lock1:true,lock2:true,lock3:true,oiled:true,turns:3});
  S.moves=16; S.panel='door'; camSet('door');
  say('Third turn — the bar lifts with a clang. ALL THREE OPEN.'); }
img.onload=()=>draw(); if(img.complete) draw();
window.__cam=()=>({x:cam.x,y:cam.y,z:cam.z,t:camT,panel:S.panel,spot:camSpot,msg:S.msg,inv:S.inv.slice()});
