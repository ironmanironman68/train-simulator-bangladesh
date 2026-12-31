/* Train Simulator Bangladesh — Three.js scene. window.Train3D */
(function(){
'use strict';
var CDNS=['https://cdnjs.cloudflare.com/ajax/libs/three.js/0.158.0/three.min.js','https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.min.js','https://unpkg.com/three@0.158.0/build/three.min.js'];
var state={ready:false,active:false,cam:'chase',speed:0,distNext:1100,station:'Narsingdi',scenery:'city',time:'day',trainColor:0x0a7a43,doorsOpen:true,orbitYaw:.6,orbitPitch:.32};
var renderer,scene,camera,sun,hemi,train,coaches=[],sleepers=[],props=[],platform,rain,skyMat,headlight,clockT=0,lastT=0,frames=0,fpsT=0,quality='high',pixelCap=2;
function scriptTimeout(src,ms){return new Promise(function(res,rej){var s=document.createElement('script'),done=false,t=setTimeout(function(){if(!done){done=true;s.remove();rej(new Error('timeout '+src));}},ms);s.src=src;s.onload=function(){if(!done){done=true;clearTimeout(t);window.THREE?res():rej(new Error('no THREE '+src));}};s.onerror=function(){if(!done){done=true;clearTimeout(t);rej(new Error('load '+src));}};document.head.appendChild(s);});}
function loadLocalThree(){var parts=[];for(var i=1;i<=8;i++)parts.push('js/three.'+i+'.txt?v=3');
 return Promise.all(parts.map(function(u){return fetch(u).then(function(r){if(!r.ok)throw new Error(u+' '+r.status);return r.text();});}))
 .then(function(chunks){return scriptTimeout(URL.createObjectURL(new Blob([chunks.join('')],{type:'text/javascript'})),15000);});}
function loadThree(){if(window.THREE)return Promise.resolve();
 var chain=loadLocalThree().catch(function(e){state.loadError=String(e&&e.message||e);throw e;});
 CDNS.forEach(function(u){chain=chain.catch(function(){return scriptTimeout(u,6000);});});
 // one full retry cycle (slow 4G / SW warming)
 chain=chain.catch(function(){return loadLocalThree();});
 CDNS.forEach(function(u){chain=chain.catch(function(){return scriptTimeout(u,8000);});});
 return chain;}
function tex(w,h,fn){var c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
function noiseTex(base,spots){return tex(256,256,function(g,w,h){g.fillStyle=base;g.fillRect(0,0,w,h);for(var i=0;i<2600;i++){g.fillStyle=spots[i%spots.length];g.globalAlpha=.12+Math.random()*.25;g.fillRect(Math.random()*w,Math.random()*h,2+Math.random()*5,2+Math.random()*5);}g.globalAlpha=1;});}
function signTex(main,sub){return tex(1024,192,function(g,w,h){g.fillStyle='#075c39';g.fillRect(0,0,w,h);g.strokeStyle='#ffd76a';g.lineWidth=10;g.strokeRect(8,8,w-16,h-16);g.fillStyle='#fff';g.textAlign='center';g.font='bold 74px system-ui';g.fillText(main,w/2,88);g.font='600 44px system-ui';g.fillStyle='#ffd76a';g.fillText(sub,w/2,152);});}
function mat(c,r,m){return new THREE.MeshStandardMaterial({color:c,roughness:r==null?.75:r,metalness:m||0});}
function box(parent,w,h,d,x,y,z,m){var o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
function cyl(parent,rt,rb,h,x,y,z,m,seg){var o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||14),m);o.position.set(x,y,z);o.castShadow=true;parent.add(o);return o;}
function buildTrain(color){
 var g=new THREE.Group();var bodyM=mat(color,.38,.25),cream=mat(0xf2ead2,.5,.1),dark=mat(0x14181c,.6,.4),glass=new THREE.MeshStandardMaterial({color:0x9fd4e8,roughness:.08,metalness:.7,transparent:true,opacity:.92}),red=mat(0xd92c22,.45,.15);
 // locomotive (front at z=-9 facing -z)
 var loco=new THREE.Group();
 box(loco,2.9,2.5,7,0,2.05,-4,bodyM);box(loco,2.94,.75,7.02,0,1.15,-4,cream);box(loco,2.94,.34,7.02,0,2.95,-4,red);
 var nose=box(loco,2.7,1.5,1.6,0,1.55,-8.1,bodyM);nose.rotation.x=.12;
 box(loco,2.3,1.05,.12,0,2.75,-7.55,glass);box(loco,.1,1.05,.14,0,2.75,-7.56,dark); // windshield + slim centre only
 box(loco,2.5,.5,5.6,0,3.55,-3.8,mat(0x2b3438,.55,.3)); // roof
 cyl(loco,.32,.38,.7,-.8,4.05,-2.2,dark);cyl(loco,.32,.38,.7,.8,4.05,-2.2,dark); // exhausts
 [-1.48,1.48].forEach(function(x){for(var i=0;i<4;i++)box(loco,.06,.85,1.05,x,2.45,-6.2+i*1.55,glass);box(loco,.06,1.7,.8,x,1.85,-.9,dark);});
 [-0.95,0.95].forEach(function(x){var hl=cyl(loco,.17,.17,.12,x,1.75,-8.92,mat(0xfff2b0,.2,.1));hl.rotation.x=Math.PI/2;});
 box(loco,3.0,.45,.5,0,.62,-8.8,dark);g.add(loco);
 coaches=[loco];
 for(var c=0;c<4;c++){var car=new THREE.Group(),z=3.4+c*8.4;
  box(car,2.9,2.45,7.8,0,2.0,z,bodyM);box(car,2.94,.8,7.84,0,1.1,z,cream);box(car,2.94,.3,7.84,0,2.92,z,red);
  var roof=cyl(car,1.48,1.48,7.8,0,3.22,z,mat(0x39434a,.5,.35),18);roof.rotation.x=Math.PI/2;roof.scale.y=1;roof.scale.x=1;
  [-1.48,1.48].forEach(function(x){for(var i=0;i<6;i++){box(car,.06,.9,.92,x,2.42,z-3+i*1.18,glass);}box(car,.06,1.85,.85,x,1.8,z-3.45,dark);box(car,.06,1.85,.85,x,1.8,z+3.45,dark);});
  box(car,1.7,.35,2.2,0,3.85,z,mat(0x9aa4aa,.5,.4));g.add(car);coaches.push(car);}
 // bogies + wheels
 coaches.forEach(function(car,ci){var baseZ=ci===0?-4:3.4+(ci-1)*8.4;[-2.4,2.4].forEach(function(dz){box(car,2.2,.5,2.4,0,.55,baseZ+dz,dark);[-1.05,1.05].forEach(function(x){[-.75,.75].forEach(function(wz){var w=cyl(car,.42,.42,.18,x,.42,baseZ+dz+wz,mat(0x22282e,.35,.8),20);w.rotation.z=Math.PI/2;w.userData.wheel=true;});});});});
 return g;
}
function buildPlatform(name){
 var g=new THREE.Group();var conc=new THREE.MeshStandardMaterial({map:noiseTex('#9aa0a2',['#7c8284','#c2c7c8','#6d7375']),roughness:.95});
 box(g,7,.95,90,6.4,.47,0,conc);box(g,7.1,.1,90,6.4,.98,0,mat(0xb9beba,.9));box(g,.45,.06,90,3.25,1.05,0,mat(0xffd76a,.8)); // platform + edge line
 var roofM=new THREE.MeshStandardMaterial({map:noiseTex('#7d8b90',['#5f6d72','#a8b4b8']),roughness:.6,metalness:.45});
 var roof=box(g,8.4,.18,64,6.6,5.6,0,roofM);roof.rotation.z=.045;
 for(var i=0;i<9;i++){var z=-28+i*7;cyl(g,.13,.15,4.7,3.6,3.3,z,mat(0x14532d,.5,.5));cyl(g,.13,.15,4.7,9.4,3.3,z,mat(0x14532d,.5,.5));
  box(g,2.2,.12,.55,7.6,1.55,z+2,mat(0x8a5a33,.85));box(g,2.2,.55,.1,7.6,1.9,z+2.28,mat(0x8a5a33,.85)); // bench
  var lamp=cyl(g,.05,.05,3.4,4.1,2.7,z+3.5,darkM());var bulb=new THREE.Mesh(new THREE.SphereGeometry(.17,12,10),new THREE.MeshBasicMaterial({color:0xffe9a8}));bulb.position.set(4.1,4.45,z+3.5);g.add(bulb);
  var cone=new THREE.Mesh(new THREE.ConeGeometry(1.5,3.6,18,1,true),new THREE.MeshBasicMaterial({color:0xffdf8a,transparent:true,opacity:.07,depthWrite:false,side:THREE.DoubleSide}));cone.position.set(4.1,2.7,z+3.5);g.add(cone);}
 var sign=new THREE.Mesh(new THREE.BoxGeometry(7.5,1.45,.18),new THREE.MeshStandardMaterial({map:signTex(name,'বাংলাদেশ রেলওয়ে · Bangladesh Railway'),roughness:.6}));
 sign.position.set(6.6,4.35,-14);g.add(sign);var sign2=sign.clone();sign2.position.z=16;sign2.rotation.y=Math.PI;g.add(sign2);
 // station building + footbridge + tea stall
 var brick=new THREE.MeshStandardMaterial({map:noiseTex('#a85f43',['#8a4a34','#c47a58','#e8d8c0']),roughness:.9});
 box(g,9,5,20,14.5,3.4,4,brick);box(g,10,.4,21,14.5,6.1,4,mat(0x5b3a2a,.8));
 for(var w=0;w<5;w++)box(g,.15,1.6,1.6,9.95,3.6,-3+w*3.6,mat(0xbfe3f2,.15,.6));
 box(g,15,.35,2.4,2,6.8,-24,mat(0x3d4a50,.55,.5));for(var s=0;s<7;s++){box(g,2.4,.18,.9,8.6,1.3+s*.82,-24+s*.0,mat(0x8b959a,.8));}
 box(g,2.6,2.3,3,8.8,2.1,24,mat(0x0a7a43,.8));box(g,3.1,.15,3.5,8.8,3.35,24,mat(0xffb52e,.7));
 // waiting passengers
 var cols=[0xd94f4f,0x3f7fd9,0xf2b134,0x7a4fd9,0x2fbfa0,0xe8e2d2];
 for(var p=0;p<14;p++){var person=new THREE.Group(),px=4.6+Math.random()*4.4,pz=-30+Math.random()*60;
  cyl(person,.21,.27,.95,0,1.5,0,mat(cols[p%6],.85));var head=new THREE.Mesh(new THREE.SphereGeometry(.21,14,12),new THREE.MeshStandardMaterial({color:0xc68863,roughness:.65}));head.position.y=2.22;head.castShadow=true;person.add(head);
  cyl(person,.09,.11,.75,-.13,.65,0,mat(0x2c3540,.9));cyl(person,.09,.11,.75,.13,.65,0,mat(0x2c3540,.9));
  person.position.set(px,1.02,pz);person.rotation.y=-Math.PI/2+(Math.random()-.5)*.6;g.add(person);}
 return g;
}
function darkM(){return mat(0x232a2e,.55,.5);}
function tree(x,z,s,palm){var g=new THREE.Group();cyl(g,.13*s,.2*s,2.4*s,0,1.2*s,0,mat(0x6b4a2f,.95));
 if(palm){for(var i=0;i<7;i++){var f=box(g,.16,2.6*s,.5,0,3.1*s,0,new THREE.MeshStandardMaterial({color:0x1f9b4d,roughness:.8,side:THREE.DoubleSide}));f.rotation.z=.9;f.rotation.y=i/7*Math.PI*2;f.position.x=Math.cos(i)*.8*s;f.position.z=Math.sin(i)*.8*s;}}
 else{for(var j=0;j<4;j++){var b=new THREE.Mesh(new THREE.SphereGeometry((1.15-j*.16)*s,14,12),new THREE.MeshStandardMaterial({color:j%2?0x1e7d3c:0x2a9b4a,roughness:.9}));b.position.set((Math.random()-.5)*.7,(2.9+j*.55)*s,(Math.random()-.5)*.7);b.castShadow=true;g.add(b);}}
 g.position.set(x,0,z);return g;}
function building(x,z,w,h,d,c){var g=new THREE.Group();var facade=tex(256,512,function(gr){gr.fillStyle=c;gr.fillRect(0,0,256,512);for(var r=0;r<10;r++)for(var col=0;col<5;col++){gr.fillStyle=Math.random()>.35?'#cfe8f4':'#31424c';gr.fillRect(18+col*46,22+r*48,30,34);}});
 var m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({map:facade,roughness:.85}));m.position.y=h/2;m.castShadow=true;m.receiveShadow=true;g.add(m);
 box(g,w+.3,.35,d+.3,0,h+.15,0,mat(0x4a3a30,.9));g.position.set(x,0,z);return g;}
function init(el){
 return loadThree().then(function(){
  var opts=[{antialias:true,powerPreference:'high-performance'},{antialias:true},{antialias:false,powerPreference:'low-power'}],lastErr=null;
  for(var oi=0;oi<opts.length&&!renderer;oi++){try{renderer=new THREE.WebGLRenderer(opts[oi]);}catch(e){lastErr=e;renderer=null;}}
  if(!renderer)throw lastErr||new Error('WebGL unavailable');
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputEncoding=THREE.sRGBEncoding;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  el.appendChild(renderer.domElement);
  scene=new THREE.Scene();scene.fog=new THREE.Fog(0xbfe0ee,90,420);
  camera=new THREE.PerspectiveCamera(62,1,.1,900);
  // HDRI-style gradient sky dome
  skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color(0x2f7fd0)},mid:{value:new THREE.Color(0xbfe0ee)},bot:{value:new THREE.Color(0xeef6ee)},sunDir:{value:new THREE.Vector3(.5,.7,.3)},sunCol:{value:new THREE.Color(0xfff2c0)}},
   vertexShader:'varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'uniform vec3 top,mid,bot,sunCol;uniform vec3 sunDir;varying vec3 vP;void main(){vec3 d=normalize(vP);float h=d.y;vec3 c=h>.12?mix(mid,top,smoothstep(.12,.65,h)):mix(bot,mid,smoothstep(-.08,.12,h));float s=pow(max(dot(d,normalize(sunDir)),0.),220.);c+=sunCol*s*1.6;c+=sunCol*pow(max(dot(d,normalize(sunDir)),0.),8.)*.16;gl_FragColor=vec4(c,1.);}'});
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(760,24,14),skyMat));
  hemi=new THREE.HemisphereLight(0xcfe8ff,0x4a6b4a,.85);scene.add(hemi);
  sun=new THREE.DirectionalLight(0xfff1d6,1.65);sun.position.set(60,90,40);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-70;sun.shadow.camera.right=70;sun.shadow.camera.top=90;sun.shadow.camera.bottom=-90;sun.shadow.bias=-.0004;scene.add(sun);scene.add(sun.target);
  // ground: fields / city / coast tinted by scenery
  var ground=new THREE.Mesh(new THREE.PlaneGeometry(700,900),new THREE.MeshStandardMaterial({map:noiseTex('#4d9b4a',['#3c7f3a','#67b85e','#8fca72']),roughness:1}));
  ground.material.map.repeat.set(40,50);ground.rotation.x=-Math.PI/2;ground.position.z=-260;ground.receiveShadow=true;scene.add(ground);state.ground=ground;
  // ballast + rails (shiny steel) + sleepers
  var ballast=new THREE.Mesh(new THREE.BoxGeometry(4.6,.32,900),new THREE.MeshStandardMaterial({map:noiseTex('#6d6a66',['#4e4b47','#8f8b85','#a49f97']),roughness:1}));
  ballast.material.map.repeat.set(3,220);ballast.position.set(0,.16,-300);ballast.receiveShadow=true;scene.add(ballast);
  var railM=new THREE.MeshStandardMaterial({color:0xd7dee2,roughness:.18,metalness:.95});
  [-.75,.75].forEach(function(x){var r=new THREE.Mesh(new THREE.BoxGeometry(.11,.17,900),railM);r.position.set(x,.48,-300);scene.add(r);});
  var sleeperM=new THREE.MeshStandardMaterial({map:noiseTex('#7a7f82',['#5d6164','#989da0']),roughness:.95});
  for(var i=0;i<110;i++){var sl=new THREE.Mesh(new THREE.BoxGeometry(2.5,.13,.62),sleeperM);sl.position.set(0,.36,26-i*3.4);sl.receiveShadow=true;scene.add(sl);sleepers.push(sl);}
  // second track
  [-6.75,-5.25].forEach(function(x){var r=new THREE.Mesh(new THREE.BoxGeometry(.11,.17,900),railM);r.position.set(x,.48,-300);scene.add(r);});
  var b2=ballast.clone();b2.position.x=-6;scene.add(b2);
  // props pool: trees, buildings, poles, signals, level crossing
  var cols=['#c8b8a2','#a8c0cc','#d9c8a8','#b5a6c9','#9fc4a8','#d3a68f'];
  for(var p=0;p<46;p++){var side=p%2?1:-1,x=side*(13+Math.random()*38),z=30-p*15-Math.random()*8,obj;
   if(p%5===0){obj=new THREE.Group();cyl(obj,.09,.12,7,0,3.5,0,darkM());box(obj,2.6,.14,.14,0,6.7,0,darkM());obj.position.set(side*4.6,0,z);}
   else if(p%3===0)obj=building(x,z,8+Math.random()*8,9+Math.random()*22,8+Math.random()*7,cols[p%6]);
   else obj=tree(x,z,.9+Math.random()*1.1,p%7===0);
   scene.add(obj);props.push(obj);}
  // signal gantry
  var sig=new THREE.Group();cyl(sig,.1,.12,5.6,3.4,2.8,0,darkM());box(sig,.65,1.7,.4,3.4,4.6,0,darkM());
  state.sigLights=[0xff3b30,0xffb52e,0x22e05e].map(function(c,i){var l=new THREE.Mesh(new THREE.CircleGeometry(.17,16),new THREE.MeshBasicMaterial({color:0x1c2420}));l.position.set(3.4,5.15-i*.52,.22);sig.add(l);l.userData.c=c;return l;});
  sig.position.z=-70;scene.add(sig);state.signal=sig;
  platform=buildPlatform(state.station);platform.position.z=-state.distNext*.12-40;scene.add(platform);
  train=buildTrain(state.trainColor);scene.add(train);
  headlight=new THREE.SpotLight(0xfff0bb,0,90,.42,.5);headlight.position.set(0,2,-9);train.add(headlight);headlight.target.position.set(0,.5,-60);train.add(headlight.target);
  // rain
  var rg=new THREE.BufferGeometry(),rp=new Float32Array(900*3);
  for(var r2=0;r2<900;r2++){rp[r2*3]=(Math.random()-.5)*90;rp[r2*3+1]=Math.random()*34;rp[r2*3+2]=-Math.random()*130+25;}
  rg.setAttribute('position',new THREE.BufferAttribute(rp,3));
  rain=new THREE.Points(rg,new THREE.PointsMaterial({color:0xcfe4f2,size:.14,transparent:true,opacity:.75}));rain.visible=false;scene.add(rain);
  // cab frame: edges only, NO centre pillar
  var cab=new THREE.Group(),fm=mat(0x10161a,.6,.3);
  box(cab,3.4,.5,.3,0,4.35,-7.4,fm);box(cab,.32,3.4,.3,-1.62,2.7,-7.4,fm);box(cab,.32,3.4,.3,1.62,2.7,-7.4,fm);
  box(cab,3.4,.85,1.1,0,1.15,-7.1,fm);box(cab,1.1,.5,.2,-.7,1.75,-7.35,mat(0x0a2e22,.4,.2));
  cab.visible=false;scene.add(cab);state.cab=cab;
  resize();window.addEventListener('resize',resize);
  renderer.domElement.addEventListener('webglcontextlost',function(e){e.preventDefault();state.active=false;});
  renderer.domElement.addEventListener('webglcontextrestored',function(){state.active=true;});
  // orbit drag
  var drag=null;renderer.domElement.style.touchAction='none';
  renderer.domElement.addEventListener('pointerdown',function(e){drag={x:e.clientX,y:e.clientY};});
  window.addEventListener('pointermove',function(e){if(!drag)return;state.orbitYaw-=(e.clientX-drag.x)*.006;state.orbitPitch=Math.max(.06,Math.min(1.1,state.orbitPitch+(e.clientY-drag.y)*.004));drag={x:e.clientX,y:e.clientY};});
  window.addEventListener('pointerup',function(){drag=null;});
  state.ready=true;applyTime();requestAnimationFrame(loop);return new Promise(function(res){state._firstFrame=res;setTimeout(function(){if(!state.active)res();},4000);});
 });
}
function resize(){if(!renderer)return;var w=innerWidth,h=innerHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=w<h?68:56;camera.updateProjectionMatrix();applyQuality();}
function applyQuality(){if(!renderer)return;pixelCap=quality==='high'?Math.min(devicePixelRatio||1,2.2):Math.min(devicePixelRatio||1,1.4);renderer.setPixelRatio(pixelCap);if(sun)sun.shadow.mapSize.set(quality==='high'?2048:1024,quality==='high'?2048:1024);}
function applyTime(){
 if(!scene)return;var t=state.time;
 var conf={day:{top:0x2f7fd0,mid:0xbfe0ee,fog:0xbfe0ee,sun:1.65,hemi:.85,exp:1.08,rain:false,head:0},
  sunset:{top:0x3a4a8a,mid:0xf2a35e,fog:0xe8a878,sun:1.15,hemi:.55,exp:1.05,rain:false,head:.7},
  night:{top:0x060d24,mid:0x14264a,fog:0x0c1830,sun:.28,hemi:.32,exp:.95,rain:false,head:2.2},
  rain:{top:0x4a5d6b,mid:0x93a7b2,fog:0x8aa0ac,sun:.75,hemi:.6,exp:1.0,rain:true,head:1.2},
  fog:{top:0x9db4bc,mid:0xc8d8dc,fog:0xc2d2d6,sun:.8,hemi:.7,exp:1.02,rain:false,head:1.4}}[t]||{};
 skyMat.uniforms.top.value.setHex(conf.top);skyMat.uniforms.mid.value.setHex(conf.mid);skyMat.uniforms.bot.value.setHex(conf.fog);
 scene.fog.color.setHex(conf.fog);scene.fog.near=t==='fog'?25:90;scene.fog.far=t==='fog'?170:420;
 sun.intensity=conf.sun;hemi.intensity=conf.hemi;renderer.toneMappingExposure=conf.exp;rain.visible=!!conf.rain;headlight.intensity=conf.head;
 sun.position.set(t==='sunset'?-80:60,t==='night'?40:90,40);
}
function setScenery(kind){
 state.scenery=kind;if(!state.ground)return;
 var tint={city:0x7d9b6a,fields:0x4d9b4a,tea:0x2e8b47,coast:0xd9c48f,river:0x5da65e,metro:0x8a9296}[kind]||0x4d9b4a;
 state.ground.material.color.setHex(tint);
}
function loop(ts){
 requestAnimationFrame(loop);if(!renderer)return;
 var dt=Math.min(.05,(ts-lastT)/1000||.016);lastT=ts;clockT+=dt;
 var v=state.speed/3.6; // m/s visual (scaled world)
 var move=v*dt*.55;
 sleepers.forEach(function(s){s.position.z+=move;if(s.position.z>30)s.position.z-=110*3.4;});
 props.forEach(function(p){p.position.z+=move;if(p.position.z>42)p.position.z-=690;});
 if(platform){var targetZ=-Math.min(150,Math.max(0,state.distNext*.12))-6;platform.position.z+=(targetZ-platform.position.z)*Math.min(1,dt*2);}
 if(state.signal){state.signal.position.z+=move;if(state.signal.position.z>24)state.signal.position.z=-260;}
 train.traverse(function(o){if(o.userData.wheel)o.rotation.x+=v*dt/.42;});
 train.position.y=Math.sin(clockT*22)*Math.min(.02,v*.0006);
 if(rain.visible){var pos=rain.geometry.attributes.position;for(var i=0;i<pos.count;i++){var y=pos.getY(i)-dt*26;if(y<0)y=34;pos.setY(i,y);}pos.needsUpdate=true;}
 // cameras — cab has NO blocking pillar: eye centred, frame at edges only
 state.cab.visible=state.cam==='cab';
 if(state.cam==='cab'){camera.position.set(0,3.05,-6.4);camera.lookAt(0,2.35,-80);}
 else if(state.cam==='passenger'){camera.position.set(1.05,2.75,8.5);camera.lookAt(14,2.1,-30);}
 else if(state.cam==='orbit'){var r=30;camera.position.set(Math.sin(state.orbitYaw)*r,6+state.orbitPitch*22,Math.cos(state.orbitYaw)*r+6);camera.lookAt(0,2,4);}
 else{camera.position.set(9.5,6.2,26);camera.lookAt(0,2.2,-24);} // chase
 sun.target.position.set(0,0,-30);
 renderer.render(scene,camera);if(!state.active){state.active=true;if(state._firstFrame){state._firstFrame();state._firstFrame=null;}}
 // adaptive quality: protect resolution, step down after sustained slow frames
 frames++;fpsT+=dt;
 if(fpsT>=2.5){var fps=frames/fpsT;frames=0;fpsT=0;state.fps=Math.round(fps);
  if(fps<38&&pixelCap>1){pixelCap=Math.max(1,pixelCap-.3);renderer.setPixelRatio(pixelCap);}
  else if(fps>56&&pixelCap<(quality==='high'?Math.min(devicePixelRatio||1,2.2):1.4)){pixelCap=Math.min(2.2,pixelCap+.2);renderer.setPixelRatio(pixelCap);}}
}
window.Train3D={init:init,state:state,
 setCam:function(c){state.cam=c;},setSpeed:function(s){state.speed=s;},
 setNext:function(dist,name,scenery){if(name!==state.station&&platform){scene.remove(platform);platform=buildPlatform(name);scene.add(platform);}state.station=name;state.distNext=dist;if(scenery)setScenery(scenery);},
 setSignal:function(color){if(state.sigLights)state.sigLights.forEach(function(l){l.material.color.setHex(l.userData.c===color?color:0x1c2420);});},
 setTime:function(t){state.time=t;applyTime();},
 setQuality:function(q){quality=q;applyQuality();},
 setTrainColor:function(c){state.trainColor=c;if(train){scene.remove(train);train=buildTrain(c);scene.add(train);headlight=new THREE.SpotLight(0xfff0bb,state.time==='night'?2.2:0,90,.42,.5);headlight.position.set(0,2,-9);train.add(headlight);headlight.target.position.set(0,.5,-60);train.add(headlight.target);}}};
})();
