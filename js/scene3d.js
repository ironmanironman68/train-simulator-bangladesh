/* Train Simulator Bangladesh — Three.js scene v9. window.Train3D
   WORLD COORDINATES (the v4 fix):
   - The train renders at the origin; the world moves past it.
   - Every station has a FIXED worldZ for its segment. Its render z is
     worldZ + travelled*SCALE, so as the train advances the station
     approaches, aligns with the platform at the stop point, then
     recedes behind. Stations are never lerped, capped or recycled.
   - Only generic scenery (trees/buildings/poles) recycles in a tile,
     each prop keeping a fixed worldZ inside that tile. */
(function(){
'use strict';
var CDNS=['https://cdnjs.cloudflare.com/ajax/libs/three.js/0.158.0/three.min.js','https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js','https://unpkg.com/three@0.158.0/build/three.min.js'];
var SCALE=0.5;              /* visual units per game metre */
var STOP_DIST=25;           /* game metres from station centre at a perfect stop */
var TRAIN_CENTRE_Z=10;      /* render z of platform centre when stopped alongside */
var TILE=720;               /* scenery recycling tile length (visual units) */
function stationWorldZ(segmentLength){return TRAIN_CENTRE_Z-(segmentLength-STOP_DIST)*SCALE;}
function renderZ(worldZ,travelled){return worldZ+travelled*SCALE;}
function wrapZ(worldZ,cumulative){var z=(worldZ+cumulative*SCALE+690)%TILE;if(z<0)z+=TILE;return z-690;}
var state={ready:false,active:false,cam:'chase',speed:0,distNext:1100,station:'Narsingdi',currentStation:'Dhaka Kamalapur',
 scenery:'city',routeId:'ctg',zone:'city',time:'day',trainColor:0x0a7a43,doorsOpen:false,doorAmt:0,orbitYaw:.42,orbitPitch:.12,
 menu:true,smoke:null,boardPhase:'openDoors',boardKey:'',boardDone:0,boardTotal:0,alightDone:0,alightTotal:0,boardInDone:0,boardInTotal:0,
 segmentLength:1100,travelledSeg:0,prevTravelledSeg:0,cumulative:0,prevDist:1100,fps:0};
var T=null,renderer,scene,camera,sun,hemi,train,coaches=[],props=[],currentPlatform,nextPlatform,rain,skyMat,headlight,otherTrain;
var doorLeaves=[],walkers=[],boardingGroup=null,interior=null,guard=null,guardFlag=null;
var DOOR_Z=[0.8,7.4,9.5,16.1,18.2,24.8,26.9,33.5];
var clockT=0,lastT=0,frames=0,fpsT=0,quality='high',pixelCap=2,sleeperMesh=null,groundTex=null,ballastTex=null,roadTex=null,waterTex=null;
var groundParts=[],roadParts=[],ballastMeshes=[],railMeshes=[],waterPlane=null,bridgeDeck=null,metroDeck=null;
var fastenerMesh=null,weedMesh=null,troughMesh=null,fenceMesh=null,fishplateMesh=null,trackExtras=null,zoneTextures={};
function scriptTimeout(src,ms){return new Promise(function(res,rej){var s=document.createElement('script'),done=false,t=setTimeout(function(){if(!done){done=true;s.remove();rej(new Error('timeout '+src));}},ms);s.src=src;s.onload=function(){if(!done){done=true;clearTimeout(t);window.THREE?res():rej(new Error('no THREE '+src));}};s.onerror=function(){if(!done){done=true;clearTimeout(t);rej(new Error('load '+src));}};document.head.appendChild(s);});}
function loadLocalThree(){var parts=[];for(var i=1;i<=8;i++)parts.push('js/three.'+i+'.txt?v=9');
 return Promise.all(parts.map(function(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(u+' '+r.status);return r.text();});}))
 .then(function(chunks){return scriptTimeout(URL.createObjectURL(new Blob([chunks.join('')],{type:'text/javascript'})),15000);});}
function loadThree(){if(window.THREE)return Promise.resolve();
 var chain=loadLocalThree().catch(function(e){state.loadError=String(e&&e.message||e);throw e;});
 CDNS.forEach(function(u){chain=chain.catch(function(){return scriptTimeout(u,6000);});});
 chain=chain.catch(function(){return loadLocalThree();});
 CDNS.forEach(function(u){chain=chain.catch(function(){return scriptTimeout(u,8000);});});
 return chain;}
/* ---------- procedural textures ---------- */
function tex(w,h,fn){var c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);
 var t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;
 if(T.SRGBColorSpace)t.colorSpace=T.SRGBColorSpace;return t;}
function rng(seed){var s=seed||12345;return function(){s=(s*1103515245+12345)%2147483648;return s/2147483648;};}
function speckle(g,w,h,n,cols,r,aMax){for(var i=0;i<n;i++){g.globalAlpha=.08+r()*(aMax||.25);g.fillStyle=cols[Math.floor(r()*cols.length)];
 g.fillRect(r()*w,r()*h,1+r()*4,1+r()*4);}g.globalAlpha=1;}

function fieldTexture(){return tex(1024,1024,function(g,w,h){var r=rng(77);
 /* muted urban ground: worn grass, dirt and concrete — not bright patchwork */
 g.fillStyle='#66784f';g.fillRect(0,0,w,h);
 var tones=['#5d7048','#6d7f52','#596b45','#75855a','#687550','#7a7d5c'];
 for(var y=0;y<6;y++)for(var x=0;x<6;x++){g.fillStyle=tones[Math.floor(r()*tones.length)];
  g.globalAlpha=.55+r()*.4;g.fillRect(x*171,y*171,171,171);g.globalAlpha=1;}
 for(var i=0;i<260;i++){g.globalAlpha=.05+r()*.13;
  g.fillStyle=['#8a7a55','#4c5c3c','#97906f','#3f5236'][Math.floor(r()*4)];
  g.beginPath();g.ellipse(r()*w,r()*h,18+r()*90,10+r()*46,r()*3,0,7);g.fill();}
 g.globalAlpha=1;
 g.strokeStyle='rgba(52,58,44,.4)';g.lineWidth=3;
 for(var l=0;l<=6;l++){g.beginPath();g.moveTo(l*171,0);g.lineTo(l*171,h);g.stroke();
  g.beginPath();g.moveTo(0,l*171);g.lineTo(w,l*171);g.stroke();}
 speckle(g,w,h,26000,['#43543a','#82936a','#a49a72','#33452e','#c2bd96'],r,.32);});}

function ballastTexture(){return tex(1024,1024,function(g,w,h){var r=rng(31);
 g.fillStyle='#4d3d30';g.fillRect(0,0,w,h);
 for(var i=0;i<9500;i++){var x=r()*w,y=r()*h,s=5+r()*17,sh=58+r()*92,warm=r();
  g.fillStyle='rgb('+Math.round(sh*(.92+warm*.28))+','+Math.round(sh*(.74+warm*.14))+','+Math.round(sh*.58)+')';
  g.beginPath();g.moveTo(x,y);g.lineTo(x+s,y+s*(.2+r()*.3));g.lineTo(x+s*(.55+r()*.35),y+s);
  g.lineTo(x+s*.1,y+s*(.65+r()*.3));g.closePath();g.fill();
  g.fillStyle='rgba(255,246,230,.16)';g.fillRect(x+s*.22,y+s*.14,s*.34,2);
  g.fillStyle='rgba(0,0,0,.28)';g.fillRect(x+s*.15,y+s*.78,s*.55,2);}
 speckle(g,w,h,7000,['#2f2b27','#a79c8d','#6e5a44'],r,.38);});}
function concreteTexture(base){return tex(512,512,function(g,w,h){var r=rng(9);
 g.fillStyle=base;g.fillRect(0,0,w,h);speckle(g,w,h,7000,['#7c8284','#c6cbcc','#666c6e','#e2e5e2'],r,.28);
 g.strokeStyle='rgba(40,45,45,.5)';g.lineWidth=4;
 for(var i=0;i<=4;i++){g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,h);g.stroke();g.beginPath();g.moveTo(0,i*128);g.lineTo(w,i*128);g.stroke();}});}
function brickTexture(){return tex(512,512,function(g,w,h){var r=rng(55);
 g.fillStyle='#cbb59b';g.fillRect(0,0,w,h);
 for(var row=0;row<16;row++)for(var col=0;col<6;col++){var x=col*88+(row%2?44:0)-44,y=row*32;
  var red=145+r()*45;g.fillStyle='rgb('+red+','+(72+r()*26)+','+(50+r()*20)+')';
  g.fillRect(x+3,y+3,82,26);g.fillStyle='rgba(255,255,255,.12)';g.fillRect(x+3,y+3,82,5);}
 speckle(g,w,h,2200,['#7a4a34','#e8d8c0'],r,.25);});}

function corrugatedTexture(tint){return tex(512,512,function(g,w,h){var r=rng(tint?23:21);
 var stops=tint?['#0b4f35','#1d8a5c','#37a874','#0d5f40','#083d2a']:['#5f6d72','#aebabe','#87959a','#4e5a5f','#78868b'];
 for(var x=0;x<w;x+=26){var gr=g.createLinearGradient(x,0,x+26,0);
  gr.addColorStop(0,stops[0]);gr.addColorStop(.38,stops[1]);gr.addColorStop(.55,stops[2]);
  gr.addColorStop(.78,stops[3]);gr.addColorStop(1,stops[4]);g.fillStyle=gr;g.fillRect(x,0,26,h);}
 for(var y=0;y<h;y+=128){g.fillStyle='rgba(0,0,0,.28)';g.fillRect(0,y,w,4);
  g.fillStyle='rgba(255,255,255,.14)';g.fillRect(0,y+4,w,2);}
 for(var i=0;i<90;i++){g.globalAlpha=.05+r()*.16;g.fillStyle=r()>.5?'#5d4630':'#e8f2e8';
  g.fillRect(r()*w,r()*h,3+r()*26,8+r()*70);}
 g.globalAlpha=1;speckle(g,w,h,2400,['#3d3226','#d8e6da'],r,.2);});}

function asphaltTexture(){return tex(512,1024,function(g,w,h){var r=rng(41);
 g.fillStyle='#34383c';g.fillRect(0,0,w,h);
 for(var i=0;i<130;i++){g.globalAlpha=.05+r()*.12;g.fillStyle=r()>.5?'#22262a':'#4c5257';
  g.beginPath();g.ellipse(r()*w,r()*h,20+r()*90,12+r()*60,r()*3,0,7);g.fill();}
 g.globalAlpha=1;speckle(g,w,h,18000,['#1e2226','#565e63','#6a7176','#2a2e33'],r,.34);
 g.strokeStyle='rgba(12,14,16,.55)';g.lineWidth=3;
 for(var c=0;c<14;c++){g.beginPath();var cx=r()*w,cy=r()*h;g.moveTo(cx,cy);
  for(var seg=0;seg<5;seg++){cx+=(r()-.5)*90;cy+=r()*70;g.lineTo(cx,cy);}g.stroke();}
 g.fillStyle='rgba(232,228,210,.92)';g.fillRect(18,0,10,h);g.fillRect(w-28,0,10,h);
 g.fillStyle='rgba(255,215,106,.95)';for(var y=0;y<h;y+=170)g.fillRect(w/2-7,y+18,14,96);
 g.fillStyle='rgba(0,0,0,.18)';g.fillRect(w*.24,0,52,h);g.fillRect(w*.68,0,52,h);});}
function waterTexture(){return tex(256,512,function(g,w,h){var r=rng(63);
 var gr=g.createLinearGradient(0,0,w,0);gr.addColorStop(0,'#2e6f8e');gr.addColorStop(.5,'#57a8c4');gr.addColorStop(1,'#2e6f8e');
 g.fillStyle=gr;g.fillRect(0,0,w,h);g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=2;
 for(var i=0;i<70;i++){var y=r()*h,x=r()*w;g.beginPath();g.moveTo(x,y);g.lineTo(x+18+r()*40,y);g.stroke();}});}

function facadeTexture(base,seed){return tex(1024,1024,function(g,w,h){var r=rng(seed*7919+13);
 /* weathered plaster base with vertical rain stains */
 g.fillStyle=base;g.fillRect(0,0,w,h);
 for(var i=0;i<420;i++){g.globalAlpha=.03+r()*.09;
  g.fillStyle=r()>.45?'#ffffff':'#4a3d2c';
  g.beginPath();g.ellipse(r()*w,r()*h,24+r()*150,16+r()*90,r()*3,0,7);g.fill();}
 g.globalAlpha=1;
 for(var st=0;st<46;st++){var sx=r()*w,sw=4+r()*22,sl=90+r()*520;
  var sg=g.createLinearGradient(0,0,0,sl);sg.addColorStop(0,'rgba(62,50,36,.30)');sg.addColorStop(1,'rgba(62,50,36,0)');
  g.fillStyle=sg;g.save();g.translate(sx,r()*300);g.fillRect(0,0,sw,sl);g.restore();}
 speckle(g,w,h,15000,['rgba(70,58,42,.8)','rgba(255,252,240,.9)','rgba(120,104,80,.8)'],r,.14);
 var floors=12,cols=9,fh=(h-118)/floors,cw=w/cols;
 for(var floor=0;floor<floors;floor++){var y=14+floor*fh;
  g.fillStyle='rgba(70,56,40,.34)';g.fillRect(0,y+fh-7,w,7);          /* slab shadow */
  g.fillStyle='rgba(255,255,255,.20)';g.fillRect(0,y+fh-9,w,2);
  for(var col=0;col<cols;col++){var x=18+col*cw,ww=cw-38,wh=fh-24,roll=r();
   /* recess + frame */
   g.fillStyle='rgba(52,42,30,.55)';g.fillRect(x-4,y-3,ww+8,wh+8);
   g.fillStyle='#e9e2d0';g.fillRect(x,y,ww,wh);
   var wg=g.createLinearGradient(x,y,x+ww,y+wh);
   if(roll>.72){wg.addColorStop(0,'#ffe9b0');wg.addColorStop(.55,'#d9a84e');wg.addColorStop(1,'#8a6428');}
   else if(roll>.34){wg.addColorStop(0,'#cfe6f2');wg.addColorStop(.42,'#7fa9bd');wg.addColorStop(1,'#3d5c6c');}
   else{wg.addColorStop(0,'#4c5a62');wg.addColorStop(1,'#202a30');}
   g.fillStyle=wg;g.fillRect(x+5,y+5,ww-10,wh-10);
   /* diagonal sky reflection */
   g.fillStyle='rgba(255,255,255,.20)';g.beginPath();
   g.moveTo(x+8,y+wh-6);g.lineTo(x+ww*.52,y+6);g.lineTo(x+ww*.78,y+6);g.lineTo(x+ww*.34,y+wh-6);g.closePath();g.fill();
   /* mullions + some curtains / open shutters */
   g.strokeStyle='rgba(238,234,220,.92)';g.lineWidth=4;
   g.beginPath();g.moveTo(x+ww/2,y+5);g.lineTo(x+ww/2,y+wh-5);
   g.moveTo(x+5,y+wh/2);g.lineTo(x+ww-5,y+wh/2);g.stroke();
   if(r()>.62){g.fillStyle='rgba(122,44,52,.72)';g.fillRect(x+6,y+6,ww*.24,wh-12);}
   if(r()>.78){g.fillStyle='rgba(24,30,34,.75)';g.fillRect(x+ww*.55,y+6,ww*.4,wh*.46);}
   g.fillStyle='rgba(255,255,255,.34)';g.fillRect(x-2,y+wh+2,ww+4,4); /* sill */
   /* AC outdoor unit with fan grille + drip stain */
   if(r()>.52){var ax=x+ww*.18,ay=y+wh+9;
    g.fillStyle='#cfd4d2';g.fillRect(ax,ay,ww*.62,24);
    g.strokeStyle='rgba(90,100,104,.8)';g.lineWidth=2;g.strokeRect(ax,ay,ww*.62,24);
    g.beginPath();g.arc(ax+ww*.2,ay+12,8,0,7);g.stroke();
    g.beginPath();g.moveTo(ax+ww*.38,ay+5);g.lineTo(ax+ww*.58,ay+5);
    g.moveTo(ax+ww*.38,ay+12);g.lineTo(ax+ww*.58,ay+12);g.moveTo(ax+ww*.38,ay+19);g.lineTo(ax+ww*.58,ay+19);g.stroke();
    g.fillStyle='rgba(70,58,42,.28)';g.fillRect(ax+4,ay+24,ww*.4,26);}
   /* balcony rail on some units */
   if(r()>.8){g.strokeStyle='rgba(38,44,48,.85)';g.lineWidth=3;
    for(var bI=0;bI<6;bI++){g.beginPath();g.moveTo(x+4+bI*(ww-8)/5,y+wh-4);g.lineTo(x+4+bI*(ww-8)/5,y+wh+18);g.stroke();}
    g.beginPath();g.moveTo(x,y+wh+18);g.lineTo(x+ww,y+wh+18);g.stroke();}
  }}
 /* one restrained billboard, not a cartoon block */
 if(seed%3!==2){var bb=['#0f7a4d','#c93a2e','#e08a12','#1f6fb8','#5b4bc4'][seed%5];
  var bx=70+((seed*113)%420),by=150+((seed*167)%430);
  g.fillStyle='rgba(30,34,38,.9)';g.fillRect(bx-8,by-8,356,132);
  g.fillStyle=bb;g.fillRect(bx,by,340,116);
  var bg=g.createLinearGradient(bx,by,bx+340,by+116);bg.addColorStop(0,'rgba(255,255,255,.28)');bg.addColorStop(.5,'rgba(255,255,255,0)');
  g.fillStyle=bg;g.fillRect(bx,by,340,116);
  g.fillStyle='#fff';g.font='bold 52px system-ui';g.textAlign='center';
  g.fillText(['CHA','HOTEL','MOBILE','BAZAR','RAIL'][seed%5],bx+170,by+62);
  g.font='600 25px system-ui';g.fillText('ঢাকা · DHAKA',bx+170,by+98);}
 /* ground-floor shops: shutters, awnings, signs */
 g.fillStyle='rgba(34,40,38,.94)';g.fillRect(0,h-118,w,118);
 for(var shop=0;shop<4;shop++){var shx=22+shop*(w/4);
  g.fillStyle=['#0b5c3a','#8a2f24','#14508a','#6b4a12'][(seed+shop)%4];g.fillRect(shx,h-112,w/4-36,34);
  g.fillStyle='#ffe9a8';g.font='bold 25px system-ui';g.textAlign='center';
  g.fillText(['চা স্টল','হোটেল','দোকান','ফার্মেসি'][(seed+shop)%4],shx+(w/4-36)/2,h-88);
  var shg=g.createLinearGradient(shx,h-74,shx,h);
  shg.addColorStop(0,'#5d6a70');shg.addColorStop(1,'#2c3438');g.fillStyle=shg;
  g.fillRect(shx,h-74,w/4-36,66);
  g.strokeStyle='rgba(210,220,224,.35)';g.lineWidth=2;
  for(var sl2=0;sl2<6;sl2++){g.beginPath();g.moveTo(shx,h-66+sl2*11);g.lineTo(shx+w/4-36,h-66+sl2*11);g.stroke();}
  g.fillStyle='rgba(255,220,150,.20)';g.fillRect(shx+10,h-70,44,58);}
});}
function cssColor(hex){return '#'+('000000'+hex.toString(16)).slice(-6);}

