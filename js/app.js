/* Train Simulator Bangladesh — game logic */
'use strict';
var $=function(id){return document.getElementById(id);};
var ROUTES=[
 {id:'ctg',name:'Dhaka → Chattogram',icon:'🌆',scenery:'city',desc:'Dhaka city → industrial belt → Cumilla hills → Chattogram port cranes',stations:[['Dhaka Kamalapur',0],['Narsingdi',1100],['Bhairab Bazar',1400],['Brahmanbaria',1300],['Cumilla',1500],['Feni',1200],['Chattogram',1600]]},
 {id:'syl',name:'Dhaka → Sylhet',icon:'🍵',scenery:'tea',desc:'Rivers & haor wetlands → Sreemangal tea gardens → Sylhet hills',stations:[['Dhaka Kamalapur',0],['Narsingdi',1100],['Bhairab Bazar',1400],['Sreemangal',1700],['Shamshernagar',1100],['Sylhet',1500]]},
 {id:'khu',name:'Dhaka → Khulna',icon:'🌉',scenery:'river',desc:'Padma Bridge over the great river → paddy → Sundarbans mangrove',stations:[['Dhaka Kamalapur',0],['Padma Bridge',1600],['Bhanga',1200],['Jashore',1800],['Khulna',1400]]},
 {id:'raj',name:'Dhaka → Rajshahi',icon:'🥭',scenery:'fields',desc:'Jamuna Bridge → mango orchards → dry fields → Padma riverbank',stations:[['Dhaka Kamalapur',0],['Joydebpur',1000],['Jamuna Bridge',1900],['Ishwardi',1500],['Rajshahi',1300]]},
 {id:'cox',name:"Chattogram → Cox's Bazar",icon:'🏖️',scenery:'coast',desc:'Port & hills → tunnel country → sea coast to Cox\'s Bazar beach',stations:[['Chattogram',0],['Patiya',1100],['Dohazari',1300],['Chakaria',1500],["Cox's Bazar",1600]]},
 {id:'metro',name:'Dhaka Metro',icon:'🚇',scenery:'metro',desc:'Elevated viaduct, catenary & screen-door stations over Dhaka',stations:[['Uttara North',0],['Mirpur 10',800],['Kazipara',700],['Farmgate',900],['Shahbagh',800],['Motijheel',900]]}];
var TRAINS=[
 {id:'local',name:'Local Train',icon:'🚃',price:0,color:0x0a6b3f,top:80,power:1,desc:'Trusty local service. Top 80 km/h.'},
 {id:'subarna',name:'Subarna Intercity',icon:'🚆',price:6000,color:0x0a7a43,top:100,power:1.25,desc:'Bangladesh Railway green intercity. Top 100.'},
 {id:'sonar',name:'Sonar Bangla',icon:'✨',price:16000,color:0x14532d,top:115,power:1.5,desc:'Premium express with red stripe. Top 115.'},
 {id:'metroT',name:'Dhaka Metro',icon:'🚇',price:30000,color:0x1c62d8,top:100,power:1.8,desc:'Fast acceleration metro set. Top 100.'},
 {id:'royal',name:'Padma Royal',icon:'👑',price:60000,color:0x6d28a8,top:135,power:2.1,desc:'Royal express. Top 135 km/h.'}];
var UPGRADES=[
 {id:'engine',name:'Engine Power',icon:'⚙️',desc:'+12% acceleration per level',base:2500},
 {id:'brake',name:'Brake System',icon:'🛑',desc:'+15% braking per level',base:2000},
 {id:'comfort',name:'Passenger Comfort',icon:'💺',desc:'+10% fares per level',base:2200},
 {id:'hornU',name:'Air Horn',icon:'📯',desc:'Louder horn, +style',base:900}];
var MISSIONS=[
 {id:'m1',name:'First Trip',desc:'Complete any route',goal:1,key:'trips',reward:3000},
 {id:'m2',name:'Station Master',desc:'Make 10 station stops',goal:10,key:'stops',reward:4000},
 {id:'m3',name:'Speed Demon',desc:'Reach 100 km/h',goal:100,key:'topSpeed',reward:5000},
 {id:'m4',name:'People Mover',desc:'Carry 2,000 passengers',goal:2000,key:'passengers',reward:8000},
 {id:'m5',name:'Rich Driver',desc:'Earn ৳50,000 total',goal:50000,key:'earned',reward:15000},
 {id:'m6',name:'Perfect Parker',desc:'5 perfect platform stops',goal:5,key:'perfect',reward:10000}];
