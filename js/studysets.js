"use strict";
/* ---- STUDY SETS ---- */
const setIsPublic = (s) => !(s && (s.isPublic === false || s.vis === "private"));
const setIsMine = (s) => {
  if (!s) return false;
  if (s.builtIn) return false; // v2.6.0: a course set (js/course-sets.js) belongs to everyone
  if (!s.ownerId) return true;
  const uid = (typeof authUser === "object" && authUser && authUser.id) || null;
  return !uid || s.ownerId === uid;
};

// v2.6.0: text from a card or a set is shown as text, never run as HTML
// (a card such as "If a <form> tag…" broke the page, and a shared set could carry a script)
const ssEsc=(s)=>String(s==null?'':s).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
const SS_KIND={mc:'Multiple choice',tf:'True or false',type:'Fill in the blank'};

function setCardHTML(s){
  const pub=setIsPublic(s), mine=setIsMine(s);
  return `<div class="card set-card" onclick="openSet(${s.id})">
        <div class="set-top" style="background:${ssEsc(s.color)}">
          <span class="count">${s.cards.length} ${s.builtIn?'questions':'cards'}</span>
          <span class="set-vis-chip" title="${s.builtIn?'Course set — ready-made for everyone at your college':pub?'Public — everyone at your college can see it in Resources':'Private — only you can see it'}">${s.builtIn?'⭐ Course set':pub?'🌐 Public':'🔒 Private'}</span>
          <span style="font-family:var(--f-display);font-weight:800;opacity:.9">${ssEsc(s.course)}</span>
        </div>
        <div class="set-body">
          <h3>${ssEsc(s.title)}</h3>
          <div class="progress"><span style="width:${s.prog}%"></span></div>
          <div class="set-meta"><span>${s.prog}% learned</span><span>·</span><span>${s.builtIn?'By '+ssEsc(s.author||'CCP Team'):pub?'Public':'Private'}</span></div>
          ${s.builtIn?'':`<div class="row" style="margin-top:12px;gap:6px;flex-wrap:wrap">
            ${mine?`<button type="button" class="btn btn-ghost btn-sm" style="min-height:38px" onclick="event.stopPropagation(); openEditSet(${s.id})">\u270E Edit</button>`:''}
            ${mine?`<button type="button" class="btn btn-ghost btn-sm" style="min-height:38px" onclick="event.stopPropagation(); toggleSetVis(${s.id})">${pub?'🔒 Make private':'🌐 Make public'}</button>`:''}
            <button type="button" class="btn btn-ghost btn-sm" style="color:var(--bad);min-height:38px" onclick="event.stopPropagation(); deleteStudySet(${s.id})">Delete set</button>
          </div>`}
        </div>
      </div>`;
}

function renderSets(v){
  if(state.params.open){ return renderSetDetail(v, SETS.find(s=>s.id===state.params.open)); }
  // first visit (no sets of their own yet): explain Study Sets + how to make one, then the course sets
  if(!SETS.some(s=>!s.builtIn)){
    renderSetsStart(v);
    const course=SETS.filter(s=>s.builtIn);
    if(course.length) v.insertAdjacentHTML('beforeend',`<section class="ss-course" aria-labelledby="ss-ch">
      <div class="section-head"><div><h2 id="ss-ch">Course sets</h2><div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">Ready-made from the course slides. Study them, or host one as a live quiz.</div></div></div>
      <div class="sets-grid">${course.map(setCardHTML).join('')}</div></section>`);
    return;
  }
  v.innerHTML=`
    <div class="section-head" style="margin-top:0">
      <div><h2>Study Sets</h2><div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">Create sets of flashcards, then study, quiz, or go live with them.</div></div>
      <button class="btn btn-primary" onclick="openCreate()">${svg('plus',17)}New set</button>
    </div>
    <div class="sets-grid">
      ${SETS.map(setCardHTML).join('')}
      <div class="card new-set" onclick="openCreate()"><div class="plus">${svg('plus',22)}</div><div style="font-weight:700">New study set</div></div>
    </div>`;
}

