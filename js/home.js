"use strict";
/* ---- HOME ---- */
function renderHome(v){
  const cont=SETS.slice(0,3);
  v.innerHTML=`
    <div class="hero">
      <div class="eyebrow" style="color:rgba(255,255,255,.8)">Welcome</div>
      <h2>Study together on Zameel.</h2>
      <p>Create a study set, quiz your classmates live, and find someone to study with.</p>
      <button class="btn btn-accent" onclick="go('sets')">${svgFill('sets')}Create a study set</button>
      <div class="hero-stats">
        <div class="hstat"><div class="n">${SETS.length}</div><div class="l">Study sets</div></div>
        <div class="hstat"><div class="n">${ROOMS.filter(r=>r.live).length}</div><div class="l">Rooms live now</div></div>
        <div class="hstat"><div class="n">${PARTNERS.length}</div><div class="l">Study partners</div></div>
      </div>
    </div>
    <div class="home-grid">
      <div class="card pad">
        <div class="section-head" style="margin-top:0"><h2>Continue studying</h2><button class="btn btn-ghost btn-sm" onclick="go('sets')">All sets</button></div>
        <div class="mini">
          ${cont.length?(cont.map(s=>`<button class="setrow" onclick="openSet(${s.id})">
            <div class="set-swatch" style="background:${s.color}">${s.course.replace(/[^0-9]/g,'').slice(0,3)}</div>
            <div style="flex:1;min-width:0">
              <div class="t">${s.title}</div>
              <div class="m">${s.course} · ${s.cards.length} cards</div>
              <div class="progress"><span style="width:${s.prog}%"></span></div>
            </div>
          </button>`).join('')):'<p class="muted" style="padding:4px 2px">No study sets yet — create one to start.</p>'}
        </div>
      </div>
      <div class="card pad">
        <div class="section-head" style="margin-top:0"><h2>Study partners</h2><button class="btn btn-ghost btn-sm" onclick="go('partner')">Find</button></div>
        ${PARTNERS.length?(PARTNERS.slice(0,3).map(p=>`<div class="partner-mini">
          <div class="pm-av" style="background:${p.color}">${initials(p.name)}</div>
          <div style="flex:1;min-width:0"><div class="pm-t">${p.name}</div><div class="pm-s">${p.course} · ${goalText(p.goal)}</div></div>
          <span class="goal-tag goal-${p.goal}">${goalShort(p.goal)}</span>
        </div>`).join('')):'<p class="muted" style="padding:4px 2px">No study partners yet.</p>'}
      </div>
    </div>`;
}