var SAVE_KEY='train-simulator-bd-save-v1',BACKUP_KEY=SAVE_KEY+'-backup';
function defaults(){return{taka:1500,route:'ctg',train:'local',owned:['local'],up:{engine:0,brake:0,comfort:0,hornU:0},missionsDone:[],stats:{trips:0,stops:0,passengers:0,earned:0,perfect:0,topSpeed:0,km:0,playSeconds:0},graphics:'high',time:'day',driverName:''};}
var S=defaults();
function progressed(s){return s&&s.stats&&(s.stats.trips>0||s.stats.earned>0||s.taka>1500||(s.owned&&s.owned.length>1));}
function sanitize(s){var d=defaults();if(!s||typeof s!=='object')return d;
 d.taka=Math.max(0,+s.taka||0);if(ROUTES.some(function(r){return r.id===s.route;}))d.route=s.route;
 if(Array.isArray(s.owned))d.owned=s.owned.filter(function(id){return TRAINS.some(function(t){return t.id===id;});});
 if(!d.owned.length)d.owned=['local'];d.train=d.owned.indexOf(s.train)>=0?s.train:d.owned[0];
 if(s.up)UPGRADES.forEach(function(u){d.up[u.id]=Math.min(5,Math.max(0,+s.up[u.id]||0));});
 if(Array.isArray(s.missionsDone))d.missionsDone=s.missionsDone.filter(function(id){return MISSIONS.some(function(m){return m.id===id;});});
 if(s.stats)Object.keys(d.stats).forEach(function(k){d.stats[k]=Math.max(0,+s.stats[k]||0);});
 if(s.graphics==='balanced')d.graphics='balanced';if(['day','sunset','night','rain','fog'].indexOf(s.time)>=0)d.time=s.time;
 d.driverName=String(s.driverName||'').slice(0,24);return d;}
function load(){try{var raw=localStorage.getItem(SAVE_KEY),main=raw?sanitize(JSON.parse(raw)):null;
 if(!progressed(main)){var b=localStorage.getItem(BACKUP_KEY);if(b){var bak=sanitize(JSON.parse(b));if(progressed(bak)){S=bak;return;}}}
 if(main)S=main;}catch(e){try{localStorage.setItem(SAVE_KEY+'-corrupt',localStorage.getItem(SAVE_KEY)||'');var b2=localStorage.getItem(BACKUP_KEY);if(b2)S=sanitize(JSON.parse(b2));}catch(_){}}}
function save(){try{var cur=localStorage.getItem(SAVE_KEY);
 if(cur&&progressed(sanitize(JSON.parse(cur)))&&!progressed(S))return; // never overwrite progress with fresh
 localStorage.setItem(SAVE_KEY,JSON.stringify(S));
 if(progressed(S))localStorage.setItem(BACKUP_KEY,JSON.stringify(S));}catch(e){}}
