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

/* ---- theme ---- */
function currentTheme(){ return document.documentElement.getAttribute('data-theme') || (matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'); }
function paintThemeBtn(){ $('#theme-btn').innerHTML=svg(currentTheme()==='dark'?'sun':'moon',19); }
$('#theme-btn').addEventListener('click',()=>{ const next=currentTheme()==='dark'?'light':'dark'; document.documentElement.setAttribute('data-theme',next); paintThemeBtn(); });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change',paintThemeBtn);

/* ---- build nav ---- */
$('#nav-main').innerHTML=NAV.map(n=>`<button class="nav-item" data-s="${n.id}" onclick="go('${n.id}')">${svg(n.icon)}<span>${n.label}</span>${n.id==='quiz'?'<span class="pip"></span>':''}</button>`).join('');
$('#tabbar').innerHTML=NAV.filter(n=>!['library','quiz'].includes(n.id)).map(n=>`<button class="tab" data-s="${n.id}" onclick="go('${n.id}')">${svg(n.icon,22)}<span>${n.label.split(' ')[0]}</span></button>`).join('');
paintThemeBtn();
render();
