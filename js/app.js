"use strict";
/* ---- state & routing ---- */
const state={section:'home',params:{}};
let timerHandle=null;
function clearTimer(){ if(timerHandle){clearInterval(timerHandle);timerHandle=null;} }

function go(section,params={}){ clearTimer(); state.section=section; state.params=params; render(); window.scrollTo({top:0,behavior:'smooth'}); }

function render(){
  const meta=NAV.find(n=>n.id===state.section)||NAV[0];
  $('#pg-title').textContent=meta.label;
  $('#pg-sub').textContent=meta.sub;
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.s===state.section));
  document.querySelectorAll('.tab').forEach(b=>b.classList.toggle('active',b.dataset.s===state.section));
  const v=$('#view');
  ({home:renderHome,sets:renderSets,quiz:renderQuiz,partner:renderPartner,rooms:renderRooms,library:renderLibrary,resources:renderResources}[state.section]||renderHome)(v);
}

/* ---- theme ----
   Theme switch cross-fades the whole page via the View Transitions API (smooth, no flash — the hero/CTA
   fade between their light and dark versions too). The sun/moon icon is its own transition group, so it
   slides while the page fades. Browsers without the API (or reduced-motion) switch instantly. */
function currentTheme(){ return document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'); }
function themeIcoHTML(){ return `<span class="theme-ico">${svg(currentTheme()==='dark'?'sun':'moon',19)}</span>`; }
function paintThemeBtns(){ ['#theme-btn','#lp-theme'].forEach(s=>{ const el=$(s); if(el) el.innerHTML=themeIcoHTML(); }); }
let themeBusy=false;
function toggleTheme(originEl){
  if(themeBusy) return;
  const next=currentTheme()==='dark'?'light':'dark', goingDark=next==='dark';
  const apply=()=>{ document.documentElement.setAttribute('data-theme',next); paintThemeBtns(); };
  if(!document.startViewTransition || matchMedia('(prefers-reduced-motion:reduce)').matches){ apply(); return; }
  themeBusy=true;
  const root=document.documentElement;
  root.classList.add('theme-vt', goingDark?'to-dark':'to-light');  // direction drives the sun/moon slide
  const vt=document.startViewTransition(apply);                     // the page itself cross-fades (default VT)
  vt.finished.finally(()=>{ root.classList.remove('theme-vt','to-dark','to-light'); themeBusy=false; });
}
$('#theme-btn').addEventListener('click',e=>toggleTheme(e.currentTarget));
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paintThemeBtns);

/* ---- build nav ---- */
$('#nav-main').innerHTML=NAV.map(n=>`<button class="nav-item" data-s="${n.id}" onclick="go('${n.id}')">${svg(n.icon)}<span>${n.label}</span>${n.id==='quiz'?'<span class="pip"></span>':''}</button>`).join('');
$('#tabbar').innerHTML=NAV.filter(n=>!['library','quiz'].includes(n.id)).map(n=>`<button class="tab" data-s="${n.id}" onclick="go('${n.id}')">${svg(n.icon,22)}<span>${n.label.split(' ')[0]}</span></button>`).join('');
paintThemeBtns();
render();