function coachSideTexture(color){return tex(2048,512,function(g,w,h){var r=rng(101);
 var gr=g.createLinearGradient(0,0,0,h);
 gr.addColorStop(0,'#128452');gr.addColorStop(.34,'#0a6b3f');gr.addColorStop(.78,'#075c36');gr.addColorStop(1,'#043d24');
 g.fillStyle=gr;g.fillRect(0,0,w,h);
 /* panel seams, rivets, grime */
 g.strokeStyle='rgba(0,0,0,.28)';g.lineWidth=3;
 for(var px=0;px<=w;px+=170){g.beginPath();g.moveTo(px,0);g.lineTo(px,h);g.stroke();}
 g.fillStyle='rgba(230,255,240,.35)';
 for(var rv=24;rv<w;rv+=42){g.beginPath();g.arc(rv,24,3,0,7);g.arc(rv,h-26,3,0,7);g.fill();}
 for(var i2=0;i2<170;i2++){g.globalAlpha=.04+r()*.1;g.fillStyle=r()>.5?'#021f12':'#c9f2d8';
  g.beginPath();g.ellipse(r()*w,r()*h,20+r()*130,8+r()*40,0,0,7);g.fill();}
 g.globalAlpha=1;
 g.fillStyle='#f7c948';g.fillRect(0,322,w,20);g.fillStyle='rgba(255,255,255,.85)';g.fillRect(0,314,w,5);
 g.fillStyle='#f7c948';g.fillRect(0,54,w,8);
 g.fillStyle='rgba(255,255,255,.14)';g.fillRect(0,92,w,18);
 /* windows: deep frames, glass, curtains, passengers, reflections */
 for(var i=0;i<8;i++){var x=252+i*192;
  g.fillStyle='rgba(0,0,0,.5)';g.fillRect(x-8,118,164,168);
  g.fillStyle='#e9e4d2';g.fillRect(x,126,148,152);
  var wg=g.createLinearGradient(x,126,x+148,278);
  wg.addColorStop(0,'#d8f0fa');wg.addColorStop(.4,'#6f9fb8');wg.addColorStop(1,'#213f50');
  g.fillStyle=wg;g.fillRect(x+9,135,130,134);
  g.fillStyle='rgba(255,255,255,.26)';g.beginPath();
  g.moveTo(x+16,266);g.lineTo(x+82,138);g.lineTo(x+112,138);g.lineTo(x+48,266);g.closePath();g.fill();
  g.fillStyle='rgba(128,32,44,.82)';g.fillRect(x+9,135,27,134);g.fillRect(x+112,135,27,134);
  g.fillStyle='rgba(255,220,170,.25)';g.fillRect(x+9,135,27,18);g.fillRect(x+112,135,27,18);
  if(r()>.24){var hx=x+58+r()*34;
   g.fillStyle='rgba(28,24,22,.9)';g.beginPath();g.arc(hx,218,25,0,7);g.fill();
   g.fillStyle=['rgba(146,42,42,.9)','rgba(42,82,146,.9)','rgba(214,150,42,.9)'][i%3];
   g.fillRect(hx-34,240,68,29);}
  g.strokeStyle='rgba(244,242,232,.95)';g.lineWidth=5;g.strokeRect(x+9,135,130,134);
  g.beginPath();g.moveTo(x+74,135);g.lineTo(x+74,269);g.stroke();
  g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x,278,148,8);}
 /* end doors with vents, handles, warning stripes */
 [34,w-198].forEach(function(x){
  g.fillStyle='rgba(0,0,0,.55)';g.fillRect(x-6,104,176,382);
  g.fillStyle='#0b4f30';g.fillRect(x,112,164,366);
  g.strokeStyle='#e9e4d2';g.lineWidth=6;g.strokeRect(x+8,120,148,350);
  var dg=g.createLinearGradient(x,140,x+164,300);dg.addColorStop(0,'#cfeaf6');dg.addColorStop(1,'#2c5468');
  g.fillStyle=dg;g.fillRect(x+28,142,108,128);g.strokeRect(x+28,142,108,128);
  g.strokeStyle='rgba(220,240,228,.55)';g.lineWidth=4;
  for(var vI=0;vI<5;vI++){g.beginPath();g.moveTo(x+28,318+vI*22);g.lineTo(x+136,318+vI*22);g.stroke();}
  g.beginPath();g.moveTo(x+82,120);g.lineTo(x+82,470);g.stroke();
  g.fillStyle='#ffd76a';g.beginPath();g.arc(x+62,306,8,0,7);g.arc(x+102,306,8,0,7);g.fill();
  for(var ws=0;ws<5;ws++){g.fillStyle=ws%2?'#f7c948':'#17211c';
   g.save();g.translate(x+12+ws*30,478);g.transform(1,0,-.5,1,0,0);g.fillRect(0,0,30,18);g.restore();}});
 g.fillStyle='#fff';g.font='bold 46px system-ui';g.textAlign='center';
 g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=5;g.shadowOffsetY=3;
 g.fillText('বাংলাদেশ রেলওয়ে · BANGLADESH RAILWAY',w/2,392);
 g.fillStyle='#ffe9a8';g.font='bold 34px system-ui';g.fillText('INTERCITY · আন্তঃনগর · ৭২১',w/2,444);
 g.shadowBlur=0;g.shadowOffsetY=0;
 var dirt=g.createLinearGradient(0,h-92,0,h);dirt.addColorStop(0,'rgba(30,22,14,0)');dirt.addColorStop(1,'rgba(30,22,14,.5)');
 g.fillStyle=dirt;g.fillRect(0,h-92,w,92);
 speckle(g,w,h,2600,['rgba(0,0,0,.7)','rgba(255,255,255,.8)'],r,.1);});}

function locoSideTexture(color){return tex(2048,640,function(g,w,h){var r=rng(202);
 var gr=g.createLinearGradient(0,0,0,h);
 gr.addColorStop(0,'#128452');gr.addColorStop(.55,'#0a6b3f');gr.addColorStop(1,'#043d24');
 g.fillStyle=gr;g.fillRect(0,0,w,h);
 g.strokeStyle='rgba(0,0,0,.3)';g.lineWidth=3;
 for(var px=0;px<=w;px+=190){g.beginPath();g.moveTo(px,0);g.lineTo(px,h);g.stroke();}
 g.fillStyle='#f7c948';g.fillRect(0,408,w,24);g.fillRect(0,66,w,10);
 g.fillStyle='rgba(255,255,255,.14)';g.fillRect(0,108,w,22);
 for(var i=0;i<5;i++){var x=150+i*250;
  g.fillStyle='rgba(0,0,0,.55)';g.fillRect(x-8,168,224,204);
  g.fillStyle='#14231c';g.fillRect(x,176,208,188);
  g.strokeStyle='rgba(205,228,216,.6)';g.lineWidth=5;
  for(var l=0;l<8;l++){g.beginPath();g.moveTo(x+16,198+l*21);g.lineTo(x+192,198+l*21);g.stroke();}
  g.strokeStyle='rgba(233,228,210,.8)';g.strokeRect(x,176,208,188);}
 var cx=1610;
 g.fillStyle='rgba(0,0,0,.5)';g.fillRect(cx-8,118,330,252);
 g.fillStyle='#e9e4d2';g.fillRect(cx,126,314,236);
 var wg=g.createLinearGradient(cx,126,cx+314,362);wg.addColorStop(0,'#d8f0fa');wg.addColorStop(1,'#2c5468');
 g.fillStyle=wg;g.fillRect(cx+14,140,286,208);
 g.fillStyle='rgba(255,255,255,.24)';g.beginPath();g.moveTo(cx+30,344);g.lineTo(cx+170,144);g.lineTo(cx+224,144);g.lineTo(cx+88,344);g.closePath();g.fill();
 g.fillStyle='rgba(28,24,22,.9)';g.beginPath();g.arc(cx+158,272,34,0,7);g.fill();g.fillRect(cx+108,302,100,46);
 g.strokeStyle='rgba(244,242,232,.95)';g.lineWidth=6;g.strokeRect(cx+14,140,286,208);
 g.beginPath();g.moveTo(cx+157,140);g.lineTo(cx+157,348);g.stroke();
 g.fillStyle='#fff';g.font='bold 62px system-ui';g.textAlign='center';
 g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=5;g.shadowOffsetY=3;
 g.fillText('বাংলাদেশ রেলওয়ে',760,486);
 g.fillStyle='#ffe9a8';g.font='bold 76px system-ui';g.fillText('2921',1767,540);
 g.shadowBlur=0;g.shadowOffsetY=0;
 var dirt=g.createLinearGradient(0,h-120,0,h);dirt.addColorStop(0,'rgba(30,22,14,0)');dirt.addColorStop(1,'rgba(30,22,14,.52)');
 g.fillStyle=dirt;g.fillRect(0,h-120,w,120);
 speckle(g,w,h,2200,['rgba(0,0,0,.7)','rgba(255,255,255,.7)'],r,.1);});}
function signTexture(main,sub,bg,fg){return tex(1024,192,function(g,w,h){
 g.fillStyle=bg||'#075c39';g.fillRect(0,0,w,h);g.strokeStyle=fg||'#ffd76a';g.lineWidth=10;g.strokeRect(8,8,w-16,h-16);
 g.fillStyle='#fff';g.textAlign='center';g.font='bold 72px system-ui';g.fillText(main,w/2,88);
 g.font='600 42px system-ui';g.fillStyle=fg||'#ffd76a';g.fillText(sub,w/2,150);});}
function signBoard(main,sub,w,h,bg,fg){
 /* Two correct-reading faces back-to-back — never a mirrored texture. */
 var g=new T.Group(),m=stdM({map:signTexture(main,sub,bg,fg),roughness:.55});
 var frame=new T.Mesh(new T.BoxGeometry(w,h,.1),mat(0x0a3a28,.6,.3));frame.castShadow=true;g.add(frame);
 [1,-1].forEach(function(s){var f=new T.Mesh(new T.PlaneGeometry(w-.06,h-.06),m);
  f.position.z=s*.056;if(s<0)f.rotation.y=Math.PI;g.add(f);});
 return g;}
/* ---------- shared geometry / materials ---------- */
var geoCache={};
function boxGeo(w,h,d){var k=w+','+h+','+d;if(!geoCache[k])geoCache[k]=new T.BoxGeometry(w,h,d);return geoCache[k];}
function stdM(o){return new T.MeshStandardMaterial(o);}
function mat(c,r,m){return stdM({color:c,roughness:r==null?.75:r,metalness:m||0});}
var MAT={};
function sharedMats(){if(MAT.dark)return MAT;
 MAT.dark=mat(0x1c2226,.55,.45);MAT.steel=stdM({color:0xe2e9ed,roughness:.16,metalness:.96});
 MAT.roof=mat(0x9aa5a8,.48,.35);MAT.roofDark=mat(0x8d979b,.5,.4);MAT.cream=mat(0xf2ead2,.5,.08);
 MAT.red=mat(0xd92c22,.42,.15);MAT.glass=stdM({color:0xa8d8ec,roughness:.07,metalness:.75,transparent:true,opacity:.94});
 MAT.wood=mat(0x8a5a33,.85);MAT.greenMetal=mat(0x14532d,.48,.5);MAT.skin=mat(0xc68863,.65);
 MAT.concrete=stdM({map:concreteTexture('#a7abad'),roughness:.95});MAT.concrete.bumpMap=MAT.concrete.map;MAT.concrete.bumpScale=.6;
 MAT.brick=stdM({map:brickTexture(),roughness:.92});MAT.brick.bumpMap=MAT.brick.map;MAT.brick.bumpScale=.8;
 MAT.corrugated=stdM({map:corrugatedTexture(),roughness:.55,metalness:.5});MAT.corrugated.bumpMap=MAT.corrugated.map;MAT.corrugated.bumpScale=1.2;
 MAT.greenRoof=stdM({map:corrugatedTexture(true),roughness:.52,metalness:.42});MAT.greenRoof.bumpMap=MAT.greenRoof.map;MAT.greenRoof.bumpScale=1.2;MAT.greenRoof.map.repeat.set(3,14);
 MAT.ballast=stdM({map:(ballastTex=ballastTexture()),roughness:1});MAT.ballast.bumpMap=MAT.ballast.map;MAT.ballast.bumpScale=1.6;
 MAT.ballast.map.repeat.set(1,1);
 MAT.sleeper=stdM({map:concreteTexture('#83898c'),roughness:.95});
 return MAT;}
function box(parent,w,h,d,x,y,z,m){var o=new T.Mesh(boxGeo(w,h,d),m);o.position.set(x,y,z);
 o.castShadow=w*h*d>.45;o.receiveShadow=true;parent.add(o);return o;}