/* ---- empty state (no sets yet): getting-started panel + clearly-labelled example flashcard ---- */
const SS_ICON={
  pencil:'<path d="M15.5 5.5l3 3M4 20l3.6-.7L19 7.9a1.8 1.8 0 0 0-2.5-2.5L5.7 16.4z"/>',
  cards:'<rect x="3" y="7" width="13.5" height="13.5" rx="2.5"/><path d="M7.5 4H18a2.5 2.5 0 0 1 2.5 2.5V17"/>',
  bolt:'<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  eye:'<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
};
const ssIcon=(n,w=22)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SS_ICON[n]}</svg>`;
const SS_ART=`<svg class="ss-art" viewBox="0 0 360 240" aria-hidden="true">
  <path d="M60 150c-14-40 18-82 70-92 52-10 120-14 158 22 36 34 20 92-30 112-44 18-120 22-168-4-18-10-26-24-30-38z" fill="currentColor" opacity=".16"/>
  <g transform="rotate(8 250 150)"><rect x="196" y="104" width="124" height="88" rx="14" fill="#fff" opacity=".85"/><path d="M212 134h80M212 150h60M212 166h72" stroke="currentColor" stroke-opacity=".25" stroke-width="6" stroke-linecap="round"/></g>
  <g transform="rotate(-14 160 120)"><rect x="96" y="62" width="150" height="112" rx="16" fill="#fff" stroke="currentColor" stroke-opacity=".12"/>
    <text x="171" y="132" text-anchor="middle" font-family="Bricolage Grotesque,system-ui,sans-serif" font-weight="800" font-size="64" fill="currentColor">?</text>
    <path d="M116 150h66M116 162h46" stroke="currentColor" stroke-opacity=".28" stroke-width="7" stroke-linecap="round"/></g>
  <g stroke-width="7" stroke-linecap="round" fill="none"><path d="M82 70l22 26M120 52l-6 30M62 108l22-2" stroke="#fb6a4a"/><path d="M292 74l-10 22M316 102l-20 6" stroke="currentColor" stroke-opacity=".5"/></g>
