"use strict";
/* ---- HOME ---- */
function renderHome(v){
  const cont=SETS.slice(0,3);
  // Logged-in only: when auth.js has loaded, CCP_* exists -> show top instructors + more student reviews.
  // (Logged out, the whole .app is hidden by the gate, so this never shows on the public landing.)
  const extra = (typeof CCP_INSTRUCTORS!=='undefined') ? `
    <div class="section-head" style="margin-top:30px"><h2>Top instructors</h2><button class="btn btn-ghost btn-sm" onclick="go('partner')">Find a partner</button></div>
    <p class="muted" style="margin:-8px 0 14px;font-size:calc(14px * var(--ts, 1))">The #1 student in each of your courses — learn from someone who already aced it.</p>
    <div class="lp-cards c3">${CCP_INSTRUCTORS.map(homeInsCard).join('')}</div>
    <div class="section-head" style="margin-top:32px"><h2>What students say</h2></div>
    <div class="lp-cards c3">${typeof rateCard==='function'?CCP_RATINGS.slice(0,3).map(rateCard).join(''):''}</div>` : '';
  v.innerHTML=`
    <div class="hero">
      <div class="eyebrow" style="color:rgba(255,255,255,.8)">Welcome</div>
      <h2>Study together on CCP.</h2>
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
    </div>${extra}`;
}

/* Top-instructor card for the logged-in home. Same look as the landing's insCard,
   but the CTA goes to Find a Partner (not the register modal). */
function homeInsCard(i){ return `<div class="ins">
  <div class="ins-top"><span class="ins-av" style="background:${i.color}">${initials(i.name)}</span>
    <div><div class="ins-name">${i.name}</div><div class="ins-rank">${i.rank}</div></div></div>
  <div class="ins-meta"><span class="ins-stars">★ ${i.rating.toFixed(1)}</span><span>${i.sessions} sessions</span></div>
  <div class="ins-cta"><button class="btn btn-ghost btn-sm" style="width:100%;justify-content:center" onclick="go('partner')">Get help</button></div>
</div>`; }
