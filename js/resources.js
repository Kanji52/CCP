"use strict";
/* ---- RESOURCES (shared study materials) ----
   v2.4.0: the Library is part of Resources now — one tab for everything students share:
   study sets (the old Library), notes, summaries, past papers, slides, links and other files.
   Filters: what kind, which course, and a search (typing never loses focus: only the results redraw).
   Old #library links open Resources → Study sets (app.js). */
const RES_IC={
  sets:'<rect x="3" y="7" width="13.5" height="13.5" rx="2.5"/><path d="M7.5 4H18a2.5 2.5 0 0 1 2.5 2.5V17"/>',
  notes:'<path d="M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 20z"/><path d="M14.5 3.5V8h4.5"/><path d="M9 12h6M9 15.5h6"/>',
  summary:'<path d="M5 5h14M5 9.5h14M5 14h9M5 18.5h6"/>',
  paper:'<path d="M6 3.5h12a.5.5 0 0 1 .5.5v16a.5.5 0 0 1-.5.5H6a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5z"/><path d="m8.5 9 1.5 1.5L13 7.5"/><path d="M8.5 14.5h7M8.5 17.5h4"/>',
  slides:'<rect x="3" y="4" width="18" height="12.5" rx="1.8"/><path d="M12 16.5V20M8.5 20.5h7"/><path d="m10 8 4 2.2-4 2.3z"/>',
  link:'<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  other:'<path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  search:'<circle cx="11" cy="11" r="7.5"/><path d="m17 17 4 4"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>'
};
const resIcon=(k,w=18)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RES_IC[k]}</svg>`;
// the filter row, in order. kind = the value saved on each item (the share form's "Kind" list)
const RES_KINDS=[
  {id:'all',label:'All'},
  {id:'sets',label:'Study sets',one:'Study set',ic:'sets'},
  {id:'Notes',label:'Notes',one:'Notes',ic:'notes'},
  {id:'Summary',label:'Summaries',one:'Summary',ic:'summary'},
  {id:'Past paper',label:'Past papers',one:'Past paper',ic:'paper'},
  {id:'Slides',label:'Slides',one:'Slides',ic:'slides'},
  {id:'Link',label:'Links',one:'Link',ic:'link'},
  {id:'Other',label:'Other',one:'Other',ic:'other'}
];
const resKind=id=>RES_KINDS.find(k=>k.id===id)||RES_KINDS[RES_KINDS.length-1];
const resState={kind:'all',course:'',term:'',share:false};
let resKindNext=''; // set by app.js when an old #library link opens this page
const resEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const resLinkOk=l=>/^https?:\/\/\S+$/i.test(String(l||'')); // only web links open (never javascript: and the like)

// one list: the shared study sets (LIBRARY) and the shared materials (RESOURCES)
function resItems(){
  return [...RESOURCES.map((r,i)=>({...r,_i:i})),...LIBRARY.map(l=>({...l,kind:'sets'}))];
}
function resMatch(it,o={}){
  const st={...resState,...o}, t=st.term.trim().toLowerCase();
  if(st.kind!=='all'&&it.kind!==st.kind) return false;
  if(st.course&&it.course!==st.course) return false;
  if(t&&![it.title,it.course,it.author,resKind(it.kind).one].some(x=>String(x||'').toLowerCase().includes(t))) return false;
  return true;
}
function resCard(it){
  const k=resKind(it.kind), set=it.kind==='sets';
  const meta=set?`<div class="res-meta"><span>${it.cards} cards</span><span>${it.saves} saves</span><span class="stars" aria-label="${it.rating} out of 5 stars">${'★'.repeat(it.rating)}${'☆'.repeat(5-it.rating)}</span></div>`:'';
  const act=set?`<button class="btn btn-ghost btn-sm" data-t="${resEsc(it.title)}" onclick="toast('Saved “'+resEsc(this.dataset.t)+'” to your sets')">${resIcon('plus',16)}Save to my sets</button>`
    :(resLinkOk(it.link)?`<a class="btn btn-ghost btn-sm" href="${resEsc(it.link)}" target="_blank" rel="noopener">${resIcon('link',16)}Open link</a>`
    :`<button type="button" class="btn btn-ghost btn-sm" disabled>No file attached</button>`); // v2.3.0 (Saad)
  const del=!set&&it.author==='You'?`<button type="button" class="btn btn-ghost btn-sm res-del" onclick="deleteResource(${it._i})">Delete</button>`:'';
  return `<article class="card res-item">
    <div class="res-item-top"><span class="res-kind rk-${k.ic}">${resIcon(k.ic,15)}${k.one}</span><span class="chip course">${resEsc(it.course)}</span></div>
    <h3>${resEsc(it.title)}</h3>
    <p class="res-by">by ${resEsc(it.author)}</p>${meta}
    <div class="res-act">${act}${del}</div>
  </article>`;
}
function resKindsHTML(){
  return RES_KINDS.map(k=>{ const n=resItems().filter(it=>resMatch(it,{kind:k.id})).length;
    return `<button type="button" class="res-k" data-k="${resEsc(k.id)}" aria-pressed="${resState.kind===k.id}" onclick="resSetKind(this.dataset.k)">${k.ic?resIcon(k.ic,16):''}<span>${k.label}</span><b>${n}</b></button>`; }).join('');
}
function resResultsHTML(){
  const all=resItems(), list=all.filter(it=>resMatch(it));
  if(!all.length) return `<div class="res-empty card"><span class="res-empty-ic">${resIcon('other',26)}</span><h3>Nothing shared yet</h3><p class="muted">Be the first: share your notes, a summary, a past paper or a useful link with your classmates.</p><button class="btn btn-primary" onclick="resToggleShare(true)">${resIcon('plus',17)}Share a resource</button></div>`;
  if(!list.length){ const k=resKind(resState.kind), c=resState.course, t=resState.term.trim();
    return `<div class="res-empty card"><span class="res-empty-ic">${resIcon('search',26)}</span><h3>No matches</h3><p class="muted">No ${resState.kind==='all'?'resources':k.label.toLowerCase()}${c?' for '+resEsc(c):''}${t?' match “'+resEsc(t)+'”':''}.</p><button class="btn btn-ghost" onclick="resClear()">Show everything</button></div>`; }
  return `<div class="res-grid">${list.map(resCard).join('')}</div>`;
}
function resCountText(){
  const n=resItems().filter(it=>resMatch(it)).length, k=resKind(resState.kind);
  return `${n} ${n===1?'item':'items'}${resState.kind!=='all'?' · '+k.label:''}${resState.course?' · '+resState.course:''}${resState.term.trim()?' · “'+resEsc(resState.term.trim())+'”':''}`;
}
function renderResources(v){
  if(resKindNext){ resState.kind=resKindNext; resState.course=''; resState.term=''; resKindNext=''; }
  const codes=COURSES.map(c=>c.split(' ')[0]);
  v.innerHTML=`<div class="res">
    <div class="section-head res-head" style="margin-top:0">
      <div><h2>Resources</h2><div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">Study sets, notes, summaries, past papers, slides and links shared at your college, all in one place.</div></div>
      <button type="button" class="btn btn-primary res-share-btn" onclick="resToggleShare()" aria-expanded="${resState.share}" aria-controls="res-share">${resIcon(resState.share?'x':'plus',17)}${resState.share?'Close':'Share a resource'}</button>
    </div>
    <div class="card pad res-share" id="res-share"${resState.share?'':' hidden'}>
      <h3 style="margin-bottom:14px">Share a resource</h3>
      <div class="form-grid">
        <div class="field"><label for="res-course">Course</label><select id="res-course">${COURSES.map(c=>`<option value="${c.split(' ')[0]}">${c}</option>`).join('')}</select></div>
        <div class="field"><label for="res-kind">Kind</label><select id="res-kind"><option>Notes</option><option>Summary</option><option>Past paper</option><option>Slides</option><option>Link</option><option>Other</option></select></div>
      </div>
      <div class="field" style="margin-top:14px"><label for="res-title">Title</label><input id="res-title" placeholder="e.g. Chapter 3 summary"></div>
      <div class="field" style="margin-top:14px"><label for="res-link">Link (optional)</label><input id="res-link" placeholder="https://…"></div>
      <div class="res-share-foot"><button class="btn btn-primary" onclick="addResource()">${resIcon('plus',17)}Share resource</button><button class="btn btn-ghost" onclick="resToggleShare(false)">Cancel</button></div>
    </div>
    <div class="res-tools">
      <label class="res-search">${resIcon('search',19)}<input type="search" id="res-q" placeholder="Search titles, courses or people…" aria-label="Search resources" value="${resEsc(resState.term)}" oninput="resSearch(this.value)"></label>
      <select class="res-course" id="res-c" aria-label="Course" onchange="resSetCourse(this.value)"><option value="">All courses</option>${codes.map(c=>`<option value="${c}"${resState.course===c?' selected':''}>${c}</option>`).join('')}</select>
    </div>
    <div class="res-kinds" role="group" aria-label="Show">${resKindsHTML()}</div>
    <p class="res-count muted" aria-live="polite">${resCountText()}</p>
    <div id="res-results">${resResultsHTML()}</div>
  </div>`;
}
// redraw only the parts that change, so the search box / the pressed button keep focus
function resRefresh(){
  const r=document.getElementById('res-results'); if(!r) return;
  r.innerHTML=resResultsHTML();
  document.querySelector('.res-count').innerHTML=resCountText();
  document.querySelectorAll('.res-k').forEach(b=>{ const k=b.dataset.k; b.setAttribute('aria-pressed',String(resState.kind===k)); b.querySelector('b').textContent=resItems().filter(it=>resMatch(it,{kind:k})).length; });
}
function resSetKind(k){ resState.kind=k; resRefresh(); }
function resSetCourse(c){ resState.course=c; resRefresh(); }
function resSearch(t){ resState.term=t; resRefresh(); }
function resClear(){ resState.kind='all'; resState.course=''; resState.term=''; const q=document.getElementById('res-q'); if(q) q.value=''; const c=document.getElementById('res-c'); if(c) c.value=''; resRefresh(); }
function resToggleShare(open){
  resState.share=typeof open==='boolean'?open:!resState.share;
  const f=document.getElementById('res-share'), b=document.querySelector('.res-share-btn'); if(!f||!b) return;
  f.hidden=!resState.share; b.setAttribute('aria-expanded',String(resState.share));
  b.innerHTML=resIcon(resState.share?'x':'plus',17)+(resState.share?'Close':'Share a resource');
  if(resState.share){ f.scrollIntoView({block:'nearest',behavior:ccpLessMotion()?'auto':'smooth'}); document.getElementById('res-title')?.focus({preventScroll:true}); }
  else b.focus();
}
function addResource(){
  const title=$('#res-title').value.trim(); if(!title){ toast('Add a title','error'); $('#res-title').focus(); return; }
  let link=$('#res-link').value.trim();
  if(link&&!/^https?:\/\//i.test(link)&&/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(link)) link='https://'+link; // "example.com/x" → https://example.com/x
  if(link&&!resLinkOk(link)){ toast('That link doesn’t look right — paste the full address (https://…)','error'); return; }
  RESOURCES.unshift({course:$('#res-course').value,kind:$('#res-kind').value,title,link,author:'You'});
  resState.share=false; resState.kind='all'; resState.course=''; resState.term=''; // show everything, so the new one is first
  render(); toast('Resource added for this session'); // v2.3.0 (Saad)
}
// v2.3.0 (Saad): delete a resource you shared
function deleteResource(index){
  const resource=Number.isInteger(index)?RESOURCES[index]:null;
  if(!resource){ toast('Resource not found','error'); return; }
  if(resource.author!=='You'){ toast('You can only delete your own resources','error'); return; }
  if(!window.confirm('Delete this resource? This cannot be undone.')) return;
  RESOURCES.splice(index,1);
  render(); toast('Resource deleted');
}