</svg>`;

function renderSetsStart(v){
  v.innerHTML=`
  <div class="ss-wrap">
    <section class="ss-start" aria-labelledby="ss-h">
      <div class="ss-eyebrow">Create your first study set</div>
      <h2 id="ss-h" class="ss-headline">Start small.<br><span>Learn more.</span></h2>
      <p class="ss-lead">Turn your notes into flashcards, then quiz yourself or play live with classmates.</p>
      ${SS_ART}
      <button class="btn btn-accent ss-cta" onclick="openCreate()">${svg('plus',20)}Create study set</button>
      <ul class="ss-feats">
        <li><span class="ss-fi">${ssIcon('pencil',20)}</span>Add your<br>own content</li>
        <li><span class="ss-fi">${ssIcon('cards',20)}</span>Study as<br>flashcards</li>
        <li><span class="ss-fi">${ssIcon('bolt',20)}</span>Quiz yourself or<br>host it live</li>
      </ul>
    </section>

    <section class="ss-example card" aria-labelledby="ss-eh">
      <div class="ss-eyebrow">Example preview</div>
      <h3 id="ss-eh" class="ss-ex-title">Here’s what a study set looks like</h3>
      <p class="ss-ex-sub">Each set is a list of cards. Review them as flashcards, or test yourself with Quiz me.</p>

      <div class="ss-stack" role="img" aria-label="Example flashcard: question and answer">
        <i class="ss-back b1"></i><i class="ss-back b2"></i>
        <div class="ss-q">
          <div class="between"><span class="ss-small">Question 1 of 1 (example)</span><span class="ss-tag">Flashcard</span></div>
          <div class="ss-qtext">What is the time complexity of binary search on a sorted array?</div>
          <div class="ss-reveal">${ssIcon('eye',18)}<span>Tap to reveal the answer</span><svg viewBox="0 0 60 20" width="52" height="18" fill="none" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"><path d="M2 4c18 12 34 12 52 3M46 2l9 5-9 6"/></svg></div>
        </div>
        <div class="ss-a">
          <span class="ss-atag">Answer (example)</span>
          <p>O(log n). Each comparison halves the remaining search range, so the number of steps grows logarithmically with the size of the array.</p>
        </div>
      </div>

      <div class="ss-eyebrow ss-steps-h">Get started in 3 simple steps</div>
      <ol class="ss-steps">
        <li><b>1</b><div><strong>Add your content</strong><span>Write a question and its answer. Add as many cards as you like.</span></div></li>
        <li><b>2</b><div><strong>Create your set</strong><span>Give it a title, pick your course, then press Create study set.</span></div></li>
        <li><b>3</b><div><strong>Study your way</strong><span>Open it to flip flashcards, try Quiz me, or host it live.</span></div></li>
      </ol>
    </section>
  </div>`;
}
function openSet(id){ go('sets',{open:id,mode:'cards',idx:0,flip:false}); }

function renderSetDetail(v,s){
  if(!s){ go('sets'); return; }
  const mode=state.params.mode||'cards';
  const pub=setIsPublic(s), mine=setIsMine(s);
  v.innerHTML=`
    <button class="back-link" onclick="go('sets')">${svg('back',16)} All sets</button>
    <div class="between ss-detail-head" style="margin-bottom:6px">
      <div><div class="row" style="gap:8px"><span class="chip course">${ssEsc(s.course)}</span><span class="chip">${s.builtIn?'⭐ Course set':pub?'🌐 Public':'🔒 Private'}</span></div><h2 style="font-size:calc(24px * var(--ts, 1));margin-top:8px">${ssEsc(s.title)}</h2></div>
      <div class="row" style="gap:8px">
        ${mine?`<button class="btn btn-ghost btn-sm" onclick="openEditSet(${s.id})">\u270E Edit</button>`:''}
        ${mine?`<button class="btn btn-ghost btn-sm" onclick="toggleSetVis(${s.id})">${pub?'🔒 Make private':'🌐 Make public'}</button>`:''}
        <button class="btn btn-accent" onclick="hostFromSet(${s.id})">${svgFill('quiz')}Host live</button>
      </div>
    </div>
    <div class="mode-tabs">
      <button class="mode-tab ${mode==='cards'?'active':''}" onclick="setMode(${s.id},'cards')">Flashcards</button>
      <button class="mode-tab ${mode==='quiz'?'active':''}" onclick="setMode(${s.id},'quiz')">Quiz me</button>
    </div>
    <div id="mode-area"></div>`;
  if(mode==='cards') renderFlash(s); else renderSelfQuiz(s);
}
function setMode(id,mode){ go('sets',{open:id,mode,idx:0,flip:false}); }

function renderFlash(s){
  const idx=state.params.idx||0, flip=state.params.flip||false, c=s.cards[idx];
  const tall=!!(c.img||(c.kind==='mc'&&Array.isArray(c.opts)));
  $('#mode-area').innerHTML=`
    <div class="flash-wrap">
      <div class="flash ${flip?'flipped':''}${tall?' is-tall':''}" id="flash" onclick="flipCard()">
        <div class="flash-inner">
          <div class="flash-face"><span class="tag">${SS_KIND[c.kind]||'Question'}</span>
            ${c.img?`<img class="flash-img" src="${ssEsc(c.img)}" alt="${ssEsc(c.alt||'')}" draggable="false">`:''}
            <div class="txt">${ssEsc(c.q)}</div>
            ${c.kind==='mc'&&Array.isArray(c.opts)?`<ol class="flash-opts" type="A">${c.opts.map(o=>`<li>${ssEsc(o)}</li>`).join('')}</ol>`:''}
            <div class="hint">Tap to reveal answer</div></div>
          <div class="flash-face flash-back"><span class="tag">Answer</span><div class="txt">${ssEsc(c.a)}</div>${c.why?`<p class="flash-why">${ssEsc(c.why)}</p>`:''}</div>
        </div>
      </div>
      <div class="flash-nav">
        <button class="icon-btn" onclick="flashStep(-1)" ${idx===0?'disabled':''}>${svg('back',18)}</button>
        <span class="flash-count">${idx+1} / ${s.cards.length}</span>
        <button class="icon-btn" onclick="flashStep(1)" ${idx===s.cards.length-1?'disabled':''} style="transform:rotate(180deg)">${svg('back',18)}</button>
      </div>
    </div>`;
}
function flipCard(){ state.params.flip=!state.params.flip; renderFlash(SETS.find(s=>s.id===state.params.open)); }
function flashStep(d){ const s=SETS.find(x=>x.id===state.params.open); state.params.idx=Math.max(0,Math.min(s.cards.length-1,(state.params.idx||0)+d)); state.params.flip=false; renderFlash(s); }

function renderSelfQuiz(s){
  const q=state.params.qz||(state.params.qz={i:0,score:0,answered:false,order:shuffle(s.cards.map((_,i)=>i))});
  if(q.i>=s.cards.length){
    $('#mode-area').innerHTML=`<div class="card pad" style="text-align:center;max-width:460px;margin:10px auto">
      <div class="pm-av" style="width:60px;height:60px;margin:0 auto 12px;background:var(--good);font-size:calc(24px * var(--ts, 1))">${svg('check',26)}</div>
      <h2 style="font-size:calc(24px * var(--ts, 1))">You scored ${q.score} / ${s.cards.length}</h2>
      <p class="muted">${q.score===s.cards.length?'Perfect run — this set is locked in.':'Nice work. Review the misses and go again.'}</p>
      <button class="btn btn-primary" style="margin-top:12px" onclick="setMode(${s.id},'quiz')">Try again</button>
    </div>`; return;
  }
  const card=s.cards[q.order[q.i]];
  // v2.6.0: a written question (js/course-sets.js) uses its own options, True/False, or a typed answer
  const typed=card.kind==='type';
  const opts=card.kind==='tf'?['True','False']:card.kind==='mc'&&Array.isArray(card.opts)?shuffle([...card.opts]):buildOptions(s,card);
  $('#mode-area').innerHTML=`
    <div class="quiz-box">
      <div class="between" style="margin-bottom:10px"><span class="eyebrow">Question ${q.i+1} of ${s.cards.length}${SS_KIND[card.kind]?' · '+SS_KIND[card.kind]:''}</span><span class="chip">Score ${q.score}</span></div>
      ${card.img?`<img class="quiz-img" src="${ssEsc(card.img)}" alt="${ssEsc(card.alt||'')}" draggable="false">`:''}
      <div class="quiz-q">${ssEsc(card.q)}</div>
      ${typed?`<form class="quiz-type" id="qz-type" onsubmit="event.preventDefault(); answerSelfText()">
          <input id="qz-in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Type one word" aria-label="Your answer">
          <button class="btn btn-primary" type="submit">Check</button></form>`
        :`<div class="quiz-opts" id="opts">
        ${opts.map((o,i)=>`<button class="opt" onclick="answerSelf(${i})"><span class="k" style="background:var(--q${i+1})">${'ABCD'[i]}</span>${ssEsc(o)}</button>`).join('')}
      </div>`}
      <div class="quiz-foot"><span class="muted" id="qz-fb"></span><button class="btn btn-ghost" id="qz-next" style="display:none" onclick="nextSelf()">Next →</button></div>
      <p class="quiz-why" id="qz-why" hidden></p>
    </div>`;
  state.params._correct=card.kind==='tf'?(/^true$/i.test(String(card.a).trim())?0:1):opts.indexOf(card.a);
  state.params._card=card;
  if(typed) setTimeout(()=>{ const inp=$('#qz-in'); if(inp) inp.focus(); },60);
}
function answerSelf(i){
  const q=state.params.qz, correct=state.params._correct;
  if(q.answered) return; q.answered=true;
  const btns=document.querySelectorAll('#opts .opt');
  btns.forEach((b,bi)=>{ b.classList.add('disabled'); if(bi===correct)b.classList.add('correct'); if(bi===i&&i!==correct)b.classList.add('wrong'); });
  selfResult(i===correct,'Not quite — see the highlighted answer.');
}
// a fill-in-the-blank question in Quiz me: the same check as the live quiz (capital letters don't matter)
function answerSelfText(){
  const q=state.params.qz, card=state.params._card||{};
  if(q.answered) return;
  const inp=$('#qz-in'), val=(inp&&inp.value||'').trim();
  if(!val){ if(inp) inp.focus(); return; }
  q.answered=true;
  const norm=typeof lqgNorm==='function'?lqgNorm:(x)=>String(x||'').toLowerCase().trim();
  const accepts=[card.a,...(card.accept||[])].map(norm).filter(Boolean);
  const ok=typeof lqgJudgeStrict==='function'?lqgJudgeStrict(val,accepts):accepts.includes(norm(val));
  if(inp){ inp.disabled=true; inp.classList.add(ok?'is-ok':'is-bad'); }
  const btn=document.querySelector('#qz-type button'); if(btn) btn.disabled=true;
  selfResult(ok,'Not quite. The answer is “'+String(card.a)+'”.');
}
function selfResult(ok,wrongMsg){
  const q=state.params.qz, card=state.params._card||{};
  if(ok){ q.score++; $('#qz-fb').textContent='Correct!'; $('#qz-fb').style.color='var(--good)'; }
  else{ $('#qz-fb').textContent=wrongMsg; $('#qz-fb').style.color='var(--bad)'; }
  const why=$('#qz-why'); if(why&&card.why){ why.textContent=card.why; why.hidden=false; }
  const curSet=SETS.find(x=>x.id===state.params.open);
  if(curSet){
    curSet.prog=Math.min(100,Math.round((q.score/Math.max(1,curSet.cards.length))*100));
    if(window.ccpApi&&ccpApi.isLive()&&!curSet.builtIn) ccpApi.saveSetProgress(curSet.id,q.score,q.i+1);
  }
  $('#qz-next').style.display='inline-flex';
}
function nextSelf(){ const s=SETS.find(x=>x.id===state.params.open); state.params.qz.i++; state.params.qz.answered=false; renderSelfQuiz(s); }

/* ---- create set modal ---- */
function openCreate(){
  const m=$('#modal');
  m.innerHTML=`
    <div class="modal-head"><h3>New study set</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <div class="field" style="margin-bottom:14px"><label>Title</label><input id="ns-title" placeholder="e.g. Transport Layer basics"></div>
      <div class="field" style="margin-bottom:14px"><label>Course</label><select id="ns-course">${COURSES.map(c=>`<option value="${c.split(' ')[0]}">${c}</option>`).join('')}</select></div>
      <fieldset class="res-vis-f" style="margin-bottom:14px"><legend>Who can see it</legend>
        <label class="res-vis-o"><input type="radio" name="ns-vis" value="public" checked><span>${typeof resIcon==='function'?resIcon('globe',18):''}<span><b>Public</b><small>Everyone at your college, in Resources → Study sets</small></span></span></label>
        <label class="res-vis-o"><input type="radio" name="ns-vis" value="private"><span>${typeof resIcon==='function'?resIcon('lock',18):''}<span><b>Private</b><small>Only you</small></span></span></label>
      </fieldset>
      <label style="font-size:calc(12.5px * var(--ts, 1));font-weight:700;color:var(--muted)">Cards</label>
      <div id="qa-list" style="margin-top:8px"></div>
      <button class="btn btn-ghost btn-sm" onclick="addQA()" style="margin-top:4px">${svg('plus',15)}Add card</button>
    </div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;position:sticky;bottom:0;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveSet()">Create set</button>
    </div>`;
  $('#qa-list').innerHTML=''; addQA(); addQA(); addQA();
  $('#modal-root').classList.add('open');
}
/* v2.7.0: one row serves a new card and one being edited. A card already on the server carries
   its id in data-cid, so saveSetEdits() can tell an edit from an addition, and a removed row
   from a card that was never there. */
function addQA(card){
  const wrap=$('#qa-list'); const row=document.createElement('div'); row.className='qa-pair';
  if(card&&card.id!=null&&card.id!=='') row.dataset.cid=String(card.id);
  row.innerHTML=`<input placeholder="Question / term"><input placeholder="Answer"><button class="qa-del" onclick="this.parentNode.remove()">\u2715</button>`;
  if(card){ const i=row.querySelectorAll('input'); i[0].value=card.q==null?'':card.q; i[1].value=card.a==null?'':card.a; }
  wrap.appendChild(row);
}
function saveSet(){
  const title=$('#ns-title').value.trim()||'Untitled set'; const course=$('#ns-course').value;
  const cards=[...document.querySelectorAll('#qa-list .qa-pair')].map(r=>{const i=r.querySelectorAll('input');return {q:i[0].value.trim(),a:i[1].value.trim()};}).filter(c=>c.q&&c.a);
  if (!cards.length) {
  toast('Add at least one card', 'error');
  return;
}
  const isPub=(document.querySelector('input[name="ns-vis"]:checked')||{}).value!=='private';
  const uid=(typeof authUser==='object'&&authUser&&authUser.id)||null;
  const newSet={id:nextSetId++,title,course,color:SETCOLORS[SETS.length%SETCOLORS.length],prog:0,ownerId:uid,isPublic:isPub,vis:isPub?'public':'private',cards};
  SETS.unshift(newSet);
  syncSetToLibrary(newSet);
  if(window.ccpApi&&ccpApi.isLive()) ccpApi.createSet(newSet).then(()=>{ syncSetToLibrary(newSet); if(state.section==='sets') render(); });
  closeModal(); go('sets'); toast(isPub?'Public study set created':'Private study set created (only you can see it)');
}
/* ------------------------------------------------------------------ v2.7.0
   Edit a study set after it has been made.

   Until now a set was final once created: its title, its course, who could see it and every
   card were fixed, and the only way to fix a typo was to delete the set and type it all again,
   losing everyone's saves and progress with it. The server could already do all of this
   (PUT /api/sets/{id}, POST /api/sets/{id}/cards, PUT and DELETE /api/cards/{id}) - the app
   simply never asked. An admin can edit anyone's set from Admin -> Watch -> Study sets.
   ------------------------------------------------------------------ */
function openEditSet(id){
  const s=SETS.find(x=>String(x.id)===String(id));
  if(!s){ toast('Study set not found','error'); return; }
  if(s.builtIn){ toast('Course sets come with CCP, so they cannot be edited','info'); return; }
  if(!setIsMine(s)){ toast('That set belongs to someone else','error'); return; }
  const pub=setIsPublic(s);
  const m=$('#modal');
  m.innerHTML=`
    <div class="modal-head"><h3>Edit study set</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">\u2715</button></div>
    <div class="modal-body">
      <div class="field" style="margin-bottom:14px"><label>Title</label><input id="ns-title" value="${ssEsc(s.title)}" placeholder="e.g. Transport Layer basics"></div>
      <div class="field" style="margin-bottom:14px"><label>Course</label><select id="ns-course">${COURSES.map(c=>{const code=c.split(' ')[0];return `<option value="${code}"${code===s.course?' selected':''}>${c}</option>`;}).join('')}</select></div>
      <fieldset class="res-vis-f" style="margin-bottom:14px"><legend>Who can see it</legend>
        <label class="res-vis-o"><input type="radio" name="ns-vis" value="public"${pub?' checked':''}><span>${typeof resIcon==='function'?resIcon('globe',18):''}<span><b>Public</b><small>Everyone at your college, in Resources \u2192 Study sets</small></span></span></label>
        <label class="res-vis-o"><input type="radio" name="ns-vis" value="private"${pub?'':' checked'}><span>${typeof resIcon==='function'?resIcon('lock',18):''}<span><b>Private</b><small>Only you</small></span></span></label>
      </fieldset>
      <label style="font-size:calc(12.5px * var(--ts, 1));font-weight:700;color:var(--muted)">Cards</label>
      <div id="qa-list" style="margin-top:8px"></div>
      <button class="btn btn-ghost btn-sm" onclick="addQA()" style="margin-top:4px">${svg('plus',15)}Add card</button>
      <p class="hint" style="margin-top:10px">Removing a card here deletes it for everyone who saved this set.</p>
    </div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;position:sticky;bottom:0;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="ns-save" onclick="saveSetEdits('${ssEsc(String(s.id))}')">Save changes</button>
    </div>`;
  $('#qa-list').innerHTML='';
  (s.cards||[]).forEach(c=>addQA(c));
  if(!(s.cards||[]).length) addQA();
  $('#modal-root').classList.add('open');
}
async function saveSetEdits(id){
  const s=SETS.find(x=>String(x.id)===String(id));
  if(!s){ toast('Study set not found','error'); return; }
  const title=$('#ns-title').value.trim()||'Untitled set';
  const course=$('#ns-course').value;
  const isPub=(document.querySelector('input[name="ns-vis"]:checked')||{}).value!=='private';
  const rows=[...document.querySelectorAll('#qa-list .qa-pair')].map(r=>{
    const i=r.querySelectorAll('input');
    return { cid:r.dataset.cid||'', q:i[0].value.trim(), a:i[1].value.trim() };
  }).filter(c=>c.q&&c.a);
  if(!rows.length){ toast('A set needs at least one card','error'); return; }

  const btn=document.getElementById('ns-save');
  if(btn){ btn.disabled=true; btn.textContent='Saving\u2026'; }
  const undo=()=>{ if(btn){ btn.disabled=false; btn.textContent='Save changes'; } };

  const live=!!(window.ccpApi&&ccpApi.isLive());
  const kept=rows.map(r=>String(r.cid)).filter(Boolean);
  const removed=(s.cards||[]).map(c=>c.id).filter(c=>c!=null&&c!=='').map(String).filter(cid=>!kept.includes(cid));

  if(live){
    // The set itself first: if the server says no, nothing on screen has changed yet.
    const r=await ccpApi.updateSet(s.id,{ title, courseId:ccpApi.courseId(course), isPublic:isPub });
    if(!r||!r.ok){
      const code=r&&r.status;
      toast(code===403?'That set belongs to someone else, so nothing was saved.'
        :code===401?'Your sign-in has expired. Sign in again and try once more.'
        :code===404?'The server has no record of this set. Reload the page.'
        :'The server did not save that'+(code?' (error '+code+')':'')+'. Nothing was changed.','error');
      undo(); return;
    }
    // Then the cards, counting what did not go through rather than assuming it all did.
    let bad=0;
    for(let i=0;i<rows.length;i++){
      const c=rows[i];
      if(c.cid){
        const cr=await ccpApi.updateCard(c.cid,c.q,c.a,i+1);
        if(!cr||!cr.ok) bad++;
      }else{
        const cr=await ccpApi.addCard(s.id,c.q,c.a,i+1);
        if(cr&&cr.ok&&cr.data&&cr.data.id!=null) c.cid=cr.data.id; else bad++;
      }
    }
    for(const cid of removed){
      const dr=await ccpApi.deleteCard(cid);
      if(!dr||!dr.ok) bad++;
    }
    if(bad) toast(bad+' of the cards did not save. Reload the page to see what the server really has.','error');
  }

  s.title=title; s.course=course;
  s.isPublic=isPub; s.vis=isPub?'public':'private';
  s.cards=rows.map(c=>({ ...(c.cid?{id:c.cid}:{}), q:c.q, a:c.a }));
  syncSetToLibrary(s);
  closeModal();
  if(state.section==='sets') go('sets');
  toast(live?'Study set saved':'Study set saved on this device');
}

function syncSetToLibrary(s){
  if(!s) return;
  const idx=LIBRARY.findIndex(l=>String(l.id)===String(s.id));
  if(setIsPublic(s)){
    const entry={id:s.id,title:s.title,course:s.course,author:setIsMine(s)?'You':'Classmate',cards:s.cards.length,saves:1,rating:5,rawCards:s.cards};
    if(idx>=0) LIBRARY[idx]=entry; else LIBRARY.unshift(entry);
  } else if(idx>=0){
    LIBRARY.splice(idx,1);
  }
}
/* v2.7.0 — same fix as deleteStudySet. PUT /api/sets/{id} did not exist, so this change was
   never saved and quietly reverted on the next reload. The route exists now; the answer is
   awaited and the switch goes back if the server refused. */
async function toggleSetVis(id){
  const s=SETS.find(x=>x.id===id);
  if(!s) return;
  const wasPub=setIsPublic(s);
  const nextPub=!wasPub;
  s.isPublic=nextPub;
  s.vis=nextPub?'public':'private';
  syncSetToLibrary(s);
  render();
  if(!(window.ccpApi&&ccpApi.isLive())){
    toast(nextPub?'Public now: everyone at your college can see it in Resources':'Private now: only you can see this study set');
    return;
  }
  let r=null;
  try{ r=await ccpApi.updateSetVisibility(s.id,nextPub); }catch(_){ r=null; }
  if(r&&r.ok===false&&!r.offline){
    s.isPublic=wasPub;
    s.vis=wasPub?'public':'private';
    syncSetToLibrary(s);
    render();
    toast(r.status===403?'That set belongs to someone else, so the change was not saved.':'The server did not save that change'+(r.status?' (error '+r.status+')':'')+'.', 'error');
    return;
  }
  toast(nextPub?'Public now: everyone at your college can see it in Resources':'Private now: only you can see this study set');
}
function closeModal(){ $('#modal-root').classList.remove('open'); }
$('#modal-root').addEventListener('click',e=>{ if(e.target.id==='modal-root')closeModal(); });

/* v2.7.0 — rewritten.
   It used to remove the set from SETS and then fire ccpApi.deleteSet(id) without awaiting it
   and without reading the answer. The server was refusing the call (the front end was asking
   an admin-only route), so the set vanished from the screen, stayed in the database, and came
   back the next time the page loaded. Three things changed: the call is awaited, its result
   decides what happens, and the row goes back if the server said no. */
// v2.7.0: the set's title, for the confirmation window. Safe before anything is removed.
function removedTitle(i){ const s = SETS[i]; return (s && s.title) ? s.title : 'this study set'; }
async function deleteStudySet(id) {
  const index = SETS.findIndex(s => s.id === id);

  if (index === -1) {
    toast('Study set not found', 'error');
    return;
  }

  // v2.7.0: CCP's own window instead of the browser's confirm box.
  if (!(await ccpConfirm({
    title: 'Delete \u201c' + (removedTitle(index)) + '\u201d?',
    body: 'The set and all of its cards go. This cannot be undone.',
    okText: 'Delete the set',
    danger: true,
  }))) {
    return;
  }

  const live = !!(window.ccpApi && ccpApi.isLive());
  const removed = SETS[index];

  // Offline (no server): the browser's own copy is the only copy, so removing it IS the delete.
  if (!live) {
    SETS.splice(index, 1);
    go('sets');
    toast('Study set deleted');
    return;
  }

  // Online: ask the server FIRST, and only believe the delete if it says so.
  let r = null;
  try {
    r = await ccpApi.deleteSet(id);
  } catch (_) {
    r = null;
  }

  if (!r || !r.ok) {
    // Put nothing on screen that is not true. Say what actually happened.
    const code = r && r.status;
    const msg =
      code === 403 ? 'That set belongs to someone else, so the server would not delete it.'
      : code === 401 ? 'Your sign-in has expired. Sign in again and try once more.'
      : code === 405 ? 'The server that is running does not support deleting sets yet, so nothing was removed. It needs the current backend build.'
      : code === 404 ? 'The server has no record of this set. If it is still on screen, reload the page.'
      : (r && r.offline) || code === 0 ? 'No answer from the server, so nothing was deleted.'
      : 'The server refused to delete this set' + (code ? ' (error ' + code + ')' : '') + '. Nothing was removed.';
    toast(msg, 'error');
    go('sets'); // repaint so the set is visibly still there
    return;
  }

  // The server really deleted it.
  const at = SETS.indexOf(removed);
  if (at !== -1) SETS.splice(at, 1);
  go('sets');
  toast('Study set deleted');
}