load();
/* ---- trip state ---- */
var route=ROUTES.filter(function(r){return r.id===S.route;})[0]||ROUTES[0];
var train=TRAINS.filter(function(t){return t.id===S.train;})[0]||TRAINS[0];
var trip=null,tripSeq=0,cams=['orbit','chase','cab','passenger'],camIdx=0,paused=false,menuOpen=true,soundOn=true;
function fmt(n){return Math.round(n).toLocaleString('en-IN');}
function toast(msg,ms){var t=$('toast');t.textContent=msg;t.hidden=false;clearTimeout(t._h);t._h=setTimeout(function(){t.hidden=true;},ms||2600);}
function objective(msg){var o=$('objective');o.textContent=msg||'';o.hidden=!msg;}
function newTrip(){tripSeq++;
 route=ROUTES.filter(function(r){return r.id===S.route;})[0]||ROUTES[0];
 train=TRAINS.filter(function(t){return t.id===S.train;})[0]||TRAINS[0];
 trip={idx:0,dist:route.stations[1][1],speed:0,thr:0,brake:3,doors:false,passengers:90+Math.floor(Math.random()*60),earned:0,clock:10*60+39,limit:route.id==='metro'?70:80,signal:'green',derail:0,stoppedAt:true,phase:'openDoors',atFinal:false,boardElapsed:0,boardDur:6,alightTotal:0,boardTotal:0,boardDone:0,alightDone:0,boardInDone:0,pendingFare:0,pendingPerfect:false};
 prepareBoarding(true);
 camIdx=0;syncScene();renderHUD();
}
function prepareBoarding(atOrigin){
 /* Counts are decided when the train stops, so the player sees the
    waiting passengers before opening the doors. */
 trip.boardElapsed=0;trip.boardDone=0;trip.alightDone=0;trip.boardInDone=0;
 if(atOrigin){trip.alightTotal=0;trip.boardTotal=26+Math.floor(Math.random()*24);}
 else if(trip.atFinal){trip.alightTotal=trip.passengers;trip.boardTotal=0;}
 else{trip.boardTotal=40+Math.floor(Math.random()*70);
  trip.alightTotal=Math.min(trip.passengers-20,Math.floor(trip.boardTotal*.6));}
 trip.boardDur=Math.max(5,Math.min(9,(trip.alightTotal+trip.boardTotal)/16));
 syncBoarding();
}
function syncBoarding(){
 if(!window.Train3D||!trip)return;
 Train3D.setDoors(trip.doors);
 Train3D.setBoarding({phase:trip.phase,key:tripSeq+':'+route.id+':'+trip.idx+':'+route.stations[trip.idx][0],
  done:Math.floor(trip.boardDone),total:trip.alightTotal+trip.boardTotal,
  alightDone:Math.floor(trip.alightDone),alightTotal:trip.alightTotal,
  boardDone:Math.floor(trip.boardInDone),boardTotal:trip.boardTotal});
}
function sceneDist(){
 /* While stopped at a station the NEXT segment is still ahead in full,
    so the next platform stays far away and the current one alongside. */
 if(!trip)return 1100;
 if(trip.phase==='openDoors'||trip.phase==='boarding'||trip.phase==='closeDoors')
  return trip.atFinal?1100:route.stations[trip.idx+1][1];
 return Math.max(0,trip.dist);
}
function zoneArgs(){
 /* route + segment + progress + at-station drives the landscape:
    every destination (and every leg of it) looks different. */
 if(!trip)return[route.id,0,0,true];
 var segLen=route.stations[Math.min(trip.idx+1,route.stations.length-1)][1]||1100;
 var atStation=trip.phase==='openDoors'||trip.phase==='boarding'||trip.phase==='closeDoors';
 var progress=atStation?0:Math.max(0,Math.min(1,1-trip.dist/segLen));
 return[route.id,trip.idx,progress,atStation];}
function zoneText(){
 var a=zoneArgs();
 if(window.Train3D&&Train3D.zoneLabel)
  return Train3D.zoneLabel(a[0],a[1],a[2],a[3],route.stations[trip?trip.idx:0][0]);
 return route.scenery;}
function syncMenu(){document.body.classList.toggle('menuOpen',menuOpen);if(window.Train3D&&Train3D.setMenu)Train3D.setMenu(menuOpen);}
function syncScene(){syncMenu();if(!window.Train3D)return;Train3D.setTrainColor(train.color);Train3D.setCam(cams[camIdx]);
 Train3D.setTime(S.time);Train3D.setQuality(S.graphics);
 var nxt=route.stations[Math.min(trip?trip.idx+1:1,route.stations.length-1)];
 var za=zoneArgs();
 Train3D.setNext(sceneDist(),nxt[0],route.scenery,route.stations[trip?trip.idx:0][0],za[0],za[1],za[2],za[3]);
 Train3D.setSignal(0x22e05e);syncBoarding();}
