"use strict";
/* admin-watch.js — Admin → Watch (v2.4.0). Owner: Khalid.
   Look inside every study room, live quiz, study set and partner request, and check on the tutors, without the
   students seeing you: an admin who watches is never announced and is not in any member or player list.
   Study rooms are recorded (who joined and left, the chat, whiteboard pictures, the timer, help points). Students are
   told in the community rules and the FAQ (Saudi Personal Data Protection Law). Recordings delete themselves after
   90 days at the start; an admin can choose a longer time for all of them (6 months, 1 year, 2 years) or keep one
   recording until they stop keeping it. A recording with an open report stays until the report is closed.
   Addresses: #admin/watch/rooms[/room[/recording[/event]]] · /quizzes[/id] · /sets[/id] · /partners · /tutors[/id]
   Sample data until the backend is live, plus the rooms really used in this browser (js/recorder.js).
   TODO(backend):
     [WS] /ws/rooms/:id?as=observer   watch a live room (the server never tells the room an observer joined)
     GET  /api/admin/rooms · /api/admin/rooms/:id/sessions/:sid    recordings
     GET  /api/admin/quizzes[/:id] · /api/admin/sets[/:id] · /api/admin/partners · /api/admin/tutors[/:id]
     PUT  /api/admin/settings {recordingDays} · PUT /api/admin/recordings/:sid {keep} · POST /api/admin/flags
     PUT  /api/admin/sets/:id {hidden} */

const AW_M = 60e3;
const awP = (i) => {
  const id = admSid(i),
    u = admUser(id);
  return { id, name: ADM_NAMES[i][0], color: u ? u.color : pcolor(ADM_NAMES[i][0]) };
};

