"use strict";
/* ---- LIVE QUIZ ---- */
function renderQuiz(v) {
    const q = state.params.q;
    if (!q) { return renderQuizStart(v); }
    if (q.phase === 'lobby') return renderLobby(v);
    if (q.phase === 'play') return renderPlay(v);
    if (q.phase === 'results') return renderResults(v);
}
function renderQuizStart(v) {
    v.innerHTML = `
    <div class="lq-hero">
      <div class="eyebrow" style="color:rgba(255,255,255,.85)">Live group quiz</div>
      <h2>Turn any set into a live game.</h2>
      <p style="opacity:.92;max-width:48ch;margin-top:8px">Host a set and share the code — classmates join from their phones and answer in real time. Fastest correct answers score the most.</p>
    </div>
    <div class="lq-grid">
      <div class="card pad">
        <h3 style="margin-bottom:4px">Host a quiz</h3>
        <p class="muted" style="font-size:13.5px;margin-bottom:14px">Pick one of your sets to play live.</p>
        ${SETS.length ? (SETS.map(s => `<button class="setrow" style="margin-bottom:9px" onclick="hostFromSet(${s.id})">
          <div class="set-swatch" style="background:${s.color};width:36px;height:36px;font-size:13px">${s.course.replace(/[^0-9]/g, '').slice(0, 3)}</div>
          <div style="flex:1"><div class="t">${s.title}</div><div class="m">${s.course} · ${s.cards.length} questions</div></div>
          ${svg('quiz', 18)}
        </button>`).join('')) : '<p class="muted">Create a study set first, then host it here.</p>'}
      </div>
      <div class="card pad">
        <h3 style="margin-bottom:4px">Join a quiz</h3>
        <p class="muted" style="font-size:13.5px;margin-bottom:14px">Got a code from a classmate? Enter it to join their live game.</p>
        <div class="field"><label>Game code</label><input id="join-code" class="mono" placeholder="e.g. 402 517" maxlength="7" style="letter-spacing:.14em;font-size:18px;text-align:center"></div>
        <button class="btn btn-primary" style="width:100%;margin-top:12px;justify-content:center" onclick="joinGame()">Join lobby</button>
        <p class="muted" style="font-size:12px;text-align:center;margin-top:10px">Joining a classmate's game runs over the live server (added with the networked version). Host a set on the left to play a round now.</p>
      </div>
    </div>`;
}
function hostFromSet(id) {
    const s = SETS.find(x => x.id === id);
    const code = (100 + Math.floor(Math.random() * 900)) + ' ' + (100 + Math.floor(Math.random() * 900));
    go('quiz', { q: { phase: 'lobby', set: id, code, players: ['You'], host: true } });
}
function joinGame() {
    const code = ($('#join-code')?.value || '').trim();
    if (!code) { toast('Enter a game code to join'); return; }
    // TODO: connect to the host's live game over the backend (WebSockets — CS361 / Mission 3).
    toast('Live join needs the class server — host a set to play now');
}

