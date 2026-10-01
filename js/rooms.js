"use strict";
/* ---- STUDY ROOMS ---- */
function renderRooms(v) {
    if (state.params.room) { return renderRoomView(v, ROOMS.find(r => r.id === state.params.room)); }
    v.innerHTML = `
    <div class="section-head" style="margin-top:0">
      <div><h2>Study Rooms</h2><div class="muted" style="font-size:13.5px">Study alongside classmates — chat, a whiteboard, and a focus timer, all shared.</div></div>
      <button class="btn btn-primary" onclick="openCreateRoom()">${svg('plus', 17)}New room</button>
    </div>
    <div class="rooms-grid">
      ${ROOMS.length ? (ROOMS.map(r => `<div class="card room-card" onclick="go('rooms',{room:${r.id}})">
        <div class="between">${r.live ? '<span class="chip live"><span class="live-dot"></span>Live now</span>' : '<span class="chip">Quiet</span>'}<span class="chip course">${r.course}</span></div>
        <h3 style="font-size:16.5px">${r.name}</h3>
        <div class="room-ava">${r.members.slice(0, 4).map(m => `<span class="pm-av" style="background:${m === 'You' ? 'var(--accent)' : pcolor(m)}">${initials(m)}</span>`).join('')}</div>
        <div class="muted" style="font-size:13px">${r.members.length} member${r.members.length !== 1 ? 's' : ''} · ${r.live ? 'studying now' : 'tap to open'}</div>
      </div>`).join('')) : '<p class="muted">No study rooms yet — create one to start.</p>'}
    </div>`;
}
function renderRoomView(v, r) {
    if (!r) { go('rooms'); return; }
    v.innerHTML = `
    <button class="back-link" onclick="go('rooms')">${svg('back', 16)} All rooms</button>
    <div class="between" style="margin-bottom:14px"><div class="row"><h2 style="font-size:22px">${r.name}</h2>${r.live ? '<span class="chip live"><span class="live-dot"></span>Live</span>' : ''}</div><span class="chip course">${r.course}</span></div>
    <div class="room-view">
      <div class="card room-main">
        <div class="room-tabs">
          <button class="room-tab active" data-rt="chat" onclick="roomTab('chat')">${svg('rooms', 16)} Chat</button>
          <button class="room-tab" data-rt="board" onclick="roomTab('board')">${svg('pen', 16)} Whiteboard</button>
        </div>
        <div id="rt-chat" class="rt-panel">
          <div class="chat-log" id="chatlog">${r.log.length ? r.log.map(m => msgHTML(m)).join('') : `<div class="chat-empty">No messages yet — say hi to kick off the session.</div>`}</div>
          <div class="chat-in"><input id="chatbox" placeholder="Message the room…" onkeydown="if(event.key==='Enter')sendMsg(${r.id})"><button onclick="sendMsg(${r.id})">${svg('send', 18)}</button></div>
        </div>
        <div id="rt-board" class="rt-panel" hidden>
          <div class="wb-toolbar">
            <strong>Whiteboard</strong>
            <input type="color" id="wb-color" value="#4f46e5" title="Pen colour">
            <button class="btn btn-ghost btn-sm" onclick="clearBoard()">Clear</button>
            <span class="muted" style="font-size:11.5px;margin-left:auto">Draw with mouse or finger</span>
          </div>
          <div class="wb-stage"><canvas id="whiteboard"></canvas></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="card pomo">
          <div class="between"><div class="eyebrow" id="pmode">Focus time</div><span class="chip" id="pround">Round 1</span></div>
          <div class="pomo-ring" id="pring" style="--pdeg:360deg"><div><div class="pomo-time" id="ptime">25:00</div><div class="muted pomo-phase" id="pphase">focus</div></div></div>
          <div class="pomo-controls">
            <button class="btn btn-primary btn-sm" id="pbtn" onclick="togglePomo()">Start</button>
            <button class="btn btn-ghost btn-sm" onclick="skipPhase()">Skip</button>
            <button class="btn btn-ghost btn-sm" onclick="resetPomo()">Reset</button>
          </div>
          <div class="pomo-presets">${pomoPresetsHTML()}</div>
          <div class="pomo-custom">
            <span class="pm-cs-label">Custom</span>
            <input type="number" id="pc-focus" min="1" max="180" value="${pomo.focusMin}" aria-label="Focus minutes">
            <span>/</span>
            <input type="number" id="pc-break" min="1" max="60" value="${pomo.breakMin}" aria-label="Break minutes">
            <button class="pm-cs-set" onclick="applyCustom()">Set</button>
          </div>
        </div>
        <div class="card pad">
          <div class="eyebrow" style="margin-bottom:8px">Members · help points</div>
          <div class="presence" id="presence">${presenceHTML(r)}</div>
        </div>
      </div>
    </div>`;
    const log = $('#chatlog'); if (log) log.scrollTop = log.scrollHeight;
    pomo.run = false; const pb = $('#pbtn'); if (pb) pb.textContent = 'Start'; paintPomo();
}
function presenceHTML(r) {
    return r.members.map(m => `<div class="pres-row">
    <span class="pres-dot"></span>
    <span class="pm-av" style="width:28px;height:28px;font-size:11px;background:${m === 'You' ? 'var(--accent)' : pcolor(m)}">${initials(m)}</span>
    <span style="flex:1;font-weight:600">${m}${m === 'You' ? ' (you)' : ''}</span>
    ${helpPoints[m] ? `<span class="hp-badge">★ ${helpPoints[m]}</span>` : ''}
    ${m !== 'You' ? `<button class="hp-btn" title="Give a help point" onclick="awardPoint('${m}')">★ +1</button>` : ''}
  </div>`).join('');
}
function awardPoint(name) {
    helpPoints[name] = (helpPoints[name] || 0) + 1;
    toast('You gave ' + name + ' a help point ★');
    const r = ROOMS.find(x => x.id === state.params.room); if (r && $('#presence')) $('#presence').innerHTML = presenceHTML(r);
}
function roomTab(t) {
    document.querySelectorAll('.room-tab').forEach(b => b.classList.toggle('active', b.dataset.rt === t));
    $('#rt-chat').hidden = t !== 'chat';
    $('#rt-board').hidden = t !== 'board';
    if (t === 'board') initWhiteboard();
}
function msgHTML(m) { const ts = m.ts ? `<span class="msg-time">${m.ts}</span>` : ''; return `<div class="msg ${m.me ? 'me' : 'them'}">${m.me ? '' : `<div class="name">${m.n}</div>`}<span class="msg-body">${m.t}</span>${ts}</div>`; }
function nowHM() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function sendMsg(id) {
    const box = $('#chatbox'); const t = box.value.trim(); if (!t) return;
    const r = ROOMS.find(x => x.id === id); const msg = { n: 'You', t, me: true, ts: nowHM() }; r.log.push(msg); box.value = '';
    const log = $('#chatlog'); const empty = log.querySelector('.chat-empty'); if (empty) empty.remove();
    log.insertAdjacentHTML('beforeend', msgHTML(msg)); log.scrollTop = log.scrollHeight;
    // TODO: real replies from other members arrive from the backend (WebSockets).
}
/* --- shared whiteboard (single-user for now; sync over the network later) --- */
let wbCanvas, wbCtx, wbDrawing = false;
function initWhiteboard() {
    wbCanvas = $('#whiteboard'); if (!wbCanvas) return;
    wbCtx = wbCanvas.getContext('2d');
    const stage = wbCanvas.parentElement;
    wbCanvas.width = stage.clientWidth; wbCanvas.height = stage.clientHeight;
    wbCtx.lineWidth = 3; wbCtx.lineCap = 'round'; wbCtx.lineJoin = 'round';
    wbCanvas.onpointerdown = e => { wbDrawing = true; const p = wbPos(e); wbCtx.strokeStyle = $('#wb-color').value; wbCtx.beginPath(); wbCtx.moveTo(p.x, p.y); try { wbCanvas.setPointerCapture(e.pointerId); } catch (_) { } };
    wbCanvas.onpointermove = e => { if (!wbDrawing) return; const p = wbPos(e); wbCtx.lineTo(p.x, p.y); wbCtx.stroke(); };
    wbCanvas.onpointerup = () => { wbDrawing = false; };
    wbCanvas.onpointercancel = () => { wbDrawing = false; };
}
function wbPos(e) { const b = wbCanvas.getBoundingClientRect(); return { x: e.clientX - b.left, y: e.clientY - b.top }; }
function clearBoard() { if (wbCtx && wbCanvas) wbCtx.clearRect(0, 0, wbCanvas.width, wbCanvas.height); }
/* --- create a room --- */
let nextRoomId = 1000;
function openCreateRoom() {
    $('#modal').innerHTML = `
    <div class="modal-head"><h3>New study room</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <div class="field" style="margin-bottom:14px"><label>Room name</label><input id="nr-name" placeholder="e.g. CS360 — Parser project"></div>
      <div class="field"><label>Course</label><select id="nr-course">${COURSES.map(c => `<option value="${c.split(' ')[0]}">${c}</option>`).join('')}</select></div>
    </div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveRoom()">Create room</button>
    </div>`;
    $('#modal-root').classList.add('open');
}
function saveRoom() {
    const name = $('#nr-name').value.trim() || 'Study room';
    ROOMS.unshift({ id: nextRoomId++, name, course: $('#nr-course').value, live: true, members: ['You'], log: [] });
    closeModal(); go('rooms'); toast('Study room created');
}
/* ---- shared focus timer (Pomodoro: focus -> break -> repeat, with presets + custom durations) ---- */
let pomo = { mode: 'focus', focusMin: 25, breakMin: 5, sec: 1500, run: false, round: 1 };
function pomoPresetsHTML() {
    return [[25, 5], [50, 10], [15, 3]].map(([f, b]) => `<button class="pm-preset${pomo.focusMin === f && pomo.breakMin === b ? ' active' : ''}" data-f="${f}" data-b="${b}" onclick="setPomoPreset(${f},${b},this)">${f} / ${b}</button>`).join('');
}
function togglePomo() {
    pomo.run = !pomo.run;
    const b = $('#pbtn'); if (b) b.textContent = pomo.run ? 'Pause' : 'Start';
    clearTimer();
    if (pomo.run) { timerHandle = setInterval(tickPomo, 1000); }
}
function tickPomo() {
    pomo.sec--;
    if (pomo.sec <= 0) { pomo.sec = 0; paintPomo(); switchPhase(); return; }
    paintPomo();
}
function switchPhase() {
    if (pomo.mode === 'focus') { pomo.mode = 'break'; pomo.sec = pomo.breakMin * 60; toast('Focus done — take a ' + pomo.breakMin + '-min break'); }
    else { pomo.mode = 'focus'; pomo.round++; pomo.sec = pomo.focusMin * 60; toast('Break over — round ' + pomo.round + ', back to focus'); }
    paintPomo();
}
function skipPhase() { switchPhase(); }
function resetPomo() {
    clearTimer(); pomo.mode = 'focus'; pomo.run = false; pomo.round = 1; pomo.sec = pomo.focusMin * 60;
    const b = $('#pbtn'); if (b) b.textContent = 'Start'; paintPomo();
}
function setPomoPreset(f, b, el) {
    pomo.focusMin = f; pomo.breakMin = b;
    if (el) document.querySelectorAll('.pm-preset').forEach(x => x.classList.toggle('active', x === el));
    const cf = $('#pc-focus'), cb = $('#pc-break'); if (cf) cf.value = f; if (cb) cb.value = b;
    resetPomo();
}
function applyCustom() {
    const ef = $('#pc-focus'), eb = $('#pc-break');
    let f = parseInt(ef ? ef.value : '', 10), b = parseInt(eb ? eb.value : '', 10);
    if (!Number.isFinite(f) || f < 1) f = 1; if (f > 180) f = 180;
    if (!Number.isFinite(b) || b < 1) b = 1; if (b > 60) b = 60;
    pomo.focusMin = f; pomo.breakMin = b;
    if (ef) ef.value = f; if (eb) eb.value = b;
    document.querySelectorAll('.pm-preset').forEach(x => x.classList.toggle('active', (+x.dataset.f === f && +x.dataset.b === b)));
    resetPomo(); toast('Timer set to ' + f + ' / ' + b + ' min');
}
function paintPomo() {
    const t = $('#ptime'); if (!t) return;
    const total = (pomo.mode === 'focus' ? pomo.focusMin : pomo.breakMin) * 60;
    t.textContent = String(Math.floor(pomo.sec / 60)).padStart(2, '0') + ':' + String(pomo.sec % 60).padStart(2, '0');
    const ring = $('#pring'); if (ring) { ring.style.setProperty('--pdeg', (total ? pomo.sec / total * 360 : 0) + 'deg'); ring.style.setProperty('--pcolor', pomo.mode === 'focus' ? 'var(--primary)' : 'var(--good)'); }
    const md = $('#pmode'); if (md) md.textContent = pomo.mode === 'focus' ? 'Focus time' : 'Break time';
    const ph = $('#pphase'); if (ph) ph.textContent = pomo.mode === 'focus' ? 'focus' : 'break';
    const rd = $('#pround'); if (rd) rd.textContent = 'Round ' + pomo.round;
}
