"use strict";
/* ---- RESOURCES (shared study materials) ---- */
function renderResources(v){
  v.innerHTML=`
    <div class="section-head" style="margin-top:0"><div><h2>Resources</h2><div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">Share study materials with your classmates and find what others posted.</div></div></div>
    <div class="card pad" style="margin-bottom:20px">
      <h3 style="margin-bottom:14px">Share a resource</h3>
      <div class="form-grid">
        <div class="field"><label>Course</label><select id="res-course">${COURSES.map(c=>`<option value="${c.split(' ')[0]}">${c}</option>`).join('')}</select></div>
        <div class="field"><label>Kind</label><select id="res-kind"><option>Notes</option><option>Summary</option><option>Past paper</option><option>Slides</option><option>Link</option><option>Other</option></select></div>
      </div>
      <div class="field" style="margin-top:14px"><label>Title</label><input id="res-title" placeholder="e.g. Chapter 3 summary"></div>
      <div class="field" style="margin-top:14px"><label>Link (optional)</label><input id="res-link" placeholder="https://…"></div>
      <button class="btn btn-primary" style="margin-top:16px" onclick="addResource()">${svg('plus',17)}Share resource</button>
    </div>
    <div class="section-head"><h2 style="font-size:calc(18px * var(--ts, 1))">Shared by classmates</h2><span class="muted" style="font-size:calc(13px * var(--ts, 1))">${RESOURCES.length} item${RESOURCES.length!==1?'s':''}</span></div>
    <div class="grid">
      ${RESOURCES.length?RESOURCES.map(r=>`<div class="card res-card">
        <div class="row" style="gap:8px;margin-bottom:7px"><span class="chip course">${r.course}</span><span class="chip">${r.kind}</span></div>
        <h3 style="font-size:calc(15.5px * var(--ts, 1))">${r.title}</h3>
        <div class="muted" style="font-size:calc(12.5px * var(--ts, 1));margin-top:5px">by ${r.author}</div>
        <div style="margin-top:13px">${r.link?`<a class="btn btn-ghost btn-sm" href="${r.link}" target="_blank" rel="noopener">Open link</a>`:`<button class="btn btn-ghost btn-sm" onclick="toast('This is where the file download will go.')">Download</button>`}</div>
      </div>`).join(''):'<p class="muted">No resources yet — be the first to share one above.</p>'}
    </div>`;
}
function addResource(){
  const title=$('#res-title').value.trim(); if(!title){ toast('Add a title'); return; }
  RESOURCES.unshift({course:$('#res-course').value,kind:$('#res-kind').value,title,link:$('#res-link').value.trim(),author:'You'});
  toast('Resource shared'); render();
}
