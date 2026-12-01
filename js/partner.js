"use strict";

/* ---- FIND A PARTNER ---- */
function renderPartner(v) {
  const f = state.params.f || (state.params.f = { course: "CS360", goal: "learn" });
  const matched = state.params.matched;
  v.innerHTML = `
  <div class="fp-home">
    <section class="hm-hero">
      <div class="hm-hero-txt">
        <h2>Find a study partner ${hmIcon("users", 24)}</h2>
        <p>Tell us your course and what you need \u2014 we match you with classmates from your college.</p>
      </div>
      <div class="hm-hero-ill">${HM_ART_PEOPLE}</div>
    </section>

    <section class="card hm-card fp-form">
      <div class="form-grid">
        <div class="field">
          <label for="f-course">Course</label>
          <select id="f-course">${COURSES.map((c) => { const code = c.split(" ")[0]; return `<option value="${code}"${f.course === code ? " selected" : ""}>${c}</option>`; }).join("")}</select>
        </div>
        <div class="field">
          <label for="f-avail">Availability</label>
          <select id="f-avail"><option>Any time</option><option>Mornings</option><option>Afternoons</option><option>Evenings</option><option>Weekends</option></select>
        </div>
      </div>
      <div class="field" style="margin-top:16px">
        <label>What are you looking for?</label>
        <div class="seg" id="goalseg">
          <button type="button" class="seg-opt${f.goal === "learn" ? " active" : ""}" onclick="setGoal('learn')">${hmIcon("target", 18)} I want to be taught</button>
          <button type="button" class="seg-opt${f.goal === "teach" ? " active" : ""}" onclick="setGoal('teach')">${hmIcon("star", 18)} I can teach</button>
        </div>
      </div>
      <button type="button" class="btn btn-primary hm-btn" style="margin-top:18px" onclick="matchNow()">${hmIcon("users", 17)} Find matches</button>
    </section>

    <div id="matches">${matched ? renderMatches(f) : ""}</div>
  </div>`;
}

function setGoal(g) {
  state.params.f.goal = g;
  document.querySelectorAll("#goalseg .seg-opt").forEach((el) => el.classList.toggle("active", (el.getAttribute("onclick") || "").includes("'" + g + "'")));
}

function matchNow() {
  const f = state.params.f;

  f.course = $('#f-course').value;
  state.params.matched = true;

  $('#matches').innerHTML = renderMatches(f);
  if (typeof avMarkLocked === 'function') avMarkLocked($('#matches')); // v2.5.0: Connect is on now, so Student view marks it look-only
}

function renderMatches(f) {
  if (!PARTNERS.length) {
    return `<div class="card hm-card" style="text-align:center"><h3>No study partners yet</h3><p class="hm-p" style="max-width:none">No study-partner profiles to show yet. Work on your study sets in the meantime.</p><button type="button" class="btn btn-primary hm-btn" style="margin-top:4px" onclick="go('sets')">Go to Study Sets ${hmIcon("arrow", 16)}</button></div>`;
  }
  // learn <-> teach are complementary (a learner matches a teacher, and the reverse).
  const want = f.goal === "learn" ? "teach" : "learn";
  const list = PARTNERS.map((p) => {
    let score = 0;
    const reasons = [];
    if (p.course === f.course) { score += 3; reasons.push("Same course"); }
    if (p.goal === want) { score += 2; reasons.push(want === "teach" ? "Offers to teach" : "Wants to learn"); }
    return { ...p, score, reasons };
  }).filter((p) => p.score > 0).sort((a, b) => b.score - a.score);

  if (!list.length) {
    return `<div class="card hm-card" style="text-align:center"><h3>No matches for these choices</h3><p class="hm-p" style="max-width:none">Try a different course or goal, then press Find matches again.</p><button type="button" class="btn btn-ghost hm-btn hm-outline" style="margin-top:4px" onclick="$('#f-course').focus()">Change course</button></div>`;
  }
  fpShown = list;
  return `
    <div class="section-head" style="margin-bottom:4px"><h2 style="font-size:calc(18px * var(--ts, 1))">${list.length} match${list.length !== 1 ? "es" : ""}</h2><span class="muted" style="font-size:calc(13px * var(--ts, 1))">Best fit first</span></div>
    <p class="hm-p" style="max-width:none;margin:0 0 14px">Connect to study 1-to-1 in a private room, with chat, a whiteboard, a timer and your mic.</p>
    <div class="fp-matches stagger">
      ${list.map((p, i) => `<div class="card match-card">
        <div class="fp-m-top">
          <div class="pm-av" style="width:44px;height:44px;font-size:calc(15px * var(--ts, 1));background:${p.color}">${initials(p.name)}</div>
          <div class="fp-m-who"><strong>${hmEsc(p.name)}</strong><span class="goal-tag goal-${p.goal}">${goalShort(p.goal)}</span></div>
        </div>
        <p class="fp-m-blurb">${hmEsc(p.blurb)}</p>
        <div class="match-reason">${svg("check", 13)}${hmEsc(p.reasons.join(" \u00b7 ") + " \u00b7 " + p.avail)}</div>
        <button type="button" class="btn btn-primary btn-sm fp-m-btn" onclick="connectPartner(${i})" title="Study 1-to-1 with ${hmEsc(p.name)}">Connect</button>
      </div>`).join("")}
    </div>`;
}

