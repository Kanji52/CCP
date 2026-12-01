"use strict";
/* ---- HOME (student dashboard) — v3.0 ----------------------------------------------------------
   Layout: welcome banner -> Live Study Rooms + Find a Partner -> Your week + Live Quiz -> Best teaching rooms.
   Styles live in css/home.css (classes start with "hm-").
   DATA: everything in HOME_DATA is SAMPLE data so the page matches the design. When the backend has real
   endpoints (rooms, weekly stats, online count), replace HOME_DATA's values with fetched ones (see TODO). */

const HOME_DATA = {
  sample: true,
  activeStudents: 18,                                   // TODO(backend): GET /api/stats/online
  week: { studyTime: "6h 24m", setsReviewed: 7, partners: 4 }, // TODO(backend): GET /api/me/week
  myCourses: ["CS378", "CS361", "CS311"],               // TODO(backend): the signed-in student's courses
  rooms: [                                              // TODO(backend): GET /api/rooms/top
    { id: 1, title: "DOM events made simple", course: "CS378", host: "Omar K.", color: "#7c3aed", points: 48, tutor: 4.9, live: true, seats: "8/12" },
    { id: 2, title: "Subnetting step by step", course: "CS361", host: "Faisal R.", color: "#0f9d94", points: 41, live: false, time: "Today 7 PM" },
    { id: 3, title: "SQL joins explained", course: "CS311", host: "Yousef A.", color: "#4f46e5", points: 36, tutor: 4.8, live: true, seats: "4/10" },
    { id: 4, title: "HTML forms practice", course: "CS378", host: "Ahmed T.", color: "#e0448a", points: 27, live: false, time: "Today 8 PM" },
    { id: 5, title: "TCP vs UDP", course: "CS361", host: "Khalid M.", color: "#16a37f", points: 22, tutor: 4.7, live: true, seats: "3/10" },
    { id: 6, title: "Parsing and BNF", course: "CS360", host: "Layla A.", color: "#fb6a4a", points: 18, live: false, time: "Tomorrow 5 PM" },
    { id: 7, title: "Eight golden rules", course: "CS379", host: "Noura K.", color: "#2563eb", points: 14, tutor: 4.6, live: false, time: "Tomorrow 6 PM" }
  ],
  // v2.5.0 update 3: the words on Home (the CCP team can change them: Admin → Site content → Home, js/site-content.js)
  words: {
    hero: "Join a room, find a classmate, or continue your study.",
    rooms: "Find an explanation for your course.",
    partner: "Match by course and study goal.",
    quiz: "Practice with your classmates.",
    top: "Top study rooms this week",
    topSub: "Ranked by help points — the ★ classmates give for a good explanation."
  }
};
let homeFilter = "mine"; // "mine" | a course code | "all"