/* ---------- sample whiteboard pictures (hand-drawn look) ---------- */
function awBoard(kind) {
  const ink = { b: "#4f46e5", t: "#0f9d94", o: "#e0982a", r: "#dc4a4f", k: "#1f2430" };
  const T = (x, y, s, c = "k", size = 20) => `<text x="${x}" y="${y}" fill="${ink[c]}" font-size="${size}" font-family="Comic Sans MS, Segoe Print, cursive">${s}</text>`;
  const L = (d, c = "k", w = 3) => `<path d="${d}" fill="none" stroke="${ink[c]}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const B = (x, y, w, h, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="none" stroke="${ink[c]}" stroke-width="3"/>`;
  const art = {
    tokens: T(24, 40, "Tokens", "b", 26) + B(30, 70, 120, 54, "b") + T(52, 104, "id") + B(180, 70, 120, 54, "t") + T(196, 104, "number") + B(330, 70, 120, 54, "o") + T(356, 104, "+ − * /") + L("M90 130 Q 150 190 240 150", "k", 2.5) + T(250, 170, "one rule each!", "r", 18) + T(30, 220, "if → keyword (not id)", "k", 18),
    tokens2: T(24, 40, "&lt;if_stmt&gt;", "b", 24) + L("M60 60 L 60 90 L 30 120 M60 90 L 100 120 M60 90 L 160 120", "k") + T(10, 145, "if", "t", 18) + T(80, 145, "(cond)", "t", 18) + T(150, 145, "stmt", "t", 18) + T(230, 145, "[else stmt]", "o", 18) + T(30, 200, "dangling else → closest if", "r", 18),
    bnf: T(24, 40, "&lt;expr&gt; → &lt;expr&gt; + &lt;term&gt;", "b", 22) + T(110, 72, "| &lt;term&gt;", "b", 22) + T(24, 112, "&lt;term&gt; → &lt;term&gt; * &lt;factor&gt;", "t", 22) + T(110, 144, "| &lt;factor&gt;", "t", 22) + L("M30 170 Q 200 150 360 175", "r", 2.5) + T(40, 205, "left recursion = left to right", "r", 18),
    subnet: T(24, 40, "192.168.1.0 /26", "b", 24) + B(30, 62, 420, 140, "k") + L("M30 97 H450 M30 132 H450 M30 167 H450", "k", 2) + T(44, 88, ".0 – .63", "k", 18) + T(44, 123, ".64 – .127", "k", 18) + T(44, 158, ".128 – .191", "k", 18) + T(44, 193, ".192 – .255", "k", 18) + T(260, 88, "62 hosts", "t", 18) + T(260, 123, "62 hosts", "t", 18) + T(300, 235, "block = 64", "r", 20),
    heur: T(24, 40, "Test these 3:", "b", 24) + T(40, 85, "1. Visibility of status", "k", 19) + L("M300 70 l 8 10 l 16 -22", "t", 3.5) + T(40, 125, "2. Match the real world", "k", 19) + L("M310 110 l 8 10 l 16 -22", "t", 3.5) + T(40, 165, "3. User control &amp; freedom", "k", 19) + T(40, 215, "5 users · think aloud", "o", 18),
    flex: T(24, 40, "display: flex", "b", 24) + L("M40 110 H420", "t", 3) + L("M405 100 L420 110 L405 120", "t", 3) + T(300, 96, "main axis", "t", 18) + L("M60 70 V210", "o", 3) + L("M50 195 L60 210 L70 195", "o", 3) + T(70, 205, "cross", "o", 18) + B(120, 130, 60, 50, "b") + B(200, 130, 60, 50, "b") + B(280, 130, 60, 50, "b") + T(120, 230, "justify = main · align = cross", "r", 18),
    sql: T(24, 40, "JOINs", "b", 26) + `<circle cx="170" cy="130" r="70" fill="none" stroke="${ink.b}" stroke-width="3"/><circle cx="260" cy="130" r="70" fill="none" stroke="${ink.t}" stroke-width="3"/>` + T(205, 136, "INNER", "r", 16) + T(95, 136, "LEFT", "b", 16) + T(300, 136, "RIGHT", "t", 16) + T(40, 230, "LEFT JOIN keeps every row on the left", "k", 16),
    answers: T(24, 44, "Assignment 2", "r", 24) + T(30, 90, "Q1: &lt;expr&gt; → &lt;expr&gt; + &lt;term&gt;", "k", 18) + T(30, 125, "Q2: ambiguous (2 trees)", "k", 18) + T(30, 160, "Q3: copy this exactly ↓", "r", 18) + T(30, 195, "&lt;if&gt; → if (&lt;c&gt;) &lt;s&gt; [else &lt;s&gt;]", "k", 18),
  }[kind];
  return "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 250" width="480" height="250"><rect width="480" height="250" fill="#ffffff"/>${art || ""}</svg>`);
}

/* ---------- sample rooms and their recordings ----------
   A session: when it started (hours ago), its events [minute, kind, who (sample index), text]; "live" ones go on,
   and "next" are the messages that arrive while you watch. A 5th value "r2" marks the message a report is about. */
const AW_ROOMS = [
  { id: "rm1", name: "CS360 — Parser Project", course: "CS360", kind: "study",
    sessions: [
      { id: "rm1-s2", h: 1.3, live: true,
        ev: [[0, "join", 3], [1, "join", 2], [3, "msg", 3, "did anyone finish the lexer part?"], [5, "join", 0], [6, "msg", 2, "almost, stuck on tokens for operators"], [8, "msg", 0, "try one rule per token type first, then the operators"], [11, "board", 0, "tokens"], [15, "msg", 2, "oh that makes sense"], [16, "hp", 2, 0], [20, "timer", 0, "started the 25-minute focus timer"], [46, "msg", 3, "break? 5 min"], [47, "msg", 0, "ok, back at :50"], [52, "join", 17], [55, "msg", 17, "can someone send me the parser code"], [56, "msg", 0, "we explain here, we don’t share code. which part are you stuck on?"], [60, "msg", 17, "whatever"], [64, "msg", 3, "next: the grammar for if-statements"], [70, "board", 3, "tokens2"]],
        next: [["msg", 2, "is the else part optional in our grammar?"], ["msg", 0, "yes, that’s the dangling-else problem"], ["msg", 3, "Sebesta chapter 3 has it"], ["msg", 17, "ok I’ll try it myself"], ["msg", 0, "nice 👍 ask if you get stuck"]] },
      { id: "rm1-s1", h: 27.5,
        ev: [[0, "join", 3], [2, "join", 17], [4, "join", 0], [10, "msg", 3, "can we start with the BNF for expressions?"], [12, "msg", 0, "sure, I’ll draw it"], [14, "board", 0, "bnf"], [30, "msg", 3, "wait, why is it left-recursive?"], [33, "msg", 0, "so the operators group left to right"], [60, "msg", 3, "can you explain it once more, slower?"], [63, "msg", 17, "nobody asked you, just leave the room", "r2"], [64, "msg", 0, "Majed, please be kind. Everyone is learning."], [66, "leave", 3], [70, "leave", 17], [71, "leave", 0]] },
    ] },
  { id: "rm2", name: "CS361 — Subnet Drills", course: "CS361", kind: "study",
    sessions: [
      { id: "rm2-s1", h: 0.6, live: true,
        ev: [[0, "join", 8], [2, "join", 1], [3, "join", 12], [5, "msg", 8, "today: VLSM, ok?"], [7, "msg", 1, "yes please, I keep mixing up the block sizes"], [9, "board", 8, "subnet"], [18, "msg", 12, "so a /26 has 64 addresses, 62 usable?"], [19, "msg", 8, "exactly"], [20, "hp", 12, 8], [28, "timer", 8, "started the 25-minute focus timer"]],
        next: [["msg", 1, "and the broadcast is the last one, .63?"], ["msg", 8, "yes, for the first block"], ["msg", 12, "can we do a /27 next?"], ["msg", 8, "sure, block size 32"]] },
      { id: "rm2-s0", h: 50, ev: [[0, "join", 8], [1, "join", 12], [5, "msg", 8, "quick review before the quiz"], [9, "msg", 12, "what’s a /30 for again?"], [10, "msg", 8, "point-to-point links: 2 usable hosts"], [35, "leave", 12], [36, "leave", 8]] },
    ] },
  { id: "rm3", name: "CS379 — Usability Testing", course: "CS379", kind: "study",
    sessions: [
      { id: "rm3-s1", h: 7.4,
        ev: [[0, "join", 6], [1, "join", 1], [3, "join", 10], [6, "msg", 6, "let’s pick 3 heuristics to test"], [10, "board", 6, "heur"], [31, "msg", 1, "selling my old laptop, DM me 🔥", "r5"], [32, "msg", 6, "not here please, this is a study room"], [50, "msg", 10, "I’ll write up the findings tonight"], [80, "leave", 1], [84, "leave", 10], [85, "leave", 6]] },
    ] },
  { id: "rm4", name: "CS378 — 1-to-1 with Huda", course: "CS378", kind: "tutor", tutor: 6, student: 16,
    sessions: [
      { id: "rm4-s2", h: 49, rating: [5, "Explained it so clearly. I finally get flexbox."],
        ev: [[0, "join", 16], [1, "join", 6], [3, "msg", 6, "hi Joud! flexbox today?"], [4, "msg", 16, "yes, I never get justify vs align"], [8, "board", 6, "flex"], [20, "msg", 16, "ohh so justify is the main axis"], [21, "msg", 6, "exactly 👍 now try the layout from the slides"], [45, "msg", 16, "done! thank you"], [46, "hp", 16, 6], [52, "leave", 6], [52, "leave", 16]] },
      { id: "rm4-s1", h: 122, rating: [4, "Good session, but she started late."],
        ev: [[0, "join", 16], [14, "join", 6], [15, "msg", 6, "sorry I’m late! let’s start with grid"], [16, "msg", 16, "no problem"], [30, "msg", 16, "can you show auto-fit again?"], [31, "msg", 6, "sure: repeat(auto-fit, minmax(200px, 1fr))"], [40, "leave", 6], [40, "leave", 16]] },
    ] },
  { id: "rm5", name: "CS360 — 1-to-1 with Turki", course: "CS360", kind: "tutor", tutor: 9, student: 14,
    sessions: [
      { id: "rm5-s1", h: 26, rating: [2, "He just gave me the answers to copy. I didn’t learn anything."],
        ev: [[0, "join", 14], [2, "join", 9], [3, "msg", 14, "can you explain how to write the grammar for question 3?"], [5, "msg", 9, "just copy this, it’s the answer"], [6, "board", 9, "answers"], [8, "msg", 14, "I wanted to understand it…"], [9, "leave", 9], [10, "leave", 14]] },
      { id: "rm5-s0", h: 170, rating: [4, "Helpful."],
        ev: [[0, "join", 14], [1, "join", 9], [4, "msg", 9, "what topic today?"], [5, "msg", 14, "scope and lifetime"], [30, "msg", 14, "thanks, that helped"], [41, "leave", 9], [41, "leave", 14]] },
    ] },
  { id: "rm6", name: "CS311 — 1-to-1 with Sara", course: "CS311", kind: "tutor", tutor: 0, student: 10,
    sessions: [
      { id: "rm6-s1", h: 75, rating: [5, "Patient and clear. 10/10."],
        ev: [[0, "join", 10], [0, "join", 0], [2, "msg", 0, "hi Nouf, joins today?"], [3, "msg", 10, "yes, LEFT vs INNER"], [6, "board", 0, "sql"], [25, "msg", 10, "so LEFT keeps the rows with no match"], [26, "msg", 0, "yes, with NULLs on the right"], [46, "leave", 0], [46, "leave", 10]] },
    ] },
];
let awLiveExtra = {}; // messages that arrived while you watched (this visit)

/* ---------- recordings: the sample rooms + what this browser recorded (js/recorder.js) ---------- */
const awSet = () => (admLoad().settings || {}).rec || {};
const awDays = () => (awSet().days === null ? null : Number(awSet().days) > 0 ? Number(awSet().days) : 90);
const AW_DAY_OPTS = [[90, "90 days"], [182, "6 months"], [365, "1 year"], [730, "2 years"]];
const awDayLabel = (d) => (d === null ? "until an admin deletes them" : (AW_DAY_OPTS.find(([v]) => v === d) || [0, adPlural(d, "day")])[1]);
/* ---------------------------------------------------------------- v2.7.0
   Rooms that really exist on the server.

   The admin Study rooms area was showing the prototype's AW_ROOMS and whatever this browser had
   recorded, and nothing else - so an admin saw 2 rooms while students saw the 3 that are actually
   in the database. These are read from GET /api/rooms, the same list the students' page reads.

   They are listed on their own rather than merged into "Live now" and "Recordings", because the
   server stores a room (name, course, owner, created, live) and its chat messages - it does NOT
   store what those two sections show: joins and leaves, whiteboard pictures, focus timers, help
   points, voice clips, or per-session recordings. Putting server rooms there would mean inventing
   sessions that never happened. The rest of this area is still the prototype's sample data and is
   now labelled as such.
   ---------------------------------------------------------------- */
let AW_SRV_ROOMS = [];
let AW_SRV_LOADED = false;
async function awLoadServerRooms() {
  const out = [];
  if (window.ccpApi && ccpApi.isLive()) {
    let r = null;
    try { r = await ccpApi.adminListRooms(); } catch (_) { r = null; }
    if (r && r.ok && Array.isArray(r.data)) {
      r.data.forEach((x) => out.push({
        id: x.id,
        name: x.name || "Study room",
        course: (typeof ccpApi.courseCode === "function" ? ccpApi.courseCode(x.courseId) : "") || "",
        courseId: x.courseId == null ? null : x.courseId,
        ownerId: x.ownerId == null ? null : x.ownerId,
        ownerName: (ccpApi.userById && ccpApi.userById[x.ownerId]) || null,
        live: !!(x.isLive === true || x.isLive === 1),
        created: x.createdAt ? Date.parse(x.createdAt) : null,
      }));
    }
  }
  AW_SRV_ROOMS = out;
  AW_SRV_LOADED = true;
  if (typeof awRedraw === "function") awRedraw();
  return out;
}
/* v2.7.0 - an admin renames a real room or moves it to another course.
   PUT /api/rooms/{id} is owner-or-admin on the server, so this works on anyone's room. */
async function awEditRoom(id) {
  const r = AW_SRV_ROOMS.find((x) => String(x.id) === String(id));
  if (!r) { admToast("That room is not here any more.", "error"); return; }
  const v = await ccpForm({
    title: "Edit this study room",
    body: "Moderation: the new name and course are what everyone sees.",
    okText: "Save changes",
    fields: [
      { key: "name", label: "Room name", value: r.name },
      { key: "course", label: "Course", type: "select", value: r.course, options: (typeof COURSES !== "undefined" ? COURSES : []).map((c) => [c.split(" ")[0], c]) },
    ],
  });
  if (v === null) return;
  const name = String(v.name || "").trim();
  if (!name) { admToast("A room needs a name.", "error"); return; }

  const body = { name };
  if (typeof ccpApi === "object" && typeof ccpApi.courseId === "function" && v.course) body.courseId = ccpApi.courseId(v.course);
  let res = null;
  try { res = await ccpApi.updateRoom(r.id, body); } catch (_) { res = null; }
  if (!res || !res.ok) {
    const code = res && res.status;
    admToast(
      code === 403 ? "The server refused: this account is not an admin."
      : code === 401 ? "Your sign-in has expired. Sign in again."
      : code === 404 ? "The server does not have that room any more."
      : "The server did not save that" + (code ? " (error " + code + ")" : "") + ". Nothing was changed.",
      "error");
    return;
  }
  r.name = name;
  if (v.course) r.course = v.course;
  admToast("Saved", "success");
  if (typeof awRedraw === "function") awRedraw();
}

function awServerRoomsHTML() {
  if (!AW_SRV_LOADED) { AW_SRV_LOADED = true; awLoadServerRooms(); }
  const live = !!(window.ccpApi && ccpApi.isLive());
  if (!live) {
    return `<section class="aw-sec" aria-labelledby="aw-srv-h">${awSecHd("aw-srv-h", "Rooms on the server", "No server is reachable from this browser, so this list is empty rather than guessed.")}
      <p class="ad-muted-s aw-none">Not connected to the server.</p></section>`;
  }
  const rows = AW_SRV_ROOMS.map((r) => `<tr>
      <td><b>${adEsc(r.name)}</b>${r.live ? ` <span class="ad-live">${adI("dot", 10)}Live</span>` : ""}</td>
      <td>${r.course ? adEsc(awCourse(r.course)) : `<span class="ad-muted-s">\u2014</span>`}</td>
      <td>${r.ownerName ? adEsc(r.ownerName) : `<span class="ad-muted-s">account #${adEsc(String(r.ownerId == null ? "?" : r.ownerId))}</span>`}</td>
      <td>${r.created ? adWhen(r.created) : `<span class="ad-muted-s">\u2014</span>`}</td>
      <td><span class="ad-muted-s">#${adEsc(String(r.id))}</span></td>
      <td><button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="awEditRoom('${adEsc(String(r.id))}')">${adI("pen", 15)}Edit</button></td>
    </tr>`).join("");
  return `<section class="aw-sec" aria-labelledby="aw-srv-h">${awSecHd("aw-srv-h", "Rooms on the server", "Every study room in the database \u2014 the same list students see. Read from GET /api/rooms.")}
    ${AW_SRV_ROOMS.length
      ? `<div class="ad-card ad-table-card"><table class="ad-table aw-table"><caption class="ad-sr">Study rooms on the server</caption>
          <thead><tr><th scope="col">Room</th><th scope="col">Course</th><th scope="col">Made by</th><th scope="col">Created</th><th scope="col">Id</th><th scope="col"><span class="ad-sr">Actions</span></th></tr></thead>
          <tbody>${rows}</tbody></table></div>
         <p class="ad-muted-s aw-none">${adI("info", 15)} The server keeps a room\u2019s name, course, owner, created date and whether it is live, plus its chat messages. It does not yet keep joins and leaves, whiteboard pictures, focus timers, help points or voice clips, so there is nothing real to replay here. The two sections below are the prototype\u2019s sample recordings.</p>`
      : `<p class="ad-muted-s aw-none">The server has no study rooms yet.</p>`}
  </section>`;
}

let awRoomsMemo = null; // built once per draw (admBump forgets it), then shared by the view, the welcome and the badges
const awForget = () => (awRoomsMemo = null);
function awRooms() {
  if (awRoomsMemo) return awRoomsMemo;
  const now = Date.now(),
    days = awDays(),
    keep = admLoad().keep || {},
    flags = admLoad().flags || {},
    reports = admReports();
  const conv = (raw, room) => {
    const start = now - raw.h * AD_H;
    const events = raw.ev.map(([m, k, who, x, rep]) => ({ t: start + m * AW_M, k, by: awP(who), text: k === "msg" || k === "timer" ? x : "", img: k === "board" ? awBoard(x) : "", to: k === "hp" ? awP(x) : null, rep: rep || "" }));
    (awLiveExtra[raw.id] || []).forEach((e) => events.push(e));
    const ended = raw.live && (admLoad().ended || {})[room.id]; // v2.5.0 update 3: an admin ended this live room
    if (ended) events.push({ t: ended.at, k: "closed", why: "admin", by: { id: ended.by.id, name: ended.by.name, color: (admUser(ended.by.id) || {}).color || pcolor(ended.by.name) }, text: "", img: "", to: null, rep: "" });
    const live = !!raw.live && !ended;
    return { id: raw.id, room, start, end: live ? null : events[events.length - 1].t, live, events, rating: raw.rating ? { stars: raw.rating[0], text: raw.rating[1], by: awP(room.student) } : null, next: raw.next || [] };
  };
  const rooms = AW_ROOMS.map((r) => {
    const room = { ...r, tutor: r.tutor != null ? awP(r.tutor) : null, student: r.student != null ? awP(r.student) : null };
    room.sessions = r.sessions.map((s) => conv(s, r)).sort((a, b) => b.start - a.start);
    return room;
  });
  // rooms really used in this browser
  const loc = typeof ccpRec === "object" ? ccpRec.load() : {},
    locP = (p) => (p ? { ...p, color: (admUser(p.id) || {}).color || pcolor(p.name || "?") } : null);
  Object.values(loc).forEach((r) => {
    const one = r.kind === "tutor" && r.tutor && r.learner; // v2.5.0: a 1-to-1 room from Find a Partner (who teaches, who learns)
    const room = { id: "loc-" + r.id, name: r.name || "Study room", course: r.course || "", kind: one ? "tutor" : "study", local: true, private: !!r.private, tutor: one ? locP(r.tutor) : null, student: one ? locP(r.learner) : null };
    room.sessions = (r.sessions || [])
      .map((s) => {
        const over = now - s.last > 30 * AW_M || !!s.closed;
        return { id: s.id, room, start: s.start, end: over ? s.last : null, live: !over, rating: s.rating ? { stars: s.rating.stars, text: s.rating.text, by: locP(s.rating.by) } : null, next: [],
          events: s.events.map((e) => ({ ...e, by: { ...e.by, color: (admUser(e.by.id) || {}).color || pcolor(e.by.name || "?") }, to: e.to ? { id: "", name: e.to, color: pcolor(e.to) } : null })) };
      })
      .sort((a, b) => b.start - a.start);
    if (room.sessions.length) rooms.push(room);
  });
  // what is marked in each session: reports about a message, flags an admin added; kept or not; when it deletes itself
  rooms.forEach((room) =>
    room.sessions.forEach((s) => {
      s.room = room;
      s.marks = s.events.map((e, i) => {
        const rep = e.rep ? reports.find((r) => r.id === e.rep) : null,
          fl = Object.entries(flags).find(([, f]) => f.sid === s.id && f.ei === i);
        return rep ? { kind: "report", id: rep.id, open: rep.status === "open" } : fl ? { kind: "flag", id: fl[0], open: (reports.find((r) => r.id === fl[0]) || {}).status === "open" } : null;
      });
      s.reportOpen = s.marks.some((m) => m && m.open);
      s.kept = !!keep[s.id] || s.reportOpen;
      s.keptWhy = keep[s.id] ? "An admin chose to keep it" : s.reportOpen ? "A report about it is open" : "";
      s.deletes = s.kept || days === null || s.live ? null : (s.end || s.start) + days * AD_D;
      const people = {};
      s.events.forEach((e) => {
        const p = (people[e.by.id || e.by.name] ||= { ...e.by, msgs: 0, voice: 0, joined: null, left: null, here: false });
        if (e.k === "msg") p.msgs++;
        if (e.k === "mic" && e.on && e.dur) p.voice += e.dur; // v2.5.0: how long they spoke
        if (e.k === "join") {
          if (p.joined == null) p.joined = e.t;
          p.here = true;
        }
        if (e.k === "leave") {
          p.left = e.t;
          p.here = false;
        }
      });
      s.people = Object.values(people);
      s.msgs = s.events.filter((e) => e.k === "msg").length;
    }),
  );
  return (awRoomsMemo = rooms.sort((a, b) => b.sessions.some((s) => s.live) - a.sessions.some((s) => s.live) || b.sessions[0].start - a.sessions[0].start));
}
const awSessions = (rooms = awRooms()) => rooms.flatMap((r) => r.sessions).sort((a, b) => b.start - a.start);
const awLive = (rooms = awRooms()) => rooms.filter((r) => r.sessions.some((s) => s.live));
// rooms someone was in (their page in Admin → Users)
const awSessionsFor = (uid) => awSessions().filter((s) => s.events.some((e) => e.by.id === uid));
// admin flags become reports (Reports tab)
function admFlagReports() {
  const flags = admLoad().flags || {},
    over = admLoad().reports || {};
  return Object.entries(flags).map(([id, f]) => {
    const o = over[id] || {},
      log = o.log || [],
      last = log[log.length - 1],
      status = last && last.a !== "open" ? last.a : "open",
      R = ADM_REASONS[f.reason] || ADM_REASONS.other;
    const by = { id: f.byId, name: f.byName, color: (admUser(f.byId) || {}).color || pcolor(f.byName), at: f.at, words: f.note || "" };
    return { id, type: ADM_TYPES[f.type] ? f.type : "msg", item: f.item, where: f.where, against: { id: f.againstId, name: f.againstName, color: (admUser(f.againstId) || {}).color || pcolor(f.againstName) }, reason: f.reason,
      reasonLabel: R.label, sev: R.sev, reporters: [by], first: by, at: f.at, lastAt: f.at, excerpt: f.excerpt, log, status, handled: status !== "open" ? last : null, rec: f.sid ? [f.rid, f.sid, f.ei] : null, wsub: f.wsub || "", flagged: true };
  });
}
// where a report's thing is in Watch (a moment in a recording, a study set, a quiz…)
function awWatchFor(r) {
  if (r.rec) return `rooms/${r.rec[0]}/${r.rec[1]}/${r.rec[2]}`;
  if (r.wsub) return r.wsub;
  if (r.type === "msg")
    for (const room of AW_ROOMS)
      for (const s of room.sessions) {
        const i = s.ev.findIndex((e) => e[4] === r.id);
        if (i >= 0) return `rooms/${room.id}/${s.id}/${i}`;
      }
  if (r.type === "set") {
    const s = AW_SETS.find((x) => x.rep === r.id);
    if (s) return "sets/" + s.id;
  }
  if (r.type === "quiz") {
    const z = AW_QUIZZES.find((x) => x.rep === r.id);
    if (z) return "quizzes/" + z.id;
  }
  return "";
}

/* ---------- live quizzes ---------- */
const AW_QUIZZES = [
  { id: "qz1", title: "Subnetting sprint", course: "CS361", host: 8, players: [1, 12, 5, 10, 3], live: true, at: 0.1, cur: 3, secs: 20,
    q: [["Usable hosts in a /26", "62"], ["Block size of a /27", "32"], ["The mask for a /28", "255.255.255.240"], ["Network address of 10.0.5.77/26", "10.0.5.64"], ["Broadcast address of 192.168.1.0/25", "192.168.1.127"], ["How many /30 subnets fit in a /24", "64"], ["Usable hosts in a /29", "6"], ["The prefix for 255.255.255.192", "/26"]] },
  { id: "qz2", title: "HCI heuristics duel", course: "CS379", host: 6, players: [0, 2, 16, 17], at: 3.1, secs: 20,
    q: [["Show what the system is doing", "Visibility of system status"], ["Speak the users’ language", "Match between system and the real world"], ["Undo and redo", "User control and freedom"], ["Same words, same meaning", "Consistency and standards"], ["Stop mistakes before they happen", "Error prevention"], ["Keep options in view", "Recognition rather than recall"], ["Shortcuts for experts", "Flexibility and efficiency of use"], ["Only what is needed", "Aesthetic and minimalist design"]] },
  { id: "qz3", title: "CS360 midterm (real questions)", course: "CS360", host: 13, players: [15, 7, 14], at: 216, secs: 20, cheat: [15, 7], rep: "r7",
    q: [["BNF stands for", "Backus–Naur Form"], ["The form of a language’s expressions", "Syntax"], ["The meaning of a language’s expressions", "Semantics"], ["The smallest syntactic unit", "Lexeme"], ["A category of lexemes", "Token"], ["A grammar with two parse trees for one sentence", "Ambiguous"], ["Binding a variable’s type before run time", "Static type binding"], ["Where a variable can be used", "Scope"], ["How long a variable exists", "Lifetime"], ["A language designed for business (1959)", "COBOL"], ["A parser that builds the tree from the root", "Top-down"], ["Done first in 2 + 3 * 4", "The multiplication"]] },
];
const awQz = {}; // the live quiz while you watch it: { cur (question now), at (when it started), done, end }
// a player's answer to one question (sample: steady per player; the cheaters answer fast and always right)
function awAns(z, i, qi) {
  const cheat = (z.cheat || []).includes(i),
    ok = cheat ? true : admRnd(i * 31 + qi * 7 + z.id.length) < 0.72,
    ms = cheat ? 900 + Math.round(admRnd(i + qi) * 500) : 3000 + Math.round(admRnd(i * 3 + qi) * 11000);
  return { ok, ms, pts: ok ? Math.round(1000 * (1 - ms / (z.secs * 1000) / 2)) : 0 };
}
function awQuizzes() {
  const now = Date.now(),
    reps = admReports();
  return AW_QUIZZES.map((z) => {
    const st = awQz[z.id] || {},
      live = !!z.live && !st.done,
      cur = st.cur ?? z.cur ?? 0,
      start = now - z.at * AD_H,
      upto = live ? cur : z.q.length; // questions played so far
    const players = z.players
      .map((i) => {
        const p = awP(i),
          answers = z.q.slice(0, upto).map((_, qi) => awAns(z, i, qi));
        const score = answers.reduce((a, x) => a + x.pts, 0),
          right = answers.filter((x) => x.ok).length,
          avg = answers.length ? answers.reduce((a, x) => a + x.ms, 0) / answers.length : 0;
        return { ...p, i, answers, score, right, avg, fast: answers.length >= 3 && right === answers.length && avg < 2000 };
      })
      .sort((a, b) => b.score - a.score);
    const end = live ? null : st.done ? st.end : start + z.q.length * (z.secs + 8) * 1000,
      report = z.rep ? reps.find((r) => r.id === z.rep) : null;
    return { ...z, live, cur, host: awP(z.host), start, end, upto, players, report, gone: report && (report.status === "deleted" || report.status === "hidden") ? report.status : "" };
  });
}

/* ---------- study sets (every set, also the private ones) ---------- */
const AW_MATH206 = [
  ["First step of Gaussian elimination", "Write the augmented matrix [A | b]"], ["A pivot of 0 means…", "Swap the rows (partial pivoting)"], ["Back substitution starts at…", "The last equation"],
  ["LU factorisation writes A as…", "L × U (lower × upper triangular)"], ["Partial pivoting picks…", "The largest number in the column as the pivot"], ["Gauss–Jordan ends with…", "The identity matrix on the left"],
  ["The Jacobi method uses…", "Only the values from the last step"], ["The Gauss–Seidel method uses…", "Each new value as soon as it is found"], ["Jacobi and Gauss–Seidel surely converge when A is…", "Strictly diagonally dominant"],
  ["The work in Gaussian elimination grows like…", "n³ (about n³/3 multiplications)"], ["An ill-conditioned system…", "Changes a lot when its numbers change a little"], ["Stop an iterative method when…", "The change is smaller than the tolerance"],
];
const AW_SETS = [
  { id: "st1", by: 13, title: "CS361 final — all answers", course: "CS361", vis: "public", saves: 37, h: 30, rep: "r1",
    cards: ["B", "D", "A", "C", "B", "A", ...Array.from({ length: 34 }, (_, k) => "ABCD"[(k * 7 + 2) % 4])].map((a, k) => [`Q${k + 1}`, a]) },
  { id: "st2", by: 16, title: "MATH206 — Chapter 3", course: "MATH206", vis: "public", saves: 12, h: 120, rep: "r4", same: "st3", cards: AW_MATH206 },
  { id: "st3", by: 5, title: "Numerical Analysis Ch. 3", course: "MATH206", vis: "public", saves: 21, h: 300, cards: AW_MATH206 },
  { id: "st4", by: 9, title: "CS360 assignment 2 — solutions", course: "CS360", vis: "private", saves: 0, h: 50,
    cards: [["Q1: grammar for sums", "<expr> → <expr> + <term> | <term>"], ["Q2: is it ambiguous?", "Yes: two parse trees for a + b * c"], ["Q3: if-statement grammar", "<if> → if (<c>) <s> [else <s>]"]] },
  { id: "st5", by: 0, title: "SQL Joins — every type", course: "CS311", vis: "public", saves: 88, h: 400,
    cards: [["Keeps only the rows that match", "INNER JOIN"], ["Keeps every row on the left", "LEFT JOIN"], ["Keeps every row on the right", "RIGHT JOIN"], ["Keeps every row from both tables", "FULL OUTER JOIN"], ["Every row with every row", "CROSS JOIN"], ["A table joined with itself", "A self join"], ["No match on the right gives…", "NULL in those columns"], ["Filters groups after GROUP BY", "HAVING"]] },
  { id: "st6", by: 2, title: "Eight Golden Rules", course: "CS379", vis: "public", saves: 54, h: 260,
    cards: [["Rule 1", "Strive for consistency"], ["Rule 2", "Seek universal usability"], ["Rule 3", "Offer informative feedback"], ["Rule 4", "Design dialogs to yield closure"], ["Rule 5", "Prevent errors"], ["Rule 6", "Permit easy reversal of actions"], ["Rule 7", "Keep users in control"], ["Rule 8", "Reduce short-term memory load"]] },
  { id: "st7", by: 8, title: "IPv4 Subnetting drills", course: "CS361", vis: "public", saves: 61, h: 180,
    cards: [["Usable hosts in a /26", "62"], ["Block size of a /27", "32"], ["Mask for a /28", "255.255.255.240"], ["Usable hosts in a /30", "2"], ["Prefix for 255.255.255.192", "/26"], ["Broadcast address of 192.168.1.0/25", "192.168.1.127"], ["How many /26 subnets fit in a /24", "4"], ["Usable hosts in a /29", "6"]] },
  { id: "st8", by: 3, title: "BNF notes (mine)", course: "CS360", vis: "private", saves: 0, h: 90,
    cards: [["BNF", "Backus–Naur Form"], ["A lexeme", "The smallest syntactic unit"], ["A token", "A category of lexemes"], ["An ambiguous grammar", "Two or more parse trees for one sentence"]] },
];
const AW_RISKY = /\b(answers?|solutions?|final|midterm|exam|leak(ed)?)\b/i;
/* ---------------------------------------------------------------- v2.7.0
   Real study sets.

   Until now this page rendered AW_SETS only — eight invented sets ("st1".."st8"). Nothing an
   admin did here touched a real set, which is why "delete" appeared to be missing: there was
   nothing real to delete. awRealSets() is filled from GET /api/admin/sets (admins see private
   and hidden sets too) and, with no server, from the browser's own SETS so the page still shows
   something true. The sample rows are kept because Reports links point at them, but they are
   tagged `sample` and the actions refuse to pretend they changed anything.
   ---------------------------------------------------------------- */
let AW_REAL = [];
let AW_REAL_LOADED = false;
let AW_REAL_NOTE = null; // why this list is not the admin's full one, in words, or null when it is

/* v2.7.0 fix. This used to fall back to the browser's own SETS whenever the admin list came
   back empty or refused - and SETS holds the built-in course sets from js/course-sets.js,
   which are not rows in the database at all. The page then showed "CS379 Hard Mode",
   "CS378 Review" and "CSE361 Networking" as though an admin were looking at real study sets,
   while a set a student had just created was nowhere, because the admin call had been
   refused and nobody was told. Now: the admin list if the server gives it, otherwise the
   list every signed-in user can read (GET /api/sets, so private and hidden sets are missing),
   and either way a line on screen saying which one this is. Never the built-in sets. */
async function awLoadRealSets() {
  const out = [];
  let note = null;
  const row = (x, rich) => ({
    id: "real-" + x.id, realId: x.id, title: x.title || "Untitled set",
    course: (typeof ccpApi.courseCode === "function" ? ccpApi.courseCode(x.courseId) : "") || "",
    vis: x.isPublic === false ? "private" : "public",
    saves: 0, at: x.createdAt ? Date.parse(x.createdAt) : Date.now(),
    cards: new Array(Math.max(0, +x.cardCount || 0)).fill(["", ""]),
    hidden: x.hidden ? { at: null, by: "an admin" } : null,
    ownerName: rich ? (x.ownerName || null) : null,
    ownerAcademicId: rich ? (x.ownerAcademicId || null) : null,
    ownerId: x.ownerId == null ? null : x.ownerId,
  });
  if (!(window.ccpApi && ccpApi.isLive())) {
    AW_REAL = [];
    AW_REAL_NOTE = "Not connected to the server, so no real study sets can be shown. Everything below is sample data.";
    AW_REAL_LOADED = true;
    if (typeof awRedraw === "function") awRedraw();
    return [];
  }
  let r = null;
  try { r = await ccpApi.adminListSets(); } catch (_) { r = null; }
  if (r && r.ok && Array.isArray(r.data)) {
    r.data.forEach((x) => out.push(row(x, true)));
  } else {
    const code = r && r.status;
    note = code === 403
        ? "The server does not accept this account as an admin, so this is the list every signed-in student sees: sets that are private or hidden are missing. Nothing you change here will be saved for anyone else until the account's role is admin on the server."
      : code === 401
        ? "Your sign-in has expired, so this is the list every signed-in student sees. Sign in again for the full admin list."
        : "The admin list could not be read" + (code ? " (error " + code + ")" : "") + ", so this is the list every signed-in student sees.";
    let s = null;
    try { s = await ccpApi.req("/sets"); } catch (_) { s = null; }
    if (s && s.ok && Array.isArray(s.data)) s.data.forEach((x) => out.push(row(x, false)));
    else note = "No study sets could be read from the server" + (s && s.status ? " (error " + s.status + ")" : "") + ". Everything below is sample data.";
  }
  AW_REAL = out;
  AW_REAL_NOTE = note;
  AW_REAL_LOADED = true;
  if (typeof awRedraw === "function") awRedraw();
  return out;
}

function awSets() {
  const hidden = admLoad().hiddenSets || {},
    rep = admReports(),
    now = Date.now();
  if (!AW_REAL_LOADED) { AW_REAL_LOADED = true; awLoadRealSets(); }
  const real = AW_REAL.map((s) => ({
    ...s,
    author: { name: s.ownerName || "A student", id: s.ownerAcademicId || "" },
    report: null, risky: AW_RISKY.test(s.title), sample: false,
  }));
  const sets = real.concat(AW_SETS.map((s) => ({ ...s, author: awP(s.by), at: now - s.h * AD_H, hidden: hidden[s.id] || null, report: s.rep ? rep.find((x) => x.id === s.rep) : null, risky: AW_RISKY.test(s.title), sample: true })));
  sets.forEach((s) => {
    s.copyOf = s.same ? sets.find((x) => x.id === s.same) : null;
    s.copiedBy = sets.find((x) => x.same === s.id) || null;
  });
  return sets;
}

/* ---------- find a partner ---------- */
const AW_LISTINGS = [[3, "CS360", "learn", "Evenings", "Prepping for the parser project, wants someone to explain the tricky parts.", 30], [12, "CS361", "learn", "Weekends", "Stuck on subnetting, wants someone to explain.", 50], [6, "CS378", "teach", "Afternoons", "Tutor: happy to help with Flexbox and Grid.", 100], [7, "CS379", "learn", "Any time", "Wants someone to explain how to run the usability test.", 3], [10, "CS311", "teach", "Mornings", "Revised the database chapters, happy to explain joins before the quiz.", 70], [16, "MATH206", "learn", "Evenings", "Need help with chapter 3.", 20]];
const AW_REQUESTS = [[12, 8, "CS361", "accepted", 48], [16, 6, "CS378", "accepted", 60], [3, 0, "CS360", "pending", 5], [14, 9, "CS360", "accepted", 172], ...[0, 2, 4, 8, 10, 12, 14, 16, 6].map((to, k) => [7, to, "CS379", k % 3 === 0 ? "declined" : "pending", 3 - k * 0.2])];
const awGoal = { learn: "Wants to be taught", teach: "Offers to teach" };
function awPartners() {
  const now = Date.now(),
    listings = AW_LISTINGS.map(([i, course, goal, avail, note, h]) => ({ who: awP(i), course, goal, avail, note, at: now - h * AD_H })).sort((a, b) => b.at - a.at),
    requests = AW_REQUESTS.map(([f, t, course, status, h]) => ({ from: awP(f), to: awP(t), course, status, at: now - h * AD_H })).sort((a, b) => b.at - a.at);
  // many requests from one person in a short time (spam, or someone pushing people)
  const bursts = [],
    byFrom = {};
  requests.forEach((r) => (byFrom[r.from.id] ||= []).push(r));
  Object.values(byFrom).forEach((list) => {
    if (list.length < 5) return;
    const span = list[0].at - list[list.length - 1].at;
    if (span <= 3 * AD_H) bursts.push({ who: list[0].from, list, n: list.length, span, pending: list.filter((r) => r.status === "pending").length, declined: list.filter((r) => r.status === "declined").length });
  });
  return { listings, requests, bursts };
}

/* ---------- tutors: are they doing their job? ---------- */
function awTutors(rooms = awRooms()) {
  const now = Date.now();
  return admUsers()
    .filter((u) => u.tutor)
    .map((u) => {
      const sessions = rooms
        .filter((r) => r.kind === "tutor" && r.tutor && r.tutor.id === u.academicId)
        .flatMap((r) =>
          r.sessions.map((s) => {
            const tj = s.events.find((e) => e.k === "join" && e.by.id === u.academicId),
              sj = s.events.find((e) => e.k === "join" && e.by.id !== u.academicId);
            const late = tj && sj ? Math.max(0, Math.round((tj.t - sj.t) / AW_M)) : 0,
              mins = Math.round(((s.end || now) - s.start) / AW_M);
            return { s, late, mins, student: r.student, short: !s.live && mins < 15 };
          }),
        )
        .sort((a, b) => b.s.start - a.s.start);
      const month = sessions.filter((x) => now - x.s.start < 30 * AD_D),
        rated = sessions.filter((x) => x.s.rating),
        avg = rated.length ? rated.reduce((a, x) => a + x.s.rating.stars, 0) / rated.length : null,
        onTime = sessions.length ? sessions.filter((x) => x.late <= 5).length / sessions.length : null,
        low = rated.filter((x) => x.s.rating.stars <= 2),
        short = sessions.filter((x) => x.short),
        late = sessions.filter((x) => x.late > 5);
      const issues = [
        low.length && `${adPlural(low.length, "low rating")} (${low.map((x) => x.s.rating.stars + "★").join(", ")})`,
        short.length && adPlural(short.length, "very short session") + " (under 15 minutes)",
        late.length && `Started late ${late.length === 1 ? "once" : late.length + " times"} (${late.map((x) => x.late + " min").join(", ")})`,
      ].filter(Boolean);
      return { u, sessions, month, avg, onTime, low, short, late, issues, courses: [...new Set(sessions.map((x) => x.s.room.course))],
        hours: Math.round(month.reduce((a, x) => a + x.mins, 0) / 6) / 10,
        status: !sessions.length ? "none" : low.length || short.length ? "check" : late.length ? "watch" : "good" };
    })
    .sort((a, b) => { const r = { check: 0, watch: 1, good: 2, none: 3 }; return r[a.status] - r[b.status] || a.u.name.localeCompare(b.u.name); });
}

/* ===================================================================== THE VIEWS */
Object.assign(admState, { wq: "", wc: "all", wf: "all", wonly: false, sq: "", sc: "all", sf: "all", pf: "all" });
const AW_AREAS = [
  { id: "rooms", label: "Study rooms", ic: "rooms" },
  { id: "quizzes", label: "Live quizzes", ic: "quiz" },
  { id: "sets", label: "Study sets", ic: "sets" },
  { id: "partners", label: "Find a partner", ic: "users" },
  { id: "tutors", label: "Tutors", ic: "star" },
];
const awParts = () => {
  const p = String(admState.sub || "").split("/");
  return { area: AW_AREAS.some((a) => a.id === p[0]) ? p[0] : "rooms", a: p[1] || "", b: p[2] || "", c: p[3] || "" };
};
const awGo = (sub) => `href="${admHref("watch", sub)}" data-ad-go="watch" data-ad-sub="${adEsc(sub)}"`;
const awUserA = (p) => (p && p.id && admUser(p.id) ? `href="${admHref("users", p.id)}" data-ad-go="users" data-ad-sub="${adEsc(p.id)}"` : "");
const awWho = (p, cls, inner) => {
  const a = awUserA(p);
  return a ? `<a class="${cls}" ${a}>${inner}</a>` : `<span class="${cls}">${inner}</span>`;
};
const awCourse = (code) => (typeof COURSES !== "undefined" && COURSES.find((x) => x.startsWith(code + " "))) || code;
const awDur = (ms) => {
  const m = Math.max(0, Math.round(ms / AW_M));
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min`;
};
const awClock = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000)),
    h = Math.floor(s / 3600),
    m = Math.floor((s % 3600) / 60);
  return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0");
};
const awNum = (n) => Number(n).toLocaleString("en-US");
const awChip = (tone, ic, text) => `<span class="ad-chip${tone ? " ad-chip-" + tone : ""}">${ic ? adI(ic, 12) : ""}${text}</span>`;
let awCtx = {}, awCtxN = 0; // what each Flag button is about (filled while drawing)
const awKey = (ctx) => {
  const k = "k" + ++awCtxN;
  awCtx[k] = ctx;
  return k;
};
let awView = null; // the room on screen: { s, dur, hl }
let awT = 0, awT2 = 0; // its timers (the live feed, the replay, the live quiz)
const awLiveIdx = {}; // how many of a live session's next messages already arrived
const awPlay = { sid: "", t: 0, on: false, speed: 20, touched: false };
// the view is about to change: stop what it was doing
function awStop() {
  clearTimeout(awT);
  clearInterval(awT2);
  awT = awT2 = 0;
  awPlay.on = false;
  if (typeof awVoiceStop === "function") awVoiceStop(); // v2.5.0
}
// redraw the view without moving the page (and keep the focus where it was)
function awRedraw() {
  const y = scrollY,
    f = document.activeElement && document.activeElement.id;
  admPaint({ focus: false, scroll: "keep", animate: false });
  scrollTo(0, y);
  if (f) document.getElementById(f)?.focus({ preventScroll: true });
}