function guidance(){
 if(!trip)return;var nxt=route.stations[Math.min(trip.idx+1,route.stations.length-1)];
 var total=trip.alightTotal+trip.boardTotal,done=Math.floor(trip.boardDone);
 var bar=$('boardBar');
 if(trip.phase==='openDoors')objective('🚪 OPEN DOORS now — '+total+' passengers '+(trip.atFinal?'leaving':'waiting'));
 else if(trip.phase==='boarding')objective('🚶 Boarding… '+done+'/'+total+' · '+Math.floor(trip.alightDone)+' leaving · '+Math.floor(trip.boardInDone)+' entering');
 else if(trip.phase==='closeDoors')objective('✅ Boarding complete — CLOSE DOORS');
 else if(trip.phase==='depart')objective('🟢 Release brake, throttle up! → '+nxt[0]);
 else if(trip.phase==='complete')objective('🏁 Route complete!');
 else if(trip.dist<=350)objective('🛑 STOP at platform marker · '+Math.max(0,Math.round(trip.dist))+' m — brake now');
 else objective('');
 bar.hidden=!(trip.phase==='boarding'||trip.phase==='closeDoors');
 if(!bar.hidden){var pct=total?Math.min(100,done/total*100):100;
  $('boardFill').style.width=pct+'%';
  $('boardText').textContent='🚶 '+done+' / '+total+' passengers';}
}
function renderHUD(){
 if(!trip)return;var nxt=route.stations[Math.min(trip.idx+1,route.stations.length-1)];
 $('routeName').textContent=route.name.toUpperCase();
 $('nextStop').textContent='Next: '+nxt[0]+' · '+(sceneDist()>=1000?(sceneDist()/1000).toFixed(1)+' km':Math.max(0,Math.round(sceneDist()))+' m');
 $('stopInfo').textContent='Stop '+(trip.idx+1)+'/'+(route.stations.length-1)+' · '+zoneText();
 $('dots').innerHTML=route.stations.map(function(_,i){return '<i class="'+(i<trip.idx?'done':i===trip.idx?'now':'')+'"></i>';}).join('');
 var hh=Math.floor(trip.clock/60)%24,mm=Math.floor(trip.clock%60);
 $('clock').textContent=hh+':'+String(mm).padStart(2,'0');
 $('sched').textContent='next '+((hh+ (mm>40?1:0))%24)+':'+String((mm+45)%60).padStart(2,'0');
 $('earnInfo').textContent='৳'+fmt(trip.earned)+' earned · '+trip.passengers+' pax';
 var w={day:'☀️ Day · Clear',sunset:'🌇 Sunset',night:'🌙 Night',rain:'🌧️ Monsoon rain',fog:'🌫️ Fog'}[S.time];
 $('weatherInfo').textContent=w+' · ৳'+fmt(S.taka);
 $('limit').innerHTML='LIMIT <b>'+trip.limit+'</b> km/h';
 var sig=$('signal').children;for(var i=0;i<3;i++)sig[i].className='';
 sig[trip.signal==='red'?0:trip.signal==='yellow'?1:2].className='on';
 $('speed').textContent=Math.round(trip.speed);
 $('needle').style.transform='rotate('+(-120+Math.min(1,trip.speed/140)*240)+'deg)';
 $('camName').textContent={chase:'CHASE',cab:'CAB',orbit:'ORBIT',passenger:'PASS'}[cams[camIdx]];
 var db=$('doorBtn'),locked=trip.speed>1||trip.phase==='driving';
 db.innerHTML=locked?'DOORS<br>LOCKED':(trip.doors?'CLOSE<br>DOORS':'OPEN<br>DOORS');
 db.classList.toggle('locked',locked);
 db.classList.toggle('pulse',trip.phase==='openDoors'||trip.phase==='closeDoors');
 db.classList.toggle('waiting',trip.phase==='boarding');
 guidance();
 setLever('brakeLever',trip.brake);setLever('thrLever',trip.thr);
 $('menuStats').innerHTML='<span>💰 ৳'+fmt(S.taka)+'</span><span>🚆 '+train.name+'</span><span>🗺️ '+route.name+'</span><span>🏆 '+S.stats.trips+' trips</span>';
}
function setLever(id,val){var el=$(id),track=el.querySelector('.track'),knob=el.querySelector('.knob'),fill=el.querySelector('.fill');
 var pct=val/8,h=track.clientHeight||168;knob.textContent=val;knob.style.bottom=(4+pct*(h-50))+'px';fill.style.height=(pct*(h-14))+'px';}
/* ---- audio: horn + chime (synthesized, offline) ---- */
var AC=null;function audio(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC;}
function horn(){if(!soundOn){if(navigator.vibrate)navigator.vibrate(40);return;}var ac=audio();if(!ac)return;var t=ac.currentTime,gain=.16+S.up.hornU*.03;
 [311,370].forEach(function(f){var o=ac.createOscillator(),g=ac.createGain();o.type='sawtooth';o.frequency.value=f;
  var fl=ac.createBiquadFilter();fl.type='lowpass';fl.frequency.value=900;o.connect(fl);fl.connect(g);g.connect(ac.destination);
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(gain,t+.06);g.gain.setValueAtTime(gain,t+.75);g.gain.linearRampToValueAtTime(0,t+1.05);o.start(t);o.stop(t+1.1);});
 if(navigator.vibrate)navigator.vibrate(60);}
function whistle(){if(!soundOn)return;var ac=audio();if(!ac)return;var t=ac.currentTime;
 [0,.28].forEach(function(off){var o=ac.createOscillator(),g=ac.createGain();
  o.type='sine';o.frequency.setValueAtTime(2093,t+off);o.frequency.linearRampToValueAtTime(2349,t+off+.16);
  o.connect(g);g.connect(ac.destination);
  g.gain.setValueAtTime(0,t+off);g.gain.linearRampToValueAtTime(.12,t+off+.03);
  g.gain.setValueAtTime(.12,t+off+.15);g.gain.linearRampToValueAtTime(0,t+off+.2);
  o.start(t+off);o.stop(t+off+.22);});
 if(navigator.vibrate)navigator.vibrate([40,60,40]);}