/* ---- v2.5.0: Connect → a private 1-to-1 study room for the two of you (chat, whiteboard, timer, mic).
   The request is answered at once for now. TODO(backend): POST /api/partners/requests, the partner accepts on their
   side, then POST /api/rooms { private: true, members: [you, them] }. ---- */
let fpShown = []; // the matches on screen (Connect uses their place in this list)
let fpWait = 0; // the request waiting for an answer
const fpFirst = (n) => hmEsc(String(n).split(" ")[0]);
// who teaches: "I want to be taught" + a classmate who teaches, or the other way round (otherwise just the two of you)
function fpRoles(mine, theirs, name) {
  if (mine === "learn" && theirs === "teach") return { tutor: name, learner: "You" };
  if (mine === "teach" && theirs === "learn") return { tutor: "You", learner: name };
  return null;
}
function connectPartner(i) {
  const p = fpShown[i];
  if (!p) return;
  if (window.roomsEnsure) roomsEnsure();
  const have = ROOMS.find((r) => r.private && r.partner === p.name && r.course === p.course);
  if (have) {
    toast(`You already have a 1-to-1 room with ${fpFirst(p.name)}`, "info");
    return go("rooms", { room: have.id });
  }
  const roles = fpRoles(state.params.f.goal, p.goal, p.name);
  $("#modal").innerHTML = `
    <div class="modal-head"><h3>Study 1-to-1 with ${hmEsc(p.name)}</h3><button class="icon-btn" onclick="cancelPartnerRequest()" aria-label="Close">✕</button></div>
    <div class="modal-body fp-ask" id="fp-ask">
      <div class="fp-ask-who"><div class="pm-av" style="width:44px;height:44px;font-size:calc(15px * var(--ts, 1));background:${p.color}">${initials(p.name)}</div>
        <div><b>${hmEsc(p.name)}</b> <span class="goal-tag goal-${p.goal}">${goalShort(p.goal)}</span><small>${hmEsc(fpCourseName(p.course))}${roles ? " · " + (roles.tutor === "You" ? "you teach" : fpFirst(p.name) + " teaches") : ""}</small></div></div>
      <p>When ${fpFirst(p.name)} accepts, a private study room opens for the two of you, with chat, a whiteboard, a focus timer and your mic.</p>
      ${window.roomHoursHTML ? roomHoursHTML("fp-hours", "The room closes by itself after") : ""}
    </div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end" id="fp-ask-btns">
      <button class="btn btn-ghost" onclick="cancelPartnerRequest()">Cancel</button>
      <button class="btn btn-primary" id="fp-send" onclick="sendPartnerRequest(${i})">Send request</button>
    </div>`;
  $("#modal-root").classList.add("open");
  $("#fp-send").focus({ preventScroll: true });
}
const fpCourseName = (code) => (typeof COURSES !== "undefined" && COURSES.find((c) => c.startsWith(code + " "))) || code;
function sendPartnerRequest(i) {
  const p = fpShown[i];
  if (!p) return;
  const tok = (fpWait = Date.now()),
    hours = ($("#fp-hours") || {}).value; // (read before the window changes)
  // v2.5.0: record the connect request on the server so it is a real request and not only a
  // simulation in this browser. The accept below is still simulated until the backend sends
  // real requests — see claude/backend-frontend-parity.md.
  if (window.ccpApi && ccpApi.isLive() && p.userId) ccpApi.connectPartner(p.userId, p.course).catch(() => {});
  $("#fp-ask").innerHTML = `<p class="fp-wait" role="status"><span class="fp-spin" aria-hidden="true"></span>Waiting for ${fpFirst(p.name)} to accept…</p>`;
  $("#fp-ask-btns").innerHTML = `<button class="btn btn-ghost" onclick="cancelPartnerRequest()">Cancel request</button>`;
  setTimeout(() => {
    if (fpWait !== tok || !$("#modal-root").classList.contains("open")) return; // cancelled, or the window was closed
    fpWait = 0;
    const roles = fpRoles(state.params.f.goal, p.goal, p.name);
    const fields = { name: `${p.course} — 1-to-1 with ${p.name}`, course: p.course, members: ["You", p.name], private: true, partner: p.name };
    const room = window.roomNew ? roomNew(fields, hours) : { id: nextRoomId++, live: true, log: [], ...fields };
    if (roles) Object.assign(room, { kind: "tutor", tutor: roles.tutor, learner: roles.learner });
    ROOMS.unshift(room);
    if (window.roomsSave) roomsSave();
    closeModal();
    go("rooms", { room: room.id });
    toast(`${fpFirst(p.name)} accepted: this is your private 1-to-1 room`);
  }, 1600);
}
function cancelPartnerRequest() {
  const was = !!fpWait;
  fpWait = 0;
  closeModal();
  if (was) toast("Request cancelled", "info");
}