function cyl(parent,rt,rb,h,x,y,z,m,seg){var o=new T.Mesh(new T.CylinderGeometry(rt,rb,h,seg||16),m);
 o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function flattenedRoof(parent,width,length,y,z,m){
 /* Shallow curved roof — NOT a full cylinder tube. */
 var roofGeo=new T.CylinderGeometry(width/2,width/2,length,24);roofGeo.rotateX(Math.PI/2);
 var roof=new T.Mesh(roofGeo,m);roof.scale.set(1,.34,1); /* shallow cap; lower half hidden in body */
 roof.position.set(0,y,z);roof.castShadow=true;roof.receiveShadow=true;parent.add(roof);return roof;}
function bogies(car,centres){
 centres.forEach(function(cz){
  box(car,2.25,.42,2.5,0,.58,cz,MAT.dark);
  [-1.18,1.18].forEach(function(x){box(car,.14,.62,2.3,x,.5,cz,mat(0x2b3338,.45,.6));});
  [-.78,.78].forEach(function(dz){var axle=cyl(car,.07,.07,2.1,0,.44,cz+dz,MAT.steel,10);axle.rotation.z=Math.PI/2;
   [-.78,.78].forEach(function(x){
    var wg=new T.CylinderGeometry(.44,.44,.16,24);wg.rotateZ(Math.PI/2);
    var wheel=new T.Mesh(wg,mat(0x272e34,.32,.85));wheel.position.set(x,.44,cz+dz);
    wheel.castShadow=true;wheel.userData.wheel=true;car.add(wheel);
    var hub=new T.Mesh(new T.CylinderGeometry(.15,.15,.2,14),MAT.steel);
    hub.geometry.rotateZ(Math.PI/2);hub.position.copy(wheel.position);hub.userData.wheel=true;car.add(hub);});});
  box(car,1.7,.34,1.5,0,.86,cz,mat(0x39434a,.55,.4));});}
function buildTrain(color,isMain){
 sharedMats();
 if(isMain)doorLeaves=[];
 var g=new T.Group(),bodyM=mat(color,.36,.28),cars=[];
 var coachSide=stdM({map:coachSideTexture(color),roughness:.34,metalness:.26});coachSide.bumpMap=coachSide.map;coachSide.bumpScale=.25;
 var locoSide=stdM({map:locoSideTexture(color),roughness:.34,metalness:.26});locoSide.bumpMap=locoSide.map;locoSide.bumpScale=.25;
 var endM=mat(color,.45,.2);
 /* locomotive: front faces -z */
 var loco=new T.Group();
 var locoBody=new T.Mesh(boxGeo(2.9,2.35,6.4),[locoSide,locoSide,MAT.roof,MAT.dark,endM,endM]);
 locoBody.position.set(0,2.12,-3.4);locoBody.castShadow=true;locoBody.receiveShadow=true;loco.add(locoBody);
 /* cab */
 box(loco,2.92,1.15,1.9,0,3.35,-5.9,bodyM);
 box(loco,2.35,.92,.1,0,3.42,-6.88,MAT.glass);
 [-1.47,1.47].forEach(function(x){box(loco,.06,.8,1.25,x,3.42,-5.9,MAT.glass);});
 flattenedRoof(loco,3.05,2.1,3.95,-5.9,MAT.roof);
 flattenedRoof(loco,2.95,4.6,3.32,-2.6,MAT.roof);
 /* nose, pilot, coupler, lights */
 var nose=box(loco,2.72,1.35,1.7,0,1.62,-7.35,bodyM);nose.rotation.x=.1;
 box(loco,2.76,.5,1.74,0,1.06,-7.35,MAT.cream);box(loco,2.78,.3,.18,0,2.12,-8.16,MAT.red);
 var pilot=box(loco,2.9,.85,.28,0,.48,-8.35,MAT.dark);pilot.rotation.x=.5;
 box(loco,.42,.34,.85,0,.78,-8.65,MAT.dark);
 [-.95,.95].forEach(function(x){var hl=cyl(loco,.18,.2,.14,x,1.78,-8.24,mat(0xfff2b0,.18,.1),18);hl.rotation.x=Math.PI/2;
  var rim=cyl(loco,.23,.23,.08,x,1.78,-8.2,MAT.dark,18);rim.rotation.x=Math.PI/2;});
 var plate=signBoard('2921','BANGLADESH RAILWAY',1.15,.42);
 plate.position.set(0,2.62,-8.2);plate.rotation.y=Math.PI;loco.add(plate);
 /* roof fans, exhausts, horn, handrails */
 [-1.4,-3.1].forEach(function(z){var fan=cyl(loco,.62,.62,.16,0,3.62,z,MAT.roofDark,22);
  for(var b=0;b<5;b++){var blade=box(loco,1.05,.05,.16,0,3.72,z,MAT.dark);blade.rotation.y=b*Math.PI/5;}});
 cyl(loco,.17,.22,.62,-.72,3.75,-4.35,MAT.dark);cyl(loco,.17,.22,.62,.72,3.75,-4.35,MAT.dark);
 [-1.52,1.52].forEach(function(x){var rail=cyl(loco,.028,.028,6.1,x,2.72,-3.5,MAT.steel,8);rail.rotation.x=Math.PI/2;
  for(var p=0;p<5;p++)cyl(loco,.025,.025,.62,x,2.42,-6.1+p*1.35,MAT.steel,8);});
 box(loco,2.5,.5,6.2,0,.78,-3.6,MAT.dark); /* underframe */
 bogies(loco,[-5.9,-1.2]);g.add(loco);cars=[loco];
 /* coaches */
 for(var c=0;c<4;c++){var car=new T.Group(),z=4.1+c*8.7;
  var body=new T.Mesh(boxGeo(2.92,2.5,8.1),[coachSide,coachSide,MAT.roof,MAT.dark,endM,endM]);
  body.position.set(0,2.08,z);body.castShadow=true;body.receiveShadow=true;car.add(body);
  flattenedRoof(car,3.02,8.15,3.34,z,MAT.roof);
  box(car,1.65,.3,2.3,0,3.72,z-1.6,mat(0xaeb8ba,.48,.42)); /* AC pod */
  box(car,1.1,.22,1.3,0,3.66,z+2.2,mat(0x98a2a4,.5,.4));
  for(var rib=0;rib<9;rib++)box(car,2.2,.07,.12,0,3.78,z-3.4+rib*.85,MAT.roofDark); /* roof ribs */
  [-1.52,1.52].forEach(function(sx){[z-3.3,z+3.3].forEach(function(dz2){
   box(car,.3,.08,1.15,sx,.78,dz2,MAT.dark);box(car,.32,.05,1.15,sx,.84,dz2,mat(0xf7c948,.6));});}); /* steps */
  [-4.12,4.12].forEach(function(dz){box(car,2.35,2.25,.34,0,2.05,z+dz,MAT.dark); /* gangway bellows */
   box(car,1.15,1.75,.12,0,2.0,z+dz+(dz>0?.2:-.2),MAT.glass);});
  box(car,2.45,.46,7.7,0,.74,z,MAT.dark);
  [-1.5,1.5].forEach(function(x){box(car,.08,.34,7.9,x,.98,z,MAT.red);});
  bogies(car,[z-2.75,z+2.75]);
  if(isMain){/* real sliding doors on the platform side (+x) */
   [z-3.3,z+3.3].forEach(function(dz){
    box(car,.05,1.98,1.18,1.47,1.98,dz,mat(0x140f08,.9)); /* dark doorway */
    box(car,.04,1.7,.95,1.455,2.02,dz,new T.MeshBasicMaterial({color:0xffca7a})); /* warm interior glow */
    box(car,.34,.09,1.2,1.58,1.0,dz,MAT.dark); /* step */
    [-1,1].forEach(function(dir){
     var leaf=new T.Group();
     box(leaf,.07,1.94,.58,0,0,0,bodyM);
     box(leaf,.03,.72,.4,.045,.42,0,MAT.glass);
     box(leaf,.03,.16,.58,.045,-.62,0,MAT.red);
     box(leaf,.03,.5,.05,.06,-.1,dir*-.2,MAT.steel);
     leaf.position.set(1.5,1.98,dz+dir*.29);car.add(leaf);
     doorLeaves.push({leaf:leaf,baseZ:dz+dir*.29,dir:dir});});
   });}
  g.add(car);cars.push(car);}
 g.userData.cars=cars;if(isMain)coaches=cars;
 return g;}
function person(parent,x,y,z,shirt,pants){
 var p=new T.Group();
 cyl(p,.2,.26,.92,0,1.28,0,mat(shirt,.85),12);
 var head=new T.Mesh(new T.SphereGeometry(.205,16,13),MAT.skin);
 head.position.y=2.0;head.castShadow=true;p.add(head);
 cyl(p,.215,.225,.13,0,2.15,0,mat(0x211a16,.9),14); /* hair cap */
 [-.12,.12].forEach(function(dx){cyl(p,.085,.1,.82,dx,.42,0,mat(pants,.9),10);
  var arm=cyl(p,.06,.07,.72,dx*2.15,1.3,0,mat(shirt,.85),10);arm.rotation.z=dx>0?-.16:.16;});
 p.position.set(x,y,z);p.rotation.y=-Math.PI/2;parent.add(p);return p;}
function walkerFigure(shirt,pants,seed){
 var p=new T.Group(),r=rng(seed);
 var torso=cyl(p,.19,.25,.78,0,1.22,0,mat(shirt,.85),12);
 var head=new T.Mesh(new T.SphereGeometry(.2,16,13),MAT.skin);
 head.position.y=1.86;head.castShadow=true;p.add(head);
 cyl(p,.21,.22,.13,0,2.0,0,mat(0x211a16,.9),14);
 var limbs={};
 [-1,1].forEach(function(s){
  var leg=new T.Group();leg.position.set(s*.11,.86,0);
  cyl(leg,.08,.095,.84,0,-.42,0,mat(pants,.9),10);
  box(leg,.13,.08,.26,0,-.85,.05,MAT.dark);p.add(leg);limbs[s<0?'legL':'legR']=leg;
  var arm=new T.Group();arm.position.set(s*.27,1.5,0);
  cyl(arm,.055,.065,.68,0,-.32,0,mat(shirt,.85),10);p.add(arm);limbs[s<0?'armL':'armR']=arm;});
 if(r()>.45)box(p,.34,.5,.2,.34,.95,.05,mat([0xd94f4f,0x3f7fd9,0xf2b134,0x2c7a5b][seed%4],.75)); /* bag */
 p.userData.limbs=limbs;p.scale.setScalar(.94);return p;}
function rebuildWalkers(){
 if(!boardingGroup)return;
 while(boardingGroup.children.length)boardingGroup.remove(boardingGroup.children[0]);
 walkers=[];
 var cols=[0xd94f4f,0x3f7fd9,0xf2b134,0x7a4fd9,0x2fbfa0,0xe8e2d2,0xe2703a,0x2c7a5b,0xe24f8a,0x4a90d9];
 var pants=[0x2c3540,0x4a3a2c,0x24304a,0x5a4a6a];
 var r=rng(900+state.boardKey.length*131+state.boardTotal*7);
 function addWalkers(kind,count){
  var n=Math.min(12,count);
  for(var i=0;i<n;i++){
   var fig=walkerFigure(cols[(i+(kind==='out'?3:0))%cols.length],pants[i%4],700+i*17+(kind==='out'?5:0));
   var dz=DOOR_Z[i%6];
   walkers.push({fig:fig,kind:kind,doorZ:dz,
    startX:kind==='in'?5.0+r()*3.2:1.15,startZ:dz+(r()-.5)*4.4,
    endX:kind==='in'?1.15:5.6+r()*3.0,endZ:dz+(r()-.5)*5.2,
    delay:n<=1?0:(i/(n))*0.62,phase:r()*6.28});
   boardingGroup.add(fig);}}
 addWalkers('out',state.alightTotal);
 addWalkers('in',state.boardInTotal);
 /* guard with green flag beside the first coach door */
 guard=walkerFigure(0xf2f2f2,0x14532d,4242);
 guard.position.set(2.75,1.06,-0.6);guard.rotation.y=-Math.PI/2;
 var cap=cyl(guard,.22,.23,.12,0,2.06,0,MAT.greenMetal,14);
 guardFlag=new T.Group();guardFlag.position.set(.3,1.5,0);
 cyl(guardFlag,.02,.02,.85,0,.4,0,MAT.wood,8);
 box(guardFlag,.03,.42,.62,0,.68,.33,mat(0x19b85c,.8));
 guardFlag.rotation.x=.9;guard.add(guardFlag);
 boardingGroup.add(guard);
}
function buildInterior(){
 sharedMats();
 var g=new T.Group();
 var wallM=mat(0xe8e0c8,.85),wallLow=mat(0x14532d,.8),floorM=mat(0x4a4038,.95),ceilM=mat(0xf4f0e2,.9);
 box(g,2.8,.1,8.4,0,1.02,4.1,floorM);                 /* floor */
 box(g,2.8,.1,8.4,0,3.32,4.1,ceilM);                 /* ceiling */
 [-1,1].forEach(function(s){
  box(g,.08,.78,8.4,s*1.4,1.42,4.1,wallLow);        /* lower wall */
  box(g,.08,.62,8.4,s*1.4,3.02,4.1,wallM);          /* upper wall */
  for(var i=0;i<7;i++)box(g,.09,.95,.34,s*1.4,2.28,.45+i*1.22,wallM); /* window pillars */
  var glass=box(g,.03,.92,8.4,s*1.41,2.28,4.1,
   stdM({color:0xbfe2f2,roughness:.08,metalness:.4,transparent:true,opacity:.16}));
  glass.castShadow=false;
  box(g,.5,.07,8.2,s*1.12,2.92,4.1,MAT.steel);      /* luggage rack */
 });
 box(g,2.8,2.4,.1,0,2.17,-.05,wallM);                /* front end wall */
 box(g,.95,1.95,.06,0,2.0,.02,mat(0x123f2a,.7));     /* gangway door */
 box(g,.62,.72,.04,0,2.5,.06,MAT.glass);
 /* ceiling light strips + fans */
 [-.55,.55].forEach(function(x){var strip=box(g,.34,.05,7.8,x,3.26,4.1,new T.MeshBasicMaterial({color:0xfff3cf}));strip.castShadow=false;});
 [1.8,4.1,6.4].forEach(function(z){cyl(g,.34,.34,.07,0,3.22,z,MAT.dark,20);
  for(var b=0;b<3;b++){var blade=box(g,.95,.03,.2,0,3.18,z,mat(0xd8dcd8,.6));blade.rotation.y=b*Math.PI/3;}});
 /* seats: pairs each side of the aisle, facing forward (-z) */
 var seatM=mat(0x1c62d8,.75),seatM2=mat(0x0a7a43,.75);
 var cols=[0xd94f4f,0xf2b134,0x7a4fd9,0xe2703a,0x2fbfa0];
 for(var row=0;row<5;row++){var z=1.15+row*1.42;
  [-1,1].forEach(function(s){
   box(g,1.06,.16,.62,s*.86,1.52,z,row%2?seatM2:seatM);          /* cushion */
   var back=box(g,1.06,.78,.14,s*.86,1.95,z+.36,row%2?seatM2:seatM);back.rotation.x=.1;
   box(g,.95,.45,.5,s*.86,1.24,z,mat(0x39434a,.7,.3));            /* base */
   if((row+(s>0?1:0))%2===0){ /* seated passenger */
    var px=s*(.62+((row%3)*.18));
    cyl(g,.17,.23,.62,px,1.92,z+.12,mat(cols[(row+(s>0?2:0))%5],.85),12);
    var hd=new T.Mesh(new T.SphereGeometry(.185,16,13),MAT.skin);
    hd.position.set(px,2.42,z+.08);hd.castShadow=true;g.add(hd);
    cyl(g,.195,.205,.12,px,2.55,z+.08,mat(0x211a16,.9),14);
    [-.1,.1].forEach(function(dx){var thigh=box(g,.15,.15,.52,px+dx,1.56,z-.28,mat(0x2c3540,.9));
     box(g,.14,.5,.14,px+dx,1.28,z-.52,mat(0x2c3540,.9));});
   }
  });}
 /* poster + route map on the wall */
 var poster=signBoard('চা খান','TEA · SNACKS',1.25,.85);
 poster.position.set(-1.34,2.3,6.9);poster.rotation.y=Math.PI/2;g.add(poster);
 g.visible=false;return g;}
function stationStyle(name){
 if(['Uttara North','Mirpur 10','Kazipara','Farmgate','Shahbagh','Motijheel'].indexOf(name)>=0)return'metro';
 if(name==='Padma Bridge'||name==='Jamuna Bridge')return'bridge';
 if(name==='Chattogram'||name==='Khulna')return'port';
 if(name==="Cox's Bazar"||name==='Chakaria')return'coast';
 if(name==='Sreemangal'||name==='Shamshernagar')return'tea';
 if(name==='Cumilla'||name==='Patiya'||name==='Dohazari')return'hills';
 return'standard';}
function crossover(g,zc){
 /* Points / crossover between the two tracks at the station throat:
    diverging rails, switch blades, check rails, fan sleepers, point motor. */
 [-1,1].forEach(function(dir){
  var diag=box(g,.13,.09,13.5,-3,.58,zc+dir*3.2,MAT.steel);diag.rotation.y=dir*.46;
  var diag2=box(g,.13,.09,13.5,-3,.58,zc+dir*3.2,MAT.steel);diag2.rotation.y=dir*.46;diag2.position.x=-3+1.5*Math.cos(.46);
  var check=box(g,.07,.07,4.5,-1.05,.56,zc+dir*6.4,MAT.steel);check.rotation.y=dir*.2;
  for(var i=0;i<9;i++){var sl=box(g,3.4,.12,.6,-3+i*.32,.34,zc+dir*(i*1.35-5.4),MAT.sleeper);sl.rotation.y=dir*i*.045;}
  box(g,.9,.55,1.3,1.9,.62,zc+dir*7.6,mat(0x39434a,.55,.5)); /* point motor */
  cyl(g,.05,.05,1.15,2.45,1.15,zc+dir*7.6,MAT.dark,8);
  var ind=box(g,.34,.34,.08,2.45,1.78,zc+dir*7.6,mat(0xffb52e,.5));ind.rotation.y=Math.PI/4;});
}
function buildPlatform(name){
 sharedMats();
 var style=stationStyle(name),g=new T.Group();
 var signBg={metro:'#0b3d91',port:'#123f5c',coast:'#0b6b7a',tea:'#14532d',bridge:'#37474f',hills:'#4a5d23'}[style];
 var canopyM=style==='metro'?mat(0x8fa8b8,.45,.55):style==='coast'?mat(0x0e7c86,.55,.3):MAT.greenRoof;
 /* platform slab: brick face, concrete top, white edge, yellow tactile strip */
 box(g,7.2,.95,92,6.55,.48,0,MAT.brick);
 box(g,7.3,.12,92,6.55,1.0,0,MAT.concrete);
 box(g,.5,.05,92,3.28,1.08,0,mat(0xf4f1e4,.8));
 box(g,.62,.055,92,3.95,1.085,0,mat(0xf2c230,.85));
 for(var tI=0;tI<44;tI++)box(g,.5,.035,.34,3.95,1.12,-44+tI*2.05,mat(0xd9a91c,.9));
 /* canopy: corrugated roof, fascia, columns with brackets */
 var canopy=box(g,8.6,.16,66,6.7,5.72,0,canopyM);canopy.rotation.z=.04;
 box(g,.22,.55,66,2.55,5.48,0,MAT.greenMetal);
 box(g,8.6,.1,66,6.7,5.6,0,mat(0x0d4a30,.62,.35));
 for(var i=0;i<8;i++){var z=-28+i*8;
  [3.7,9.6].forEach(function(x){cyl(g,.13,.16,4.65,x,3.32,z,MAT.greenMetal,14);
   var br=box(g,1.5,.11,.11,x+(x<6?.65:-.65),5.28,z,MAT.greenMetal);br.rotation.z=x<6?.55:-.55;});
  if(i%2===0){box(g,2.3,.12,.58,7.7,1.52,z+2.2,MAT.wood);box(g,2.3,.6,.1,7.7,1.92,z+2.52,MAT.wood);
   [-.95,.95].forEach(function(dx){box(g,.12,.48,.5,7.7+dx,1.28,z+2.2,MAT.dark);});}
  if(i%2===1){cyl(g,.05,.06,3.5,4.35,2.8,z+3,MAT.dark,10);
   var bulb=new T.Mesh(new T.SphereGeometry(.18,14,11),new T.MeshBasicMaterial({color:0xffe9a8}));
   bulb.position.set(4.35,4.62,z+3);g.add(bulb);
   var cone=new T.Mesh(new T.ConeGeometry(1.65,3.7,20,1,true),
    new T.MeshBasicMaterial({color:0xffdf8a,transparent:true,opacity:.065,depthWrite:false,side:T.DoubleSide}));
   cone.position.set(4.35,2.8,z+3);g.add(cone);}}
 /* hanging signs + clock */
 [-16,16].forEach(function(z,idx){
  var sign=signBoard(name,style==='metro'?'ঢাকা মেট্রো · DHAKA METRO':'বাংলাদেশ রেলওয়ে · Bangladesh Railway',7.6,1.42,signBg);
  sign.position.set(6.7,4.42,z);g.add(sign);
  [-2.6,2.6].forEach(function(dx){cyl(g,.03,.03,.62,6.7+dx,5.42,z,MAT.dark,8);});});
 var clock=cyl(g,.52,.52,.14,5.2,4.55,0,mat(0xf6f2e2,.4),28);clock.rotation.z=Math.PI/2;
 var clockRim=new T.Mesh(new T.TorusGeometry(.52,.055,10,32),MAT.dark);
 clockRim.position.set(5.12,4.55,0);clockRim.rotation.y=Math.PI/2;g.add(clockRim);
 var hourHand=box(g,.05,.3,.03,5.1,4.68,0,MAT.dark);hourHand.rotation.x=.7;
 var minHand=box(g,.04,.44,.03,5.1,4.55,.14,MAT.dark);minHand.rotation.x=Math.PI/2;
 if(style!=='bridge'){ /* station building: brick, arched windows, door, roof, sign */
 box(g,8.6,5.2,22,15.2,3.55,3,MAT.brick);
 var bRoof=box(g,9.6,.35,23.2,15.2,6.35,3,mat(0x5b3a2a,.85));bRoof.rotation.z=.03;
 box(g,9.8,.5,23.4,15.2,6.05,3,MAT.cream);
 for(var wI=0;wI<6;wI++){var wz=-5.5+wI*3.4;
  box(g,.16,2.0,1.7,10.84,3.85,wz,MAT.glass);
  var arch=cyl(g,.85,.85,.16,10.84,4.85,wz,MAT.glass,18);arch.rotation.z=Math.PI/2;
  box(g,.2,.14,1.9,10.82,2.8,wz,MAT.cream);}
 box(g,.18,2.7,1.9,10.82,2.35,13.5,mat(0x123f2a,.7));
 var bSign=signBoard(name,'স্টেশন · STATION',9,1.15,signBg);
 bSign.position.set(10.8,5.55,3);bSign.rotation.y=-Math.PI/2;g.add(bSign);
 /* footbridge with stairs + railings */
 box(g,17,.34,2.6,1.5,7.0,-26,mat(0x46545c,.55,.5));
 box(g,17,.12,2.9,1.5,7.22,-26,MAT.corrugated);
 [-1.25,1.25].forEach(function(dz){var rail=cyl(g,.04,.04,17,1.5,7.95,-26+dz,MAT.steel,8);rail.rotation.z=Math.PI/2;
  for(var rp=0;rp<9;rp++)cyl(g,.03,.03,.85,-6+rp*1.9,7.58,-26+dz,MAT.steel,8);});
 for(var s=0;s<8;s++){box(g,2.5,.17,.95,9.3,1.25+s*.82,-26+s*.02,MAT.concrete);
  box(g,2.5,.17,.95,-6.3,6.6-s*.82,-26,MAT.concrete);}
 cyl(g,.16,.2,6.9,9.8,3.45,-27.2,MAT.greenMetal);cyl(g,.16,.2,6.9,-6.8,3.45,-27.2,MAT.greenMetal);
 /* tea stall + crates + luggage */
 box(g,2.7,2.35,3.2,8.9,2.2,25,mat(0x0a7a43,.8));
 var stallRoof=box(g,3.3,.16,3.8,8.9,3.5,25,mat(0xffb52e,.7));stallRoof.rotation.z=.08;
 box(g,2.2,.8,.14,7.55,2.45,25,MAT.glass);
 for(var cr=0;cr<5;cr++)box(g,.72,.52,.72,5.1+(cr%2)*.8,1.32+Math.floor(cr/2)*.54,20.5,mat([0xb5763a,0x3f7fd9,0xd94f4f][cr%3],.85));
 }
 crossover(g,-54);crossover(g,54);
 if(style==='metro'){
  /* elevated deck, support piers, platform screen doors, blue wayfinding */
  box(g,9.5,.5,94,6.2,.18,0,MAT.concrete);
  for(var mp=0;mp<7;mp++){cyl(g,.55,.7,7.5,8.6,-3.4,-42+mp*14,MAT.concrete,14);
   box(g,3.6,.6,1.4,8.6,.25,-42+mp*14,MAT.concrete);}
  for(var sd=0;sd<22;sd++){if(sd%4===3)continue;
   var panel=box(g,.07,1.55,3.6,3.05,1.95,-44+sd*4.2,
    stdM({color:0xbfe2f2,roughness:.1,metalness:.4,transparent:true,opacity:.42}));
   panel.castShadow=false;box(g,.1,.16,3.6,3.05,2.78,-44+sd*4.2,mat(0x0b3d91,.5,.4));}
  box(g,7.3,.09,92,6.55,1.07,0,mat(0x1c62d8,.7));
 }
 if(style==='bridge'){
  /* platform on the bridge deck: railings + lamp posts, no building bulk */
  for(var bp2=0;bp2<12;bp2++){cyl(g,.05,.06,3.4,9.9,2.7,-44+bp2*8,MAT.dark,8);
   var bl=new T.Mesh(new T.SphereGeometry(.16,12,9),new T.MeshBasicMaterial({color:0xffe9a8}));
   bl.position.set(9.9,4.5,-44+bp2*8);g.add(bl);}
  var brail=cyl(g,.04,.04,92,10.05,2.15,0,MAT.steel,8);brail.rotation.x=Math.PI/2;
 }
 if(style==='coast'){for(var cp=0;cp<5;cp++){var palm=tree(9.3,-34+cp*17,1.05,true,800+cp*7);
   palm.position.y=1.06;g.add(palm);}}
 if(style==='tea'){for(var tp=0;tp<10;tp++){var bush=new T.Mesh(new T.IcosahedronGeometry(.62,1),
    stdM({color:0x1e7d3c,roughness:.95,flatShading:true}));
   bush.position.set(9.4,1.55,-40+tp*8.6);bush.scale.set(1.5,.75,1.5);bush.castShadow=true;g.add(bush);}}
 if(style==='port'){for(var pp=0;pp<4;pp++)box(g,2.4,1.25,1.25,9.2,1.7,-30+pp*19,
   mat([0xd94f4f,0x3f7fd9,0xf2b134,0x2c7a5b][pp],.65,.3));}
 /* waiting passengers with luggage */
 var cols=[0xd94f4f,0x3f7fd9,0xf2b134,0x7a4fd9,0x2fbfa0,0xe8e2d2,0xe2703a,0x2c7a5b];
 var r=rng(name.length*37+11);
 for(var p=0;p<12;p++){var px=4.7+r()*4.6,pz=-32+r()*64;
  person(g,px,1.06,pz,cols[p%8],[0x2c3540,0x4a3a2c,0x24304a][p%3]);
  if(p%3===0)box(g,.55,.75,.3,px+.45,1.44,pz+.3,mat(cols[(p+3)%8],.7));}
 return g;}

function tree(x,z,s,palm,seed){
 var g=new T.Group(),r=rng(seed||5);
 var trunk=cyl(g,.13*s,.24*s,2.9*s,0,1.45*s,0,mat(0x5d422c,.96),10);trunk.rotation.z=(r()-.5)*.14;
 if(palm){for(var i=0;i<10;i++){var f=box(g,.16,3.2*s,.6,0,3.6*s,0,
   stdM({color:i%2?0x1c8a46:0x27a856,roughness:.88,side:T.DoubleSide}));
  f.rotation.z=.92+r()*.25;f.rotation.y=i/10*Math.PI*2;
  f.position.x=Math.cos(i*.63)*.95*s;f.position.z=Math.sin(i*.63)*.95*s;}
  cyl(g,.26*s,.26*s,.34*s,0,3.0*s,0,mat(0x8a6a34,.9),10);}
 else{for(var b=0;b<5;b++){var br=cyl(g,.04*s,.09*s,1.8*s,(r()-.5)*1.1,3.1*s,(r()-.5)*1.1,mat(0x4f3824,.96),8);
   br.rotation.z=(r()-.5)*1.1;br.rotation.x=(r()-.5)*1.1;}
  var greens=[0x1a6b34,0x237d3e,0x2c8f47,0x175c2e,0x35964e];
  for(var j=0;j<13;j++){var blob=new T.Mesh(new T.IcosahedronGeometry((.62+r()*.55)*s,1),
    stdM({color:greens[j%5],roughness:.94,flatShading:true}));
   var ang=r()*6.28,rad=r()*1.25*s;
   blob.position.set(Math.cos(ang)*rad,(3.15+r()*1.7)*s,Math.sin(ang)*rad);
   blob.scale.y=.8;blob.castShadow=true;g.add(blob);}}
 g.position.set(x,0,z);g.userData.worldZ=z;return g;}

var facadeCache={};
function building(x,z,w,h,d,base,seed){
 var g=new T.Group(),r=rng(seed*31+7);
 /* shared facade textures (few); per-building UV scale keeps windows human-sized */
 var fk=base+'|'+(seed%8);
 if(!facadeCache[fk]){var ft=facadeTexture(base,seed%8);
  facadeCache[fk]=stdM({map:ft,roughness:.86,bumpMap:ft,bumpScale:.7});}
 var facade=facadeCache[fk];
 var roofM=mat([0x6b5a4a,0x7a6a58,0x5d5148,0x84735e][seed%4],.96);
 var geo=new T.BoxGeometry(w,h,d),uv=geo.attributes.uv,uOff=(seed%13)*.37;
 for(var fi=0;fi<6;fi++){var uScale=(fi<2?d:w)/13;
  for(var vi=0;vi<4;vi++){var idx=fi*4+vi;
   uv.setXY(idx,uv.getX(idx)*uScale+uOff,uv.getY(idx)*(h/34));}}
 var m=new T.Mesh(geo,[facade,facade,roofM,roofM,facade,facade]);
 m.position.y=h/2;m.castShadow=true;m.receiveShadow=true;g.add(m);
 box(g,w+.55,.5,d+.55,0,h-.15,0,mat(0xe4dbc6,.9));       /* cornice */
 box(g,w+.4,.75,d+.4,0,h+.3,0,mat(0x4a3a30,.92));        /* parapet */
 box(g,w+.3,1.1,d+.3,0,.55,0,mat(0x5d5148,.95));         /* plinth */
 cyl(g,.8,.8,1.25,-w/4,h+1.15,-d/5,mat(0x22282e,.68),18);
 cyl(g,.55,.55,.95,w/5,h+1.0,d/4,mat(0x39434a,.7),16);
 box(g,2.4,1.7,2.4,w/4,h+1.35,-d/6,mat(0xb8a888,.92));
 box(g,2.7,.24,2.7,w/4,h+2.3,-d/6,mat(0x6b5a4a,.92));
 for(var ac=0;ac<3;ac++)box(g,1.25,.75,1.0,-w/3+ac*1.7,h+1.0,d/3,mat(0x9aa4aa,.62,.35));
 if(r()>.35)cyl(g,.025,.045,4.6,w/3,h+2.6,-d/3,MAT.dark,6);
 if(r()>.55){var dish=cyl(g,.85,.25,.35,-w/3,h+1.5,d/6,mat(0xd8dcd8,.5,.3),18);dish.rotation.z=.7;}
 g.position.set(x,0,z);g.userData.worldZ=z;return g;}
function vehicle(x,z,color,dir){
 var g=new T.Group();
 box(g,1.8,.62,4.1,0,.62,0,mat(color,.35,.35));
 box(g,1.62,.58,2.0,0,1.18,-.15,MAT.glass);
 box(g,1.7,.14,2.15,0,1.52,-.15,mat(color,.4,.3));
 [[-.82,-1.35],[.82,-1.35],[-.82,1.35],[.82,1.35]].forEach(function(p){
  var wg=new T.CylinderGeometry(.34,.34,.22,18);wg.rotateZ(Math.PI/2);
  var wheel=new T.Mesh(wg,MAT.dark);wheel.position.set(p[0],.34,p[1]);wheel.castShadow=true;g.add(wheel);});
 [-.6,.6].forEach(function(dx){box(g,.34,.18,.08,dx,.72,-2.08,mat(0xfff2b0,.25));box(g,.34,.16,.08,dx,.72,2.08,MAT.red);
  box(g,.3,.2,.06,dx*1.62,1.24,-.95,MAT.dark);});
 box(g,.72,.24,.05,0,.42,-2.09,mat(0xf4f1e4,.5));box(g,1.84,.16,4.14,0,.3,0,MAT.dark);
 g.position.set(x,0,z);g.rotation.y=dir>0?0:Math.PI;g.userData.worldZ=z;return g;}
function signalGantry(worldZ){
 var g=new T.Group();
 cyl(g,.11,.14,5.8,3.55,2.9,0,MAT.dark,12);
 box(g,.72,1.85,.45,3.55,4.75,0,MAT.dark);
 box(g,.9,.14,.6,3.55,5.78,0,MAT.dark);
 var lights=[0xff3b30,0xffb52e,0x22e05e].map(function(c,i){
  var l=new T.Mesh(new T.CircleGeometry(.185,20),new T.MeshBasicMaterial({color:0x1c2420}));
  l.position.set(3.55,5.32-i*.56,.24);l.userData.c=c;g.add(l);
  var hood=box(g,.5,.07,.42,3.55,5.55-i*.56,.3,MAT.dark);hood.rotation.x=.35;return l;});
 g.userData.worldZ=worldZ;g.userData.lights=lights;return g;}
/* ---------- route scenery zones: every destination looks different,
   and the landscape changes along the journey (segment progress) ---------- */
var ROUTE_LEGS={
 ctg:[['city','suburb','industrial'],['industrial','fields','paddy'],['paddy','fields','hills'],
      ['hills','fields','paddy'],['paddy','fields','industrial'],['fields','industrial','port']],
 syl:[['city','suburb','fields'],['fields','riverbank','haor'],['haor','tea','tea'],
      ['tea','hills','tea'],['tea','hills','suburb']],
 khu:[['city','bridge','bridge'],['bridge','paddy','fields'],['fields','paddy','suburb'],
      ['suburb','fields','mangrove']],
 raj:[['city','suburb','fields'],['fields','bridge','bridge'],['bridge','orchard','fields'],
      ['orchard','dry','riverbank']],
 cox:[['port','suburb','hills'],['hills','tunnelhill','fields'],['fields','coast','coast'],
      ['coast','coast','coast']],
 metro:[['metro','metro','metro'],['metro','metro','metro'],['metro','metro','metro'],
      ['metro','metro','metro'],['metro','metro','metro']]};
var STATION_ZONE={'Dhaka Kamalapur':'city','Narsingdi':'suburb','Bhairab Bazar':'riverbank',
 'Brahmanbaria':'fields','Cumilla':'hills','Feni':'fields','Chattogram':'port',
 'Sreemangal':'tea','Shamshernagar':'tea','Sylhet':'suburb','Padma Bridge':'bridge',
 'Bhanga':'paddy','Jashore':'suburb','Khulna':'mangrove','Joydebpur':'suburb',
 'Jamuna Bridge':'bridge','Ishwardi':'orchard','Rajshahi':'riverbank','Patiya':'hills',
 'Dohazari':'tunnelhill','Chakaria':'coast',"Cox's Bazar":'coast','Uttara North':'metro',
 'Mirpur 10':'metro','Kazipara':'metro','Farmgate':'metro','Shahbagh':'metro','Motijheel':'metro'};
/* dens: fraction of each prop category visible in the zone */
var ZONES={
 city:{label:'Dhaka city',ground:'urban',tint:0xb9c4ae,fog:0xc4dcee,sky:0x9fd0ee,roads:'both',
  dens:{building:1,skyline:1,house:.12,tree:.45,palm:.15,bush:1,vehicle:1,rickshaw:1,pole:1,signal:1,crossing:1,cabinet:1,milepost:1,gantry:.7,factory:.15,container:.2}},
 suburb:{label:'Town & suburbs',ground:'urban',tint:0xc4cfb2,fog:0xc9e2ee,sky:0xa8d4f0,roads:'both',
  dens:{building:.5,skyline:.3,house:.85,tree:.8,palm:.4,bush:.9,vehicle:.75,rickshaw:.9,pole:1,signal:1,crossing:1,cabinet:1,milepost:1,gantry:.4}},
 industrial:{label:'Industrial belt',ground:'urban',tint:0xb8b4a4,fog:0xc8d4da,sky:0xa9c6d4,roads:'both',
  dens:{building:.3,skyline:.15,house:.3,tree:.35,bush:.6,vehicle:.85,pole:1,signal:1,crossing:1,cabinet:1,milepost:1,gantry:.8,factory:1,container:.85,crane:.3}},
 fields:{label:'Green fields',ground:'fields',tint:0xffffff,fog:0xcfe8ee,sky:0xa5d8f2,roads:'right',
  dens:{house:.8,tree:.95,palm:.55,bush:.85,vehicle:.3,rickshaw:.5,pole:1,signal:1,crossing:1,cabinet:.7,milepost:1,hay:1,pond:.7,orchard:.25}},
 paddy:{label:'Paddy & ponds',ground:'paddy',tint:0xe8f4dc,fog:0xd2ecf0,sky:0xaadcf2,roads:'right',single:true,
  dens:{house:.65,tree:.85,palm:.6,bush:.8,vehicle:.2,rickshaw:.4,pole:1,signal:1,crossing:.7,cabinet:.6,milepost:1,hay:.7,pond:1,boat:.35}},
 hills:{label:'Green hills',ground:'hills',tint:0xdcecd2,fog:0xc4e0e4,sky:0x9fd2ec,roads:'right',
  dens:{hill:1,tree:1,house:.45,palm:.25,bush:.9,vehicle:.35,pole:1,signal:1,crossing:.6,cabinet:.7,milepost:1,building:.06}},
 tunnelhill:{label:'Hills & tunnel',ground:'hills',tint:0xd8e8ce,fog:0xbcd8de,sky:0x98cce8,roads:'none',single:true,
  dens:{hill:1,tunnel:1,tree:1,house:.3,bush:.9,pole:1,signal:1,cabinet:.7,milepost:1}},
 tea:{label:'Tea gardens',ground:'tea',tint:0xd8f0d0,fog:0xc8e6dc,sky:0xa2d8ea,roads:'none',single:true,
  dens:{tea:1,hill:.85,tree:.65,house:.4,bush:.8,pole:1,signal:1,cabinet:.7,milepost:1,vehicle:.15}},
 haor:{label:'Haor wetlands',ground:'paddy',tint:0xdcefe8,fog:0xcde6ea,sky:0xa8dcea,roads:'none',single:true,water:'both',
  dens:{boat:1,house:.3,tree:.35,palm:.2,bush:.55,pole:1,signal:1,cabinet:.6,milepost:1,pond:.5}},
 riverbank:{label:'River bank',ground:'fields',tint:0xe2f0da,fog:0xcfe8ee,sky:0xa5d8f2,roads:'right',water:'left',
  dens:{boat:.8,house:.65,tree:.95,palm:.6,bush:.85,vehicle:.3,rickshaw:.5,pole:1,signal:1,crossing:.7,cabinet:.7,milepost:1,pond:.5}},
 bridge:{label:'Great river bridge',ground:'paddy',tint:0xffffff,fog:0xc8e2ee,sky:0x9fd2f0,roads:'none',bridge:true,water:'below',
  dens:{boat:.55,bridgepier:1,signal:1,cabinet:.5,milepost:1,gantry:.6}},
 orchard:{label:'Mango orchards',ground:'fields',tint:0xf0ecd2,fog:0xd4e8e2,sky:0xaad8ee,roads:'right',
  dens:{orchard:1,house:.55,tree:.45,palm:.3,bush:.8,vehicle:.3,rickshaw:.5,pole:1,signal:1,crossing:.8,cabinet:.7,milepost:1,hay:.5}},
 dry:{label:'Dry northern fields',ground:'dry',tint:0xf4ecd4,fog:0xe2e4d2,sky:0xb4dcf0,roads:'right',
  dens:{house:.6,tree:.55,palm:.35,bush:.65,vehicle:.3,rickshaw:.5,pole:1,signal:1,crossing:.8,cabinet:.7,milepost:1,hay:.8,orchard:.35}},
 mangrove:{label:'Sundarbans mangrove',ground:'mud',tint:0xd8e4d2,fog:0xc2dcd2,sky:0x9fd0dc,roads:'none',single:true,water:'both',
  dens:{mangrove:1,boat:.65,house:.18,tree:.3,bush:.6,pole:1,signal:1,cabinet:.6,milepost:1}},
 port:{label:'Chattogram port',ground:'urban',tint:0xbcc4ba,fog:0xc2d8e2,sky:0x9ccde8,roads:'right',water:'left',
  dens:{crane:1,container:1,factory:.55,building:.3,skyline:.2,house:.2,tree:.3,bush:.5,vehicle:.8,pole:1,signal:1,crossing:.7,cabinet:1,milepost:1,gantry:.8,boat:.6}},
 coast:{label:'Sea coast',ground:'sand',tint:0xf6ecd2,fog:0xcfeaf2,sky:0xa2dcf4,roads:'right',single:true,water:'sea',
  dens:{beach:1,palm:1,house:.5,tree:.4,hill:.55,bush:.7,vehicle:.35,rickshaw:.4,pole:1,signal:1,crossing:.6,cabinet:.7,milepost:1,boat:.5}},
 metro:{label:'Elevated metro',ground:'urban',tint:0xc9cfd2,fog:0xc4dcee,sky:0x9fd0ee,roads:'both',metro:true,
  dens:{building:1,skyline:1,house:.15,tree:.4,palm:.15,bush:.6,vehicle:.85,rickshaw:.6,signal:.6,cabinet:.6,milepost:.5,metropier:1,catenary:1}}};
function zoneFor(routeId,idx,progress,atStation,stationName){
 if(atStation&&stationName&&STATION_ZONE[stationName])return STATION_ZONE[stationName];
 var legs=ROUTE_LEGS[routeId]||ROUTE_LEGS.ctg;
 var leg=legs[Math.max(0,Math.min(idx||0,legs.length-1))];
 var p=Math.max(0,Math.min(1,progress||0));
 return p<.38?leg[0]:p<.72?leg[1]:leg[2];}
function zoneLabel(routeId,idx,progress,atStation,stationName){
 var z=ZONES[zoneFor(routeId,idx,progress,atStation,stationName)];
 return z?z.label:'';}
function tagProp(obj,cat,worldZ,density,baseY){
 obj.userData.cat=cat;obj.userData.worldZ=worldZ;
 obj.userData.density=density==null?((worldZ*7919)%97+97)%97/97:density;
 obj.userData.baseY=baseY||0;
 if(['house','factory','container','tea','boat','beach','cabinet','milepost','hay','pond','rickshaw'].indexOf(cat)>=0)
  obj.traverse(function(o){o.castShadow=false;});
 return obj;}
function biomeTexture(kind){return tex(512,512,function(g,w,h){var r=rng(kind.length*131+7);
 var base={paddy:'#5d8f46',tea:'#2e6b34',sand:'#e3d3a4',mud:'#5d5a40',dry:'#a8a06a',urban:'#66784f',hills:'#4d7a42'}[kind]||'#66784f';
 g.fillStyle=base;g.fillRect(0,0,w,h);
 if(kind==='paddy'){for(var y=0;y<5;y++)for(var x=0;x<5;x++){
   g.fillStyle=['#6fa653','#5d9a4c','#7ab45c','#4d8a52'][(x+y*2)%4];g.fillRect(x*103,y*103,103,103);
   if((x*3+y)%4===0){g.fillStyle='rgba(150,205,225,.75)';g.fillRect(x*103+8,y*103+8,87,87);}
   g.strokeStyle='#8a7a4e';g.lineWidth=5;g.strokeRect(x*103,y*103,103,103);}
  speckle(g,w,h,9000,['#3f7034','#a8d88a','#e8f4c8'],r,.3);}
 else if(kind==='tea'){for(var row=0;row<26;row++){g.fillStyle=row%2?'#357a3a':'#2a6330';
   g.fillRect(0,row*20,w,20);g.fillStyle='rgba(190,240,170,.35)';
   for(var d=0;d<44;d++)g.fillRect(r()*w,row*20+3+r()*13,7,3);}
  speckle(g,w,h,7000,['#1e4d24','#6ab45c'],r,.3);}
 else if(kind==='sand'){speckle(g,w,h,22000,['#f2e4bc','#d9c48e','#fff6da','#c9ae74'],r,.4);
  for(var i=0;i<50;i++){g.globalAlpha=.08+r()*.14;g.fillStyle='#c9ae74';
   g.beginPath();g.ellipse(r()*w,r()*h,20+r()*70,6+r()*16,r()*.6,0,7);g.fill();}g.globalAlpha=1;}
 else if(kind==='mud'){for(var i2=0;i2<160;i2++){g.globalAlpha=.1+r()*.25;
   g.fillStyle=['#3f4a34','#6e6a4a','#2e3a2c','#8a845e'][i2%4];
   g.beginPath();g.ellipse(r()*w,r()*h,16+r()*80,8+r()*36,r()*3,0,7);g.fill();}
  g.globalAlpha=1;speckle(g,w,h,12000,['#2c3428','#9a946e'],r,.35);}
 else if(kind==='dry'){for(var y2=0;y2<6;y2++)for(var x2=0;x2<6;x2++){
   g.fillStyle=['#b4a872','#9c945e','#c2b47e','#8f945e'][(x2+y2)%4];g.globalAlpha=.8;
   g.fillRect(x2*86,y2*86,86,86);}g.globalAlpha=1;
  speckle(g,w,h,16000,['#7a7448','#e2d8a8','#5d6b3e'],r,.34);}
 else{speckle(g,w,h,18000,['#43543a','#82936a','#33452e','#a49a72'],r,.32);
  for(var i3=0;i3<120;i3++){g.globalAlpha=.05+r()*.12;g.fillStyle='#3f5236';
   g.beginPath();g.ellipse(r()*w,r()*h,18+r()*80,10+r()*40,r()*3,0,7);g.fill();}g.globalAlpha=1;}
});}
/* --- biome prop builders (recycling scenery, fixed worldZ in tile) --- */
function houseProp(x,z,seed){
 var g=new T.Group(),r=rng(seed);
 var wall=mat([0xe8dcc0,0xd9c8a8,0xc9d4c2,0xe2c4b0,0xb8c8d4][seed%5],.9);
 box(g,5.2,2.9,4.6,0,1.45,0,wall);
 var roof=box(g,6.1,.22,5.5,0,3.35,0,mat([0x8a4a34,0x5d6b72,0x2c7a5b][seed%3],.8));roof.rotation.z=.1;
 var roof2=box(g,6.1,.22,5.5,0,3.35,0,roof.material);roof2.rotation.z=-.1;roof2.position.x=.0;
 box(g,1.0,1.9,.12,-1.2,1.15,2.36,mat(0x4a3424,.85));
 [-.2,1.5].forEach(function(dx){box(g,1.05,.95,.1,dx,1.85,2.36,MAT.glass);});
 box(g,3.4,.16,1.7,0,2.45,3.0,mat(0x2c7a5b,.8)); /* veranda awning */
 [-1.5,1.5].forEach(function(dx){cyl(g,.05,.05,2.4,dx,1.2,3.7,MAT.dark,8);});
 if(r()>.5)cyl(g,.5,.5,.9,1.7,3.9,-1.2,mat(0x22282e,.7),14);
 g.position.set(x,0,z);g.rotation.y=x>0?-Math.PI/2:Math.PI/2;return g;}
function factoryProp(x,z,seed){
 var g=new T.Group();
 box(g,13,6.5,16,0,3.25,0,stdM({map:corrugatedTexture(),roughness:.7,metalness:.35}));
 var roof=box(g,13.6,.3,16.6,0,6.8,0,MAT.roofDark);roof.rotation.z=.05;
 for(var i=0;i<5;i++)box(g,.14,1.6,2.0,x>0?-6.56:6.56,4.6,-6+i*3,MAT.glass);
 cyl(g,.85,1.1,15,3.5,7.5,-4,mat(0x9a5a44,.9),16);
 cyl(g,.92,.92,.7,3.5,14.6,-4,mat(0xd94f4f,.7),16);
 cyl(g,1.6,1.6,5.5,-3.8,2.75,4.5,mat(0xb8c2c6,.5,.5),18);
 box(g,5,2.6,3,0,1.3,9.5,mat([0xd94f4f,0x3f7fd9,0x2c7a5b][seed%3],.65,.3));
 g.position.set(x,0,z);return g;}
function containerStack(x,z,seed){
 var g=new T.Group(),r=rng(seed),cols=[0xd94f4f,0x3f7fd9,0xf2b134,0x2c7a5b,0xe2703a,0x7a4fd9];
 var n=2+Math.floor(r()*3);
 for(var i=0;i<n;i++){var c=box(g,2.5,2.55,6.2,(r()-.5)*.5,1.3+i*2.58,(r()-.5)*.8,mat(cols[(seed+i)%6],.6,.35));
  for(var rib=0;rib<6;rib++)box(g,.08,2.3,.18,(x>0?-1.28:1.28),1.3+i*2.58,-2.6+rib*1.05,MAT.dark);}
 g.position.set(x,0,z);g.rotation.y=(r()-.5)*.24;return g;}
function craneProp(x,z,seed){
 var g=new T.Group(),cm=mat(seed%2?0xe08a12:0x1f6fb8,.5,.55);
 [-4.5,4.5].forEach(function(dz){box(g,.7,17,.7,0,8.5,dz,cm);box(g,.7,17,.7,x>0?5:-5,8.5,dz,cm);});
 box(g,15,.9,.9,x>0?-1:1,17.2,-4.5,cm);box(g,15,.9,.9,x>0?-1:1,17.2,4.5,cm);
 box(g,.8,.8,9.8,x>0?-6:6,17.2,0,cm);
 var trolley=box(g,1.6,1.1,2.2,x>0?-4.5:4.5,16.4,0,MAT.dark);
 cyl(g,.035,.035,9,x>0?-4.5:4.5,11.6,0,MAT.dark,6);
 box(g,2.5,2.5,6.1,x>0?-4.5:4.5,5.8,0,mat([0xd94f4f,0x3f7fd9,0x2c7a5b][seed%3],.6,.35));
 box(g,2.6,2.2,2.6,0,18.6,0,mat(0xe8e2d2,.7));
 g.position.set(x,0,z);return g;}
function teaTerrace(x,z,seed){
 var g=new T.Group(),r=rng(seed);
 for(var step=0;step<5;step++){
  var wdt=15-step*1.7;
  box(g,wdt,1.05,13,x>0?step*1.15:-step*1.15,.55+step*1.02,0,
   stdM({color:[0x2e7d3a,0x35964e,0x2a7034,0x3fa055,0x2e7d3a][step],roughness:.95}));
  for(var b=0;b<7;b++){var bush=new T.Mesh(new T.IcosahedronGeometry(.55+r()*.3,1),
    stdM({color:0x1e6b30,roughness:.95,flatShading:true}));
   bush.position.set((x>0?step*1.15:-step*1.15)+(r()-.5)*wdt*.72,1.35+step*1.02,-5.5+b*1.85);
   bush.scale.y=.62;g.add(bush);}}
 g.position.set(x,0,z);return g;}
function hillProp(x,z,seed){
 var g=new T.Group(),r=rng(seed);
 var h=13+r()*15,rad=17+r()*13;
 var hill=new T.Mesh(new T.ConeGeometry(rad,h,22),
  stdM({color:[0x4d7a42,0x5d8a4e,0x3f6b3a][seed%3],roughness:1,flatShading:true}));
 hill.position.y=h/2-1.2;hill.scale.z=.72;hill.castShadow=true;g.add(hill);
 for(var i=0;i<7;i++){var t=tree((r()-.5)*rad*.9,(r()-.5)*rad*.6,.8+r()*.7,false,seed*7+i);
  t.position.y=h*.22+r()*h*.3;g.add(t);}
 g.position.set(x,0,z);return g;}
function boatProp(x,z,seed){
 var g=new T.Group();
 var hull=box(g,2.0,.75,6.4,0,.4,0,mat([0x7a4a2c,0x2c6b8a,0x8a3a2c][seed%3],.8));
 hull.rotation.x=.04;
 var bow=box(g,1.5,.65,1.7,0,.62,-3.8,hull.material);bow.rotation.x=-.42;
 box(g,1.7,1.05,2.6,0,1.25,.7,mat(0xe8dcc0,.9));
 var roof=box(g,2.0,.14,3.0,0,1.88,.7,mat(0x2c7a5b,.85));roof.rotation.z=.06;
 cyl(g,.045,.045,4.6,0,3.0,-1.4,MAT.wood,8);
 var sail=box(g,.05,2.9,2.2,.1,3.1,-.4,mat(0xf4ecd8,.95));sail.rotation.y=.25;
 person(g,.4,.78,2.4,[0xd94f4f,0xf2b134,0x3f7fd9][seed%3],0x2c3540);
 g.position.set(x,0,z);g.rotation.y=(seed%5)*.35;return g;}
function beachProp(x,z,seed){
 var g=new T.Group(),r=rng(seed);
 cyl(g,.05,.05,2.6,0,1.3,0,MAT.dark,8);
 var umb=new T.Mesh(new T.ConeGeometry(2.0,.75,12),
  mat([0xd94f4f,0xf2b134,0x3f7fd9,0xe24f8a][seed%4],.8));
 umb.position.y=2.75;umb.castShadow=true;g.add(umb);
 box(g,1.5,.12,2.4,.9,.14,.6,mat(0xf4ecd8,.95));
 person(g,-1.1,0,1.1,[0xe2703a,0x2fbfa0,0xe24f8a][seed%3],0x24304a);
 if(r()>.4){var p=tree(2.6,-1.6,1.0,true,seed*3);g.add(p);}
 g.position.set(x,0,z);return g;}
function tunnelProp(x,z,seed){
 var g=new T.Group();
 var hill=new T.Mesh(new T.ConeGeometry(21,17,22),
  stdM({color:0x466f3e,roughness:1,flatShading:true}));
 hill.position.set(x,7.2,0);hill.scale.z=.8;hill.castShadow=true;g.add(hill);
 /* portal face beside the line (the line runs along the hill foot) */
 box(g,7.5,7.6,1.2,x>0?x-8.5:x+8.5,3.8,0,MAT.concrete);
 var mouth=cyl(g,2.5,2.5,1.35,x>0?x-8.5:x+8.5,3.1,0,mat(0x0c100e,.95),22);
 mouth.rotation.x=Math.PI/2;
 box(g,5.0,3.1,1.3,x>0?x-8.5:x+8.5,1.55,0,mat(0x0c100e,.95));
 var sign=signBoard('টানেল','TUNNEL',3.4,.8,'#37474f');
 sign.position.set(x>0?x-8.5:x+8.5,7.0,.72);g.add(sign);
 g.position.set(0,0,z);return g;}
function gantryProp(z){
 var g=new T.Group();
 [-9.6,4.6].forEach(function(x){cyl(g,.13,.17,6.6,x,3.3,0,MAT.dark,12);});
 box(g,15.4,.42,.42,-2.5,6.55,0,MAT.dark);
 box(g,15.4,.2,.2,-2.5,5.95,0,MAT.dark);
 for(var i=0;i<11;i++){var d=box(g,.09,.78,.09,-9.4+i*1.42,6.25,0,MAT.dark);d.rotation.z=i%2?.6:-.6;}
 [0,-6].forEach(function(tx){
  box(g,.66,1.7,.42,tx+1.9,5.0,0,MAT.dark);
  [0xff3b30,0xffb52e,0x22e05e].forEach(function(c,i){
   var l=new T.Mesh(new T.CircleGeometry(.16,18),
    new T.MeshBasicMaterial({color:i===2?c:0x1c2420}));
   l.position.set(tx+1.9,5.42-i*.5,.23);g.add(l);});});
 g.position.set(0,0,z);return g;}
function cabinetProp(x,z,seed){
 var g=new T.Group();
 box(g,1.5,1.55,.65,0,.85,0,mat(0x5d6b72,.55,.5));
 box(g,1.56,.12,.72,0,1.68,0,MAT.dark);
 box(g,.5,.4,.05,0,1.15,.35,mat(0xffb52e,.6));
 cyl(g,.05,.05,2.6,1.15,1.3,0,MAT.dark,8);
 box(g,.72,.72,.07,1.15,2.75,0,mat(0xf4f1e4,.6));
 g.position.set(x,0,z);return g;}
function milepostProp(x,z,seed){
 var g=new T.Group();
 box(g,.34,1.25,.34,0,.62,0,mat(0xf4f1e4,.8));
 box(g,.36,.34,.36,0,1.32,0,MAT.dark);
 box(g,.3,.5,.05,0,.78,.19,mat(0x14532d,.7));
 if(seed%3===0){ /* gradient post */
  box(g,.12,1.7,.12,1.3,.85,0,MAT.dark);
  var arm=box(g,1.25,.2,.06,1.3,1.62,0,mat(0xf4f1e4,.7));arm.rotation.z=seed%2?.24:-.24;}
 g.position.set(x,0,z);return g;}
function busProp(x,z,seed,dir){
 var g=new T.Group(),col=[0x2c7a5b,0xe08a12,0x3f7fd9,0xd94f4f][seed%4];
 box(g,2.45,2.5,8.6,0,1.72,0,mat(col,.5,.25));
 box(g,2.3,.95,8.2,0,2.28,0,MAT.glass);
 box(g,2.5,.34,8.7,0,3.08,0,mat(0xf4ecd8,.7));
 box(g,2.2,.85,.12,0,1.05,-4.36,MAT.glass);
 [[-.95,-2.9],[.95,-2.9],[-.95,2.9],[.95,2.9]].forEach(function(p){
  var wg=new T.CylinderGeometry(.46,.46,.26,18);wg.rotateZ(Math.PI/2);
  var wheel=new T.Mesh(wg,MAT.dark);wheel.position.set(p[0],.46,p[1]);g.add(wheel);});
 g.position.set(x,0,z);g.rotation.y=dir>0?0:Math.PI;return g;}
function rickshawProp(x,z,seed){
 var g=new T.Group();
 box(g,1.25,.5,1.7,0,.95,.35,mat([0xd94f4f,0xf2b134,0x2fbfa0][seed%3],.8));
 var hood=new T.Mesh(new T.CylinderGeometry(.78,.78,1.2,14,1,false,0,Math.PI),
  mat(0x2c7a5b,.85));hood.rotation.z=Math.PI/2;hood.rotation.y=Math.PI/2;
 hood.position.set(0,1.55,.75);g.add(hood);
 [[-.62,.85],[.62,.85],[0,-1.05]].forEach(function(p){
  var wg=new T.TorusGeometry(.36,.045,8,20);
  var wheel=new T.Mesh(wg,MAT.dark);wheel.position.set(p[0],.36,p[1]);g.add(wheel);});
 person(g,0,.55,-.45,0xf2b134,0x2c3540);
 g.position.set(x,0,z);g.rotation.y=x>0?0:Math.PI;return g;}
function hayProp(x,z,seed){
 var g=new T.Group();
 var cone=new T.Mesh(new T.ConeGeometry(1.55,2.6,14),mat(0xd9b45c,.98));
 cone.position.y=1.3;cone.castShadow=true;g.add(cone);
 cyl(g,.05,.05,3.0,0,1.5,0,MAT.wood,8);
 g.position.set(x,0,z);return g;}
function pondProp(x,z,seed){
 var g=new T.Group();
 var pond=new T.Mesh(new T.CircleGeometry(4.6,24),
  stdM({color:0x5fa8c4,roughness:.14,metalness:.55}));
 pond.rotation.x=-Math.PI/2;pond.position.y=.06;pond.scale.set(1.35,.8,1);g.add(pond);
 for(var i=0;i<6;i++){var reed=cyl(g,.025,.04,1.15,-4.4+i*1.7,.55,2.9,MAT.greenMetal,6);
  reed.rotation.z=(i%3-1)*.18;}
 g.position.set(x,0,z);return g;}
function mangroveProp(x,z,seed){
 var g=new T.Group(),r=rng(seed);
 for(var i=0;i<5;i++){var root=cyl(g,.05,.09,1.7,(r()-.5)*1.5,.8,(r()-.5)*1.5,mat(0x4a3a2c,.96),7);
  root.rotation.z=(r()-.5)*.75;root.rotation.x=(r()-.5)*.75;}
 cyl(g,.14,.22,2.2,0,2.0,0,mat(0x5d422c,.96),9);
 for(var j=0;j<9;j++){var blob=new T.Mesh(new T.IcosahedronGeometry(.72+r()*.55,1),
   stdM({color:[0x1a6b34,0x237d3e,0x175c2e][j%3],roughness:.95,flatShading:true}));
  blob.position.set((r()-.5)*2.5,3.15+r()*1.25,(r()-.5)*2.5);blob.scale.y=.78;blob.castShadow=true;g.add(blob);}
 g.position.set(x,0,z);return g;}
function orchardProp(x,z,seed){
 var g=new T.Group(),r=rng(seed);
 cyl(g,.2,.34,2.5,0,1.25,0,mat(0x5d422c,.96),10);
 for(var j=0;j<11;j++){var blob=new T.Mesh(new T.IcosahedronGeometry(.95+r()*.6,1),
   stdM({color:[0x2c7d3e,0x35964e,0x23703a][j%3],roughness:.94,flatShading:true}));
  var ang=r()*6.28;blob.position.set(Math.cos(ang)*1.35,3.15+r()*1.15,Math.sin(ang)*1.35);
  blob.scale.y=.82;blob.castShadow=true;g.add(blob);}
 for(var f=0;f<9;f++){var fruit=new T.Mesh(new T.SphereGeometry(.13,9,7),mat(0xf2a134,.65));
  fruit.position.set((r()-.5)*3.2,2.55+r()*1.25,(r()-.5)*3.2);g.add(fruit);}
 g.position.set(x,0,z);return g;}
function applyZone(zone){
 state.zone=zone;
 if(!scene||!state.ground)return;
 var cfg=ZONES[zone]||ZONES.city;
 props.forEach(function(p){
  var d=cfg.dens[p.userData.cat];
  p.visible=d!=null&&p.userData.density<d;});
 /* ground texture + tint */
 var gt=zoneTextures[cfg.ground];
 if(gt&&state.ground.material.map!==gt){state.ground.material.map=gt;
  state.ground.material.bumpMap=gt;state.ground.material.needsUpdate=true;}
 state.ground.material.color.setHex(cfg.tint);
 state.ground.visible=!cfg.bridge&&cfg.water!=='both';
 state.ground.position.y=cfg.metro?-7:0;
 /* roads: both / right only / none; metro city runs below the viaduct */
 roadParts.forEach(function(rp){
  rp.mesh.visible=cfg.roads==='both'||(cfg.roads==='right'&&rp.side>0);
  rp.mesh.position.y=rp.baseY+(cfg.metro?-7:0);});
 /* water plane per zone */
 if(waterPlane){
  if(cfg.water){waterPlane.visible=true;
   if(cfg.water==='below'){waterPlane.position.set(0,-6.2,-300);waterPlane.scale.set(1,1,1);}
   else if(cfg.water==='sea'){waterPlane.position.set(-76,.03,-300);waterPlane.scale.set(.17,1,1);}
   else if(cfg.water==='left'){waterPlane.position.set(-76,.03,-300);waterPlane.scale.set(.17,1,1);}
   else{waterPlane.position.set(0,.03,-300);waterPlane.scale.set(1,1,1);}}
  else waterPlane.visible=false;}
 if(bridgeDeck)bridgeDeck.visible=!!cfg.bridge;
 if(metroDeck)metroDeck.visible=!!cfg.metro;
 if(trackExtras)trackExtras.visible=!cfg.bridge&&!cfg.metro;
 /* ballast / sleepers: slab track on metro, deck track on bridges */
 ballastMeshes.forEach(function(b,i){b.visible=!cfg.metro&&!cfg.bridge&&!(cfg.single&&i===1);});
 railMeshes.forEach(function(rm){rm.mesh.visible=!(cfg.single&&rm.track===1);});
 if(sleeperMesh)sleeperMesh.visible=!cfg.metro;
 if(state.otherTrain)state.otherTrain.userData.zoneHidden=!!cfg.single;
 applyTime();
}
function init(el){
 return loadThree().then(function(){
  T=window.THREE;sharedMats();
  var opts=[{antialias:true,powerPreference:'high-performance'},{antialias:true},{antialias:false,powerPreference:'low-power'}],lastErr=null;
  for(var oi=0;oi<opts.length&&!renderer;oi++){try{renderer=new T.WebGLRenderer(opts[oi]);}catch(e){lastErr=e;renderer=null;}}
  if(!renderer)throw lastErr||new Error('WebGL unavailable');
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  if(T.SRGBColorSpace)renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;
  el.appendChild(renderer.domElement);
  scene=new T.Scene();scene.fog=new T.Fog(0xc4dcee,120,520);
  camera=new T.PerspectiveCamera(60,1,.1,1100);
  skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
   uniforms:{top:{value:new T.Color(0x2f7fd0)},mid:{value:new T.Color(0xbfe0ee)},bot:{value:new T.Color(0xeef6ee)},
    sunDir:{value:new T.Vector3(.5,.7,.3)},sunCol:{value:new T.Color(0xfff2c0)}},
   vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform vec3 top,mid,bot,sunCol;uniform vec3 sunDir;varying vec3 vP;'+
    'void main(){vec3 d=normalize(vP);float h=d.y;'+
    'vec3 c=h>.12?mix(mid,top,smoothstep(.12,.65,h)):mix(bot,mid,smoothstep(-.08,.12,h));'+
    'float s=max(dot(d,normalize(sunDir)),0.);c+=sunCol*pow(s,260.)*1.9;c+=sunCol*pow(s,8.)*.17;'+
    'gl_FragColor=vec4(c,1.);}'});
  scene.add(new T.Mesh(new T.SphereGeometry(820,28,16),skyMat));
  hemi=new T.HemisphereLight(0xd8ecff,0x54684e,.58);scene.add(hemi);
  var bounce=new T.DirectionalLight(0xbfd8e8,.32);bounce.position.set(-55,38,-70);scene.add(bounce);
  sun=new T.DirectionalLight(0xfff1d6,2.45);sun.position.set(65,95,35);sun.castShadow=true;sun.shadow.radius=4;
  sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-75;sun.shadow.camera.right=75;
  sun.shadow.camera.top=95;sun.shadow.camera.bottom=-95;sun.shadow.bias=-.00035;
  sun.shadow.normalBias=.02;scene.add(sun);scene.add(sun.target);
  /* distant hills + clouds (backdrop, far beyond the recycling tile) */
  var hillM=mat(0x5d8a68,1);
  [[-190,-430,150,42],[40,-470,210,55],[230,-420,160,38]].forEach(function(hp){
   var hill=new T.Mesh(new T.ConeGeometry(hp[2],hp[3],24),hillM);
   hill.position.set(hp[0],hp[3]/2-4,hp[1]);hill.scale.z=.45;scene.add(hill);});
  state.clouds=[];
  for(var ci=0;ci<17;ci++){var cloud=new T.Group();
   for(var cb=0;cb<4;cb++){var puff=new T.Mesh(new T.SphereGeometry(7+cb*2.4,14,10),
     stdM({color:0xffffff,roughness:1,transparent:true,opacity:.86}));
    puff.position.set(cb*8-12,cb%2*2.4,0);puff.scale.y=.42;cloud.add(puff);}
   cloud.position.set(-260+ci*44,56+(ci%3)*11,-300-(ci%4)*42);scene.add(cloud);state.clouds.push(cloud);}
  /* ground: patchwork fields (texture scrolls with cumulative travel) */
  groundTex=fieldTexture();groundTex.repeat.set(30,40);
  var ground=new T.Mesh(new T.PlaneGeometry(760,980),
   stdM({map:groundTex,roughness:1,bumpMap:groundTex,bumpScale:.35}));
  ground.rotation.x=-Math.PI/2;ground.position.z=-300;ground.receiveShadow=true;scene.add(ground);state.ground=ground;
  zoneTextures={urban:groundTex,fields:groundTex,paddy:biomeTexture('paddy'),tea:biomeTexture('tea'),
   sand:biomeTexture('sand'),mud:biomeTexture('mud'),dry:biomeTexture('dry'),hills:biomeTexture('hills')};
  Object.keys(zoneTextures).forEach(function(k){zoneTextures[k].repeat.set(30,40);});
  /* wide water for haor / mangrove / port / coast / great bridges */
  var bigWaterTex=waterTexture();bigWaterTex.repeat.set(26,60);state.bigWaterTex=bigWaterTex;
  waterPlane=new T.Mesh(new T.PlaneGeometry(760,980),
   stdM({map:bigWaterTex,roughness:.13,metalness:.6,transparent:true,opacity:.96}));
  waterPlane.rotation.x=-Math.PI/2;waterPlane.position.set(0,.03,-300);
  waterPlane.receiveShadow=true;waterPlane.visible=false;scene.add(waterPlane);
  /* roads both sides of the line + pavements + grass strips (Space city look) */
  waterTex=waterTexture();waterTex.repeat.set(1,60);
  roadTex=asphaltTexture();roadTex.repeat.set(1,72);
  [-17.5,17.5].forEach(function(rx){
   var road=new T.Mesh(new T.PlaneGeometry(7.6,980),
    stdM({map:roadTex,roughness:.94,bumpMap:roadTex,bumpScale:.3}));
   road.rotation.x=-Math.PI/2;road.position.set(rx,.05,-300);road.receiveShadow=true;scene.add(road);
   roadParts.push({mesh:road,side:rx>0?1:-1,baseY:.05});
   /* pavement between track and road, and beyond the road */
   roadParts.push({mesh:box(scene,2.6,.14,980,rx>0?12.2:-12.2,.07,-300,MAT.concrete),side:rx>0?1:-1,baseY:.07});
   roadParts.push({mesh:box(scene,3.2,.14,980,rx>0?23.2:-23.2,.07,-300,MAT.concrete),side:rx>0?1:-1,baseY:.07});
   /* grass strip beside the ballast */
   var grass=new T.Mesh(new T.PlaneGeometry(3.4,980),
    stdM({color:0x4a7a40,roughness:1}));
   grass.rotation.x=-Math.PI/2;grass.position.set(rx>0?9.2:-9.2,.04,-300);
   grass.receiveShadow=true;scene.add(grass);
   roadParts.push({mesh:grass,side:rx>0?1:-1,baseY:.04});});
  /* track: trapezoidal ballast, concrete sleepers (instanced), profiled steel rails */
  function ballastPrism(x){
   var shape=new T.Shape();
   shape.moveTo(-2.85,0);shape.lineTo(2.85,0);shape.lineTo(2.05,.3);shape.lineTo(-2.05,.3);shape.closePath();
   var geo=new T.ExtrudeGeometry(shape,{depth:980,bevelEnabled:false});
   var uv=geo.attributes.uv;for(var i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.55,uv.getY(i)*.55);
   var m=new T.Mesh(geo,MAT.ballast);m.position.set(x,0,-790);m.receiveShadow=true;scene.add(m);return m;}
  ballastMeshes=[ballastPrism(0),ballastPrism(-6)];
  var sleeperCount=170;
  sleeperMesh=new T.InstancedMesh(boxGeo(2.55,.14,.66),MAT.sleeper,sleeperCount*2);
  sleeperMesh.receiveShadow=true;sleeperMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(sleeperMesh);
  state.sleeperCount=sleeperCount;
  [0,-6].forEach(function(tx){[-.75,.75].forEach(function(dx){
   /* rail profile: foot, web, shiny head */
   var foot=new T.Mesh(boxGeo(.24,.045,980),mat(0x6d757a,.4,.85));foot.position.set(tx+dx,.41,-300);scene.add(foot);
   var web=new T.Mesh(boxGeo(.055,.13,980),mat(0x9aa4aa,.32,.9));web.position.set(tx+dx,.495,-300);scene.add(web);
   var head=new T.Mesh(boxGeo(.115,.075,980),MAT.steel);head.position.set(tx+dx,.595,-300);scene.add(head);
   railMeshes.push({mesh:foot,track:tx===0?0:1},{mesh:web,track:tx===0?0:1},{mesh:head,track:tx===0?0:1});});});
  /* --- detailed trackside: cess, drainage, cable trough route, fencing --- */
  trackExtras=new T.Group();scene.add(trackExtras);
  [[3.75],[-9.75]].forEach(function(cx){
   var cess=new T.Mesh(new T.PlaneGeometry(1.7,980),MAT.ballast);
   cess.rotation.x=-Math.PI/2;cess.position.set(cx[0],.025,-300);cess.receiveShadow=true;trackExtras.add(cess);});
  [[4.85],[-10.85]].forEach(function(dx2){
   box(trackExtras,.85,.16,980,dx2[0],.02,-300,mat(0x2e3436,.95)); /* drainage channel */
   var ditchWater=new T.Mesh(new T.PlaneGeometry(.55,980),
    stdM({map:waterTex,roughness:.15,metalness:.5}));
   ditchWater.rotation.x=-Math.PI/2;ditchWater.position.set(dx2[0],.11,-300);trackExtras.add(ditchWater);});
  var wireM2=new T.LineBasicMaterial({color:0x3a4248,transparent:true,opacity:.7});
  [11.3,-12.1].forEach(function(fx){[.62,1.02].forEach(function(fy){
   var fpts=[new T.Vector3(fx,fy,40),new T.Vector3(fx,fy,-700)];
   trackExtras.add(new T.Line(new T.BufferGeometry().setFromPoints(fpts),wireM2));});});
  /* instanced track furniture, recycled by cumulative travel in the loop */
  fastenerMesh=new T.InstancedMesh(boxGeo(.17,.11,.3),mat(0x2b3136,.42,.75),170*2*4);
  fastenerMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(fastenerMesh);
  fishplateMesh=new T.InstancedMesh(boxGeo(.07,.2,1.05),mat(0x7d868c,.38,.85),24*8);
  fishplateMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(fishplateMesh);
  troughMesh=new T.InstancedMesh(boxGeo(.62,.3,2.9),MAT.concrete,120);
  troughMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);troughMesh.receiveShadow=true;trackExtras.add(troughMesh);
  fenceMesh=new T.InstancedMesh(boxGeo(.11,1.25,.11),mat(0x6b5a48,.9),180);
  fenceMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);trackExtras.add(fenceMesh);
  weedMesh=new T.InstancedMesh(new T.ConeGeometry(.3,.85,7),
   stdM({color:0xffffff,roughness:.96,flatShading:true}),240);
  weedMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);trackExtras.add(weedMesh);
  /* --- bridge deck (Padma / Jamuna) + metro viaduct slab --- */
  function deckGroup(width,parapetM){
   var dg=new T.Group();
   var deckTex=concreteTexture('#9aa0a2');deckTex.repeat.set(2,90);dg.userData.tex=deckTex;
   var deck=new T.Mesh(boxGeo(width,.34,980),
    stdM({map:deckTex,roughness:.92,bumpMap:deckTex,bumpScale:.5}));
   deck.position.set(-3,.16,-300);deck.receiveShadow=true;dg.add(deck);
   [-1,1].forEach(function(sd){
    box(dg,.32,.85,980,-3+sd*(width/2-.16),.72,-300,parapetM);
    var rail=cyl(dg,.045,.045,980,-3+sd*(width/2-.16),1.32,-300,MAT.steel,8);rail.rotation.x=Math.PI/2;});
   dg.visible=false;scene.add(dg);return dg;}
  bridgeDeck=deckGroup(13.6,mat(0x46545c,.55,.5));
  metroDeck=deckGroup(12.6,mat(0x8fa8b8,.5,.45));
  /* overhead line poles + sagging wires (static lines, poles recycle as props) */
  var wireM=new T.LineBasicMaterial({color:0x2c3438,transparent:true,opacity:.65});
  [-4.6,4.6].forEach(function(x){[6.9,6.35].forEach(function(y){
   var pts=[];for(var wz=40;wz>=-700;wz-=20)pts.push(new T.Vector3(x,y-Math.abs(Math.sin(wz*.11))*.22,wz));
   scene.add(new T.Line(new T.BufferGeometry().setFromPoints(pts),wireM));});});
  /* scenery props: fixed worldZ inside the recycling tile */
  var cols=['#d9c8a8','#c9b797','#e2d4b8','#b4c2c6','#d3a68f','#cbbfa8','#a9b8ac','#e6dcc4'];
  var r=rng(400);
  /* dense tall city both sides, close behind the roads — Space density/scale */
  for(var p=0;p<96;p++){
   var worldZ=30-p*(TILE/96)-r()*4,obj,side=p%2?1:-1;
   var cat;
   if(p%12===0){obj=new T.Group();cat='pole';
    cyl(obj,.09,.13,7.2,0,3.6,0,MAT.dark,10);box(obj,2.7,.14,.14,0,6.85,0,MAT.dark);
    box(obj,1.7,.11,.11,0,6.25,0,MAT.dark);
    [-1.2,0,1.2].forEach(function(ix){cyl(obj,.07,.09,.24,ix,7.02,0,mat(0xd8e4e8,.35,.3),8);});
    cyl(obj,.05,.05,1.1,side*-1.2,6.3,0,MAT.dark,8);
    obj.position.set(side*4.6,0,worldZ);}
   else if(p%14===5){cat='vehicle';
    obj=p%28===5?busProp(side>0?15.8:-19.2,worldZ,p,side>0?1:-1)
      :vehicle(side>0?15.8:-19.2,worldZ,[0xd94f4f,0x3f7fd9,0xf2f2f2,0xf2b134][p%4],side>0?1:-1);}
   else if(p%10===7){cat=p%20===7?'palm':'tree';
    obj=tree(side*(10.8+r()*2),worldZ,.9+r()*.9,p%20===7,300+p*13);}
   else{cat='building';var bx=side*(27.5+r()*9),bh=15+Math.pow(r(),1.4)*32;
    obj=building(bx,worldZ,11+r()*8,bh,10+r()*7,cols[p%8],100+p*17);}
   tagProp(obj,cat,worldZ);scene.add(obj);props.push(obj);}
  /* second, taller skyline row behind the first */
  for(var q=0;q<40;q++){
   var qz=24-q*(TILE/40)-r()*8,qside=q%2?1:-1;
   var qb=building(qside*(45+r()*17),qz,14+r()*11,24+Math.pow(r(),1.3)*38,13+r()*9,cols[(q+3)%8],700+q*23);
   tagProp(qb,'skyline',qz);scene.add(qb);props.push(qb);}
  /* bushes near the line */
  for(var bp=0;bp<22;bp++){var bz=20-bp*(TILE/22),bside=bp%2?1:-1;
   var bush=new T.Mesh(new T.IcosahedronGeometry(.65+r()*.6,1),
    stdM({color:[0x2a9b4a,0x1e7d3c,0x35b558][bp%3],roughness:.95,flatShading:true}));
   bush.position.set(bside*(8.6+r()*3),.5,bz);bush.scale.y=.72;bush.castShadow=true;
   tagProp(bush,'bush',bz,null,.5);scene.add(bush);props.push(bush);}
  state.signals=[signalGantry(-250),signalGantry(-610)];
  state.signals.forEach(function(s){tagProp(s,'signal',s.userData.worldZ,0);scene.add(s);props.push(s);});
  /* level crossing (recycles like other scenery) */
  var crossing=new T.Group();
  box(crossing,30,.09,5.6,2,.1,0,MAT.concrete);           /* crossing deck panels */
  box(crossing,30,.05,.5,2,.16,-2.6,mat(0xf2c230,.85));
  box(crossing,30,.05,.5,2,.16,2.6,mat(0xf2c230,.85));
  state.crossingLights=[];
  [-10.5,14.5].forEach(function(x){
   cyl(crossing,.09,.12,4.1,x,2.05,-2.6,MAT.dark,10);
   box(crossing,.85,1.5,.5,x,3.9,-2.6,MAT.dark);
   [-.22,.22].forEach(function(dx){
    var cl=new T.Mesh(new T.CircleGeometry(.17,18),new T.MeshBasicMaterial({color:0xff3b30}));
    cl.position.set(x+dx,4.25,-2.33);crossing.add(cl);state.crossingLights.push(cl);});
   var cross1=box(crossing,1.5,.2,.06,x,5.15,-2.6,mat(0xf4f1e4,.6));cross1.rotation.z=.62;
   var cross2=box(crossing,1.5,.2,.06,x,5.15,-2.6,mat(0xf4f1e4,.6));cross2.rotation.z=-.62;
   /* striped barrier arm, lowered */
   var armG=new T.Group();armG.position.set(x,3.15,-2.6);
   for(var seg=0;seg<6;seg++)box(armG,1.05,.2,.12,(x<0?1:-1)*(.6+seg*1.06),0,0,
    mat(seg%2?0xf4f1e4:0xd92c22,.6));
   box(armG,.7,.9,.6,0,-.35,0,MAT.dark);crossing.add(armG);
   box(crossing,1.1,1.5,.8,x+(x<0?-1.6:1.6),.75,-3.6,mat(0x5d6b72,.6,.4));});
  var waitCar=vehicle(16.5,5.5,0xf2b134,-1);crossing.add(waitCar);
  var waitRick=rickshawProp(-12.5,-5.8,7);crossing.add(waitRick);
  crossing.position.z=-430;tagProp(crossing,'crossing',-430,0);scene.add(crossing);props.push(crossing);
  /* --- biome props: each route/zone shows its own landscape --- */
  function addProp(obj,cat,worldZ,baseY){tagProp(obj,cat,worldZ,null,baseY);scene.add(obj);props.push(obj);}
  for(var hp=0;hp<36;hp++){var hz=26-hp*(TILE/36)-r()*6,hs=hp%2?1:-1;
   addProp(houseProp(hs*(15.5+r()*7),hz,500+hp*19),'house',hz);}
  for(var fp=0;fp<14;fp++){var fz=10-fp*(TILE/14)-r()*10,fs=fp%2?1:-1;
   addProp(factoryProp(fs*(24+r()*8),fz,fp),'factory',fz);}
  for(var kp=0;kp<18;kp++){var kz=18-kp*(TILE/18)-r()*8,ks=kp%2?1:-1;
   addProp(containerStack(ks*(14.5+r()*6),kz,900+kp*13),'container',kz);}
  for(var crp=0;crp<6;crp++){var crz=-30-crp*(TILE/6);
   addProp(craneProp(crp%2?19:-21,crz,crp),'crane',crz);}
  for(var tp2=0;tp2<24;tp2++){var tz=22-tp2*(TILE/24)-r()*5,ts=tp2%2?1:-1;
   addProp(teaTerrace(ts*(19+r()*5),tz,1200+tp2*17),'tea',tz);}
  for(var lp=0;lp<18;lp++){var lz=14-lp*(TILE/18)-r()*9,ls=lp%2?1:-1;
   addProp(hillProp(ls*(34+r()*16),lz,1500+lp*23),'hill',lz);}
  for(var btp=0;btp<14;btp++){var btz=8-btp*(TILE/14)-r()*12,bts=btp%2?1:-1;
   addProp(boatProp(bts*(17+r()*15),btz,btp),'boat',btz,.05);}
  for(var bep=0;bep<16;bep++){var bez=20-bep*(TILE/16)-r()*7;
   addProp(beachProp(-(13.5+r()*5),bez,bep),'beach',bez);}
  for(var tup=0;tup<4;tup++){var tuz=-120-tup*(TILE/4);
   addProp(tunnelProp(tup%2?26:-26,tuz,tup),'tunnel',tuz);}
  for(var mgp=0;mgp<30;mgp++){var mgz=24-mgp*(TILE/30)-r()*6,mgs=mgp%2?1:-1;
   addProp(mangroveProp(mgs*(11.5+r()*9),mgz,2000+mgp*11),'mangrove',mgz);}
  for(var orp=0;orp<30;orp++){var orz=16-orp*(TILE/30)-r()*6,ors=orp%2?1:-1;
   addProp(orchardProp(ors*(13+r()*8),orz,2400+orp*13),'orchard',orz);}
  for(var hap=0;hap<16;hap++){var haz=12-hap*(TILE/16)-r()*9,has=hap%2?1:-1;
   addProp(hayProp(has*(12.5+r()*6),haz,hap),'hay',haz);}
  for(var pop=0;pop<14;pop++){var poz=6-pop*(TILE/14)-r()*10,pos2=pop%2?1:-1;
   addProp(pondProp(pos2*(15+r()*7),poz,pop),'pond',poz);}
  for(var cap=0;cap<12;cap++){var caz=-20-cap*(TILE/12);
   addProp(cabinetProp(cap%2?5.6:-10.2,caz,cap),'cabinet',caz);}
  for(var mip=0;mip<16;mip++){var miz=-8-mip*(TILE/16);
   addProp(milepostProp(mip%2?4.35:-9.35,miz,mip),'milepost',miz);}
  for(var gap=0;gap<4;gap++){var gaz=-160-gap*(TILE/4);
   addProp(gantryProp(gaz),'gantry',gaz);}
  for(var rkp=0;rkp<12;rkp++){var rkz=4-rkp*(TILE/12)-r()*8,rks=rkp%2?1:-1;
   addProp(rickshawProp(rks>0?14.2:-20.6,rkz,rkp),'rickshaw',rkz);}
  /* bridge piers + truss bays / metro piers + catenary portals */
  for(var brp=0;brp<10;brp++){var brz=-40-brp*(TILE/10),brg=new T.Group();
   cyl(brg,1.5,1.9,7.2,-3,-3.4,0,MAT.concrete,16);
   box(brg,13.8,1.0,2.2,-3,.1,0,MAT.concrete);
   [-9.6,3.6].forEach(function(px){box(brg,.55,7.6,.55,px,4.2,0,mat(0x46545c,.5,.55));
    var diagB=box(brg,.34,8.6,.34,px,4.2,9,mat(0x46545c,.5,.55));diagB.rotation.x=.98;});
   box(brg,.5,.5,36,-9.6,7.9,18,mat(0x46545c,.5,.55));
   box(brg,.5,.5,36,3.6,7.9,18,mat(0x46545c,.5,.55));
   brg.position.z=brz;addProp(brg,'bridgepier',brz);}
  for(var mep=0;mep<18;mep++){var mez=-14-mep*(TILE/18),meg=new T.Group();
   cyl(meg,.62,.8,7.4,-3,-3.6,0,MAT.concrete,16);
   box(meg,11.6,.85,1.7,-3,-.15,0,MAT.concrete);
   meg.position.z=mez;addProp(meg,'metropier',mez);}
  for(var ctp=0;ctp<18;ctp++){var ctz=-32-ctp*(TILE/18),ctg=new T.Group();
   [-9.4,3.4].forEach(function(px){cyl(ctg,.1,.13,6.4,px,3.2,0,mat(0x5d6b72,.5,.55),10);});
   box(ctg,13.6,.3,.3,-3,6.35,0,mat(0x5d6b72,.5,.55));
   [0,-6].forEach(function(tx){cyl(ctg,.035,.035,1.15,tx,5.75,0,MAT.dark,6);
    box(ctg,1.15,.09,.09,tx,5.2,0,MAT.dark);});
   ctg.position.z=ctz;addProp(ctg,'catenary',ctz);}
  /* stations: world-fixed, never recycled */
  currentPlatform=buildPlatform(state.currentStation);scene.add(currentPlatform);
  nextPlatform=buildPlatform(state.station);scene.add(nextPlatform);
  updateStationPositions();
  train=buildTrain(state.trainColor,true);scene.add(train);
  boardingGroup=new T.Group();scene.add(boardingGroup);rebuildWalkers();
  interior=buildInterior();scene.add(interior);
  headlight=new T.SpotLight(0xfff0bb,0,110,.4,.5);headlight.position.set(0,2,-9);
  train.add(headlight);headlight.target.position.set(0,.4,-70);train.add(headlight.target);
  /* diesel smoke from the locomotive exhausts */
  var sg=new T.BufferGeometry(),sp=new Float32Array(70*3),sage=new Float32Array(70);
  for(var si2=0;si2<70;si2++){sage[si2]=Math.random();sp[si2*3+1]=-50;}
  sg.setAttribute('position',new T.BufferAttribute(sp,3));
  state.smoke=new T.Points(sg,new T.PointsMaterial({color:0x4a4d4f,size:2.6,transparent:true,opacity:.34,depthWrite:false}));
  state.smokeAge=sage;scene.add(state.smoke);
  /* opposing train on the second track */
  otherTrain=buildTrain(0x1c62d8);otherTrain.position.set(-6,.63,0);otherTrain.rotation.y=Math.PI;
  otherTrain.scale.setScalar(.96);scene.add(otherTrain);state.otherTrain=otherTrain;
  /* rain */
  var rg=new T.BufferGeometry(),rp=new Float32Array(900*3);
  for(var r2=0;r2<900;r2++){rp[r2*3]=(Math.random()-.5)*90;rp[r2*3+1]=Math.random()*34;rp[r2*3+2]=-Math.random()*130+25;}
  rg.setAttribute('position',new T.BufferAttribute(rp,3));
  rain=new T.Points(rg,new T.PointsMaterial({color:0xcfe4f2,size:.14,transparent:true,opacity:.75}));
  rain.visible=false;scene.add(rain);
  /* cab frame: edges only, NO centre pillar */
  var cab=new T.Group(),fm=mat(0x10161a,.6,.3);
  box(cab,3.4,.5,.3,0,4.98,-7.4,fm);box(cab,.32,3.4,.3,-1.62,3.33,-7.4,fm);box(cab,.32,3.4,.3,1.62,3.33,-7.4,fm);
  box(cab,3.4,.85,1.1,0,1.78,-7.1,fm);box(cab,1.1,.5,.2,-.7,2.38,-7.35,mat(0x0a2e22,.4,.2));
  cab.visible=false;scene.add(cab);state.cab=cab;
  resize();window.addEventListener('resize',resize);
  renderer.domElement.addEventListener('webglcontextlost',function(e){e.preventDefault();state.active=false;});
  renderer.domElement.addEventListener('webglcontextrestored',function(){state.active=true;});
  var drag=null;renderer.domElement.style.touchAction='none';
  renderer.domElement.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY};});
  window.addEventListener('pointermove',function(e){if(!drag)return;
   state.orbitYaw-=(e.clientX-drag.x)*.006;
   state.orbitPitch=Math.max(.06,Math.min(1.1,state.orbitPitch+(e.clientY-drag.y)*.004));
   drag={x:e.clientX,y:e.clientY};});
  window.addEventListener('pointerup',function(){drag=null;});
  state.ready=true;applyZone(state.zone||'city');requestAnimationFrame(loop);
  return new Promise(function(res){state._firstFrame=res;setTimeout(function(){if(!state.active)res();},4000);});
 });
}
function updateStationPositions(){
 /* THE invariant: worldZ fixed per segment; render z derives from travel. */
 state.currentWorldZ=TRAIN_CENTRE_Z;
 state.nextWorldZ=stationWorldZ(state.segmentLength);
 if(currentPlatform){currentPlatform.position.set(-1.2,0,renderZ(state.currentWorldZ,state.travelledSeg));
  currentPlatform.visible=currentPlatform.position.z<110;}
 if(nextPlatform){nextPlatform.position.set(-1.2,0,renderZ(state.nextWorldZ,state.travelledSeg));
  nextPlatform.visible=nextPlatform.position.z>-450&&nextPlatform.position.z<110;}
}
function resize(){if(!renderer)return;var w=innerWidth,h=innerHeight;renderer.setSize(w,h);
 camera.aspect=w/h;camera.fov=w<h?60:52;camera.updateProjectionMatrix();applyQuality();}
