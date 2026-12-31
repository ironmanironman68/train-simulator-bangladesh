(function(){'use strict';
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){});});}
var deferred=null,bar=document.getElementById('installBar'),pill=document.getElementById('offlinePill');
function dismissed(){try{return Date.now()-(+localStorage.getItem('train-install-dismiss')||0)<7*864e5;}catch(e){return false;}}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferred=e;if(!dismissed())bar.hidden=false;});
document.getElementById('installBtn').onclick=function(){if(deferred){deferred.prompt();deferred.userChoice.then(function(){bar.hidden=true;deferred=null;});}
 else alert('Tap browser menu ⋮ → Add to Home screen / Install app');};
document.getElementById('installX').onclick=function(){bar.hidden=true;try{localStorage.setItem('train-install-dismiss',Date.now());}catch(e){}};
if(/iphone|ipad/i.test(navigator.userAgent)&&!navigator.standalone&&!dismissed()){bar.hidden=false;bar.querySelector('span').textContent='📲 Share → Add to Home Screen — play offline!';}
function net(){pill.hidden=navigator.onLine;pill.textContent=navigator.onLine?'✅ আবার অনলাইন!':'📴 অফলাইন — Offline · game চলবে!';
 if(navigator.onLine)setTimeout(function(){pill.hidden=true;},2200);}
window.addEventListener('online',net);window.addEventListener('offline',net);net();
})();
