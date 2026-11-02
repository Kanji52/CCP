"use strict";
/* ---- STUDY SETS ---- */
function renderSets(v){
  if(state.params.open){ return renderSetDetail(v, SETS.find(s=>s.id===state.params.open)); }
  if(!SETS.length){ return renderSetsStart(v); }   // first visit: explain Study Sets + how to make one
  v.innerHTML=`
    <div class="section-head" style="margin-top:0">
      <div><h2>Study Sets</h2><div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">Create sets of flashcards, then study, quiz, or go live with them.</div></div>
      <button class="btn btn-primary" onclick="openCreate()">${svg('plus',17)}New set</button>
    </div>
    <div class="sets-grid">
      ${SETS.map(s=>`<div class="card set-card" onclick="openSet(${s.id})">
        <div class="set-top" style="background:${s.color}"><span class="count">${s.cards.length} cards</span><span style="font-family:var(--f-display);font-weight:800;opacity:.9">${s.course}</span></div>
        <div class="set-body">
          <h3>${s.title}</h3>
          <div class="progress"><span style="width:${s.prog}%"></span></div>
          <div class="set-meta"><span>${s.prog}% learned</span><span>·</span><span>Tap to study</span></div>
          <button type="button" class="btn btn-ghost btn-sm"
  style="margin-top:12px;color:var(--bad);min-height:44px"
  onclick="event.stopPropagation(); deleteStudySet(${s.id})">
  Delete set
</button>
        </div>
      </div>`).join('')}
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
  v.innerHTML=`
    <button class="back-link" onclick="go('sets')">${svg('back',16)} All sets</button>
    <div class="between" style="margin-bottom:6px">
      <div><div class="chip course">${s.course}</div><h2 style="font-size:calc(24px * var(--ts, 1));margin-top:8px">${s.title}</h2></div>
      <button class="btn btn-accent" onclick="hostFromSet(${s.id})">${svgFill('quiz')}Host live</button>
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
  $('#mode-area').innerHTML=`
    <div class="flash-wrap">
      <div class="flash ${flip?'flipped':''}" id="flash" onclick="flipCard()">
        <div class="flash-inner">
          <div class="flash-face"><span class="tag">Question</span><div class="txt">${c.q}</div><div class="hint">Tap to reveal answer</div></div>
          <div class="flash-face flash-back"><span class="tag">Answer</span><div class="txt">${c.a}</div></div>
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
  const opts=buildOptions(s,card);
  $('#mode-area').innerHTML=`
    <div class="quiz-box">
      <div class="between" style="margin-bottom:10px"><span class="eyebrow">Question ${q.i+1} of ${s.cards.length}</span><span class="chip">Score ${q.score}</span></div>
      <div class="quiz-q">${card.q}</div>
      <div class="quiz-opts" id="opts">
        ${opts.map((o,i)=>`<button class="opt" onclick="answerSelf(${i})"><span class="k" style="background:var(--q${i+1})">${'ABCD'[i]}</span>${o}</button>`).join('')}
      </div>
      <div class="quiz-foot"><span class="muted" id="qz-fb"></span><button class="btn btn-ghost" id="qz-next" style="display:none" onclick="nextSelf()">Next →</button></div>
    </div>`;
  state.params._correct=opts.indexOf(card.a);
}
function answerSelf(i){
  const q=state.params.qz, correct=state.params._correct;
  if(q.answered) return; q.answered=true;
  const btns=document.querySelectorAll('#opts .opt');
  btns.forEach((b,bi)=>{ b.classList.add('disabled'); if(bi===correct)b.classList.add('correct'); if(bi===i&&i!==correct)b.classList.add('wrong'); });
  if(i===correct){ q.score++; $('#qz-fb').textContent='Correct!'; $('#qz-fb').style.color='var(--good)'; }
  else{ $('#qz-fb').textContent='Not quite — see the highlighted answer.'; $('#qz-fb').style.color='var(--bad)'; }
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
function addQA(){ const wrap=$('#qa-list'); const row=document.createElement('div'); row.className='qa-pair';
  row.innerHTML=`<input placeholder="Question / term"><input placeholder="Answer"><button class="qa-del" onclick="this.parentNode.remove()">✕</button>`; wrap.appendChild(row); }
function saveSet(){
  const title=$('#ns-title').value.trim()||'Untitled set'; const course=$('#ns-course').value;
  const cards=[...document.querySelectorAll('#qa-list .qa-pair')].map(r=>{const i=r.querySelectorAll('input');return {q:i[0].value.trim(),a:i[1].value.trim()};}).filter(c=>c.q&&c.a);
  if (!cards.length) {
  toast('Add at least one card', 'error');
  return;
}
  SETS.unshift({id:nextSetId++,title,course,color:SETCOLORS[SETS.length%SETCOLORS.length],prog:0,cards});
  closeModal(); go('sets'); toast('Study set created');
}
function closeModal(){ $('#modal-root').classList.remove('open'); }
$('#modal-root').addEventListener('click',e=>{ if(e.target.id==='modal-root')closeModal(); });

function deleteStudySet(id) {
  const index = SETS.findIndex(s => s.id === id);

  if (index === -1) {
    toast('Study set not found', 'error');
    return;
  }

  if (!window.confirm(
    'Delete this study set and all its cards? This cannot be undone.'
  )) {
    return;
  }

  SETS.splice(index, 1);
  go('sets');
  toast('Study set deleted');
}