const HM_ICON = {
  radio: '<circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19.1 4.9a10 10 0 0 1 0 14.2M4.9 19.1a10 10 0 0 1 0-14.2"/>',
  users: '<circle cx="9" cy="8" r="3.3"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.2a3 3 0 0 1 0 5.9"/><path d="M18.5 20a6.2 6.2 0 0 0-3-5.3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>',
  star: '<path d="m12 3.2 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.4 2.8 1-6-4.3-4.2 6-.9z"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  cal: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 3v4M16 3v4M3.5 10h17"/>',
  userplus: '<circle cx="9" cy="8" r="3.3"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M19 8v6M16 11h6"/>',
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>'
};
const hmIcon = (n, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${HM_ICON[n]}</svg>`;
const hmEsc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* inline illustrations (no image files needed) */
const HM_ART_ROOM = `<svg class="hm-art" viewBox="0 0 220 130" aria-hidden="true">
  <rect x="122" y="10" width="86" height="66" rx="6" fill="#e4e7fb"/><path d="M165 10v66M122 43h86" stroke="#fff" stroke-width="3"/>
  <circle cx="58" cy="44" r="30" fill="#ffd978" opacity=".35"/>
  <rect x="8" y="98" width="204" height="10" rx="4" fill="#c98b5a"/><rect x="22" y="108" width="8" height="22" fill="#b07548"/><rect x="190" y="108" width="8" height="22" fill="#b07548"/>
  <rect x="16" y="80" width="40" height="8" rx="2" fill="#4f46e5"/><rect x="12" y="88" width="46" height="10" rx="2" fill="#fb6a4a"/>
  <ellipse cx="78" cy="96" rx="15" ry="3" fill="#4b4f6b"/><path d="M78 96 86 62 62 40" fill="none" stroke="#4b4f6b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M42 36 70 28 66 48z" fill="#f6b94c"/>
  <rect x="104" y="58" width="56" height="36" rx="3" fill="#3b3f5c"/><rect x="108" y="62" width="48" height="28" rx="2" fill="#8a90f7"/><path d="M114 70h26M114 77h18" stroke="#fff" stroke-width="2.5" stroke-linecap="round" opacity=".8"/>
  <path d="M96 94h72l-4 4h-64z" fill="#aeb4c8"/>
  <path d="M176 98h22l-3 -18h-16z" fill="#e08a5c"/>
  <ellipse cx="180" cy="72" rx="6" ry="13" fill="#2f9e6e" transform="rotate(-25 180 72)"/><ellipse cx="194" cy="70" rx="6" ry="14" fill="#3fb784" transform="rotate(22 194 70)"/><ellipse cx="187" cy="66" rx="5" ry="14" fill="#2a8a5f"/>
</svg>`;
const HM_ART_PEOPLE = `<svg class="hm-art" viewBox="0 0 220 130" aria-hidden="true">
  <rect x="104" y="6" width="34" height="22" rx="8" fill="#fff" stroke="#c9c6f3"/><path d="M114 28l-4 8 11-8" fill="#fff" stroke="#c9c6f3"/><circle cx="114" cy="17" r="2" fill="#8a90f7"/><circle cx="121" cy="17" r="2" fill="#8a90f7"/><circle cx="128" cy="17" r="2" fill="#8a90f7"/>
  <path d="M24 124c0-34 12-52 38-54s40 20 40 54z" fill="#3f63e0"/>
  <circle cx="62" cy="46" r="17" fill="#f2c4a0"/><path d="M45 44c0-16 12-22 22-20 9 1 15 8 12 20-6-8-14-10-22-8-5 1-9 4-12 8z" fill="#2b2a45"/>
  <path d="M118 124c0-34 10-54 34-56s40 20 40 56z" fill="#6c4fe0"/>
  <circle cx="156" cy="44" r="17" fill="#f0bd98"/><path d="M139 42c0-14 10-20 20-19 10 1 16 9 14 20-6-8-18-10-34-1z" fill="#1f1e33"/>
  <g fill="none" stroke="#1f1e33" stroke-width="2"><circle cx="150" cy="47" r="5"/><circle cx="164" cy="47" r="5"/><path d="M155 47h4"/></g>
  <rect x="84" y="92" width="50" height="26" rx="3" fill="#cfd3e6"/><rect x="88" y="95" width="42" height="18" rx="2" fill="#8a90f7"/>
  <rect x="6" y="116" width="208" height="8" rx="4" fill="#d6d9ee"/>
  <path d="M10 116h14l-2-14h-10z" fill="#e08a5c"/><ellipse cx="14" cy="96" rx="5" ry="10" fill="#2f9e6e" transform="rotate(-20 14 96)"/><ellipse cx="22" cy="95" rx="5" ry="11" fill="#3fb784" transform="rotate(18 22 95)"/>
</svg>`;
const HM_ART_QUIZ = `<svg class="hm-art hm-art-quiz" viewBox="0 0 160 110" aria-hidden="true">
  <rect x="40" y="28" width="104" height="70" rx="10" fill="#e5e3fb" transform="rotate(6 92 63)"/><rect x="50" y="42" width="60" height="6" rx="3" fill="#bdb8f3" transform="rotate(6 92 63)"/><rect x="50" y="56" width="44" height="6" rx="3" fill="#bdb8f3" transform="rotate(6 92 63)"/>
  <circle cx="104" cy="40" r="22" fill="#fff3d6"/><path d="M107 24 94 44h10l-3 16 15-22h-11z" fill="#f6b94c"/>
  <circle cx="20" cy="30" r="5" fill="#cfd0f7"/><circle cx="28" cy="60" r="3" fill="#cfd0f7"/>
</svg>`;
const HM_ART_HERO = `<svg class="hm-hero-art" viewBox="0 0 220 90" aria-hidden="true">
  <g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".75">
    <path d="M62 14a14 14 0 0 1 8 25v6H54v-6a14 14 0 0 1 8-25z" fill="#fff" fill-opacity=".25"/><path d="M56 51h12M58 56h8"/><path d="M62 4v-3M44 12l-3-2M80 12l3-2"/>
    <rect x="96" y="30" width="46" height="46" rx="6" transform="rotate(-8 119 53)" fill="#fff" fill-opacity=".25"/><path d="M104 44h28M104 54h28M104 64h18" transform="rotate(-8 119 53)"/>
    <path d="M168 24l16 44-6 3-16-44z" fill="#fff" fill-opacity=".3"/><path d="M178 71l-6 13 12-6"/>
  </g>
</svg>`;

function homeRoomsFiltered() {
  const my = HOME_DATA.myCourses;
  return HOME_DATA.rooms
    .filter(r => homeFilter === "all" ? true : homeFilter === "mine" ? my.includes(r.course) : r.course === homeFilter)
    .sort((a, b) => b.points - a.points)
    .slice(0, 5);
}
function homeChips() {
  const chip = (k, label) => `<button class="hm-chip${homeFilter === k ? " on" : ""}" onclick="homeSetFilter('${k}')">${label}</button>`;
  return chip("mine", "My courses") + HOME_DATA.myCourses.map(c => chip(c, c)).join("") + chip("all", "All courses");
}
function homeRows() {
  const list = homeRoomsFiltered();
  if (!list.length) return '<p class="muted" style="padding:18px 4px">No rooms for this course yet.</p>';
  return list.map((r, i) => `<div class="hm-row">
    <span class="hm-rank${i === 0 ? " first" : ""}">${i + 1}</span>
    <span class="hm-av" style="background:${r.color}">${initials(r.host)}</span>
    <div class="hm-r-main"><div class="hm-r-title">${hmEsc(r.title)}</div><div class="hm-r-sub">${r.course} · ${hmEsc(r.host)}${+r.tutor ? `<span class="hm-tutor" title="Average rating from 1-to-1 tutoring sessions">Tutor ★ ${(+r.tutor).toFixed(1)}</span>` : ""}</div></div>
    <div class="hm-r-meta">
      <div class="hm-r-rate"><span class="hm-star">${hmIcon("star", 15)}</span><b>${r.points}</b><span class="hm-dim">help points</span></div>
      <div class="hm-r-stat">${r.live
        ? `<span class="hm-live"><i></i>Live</span><span class="hm-dim">${hmEsc(r.seats)} students</span>`
        : `<span class="hm-time">${hmIcon("cal", 15)}${hmEsc(r.time)}</span>`}</div>
    </div>
    <div class="hm-r-btn">${r.live
      ? `<button class="btn btn-accent btn-sm" onclick="homeJoinRoom(${r.id})">Join room</button>`
      : `<button class="btn btn-ghost btn-sm" onclick="homeViewTime(${r.id})">View time</button>`}</div>
  </div>`).join("");
}
function homeSetFilter(k) {
  homeFilter = k;
  const rows = $("#hm-rows"), chips = $("#hm-chips");
  if (rows) rows.innerHTML = homeRows();
  if (chips) chips.innerHTML = homeChips();
}
function homeJoinRoom() { go("rooms"); }                                   // TODO(backend): open the real room id
function homeViewTime(id) { const r = HOME_DATA.rooms.find(x => x.id === id); toast("Starts " + (r ? r.time : "soon"), "info"); }
function homeJoinQuiz() { if (typeof joinGame === "function") joinGame(); else go("quiz"); } // reuses livequiz.js (reads #join-code)

function renderHome(v, opts = {}) {
  const who = typeof ccpShownUser === "function" ? ccpShownUser() : typeof authUser !== "undefined" ? authUser : null; // v2.4.0: the student an admin views as
  const first = who && who.name ? who.name.split(" ")[0] : "there";
  const open = HOME_DATA.rooms.filter(r => r.live).length;
  const w = HOME_DATA.week, W = HOME_DATA.words;
  if (opts && opts.fromSync && v.querySelector(".hm-home")) {
    const actEl = v.querySelector(".hm-active-n");
    if (actEl) actEl.textContent = HOME_DATA.activeStudents;
    const rows = $("#hm-rows"), chips = $("#hm-chips");
    if (rows) rows.innerHTML = homeRows();
    if (chips) chips.innerHTML = homeChips();
    return;
  }
  v.innerHTML = `
  <div class="hm-home">
    <section class="hm-hero">
      <div class="hm-hero-txt"><h2>Welcome back, ${hmEsc(first)}! <span aria-hidden="true">👋</span></h2><p>${hmEsc(W.hero)}</p></div>
      ${HM_ART_HERO}
      <div class="hm-active">
        <div><div class="hm-active-l">Active students now</div><div class="hm-active-n">${HOME_DATA.activeStudents}</div><div class="hm-online"><i></i>Online now</div></div>
        <div class="hm-active-art">${hmIcon("users", 34)}<svg viewBox="0 0 70 22" width="70" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12h14l4-8 6 15 5-11 4 4h35"/></svg></div>
      </div>
    </section>

    <div class="hm-grid">
      <section class="card hm-card hm-has-art">
        <div class="hm-card-txt">
          <div class="hm-h"><span class="hm-hi">${hmIcon("radio", 22)}</span><h3>Live Study Rooms</h3><span class="hm-ok">${open} rooms open</span></div>
          <p class="hm-p">${hmEsc(W.rooms)}</p>
          <button class="btn btn-accent hm-btn" onclick="go('rooms')">Browse rooms ${hmIcon("arrow")}</button>
        </div>${HM_ART_ROOM}
      </section>

      <section class="card hm-card hm-has-art">
        <div class="hm-card-txt">
          <div class="hm-h"><span class="hm-hi">${hmIcon("users", 22)}</span><h3>Find a Partner</h3></div>
          <p class="hm-p">${hmEsc(W.partner)}</p>
          <button class="btn hm-btn hm-outline" onclick="go('partner')">${hmIcon("users")} Find a classmate ${hmIcon("arrow")}</button>
        </div>${HM_ART_PEOPLE}
      </section>

      <section class="card hm-card">
        <div class="hm-h"><span class="hm-hi">${hmIcon("clock", 22)}</span><h3>Your week</h3></div>
        <ul class="hm-week">
          <li>${hmIcon("clock", 20)}<span>Study time (this week)</span><b>${w.studyTime}</b></li>
          <li>${hmIcon("target", 20)}<span>Sets reviewed</span><b>${w.setsReviewed}</b></li>
          <li>${hmIcon("users", 20)}<span>Study partners</span><b>${w.partners}</b></li>
        </ul>
      </section>

      <section class="card hm-card hm-has-art hm-quiz">
        <div class="hm-card-txt">
          <div class="hm-h"><i class="hm-reddot"></i><h3>Live Quiz</h3></div>
          <p class="hm-p">${hmEsc(W.quiz)}</p>
          <div class="hm-join">
            <input id="join-code" placeholder="Enter quiz code (e.g. ABC123)" maxlength="7" autocomplete="off" aria-label="Quiz code" onkeydown="if(event.key==='Enter')homeJoinQuiz()">
            <button class="btn btn-primary" onclick="homeJoinQuiz()">Join quiz ${hmIcon("arrow")}</button>
          </div>
          <button class="hm-link" onclick="go('quiz')">${hmIcon("userplus", 17)} Host a quiz ${hmIcon("arrow", 15)}</button>
        </div>${HM_ART_QUIZ}
      </section>

      <section class="card hm-card hm-wide">
        <div class="hm-tophead">
          <div class="hm-h"><span class="hm-hi hm-round">${hmIcon("star", 20)}</span>
            <div><h3>${hmEsc(W.top)}</h3><div class="hm-sub">${hmEsc(W.topSub)} <a href="#rank" onclick="event.preventDefault();toast('Rooms are ranked by the help points their host earned — the stars classmates give when someone explains something well. A Tutor badge shows a top tutor\u2019s 1-to-1 session rating.','info')">How ranking works ${hmIcon("arrow", 13)}</a></div></div></div>
          <div class="hm-chips" id="hm-chips">${homeChips()}</div>
        </div>
        <div class="hm-rows stagger" id="hm-rows">${homeRows()}</div>
        <button class="hm-link hm-foot" onclick="go('rooms')">Browse all rooms ${hmIcon("arrow", 15)}</button>
      </section>
    </div>
  </div>`;
}

/* Top-instructor card (kept: other pages may still use it). */
function homeInsCard(i) { return `<div class="ins">
  <div class="ins-top"><span class="ins-av" style="background:${i.color}">${initials(i.name)}</span>
    <div><div class="ins-name">${i.name}</div><div class="ins-rank">${i.rank}</div></div></div>
  <div class="ins-meta"><span class="ins-stars">★ ${i.rating.toFixed(1)}</span><span>${i.sessions} sessions</span></div>
  <div class="ins-cta"><button class="btn btn-ghost btn-sm" style="width:100%;justify-content:center" onclick="go('partner')">Get help</button></div>
</div>`; }
