"use strict";
/* ---- STUDY SETS ---- */
function renderSets(v){
  if(state.params.open){ return renderSetDetail(v, SETS.find(s=>s.id===state.params.open)); }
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
        </div>
      </div>`).join('')}
      <div class="card new-set" onclick="openCreate()"><div class="plus">${svg('plus',22)}</div><div style="font-weight:700">New study set</div></div>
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
  if(!cards.length){ toast('Add at least one card'); return; }
  SETS.unshift({id:nextSetId++,title,course,color:SETCOLORS[SETS.length%SETCOLORS.length],prog:0,cards});
  closeModal(); go('sets'); toast('Study set created');
}
function closeModal(){ $('#modal-root').classList.remove('open'); }
$('#modal-root').addEventListener('click',e=>{ if(e.target.id==='modal-root')closeModal(); });