function applyQuality(){if(!renderer)return;
 pixelCap=quality==='high'?Math.min(devicePixelRatio||1,2.2):Math.min(devicePixelRatio||1,1.4);
 renderer.setPixelRatio(pixelCap);
 if(sun&&sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
 if(sun)sun.shadow.mapSize.set(quality==='high'?2048:1024,quality==='high'?2048:1024);}
function applyTime(){
 if(!scene)return;var t=state.time;
 var conf={day:{top:0x1f6fd0,mid:0x9fd0ee,fog:0xc4dcee,sun:2.45,hemi:.58,exp:1.06,rain:false,head:0},
  sunset:{top:0x3a4a8a,mid:0xf2a35e,fog:0xe8a878,sun:1.7,hemi:.42,exp:1.04,rain:false,head:.8},
  night:{top:0x060d24,mid:0x14264a,fog:0x0c1830,sun:.3,hemi:.34,exp:.96,rain:false,head:2.4},
  rain:{top:0x4a5d6b,mid:0x93a7b2,fog:0x8aa0ac,sun:.78,hemi:.62,exp:1.0,rain:true,head:1.3},
  fog:{top:0x9db4bc,mid:0xc8d8dc,fog:0xc2d2d6,sun:.85,hemi:.72,exp:1.03,rain:false,head:1.5}}[t]||{};
 skyMat.uniforms.top.value.setHex(conf.top);skyMat.uniforms.mid.value.setHex(conf.mid);
 skyMat.uniforms.bot.value.setHex(conf.fog);
 scene.fog.color.setHex(conf.fog);scene.fog.near=t==='fog'?28:120;scene.fog.far=t==='fog'?185:520;
 var zc=ZONES[state.zone];
 if(zc&&t==='day'){scene.fog.color.setHex(zc.fog);skyMat.uniforms.mid.value.setHex(zc.sky);
  skyMat.uniforms.bot.value.setHex(zc.fog);
  scene.fog.far=state.zone==='haor'||state.zone==='mangrove'?430:520;}
 sun.intensity=conf.sun;hemi.intensity=conf.hemi;renderer.toneMappingExposure=conf.exp;
 rain.visible=!!conf.rain;headlight.intensity=conf.head;
 sun.position.set(t==='sunset'?-85:65,t==='night'?42:95,35);
 skyMat.uniforms.sunDir.value.copy(sun.position).normalize();
}
function setScenery(kind){state.scenery=kind;}
var dummy=null,tmpCol=null;
function loop(ts){
 requestAnimationFrame(loop);if(!renderer)return;
 var dt=Math.min(.05,(ts-lastT)/1000||.016);lastT=ts;clockT+=dt;
 var v=state.speed/3.6;
 /* stations: positions come ONLY from worldZ + travelled (set in setNext) */
 updateStationPositions();
 /* scenery tile recycling by cumulative travel */
 var zoneCfg=ZONES[state.zone]||ZONES.city;
 for(var pi=0;pi<props.length;pi++){var p=props[pi];
  p.position.z=wrapZ(p.userData.worldZ,state.cumulative);
  var gy=p.userData.baseY||0;
  if(zoneCfg.metro&&['building','skyline','house','tree','palm','vehicle','rickshaw','bush'].indexOf(p.userData.cat)>=0)gy-=7;
  if(p.userData.cat==='boat')gy=zoneCfg.bridge?-5.9:.05;
  p.position.y=gy;}
 if(state.crossingLights){var blink=Math.floor(clockT*1.6)%2===0;
  state.crossingLights.forEach(function(cl,i){cl.material.color.setHex((i%2===0)===blink?0xff3b30:0x4a1512);});}
 /* sleepers: instanced, phase from cumulative travel */
 if(sleeperMesh){if(!dummy)dummy=new T.Object3D();
  var spacing=1.45,off=(state.cumulative*SCALE)%spacing,idx=0,fidx=0;
  var baseId=Math.floor(state.cumulative*SCALE/spacing);
  var single=!!zoneCfg.single;
  for(var si=0;si<state.sleeperCount;si++){var sz=34-si*spacing+off;
   var sid=baseId+si,hash=((sid*2654435761)>>>0)%1000/1000;
   dummy.rotation.set(0,(hash-.5)*.02,0);
   dummy.scale.set(1,1,.94+hash*.12);
   dummy.position.set(0,.32,sz);dummy.updateMatrix();
   sleeperMesh.setMatrixAt(idx,dummy.matrix);
   if(!tmpCol)tmpCol=new T.Color();
   sleeperMesh.setColorAt(idx,hash<.1?tmpCol.setHex(0x8a6a4a):tmpCol.setScalar(.82+hash*.3));idx++;
   dummy.position.set(-6,.32,sz);dummy.scale.set(single?0.001:1,1,.94+hash*.12);dummy.updateMatrix();
   sleeperMesh.setMatrixAt(idx,dummy.matrix);
   sleeperMesh.setColorAt(idx,tmpCol.setScalar(.8+hash*.32));idx++;
   dummy.scale.set(1,1,1);dummy.rotation.set(0,0,0);
   /* rail fasteners / clips either side of every rail foot */
   if(fastenerMesh){[0,-6].forEach(function(tx){if(single&&tx===-6){fidx+=4;return;}
     [-.75,.75].forEach(function(dx){[-.19,.19].forEach(function(ox){
      dummy.position.set(tx+dx+ox,.44,sz);dummy.updateMatrix();
      fastenerMesh.setMatrixAt(fidx++,dummy.matrix);});});});}}
  sleeperMesh.instanceMatrix.needsUpdate=true;
  if(sleeperMesh.instanceColor)sleeperMesh.instanceColor.needsUpdate=true;
  if(fastenerMesh)fastenerMesh.instanceMatrix.needsUpdate=true;
  /* fishplates at rail joints, cable troughs, fence posts, cess weeds */
  var scrollU=state.cumulative*SCALE;
  if(fishplateMesh){var fi=0,fsp=18,foff=scrollU%fsp;
   for(var fj=0;fj<24;fj++){var fz=34-fj*fsp+foff;
    [0,-6].forEach(function(tx){[-.75,.75].forEach(function(dx){[-.1,.1].forEach(function(ox){
     dummy.position.set(tx+dx+ox,.5,fz);
     dummy.scale.set(single&&tx===-6?0.001:1,1,1);dummy.updateMatrix();
     fishplateMesh.setMatrixAt(fi++,dummy.matrix);});});});}
   dummy.scale.set(1,1,1);fishplateMesh.instanceMatrix.needsUpdate=true;}
  if(troughMesh&&trackExtras.visible){var tsp=3,toff=scrollU%tsp;
   for(var ti=0;ti<120;ti++){dummy.position.set(-9.35,.17,34-ti*tsp+toff);
    dummy.rotation.set(0,0,0);dummy.updateMatrix();troughMesh.setMatrixAt(ti,dummy.matrix);}
   troughMesh.instanceMatrix.needsUpdate=true;}
  if(fenceMesh&&trackExtras.visible){var fsp2=4.5,foff2=scrollU%fsp2,fn=0;
   for(var fe=0;fe<90;fe++){var fez=34-fe*fsp2+foff2;
    [11.3,-12.1].forEach(function(fx){dummy.position.set(fx,.62,fez);
     dummy.rotation.set(0,0,0);dummy.updateMatrix();fenceMesh.setMatrixAt(fn++,dummy.matrix);});}
   fenceMesh.instanceMatrix.needsUpdate=true;}
  if(weedMesh&&trackExtras.visible){var wsp=2.6,woff=scrollU%wsp,wbase=Math.floor(scrollU/wsp);
   for(var wi=0;wi<240;wi++){var wid=wbase+wi,wh=((wid*40503)>>>0)%1000/1000;
    var side=wi%2?1:-1;
    dummy.position.set(side>0?3.3+wh*1.5:-8.1-wh*1.6,.34,34-(wi>>1)*wsp+woff);
    dummy.rotation.set((wh-.5)*.4,wh*3.1,(wh-.5)*.4);
    dummy.scale.setScalar(.65+wh*.95);dummy.updateMatrix();
    weedMesh.setMatrixAt(wi,dummy.matrix);
    weedMesh.setColorAt(wi,tmpCol.setHSL(.29+wh*.05,.55,.24+wh*.18));}
   dummy.scale.set(1,1,1);dummy.rotation.set(0,0,0);
   weedMesh.instanceMatrix.needsUpdate=true;
   if(weedMesh.instanceColor)weedMesh.instanceColor.needsUpdate=true;}}
 /* scrolling ground / ballast / road / water textures */
 var scroll=state.cumulative*SCALE;
 if(groundTex)groundTex.offset.y=(scroll/(980/40))%1;
 if(ballastTex)ballastTex.offset.y=(scroll/1.82)%1;
 if(roadTex)roadTex.offset.y=(scroll/(980/72))%1;
 if(waterTex)waterTex.offset.y=((scroll*.92)/(980/60))%1;
 if(state.bigWaterTex)state.bigWaterTex.offset.y=((scroll*.9)/(980/60))%1;
 if(bridgeDeck&&bridgeDeck.visible)bridgeDeck.userData.tex.offset.y=(scroll/(980/90))%1;
 if(metroDeck&&metroDeck.visible)metroDeck.userData.tex.offset.y=(scroll/(980/90))%1;
 if(state.ground&&state.ground.material.map&&state.ground.material.map!==groundTex)
  state.ground.material.map.offset.y=(scroll/(980/40))%1;
 /* opposing train passes on the second track */
 if(state.otherTrain){var oz=((clockT*26+scroll*1.7)%860)-700;
  state.otherTrain.position.z=oz;state.otherTrain.traverse(function(o){if(o.userData.wheel)o.rotation.x+=dt*9;});state.otherTrain.visible=oz>-460&&oz<90&&!state.otherTrain.userData.zoneHidden;}
 if(state.clouds)state.clouds.forEach(function(c,i){c.position.x+=dt*(.7+i*.08);if(c.position.x>280)c.position.x=-280;});
 train.traverse(function(o){if(o.userData.wheel)o.rotation.x-=v*dt/.44;});
 train.position.y=.63+Math.sin(clockT*22)*Math.min(.018,v*.00055); /* wheels rest on rail head */
 if(rain.visible){var pos=rain.geometry.attributes.position;
  for(var i=0;i<pos.count;i++){var y=pos.getY(i)-dt*26;if(y<0)y=34;pos.setY(i,y);}pos.needsUpdate=true;}
 /* smoke rises, drifts back with speed, respawns at the exhausts */
 if(state.smoke){var spos=state.smoke.geometry.attributes.position,rate=.25+Math.min(1,state.speed/70)*.9;
  for(var sm=0;sm<70;sm++){state.smokeAge[sm]+=dt*rate;
   if(state.smokeAge[sm]>1)state.smokeAge[sm]-=1;
   var a=state.smokeAge[sm];
   spos.setXYZ(sm,(sm%2?.72:-.72)+Math.sin(sm*7.3+a*5)*a*1.6,4.6+a*13,-4.35+a*(10+state.speed*.55));}
  spos.needsUpdate=true;
  state.smoke.material.opacity=state.speed>2?.36:.14;}
 /* sliding doors animate toward open/closed */
 state.doorAmt+=((state.doorsOpen?1:0)-state.doorAmt)*Math.min(1,dt*3.2);
 if(Math.abs(state.doorAmt-(state.doorsOpen?1:0))<.01)state.doorAmt=state.doorsOpen?1:0;
 doorLeaves.forEach(function(d){d.leaf.position.z=d.baseZ+d.dir*state.doorAmt*.56;});
 /* boarding walkers: platform -> door (in), door -> platform (out) */
 if(boardingGroup){
  var atStation=state.boardPhase!=='driving';
  boardingGroup.visible=atStation;
  if(atStation){
   var inFrac=state.boardInTotal?state.boardInDone/state.boardInTotal:1;
   var outFrac=state.alightTotal?state.alightDone/state.alightTotal:1;
   walkers.forEach(function(w){
    var frac=w.kind==='in'?inFrac:outFrac;
    var t=Math.max(0,Math.min(1,(frac-w.delay)/0.38));
    if(state.boardPhase==='openDoors')t=0;
    if(state.boardPhase==='closeDoors'||state.boardPhase==='depart')t=1;
    var x,z;
    if(t<.55){var k=t/.55;x=w.startX+(3.0-w.startX)*k;z=w.startZ+(w.doorZ-w.startZ)*k;}
    else{var k2=(t-.55)/.45;x=3.0+(w.endX-3.0)*k2;z=w.doorZ+(w.endZ-w.doorZ)*k2;}
    var moving=t>0&&t<1;
    w.fig.position.set(x,1.06+(moving?Math.abs(Math.sin(clockT*9+w.phase))*.05:0),z);
    w.fig.rotation.y=w.kind==='in'?-Math.PI/2:Math.PI/2;
    var swing=moving?Math.sin(clockT*9+w.phase)*.55:0,limbs=w.fig.userData.limbs;
    limbs.legL.rotation.x=swing;limbs.legR.rotation.x=-swing;
    limbs.armL.rotation.x=-swing*.8;limbs.armR.rotation.x=swing*.8;
    w.fig.visible=w.kind==='in'?t<1:t>0;
   });
   if(guard){guard.visible=true;
    var raise=(state.boardPhase==='closeDoors'||state.boardPhase==='depart')?-.4:.9;
    guardFlag.rotation.x+=(raise-guardFlag.rotation.x)*Math.min(1,dt*5);}
  }
 }
 /* passenger interior replaces the opaque coach body */
 var isPass=state.cam==='passenger';
 if(interior){interior.visible=isPass;interior.position.y=.63+Math.sin(clockT*22)*Math.min(.018,v*.00055);}
 coaches.forEach(function(c){c.visible=!isPass;});
 state.cab.visible=state.cam==='cab';
 if(state.menu){camera.position.set(11.5,7.4,33);camera.lookAt(-1,2.2,-18);} /* menu: train+platform in upper frame, card below */
 else if(state.cam==='cab'){camera.position.set(0,3.68,-6.4);camera.lookAt(0,2.9,-80);}
 else if(isPass){camera.position.set(.15,2.98,7.9);camera.lookAt(2.9,2.3,-24);}
 else if(state.cam==='orbit'){var r=28.5;
  camera.position.set(Math.sin(state.orbitYaw)*r,4.9+state.orbitPitch*22,Math.cos(state.orbitYaw)*r+6);
  camera.lookAt(0,2.3,-5);}
 else{camera.position.set(11,7.2,33);camera.lookAt(-.8,2.3,-19);} /* chase: whole train + platform in frame */
 sun.target.position.set(0,0,-30);
 renderer.render(scene,camera);
 if(!state.active){state.active=true;if(state._firstFrame){state._firstFrame();state._firstFrame=null;}}
 frames++;fpsT+=dt;
 if(fpsT>=2.5){var fps=frames/fpsT;frames=0;fpsT=0;state.fps=Math.round(fps);
  var capMax=quality==='high'?Math.min(devicePixelRatio||1,2.2):1.4;
  if(fps<36){ /* shed shadow resolution before pixels */
   if(sun&&sun.shadow.mapSize.x>1024){sun.shadow.mapSize.set(1024,1024);
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
   else if(pixelCap>1){pixelCap=Math.max(1,pixelCap-.25);renderer.setPixelRatio(pixelCap);}}
  else if(fps>56&&pixelCap<capMax){pixelCap=Math.min(capMax,pixelCap+.2);renderer.setPixelRatio(pixelCap);}}
}
function rebuildPlatform(which,name){
 if(!scene)return;
 if(which==='current'){if(currentPlatform)scene.remove(currentPlatform);
  currentPlatform=buildPlatform(name);scene.add(currentPlatform);}
 else{if(nextPlatform)scene.remove(nextPlatform);
  nextPlatform=buildPlatform(name);scene.add(nextPlatform);}
 updateStationPositions();
}
window.Train3D={init:init,state:state,
 setCam:function(c){state.cam=c;},setMenu:function(m){state.menu=!!m;},setSpeed:function(s){state.speed=s;},
 setDoors:function(open){state.doorsOpen=!!open;},
 setBoarding:function(b){
  var rebuild=b.key!==state.boardKey;
  state.boardPhase=b.phase;state.boardKey=b.key||'';
  state.boardDone=b.done||0;state.boardTotal=b.total||0;
  state.alightDone=b.alightDone||0;state.alightTotal=b.alightTotal||0;
  state.boardInDone=b.boardDone||0;state.boardInTotal=b.boardTotal||0;
  if(rebuild)rebuildWalkers();
 },
 zoneLabel:zoneLabel,zoneFor:zoneFor,
 setNext:function(dist,name,scenery,currentName,routeId,segIdx,progress,atStation){
  dist=Math.max(-400,dist);
  if(currentName&&currentName!==state.currentStation){
   state.currentStation=currentName;rebuildPlatform('current',currentName);}
  var newSegment=(name!==state.station)||(dist>state.prevDist+80);
  if(newSegment){
   state.station=name;state.segmentLength=Math.max(60,dist);state.travelledSeg=0;state.prevTravelledSeg=0;
   rebuildPlatform('next',name);
  }else{
   state.travelledSeg=Math.max(state.travelledSeg,state.segmentLength-dist,0);
   state.cumulative+=Math.max(0,state.travelledSeg-state.prevTravelledSeg);
   state.prevTravelledSeg=state.travelledSeg;
  }
  state.prevDist=dist;state.distNext=dist;
  if(scenery)setScenery(scenery);
  if(routeId){state.routeId=routeId;
   var zn=zoneFor(routeId,segIdx||0,progress||0,!!atStation,currentName);
   if(zn!==state.zone)applyZone(zn);}
  updateStationPositions();
 },
 setSignal:function(color){if(state.signals)state.signals.forEach(function(s){
  s.userData.lights.forEach(function(l){l.material.color.setHex(l.userData.c===color?color:0x1c2420);});});},
 setTime:function(t){state.time=t;applyTime();},
 setQuality:function(q){quality=q;applyQuality();},
 setTrainColor:function(c){state.trainColor=c;if(train&&scene){scene.remove(train);train=buildTrain(c,true);scene.add(train);
  headlight=new T.SpotLight(0xfff0bb,state.time==='night'?2.4:0,110,.4,.5);
  headlight.position.set(0,2,-9);train.add(headlight);
  headlight.target.position.set(0,.4,-70);train.add(headlight.target);}},
 /* exposed for harness verification of the world-coordinate invariant */
 _world:{SCALE:SCALE,STOP_DIST:STOP_DIST,TRAIN_CENTRE_Z:TRAIN_CENTRE_Z,
  stationWorldZ:stationWorldZ,renderZ:renderZ,wrapZ:wrapZ,
  zoneFor:zoneFor,zoneLabel:zoneLabel,ZONES:ZONES,ROUTE_LEGS:ROUTE_LEGS,STATION_ZONE:STATION_ZONE,
  info:function(){return{zone:state.zone,routeId:state.routeId,segmentLength:state.segmentLength,travelledSeg:state.travelledSeg,
   cumulative:state.cumulative,currentStation:state.currentStation,nextStation:state.station,
   currentWorldZ:state.currentWorldZ,nextWorldZ:state.nextWorldZ,
   currentRenderZ:currentPlatform?currentPlatform.position.z:renderZ(TRAIN_CENTRE_Z,state.travelledSeg),
   nextRenderZ:nextPlatform?nextPlatform.position.z:renderZ(stationWorldZ(state.segmentLength),state.travelledSeg)};}}};
})();