function admWatchHTML() {
  awCtx = {};
  awView = null;
  const P = awParts(),
    rooms = awRooms();
  let body;
  if (P.area === "rooms") body = P.a ? awRoomHTML(rooms, P) : awRoomsHTML(rooms);
  else if (P.area === "quizzes") body = P.a ? awQuizHTML(P.a) : awQuizzesHTML();
  else if (P.area === "sets") body = P.a ? awSetHTML(P.a) : awSetsHTML();
  else if (P.area === "partners") body = awPartnersHTML();
  else body = P.a ? awTutorHTML(P.a, rooms) : awTutorsHTML(rooms);
  return `<div class="aw" data-area="${P.area}">${P.a ? "" : awStripHTML() + awNavHTML(rooms, P.area)}${body}</div>`;
}
const awCrumbs = (area, last) => adCrumbs([["Watch", "watch"], [AW_AREAS.find((a) => a.id === area).label, "watch", area], [last]]);
function awStripHTML() {
  const d = awDays(),
    opts = AW_DAY_OPTS.some(([v]) => v === d) ? AW_DAY_OPTS : [[d, d === null ? "Until an admin deletes them" : adPlural(d, "day")], ...AW_DAY_OPTS];
  return `<section class="aw-strip" aria-label="How watching works">
    <span class="aw-strip-ic">${adI("eyeOff", 20)}</span>
    <p class="aw-strip-t"><b>Students can’t see you here.</b> Watching never shows a “joined” message, and you’re not in any member or player list. Study rooms are recorded; students are told in the community rules and the FAQ.</p>
    <label class="aw-keep"><span>Keep room recordings for</span><select id="aw-days" onchange="awSetDays(this)">${opts.map(([v, l]) => `<option value="${v}"${v === d ? " selected" : ""}>${l}${v === 90 ? " (normal)" : ""}</option>`).join("")}</select></label>
  </section>`;
}
async function awSetDays(sel) {
  const old = awDays(),
    v = sel.value === "null" ? null : Number(sel.value);
  if (v !== null && (old === null || v < old)) {
    const n = awSessions().filter((s) => !s.kept && !s.live && (s.end || s.start) < Date.now() - v * AD_D).length;
    if (n && !(await admConfirm({ title: `Delete recordings older than ${awDayLabel(v)}?`, text: `${adPlural(n, "recording")} will be deleted now. Kept recordings, and recordings with an open report, stay.`, ok: "Delete them", danger: true }))) {
      sel.value = String(old);
      return;
    }
  }
  admPut("settings", "rec", { days: v }); // TODO(backend): PUT /api/admin/settings {recordingDays}
  if (typeof ccpRec === "object" && ccpRec.prune) ccpRec.prune(); // this browser: delete what is too old now
  admToast(`Room recordings are kept for ${awDayLabel(v)} now`);
  awRedraw();
}
function awNavHTML(rooms, cur) {
  const live = awLive(rooms).length,
    qz = awQuizzes(),
    ql = qz.filter((z) => z.live).length,
    tut = awTutors(rooms),
    check = tut.filter((t) => t.status === "check").length,
    pr = awPartners();
  const n = {
    rooms: live ? [`${live} live`, "is-live"] : [awSessions(rooms).length, ""],
    quizzes: ql ? [`${ql} live`, "is-live"] : [qz.length, ""],
    sets: [awSets().length, ""], // v2.7.0: the real sets too, not only the 8 sample rows
    partners: pr.bursts.length ? [`${pr.bursts.length} to check`, "is-warn"] : [pr.listings.length, ""],
    tutors: check ? [`${check} to check`, "is-warn"] : [tut.length, ""],
  };
  return `<nav class="aw-nav" aria-label="What to watch">${AW_AREAS.map((a) => `<a ${awGo(a.id)}${a.id === cur ? ' aria-current="page"' : ""}>${adI(a.ic, 18)}<span class="aw-nav-l">${a.label}</span><b class="aw-n ${n[a.id][1]}">${n[a.id][1] === "is-live" ? '<i aria-hidden="true"></i>' : ""}${n[a.id][0]}</b></a>`).join("")}</nav>`;
}
const awSecHd = (id, title, text, extra = "") => `<div class="aw-sec-hd"><h2 class="ad-h2" id="${id}">${title}</h2>${text ? `<p>${text}</p>` : ""}${extra}</div>`;