function chime(ok){if(!soundOn)return;var ac=audio();if(!ac)return;var t=ac.currentTime;[ok?784:392,ok?1046:330].forEach(function(f,i){var o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=f;o.connect(g);g.connect(ac.destination);g.gain.setValueAtTime(.14,t+i*.16);g.gain.exponentialRampToValueAtTime(.001,t+i*.16+.5);o.start(t+i*.16);o.stop(t+i*.16+.55);});}
/* ---- physics loop ---- */
var lastTs=0,saveTick=0;
function tick(ts){requestAnimationFrame(tick);var dt=Math.min(.05,(ts-lastTs)/1000||.016);lastTs=ts;
 if(!trip||paused||menuOpen)return;
 var power=train.power*(1+S.up.engine*.12),brakeP=1+S.up.brake*.15;
 if(trip.doors||trip.phase==='openDoors'||trip.phase==='boarding'||trip.phase==='closeDoors'||trip.phase==='complete'){trip.thr=0;trip.speed=0;}
 if(trip.phase==='boarding'){
  trip.boardElapsed+=dt;var bf=Math.min(1,trip.boardElapsed/trip.boardDur);
  /* alighting first, boarding overlaps, both clearly counted */
  trip.alightDone=trip.alightTotal*Math.min(1,bf/.6);
  trip.boardInDone=trip.boardTotal*Math.max(0,Math.min(1,(bf-.1)/.9));
  trip.boardDone=trip.alightDone+trip.boardInDone;
  syncBoarding();
  if(bf>=1)finishBoarding();
 }
 var accel=trip.thr*1.55*power-trip.brake*2.6*brakeP-(trip.speed>0?.35+trip.speed*.012:0);
 trip.speed=Math.max(0,Math.min(train.top,trip.speed+accel*dt*3.2));
 if(trip.brake>=6&&trip.speed<2)trip.speed=0;
 if(trip.phase==='depart'&&trip.speed>1){trip.phase='driving';syncBoarding();}
 var move=trip.speed/3.6*dt;trip.dist-=move;S.stats.km+=move/1000;trip.clock+=dt*1.4;
 if(trip.speed>S.stats.topSpeed)S.stats.topSpeed=Math.round(trip.speed);
 // limit zones + signals
 trip.limit=sceneDist()<350?40:(route.id==='metro'?70:80);
 trip.signal=(trip.phase==='driving'&&trip.dist<220)?'yellow':'green';
 if(window.Train3D){Train3D.setSpeed(trip.speed);var za2=zoneArgs();
  Train3D.setNext(sceneDist(),route.stations[Math.min(trip.idx+1,route.stations.length-1)][0],route.scenery,route.stations[trip.idx][0],za2[0],za2[1],za2[2],za2[3]);
  Train3D.setSignal(trip.signal==='yellow'?0xffb52e:0x22e05e);}
 if(trip.speed>trip.limit+18){trip.derail+=dt;if(trip.derail>2.5){trip.derail=0;trip.speed=Math.max(0,trip.speed-35);trip.earned=Math.max(0,trip.earned-400);toast('⚠️ Overspeed! Emergency brake −৳400');chime(false);}}
 else trip.derail=Math.max(0,trip.derail-dt);
 // station arrival: stopped in the platform zone -> prompt to open doors
 if(trip.phase==='driving'&&trip.dist<=60&&trip.dist>=-40&&trip.speed===0){arrive();}
 if(trip.phase==='driving'&&trip.dist<-260){trip.dist=60;toast('🛑 You passed the station! Brake and stop in the platform zone.');trip.speed=Math.min(trip.speed,20);}
 if(trip.phase==='driving'&&trip.dist<=260&&trip.dist>60&&trip.speed>45&&!trip._warned){trip._warned=true;toast('🟡 Station ahead — brake now!');}
 saveTick+=dt;if(saveTick>8){saveTick=0;save();} /* playSeconds ticked in admin.js */
 renderHUD();
}
function arrive(){
 /* Stopped at the platform marker. Doors stay CLOSED until the player
    presses OPEN DOORS — passengers are already waiting on the platform. */
 trip.stoppedAt=true;trip.thr=0;trip.brake=Math.max(trip.brake,3);
 trip.idx=Math.min(trip.idx+1,route.stations.length-1);
 trip.atFinal=trip.idx>=route.stations.length-1;
 trip.pendingPerfect=Math.abs(trip.dist-25)<35;
 trip.phase='openDoors';
 prepareBoarding(false);
 chime(true);
 toast((trip.pendingPerfect?'🎯 Perfect stop! ':'✅ Stopped at ')+route.stations[trip.idx][0]+' — now OPEN DOORS',3600);
 syncScene();renderHUD();
}
function openDoors(){
 trip.doors=true;trip.thr=0;trip.phase='boarding';trip.boardElapsed=0;
 whistle();syncBoarding();renderHUD();
 toast('🚪 Doors opening — watch passengers '+(trip.alightTotal?'leaving and ':'')+'entering',2600);
}
function finishBoarding(){
 trip.boardDone=trip.alightTotal+trip.boardTotal;
 trip.alightDone=trip.alightTotal;trip.boardInDone=trip.boardTotal;
 var board=trip.boardTotal;
 trip.passengers=Math.max(0,trip.passengers-trip.alightTotal+board);
 var fare=trip.atFinal?0:Math.round(board*(14+Math.random()*10)*(1+S.up.comfort*.1));
 trip.pendingFare=fare;trip.earned+=fare;S.taka+=fare;S.stats.earned+=fare;
 if(trip.idx>0){S.stats.stops++;if(trip.pendingPerfect)S.stats.perfect++;}
 S.stats.passengers+=board;
 trip.phase='closeDoors';
 whistle();checkMissions();save();syncBoarding();renderHUD();
 toast('✅ Boarding complete'+(fare?' · +৳'+fmt(fare):'')+' — guard whistle: CLOSE DOORS',3600);
}
function closeDoors(){
 trip.doors=false;whistle();
 if(trip.atFinal){
  trip.phase='complete';S.stats.trips++;
  var bonus=Math.round(1500+trip.earned*.15);S.taka+=bonus;S.stats.earned+=bonus;
  toast('🏁 '+route.name+' complete! Bonus ৳'+fmt(bonus),4200);
  checkMissions();save();syncBoarding();renderHUD();
  setTimeout(function(){if(!menuOpen)newTrip();},3000);return;
 }
 /* advance to the next segment only now that doors are closed */
 trip.dist=route.stations[trip.idx+1][1];trip.stoppedAt=false;trip._warned=false;
 trip.phase='depart';
 syncScene();renderHUD();
}
function checkMissions(){MISSIONS.forEach(function(m){if(S.missionsDone.indexOf(m.id)<0&&S.stats[m.key]>=m.goal){
 S.missionsDone.push(m.id);S.taka+=m.reward;setTimeout(function(){toast('🎯 Mission complete: '+m.name+' +৳'+fmt(m.reward),4000);chime(true);},600);}});}
