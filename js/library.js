"use strict";
/* ---- LIBRARY ---- */
function renderLibrary(v){
  const term=(state.params.term||'').toLowerCase();
  const list=LIBRARY.filter(l=>!term||l.title.toLowerCase().includes(term)||l.course.toLowerCase().includes(term));
  v.innerHTML=`
    <div class="section-head" style="margin-top:0"><div><h2>Library</h2><div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">Study sets shared by students and clubs at your college.</div></div></div>
    <div class="lib-search">${svg('search',19)}<input placeholder="Search sets or courses…" value="${state.params.term||''}" oninput="libSearch(this.value)" autofocus></div>
    <div class="grid">
      ${list.map(l=>`<div class="card match-card">
        <div class="set-swatch" style="width:46px;height:46px;background:${courseColor(l.course)}">${l.course.replace(/[^0-9]/g,'').slice(0,3)}</div>
        <div style="flex:1;min-width:0">
          <div class="row" style="gap:9px"><strong>${l.title}</strong><span class="chip course">${l.course}</span></div>
          <div class="muted" style="font-size:calc(13px * var(--ts, 1));margin-top:3px">by ${l.author} · ${l.cards} cards · ${l.saves} saves</div>
          <div class="stars" style="margin-top:5px">${'★'.repeat(l.rating)}${'☆'.repeat(5-l.rating)}</div>
        </div>
        <button class="btn btn-ghost btn-sm" onclick="toast('Saved “${l.title}” to your sets')">Save</button>
      </div>`).join('')||'<p class="muted">No sets match your search.</p>'}
    </div>`;
}
function libSearch(t){ state.params.term=t; const list=LIBRARY.filter(l=>!t||l.title.toLowerCase().includes(t.toLowerCase())||l.course.toLowerCase().includes(t.toLowerCase()));
  // light re-render of results only to keep focus
  const grid=document.querySelector('#view .grid'); if(!grid)return;
  grid.innerHTML=list.map(l=>`<div class="card match-card">
    <div class="set-swatch" style="width:46px;height:46px;background:${courseColor(l.course)}">${l.course.replace(/[^0-9]/g,'').slice(0,3)}</div>
    <div style="flex:1;min-width:0"><div class="row" style="gap:9px"><strong>${l.title}</strong><span class="chip course">${l.course}</span></div>
    <div class="muted" style="font-size:calc(13px * var(--ts, 1));margin-top:3px">by ${l.author} · ${l.cards} cards · ${l.saves} saves</div>
    <div class="stars" style="margin-top:5px">${'★'.repeat(l.rating)}${'☆'.repeat(5-l.rating)}</div></div>
    <button class="btn btn-ghost btn-sm" onclick="toast('Saved “${l.title}” to your sets')">Save</button></div>`).join('')||'<p class="muted">No sets match your search.</p>';
}