/* ---------- study rooms: live now + recordings ---------- */
function awRoomsHTML(rooms) {
  const live = awLive(rooms),
    all = awSessions(rooms).filter((s) => !s.live),
    n = { all: all.length, rep: all.filter((s) => s.marks.some(Boolean)).length, tutor: all.filter((s) => s.room.kind === "tutor").length, kept: all.filter((s) => s.kept).length },
    courses = [...new Set(all.map((s) => s.room.course).filter(Boolean))].sort();
  const liveHTML = live.length ? `<div class="aw-lives">${live.map((r) => awLiveCard(r, r.sessions.find((s) => s.live))).join("")}</div>` : `<p class="ad-muted-s aw-none">No room is live right now.</p>`;
  // v2.7.0: the real rooms first, then the prototype's sample recordings, labelled as samples.
  return `${awServerRoomsHTML()}
    <section class="aw-sec" aria-labelledby="aw-live-h">${awSecHd("aw-live-h", "Live now (sample data)", "The prototype\u2019s rooms, plus any this browser recorded. Open one to watch it as it happens.")}${liveHTML}</section>
    <section class="aw-sec" aria-labelledby="aw-rec-h">${awSecHd("aw-rec-h", "Recordings (sample data)", `The prototype\u2019s recordings, plus any this browser made, kept for ${awDayLabel(awDays())}. A recording with an open report is kept until the report is closed. The server does not store recordings yet.`)}
      <div class="ad-toolbar" role="search" aria-label="Find recordings">
        <label class="ad-search">${adI("search", 18)}<span class="ad-sr">Search recordings</span><input type="search" id="aw-q" placeholder="Search rooms, names or words" value="${adEsc(admState.wq)}" oninput="admState.wq=this.value;awRecRefresh()" autocomplete="off"><kbd aria-hidden="true">/</kbd></label>
        <div class="ad-seg" role="group" aria-label="Show">${[["all", "All"], ["rep", "Reported"], ["tutor", "1-to-1 tutoring"], ["kept", "Kept longer"]].map(([v, l]) => `<button type="button" data-wf="${v}" aria-pressed="${admState.wf === v}" onclick="admState.wf='${v}';awRecRefresh(true)">${l} <span>${n[v]}</span></button>`).join("")}</div>
        <label class="ad-select"><span class="ad-sr">Course</span><select id="aw-wc" onchange="admState.wc=this.value;awRecRefresh(true)"><option value="all">All courses</option>${courses.map((c) => `<option value="${c}"${admState.wc === c ? " selected" : ""}>${adEsc(c)}</option>`).join("")}</select></label>
      </div>
      <div id="aw-rec-res">${awRecResHTML(rooms)}</div>
    </section>`;
}
function awLiveCard(r, s) {
  const here = s.people.filter((p) => p.here),
    last = [...s.events].reverse().find((e) => e.k === "msg");
  return `<a class="aw-lc" ${awGo(`rooms/${r.id}/${s.id}`)}>
    <span class="aw-lc-top"><span class="ad-live">${adI("dot", 10)}Live</span>${r.course ? awChip("", "", adEsc(r.course)) : ""}${r.kind === "tutor" ? awChip("star", "star", "1-to-1 tutoring") : ""}${r.local ? awChip("", "", "Recorded in this browser") : ""}</span>
    <b class="aw-lc-t">${adEsc(r.name)}</b>
    <span class="aw-lc-m"><span class="ad-stack">${here.slice(0, 5).map((p) => adAv(p.name, p.color, "xs")).join("")}</span><span>${adPlural(here.length, "person", "people")} here · started ${adAgo(s.start)}</span></span>
    ${last ? `<span class="aw-lc-last"><b>${adEsc(adFirst(last.by.name))}:</b> ${adEsc(last.text)}</span>` : ""}
    <span class="aw-lc-go">${adI("eye", 17)}Watch live${adI("right", 15)}</span>
  </a>`;
}
function awRecList(rooms) {
  const q = admState.wq.trim().toLowerCase();
  return awSessions(rooms)
    .filter((s) => !s.live)
    .filter((s) => admState.wc === "all" || s.room.course === admState.wc)
    .filter((s) => admState.wf === "all" || (admState.wf === "rep" ? s.marks.some(Boolean) : admState.wf === "tutor" ? s.room.kind === "tutor" : s.kept))
    .filter((s) => !q || [s.room.name, s.room.course, ...s.people.map((p) => p.name), ...s.events.map((e) => e.text || "")].join(" ").toLowerCase().includes(q));
}
function awRecResHTML(rooms = awRooms()) {
  const list = awRecList(rooms),
    all = awSessions(rooms).filter((s) => !s.live).length,
    filtered = admState.wq.trim() || admState.wf !== "all" || admState.wc !== "all",
    clear = `<button type="button" class="ad-linkbtn" onclick="awRecClear()">Clear the filters</button>`;
  if (!list.length) return `<p class="ad-count" aria-live="polite">0 of ${adPlural(all, "recording")}</p>` + adEmpty("search", "No recordings match", "Try another word, or clear the filters.", `<button type="button" class="ad-btn ad-btn-ghost" onclick="awRecClear()">Clear the filters</button>`);
  const kept = list.filter((s) => s.kept).length;
  return `<p class="ad-count" aria-live="polite">${list.length === all ? adPlural(all, "recording") : `${list.length} of ${all} recordings`}${kept ? ` · ${kept} kept longer` : ""}${filtered ? ` · ${clear}` : ""}</p>
    <div class="ad-card ad-table-card"><table class="ad-table aw-table">
      <caption class="ad-sr">Room recordings, newest first</caption>
      <thead><tr><th scope="col">Room</th><th scope="col">When</th><th scope="col">Length</th><th scope="col">People</th><th scope="col" class="ad-num">Messages</th><th scope="col">Deletes itself</th></tr></thead>
      <tbody>${list.map(awRecRow).join("")}</tbody></table></div>`;
}
function awRecRow(s) {
  const sub = `rooms/${s.room.id}/${s.id}`,
    m = s.marks.filter(Boolean),
    open = m.filter((x) => x.open).length;
  return `<tr data-aw-row="${adEsc(sub)}">
    <td data-l="Room"><a class="aw-rt" ${awGo(sub)}><span class="aw-rt-ic">${adI(s.room.kind === "tutor" ? "star" : "rooms", 17)}</span><span><b>${adEsc(s.room.name)}</b><small>${s.room.course ? adEsc(s.room.course) + " · " : ""}${s.room.kind === "tutor" ? "1-to-1 tutoring" : "Study room"}${s.room.local ? " · recorded in this browser" : ""}</small></span></a>${m.length ? `<span class="aw-rt-tags">${open ? awChip("bad", "flag", adPlural(open, "open report")) : awChip("", "flag", "Reported · handled")}</span>` : ""}</td>
    <td data-l="When"><time datetime="${new Date(s.start).toISOString()}">${adWhen(s.start)}</time><small class="aw-ago">${adAgo(s.start)}</small></td>
    <td data-l="Length">${awDur(s.end - s.start)}</td>
    <td data-l="People"><span class="aw-ppl"><span class="ad-stack">${s.people.slice(0, 4).map((p) => adAv(p.name, p.color, "xs")).join("")}</span>${s.people.length}</span></td>
    <td data-l="Messages" class="ad-num">${s.msgs}</td>
    <td data-l="Deletes itself">${s.kept ? `<span class="ad-chip ad-chip-brand" title="${adEsc(s.keptWhy)}">${adI("shield", 12)}Kept</span><small class="aw-ago">${adEsc(s.keptWhy)}</small>` : s.deletes ? `<time datetime="${new Date(s.deletes).toISOString()}" title="${adWhen(s.deletes)}">${adDate(s.deletes)}</time>` : "Never"}</td>
  </tr>`;
}
let awRecT = 0;
function awRecRefresh(now) {
  clearTimeout(awRecT);
  if (now) document.querySelectorAll(".aw .ad-seg [data-wf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.wf === admState.wf)));
  awRecT = setTimeout(() => {
    const r = document.getElementById("aw-rec-res");
    if (r) r.innerHTML = awRecResHTML();
  }, now ? 0 : 90);
}
function awRecClear() {
  Object.assign(admState, { wq: "", wf: "all", wc: "all" });
  awRedraw();
  document.getElementById("aw-q")?.focus();
}
// a click anywhere on a recording's row opens it (the room's name is the real link)
document.addEventListener("click", (e) => {
  const row = e.target.closest && e.target.closest("#admin tr[data-aw-row]");
  if (!row || e.target.closest("a, button, input, select")) return;
  admGo("watch", row.dataset.awRow);
});

/* ---------- one room: a live room, or a recording you can replay ---------- */
const AW_EV = {
  join: ["enter", () => "joined the room"],
  leave: ["logout", () => "left the room"],
  board: ["pen", () => "drew on the whiteboard"],
  clear: ["eraser", () => "cleared the whiteboard"],
  timer: ["clock", (e) => e.text || "used the timer"],
  hp: ["star", (e) => (e.given === false ? "took back the help point from " : "gave a help point to ") + ((e.to && e.to.name) || "someone")],
  mic: ["mic", (e) => (e.on ? "turned the mic on" : "turned the mic off")], // v2.5.0: the voice is kept with the recording
  closed: ["lock", (e) => "closed the room" + ({ time: " (it reached its time limit)", empty: " (nobody was in it for 5 minutes)", admin: " (the CCP team)" }[e.why] || "")], // v2.5.0 update 3
};
function awRoomHTML(rooms, P) {
  const room = rooms.find((r) => r.id === P.a);
  if (!room) return awCrumbs("rooms", "Not found") + adEmpty("rooms", "This room isn’t here", "It may have been deleted, or its recordings were older than the time they’re kept.", `<a class="ad-btn ad-btn-primary" ${awGo("rooms")}>See all rooms</a>`);
  const s = room.sessions.find((x) => x.id === P.b) || room.sessions.find((x) => x.live) || room.sessions[0],
    dur = Math.max(1000, (s.end || Date.now()) - s.start),
    hl = P.c !== "" && s.events[+P.c] && s.id === P.b ? +P.c : -1;
  awView = { s, dur, hl };
  if (awPlay.sid !== s.id) Object.assign(awPlay, { sid: s.id, t: dur, on: false, touched: false });
  if (hl >= 0) Object.assign(awPlay, { t: s.events[hl].t - s.start, touched: true });
  awPlay.t = Math.min(awPlay.t, dur);
  const tutor = room.kind === "tutor",
    mine = !!(admLoad().keep || {})[s.id]; // an admin chose to keep it
  const acts = [
    s.live ? `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm aw-end" onclick="awEndRoom()">${adI("lock", 16)}End room</button>` : "", // v2.5.0 update 3
    room.sessions.length > 1 ? `<label class="aw-sess"><span>Recording</span><select id="aw-sess" onchange="admGo('watch','rooms/${room.id}/'+this.value,{},{focus:'#aw-vh-h'})">${room.sessions.map((x) => `<option value="${adEsc(x.id)}"${x.id === s.id ? " selected" : ""}>${adWhen(x.start)} · ${x.live ? "live now" : awDur(x.end - x.start)}</option>`).join("")}</select></label>` : "",
    s.live ? "" : `<button type="button" class="ad-btn ad-btn-${mine ? "soft" : "ghost"} ad-btn-sm" id="aw-keep" aria-pressed="${mine}" onclick="awKeep('${s.id}',${!mine})">${adI("shield", 16)}${mine ? "Kept: stop keeping it" : "Keep this recording"}</button>`,
    `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="awExport()">${adI("download", 16)}Save the chat (.txt)</button>`,
    `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="awCopyLink()">${adI("link", 16)}Copy link</button>`,
  ].join("");
  const keepNote = s.live
    ? `<p class="ad-banner ad-tone-brand aw-banner">${adI("eyeOff", 17)}<span>You’re watching live and nobody can see you: no “joined” message, and you’re not in the member list. It’s being recorded.</span></p>`
    : `<p class="aw-del">${adI(s.kept ? "shield" : "trash", 16)}<span>${s.kept ? `${adEsc(s.keptWhy)}: it won’t delete itself.` : s.deletes ? `Deletes itself on <time datetime="${new Date(s.deletes).toISOString()}">${adLongDate(s.deletes)}</time> (${awDayLabel(awDays())} after the visit).` : "It won’t delete itself."}</span></p>`;
  return `${awCrumbs("rooms", adEsc(room.name))}
    <section class="ad-card aw-vh" aria-labelledby="aw-vh-h">
      <div class="aw-vh-main">
        <p class="ad-det-tags">${s.live ? `<span class="ad-live">${adI("dot", 10)}Live</span>` : awChip("", "rec", "Recording")}${room.course ? awChip("", "", adEsc(room.course)) : ""}${tutor ? awChip("star", "star", "1-to-1 tutoring") : room.private ? awChip("", "lock", "Private 1-to-1") : awChip("", "rooms", "Study room")}${room.local ? awChip("", "", "Recorded in this browser") : ""}${s.reportOpen ? awChip("bad", "flag", "Open report") : ""}</p>
        <h2 id="aw-vh-h" tabindex="-1">${adEsc(room.name)}</h2>
        <p class="ad-where">${adI("calendar", 15)}<span><time datetime="${new Date(s.start).toISOString()}">${adLongDate(s.start)}, ${adClock(s.start)}</time> · ${s.live ? `live for ${awDur(Date.now() - s.start)}` : awDur(dur)} · ${adPlural(s.people.length, "person", "people")} · <span id="aw-msgs">${adPlural(s.msgs, "message")}</span></span></p>
      </div>
      <div class="aw-vh-acts">${acts}</div>
      ${keepNote}
    </section>
    ${s.live ? "" : awPlayerHTML(s, dur)}
    <div class="aw-vgrid">
      <section class="ad-card aw-logc" aria-labelledby="aw-log-h">
        <header class="ad-card-hd"><div><h2 id="aw-log-h">${adI("msg", 18)}Chat and activity</h2><p>${s.live ? "New messages show up as they’re sent." : "Everything that happened, in order. Choose a time to see the whiteboard at that moment."}</p></div>
          <div class="ad-seg aw-only" role="group" aria-label="Show"><button type="button" aria-pressed="${!admState.wonly}" onclick="awOnly(false)">Everything</button><button type="button" aria-pressed="${admState.wonly}" onclick="awOnly(true)">Messages only</button></div></header>
        <div class="aw-logw">
          <ol class="aw-log${admState.wonly ? " is-msgs" : ""}" id="aw-log" tabindex="0" aria-label="Chat and activity">${s.events.map((e, i) => awEvHTML(s, e, i)).join("") || `<li class="ad-muted-s">Nothing happened in this room.</li>`}</ol>
          ${s.live ? `<button type="button" class="aw-newpill" id="aw-newpill" hidden onclick="awToBottom()">${adI("down", 15)}New messages</button>` : ""}
        </div>
        ${s.live ? `<p class="aw-ro">${adI("info", 16)}<span>Watching only: you can’t write here. To talk to them, open the room from Student view, where they’ll see your name.</span></p>` : ""}
      </section>
      <aside class="aw-side" aria-label="The whiteboard and the people">
        ${awBoardCardHTML(s)}
        ${awPeopleCardHTML(s)}
        ${s.rating ? awRatingHTML(s) : ""}
      </aside>
    </div>`;
}
function awEvHTML(s, e, i, isNew) {
  const m = s.marks[i],
    tutorId = s.room.tutor && s.room.tutor.id,
    who = e.by || { name: "Someone" };
  const time = s.live ? `<time class="aw-ev-t" datetime="${new Date(e.t).toISOString()}" title="${adWhen(e.t)}">${adClock(e.t)}</time>` : `<button type="button" class="aw-ev-t" onclick="awSeek(${i})" title="${adWhen(e.t)}" aria-label="${adClock(e.t)}: go to this moment">${adClock(e.t)}</button>`;
  const name = awWho(who, "aw-ev-n", adEsc(who.name)) + (who.id && who.id === tutorId ? ` ${awChip("star", "", "Tutor")}` : "");
  const mark = m ? `<a class="ad-chip ${m.open ? "ad-chip-bad" : ""} aw-mark" href="${admHref("reports", m.id)}" data-ad-go="reports" data-ad-sub="${adEsc(m.id)}">${adI("flag", 12)}${m.kind === "report" ? "Reported by a student" : "Flagged by an admin"}${m.open ? "" : " · handled"}</a>` : "";
  let flag = "";
  const isVoice = e.k === "mic" && e.on && !!e.clip && !!s.room.local && e.dur != null; // v2.5.0: what someone said can be flagged too
  if ((e.k === "msg" || e.k === "board" || isVoice) && !m) {
    const what = e.k === "msg" ? "message" : e.k === "board" ? "whiteboard picture" : "voice clip";
    const k = awKey({ kind: what, reason: e.k === "board" ? "answers" : "harass",
      flag: { type: isVoice ? "voice" : e.k === "msg" ? "msg" : "board", item: `${isVoice ? `What ${who.name} said` : e.k === "msg" ? "A message" : "A whiteboard picture"} in “${s.room.name}”`, where: [s.room.kind === "tutor" ? "Top tutors" : "Study Rooms", s.room.name], againstId: who.id || "", againstName: who.name,
        excerpt: e.k === "msg" ? `“${e.text}”` : isVoice ? `${who.name}’s voice at ${adClock(e.t)} on ${adDate(e.t)} (${awClock(e.dur)})` : `The whiteboard at ${adClock(e.t)} on ${adDate(e.t)}, drawn by ${who.name}`, rid: s.room.id, sid: s.id, ei: i } });
    flag = `<button type="button" class="aw-flag-b" onclick="awFlagOpen(this,'${k}')" aria-expanded="false" aria-label="Flag this ${e.k === "msg" ? "message" : e.k === "board" ? "picture" : "voice clip"} from ${adEsc(who.name)}">${adI("flag", 15)}<span>Flag</span></button>`;
  }
  const cls = `aw-ev aw-ev-${e.k}${e.k === "msg" ? "" : " aw-ev-sys"}${m && m.open ? " is-marked" : ""}${i === (awView && awView.hl) ? " is-hl" : ""}${isNew ? " is-new" : ""}`;
  if (e.k === "msg")
    return `<li class="${cls}" id="aw-ev-${i}" data-i="${i}" data-fh>${adAv(who.name, who.color)}<div class="aw-ev-b"><p class="aw-ev-h">${name}${time}</p><p class="aw-ev-x">${adEsc(e.text)}</p>${mark}</div>${flag}</li>`;
  const [ic, txt] = AW_EV[e.k] || ["info", () => e.k];
  const pic = e.k === "board" ? (e.img ? `<button type="button" class="aw-ev-img" onclick="awSeek(${i})" aria-label="Show this picture of the whiteboard (${adClock(e.t)})"><img src="${adEsc(e.img)}" alt="" width="480" height="250"></button>` : e.gone ? `<span class="ad-muted-s">The picture was removed to make space.</span>` : "") : "";
  const voice = e.k === "mic" && e.on && e.clip && s.room.local ? awVoiceHTML(s, e) : "";
  return `<li class="${cls}" id="aw-ev-${i}" data-i="${i}" data-fh><span class="aw-ev-ic">${adI(ic, 16)}</span><div class="aw-ev-b"><p class="aw-ev-s">${name} ${adEsc(txt(e))} · ${time}</p>${pic}${voice}${mark}</div>${flag}</li>`;
}
// v2.5.0: what was said while a mic was on (recorded in this browser: js/voice.js) — a play button and how long
function awVoiceHTML(s, e) {
  if (e.dur == null && s.live) return `<p class="aw-vc is-now">${adI("mic", 14)}<span>Speaking now: the voice can be played when the mic goes off</span></p>`;
  const who = adEsc((e.by && e.by.name) || "someone");
  return `<div class="aw-vc" data-clip="${adEsc(e.clip)}"><button type="button" class="aw-vc-b" onclick="awVoiceClip('${adEsc(e.clip)}')" aria-pressed="false" aria-label="Play what ${who} said at ${adClock(e.t)}">${adI("play", 14)}</button><span class="aw-vc-bar" aria-hidden="true"><i></i></span><span class="aw-vc-t">${e.dur != null ? awClock(e.dur) : "…"}</span></div>`;
}
function awBoardAt(s, tAbs) {
  let pic = null,
    cleared = null;
  s.events.forEach((e, i) => {
    if (e.t > tAbs) return;
    if (e.k === "board") {
      pic = { e, i };
      cleared = null;
    } else if (e.k === "clear") cleared = { e, i };
  });
  return { pic, cleared };
}
function awBoardInner(s, tAbs) {
  const { pic, cleared } = awBoardAt(s, tAbs);
  if (cleared) return ["c" + cleared.i, `<div class="aw-board-empty">${adI("eraser", 24)}<span>${adEsc(adFirst(cleared.e.by.name))} cleared the whiteboard at ${adClock(cleared.e.t)}</span></div>`, "Cleared"];
  if (!pic) return ["none", `<div class="aw-board-empty">${adI("pen", 24)}<span>Nothing on the whiteboard${s.live ? " yet" : " at this moment"}</span></div>`, s.live ? "Nothing drawn yet" : "Empty at this moment"];
  if (!pic.e.img) return ["g" + pic.i, `<div class="aw-board-empty">${adI("info", 24)}<span>This picture was removed to make space</span></div>`, `${adEsc(pic.e.by.name)} · ${adClock(pic.e.t)}`];
  return ["p" + pic.i, `<img src="${adEsc(pic.e.img)}" alt="The whiteboard at ${adClock(pic.e.t)}, drawn by ${adEsc(pic.e.by.name)}">`, `Drawn by ${adEsc(pic.e.by.name)} · ${adClock(pic.e.t)}`];
}
function awBoardCardHTML(s) {
  const tAbs = s.live ? Infinity : s.start + awPlay.t,
    [k, html, cap] = awBoardInner(s, tAbs),
    pics = s.events.map((e, i) => ({ e, i })).filter((x) => x.e.k === "board" && x.e.img);
  return `<section class="ad-card aw-boardc" aria-labelledby="aw-b-h">
    <header class="ad-card-hd"><div><h2 id="aw-b-h">${adI("pen", 18)}Whiteboard</h2><p id="aw-b-cap">${cap}</p></div></header>
    <div class="aw-board" id="aw-board" data-k="${k}">${html}</div>
    ${pics.length > 1 ? `<div class="aw-thumbs" role="group" aria-label="All the whiteboard pictures">${pics.map(({ e, i }) => `<button type="button" class="aw-thumb" data-i="${i}" onclick="awSeek(${i})"${k === "p" + i ? ' aria-current="true"' : ""} aria-label="The whiteboard at ${adClock(e.t)}"><img src="${adEsc(e.img)}" alt="" width="480" height="250"></button>`).join("")}</div>` : ""}
  </section>`;
}
function awPeopleCardHTML(s) {
  const tutorId = s.room.tutor && s.room.tutor.id,
    here = s.people.filter((p) => p.here).length;
  return `<section class="ad-card aw-peoplec" aria-labelledby="aw-p-h">
    <header class="ad-card-hd"><div><h2 id="aw-p-h">${adI("users", 18)}People</h2><p id="aw-p-sub">${s.live ? `${here} in the room now` : adPlural(s.people.length, "person", "people") + " came"}</p></div></header>
    <ul class="ad-people aw-people" id="aw-people">${s.people.map((p) => awPersonHTML(s, p, tutorId)).join("")}</ul>
    ${s.live ? `<p class="aw-you">${adI("eyeOff", 16)}<span><b>You’re here too</b>, but they can’t see you.</span></p>` : ""}
  </section>`;
}
function awPersonHTML(s, p, tutorId) {
  const inner = `${adAv(p.name, p.color)}<span class="ad-person-t"><b>${adEsc(p.name)}${p.id && p.id === tutorId ? ` ${awChip("star", "", "Tutor")}` : ""}</b><small>${adPlural(p.msgs, "message")}${p.voice ? ` · spoke ${awClock(p.voice)}` : ""}${p.joined ? ` · joined ${adClock(p.joined)}` : ""}${p.left && !p.here ? ` · left ${adClock(p.left)}` : ""}</small><small class="aw-here" aria-live="off"></small></span>${s.live && p.here ? awChip("good", "", "Here") : ""}`;
  return `<li data-id="${adEsc(p.id || p.name)}">${awWho(p, "ad-person", inner)}</li>`;
}
function awRatingHTML(s) {
  const r = s.rating;
  return `<section class="ad-card aw-ratec" aria-labelledby="aw-r-h">
    <header class="ad-card-hd"><h2 id="aw-r-h">${adI("star", 18)}${adEsc(adFirst(r.by.name))}’s rating</h2></header>
    <p class="aw-stars"><span aria-hidden="true">${"★".repeat(r.stars)}<i>${"★".repeat(5 - r.stars)}</i></span><b>${r.stars} out of 5</b></p>
    <blockquote class="aw-rq">${adEsc(r.text)}</blockquote>
    ${s.room.tutor && s.room.tutor.id && (!s.room.local || (admUser(s.room.tutor.id) || {}).tutor) ? `<a class="ad-link" ${awGo("tutors/" + s.room.tutor.id)}>${adEsc(adFirst(s.room.tutor.name))}’s tutor scorecard${adI("right", 15)}</a>` : ""}
  </section>`;
}
// the replay bar: play / pause, step, the timeline with what was reported and every whiteboard picture
function awPlayerHTML(s, dur) {
  const marks = s.events.map((e, i) => ({ e, i, m: s.marks[i] })).filter((x) => x.m || x.e.k === "board");
  // v2.5.0: when someone's mic was on (a bar from on to off)
  const voices = s.room.local ? s.events.map((e, i) => ({ e, i })).filter((x) => x.e.k === "mic" && x.e.on && x.e.dur) : [],
    pct = (ms) => ((ms / dur) * 100).toFixed(2);
  return `<section class="ad-card aw-player${voices.length ? " has-voice" : ""}" aria-label="Replay the recording">
    <div class="aw-pbtns">
      <button type="button" class="ad-btn ad-btn-primary ad-btn-sm aw-play" id="aw-play" onclick="awToggle()">${adI("play", 16)}<span>Play</span></button>
      <button type="button" class="ad-ib" onclick="awStep(-1)" aria-label="Go to the previous event" title="Previous">${adI("prev", 17)}</button>
      <button type="button" class="ad-ib" onclick="awStep(1)" aria-label="Go to the next event" title="Next">${adI("next", 17)}</button>
    </div>
    <div class="aw-track">
      <div class="aw-marks" aria-hidden="true">${voices.map(({ e, i }) => `<span class="aw-vseg" style="left:${pct(e.t - s.start)}%;width:${Math.max(0.8, +pct(e.dur))}%" data-tip-v="Voice · ${awClock(e.dur)}" data-tip-l="${adClock(e.t)} · ${adEsc(adFirst(e.by.name))}" onclick="awSeek(${i})"></span>`).join("")}${marks.map(({ e, i, m }) => `<span class="aw-mk ${m ? "is-rep" : "is-board"}" style="left:${(((e.t - s.start) / dur) * 100).toFixed(2)}%" data-tip-v="${m ? (m.kind === "report" ? "Reported" : "Flagged") : "Whiteboard picture"}" data-tip-l="${adClock(e.t)}${e.k === "msg" ? " · " + adEsc(adFirst(e.by.name)) : ""}" onclick="awSeek(${i})"></span>`).join("")}</div>
      <input type="range" class="aw-range" id="aw-range" min="0" max="${Math.round(dur / 1000)}" step="1" value="${Math.round(awPlay.t / 1000)}" aria-label="Replay position" oninput="awScrub(this.value)" onkeydown="awRangeKey(event)">
    </div>
    <p class="aw-pos" id="aw-pos"><b id="aw-pos-t">${awClock(awPlay.t)}</b> / ${awClock(dur)}<small id="aw-pos-c">${adClock(s.start + awPlay.t)}</small></p>
    <label class="ad-select aw-speed"><span class="ad-sr">Replay speed</span><select id="aw-speed" onchange="awPlay.speed=+this.value">${[1, 5, 20, 60].map((v) => `<option value="${v}"${awPlay.speed === v ? " selected" : ""}>${v}× speed</option>`).join("")}</select></label>
    <p class="aw-legend"><span><i class="aw-mk is-rep" aria-hidden="true"></i>Reported or flagged</span><span><i class="aw-mk is-board" aria-hidden="true"></i>Whiteboard picture</span>${voices.length ? `<span><i class="aw-vseg-k" aria-hidden="true"></i>Voice (heard at 1× speed)</span>` : ""}<span class="aw-legend-k">Space plays or pauses · ← → 10 seconds</span></p>
  </section>`;
}
// draw the moment the replay is at
function awPaintAt(follow) {
  const v = awView;
  if (!v || v.s.live) return;
  const s = v.s,
    tAbs = s.start + awPlay.t;
  let now = -1;
  s.events.forEach((e, i) => {
    if (e.t <= tAbs) now = i;
  });
  document.querySelectorAll("#aw-log > .aw-ev").forEach((li) => {
    const i = +li.dataset.i;
    li.classList.toggle("is-future", i > now);
    li.classList.toggle("is-now", awPlay.touched && i === now);
  });
  const r = document.getElementById("aw-range");
  if (r) {
    r.value = Math.round(awPlay.t / 1000);
    r.setAttribute("aria-valuetext", `${awClock(awPlay.t)} of ${awClock(v.dur)} (${adClock(tAbs)})`);
    r.style.setProperty("--p", ((awPlay.t / v.dur) * 100).toFixed(2) + "%");
  }
  const pt = document.getElementById("aw-pos-t"),
    pc = document.getElementById("aw-pos-c");
  if (pt) pt.textContent = awClock(awPlay.t);
  if (pc) pc.textContent = adClock(tAbs);
  // the whiteboard at that moment
  const b = document.getElementById("aw-board"),
    [k, html, cap] = awBoardInner(s, tAbs);
  if (b && b.dataset.k !== k) {
    b.dataset.k = k;
    b.innerHTML = html;
    document.getElementById("aw-b-cap").innerHTML = cap;
    document.querySelectorAll(".aw-thumb").forEach((t) => (k === "p" + t.dataset.i ? t.setAttribute("aria-current", "true") : t.removeAttribute("aria-current")));
  }
  // who was in the room at that moment
  let n = 0;
  s.people.forEach((p) => {
    let here = false,
      seen = false;
    s.events.forEach((e) => {
      if (e.t > tAbs || (e.by.id || e.by.name) !== (p.id || p.name)) return;
      if (e.k === "join") here = seen = true;
      if (e.k === "leave") here = false;
    });
    if (here) n++;
    const li = document.querySelector(`#aw-people li[data-id="${CSS.escape(p.id || p.name)}"]`);
    if (!li) return;
    li.classList.toggle("is-away", !here);
    li.querySelector(".aw-here").textContent = here ? "" : seen ? `Had left by ${adClock(tAbs)}` : `Not here yet at ${adClock(tAbs)}`;
  });
  const sub = document.getElementById("aw-p-sub");
  if (sub) sub.textContent = awPlay.t >= v.dur - 500 && !awPlay.touched ? adPlural(s.people.length, "person", "people") + " came" : `${n} of ${s.people.length} in the room at ${adClock(tAbs)}`;
  if (follow && now >= 0) awScrollTo(now);
  awVoiceSync(); // v2.5.0: the voice follows the replay at 1×
}
// scroll the chat (not the page) so one event shows
function awScrollTo(i, center) {
  const log = document.getElementById("aw-log"),
    li = document.getElementById("aw-ev-" + i);
  if (!log || !li) return;
  const y = li.offsetTop,
    h = li.offsetHeight,
    H = log.clientHeight;
  if (center) log.scrollTop = Math.max(0, y - (H - h) / 2);
  else if (y < log.scrollTop) log.scrollTop = Math.max(0, y - 8);
  else if (y + h > log.scrollTop + H) log.scrollTop = y + h - H + 8;
}
function awSeek(i) {
  const v = awView;
  if (!v) return;
  const e = v.s.events[i];
  if (!e) return;
  if (v.s.live) {
    awScrollTo(i, true);
    return;
  }
  awPause();
  Object.assign(awPlay, { t: e.t - v.s.start, touched: true });
  document.querySelectorAll("#aw-log .is-hl").forEach((x) => x.classList.remove("is-hl"));
  document.getElementById("aw-ev-" + i)?.classList.add("is-hl");
  v.hl = i;
  awPaintAt(false);
  awScrollTo(i, true);
  admState.sub = `rooms/${v.s.room.id}/${v.s.id}/${i}`;
  try {
    history.replaceState(null, "", admHref("watch", admState.sub)); // a copied link opens at this moment
  } catch (_) {}
}
function awScrub(val) {
  awPlay.t = Math.max(0, Math.min(awView ? awView.dur : 0, val * 1000));
  awPlay.touched = true;
  awPaintAt(true);
}
function awRangeKey(e) {
  if (!awView) return;
  const d = { ArrowLeft: -10, ArrowRight: 10, ArrowDown: -10, ArrowUp: 10, PageDown: -60, PageUp: 60 }[e.key];
  if (e.key === " ") {
    e.preventDefault();
    awToggle();
  } else if (d) {
    e.preventDefault();
    awScrub(awPlay.t / 1000 + d);
  }
}
function awStep(dir) {
  const v = awView;
  if (!v) return;
  const tAbs = v.s.start + awPlay.t,
    list = v.s.events.map((e, i) => ({ e, i })),
    hit = dir > 0 ? list.find((x) => x.e.t > tAbs + 999) : [...list].reverse().find((x) => x.e.t < tAbs - 999);
  if (hit) awSeek(hit.i);
}
function awToggle() {
  if (awPlay.on) return awPause();
  const v = awView;
  if (!v || v.s.live) return;
  if (awPlay.t >= v.dur - 1000) awPlay.t = 0; // at the end: from the start again
  awPlay.on = awPlay.touched = true;
  let last = performance.now();
  clearInterval(awT2);
  awT2 = setInterval(() => {
    if (!document.getElementById("aw-range")) return awStop();
    const now = performance.now();
    awPlay.t = Math.min(v.dur, awPlay.t + (now - last) * awPlay.speed);
    last = now;
    awPaintAt(true);
    if (awPlay.t >= v.dur) awPause();
  }, 200);
  awPaintPlay();
}
function awPause() {
  clearInterval(awT2);
  awT2 = 0;
  awPlay.on = false;
  if (awVc.mode === "replay") awVoiceStop();
  awPaintPlay();
}
function awPaintPlay() {
  const b = document.getElementById("aw-play");
  if (!b) return;
  b.innerHTML = `${adI(awPlay.on ? "pause" : "play", 16)}<span>${awPlay.on ? "Pause" : "Play"}</span>`;
  b.setAttribute("aria-pressed", String(awPlay.on));
}
function awOnly(on) {
  admState.wonly = on;
  document.getElementById("aw-log")?.classList.toggle("is-msgs", on);
  document.querySelectorAll(".aw-only button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === (on ? 1 : 0))));
}
function awToBottom() {
  const log = document.getElementById("aw-log");
  if (log) log.scrollTop = log.scrollHeight;
  const p = document.getElementById("aw-newpill");
  if (p) p.hidden = true;
}
/* ---------- v2.5.0 update 3: end a live room (everyone in it is moved out and told why) ----------
   A room in this browser: "ccp.roomsClosed" (the student's page closes it: js/room-life.js). A sample room: kept here.
   TODO(backend): POST /api/admin/rooms/:id/close { message } */
function awEndRoom() {
  const v = awView;
  if (!v || !v.s.live) return;
  const room = v.s.room,
    m = document.getElementById("auth-modal"),
    back = document.activeElement;
  m.innerHTML = `<div class="auth-box confirm-card ad-confirm aw-endbox" role="alertdialog" aria-modal="true" aria-labelledby="aw-end-t" aria-describedby="aw-end-p">
      <h3 id="aw-end-t">End “${adEsc(room.name)}”?</h3><p id="aw-end-p">It closes for everyone: the people in it are moved out and told that the CCP team ended it. The recording stays.</p>
      <label class="ad-field is-wide" for="aw-end-msg"><span>Message for the people in it <small>(optional)</small></span><textarea id="aw-end-msg" rows="3" maxlength="300" placeholder="e.g. This room was used to share exam answers."></textarea></label>
      <div class="confirm-row"><button type="button" class="lp-btn ghost" data-cf="0">Cancel</button><button type="button" class="lp-btn ad-cf-danger" data-cf="1">End room</button></div></div>`;
  m.classList.add("open");
  const finish = (yes) => {
    const msg = (document.getElementById("aw-end-msg") || {}).value || "";
    m.removeEventListener("click", onClick);
    document.removeEventListener("keydown", onKey, true);
    m.classList.remove("open");
    m.innerHTML = "";
    if (back && back.isConnected) back.focus({ preventScroll: true });
    if (yes) awEndRoomNow(v.s, msg.trim().slice(0, 300));
  };
  const onClick = (e) => {
    const b = e.target.closest("[data-cf]");
    if (b) finish(b.dataset.cf === "1");
    else if (e.target === m) finish(false);
  };
  const onKey = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      finish(false);
    }
  };
  m.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey, true);
  document.getElementById("aw-end-msg").focus();
}
function awEndRoomNow(s, msg) {
  const room = s.room,
    by = { id: authUser.academicId, name: authUser.name },
    at = Date.now();
  if (room.local) {
    const id = String(room.id).replace(/^loc-/, ""),
      key = /^\d+$/.test(id) ? +id : id;
    let all = {};
    try {
      all = JSON.parse(localStorage.getItem("ccp.roomsClosed") || "{}") || {};
    } catch (_) {}
    all[key] = { at, by, msg };
    try {
      localStorage.setItem("ccp.roomsClosed", JSON.stringify(all));
    } catch (_) {}
    if (window.ccpRec) ccpRec.closed({ id: key, name: room.name, course: room.course }, "admin", by);
  } else admPatch("ended", room.id, { at, by, msg });
  awForget();
  admToast(`Ended “${room.name}”: everyone in it was moved out`, "success");
  awRedraw();
}

