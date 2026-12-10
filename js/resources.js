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
  x:'<path d="M6 6l12 12M18 6 6 18"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
  globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  file:'<path d="M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 20z"/><path d="M14.5 3.5V8h4.5"/>',
  down:'<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  open:'<path d="M14 4h6v6M20 4l-8.5 8.5"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'
};
const resIcon=(k,w=18)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${RES_IC[k]}</svg>`;
// the filter row, in order. kind = the value saved on each item (the share form's "Kind" list)
const RES_KINDS=[
  {id:'all',label:'All'},
  {id:'sets',label:'Study sets',one:'Study set',ic:'sets'},
  {id:'Notes',label:'Notes',one:'Notes',ic:'notes'},
  {id:'Summary',label:'Summaries',one:'Summary',ic:'summary'},
  {id:'Past paper',label:'Past papers',one:'Past paper',ic:'paper',hidden:true}, // v2.5.0 update 3: hidden for now (kept so older items still show their label/icon)
  {id:'Slides',label:'Slides',one:'Slides',ic:'slides'},
  {id:'Link',label:'Links',one:'Link',ic:'link'},
  {id:'Other',label:'Other',one:'Other',ic:'other'}
];
const resKind=id=>RES_KINDS.find(k=>k.id===id)||RES_KINDS[RES_KINDS.length-1];
const resState={kind:'all',course:'',term:'',share:false};
let resKindNext=''; // set by app.js when an old #library link opens this page
const resEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const resLinkOk=l=>/^https?:\/\/\S+$/i.test(String(l||'')); // only web links open (never javascript: and the like)

/* v2.5.0 (update 3): what you share is kept (per account, in this browser: "ccp.res"), public or private, with a link
   and/or a file (js/files.js). Everyone sees public ones; a private one only its owner (and the CCP team).
   The CCP team can edit, hide or delete anything (Admin → Site content → Files): "ccp.resAdmin" for the shared samples.
   TODO(backend): GET/POST /api/resources (visibility: public | private), PATCH, DELETE. */
const RES_KEY='ccp.res', RES_ADMIN_KEY='ccp.resAdmin';
const resRead=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'{}')||{}; }catch(_){ return {}; } };
const resViewingAs=()=>!!(window.ccpViewAs&&ccpViewAs.on());
const resMe=()=>(typeof authUser==='object'&&authUser&&(authUser.academicId||authUser.email))||'';
const resMine=()=>{ const me=resMe(); return me&&!resViewingAs()?(resRead(RES_KEY)[me]||[]):[]; };
const resAll=()=>Object.values(resRead(RES_KEY)).flat(); // everything shared in this browser, every account
function resSaveMine(list){
  const me=resMe(); if(!me||resViewingAs()) return false;
  const all=resRead(RES_KEY); if(list.length) all[me]=list; else delete all[me];
  try{ localStorage.setItem(RES_KEY,JSON.stringify(all)); return true; }catch(_){ toast('This browser’s storage is full','error'); return false; }
}

// one list: the shared study sets (LIBRARY) and the shared materials (RESOURCES)
function resItems(){
  const me=resMe(), adm=resRead(RES_ADMIN_KEY);
  // yours (public or private) and other people's public ones, newest first; then the shared ones already here
  const shared=resViewingAs()?[]:resAll().filter(r=>(r.by&&r.by.id===me)||(r.vis!=='private'&&!r.hidden)).sort((a,b)=>(b.at||0)-(a.at||0))
    .map(r=>({...r,author:r.by&&r.by.id===me?'You':(r.by&&r.by.name)||'A student',_mine:!!(r.by&&r.by.id===me)}));
  const base=RESOURCES.map((r,i)=>({...r,...(adm['base:'+i]||{}),_i:i})).filter(r=>!r.hidden&&!r.deleted);
  return [...shared,...base,...LIBRARY.map(l=>({...l,kind:'sets'}))];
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
  // v2.5.0 update 3: a file (Open / Download), a link, or both
  const fileBtns=it.file?`${ccpFiles.opens(it.file)?`<button type="button" class="btn btn-ghost btn-sm" onclick="resOpenFile('${resEsc(it.id)}')">${resIcon('open',16)}Open</button>`:''}<button type="button" class="btn btn-ghost btn-sm" onclick="resDownload('${resEsc(it.id)}')">${resIcon('down',16)}Download</button>`:'';
  const linkBtn=resLinkOk(it.link)?`<a class="btn btn-ghost btn-sm" href="${resEsc(it.link)}" target="_blank" rel="noopener">${resIcon('link',16)}Open link</a>`:'';
  const act=set?`<button class="btn btn-ghost btn-sm" onclick="saveSharedSetToMine(${it.id})">${resIcon('plus',16)}Save to my sets</button>`
    :(fileBtns+linkBtn||`<button type="button" class="btn btn-ghost btn-sm" disabled>No file attached</button>`); // v2.3.0 (Saad)
  const own=!set&&it._mine?`<button type="button" class="btn btn-ghost btn-sm res-vis-btn" onclick="resSetVis('${resEsc(it.id)}','${it.vis==='private'?'public':'private'}')">${resIcon(it.vis==='private'?'globe':'lock',16)}${it.vis==='private'?'Make public':'Make private'}</button><button type="button" class="btn btn-ghost btn-sm" onclick="openEditResource('${resEsc(it.id)}')">Edit</button><button type="button" class="btn btn-ghost btn-sm res-del" onclick="deleteResource('${resEsc(it.id)}')">Delete</button>`:'';
  const file=it.file?`<p class="res-file">${resIcon('file',16)}<span class="res-file-n">${resEsc(it.file.name)}</span><small>${resEsc(ccpFiles.what(it.file))} · ${ccpFiles.size(it.file.size)}</small></p>`:'';
  const tags=(it.vis==='private'?`<span class="res-tag res-tag-priv" title="Only you can see it">${resIcon('lock',13)}Private</span>`:'')+(it.hidden?`<span class="res-tag res-tag-hid" title="The CCP team hid it from other students">Hidden by the CCP team</span>`:'');
  return `<article class="card res-item${it.vis==='private'?' is-private':''}">
    <div class="res-item-top"><span class="res-kind rk-${k.ic}">${resIcon(k.ic,15)}${k.one}</span><span class="chip course">${resEsc(it.course)}</span></div>
    <h3>${resEsc(it.title)}</h3>
    <p class="res-by">by ${resEsc(it.author)}${tags}</p>${meta}${file}
    <div class="res-act">${act}${own}</div>
  </article>`;
}
function resKindsHTML(){
  return RES_KINDS.filter(k=>!k.hidden).map(k=>{ const n=resItems().filter(it=>resMatch(it,{kind:k.id})).length;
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
        <div class="field"><label for="res-kind">Kind</label><select id="res-kind"><option>Notes</option><option>Summary</option><option>Slides</option><option>Link</option><option>Other</option></select></div>
      </div>
      <div class="field" style="margin-top:14px"><label for="res-title">Title</label><input id="res-title" placeholder="e.g. Chapter 3 summary"></div>
      <div class="field" style="margin-top:14px"><label for="res-link">Link (optional)</label><input id="res-link" placeholder="https://…"></div>
      <div class="field" style="margin-top:14px"><label for="res-file">File (optional, 25 MB at most)</label><input type="file" id="res-file" class="res-file-in" accept="${ccpFiles.ACCEPT}" onchange="resFilePicked(this)" aria-describedby="res-file-hint"><p class="res-file-hint" id="res-file-hint">Documents, PDFs, images and audio. Videos come later.</p></div>
      <fieldset class="res-vis-f"><legend>Who can see it</legend>
        <label class="res-vis-o"><input type="radio" name="res-vis" value="private" checked><span>${resIcon('lock',18)}<span><b>Private</b><small>Only you</small></span></span></label>
        <label class="res-vis-o"><input type="radio" name="res-vis" value="public"><span>${resIcon('globe',18)}<span><b>Public</b><small>Everyone at your college, in Resources</small></span></span></label>
      </fieldset>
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
  // v2.5.0 update 3: a file (kept in this browser), and who can see it
  const f=(($('#res-file')||{}).files||[])[0], why=f?ccpFiles.check(f):'';
  if(why){ toast(why,'error'); $('#res-file').focus(); return; }
  const vis=(document.querySelector('input[name="res-vis"]:checked')||{}).value==='private'?'private':'public';
  const item={id:'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),course:$('#res-course').value,kind:$('#res-kind').value,title,link,vis,file:null,at:Date.now(),by:{id:resMe(),name:(authUser&&authUser.name)||'You'}};
  const done=()=>{ if(!resSaveMine([item,...resMine()])) return;
    /* v2.7.0: remember the row the server made, so the resource can be edited later.
       Without this the only id a resource had was the local "r1762..." one, which is not a
       database row, so PUT /api/resources/{id} could never find it. */
    if(window.ccpApi&&ccpApi.isLive()&&vis==='public'&&item.link){
      ccpApi.createResource(item).then(r=>{
        if(r&&r.ok&&r.data&&r.data.id!=null){
          const list=resMine(), hit=list.find(x=>x.id===item.id);
          if(hit){ hit.serverId=r.data.id; resSaveMine(list); }
        }
      }).catch(()=>{});
    }
    resState.share=false; resState.kind='all'; resState.course=''; resState.term=''; // show everything, so the new one is first
    render(); toast(vis==='private'?'Saved privately: only you can see it':'Resource shared'); };
  if(!f) return done();
  const btn=document.querySelector('#res-share .btn-primary'); if(btn){ btn.disabled=true; btn.dataset.t=btn.innerHTML; btn.textContent='Uploading…'; }
  ccpFiles.put(f).then(meta=>{ item.file=meta; done(); }).catch(e=>{ toast(resEsc(e.message||'The file couldn’t be saved'),'error'); if(btn){ btn.disabled=false; btn.innerHTML=btn.dataset.t; } });
}
// v2.5.0 update 3: the file you picked (checked at once: 25 MB at most, no videos)
function resFilePicked(input){
  const f=input.files&&input.files[0], hint=$('#res-file-hint'), why=f?ccpFiles.check(f):'';
  if(!hint) return;
  hint.classList.toggle('is-err',!!why);
  if(why){ input.value=''; hint.textContent=why; return; }
  hint.innerHTML=f?`${resIcon('file',15)}<b>${resEsc(f.name)}</b> · ${ccpFiles.what({ext:ccpFiles.ext(f.name)})} · ${ccpFiles.size(f.size)} <button type="button" class="res-file-x" onclick="resFileClear()">Remove</button>`:'Documents, PDFs, images and audio. Videos come later.';
}
function resFileClear(){ const i=$('#res-file'); if(i){ i.value=''; resFilePicked(i); i.focus(); } }
const resFind=id=>resAll().find(r=>r.id===id);
// public ↔ private (your own)
function resSetVis(id,vis){
  const list=resMine(), r=list.find(x=>x.id===id); if(!r) return;
  r.vis=vis==='private'?'private':'public';
  if(resSaveMine(list)){ resRefresh(); toast(r.vis==='private'?'Private now: only you can see it':'Public now: everyone at your college can see it'); }
}
// open a file here (a picture or audio in a window, a PDF in a new tab), or save it
async function resOpenFile(id){
  const r=resFind(id); if(!r||!r.file) return;
  const blob=await ccpFiles.get(r.file.id); if(!blob){ toast('This file isn’t in this browser','error'); return; }
  const url=URL.createObjectURL(blob), kind=ccpFiles.opens(r.file);
  if(kind==='pdf'){ window.open(url,'_blank','noopener'); setTimeout(()=>URL.revokeObjectURL(url),60e3); return; }
  $('#modal').innerHTML=`<div class="modal-head"><h3>${resEsc(r.file.name)}</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body res-view">${kind==='image'?`<img src="${url}" alt="${resEsc(r.title)}">`:`<audio controls src="${url}"></audio>`}</div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end"><button class="btn btn-ghost" onclick="resDownload('${resEsc(id)}')">${resIcon('down',16)}Download</button><button class="btn btn-primary" onclick="closeModal()">Close</button></div>`;
  $('#modal-root').classList.add('open');
}
async function resDownload(id){
  const r=resFind(id); if(!r||!r.file) return;
  const blob=await ccpFiles.get(r.file.id); if(!blob){ toast('This file isn’t in this browser','error'); return; }
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download=r.file.name; document.body.append(a); a.click();
  setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); },500);
}
/* ------------------------------------------------------------------ v2.7.0
   Edit a resource you shared.

   A resource could be shared and deleted but never corrected: a typo in the title or the wrong
   link meant deleting it and sharing it again. PUT /api/resources/{id} is new in v2.7.0 and is
   owner-or-admin on the server.

   A resource shared before v2.7.0 has no server id stored, and one that is private or has no
   link was never sent to the server at all. Those are edited in this browser only, and the
   window says so rather than implying everyone sees the change.
   ------------------------------------------------------------------ */
async function openEditResource(id){
  const r=resMine().find(x=>x.id===id);
  if(!r){ toast('You can only edit your own resources','error'); return; }
  const onServer=!!(r.serverId&&window.ccpApi&&ccpApi.isLive());
  const v=await ccpForm({
    title:'Edit this resource',
    body:onServer?'':'This one is only in this browser, so the change will not reach anyone else.',
    okText:'Save changes',
    fields:[
      { key:'title', label:'Title', value:r.title },
      { key:'course', label:'Course', type:'select', value:r.course, options:(typeof COURSES !== "undefined" ? COURSES : []).map((c) => [c.split(" ")[0], c]) },
      { key:'kind', label:'Kind', value:r.kind||'' },
      { key:'link', label:'Link', value:r.link||'', hint:'Leave it empty if there is only a file.' },
    ],
  });
  if(v===null) return;
  const title=String(v.title||'').trim();
  if(!title){ toast('Add a title','error'); return; }
  let link=String(v.link||'').trim();
  if(link&&!/^https?:\/\//i.test(link)&&/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(link)) link='https://'+link;
  if(link&&!resLinkOk(link)){ toast('That link doesn\u2019t look right \u2014 paste the full address (https://\u2026)','error'); return; }

  if(onServer){
    let res=null;
    try{ res=await ccpApi.updateResource(r.serverId,{ title, url:link, kind:String(v.kind||'').trim(), courseId:ccpApi.courseId(v.course) }); }catch(_){ res=null; }
    if(!res||!res.ok){
      const code=res&&res.status;
      toast(code===403?'That resource belongs to someone else, so nothing was saved.'
        :code===401?'Your sign-in has expired. Sign in again and try once more.'
        :code===404?'The server has no record of this resource. Nothing was changed.'
        :'The server did not save that'+(code?' (error '+code+')':'')+'. Nothing was changed.','error');
      return;
    }
  }
  const list=resMine(), hit=list.find(x=>x.id===id);
  if(!hit){ toast('That resource is gone','error'); return; }
  hit.title=title; hit.link=link; hit.course=v.course||hit.course; hit.kind=String(v.kind||'').trim()||hit.kind;
  if(!resSaveMine(list)) return;
  resRefresh();
  toast(onServer?'Resource saved':'Resource saved on this device');
}

// v2.3.0 (Saad): delete a resource you shared (v2.5.0 update 3: by its id; its file goes too; asked in a window)
function deleteResource(id){
  const r=resMine().find(x=>x.id===id);
  if(!r){ toast('You can only delete your own resources','error'); return; }
  $('#modal').innerHTML=`<div class="modal-head"><h3>Delete “${resEsc(r.title)}”?</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body"><p>It goes from Resources${r.file?', with its file':''}. This can’t be undone.</p></div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="res-del-yes" onclick="deleteResourceNow('${resEsc(id)}')">Delete</button></div>`;
  $('#modal-root').classList.add('open'); $('#res-del-yes').focus({preventScroll:true});
}
function deleteResourceNow(id){
  const list=resMine(), r=list.find(x=>x.id===id); closeModal(); if(!r) return;
  if(r.file) ccpFiles.del(r.file.id);
  // v2.5.0: also delete it on the server, or it comes straight back on the next sync.
  // No-ops offline and for resources that only ever existed in this browser.
  if(window.ccpApi&&ccpApi.isLive()) ccpApi.deleteResource(id).catch(()=>{});
  if(resSaveMine(list.filter(x=>x.id!==id))){ resRefresh(); toast('Resource deleted'); }
}
function saveSharedSetToMine(setId){
  const lib=LIBRARY.find(x=>String(x.id)===String(setId));
  if(!lib) return;
  // v2.5.0: record the save on the server too, so it follows the student to another device
  if(window.ccpApi&&ccpApi.isLive()) ccpApi.saveSharedSet(lib.id,true).catch(()=>{});
  try{
    const meKey=(typeof authUser==='object'&&authUser&&authUser.academicId)||'';
    if(meKey){
      const cur=JSON.parse(localStorage.getItem('ccp.savedSets.'+meKey)||'[]');
      if(!cur.includes(lib.id)){ cur.push(lib.id); localStorage.setItem('ccp.savedSets.'+meKey,JSON.stringify(cur)); }
    }
  }catch(_){}
  if(!SETS.some(x=>String(x.id)===String(lib.id))){
    SETS.push({
      id:lib.id,
      title:lib.title,
      course:lib.course,
      color:SETCOLORS[SETS.length%SETCOLORS.length],
      prog:0,
      isPublic:true,
      vis:'public',
      _saved:true,
      cards:lib.rawCards&&lib.rawCards.length?lib.rawCards:[{id:1,q:lib.title,a:'Saved set'}]
    });
  }
  if(window.ccpApi&&ccpApi.isLive()&&typeof authUser==='object'&&authUser&&authUser.id){
    ccpApi.req('/sets/'+encodeURIComponent(lib.id)+'/save',{method:'POST',body:{userId:authUser.id}});
  }
  toast('Saved “'+resEsc(lib.title)+'” to your sets');
}
