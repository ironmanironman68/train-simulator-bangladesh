/* Train Simulator Bangladesh — player heartbeat + hidden admin dashboard.
   Heartbeat: anonymous per-phone id, no account. Admin: NO visible button.
   Unlock: long-press menu logo 2s, or tap version text 7 times, or #admin.
   Then login with Mamar Tong admin account; stats RPC enforces is_admin
   server-side, so other users cannot see data even if they find the panel. */
(function(){'use strict';
var SB='https://ssjqzjlhmulbutryqtij.supabase.co';
var KEY='sb_publishable_9tFVszHNkv9Ihi_tYotX-A_hkazxvY9';
var GAME='train-simulator-bangladesh';
function pid(){var id=null;try{id=localStorage.getItem('train-player-id');}catch(e){}
 if(!id){id='p-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
  try{localStorage.setItem('train-player-id',id);}catch(e){}}return id;}
function pname(){try{
 if(window.S&&S.driverName)return String(S.driverName).slice(0,40);
 var q=new URLSearchParams(location.search),u=q.get('player')||q.get('name')||q.get('username');
 if(u){localStorage.setItem('train-player-name',u.slice(0,40));return u.slice(0,40);}
 var s=localStorage.getItem('train-player-name')||localStorage.getItem('mamar-tong-username');
 if(s)return String(s).slice(0,40);}catch(e){}
 return 'Guest-'+pid().slice(-4).toUpperCase();}
var pending=false,sending=false;
function heartbeat(){if(sending)return;if(!navigator.onLine){pending=true;return;}
 sending=true;var st=(window.S&&S.stats)||{};
 var body={p_game:GAME,p_player_id:pid(),p_player_name:pname(),
  p_day:st.trips||0,p_taka:Math.floor((window.S&&S.taka)||0),
  p_outlets:(window.S&&S.owned?S.owned.length:1),p_prestige:st.perfect||0,
  p_served:st.passengers||0,p_play_seconds:Math.floor(st.playSeconds||0)};
 fetch(SB+'/rest/v1/rpc/heartbeat_game',{method:'POST',keepalive:true,
  headers:{'Content-Type':'application/json',apikey:KEY,Authorization:'Bearer '+KEY},
  body:JSON.stringify(body)})
  .then(function(r){pending=!r.ok;}).catch(function(){pending=true;})
  .finally(function(){sending=false;});}
/* cumulative play time, visible only (menu counts too) */
var tickN=0;
setInterval(function(){if(document.hidden||!window.S)return;
 S.stats.playSeconds=(S.stats.playSeconds||0)+1;
 if(++tickN>=15){tickN=0;if(window.save)save();}},1000);
heartbeat();setInterval(function(){if(!document.hidden||pending)heartbeat();},45000);
window.addEventListener('online',function(){if(pending)heartbeat();});
document.addEventListener('visibilitychange',function(){if(!document.hidden)heartbeat();else if(window.save)save();});
window.addEventListener('pagehide',function(){if(window.save)save();});

/* ---------- hidden admin ---------- */
var $=function(id){return document.getElementById(id);};
var token=null,refreshTimer=null;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){
 return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function num(n){return Math.round(+n||0).toLocaleString('en-IN');}
function playTime(sec){sec=Math.max(0,Math.floor(+sec||0));
 var h=Math.floor(sec/3600),m=Math.floor(sec%3600/60);
 return h?h+'h '+m+'m':(m?m+'m':sec+'s');}
function ago(t){if(!t)return'—';var s=(Date.now()-new Date(t).getTime())/1000;
 if(s<120)return'playing now';if(s<3600)return Math.floor(s/60)+'m ago';
 if(s<86400)return Math.floor(s/3600)+'h ago';return Math.floor(s/86400)+'d ago';}
function openAdmin(){$('adminPanel').hidden=false;
 if(token)loadStats();else setTimeout(function(){$('adminUser').focus();},50);}
function closeAdmin(){$('adminPanel').hidden=true;
 if(refreshTimer){clearInterval(refreshTimer);refreshTimer=null;}}
function showLogin(msg){$('adminLogin').hidden=false;$('adminDash').hidden=true;
 $('adminMsg').textContent=msg||'';}
async function login(){
 var user=$('adminUser').value.trim(),pass=$('adminPass').value;
 if(!user||!pass){showLogin('Enter username/email and password.');return;}
 $('adminMsg').textContent='Checking…';
 try{
  var res,data;
  if(user.indexOf('@')>=0){
   res=await fetch(SB+'/auth/v1/token?grant_type=password',{method:'POST',
    headers:{'Content-Type':'application/json',apikey:KEY},
    body:JSON.stringify({email:user,password:pass})});
  }else{
   res=await fetch(SB+'/functions/v1/username-login',{method:'POST',
    headers:{'Content-Type':'application/json',apikey:KEY,Authorization:'Bearer '+KEY},
    body:JSON.stringify({username:user.replace(/^@/,''),password:pass})});
  }
  data=await res.json().catch(function(){return null;});
  if(!res.ok||!data||!data.access_token)throw new Error('bad');
  token=data.access_token;$('adminPass').value='';
  await loadStats(true);
 }catch(e){token=null;showLogin('Login failed. Try your Mamar Tong email + password (username login may be blocked on this site), and check internet.');}
}
async function loadStats(fromLogin){
 if(!token){showLogin();return;}
 try{
  var res=await fetch(SB+'/rest/v1/rpc/admin_game_stats',{method:'POST',
   headers:{'Content-Type':'application/json',apikey:KEY,Authorization:'Bearer '+token},
   body:JSON.stringify({p_game:GAME})});
  var d=await res.json().catch(function(){return null;});
  if(!res.ok||!d||typeof d!=='object')throw new Error('denied');
  render(d);
  if(refreshTimer)clearInterval(refreshTimer);
  refreshTimer=setInterval(function(){if(!$('adminPanel').hidden)loadStats();},30000);
 }catch(e){
  token=null;
  showLogin(fromLogin?'This account is not the admin. Only Iron can see this dashboard.'
                      :'Session expired or no internet. Login again.');
 }
}
function playerRow(r,rank){
 var active=r.last_seen_at&&(Date.now()-new Date(r.last_seen_at).getTime()<120000);
 return '<div class="adminRow">'+(rank?'<span class="adminRank">'+rank+'</span>':'')+
  '<div><b>'+esc(r.player_name||'Guest')+(active?' 🟢':'')+'</b><small>'+
  num(r.day)+' routes · '+num(r.outlets)+' trains · 🎯'+num(r.prestige)+
  ' perfect · '+num(r.served)+' passengers · '+num(r.sessions)+' visits · ⏱ '+
  playTime(r.play_seconds)+' · '+ago(r.last_seen_at)+'</small></div>'+
  '<strong>৳'+num(r.taka)+'</strong></div>';}
function render(d){
 $('adminLogin').hidden=true;$('adminDash').hidden=false;
 var cards=[['🟢 Playing now',num(d.active_now),'last 2 minutes'],
  ['👥 Total entered',num(d.total_players),'+'+num(d.new_today)+' new today'],
  ['📅 Players today',num(d.players_today),num(d.players_7d)+' in 7 days'],
  ['🚪 Total visits',num(d.total_sessions),'separate sessions'],
  ['⏱ Total play time',playTime(d.total_play_seconds),'all players'],
  ['⏱ Avg per player',playTime(d.avg_play_seconds),'average']];
 $('adminCards').innerHTML=cards.map(function(c){
  return '<div class="adminCard"><b>'+c[1]+'</b><span>'+c[0]+'</span><small>'+c[2]+'</small></div>';}).join('');
 var days=Array.isArray(d.players_by_day)?d.players_by_day:[];
 var max=1;days.forEach(function(x){max=Math.max(max,+x.players||+x.count||0);});
 $('adminChart').innerHTML=days.length?days.map(function(x){
  var v=+x.players||+x.count||0,label=String(x.day||x.date||'').slice(5);
  return '<div class="adminBar"><i style="height:'+Math.max(4,v/max*100)+'%"></i><b>'+v+'</b><small>'+esc(label)+'</small></div>';
 }).join(''):'<small>No data yet.</small>';
 var top=Array.isArray(d.top_players)?d.top_players:[];
 var recent=Array.isArray(d.recent_players)?d.recent_players:[];
 $('adminTop').innerHTML=top.length?top.map(function(r,i){return playerRow(r,i+1);}).join(''):'<small>No players yet.</small>';
 $('adminRecent').innerHTML=recent.length?recent.map(function(r){return playerRow(r,0);}).join(''):'<small>No players yet.</small>';
 $('adminUpdated').textContent='Updated '+new Date().toLocaleTimeString();
}
/* unlock gestures — nothing visible to other users */
var logo=document.querySelector('#menuCard img'),pressT=null;
if(logo){logo.id='menuLogo';
 ['pointerdown'].forEach(function(ev){logo.addEventListener(ev,function(){
  pressT=setTimeout(openAdmin,2000);});});
 ['pointerup','pointerleave','pointercancel'].forEach(function(ev){
  logo.addEventListener(ev,function(){clearTimeout(pressT);});});
 logo.addEventListener('contextmenu',function(e){e.preventDefault();});}
var taps=0,tapT=null,ver=$('versionText');
if(ver)ver.addEventListener('click',function(){taps++;clearTimeout(tapT);
 tapT=setTimeout(function(){taps=0;},3000);
 if(taps>=7){taps=0;openAdmin();}});
if(location.hash==='#admin')openAdmin();
window.addEventListener('hashchange',function(){if(location.hash==='#admin')openAdmin();});
$('adminClose').onclick=closeAdmin;
$('adminLoginBtn').onclick=login;
$('adminPass').addEventListener('keydown',function(e){if(e.key==='Enter')login();});
$('adminRefresh').onclick=function(){heartbeat();loadStats();};
$('adminLogout').onclick=function(){token=null;showLogin('Logged out.');};
})();