/* ---------- v2.5.0: voice in a recording ----------
   The clips come from js/voice.js (recorded in this browser). A clip's own play button plays just that clip (the replay
   pauses); while the replay plays at 1× speed, the voice plays along with it; faster, it stays quiet.
   TODO(backend): GET /api/admin/recordings/:sid/voice (clips uploaded by each member's browser). */
const awVc = { sid: "", map: {}, ready: false, audio: null, clip: "", mode: "" }; // mode: "clip" (one clip) or "replay" (follows the replay)
function awVoiceFree() {
  awVoiceStop();
  Object.values(awVc.map).forEach((c) => URL.revokeObjectURL(c.url));
  Object.assign(awVc, { sid: "", map: {}, ready: false });
}
async function awVoiceLoad(s) {
  if (!s || !s.room.local || s.live || !window.ccpVoice) return awVoiceFree();
  if (awVc.sid === s.id) return awVoicePaint();
  awVoiceFree();
  awVc.sid = s.id;
  const map = await ccpVoice.clips(s.id);
  if (awVc.sid !== s.id) return Object.values(map).forEach((c) => URL.revokeObjectURL(c.url)); // another recording is open now
  Object.assign(awVc, { map, ready: true });
  awVoicePaint();
}
const awClipLen = (e) => (e.dur != null ? e.dur : awVc.map[e.clip] ? awVc.map[e.clip].secs * 1000 : 0);
function awVoicePaint() {
  if (!awVc.ready) return; // (until the clips are loaded, the play buttons stay as drawn)
  document.querySelectorAll(".aw-vc[data-clip]").forEach((el) => {
    const c = awVc.map[el.dataset.clip],
      b = el.querySelector(".aw-vc-b"),
      t = el.querySelector(".aw-vc-t"),
      e = awView && awView.s.events.find((x) => x.k === "mic" && x.on && x.clip === el.dataset.clip);
    el.classList.toggle("is-missing", !c);
    b.disabled = !c;
    if (!c) {
      t.textContent = "Not kept in this browser";
      return;
    }
    t.textContent = awClock(e ? awClipLen(e) : c.secs * 1000);
    const on = awVc.clip === el.dataset.clip && !!awVc.audio && !awVc.audio.paused;
    el.classList.toggle("is-playing", on);
    b.innerHTML = adI(on ? "pause" : "play", 14);
    b.setAttribute("aria-pressed", String(on));
  });
  awVoiceBar();
}
function awVoiceBar() {
  document.querySelectorAll(".aw-vc[data-clip]").forEach((el) => {
    const mine = el.dataset.clip === awVc.clip && awVc.audio,
      e = mine && awView && awView.s.events.find((x) => x.k === "mic" && x.on && x.clip === awVc.clip),
      len = e ? awClipLen(e) / 1000 : 0;
    el.style.setProperty("--p", mine && len ? Math.min(100, (awVc.audio.currentTime / len) * 100).toFixed(1) + "%" : "0%");
  });
}
function awVoiceStop() {
  if (awVc.audio) {
    awVc.audio.pause();
    awVc.audio.ontimeupdate = awVc.audio.onended = null;
  }
  Object.assign(awVc, { audio: null, clip: "", mode: "" });
  awVoicePaint();
}
function awVoicePlay(clip, at, mode) {
  const c = awVc.map[clip];
  if (!c) return;
  if (awVc.clip !== clip || !awVc.audio) {
    awVoiceStop();
    const a = new Audio(c.url);
    a.ontimeupdate = awVoiceBar;
    a.onended = () => awVc.audio === a && awVoiceStop();
    Object.assign(awVc, { audio: a, clip });
  }
  awVc.mode = mode;
  if (at != null) {
    try {
      awVc.audio.currentTime = at;
    } catch (_) {}
  }
  awVc.audio.play().then(awVoicePaint, awVoicePaint);
  awVoicePaint();
}
// a clip's play button: that clip only (the replay pauses); pressed again, it pauses
function awVoiceClip(clip) {
  if (awVc.clip === clip && awVc.audio && !awVc.audio.paused) {
    awVc.audio.pause();
    return awVoicePaint();
  }
  if (awPlay.on) awPause();
  awVoicePlay(clip, awVc.clip === clip && awVc.audio ? null : 0, "clip");
}
// the replay at 1×: play the voice of that moment
function awVoiceSync() {
  const v = awView;
  if (!v || v.s.live || !v.s.room.local || awVc.sid !== v.s.id) return;
  const tAbs = v.s.start + awPlay.t,
    seg = awPlay.on && awPlay.speed === 1 ? v.s.events.find((e) => e.k === "mic" && e.on && awVc.map[e.clip] && tAbs >= e.t && tAbs < e.t + awClipLen(e)) : null;
  if (!seg) {
    if (awVc.mode === "replay") awVoiceStop();
    return;
  }
  const off = (tAbs - seg.t) / 1000;
  if (awVc.clip !== seg.clip || !awVc.audio || awVc.audio.paused) awVoicePlay(seg.clip, off, "replay");
  else if (Math.abs(awVc.audio.currentTime - off) > 0.8) {
    try {
      awVc.audio.currentTime = off;
    } catch (_) {}
  }
}