/* ---- panels ---- */
function openSheet(title,html){$('sheetTitle').textContent=title;$('sheetBody').innerHTML=html;$('sheet').hidden=false;}
function closeSheet(){$('sheet').hidden=true;}
function panel(kind){
 if(kind==='routes'){openSheet('🗺️ Routes',ROUTES.map(function(r){return '<button class="item'+(r.id===S.route?' sel':'')+'" data-route="'+r.id+'"><span class="ic">'+r.icon+'</span><div><b>'+r.name+'</b><small>'+r.desc+'<br>'+r.stations.map(function(s){return s[0];}).join(' → ')+'</small></div><span class="act">'+(r.id===S.route?'Selected':'Drive')+'</span></button>';}).join(''));}
 else if(kind==='trains'){openSheet('🚆 Trains · ৳'+fmt(S.taka),TRAINS.map(function(t){var owned=S.owned.indexOf(t.id)>=0;
   return '<div class="item'+(t.id===S.train?' sel':'')+'"><span class="ic">'+t.icon+'</span><div><b>'+t.name+'</b><small>'+t.desc+'</small></div><button class="act" data-train="'+t.id+'" '+(!owned&&S.taka<t.price?'disabled':'')+'>'+(t.id===S.train?'Driving':owned?'Select':'৳'+fmt(t.price))+'</button></div>';}).join('')+
  '<b style="display:block;margin:12px 2px 8px">⬆️ Upgrades</b>'+UPGRADES.map(function(u){var lv=S.up[u.id],cost=Math.round(u.base*Math.pow(1.8,lv));
   return '<div class="item"><span class="ic">'+u.icon+'</span><div><b>'+u.name+' Lv.'+lv+'/5</b><small>'+u.desc+'</small></div><button class="act" data-up="'+u.id+'" '+(lv>=5||S.taka<cost?'disabled':'')+'>'+(lv>=5?'MAX':'৳'+fmt(cost))+'</button></div>';}).join(''));}
 else if(kind==='missions'){openSheet('🎯 Missions',MISSIONS.map(function(m){var done=S.missionsDone.indexOf(m.id)>=0,cur=Math.min(S.stats[m.key],m.goal);
   return '<div class="item'+(done?' sel':'')+'"><span class="ic">'+(done?'✅':'🎯')+'</span><div><b>'+m.name+'</b><small>'+m.desc+' · '+fmt(cur)+'/'+fmt(m.goal)+'</small></div><span class="act">'+(done?'Done':'৳'+fmt(m.reward))+'</span></div>';}).join(''));}
 else{var mins=Math.floor(S.stats.playSeconds/60);
  openSheet('📊 Career Dashboard','<div class="statGrid">'+
  [['৳'+fmt(S.taka),'Taka'],[S.stats.trips,'Routes completed'],[S.stats.stops,'Station stops'],[fmt(S.stats.passengers),'Passengers carried'],
   ['৳'+fmt(S.stats.earned),'Total earned'],[S.stats.perfect,'Perfect stops'],[S.stats.topSpeed+' km/h','Top speed'],[S.stats.km.toFixed(1)+' km','Distance driven'],
   [mins+' min','Playing time'],[S.owned.length+'/'+TRAINS.length,'Trains owned'],[S.missionsDone.length+'/'+MISSIONS.length,'Missions done'],[(window.Train3D&&Train3D.state.fps)||'—','FPS']]
   .map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>'+
  '<div class="item" style="margin-top:10px"><span class="ic">👨‍✈️</span><div><b>Driver name</b><small>Shown on your career card</small></div><input id="driverName" maxlength="24" value="'+S.driverName.replace(/"/g,'&quot;')+'" placeholder="Your name" style="width:130px;padding:10px;border-radius:10px;border:1px solid #ffffff44;background:#0a3a2a;color:#fff"></div>');}
}
function throttleBlocked(){
 if(!trip)return true;
 if(trip.phase==='openDoors'){toast('🚪 OPEN DOORS first — passengers are waiting!');return true;}
 if(trip.phase==='boarding'){toast('🚶 Wait — boarding '+Math.floor(trip.boardDone)+'/'+(trip.alightTotal+trip.boardTotal));return true;}
 if(trip.phase==='closeDoors'||trip.doors){toast('🚪 CLOSE DOORS first!');return true;}
 if(trip.phase==='complete'){toast('🏁 Route complete');return true;}
 return false;
}
/* ---- events ---- */
document.addEventListener('click',function(e){
 var p=e.target.closest('[data-panel]');if(p){panel(p.dataset.panel);return;}
 var r=e.target.closest('[data-route]');if(r){S.route=r.dataset.route;save();closeSheet();menuOpen=false;$('menu').hidden=true;syncMenu();newTrip();toast('🗺️ '+route.name);return;}
 var t=e.target.closest('[data-train]');if(t){var tr=TRAINS.filter(function(x){return x.id===t.dataset.train;})[0];
  if(S.owned.indexOf(tr.id)<0){if(S.taka<tr.price)return;S.taka-=tr.price;S.owned.push(tr.id);toast('🎉 Unlocked '+tr.name+'!');}
  S.train=tr.id;train=tr;save();syncScene();panel('trains');renderHUD();return;}
 var u=e.target.closest('[data-up]');if(u){var up=UPGRADES.filter(function(x){return x.id===u.dataset.up;})[0],lv=S.up[up.id],cost=Math.round(up.base*Math.pow(1.8,lv));
  if(lv>=5||S.taka<cost)return;S.taka-=cost;S.up[up.id]++;save();panel('trains');toast('⬆️ '+up.name+' Lv.'+S.up[up.id]);return;}
 var a=e.target.closest('[data-act]');if(a&&trip){var act=a.dataset.act;
  if(act==='thrUp'&&!throttleBlocked())trip.thr=Math.min(8,trip.thr+1);if(act==='thrDown')trip.thr=Math.max(0,trip.thr-1);
  if(act==='brakeUp')trip.brake=Math.min(8,trip.brake+1);if(act==='brakeDown')trip.brake=Math.max(0,trip.brake-1);
  renderHUD();return;}
});
$('sheetClose').onclick=closeSheet;
$('playBtn').onclick=function(){audio();paused=false;$('pauseBtn').textContent='❚❚';menuOpen=false;$('menu').hidden=true;syncMenu();if(!trip)newTrip();else renderHUD();};
$('startBtn').onclick=function(){closeSheet();menuOpen=false;$('menu').hidden=true;syncMenu();if(!trip||trip.phase==='complete')newTrip();};
$('hornBtn').onclick=horn;
$('doorBtn').onclick=function(){if(!trip)return;
 if(trip.speed>1){toast('⚠️ Stop the train first — doors cannot open while moving!');return;}
 if(trip.phase==='openDoors')openDoors();
 else if(trip.phase==='boarding')toast('🚶 Wait — boarding '+Math.floor(trip.boardDone)+'/'+(trip.alightTotal+trip.boardTotal)+' · doors close when done');
 else if(trip.phase==='closeDoors')closeDoors();
 else if(trip.phase==='depart'){trip.doors=true;trip.phase='closeDoors';syncBoarding();renderHUD();}
 else if(trip.phase==='driving')toast('🛑 Stop at the platform marker first — doors only open at a station ('+Math.max(0,Math.round(trip.dist))+' m to go)');
 else toast('🏁 Route complete');};
$('camBtn').onclick=function(){camIdx=(camIdx+1)%cams.length;if(window.Train3D)Train3D.setCam(cams[camIdx]);renderHUD();toast('📷 Camera: '+cams[camIdx].toUpperCase());};
$('musicBtn').onclick=function(){soundOn=!soundOn;this.classList.toggle('off',!soundOn);this.textContent=soundOn?'♪':'♪';toast(soundOn?'♪ Sound on':'♪ Sound off');if(soundOn)audio();};
$('pauseBtn').onclick=function(){paused=!paused;this.textContent=paused?'▶':'❚❚';toast(paused?'⏸ Paused':'▶ Resumed');if(window.Train3D)Train3D.setSpeed(paused?0:(trip?trip.speed:0));};
$('gfxSel').value=S.graphics;$('timeSel').value=S.time;
$('gfxSel').onchange=function(){S.graphics=this.value;save();if(window.Train3D)Train3D.setQuality(S.graphics);};
$('timeSel').onchange=function(){S.time=this.value;save();if(window.Train3D)Train3D.setTime(S.time);renderHUD();};
document.addEventListener('change',function(e){if(e.target.id==='driverName'){S.driverName=e.target.value.trim().slice(0,24);save();toast('👨‍✈️ Driver: '+(S.driverName||'—'));}});
/* lever drag (multi-touch friendly) */
[['brakeLever','brake'],['thrLever','thr']].forEach(function(pair){
 var el=$(pair[0]).querySelector('.track');
 function setFromEvent(e){if(!trip)return;var r=el.getBoundingClientRect(),pct=1-(e.clientY-r.top)/r.height;
  var val=Math.max(0,Math.min(8,Math.round(pct*8)));
  if(pair[1]==='thr'&&val>trip.thr&&throttleBlocked())return;
  trip[pair[1]]=val;renderHUD();}
 el.addEventListener('pointerdown',function(e){el.setPointerCapture(e.pointerId);setFromEvent(e);
  var mv=function(ev){setFromEvent(ev);};el.addEventListener('pointermove',mv);
  el.addEventListener('pointerup',function(){el.removeEventListener('pointermove',mv);},{once:true});});
});
document.addEventListener('keydown',function(e){if(!trip)return;
 if(e.key==='ArrowUp'&&!throttleBlocked())trip.thr=Math.min(8,trip.thr+1);
 if(e.key==='ArrowDown')trip.thr=Math.max(0,trip.thr-1);
 if(e.key==='ArrowRight')trip.brake=Math.min(8,trip.brake+1);
 if(e.key==='ArrowLeft')trip.brake=Math.max(0,trip.brake-1);
 if(e.key==='h'||e.key==='H')horn();if(e.key==='c'||e.key==='C')$('camBtn').click();
 if(e.key===' '){e.preventDefault();$('doorBtn').click();}renderHUD();});
document.addEventListener('visibilitychange',function(){if(document.hidden)save();});
window.addEventListener('pagehide',save);
/* boot */
newTrip();menuOpen=true;syncMenu();
var booting3D=false;
function boot3D(){if(booting3D||!window.Train3D)return;booting3D=true;var fb=$('fallback');fb.hidden=false;fb.textContent='🚆 3D loading…';
 Train3D.init($('gl')).then(function(){syncScene();fb.hidden=true;booting3D=false;})
 .catch(function(e){booting3D=false;fb.hidden=false;fb.textContent='⚠️ 3D could not load ('+String(e&&e.message||e)+'). Tap here to retry — game still works below.';});}
$('fallback').addEventListener('click',boot3D);
window.addEventListener('online',function(){if(window.Train3D&&!Train3D.state.active)boot3D();});
boot3D();
requestAnimationFrame(tick);