function renderLobby(v) {
    const q = state.params.q, s = SETS.find(x => x.id === q.set);
    v.innerHTML = `
    <button class="back-link" onclick="go('quiz')">${svg('back', 16)} Leave</button>
    <div class="lq-hero"><div class="eyebrow" style="color:rgba(255,255,255,.85)">${q.host ? 'You are hosting' : 'Waiting for host'}</div><h2>${s.title}</h2><p style="opacity:.9;margin-top:6px">${s.course} · ${s.cards.length} questions</p></div>
    <div class="lq-grid" style="margin-top:16px">
      <div class="card pad" style="text-align:center">
        <div class="eyebrow" style="margin-bottom:10px">Game code</div>
        <div class="code-badge">${q.code}</div>
        <p class="muted" style="font-size:13px;margin-top:12px">Classmates enter this to join.</p>
      </div>
      <div class="card pad">
        <div class="between"><h3>Players</h3><span class="chip" id="pcount">${q.players.length} joined</span></div>
        <div class="lobby-list" id="lobby"></div>
        <p class="muted" style="font-size:12px;margin-top:12px">In this version you play a solo round. Classmates will appear here and join by the code once the live server is added.</p>
      </div>
    </div>
    ${q.host ? `<button class="btn btn-accent" id="startbtn" style="width:100%;justify-content:center;margin-top:16px;padding:14px" onclick="startPlay()">Start game</button>` : `<p class="muted" style="text-align:center;margin-top:16px">The host will start the game shortly…</p>`}`;
    paintLobby();
    // TODO: real players join here from their phones via the backend (WebSockets).
}
function paintLobby() {
    const q = state.params.q; const el = $('#lobby'); if (!el) return;
    el.innerHTML = q.players.map(p => `<div class="player"><span class="pm-av" style="background:${p === 'You' ? 'var(--accent)' : pcolor(p)}">${initials(p)}</span>${p}${p === 'You' ? ' (you)' : ''}</div>`).join('');
    const pc = $('#pcount'); if (pc) pc.textContent = q.players.length + ' joined';
}
function startPlay() {
    clearTimer();
    const q = state.params.q, s = SETS.find(x => x.id === q.set);
    const order = shuffle(s.cards.map((_, i) => i)).slice(0, Math.min(5, s.cards.length));
    const scores = {}; q.players.forEach(p => scores[p] = 0);
    go('quiz', { q: { ...q, phase: 'play', i: 0, order, scores, you: { answered: false } } });
}
function renderPlay(v) {
    const q = state.params.q, s = SETS.find(x => x.id === q.set), card = s.cards[q.order[q.i]];
    const opts = buildOptions(s, card); const correct = opts.indexOf(card.a); q._correct = correct; q.you.answered = false;
    v.innerHTML = `
    <div class="between" style="margin-bottom:14px">
      <span class="chip course">${s.title}</span>
      <span class="eyebrow">Question ${q.i + 1} / ${q.order.length}</span>
      <div class="lq-timer" id="lqtimer"><span>20</span></div>
    </div>
    <div class="quiz-q lq-q">${card.q}</div>
    <div class="answer-grid" id="ans">
      ${opts.map((o, i) => `<button class="answer" style="background:var(--q${i + 1})" onclick="pickLive(${i})"><span class="shape">${['◆', '●', '▲', '■'][i]}</span>${o}</button>`).join('')}
    </div>
    <div class="quiz-foot"><span class="muted mono" id="live-live">${q.players.length} playing</span><span class="muted" id="live-fb"></span></div>`;
    let t = 20; const timerEl = $('#lqtimer'); timerEl.style.setProperty('--deg', '360deg'); timerEl.querySelector('span').textContent = t;
    timerHandle = setInterval(() => {
        t--; if (t <= 0) { clearTimer(); if (!q.you.answered) revealLive(-1); return; }
        timerEl.querySelector('span').textContent = t; timerEl.style.setProperty('--deg', (t / 20 * 360) + 'deg');
    }, 1000);
}
function pickLive(i) { const q = state.params.q; if (q.you.answered) return; q.you.answered = true; document.querySelectorAll('#ans .answer')[i].classList.add('picked'); revealLive(i); }
function revealLive(pick) {
    clearTimer();
    const q = state.params.q, correct = q._correct, t = +($('#lqtimer span')?.textContent || 0);
    const btns = document.querySelectorAll('#ans .answer');
    btns.forEach((b, bi) => { if (bi !== correct) b.classList.add('dim'); });
    if (btns[correct]) btns[correct].classList.add('correct');
    if (pick === correct) { const gain = 500 + t * 25; q.scores['You'] += gain; $('#live-fb').textContent = '+' + gain + ' — correct!'; $('#live-fb').style.color = 'var(--good)'; }
    else if (pick >= 0) { $('#live-fb').textContent = 'Missed it'; $('#live-fb').style.color = 'var(--bad)'; }
    else { $('#live-fb').textContent = "Time's up"; }
    // TODO: with real players, their answers and scores arrive from the server here.
    setTimeout(() => { if (state.section !== 'quiz' || !state.params.q) { return; } q.i++; if (q.i >= q.order.length) { go('quiz', { q: { ...q, phase: 'results' } }); } else { render(); } }, 1500);
}
function renderResults(v) {
    const q = state.params.q, s = SETS.find(x => x.id === q.set);
    const board = Object.entries(q.scores).sort((a, b) => b[1] - a[1]);
    const myRank = board.findIndex(r => r[0] === 'You') + 1;
    v.innerHTML = `
    <div class="lq-hero" style="text-align:center"><div class="eyebrow" style="color:rgba(255,255,255,.85)">Final results</div><h2>${s.title}</h2><p style="opacity:.92;margin-top:6px">You finished #${myRank} of ${board.length}</p></div>
    <div class="card pad" style="margin-top:16px">
      <h3 style="margin-bottom:14px">Leaderboard</h3>
      ${board.map((r, i) => `<div class="lb-row ${r[0] === 'You' ? 'me' : ''} ${i === 0 ? 'first' : ''}">
        <span class="lb-rank">${i + 1}</span>
        <span class="pm-av" style="width:34px;height:34px;font-size:12px;background:${r[0] === 'You' ? 'var(--accent)' : pcolor(r[0])}">${initials(r[0])}</span>
        <strong>${r[0]}${r[0] === 'You' ? ' (you)' : ''}</strong>
        <span class="lb-pts">${r[1].toLocaleString()}</span>
      </div>`).join('')}
    </div>
    <div class="row" style="justify-content:center;margin-top:18px;gap:10px">
      <button class="btn btn-ghost" onclick="go('quiz')">Host another</button>
      <button class="btn btn-primary" onclick="go('home')">Back home</button>
    </div>`;
}