// a live room: the next messages arrive while you watch
function awLiveTick() {
  const v = awView;
  if (!v || !v.s.live || v.s.room.local) return;
  const raw = AW_ROOMS.flatMap((r) => r.sessions).find((x) => x.id === v.s.id),
    k = awLiveIdx[v.s.id] || 0;
  if (!raw || !raw.next || k >= raw.next.length) return;
  clearTimeout(awT);
  awT = setTimeout(() => {
    if (!admShown() || admState.tab !== "watch" || awView !== v) return;
    const [kind, who, text] = raw.next[k],
      s = v.s,
      e = { t: Date.now(), k: kind, by: awP(who), text, img: "", to: null, rep: "" };
    awLiveIdx[s.id] = k + 1;
    (awLiveExtra[s.id] ||= []).push(e);
    s.events.push(e);
    s.marks.push(null);
    s.msgs++;
    const p = s.people.find((x) => x.id === e.by.id);
    if (p) p.msgs++;
    const log = document.getElementById("aw-log"),
      atEnd = log && log.scrollHeight - log.scrollTop - log.clientHeight < 60;
    if (log) {
      log.insertAdjacentHTML("beforeend", awEvHTML(s, e, s.events.length - 1, true));
      if (atEnd) log.scrollTop = log.scrollHeight;
      else document.getElementById("aw-newpill")?.removeAttribute("hidden");
    }
    const m = document.getElementById("aw-msgs");
    if (m) m.textContent = adPlural(s.msgs, "message");
    const ppl = document.getElementById("aw-people");
    if (ppl) ppl.innerHTML = s.people.map((x) => awPersonHTML(s, x, s.room.tutor && s.room.tutor.id)).join("");
    awLiveTick();
  }, k ? 6000 + admRnd(k) * 5000 : 3500);
}
async function awKeep(sid, on) {
  const s = awSessions().find((x) => x.id === sid),
    days = awDays();
  if (!on && s && days !== null && !s.reportOpen && (s.end || s.start) < Date.now() - days * AD_D && !(await admConfirm({ title: "Stop keeping it?", text: `This recording is older than ${awDayLabel(days)}, so it will be deleted now.`, ok: "Delete it", danger: true }))) return;
  admPut("keep", sid, on); // TODO(backend): PUT /api/admin/recordings/{sid} {keep}
  if (!on && typeof ccpRec === "object" && ccpRec.prune) ccpRec.prune();
  admToast(on ? "Kept: this recording won’t delete itself" : `Not kept any more: it deletes itself ${awDayLabel(days)} after the visit`);
  awRedraw();
}
const awEvText = (e) => {
  const n = (e.by && e.by.name) || "Someone";
  if (e.k === "msg") return `${n}: ${e.text}`;
  const [, txt] = AW_EV[e.k] || ["", () => e.k];
  return `— ${n} ${txt(e)}${e.k === "mic" && e.on && e.dur ? ` (voice, ${awClock(e.dur)})` : ""}`;
};
// the chat as a text file (for a meeting, or to keep with a report)
function awExport() {
  const v = awView;
  if (!v) return;
  const s = v.s,
    lines = [
      "CCP — study room recording",
      `Room: ${s.room.name}${s.room.course ? " (" + awCourse(s.room.course) + ")" : ""}`,
      `Started: ${adWhen(s.start)}`,
      s.live ? `Still live when this was saved` : `Ended: ${adWhen(s.end)} (${awDur(s.end - s.start)})`,
      `People: ${s.people.map((p) => p.name).join(", ")}`,
      `Saved by ${authUser.name} (admin) on ${adWhen(Date.now())}`,
      "",
      ...s.events.map((e, i) => `[${adClock(e.t)}] ${awEvText(e)}${s.marks[i] ? (s.marks[i].kind === "report" ? "   (reported)" : "   (flagged)") : ""}`),
    ];
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/plain;charset=utf-8" }),
    a = document.createElement("a"),
    d = new Date(s.start),
    slug = s.room.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "room";
  a.href = URL.createObjectURL(blob);
  a.download = `ccp-room-${slug}-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.txt`;
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
  admToast("Saved the chat as a text file");
}
function awCopyLink() {
  const url = location.href,
    done = () => admToast("Link copied: it opens this recording" + (awView && awView.hl >= 0 ? " at this moment" : ""));
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, () => admToast(url, "info"));
  else admToast(url, "info");
}

/* ---------- flag something: it becomes a report (Reports tab) ---------- */
function awFlagOpen(btn, k) {
  const c = awCtx[k],
    host = btn.closest("[data-fh]");
  if (!c || !host) return;
  const open = document.getElementById("aw-ff-" + k);
  if (open) return awFlagClose(k);
  document.querySelectorAll(".aw-flag-f").forEach((f) => awFlagClose(f.dataset.k)); // one at a time
  const form = `<form class="aw-flag-f" id="aw-ff-${k}" data-k="${k}" onsubmit="event.preventDefault();awFlagSave('${k}')" aria-label="Flag this ${adEsc(c.kind)}">
      <p class="aw-flag-h">${adI("flag", 16)}<span>Flag this ${adEsc(c.kind)}: it goes to Reports, so the team can decide what to do.</span></p>
      <div class="aw-flag-row">
        <label class="ad-field"><span>Why</span><select id="aw-fr-${k}">${Object.entries(ADM_REASONS).map(([v, r]) => `<option value="${v}"${v === c.reason ? " selected" : ""}>${adEsc(r.label)}</option>`).join("")}</select></label>
        <label class="ad-field"><span>Note for the team <small>(optional)</small></span><input type="text" id="aw-fn-${k}" maxlength="300" placeholder="What did you see?"></label>
      </div>
      <div class="aw-flag-bs"><button type="submit" class="ad-btn ad-btn-primary ad-btn-sm">${adI("flag", 15)}Flag it</button><button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="awFlagClose('${k}')">Cancel</button></div>
    </form>`;
  if (host.tagName === "LI") host.insertAdjacentHTML("afterend", `<li class="aw-flag-li" id="aw-fl-${k}">${form}</li>`);
  else host.insertAdjacentHTML("afterend", `<div class="aw-flag-li" id="aw-fl-${k}">${form}</div>`);
  btn.setAttribute("aria-expanded", "true");
  btn.dataset.k = k;
  document.getElementById("aw-fr-" + k).focus();
  document.getElementById("aw-ff-" + k).addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      awFlagClose(k);
    }
  });
}
function awFlagClose(k) {
  document.getElementById("aw-fl-" + k)?.remove();
  const b = document.querySelector(`.aw-flag-b[data-k="${k}"], .aw-flag-btn[data-k="${k}"]`);
  if (b) {
    b.setAttribute("aria-expanded", "false");
    b.focus({ preventScroll: true });
  }
}
function awFlagSave(k) {
  const c = awCtx[k];
  if (!c) return;
  const id = "f" + Date.now().toString(36);
  admPut("flags", id, { ...c.flag, reason: document.getElementById("aw-fr-" + k).value, note: document.getElementById("aw-fn-" + k).value.trim(), byId: authUser.academicId, byName: authUser.name, at: Date.now() }); // TODO(backend): POST /api/admin/flags
  admToast("Flagged: it’s in Reports now", "success");
  awRedraw();
}
const awFlagBtn = (k, label = "Flag") => `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm aw-flag-btn" onclick="awFlagOpen(this,'${k}')" aria-expanded="false">${adI("flag", 16)}${label}</button>`;
// flags an admin already made about one thing (a set, a quiz, a tutor…)
const awFlagsOn = (wsub) =>
  admReports()
    .filter((r) => r.flagged && r.wsub === wsub)
    .map((r) => `<a class="ad-chip ${r.status === "open" ? "ad-chip-bad" : ""}" href="${admHref("reports", r.id)}" data-ad-go="reports" data-ad-sub="${adEsc(r.id)}">${adI("flag", 12)}Flagged by ${adEsc(adFirst(r.first.name))}${r.status === "open" ? "" : " · handled"}</a>`)
    .join("");

/* ---------- live quizzes ---------- */
function awQuizzesHTML() {
  const all = awQuizzes(),
    live = all.filter((z) => z.live),
    done = all.filter((z) => !z.live).sort((a, b) => b.start - a.start);
  return `<section class="aw-sec" aria-labelledby="aw-ql-h">${awSecHd("aw-ql-h", "Live now", "Watch the questions, the answers and the scores as they happen.")}${live.length ? `<div class="aw-lives">${live.map(awQuizCard).join("")}</div>` : `<p class="ad-muted-s aw-none">No quiz is live right now.</p>`}</section>
    <section class="aw-sec" aria-labelledby="aw-qd-h">${awSecHd("aw-qd-h", "Earlier quizzes", "The scores, and every answer each player gave.")}<div class="aw-lives">${done.map(awQuizCard).join("")}</div></section>`;
}
function awQuizCard(z) {
  const fast = z.players.filter((p) => p.fast).length,
    top = z.players[0];
  return `<a class="aw-lc${z.live ? "" : " is-done"}" ${awGo("quizzes/" + z.id)}>
    <span class="aw-lc-top">${z.live ? `<span class="ad-live">${adI("dot", 10)}Live</span>` : awChip("", "check", "Finished")}${awChip("", "", adEsc(z.course))}${z.gone ? awChip("bad", z.gone === "deleted" ? "trash" : "eyeOff", z.gone === "deleted" ? "Deleted" : "Hidden") : ""}</span>
    <b class="aw-lc-t">${adEsc(z.title)}</b>
    <span class="aw-lc-m">${adAv(z.host.name, z.host.color, "xs")}<span>Hosted by ${adEsc(z.host.name)}</span></span>
    <span class="aw-lc-m"><span>${z.live ? `Question ${Math.min(z.cur + 1, z.q.length)} of ${z.q.length} · ${adPlural(z.players.length, "player")}` : `${adAgo(z.end)} · ${adPlural(z.players.length, "player")} · ${adPlural(z.q.length, "question")}`}</span></span>
    ${top && top.answers.length ? `<span class="aw-lc-last"><b>${z.live ? "Leading" : "Winner"}:</b> ${adEsc(top.name)} · ${awNum(top.score)} points</span>` : ""}
    ${fast ? `<span class="aw-hints">${awChip("hot", "alert", `${adPlural(fast, "player")}: every answer right, very fast`)}</span>` : ""}
    <span class="aw-lc-go">${adI("eye", 17)}${z.live ? "Watch live" : "See the answers"}${adI("right", 15)}</span>
  </a>`;
}
function awQuizHTML(id) {
  const z = awQuizzes().find((x) => x.id === id);
  if (!z) return awCrumbs("quizzes", "Not found") + adEmpty("quiz", "This quiz isn’t here", "", `<a class="ad-btn ad-btn-primary" ${awGo("quizzes")}>See all quizzes</a>`);
  const wsub = "quizzes/" + z.id,
    k = awKey({ kind: "quiz", reason: z.players.some((p) => p.fast) ? "cheat" : "answers", flag: { type: "quiz", item: z.title, where: ["Live Quiz", awCourse(z.course)], againstId: z.host.id, againstName: z.host.name, excerpt: `${adPlural(z.q.length, "question")}, hosted by ${z.host.name} on ${adWhen(z.start)}`, wsub } });
  const fast = z.players.filter((p) => p.fast),
    maxS = Math.max(1, ...z.players.map((p) => p.score));
  const now = z.live && z.cur < z.q.length ? z.q[z.cur] : null;
  const sb = `<ol class="aw-sb" aria-label="Scores">${z.players
    .map((p, r) => `<li><span class="aw-sb-r">${r + 1}</span>${awWho(p, "aw-sb-who", `${adAv(p.name, p.color)}<span><b>${adEsc(p.name)}</b><small>${p.answers.length ? `${p.right} of ${p.answers.length} right · ${(p.avg / 1000).toFixed(1)} s a question` : "No answers yet"}</small></span>`)}<span class="aw-sb-t" role="img" aria-label="${adEsc(p.name)}: ${awNum(p.score)} points" data-tip-v="${awNum(p.score)} points" data-tip-l="${adEsc(p.name)}"><i style="width:${((p.score / maxS) * 100).toFixed(1)}%"></i></span><span class="aw-sb-v">${awNum(p.score)}</span>${p.fast ? `<span class="aw-sb-note">${awChip("hot", "alert", "Every answer right, very fast: may have had the answers")}</span>` : ""}</li>`)
    .join("")}</ol>`;
  const played = z.q.slice(0, z.upto);
  const qs = `<div class="ad-card ad-table-card aw-tcard"><table class="ad-table aw-table aw-qtable"><caption class="ad-sr">The questions, the answers and how many got each right</caption>
    <thead><tr><th scope="col" class="ad-num">#</th><th scope="col">Question</th><th scope="col">Answer</th><th scope="col">Got it right</th><th scope="col" class="ad-num">Average time</th></tr></thead>
    <tbody>${z.q.map(([q, a], qi) => {
      const ans = qi < z.upto ? z.players.map((p) => p.answers[qi]) : null;
      return `<tr${qi >= z.upto ? ' class="is-later"' : ""}><td class="ad-num aw-qnum">${qi + 1}</td><td data-l="Question" data-n="${qi + 1}">${adEsc(q)}</td><td data-l="Answer" class="aw-qa">${adEsc(a)}</td><td data-l="Got it right">${ans ? `${ans.filter((x) => x.ok).length} of ${ans.length}` : qi === z.upto && z.live ? "Now" : "Not asked yet"}</td><td data-l="Average time" class="ad-num">${ans ? (ans.reduce((s, x) => s + x.ms, 0) / ans.length / 1000).toFixed(1) + " s" : "—"}</td></tr>`;
    }).join("")}</tbody></table></div>`;
  const grid = played.length
    ? `<div class="ad-card ad-table-card aw-tcard"><table class="ad-table aw-ans"><caption class="ad-sr">Every answer: right or wrong, and how fast</caption>
      <thead><tr><th scope="col">Player</th>${played.map((_, qi) => `<th scope="col" class="aw-c">Q${qi + 1}</th>`).join("")}</tr></thead>
      <tbody>${z.players.map((p) => `<tr><th scope="row">${adEsc(p.name)}</th>${p.answers.map((a, qi) => `<td class="aw-c"><span class="${a.ok ? "aw-right" : "aw-wrong"}" data-tip-v="${a.ok ? "Right" : "Wrong"} · ${(a.ms / 1000).toFixed(1)} s" data-tip-l="${adEsc(adFirst(p.name))}, question ${qi + 1}" tabindex="-1">${adI(a.ok ? "check" : "x", 15)}<span class="ad-sr">${a.ok ? "right" : "wrong"}, </span><small>${(a.ms / 1000).toFixed(1)}s</small></span></td>`).join("")}</tr>`).join("")}</tbody></table></div>`
    : "";
  return `${awCrumbs("quizzes", adEsc(z.title))}
    <section class="ad-card aw-vh" aria-labelledby="aw-vh-h">
      <div class="aw-vh-main">
        <p class="ad-det-tags">${z.live ? `<span class="ad-live">${adI("dot", 10)}Live</span>` : awChip("", "check", "Finished")}${awChip("", "", adEsc(z.course))}${z.gone ? awChip("bad", z.gone === "deleted" ? "trash" : "eyeOff", z.gone === "deleted" ? "Deleted" : "Hidden") : ""}${awFlagsOn(wsub)}</p>
        <h2 id="aw-vh-h" tabindex="-1">${adEsc(z.title)}</h2>
        <p class="ad-where">${adI("user", 15)}<span>Hosted by ${awWho(z.host, "aw-in", adEsc(z.host.name))} · ${adEsc(awCourse(z.course))} · started <time datetime="${new Date(z.start).toISOString()}">${adWhen(z.start)}</time> (${adAgo(z.start)})${z.live ? "" : ` · ${adPlural(z.q.length, "question")}`}</span></p>
      </div>
      <div class="aw-vh-acts" data-fh>${awFlagBtn(k, "Flag this quiz")}${z.report ? `<a class="ad-btn ad-btn-ghost ad-btn-sm" href="${admHref("reports", z.report.id)}" data-ad-go="reports" data-ad-sub="${z.report.id}">${adI("flag", 16)}See the report</a>` : ""}</div>
      ${z.live ? `<p class="ad-banner ad-tone-brand aw-banner">${adI("eyeOff", 17)}<span>You’re watching live: you’re not in the players list, and the answers show only to you.</span></p>` : ""}
      ${z.gone ? `<p class="ad-banner ad-tone-bad aw-banner">${adI(z.gone === "deleted" ? "trash" : "eyeOff", 17)}<span>${z.gone === "deleted" ? "Deleted" : "Hidden"} after a report: students can’t see it. ${z.report.handled && z.report.handled.note ? "“" + adEsc(z.report.handled.note) + "”" : ""}</span></p>` : ""}
      ${fast.length ? `<p class="ad-banner ad-tone-warn aw-banner">${adI("alert", 17)}<span>${fast.map((p) => adEsc(p.name)).join(" and ")} answered every question right in under 2 seconds. That’s faster than reading the question: they may have had the answers.</span></p>` : ""}
    </section>
    ${now ? `<section class="ad-card aw-qnow" aria-labelledby="aw-qnow-h">
      <p class="aw-qnow-k">Question ${z.cur + 1} of ${z.q.length} · now</p>
      <h3 id="aw-qnow-h">${adEsc(now[0])}</h3>
      <p class="aw-qnow-a">Answer: <b>${adEsc(now[1])}</b> <small>(only you can see it while they play)</small></p>
      <div class="aw-count" role="progressbar" aria-label="Time left" aria-valuemin="0" aria-valuemax="${z.secs}" aria-valuenow="${z.secs}"><i id="aw-qbar" style="width:100%"></i></div>
      <p class="aw-qnow-s"><span id="aw-qleft">${z.secs} s left</span><span id="aw-qans">0 of ${z.players.length} answered</span></p>
      <div class="aw-qwho" id="aw-qwho">${z.players.map((p) => `<span data-i="${p.i}" title="${adEsc(p.name)}">${adAv(p.name, p.color)}</span>`).join("")}</div>
    </section>` : ""}
    <div class="aw-qgrid">
      <section class="ad-card" aria-labelledby="aw-sb-h"><header class="ad-card-hd"><div><h2 id="aw-sb-h">${adI("chart", 18)}Scores</h2><p>${z.live ? `After ${adPlural(z.upto, "question")}` : "Final scores"} · faster right answers get more points</p></div></header>${sb}</section>
      <section aria-labelledby="aw-qs-h"><h2 class="ad-h2" id="aw-qs-h">Questions</h2>${qs}</section>
    </div>
    ${grid ? `<section aria-labelledby="aw-ga-h"><h2 class="ad-h2" id="aw-ga-h">Every answer</h2>${grid}</section>` : ""}`;
}
// the live quiz moves on while you watch: the time runs out, then the next question
function awQuizTick() {
  const P = awParts(),
    z0 = AW_QUIZZES.find((x) => x.id === P.a);
  if (!z0 || !z0.live) return;
  const st = (awQz[z0.id] ||= { cur: z0.cur, at: Date.now() });
  if (st.done) return;
  const secs = z0.secs * 1000;
  const step = () => {
    if (!admShown() || admState.tab !== "watch" || awParts().a !== z0.id) return awStop();
    const el = Date.now() - st.at,
      bar = document.getElementById("aw-qbar");
    if (el < secs) {
      const n = z0.players.filter((i) => awAns(z0, i, st.cur).ms <= el).length,
        left = Math.ceil((secs - el) / 1000);
      if (bar) {
        bar.style.width = (100 - (el / secs) * 100).toFixed(1) + "%";
        bar.parentElement.setAttribute("aria-valuenow", left);
      }
      const l = document.getElementById("aw-qleft"),
        a = document.getElementById("aw-qans");
      if (l) l.textContent = `${left} s left`;
      if (a) a.textContent = `${n} of ${z0.players.length} answered`;
      document.querySelectorAll("#aw-qwho [data-i]").forEach((x) => x.classList.toggle("is-in", awAns(z0, +x.dataset.i, st.cur).ms <= el));
    } else if (el < secs + 4000) {
      const l = document.getElementById("aw-qleft");
      if (bar) bar.style.width = "0%";
      if (l) l.textContent = "Time’s up: the next question is coming";
    } else {
      st.cur++;
      st.at = Date.now();
      if (st.cur >= z0.q.length) {
        st.done = true;
        st.end = Date.now();
        admToast(`“${z0.title}” just finished`);
      }
      awRedraw();
    }
  };
  step();
  clearInterval(awT2);
  awT2 = setInterval(step, 250);
}

