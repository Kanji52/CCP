"use strict";
/* ---- state & routing ---- */
const state={section:'home',params:{}};
let timerHandle=null;
function clearTimer(){ if(timerHandle){clearInterval(timerHandle);timerHandle=null;} }

function go(section,params={},opts={}){ clearTimer(); if(section==='library'){ section='resources'; resKindNext='sets'; } state.section=section; state.params=params; render(); if(!opts.fromUrl) setPageUrl(section); window.scrollTo({top:0,behavior:opts.fromUrl?'auto':'smooth'}); }

/* ---- page links (v2.2.0): every app page has its own address — #sets, #quiz, #partner, #rooms, #library,
   #resources (Home is the plain address). go() adds a browser-history entry, so Back / Forward move between
   pages and a copied or bookmarked link opens that page. Logged-out visitors: auth.js handles the homepage. */
function pageFromHash(){ const h=decodeURIComponent(location.hash.replace(/^#\/?/,''));
  if(h==='library'){ resKindNext='sets'; return 'resources'; } // v2.4.0: the Library is part of Resources (its "Study sets")
  if(/^admin(\/|$)/.test(h)) return typeof isAdmin==='function'&&isAdmin()?'admin':''; // v2.4.0: #admin and #admin/… only for admins
  return NAV.some(n=>n.id===h)?h:''; }
function setPageUrl(section,replace){
  const hash=section==='home'?'':'#'+section;
  if(location.hash===hash||(section==='admin'&&/^#admin\//.test(location.hash))) return; // (the admin page keeps its own #admin/… address)
  try{ history[replace?'replaceState':'pushState'](null,'',hash||location.pathname+location.search); }
  catch(_){ if(!replace) location.hash=hash; }
}
function onPageUrl(){
  if(typeof authUser==='undefined'||!authUser) return; // logged out: the homepage (auth.js) handles it
  const p=pageFromHash();
  if(!p&&location.hash) setPageUrl('home',true);
  else if(p==='resources'&&location.hash==='#library') setPageUrl(p,true); // an old #library link shows #resources
  if((p||'home')!==state.section||resKindNext) go(p||'home',{},{fromUrl:true});
  else if(p==='admin'&&typeof admFromUrl==='function') admFromUrl(); // v2.4.0: Back / Forward inside the admin page
}
addEventListener('hashchange',onPageUrl);
addEventListener('popstate',onPageUrl);

function render(opts={}){
  if(window.ccpViewAs) ccpViewAs.sync(state.section); // v2.4.0: an admin viewing CCP as one student (js/admin-viewas.js)
  // v2.4.0: the admin page is a page of its own (js/admin.js), shown instead of the student app
  const ad=state.section==='admin'&&typeof renderAdmin==='function';
  if(typeof admShell==='function') admShell(ad);
  if(window.ccpRec&&!(state.section==='rooms'&&state.params.room)) ccpRec.leave(); // v2.4.0: left a study room (js/recorder.js)
  if(window.roomPresence) roomPresence(); // v2.5.0 update 3: a room you made counts as empty once you leave it (js/room-life.js)
  if(ad){ $('#view').dataset.sect=''; renderAdmin(); return; } // v2.5.0: so coming back from the admin page plays the enter animation
  const meta=NAV.find(n=>n.id===state.section)||NAV[0];
  $('#pg-title').textContent=meta.label;
  $('#pg-sub').textContent=meta.sub;
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.s===state.section));
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.s===state.section));
  const v=$('#view');
  ({home:renderHome,sets:renderSets,quiz:renderQuiz,partner:renderPartner,rooms:renderRooms,library:renderLibrary,resources:renderResources}[state.section]||renderHome)(v,opts);
  if(v.dataset.sect!==state.section){ v.dataset.sect=state.section; v.classList.remove('view-in'); void v.offsetWidth; v.classList.add('view-in'); } // v2.5.0: smooth enter when the section changes
  if(typeof adminAfterRender==='function') adminAfterRender(v); // v2.4.0: the student-view banner for admins
}

/* ---- theme ----
   Theme switch cross-fades the whole page via the View Transitions API (smooth, no flash — the hero/CTA
   fade between their light and dark versions too). The sun/moon icon is its own transition group, so it
   slides while the page fades. Browsers without the API (or reduced-motion) switch instantly. */
function currentTheme(){ return document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'); }
function themeIcoHTML(){ return `<span class="theme-ico">${svg(currentTheme()==='dark'?'sun':'moon',19)}</span>`; }
function paintThemeBtns(){ ['#theme-btn','#lp-theme','#adm-theme'].forEach(s=>{ const el=$(s); if(el) el.innerHTML=themeIcoHTML(); }); }
let themeBusy=false;
function toggleTheme(originEl){
  if(themeBusy) return;
  const next=currentTheme()==='dark'?'light':'dark', goingDark=next==='dark';
  const apply=()=>{ document.documentElement.setAttribute('data-theme',next); paintThemeBtns(); if(window.ccpSettings) ccpSettings.set({theme:next}); }; // v2.2.0: remembered (js/settings.js)
  if(!document.startViewTransition || ccpLessMotion()){ apply(); return; }
  themeBusy=true;
  const root=document.documentElement;
  root.classList.add('theme-vt', goingDark?'to-dark':'to-light');  // direction drives the sun/moon slide
  const vt=document.startViewTransition(apply);                     // the page itself cross-fades (default VT)
  vt.finished.finally(()=>{ root.classList.remove('theme-vt','to-dark','to-light'); themeBusy=false; });
}
// v2.2.0: the theme button now sits with the other quick buttons beside ⚙ (js/settings.js handles their clicks)
{ const q=$('#app-quick'); if(q) q.outerHTML=ccpQuickHTML('app'); }
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paintThemeBtns);

/* ---- build nav ---- */
$('#nav-main').innerHTML=NAV.map(n=>`<button class="nav-item" data-s="${n.id}" onclick="go('${n.id}')">${svg(n.icon)}<span>${n.label}</span>${n.id==='quiz'?'<span class="pip"></span>':''}</button>`).join('');
// v2.5.0: Live Quiz is back in the phone tab bar (it was filtered out, so on a phone the only way in
// was the icon-only top-bar button). Labels now come from NAV's `short`, so no two tabs read "Study".
$('#tabbar').innerHTML=NAV.filter(n=>!['library'].includes(n.id)).map(n=>`<button class="tab" data-s="${n.id}" onclick="go('${n.id}')">${svg(n.icon,22)}<span>${n.short||n.label.split(' ')[0]}</span></button>`).join('');
paintThemeBtns();
ccpPaintQuick();
render();