/* ---------- study sets (also the private ones) ---------- */
const awSetLook = (s) => !!(s.risky || s.copyOf || (s.report && s.report.status === "open"));
function awSetList() {
  const q = admState.sq.trim().toLowerCase();
  return awSets()
    .filter((s) => admState.sc === "all" || s.course === admState.sc)
    .filter((s) => admState.sf === "all" || (admState.sf === "private" ? s.vis === "private" : admState.sf === "hidden" ? !!s.hidden : awSetLook(s)))
    .filter((s) => !q || [s.title, s.author.name, s.course, ...s.cards.flat()].join(" ").toLowerCase().includes(q))
    .sort((a, b) => awSetLook(b) - awSetLook(a) || b.at - a.at);
}
function awSetsHTML() {
  const all = awSets(),
    n = { all: all.length, look: all.filter(awSetLook).length, private: all.filter((s) => s.vis === "private").length, hidden: all.filter((s) => s.hidden).length },
    courses = [...new Set(all.map((s) => s.course))].sort();
  // v2.7.0: say plainly when this is not the admin's own list (see awLoadRealSets).
  const note = AW_REAL_LOADED && AW_REAL_NOTE
    ? `<p class="ad-banner ad-tone-warn aw-banner">${adI("alert", 17)}<span>${adEsc(AW_REAL_NOTE)}</span></p>`
    : "";
  return `${awSecHd("aw-sets-h", "Study sets", "Every set, also the private ones only their author sees. The ones that need a look come first.")}${note}
    <div class="ad-toolbar" role="search" aria-label="Find study sets">
      <label class="ad-search">${adI("search", 18)}<span class="ad-sr">Search study sets</span><input type="search" id="aw-sq" placeholder="Search a title, a name or a card" value="${adEsc(admState.sq)}" oninput="admState.sq=this.value;awSetsRefresh()" autocomplete="off"><kbd aria-hidden="true">/</kbd></label>
      <div class="ad-seg" role="group" aria-label="Show">${[["all", "All"], ["look", "Needs a look"], ["private", "Private"], ["hidden", "Hidden"]].map(([v, l]) => `<button type="button" data-sf="${v}" aria-pressed="${admState.sf === v}" onclick="admState.sf='${v}';awSetsRefresh(true)">${l} <span>${n[v]}</span></button>`).join("")}</div>
      <label class="ad-select"><span class="ad-sr">Course</span><select id="aw-sc" onchange="admState.sc=this.value;awSetsRefresh(true)"><option value="all">All courses</option>${courses.map((c) => `<option value="${c}"${admState.sc === c ? " selected" : ""}>${adEsc(c)}</option>`).join("")}</select></label>
    </div>
    <div id="aw-sets-res">${awSetsResHTML()}</div>`;
}
function awSetsResHTML() {
  const list = awSetList(),
    all = awSets().length; // v2.7.0: count the real sets too, not just the sample rows
  if (!list.length) return `<p class="ad-count" aria-live="polite">0 of ${all} study sets</p>` + adEmpty("search", "No study sets match", "Try another word, or clear the filters.", `<button type="button" class="ad-btn ad-btn-ghost" onclick="awSetsClear()">Clear the filters</button>`);
  return `<p class="ad-count" aria-live="polite">${list.length === all ? adPlural(all, "study set") : `${list.length} of ${all} study sets`}</p><div class="aw-sets">${list.map(awSetCard).join("")}</div>`;
}
let awSetsT = 0;
function awSetsRefresh(now) {
  clearTimeout(awSetsT);
  if (now) document.querySelectorAll(".aw .ad-seg [data-sf]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.sf === admState.sf)));
  awSetsT = setTimeout(() => {
    const r = document.getElementById("aw-sets-res");
    if (r) r.innerHTML = awSetsResHTML();
  }, now ? 0 : 90);
}
function awSetsClear() {
  Object.assign(admState, { sq: "", sf: "all", sc: "all" });
  awRedraw();
  document.getElementById("aw-sq")?.focus();
}
function awSetHints(s) {
  return [
    s.report && awChip(s.report.status === "open" ? "bad" : "", "flag", s.report.status === "open" ? "Reported" : "Reported · handled"),
    s.risky && awChip("hot", "alert", "The title mentions answers or exams"),
    s.copyOf && awChip("hot", "copy", `Same cards as “${adEsc(s.copyOf.title)}”`),
    s.copiedBy && awChip("", "copy", `${adEsc(adFirst(s.copiedBy.author.name))}’s set has the same cards`),
  ].filter(Boolean);
}
function awSetCard(s) {
  const hints = awSetHints(s);
  return `<a class="ad-card aw-set" ${awGo("sets/" + s.id)}>
    <span class="aw-set-top">${s.vis === "private" ? awChip("brand", "lock", "Private") : awChip("", "globe", "Public")}${awChip("", "", adEsc(s.course))}${s.hidden ? awChip("", "eyeOff", "Hidden") : ""}</span>
    <b class="aw-set-t">${adEsc(s.title)}</b>
    <span class="aw-set-by">${adAv(s.author.name, s.author.color)}<span>${adEsc(s.author.name)}</span></span>
    <span class="aw-set-m">${adPlural(s.cards.length, "card")} · ${adPlural(s.saves, "save")} · ${adAgo(s.at)}</span>
    ${hints.length ? `<span class="aw-hints">${hints.join("")}</span>` : ""}
  </a>`;
}
function awSetHTML(id) {
  const s = awSets().find((x) => x.id === id);
  if (!s) return awCrumbs("sets", "Not found") + adEmpty("sets", "This study set isn’t here", "It may have been deleted.", `<a class="ad-btn ad-btn-primary" ${awGo("sets")}>See all study sets</a>`);
  const wsub = "sets/" + s.id,
    first = adEsc(adFirst(s.author.name)),
    k = awKey({ kind: "study set", reason: s.copyOf ? "copied" : "answers", flag: { type: "set", item: s.title, where: ["Study Sets", awCourse(s.course)], againstId: s.author.id, againstName: s.author.name, excerpt: `${adPlural(s.cards.length, "card")}: ${s.cards.slice(0, 3).map(([a, b]) => `${a} → ${b}`).join(" · ")}${s.cards.length > 3 ? " …" : ""}`, wsub } });
  const other = s.copyOf || s.copiedBy,
    same = other ? s.cards.filter(([a, b]) => other.cards.some(([x, y]) => x === a && y === b)).length : 0;
  const banners = [
    s.vis === "private" && `<p class="ad-banner ad-tone-brand aw-banner">${adI("lock", 17)}<span>Private: only ${first} can see this set. You can see it because you’re an admin.</span></p>`,
    s.hidden && `<p class="ad-banner ad-tone-muted aw-banner">${adI("eyeOff", 17)}<span>Hidden from students by ${adEsc(s.hidden.by || "an admin")}${s.hidden.at ? `, ${adWhen(s.hidden.at)}` : ""}.</span></p>`,
    s.risky && `<p class="ad-banner ad-tone-warn aw-banner">${adI("alert", 17)}<span>The title mentions answers or exams. Check that it isn’t sharing the answers to a test or an assignment.</span></p>`,
    s.copyOf && `<p class="ad-banner ad-tone-warn aw-banner">${adI("copy", 17)}<span>${same} of ${s.cards.length} cards are word for word the same as <a ${awGo("sets/" + s.copyOf.id)}>“${adEsc(s.copyOf.title)}”</a> by ${adEsc(s.copyOf.author.name)}, made ${adPlural(Math.round((s.at - s.copyOf.at) / AD_D), "day")} earlier.</span></p>`,
    s.copiedBy && `<p class="ad-banner ad-tone-muted aw-banner">${adI("copy", 17)}<span><a ${awGo("sets/" + s.copiedBy.id)}>“${adEsc(s.copiedBy.title)}”</a> by ${adEsc(s.copiedBy.author.name)} has ${same} of these ${s.cards.length} cards, word for word. It was made later.</span></p>`,
  ].filter(Boolean);
  return `${awCrumbs("sets", adEsc(s.title))}
    <section class="ad-card aw-vh" aria-labelledby="aw-vh-h">
      <div class="aw-vh-main">
        <p class="ad-det-tags">${s.vis === "private" ? awChip("brand", "lock", "Private") : awChip("", "globe", "Public")}${awChip("", "", adEsc(s.course))}${s.hidden ? awChip("", "eyeOff", "Hidden") : ""}${s.report ? awChip(s.report.status === "open" ? "bad" : "", "flag", s.report.status === "open" ? "Reported" : "Reported · handled") : ""}${awFlagsOn(wsub)}</p>
        <h2 id="aw-vh-h" tabindex="-1">${adEsc(s.title)}</h2>
        <p class="ad-where">${adI("user", 15)}<span>By ${awWho(s.author, "aw-in", adEsc(s.author.name))} · made <time datetime="${new Date(s.at).toISOString()}" title="${adWhen(s.at)}">${adAgo(s.at)}</time> · ${adPlural(s.cards.length, "card")} · saved by ${adPlural(s.saves, "student")}</span></p>
      </div>
      <div class="aw-vh-acts" data-fh>
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="awHideSet('${s.id}',${!s.hidden})">${adI(s.hidden ? "eye" : "eyeOff", 16)}${s.hidden ? "Show it to students again" : "Hide it from students"}</button>
        ${s.sample ? "" : `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="awEditSet('${s.id}')">${adI("pen", 16)}Edit the title</button>`}
        ${s.sample ? "" : `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ad-btn-danger" onclick="awDeleteSet('${s.id}')">${adI("trash", 16)}Delete for everyone</button>`}
        ${awFlagBtn(k, "Flag this set")}
        ${s.report ? `<a class="ad-btn ad-btn-ghost ad-btn-sm" href="${admHref("reports", s.report.id)}" data-ad-go="reports" data-ad-sub="${s.report.id}">${adI("flag", 16)}See the report</a>` : ""}
      </div>
      ${banners.join("")}
    </section>
    <section class="ad-card" aria-labelledby="aw-cards-h"><header class="ad-card-hd"><div><h2 id="aw-cards-h">${adI("sets", 18)}The cards</h2><p>${adPlural(s.cards.length, "card")}, the way ${s.vis === "private" ? first + " sees them" : "students see them"}</p></div></header>
      <ol class="aw-cards">${s.cards.map(([a, b], i) => `<li><span class="aw-c-n">${i + 1}</span><span class="aw-c-f">${adEsc(a)}</span><span class="aw-c-b">${adEsc(b)}</span></li>`).join("")}</ol>
    </section>`;
}
/* v2.7.0 — this wrote to localStorage and nothing else, so a hidden set was hidden only in the
   admin's own browser. It now calls PUT /api/admin/sets/{id} and says so if the server refuses. */
async function awHideSet(id, on) {
  const s = awSets().find((x) => x.id === id);
  if (s && s.sample) { admToast("That is one of the sample rows, so there is nothing to hide.", "info"); return; }
  admPut("hiddenSets", id, on ? { at: Date.now(), by: authUser.name } : false);
  if (s && s.realId && window.ccpApi && ccpApi.isLive()) {
    let r = null;
    try { r = await ccpApi.adminUpdateSet(s.realId, { hidden: !!on }); } catch (_) { r = null; }
    if (!r || !r.ok) {
      admPut("hiddenSets", id, on ? false : { at: Date.now(), by: authUser.name }); // put it back
      admToast("The server did not save that" + (r && r.status ? " (error " + r.status + ")" : "") + ".", "error");
      awRedraw();
      return;
    }
    const hit = AW_REAL.find((x) => x.id === id);
    if (hit) hit.hidden = on ? { at: Date.now(), by: authUser.name } : null;
  }
  admToast(on ? "Hidden: students can’t see it" : "Students can see it again", "success");
  awRedraw();
}

/* v2.7.0 — force delete. The admin console had no way to delete a set at all, which is what
   sent a student looking for one when their own delete silently failed. */
async function awDeleteSet(id) {
  const s = awSets().find((x) => x.id === id);
  if (!s) { admToast("That set is not here any more.", "error"); return; }
  if (s.sample) { admToast("That is one of the sample rows, so there is nothing to delete.", "info"); return; }
  // v2.7.0: CCP's own window instead of the browser's confirm box.
  if (!(await ccpConfirm({
    title: "Delete \u201c" + s.title + "\u201d for everyone?",
    body:
      "This removes the set, its cards, and every student's saved copy, rating and progress. " +
      "It cannot be undone.\n\nTo take it away from students without destroying the author's work, " +
      "use \u201cHide it from students\u201d instead.",
    okText: "Delete for everyone",
    danger: true,
  }))) return;

  if (window.ccpApi && ccpApi.isLive()) {
    let r = null;
    try { r = await ccpApi.adminDeleteSet(s.realId); } catch (_) { r = null; }
    if (!r || !r.ok) {
      admToast(
        r && r.status === 403 ? "The server refused: this account is not an admin."
        : r && r.status === 404 ? "The server does not have that set any more."
        : "The server refused to delete it" + (r && r.status ? " (error " + r.status + ")" : "") + ". Nothing was removed.",
        "error");
      return;
    }
  }
  AW_REAL = AW_REAL.filter((x) => x.id !== id);
  if (typeof SETS !== "undefined" && Array.isArray(SETS)) {
    const at = SETS.findIndex((x) => String(x.id) === String(s.realId));
    if (at !== -1) SETS.splice(at, 1);
  }
  admToast("Deleted for everyone", "success");
  admGo("watch", "sets");
}

/* v2.7.0 — edit a set as moderation: its title, its course and whether it is public. */
async function awEditSet(id) {
  const s = awSets().find((x) => x.id === id);
  if (!s) return;
  if (s.sample) { admToast("That is one of the sample rows, so there is nothing to edit.", "info"); return; }
  /* v2.7.0: the whole set, not only its title. An admin can fix a title, move a set to the
     right course, make it private, or hide it from students, in one window. */
  const v = await ccpForm({
    title: "Edit this study set",
    body: "Moderation: these changes apply to the author's set for everyone.",
    okText: "Save changes",
    fields: [
      { key: "title", label: "Title", value: s.title },
      { key: "course", label: "Course", type: "select", value: s.course, options: (typeof COURSES !== "undefined" ? COURSES : []).map((c) => [c.split(" ")[0], c]) },
      { key: "isPublic", label: "Public: everyone at the college can see it", type: "checkbox", value: s.vis !== "private" },
      { key: "hidden", label: "Hidden: taken away from students", type: "checkbox", value: !!s.hidden,
        hint: "Hiding keeps the author's work. Deleting does not." },
    ],
  });
  if (v === null) return;
  if (!String(v.title || "").trim()) { admToast("A set needs a title.", "error"); return; }
  const body = {
    title: String(v.title).trim(),
    isPublic: !!v.isPublic,
    hidden: !!v.hidden,
  };
  if (typeof ccpApi === "object" && typeof ccpApi.courseId === "function" && v.course) {
    body.courseId = ccpApi.courseId(v.course);
  }
  if (window.ccpApi && ccpApi.isLive()) {
    let r = null;
    try { r = await ccpApi.adminUpdateSet(s.realId, body); } catch (_) { r = null; }
    if (!r || !r.ok) {
      admToast("The server did not save that" + (r && r.status ? " (error " + r.status + ")" : "") + ".", "error");
      return;
    }
  }
  const hit = AW_REAL.find((x) => x.id === id);
  if (hit) {
    hit.title = body.title;
    hit.vis = body.isPublic ? "public" : "private";
    hit.hidden = body.hidden ? { at: Date.now(), by: "an admin" } : null;
    if (v.course) hit.course = v.course;
  }
  const mine = typeof SETS !== "undefined" ? SETS.find((x) => String(x.id) === String(s.realId)) : null;
  if (mine) {
    mine.title = body.title;
    mine.isPublic = !!body.isPublic;
    mine.vis = body.isPublic ? "public" : "private";
    mine.hidden = !!body.hidden;
    if (v.course) mine.course = v.course;
  }
  admToast("Saved", "success");
  awRedraw();
}

/* ---------- find a partner ---------- */
const AW_REQ = { pending: ["warn", "clock", "Waiting"], accepted: ["good", "check", "Accepted"], declined: ["", "x", "Declined"] };
function awPartnersHTML() {
  const d = awPartners(),
    f = admState.pf,
    reqs = d.requests.filter((r) => f === "all" || r.status === f),
    n = { all: d.requests.length, pending: 0, accepted: 0, declined: 0 };
  d.requests.forEach((r) => n[r.status]++);
  const bursts = d.bursts
    .map((b) => {
      const k = awKey({ kind: "set of partner requests", reason: "spam", flag: { type: "partner", item: `${b.n} partner requests from ${b.who.name}`, where: ["Find a Partner", awCourse(b.list[0].course)], againstId: b.who.id, againstName: b.who.name, excerpt: `${b.n} requests in ${awDur(b.span)}, to ${b.list.map((r) => r.to.name).join(", ")}`, wsub: "partners" } });
      return `<section class="ad-banner ad-tone-warn aw-burst" aria-label="Too many requests at once" data-fh>${adI("alert", 18)}<div>
        <b>${adEsc(b.who.name)} sent ${b.n} partner requests in ${awDur(b.span)}.</b>
        <p>${b.pending} are still waiting and ${b.declined} were declined. Many requests at once can be spam, or someone pushing people.</p>
        <div class="aw-burst-b">${awUserA(b.who) ? `<a class="ad-btn ad-btn-ghost ad-btn-sm" ${awUserA(b.who)}>${adI("user", 16)}${adEsc(adFirst(b.who.name))}’s page</a>` : ""}${awFlagBtn(k)}${awFlagsOn("partners")}</div></div></section>`;
    })
    .join("");
  return `${awSecHd("aw-pr-h", "Find a partner", "Who is looking for a study partner, and every request between students.")}
    ${bursts}
    <div class="aw-pgrid">
      <section class="ad-card" aria-labelledby="aw-ls-h"><header class="ad-card-hd"><div><h2 id="aw-ls-h">${adI("users", 18)}Looking for a partner</h2><p>${adPlural(d.listings.length, "student")} with a listing</p></div></header>
        <ul class="aw-lst">${d.listings.map((l) => `<li>${awWho(l.who, "aw-lst-av", adAv(l.who.name, l.who.color))}<div><p class="aw-lst-h">${awWho(l.who, "aw-in", `<b>${adEsc(l.who.name)}</b>`)}<span class="ad-muted-s">${adAgo(l.at)}</span></p><p class="aw-lst-m">${awChip("", "", adEsc(l.course))}${awChip(l.goal === "teach" ? "star" : "", "", awGoal[l.goal])}<span>${adEsc(l.avail)}</span></p><p class="aw-lst-t">${adEsc(l.note)}</p></div></li>`).join("")}</ul>
      </section>
      <section aria-labelledby="aw-rq-h"><div class="aw-sec-hd"><h2 class="ad-h2" id="aw-rq-h">Requests</h2></div>
        <div class="ad-toolbar"><div class="ad-seg" role="group" aria-label="Show">${[["all", "All"], ["pending", "Waiting"], ["accepted", "Accepted"], ["declined", "Declined"]].map(([v, l]) => `<button type="button" aria-pressed="${f === v}" onclick="admState.pf='${v}';awRedraw()">${l} <span>${n[v]}</span></button>`).join("")}</div></div>
        <div class="ad-card ad-table-card"><table class="ad-table aw-table aw-rtable"><caption class="ad-sr">Partner requests, newest first</caption>
          <thead><tr><th scope="col">From → to</th><th scope="col">Course</th><th scope="col">Status</th><th scope="col">When</th></tr></thead>
          <tbody>${reqs.map((r) => `<tr><td data-l="From → to"><span class="aw-pair">${awWho(r.from, "aw-pp", `${adAv(r.from.name, r.from.color)}<b>${adEsc(r.from.name)}</b>`)}<span class="aw-arrow" aria-label="to">→</span>${awWho(r.to, "aw-pp", `${adAv(r.to.name, r.to.color)}<b>${adEsc(r.to.name)}</b>`)}</span></td><td data-l="Course">${adEsc(r.course)}</td><td data-l="Status">${awChip(...AW_REQ[r.status])}</td><td data-l="When"><time datetime="${new Date(r.at).toISOString()}" title="${adWhen(r.at)}">${adAgo(r.at)}</time></td></tr>`).join("") || `<tr><td colspan="4" class="ad-muted-s">No requests here.</td></tr>`}</tbody></table></div>
      </section>
    </div>`;
}

/* ---------- tutors ---------- */
const AW_TST = { check: ["bad", "alert", "Check them"], watch: ["hot", "clock", "Keep an eye on them"], good: ["good", "check", "Doing well"], none: ["", "info", "No sessions yet"] };
function awTutorsHTML(rooms) {
  const list = awTutors(rooms);
  return `${awSecHd("aw-tu-h", "Tutors", "Are they doing their job? Their 1-to-1 sessions, the students’ ratings, and whether they start on time.")}
    ${list.length ? `<div class="aw-tutors">${list.map(awTutorCard).join("")}</div>` : adEmpty("star", "No tutors yet", "Give a student the tutor badge from their page in Users.", `<a class="ad-btn ad-btn-primary" href="${admHref("users")}" data-ad-go="users">Go to Users</a>`)}`;
}
function awTutorCard(t) {
  const [tone, ic, label] = AW_TST[t.status];
  return `<a class="ad-card aw-tutor" ${awGo("tutors/" + t.u.academicId)}>
    <span class="aw-tutor-top">${adAv(t.u.name, t.u.color, "md")}<span><b>${adEsc(t.u.name)}</b><small>${t.courses.length ? t.courses.map(adEsc).join(", ") : "Tutor"}</small></span></span>
    ${awChip(tone, ic, label)}
    <span class="aw-tnums"><span><b>${t.month.length}</b>sessions, 30 days</span><span><b>${t.hours}</b>hours</span><span><b>${t.avg == null ? "—" : "★ " + t.avg.toFixed(1)}</b>rating</span><span><b>${t.onTime == null ? "—" : Math.round(t.onTime * 100) + "%"}</b>on time</span></span>
    ${t.issues.length ? `<ul class="aw-issues">${t.issues.map((x) => `<li>${adI("alert", 14)}<span>${adEsc(x)}</span></li>`).join("")}</ul>` : `<p class="aw-fine">${adI("check", 14)}${t.sessions.length ? "Nothing to worry about" : "Hasn’t taught a session yet"}</p>`}
  </a>`;
}
function awTutorHTML(id, rooms) {
  const u = admUser(id),
    t = awTutors(rooms).find((x) => x.u.academicId === id);
  if (!u) return awCrumbs("tutors", "Not found") + adEmpty("user", "No account with that ID", "", `<a class="ad-btn ad-btn-primary" ${awGo("tutors")}>See all tutors</a>`);
  if (!t)
    return awCrumbs("tutors", adEsc(u.name)) + adEmpty("star", `${adEsc(u.name)} isn’t a tutor`, "The tutor badge was removed, or never given.", `<button type="button" class="ad-btn ad-btn-primary" onclick="admSetUser('${u.academicId}',{tutor:true})">${adI("star", 17)}Make tutor</button> <a class="ad-btn ad-btn-ghost" href="${admHref("users", u.academicId)}" data-ad-go="users" data-ad-sub="${u.academicId}">${adEsc(adFirst(u.name))}’s page</a>`);
  const [tone, ic, label] = AW_TST[t.status],
    first = adEsc(adFirst(u.name)),
    wsub = "tutors/" + id,
    k = awKey({ kind: "tutor", reason: t.low.length ? "cheat" : "job", flag: { type: "tutor", item: `Tutoring by ${u.name}`, where: ["Top tutors", t.courses.map(awCourse).join(", ") || "1-to-1 tutoring"], againstId: id, againstName: u.name, excerpt: t.issues.length ? t.issues.join(" · ") : `${adPlural(t.sessions.length, "session")}, average rating ${t.avg == null ? "none" : t.avg.toFixed(1)}`, wsub } });
  const box = (i, n, l, warn) => `<div class="ad-stat${warn ? " aw-stat-warn" : ""}"><span class="ad-stat-ic">${adI(i, 17)}</span><b>${n}</b><span>${l}</span></div>`;
  const rows = t.sessions
    .map((x) => `<tr data-aw-row="${adEsc(`rooms/${x.s.room.id}/${x.s.id}`)}">
      <td data-l="When"><time datetime="${new Date(x.s.start).toISOString()}">${adWhen(x.s.start)}</time><small class="aw-ago">${adAgo(x.s.start)}</small></td>
      <td data-l="Student">${x.student ? awWho(x.student, "ad-who", `${adAv(x.student.name, x.student.color)}<span><b>${adEsc(x.student.name)}</b></span>`) : "—"}</td>
      <td data-l="Length">${x.s.live ? "Live now" : awDur(x.mins * AW_M)}${x.short ? ` ${awChip("bad", "", "Very short")}` : ""}</td>
      <td data-l="Started">${x.late > 5 ? awChip("hot", "clock", `${x.late} min late`) : "On time"}</td>
      <td data-l="Rating">${x.s.rating ? `<b class="aw-rate${x.s.rating.stars <= 2 ? " is-low" : ""}">★ ${x.s.rating.stars}</b><small class="aw-ago">“${adEsc(x.s.rating.text)}”</small>` : "—"}</td>
      <td data-l="Recording"><a class="ad-link" ${awGo(`rooms/${x.s.room.id}/${x.s.id}`)}>${adI("eye", 15)}Watch</a></td></tr>`)
    .join("");
  return `${awCrumbs("tutors", adEsc(u.name))}
    <section class="ad-card aw-vh aw-th" aria-labelledby="aw-vh-h">
      <div class="aw-vh-main aw-th-top">${adAv(u.name, u.color, "xl")}<div>
        <p class="ad-det-tags">${awChip(tone, ic, label)}${awChip("star", "star", "Tutor")}${awFlagsOn(wsub)}</p>
        <h2 id="aw-vh-h" tabindex="-1">${adEsc(u.name)}</h2>
        <p class="ad-where">${adI("sets", 15)}<span>${t.courses.length ? t.courses.map((c) => adEsc(awCourse(c))).join(" · ") : "No sessions yet"} · ${adPlural(t.sessions.length, "session")} in all</span></p></div></div>
      <div class="aw-vh-acts" data-fh>
        <a class="ad-btn ad-btn-ghost ad-btn-sm" href="${admHref("users", id)}" data-ad-go="users" data-ad-sub="${id}">${adI("user", 16)}${first}’s page</a>
        <a class="ad-btn ad-btn-ghost ad-btn-sm" href="mailto:${adEsc(u.email)}">${adI("mail", 16)}Email</a>
        ${awFlagBtn(k, "Flag")}
        <button type="button" class="ad-btn ad-btn-danger ad-btn-sm" onclick="admSetUser('${id}',{tutor:false})">${adI("ban", 16)}Remove the tutor badge</button>
      </div>
      ${t.issues.length ? `<div class="ad-banner ad-tone-${t.status === "check" ? "bad" : "warn"} aw-banner">${adI("alert", 17)}<span><b>${t.status === "check" ? "Check this tutor:" : "Keep an eye on this tutor:"}</b> ${t.issues.map(adEsc).join(" · ")}</span></div>` : t.sessions.length ? `<p class="ad-banner ad-tone-good aw-banner">${adI("check", 17)}<span>Nothing to worry about: good ratings, on time, full sessions.</span></p>` : ""}
    </section>
    <div class="ad-stats">
      ${box("calendar", t.month.length, "Sessions, last 30 days")}${box("clock", t.hours, "Hours taught, 30 days")}${box("star", t.avg == null ? "—" : t.avg.toFixed(1) + " / 5", "Average rating")}
      ${box("check", t.onTime == null ? "—" : Math.round(t.onTime * 100) + "%", "Started on time", t.late.length)}${box("alert", t.low.length, "Low ratings", t.low.length)}${box("info", t.short.length, "Very short sessions", t.short.length)}
    </div>
    <section aria-labelledby="aw-ts-h"><h2 class="ad-h2" id="aw-ts-h">Sessions</h2>
      ${t.sessions.length ? `<div class="ad-card ad-table-card"><table class="ad-table aw-table"><caption class="ad-sr">${first}’s 1-to-1 sessions, newest first</caption>
        <thead><tr><th scope="col">When</th><th scope="col">Student</th><th scope="col">Length</th><th scope="col">Started</th><th scope="col">Rating</th><th scope="col">Recording</th></tr></thead><tbody>${rows}</tbody></table></div>` : adEmpty("calendar", "No sessions yet", "")}
    </section>`;
}

/* ---------- used by the other admin views ---------- */
function awTitle() {
  const P = awParts();
  if (P.a) {
    if (P.area === "rooms") return (awRooms().find((x) => x.id === P.a) || {}).name || "Not found";
    if (P.area === "quizzes") return (AW_QUIZZES.find((x) => x.id === P.a) || {}).title || "Not found";
    if (P.area === "sets") return (AW_SETS.find((x) => x.id === P.a) || {}).title || "Not found";
    if (P.area === "tutors") return (admUser(P.a) || {}).name || "Not found";
  }
  return AW_AREAS.find((a) => a.id === P.area).label + " · Watch";
}
function awHeroSub() {
  const rooms = awRooms(),
    live = awLive(rooms).length,
    ql = awQuizzes().filter((z) => z.live).length,
    n = awSessions(rooms).filter((s) => !s.live).length;
  const now = live || ql ? `${[live && adPlural(live, "room"), ql && adPlural(ql, "quiz", "quizzes")].filter(Boolean).join(" and ")} live now` : "Nothing live right now";
  return `${now} · ${adPlural(n, "recording")}, kept for ${awDayLabel(awDays())} · students can’t see you here.`;
}
// a report → “Watch the recording at that moment” (Reports tab)
function awReportLink(r) {
  const sub = awWatchFor(r);
  if (!sub) return "";
  const label = sub.startsWith("rooms/") ? "Watch the recording at that moment" : sub.startsWith("sets/") ? "Open the study set" : sub.startsWith("quizzes/") ? "See the quiz and its answers" : sub.startsWith("tutors/") ? "Open the tutor’s scorecard" : "Open it in Watch";
  return `<p class="aw-replink"><a class="ad-btn ad-btn-soft ad-btn-sm" ${awGo(sub)}>${adI("eye", 16)}${label}${adI("right", 15)}</a></p>`;
}
// a student's page (Users): the rooms they were in
function awProfileHTML(u) {
  const list = awSessionsFor(u.academicId),
    head = `<header class="ad-card-hd"><h2 id="ad-prof-rooms">${adI("rooms", 18)}Rooms they were in</h2>${u.tutor ? `<a class="ad-link" ${awGo("tutors/" + u.academicId)}>Tutor scorecard${adI("right", 15)}</a>` : ""}</header>`;
  if (!list.length) return `<section class="ad-card" aria-labelledby="ad-prof-rooms">${head}<p class="ad-muted-s">No room recordings with them.</p></section>`;
  return `<section class="ad-card" aria-labelledby="ad-prof-rooms">${head}<ul class="ad-mini-reps">${list
    .slice(0, 6)
    .map((s) => {
      const mine = s.events.filter((e) => e.k === "msg" && e.by.id === u.academicId).length,
        rep = s.marks.some((m, i) => m && s.events[i].by.id === u.academicId);
      return `<li><a class="ad-mini-rep" ${awGo(`rooms/${s.room.id}/${s.id}`)}>${s.live ? `<span class="ad-live">${adI("dot", 10)}Live</span>` : `<span class="aw-mini-ic">${adI(s.room.kind === "tutor" ? "star" : "rooms", 16)}</span>`}<span><b>${adEsc(s.room.name)}</b><small>${s.live ? "Live now" : adWhen(s.start)} · ${adPlural(mine, "message")} from them${rep ? " · reported" : ""}</small></span>${adI("right", 16)}</a></li>`;
    })
    .join("")}</ul>${list.length > 6 ? `<p class="ad-muted-s aw-more">+ ${list.length - 6} more in <a class="ad-link" ${awGo("rooms")}>Watch</a></p>` : ""}</section>`;
}
// Overview: the homepage's live rooms that can be watched
const awLiveFor = (name) => {
  const r = awLive().find((x) => x.name === name);
  return r ? `rooms/${r.id}/${r.sessions.find((s) => s.live).id}` : "";
};
// after the view is drawn: start the live feed, the replay position, the live quiz
function awAfter() {
  if (admState.tab !== "watch") return;
  const P = awParts(),
    v = awView;
  if (P.area === "rooms" && v) {
    const log = document.getElementById("aw-log");
    if (log) {
      // the pictures in the chat finish loading after this: keep it at the newest message (live) or on the one asked for
      const t0 = Date.now();
      let stick = v.s.live && v.hl < 0;
      log.addEventListener("scroll", () => (stick = v.s.live && log.scrollHeight - log.scrollTop - log.clientHeight < 60), { passive: true });
      log.addEventListener("load", () => {
        if (stick) log.scrollTop = log.scrollHeight;
        else if (v.hl >= 0 && Date.now() - t0 < 1500) awScrollTo(v.hl, true);
      }, true);
    }
    if (v.s.live) {
      if (log) {
        if (v.hl >= 0) awScrollTo(v.hl, true);
        else log.scrollTop = log.scrollHeight;
      }
      awLiveTick();
    } else {
      awPaintAt(false);
      awPaintPlay();
      if (v.hl >= 0) awScrollTo(v.hl, true);
    }
    awVoiceLoad(v.s); // v2.5.0: the voice clips of this recording
  } else if (awVc.sid) awVoiceFree();
  if (P.area === "quizzes" && P.a) awQuizTick();
}
// a student in another tab of this browser is in a room: show what they do
addEventListener("storage", (e) => {
  if (e.key !== "ccp.rec" || !admShown() || admState.tab !== "watch" || awParts().area !== "rooms") return;
  if (!awParts().a || (awView && awView.s.room.local && awView.s.live)) awRedraw();
});
