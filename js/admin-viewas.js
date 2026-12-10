"use strict";
/* admin-viewas.js — Student view as one student (v2.4.0). Owner: Khalid.
   To help a student with a problem, an admin can see CCP exactly as that student sees it: their name, their study
   sets (private ones too), the rooms they're in, partners, help points. LOOK ONLY: nothing can be made, sent, drawn,
   joined or recorded as them (every button that would change something says so instead).
   Every "view as" is written in a history only admins see: who, whom, when, how long and which pages
   (Admin → Users → View-as history, and on the student's page). The student isn't told.
   Starts from: the Student view button (choose a student), Admin → Users → a student's page, the student-view banner.
   Sample data until the backend is live (the same as Admin → Watch).
   TODO(backend): POST /api/admin/view-as/:userId → a read-only token for that student's pages (the server refuses every
   change made with it) and the history entry · POST /api/admin/view-as/:entryId/end · GET /api/admin/view-as */

const AV_KEY = "ccp.viewAs"; // sessionStorage: { id, entry, back } — so a reload of this tab stays on the same student
let avOn = null; // { user, entry, saved } while viewing as a student
const avStored = () => {
  try {
    return JSON.parse(sessionStorage.getItem(AV_KEY) || "null");
  } catch (_) {
    return null;
  }
};
const avStore = (v) => {
  try {
    if (v) sessionStorage.setItem(AV_KEY, JSON.stringify(v));
    else sessionStorage.removeItem(AV_KEY);
  } catch (_) {}
};
// the person whose CCP is on screen (the student when viewing as one; otherwise you)
function ccpShownUser() {
  return avOn ? avOn.user : typeof authUser === "object" ? authUser : null;
}
// can an admin view CCP as this account? (why not, if not)
function avWhyNot(u) {
  if (!u) return "There’s no account with that ID.";
  if (u.role === "admin") return "This is an admin account: admins see the admin page.";
  if (typeof authUser === "object" && authUser && u.academicId === authUser.academicId) return "That’s you.";
  if (u.status === "unverified") return `${adFirst(u.name)} hasn’t activated the account yet, so there’s nothing to see.`;
  return "";
}

/* ---------- the student's CCP: their sets, rooms, partners, help points (sample data, as in Admin → Watch) ---------- */
function avData(u) {
  const uid = u.academicId,
    i = ADM_NAMES.findIndex((_, k) => admSid(k) === uid),
    hm = (t) => {
      const d = new Date(t);
      return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
    };
  const sets = i < 0 ? [] : AW_SETS.filter((s) => s.by === i).map((s, k) => ({ id: 9001 + k, title: s.title, course: s.course, color: courseColor(s.course), prog: 10 + Math.round(admRnd(i * 7 + k) * 85), cards: s.cards.map(([q, a]) => ({ q, a })) }));
  const rooms = awRooms()
    .filter((r) => r.sessions.some((s) => s.events.some((e) => e.by.id === uid)))
    .map((r, k) => {
      const s = r.sessions.find((x) => x.live && x.events.some((e) => e.by.id === uid)) || r.sessions.find((x) => x.events.some((e) => e.by.id === uid));
      const members = [...new Set(["You", ...s.people.filter((p) => p.id !== uid && (!s.live || p.here)).map((p) => p.name)])];
      return { id: 9101 + k, name: r.name, course: r.course, live: s.live, members,
        log: s.events.filter((e) => e.k === "msg").map((e) => ({ n: e.by.id === uid ? "You" : e.by.name, t: e.text, me: e.by.id === uid, ts: hm(e.t) })) };
    });
  const partners = AW_LISTINGS.filter(([w]) => admSid(w) !== uid).map(([w, course, goal, avail, note]) => {
    const p = awP(w);
    return { name: p.name, color: p.color, course, goal, avail, blurb: note };
  });
  const library = AW_SETS.filter((s) => s.vis === "public" && s.by !== i).map((s) => ({ title: s.title, course: s.course, author: ADM_NAMES[s.by][0], cards: s.cards.length, rating: 4 + Math.round(admRnd(s.saves)), saves: s.saves }));
  const helpPoints = {};
  admUsers().forEach((x) => (helpPoints[x.academicId === uid ? "You" : x.name] = x.stats.helpIn));
  const given = new Set();
  awRooms().forEach((r) => r.sessions.forEach((s) => s.events.forEach((e) => e.k === "hp" && e.by.id === uid && e.to && e.to.name && given.add(e.to.name))));
  return { sets, rooms, partners, library, helpPoints, given };
}
// put the student's CCP in place of yours (and back)
function avApply() {
  const st = avStored(),
    u = st && admUser(st.id);
  if (!st || !u || avWhyNot(u) || !isAdmin()) return avStore(null);
  const d = avData(u);
  avOn = {
    user: { academicId: u.academicId, name: u.name, email: u.email, color: u.color, gender: u.gender, role: "student", tutor: !!u.tutor, status: u.status, until: u.until }, // status: the banner says “Blocked” / “Suspended until …”
    entry: st.entry,
    saved: { SETS, ROOMS, PARTNERS, LIBRARY, RESOURCES, helpPoints, hpGiven, nextSetId },
  };
  SETS = d.sets;
  ROOMS = d.rooms;
  PARTNERS = d.partners;
  LIBRARY = d.library;
  helpPoints = d.helpPoints;
  hpGiven = d.given;
  if (typeof ccpCourseSetsMerge === "function") ccpCourseSetsMerge(); // v2.6.0: every user also has the course sets
  avGuard();
  avPaintMe();
  document.documentElement.classList.add("av-on");
  clearInterval(avBeat);
  avBeat = setInterval(() => avOn && admPatch("viewAs", avOn.entry, { last: Date.now() }), 30e3);
}
function avRestore() {
  if (!avOn) return;
  const s = avOn.saved;
  SETS = s.SETS;
  ROOMS = s.ROOMS;
  PARTNERS = s.PARTNERS;
  LIBRARY = s.LIBRARY;
  RESOURCES = s.RESOURCES;
  helpPoints = s.helpPoints;
  hpGiven = s.hpGiven;
  nextSetId = s.nextSetId;
  avOn = null;
  clearInterval(avBeat);
  document.documentElement.classList.remove("av-on");
  // the buttons outside the page (sidebar, top bar) work again
  document.querySelectorAll(".av-lock").forEach((b) => {
    b.classList.remove("av-lock");
    b.removeAttribute("aria-disabled");
    if (b.dataset.avTitle) b.title = b.dataset.avTitle;
    else b.removeAttribute("title");
    delete b.dataset.avTitle;
  });
  avPaintMe();
}
let avBeat = 0;
// the name and picture in the sidebar and the top bar
function avPaintMe() {
  const u = ccpShownUser();
  if (!u) return;
  const av = document.getElementById("side-av"),
    nm = document.getElementById("side-name"),
    sub = document.querySelector(".side-me .sub");
  if (av) {
    av.textContent = initials(u.name);
    av.style.background = "linear-gradient(135deg," + (u.color || "#4f46e5") + ",var(--accent))";
  }
  if (nm) nm.textContent = u.name;
  if (sub) sub.textContent = avOn ? (avOn.user.tutor ? "Tutor · YIC" : "CS student · YIC") : isAdmin() && !studentView() ? "Admin · CCP" : "CS student · YIC";
  if (typeof paintTopbarAuth === "function") paintTopbarAuth();
}

/* ---------- start and stop ---------- */
async function avStart(id) {
  if (!isAdmin()) return; // (only admins; the server must refuse it too)
  const u = admUser(id),
    why = avWhyNot(u);
  if (why) return admToast(why, "info");
  if (!avOn && !studentView() && typeof admAnyDirty === "function" && admAnyDirty() && !(await admConfirm({ title: "Leave with unsaved changes?", text: "Your Site content changes stay here until you come back, but they aren’t saved yet.", ok: `View as ${adFirst(u.name)}` }))) return;
  const back = avOn ? (avStored() || {}).back : /^#admin/.test(location.hash) ? location.hash : "";
  if (avOn) avEnd();
  const now = Date.now(),
    entry = "v" + now.toString(36);
  admPut("viewAs", entry, { adminId: authUser.academicId, adminName: authUser.name, studentId: u.academicId, studentName: u.name, start: now, last: now, end: null, pages: [] }); // TODO(backend): POST /api/admin/view-as/{id}
  avStore({ id: u.academicId, entry, back: back || "" });
  try {
    sessionStorage.setItem("ccp.studentView", "1");
  } catch (_) {}
  avApply();
  if (typeof paintAdminNav === "function") paintAdminNav();
  avPaintMe();
  go("home");
  toast(`Viewing CCP as ${adEsc(u.name)} · look only`, "info");
}
// the history entry ends (the view stays as it is; avRestore puts yours back)
function avEnd() {
  if (!avOn) return;
  const now = Date.now();
  admPatch("viewAs", avOn.entry, { end: now, last: now }); // TODO(backend): POST /api/admin/view-as/{entry}/end
  avRestore();
}
// back to the admin page: returns where you came from (e.g. the student's page in Users)
function avStop() {
  const st = avStored();
  if (!avOn && !st) return "";
  if (avOn) avEnd();
  else if (st) admPatch("viewAs", st.entry, { end: Date.now() });
  avStore(null);
  return (st && st.back) || "";
}
// app.js render() calls this before drawing a student page
function avSync(section) {
  if (section === "admin") {
    if (avOn || avStored()) avStop();
    return;
  }
  if (!avOn && avStored() && typeof isAdmin === "function" && isAdmin() && studentView()) avApply();
  if (avOn) {
    const e = (admLoad().viewAs || {})[avOn.entry];
    if (e && !(e.pages || []).includes(section)) admPatch("viewAs", avOn.entry, { pages: [...(e.pages || []), section], last: Date.now() });
  }
}
addEventListener("pagehide", () => avOn && admPatch("viewAs", avOn.entry, { last: Date.now() }));

/* ---------- look only ---------- */
const AV_WHAT = {
  openCreate: "make study sets", saveSet: "make study sets", answerSelf: "answer quizzes", hostFromSet: "host quizzes", joinGame: "join quizzes", playAgain: "play quizzes", startPlay: "start quizzes", pickLive: "answer quizzes",
  toggleHelpPoint: "give help points", sendMsg: "send messages", undoWb: "draw on the whiteboard", clearBoard: "clear the whiteboard", openCreateRoom: "make rooms", saveRoom: "make rooms",
  togglePomo: "use the room’s timer", skipPhase: "use the room’s timer", resetPomo: "use the room’s timer", setPomoPreset: "use the room’s timer", applyCustom: "use the room’s timer",
  addResource: "share resources", resToggleShare: "share resources", resSetVis: "change who can see resources", openProfile: "change the profile", saveProfile: "change the profile",
  deleteStudySet: "delete study sets", deleteResource: "delete resources", homeJoinQuiz: "join quizzes",
  micToggle: "use the microphone", micMenu: "use the microphone", micPick: "use the microphone", // v2.5.0
  connectPartner: "send partner requests", sendPartnerRequest: "send partner requests", endOneToOne: "end sessions", sendRating: "rate sessions",
  connect: "send partner requests", save: "save study sets", draw: "draw on the whiteboard",
};
let avNopeAt = 0,
  avNopeLast = "";
function avNope(what) {
  if (what === avNopeLast && Date.now() - avNopeAt < 700) return; // (one message for a burst of the same clicks)
  avNopeAt = Date.now();
  avNopeLast = what;
  const first = adEsc(adFirst(avOn.user.name));
  toast(what === "askLogout" ? `You’re viewing CCP as ${first}. To leave, use “Back to admin”.` : `Look only: you can’t ${AV_WHAT[what] || "do that"} as ${first}.`, "info");
}
// every action that would change something does nothing while viewing as a student (installed once, when needed)
function avGuard() {
  [...Object.keys(AV_WHAT).filter((n) => !["connect", "save", "draw"].includes(n)), "askLogout"].forEach((n) => {
    const f = window[n];
    if (typeof f !== "function" || f.avGuarded) return;
    const g = function (...a) {
      if (avOn) return avNope(n);
      return f.apply(this, a);
    };
    g.avGuarded = true;
    window[n] = g;
  });
}
document.addEventListener(
  "click",
  (e) => {
    if (!avOn || !e.target.closest) return;
    const t = e.target.closest('.match-card .btn, [onclick*="to your sets"]');
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    avNope(t.closest(".match-card") ? "connect" : "save");
  },
  true,
);
document.addEventListener(
  "pointerdown",
  (e) => {
    if (!avOn || !e.target.closest || !e.target.closest("#whiteboard")) return;
    e.preventDefault();
    e.stopPropagation();
    avNope("draw");
  },
  true,
);
const AV_LOCK = /\b(openCreate|openEditSet|saveSetEdits|openEditRoom|saveRoomEdits|openEditResource|saveResourceEdits|saveSet|hostFromSet|joinGame|playAgain|startPlay|pickLive|answerSelf|toggleHelpPoint|sendMsg|undoWb|clearBoard|openCreateRoom|saveRoom|togglePomo|skipPhase|resetPomo|setPomoPreset|applyCustom|addResource|resToggleShare|openProfile|askLogout|deleteStudySet|deleteResource|resSetVis|homeJoinQuiz|micToggle|micMenu|micPick|connectPartner|endOneToOne|sendRating)\(|to your sets/;
// after a student page is drawn: the buttons that would change something look switched off, and the chat box says why
function avMarkLocked(v) {
  if (!avOn) return;
  [...(v ? v.querySelectorAll("[onclick]") : []), ...document.querySelectorAll("#topbar-auth [onclick], .side-foot [onclick]")].forEach((b) => {
    if (!AV_LOCK.test(b.getAttribute("onclick") || "") || b.classList.contains("av-lock")) return;
    b.dataset.avTitle = b.getAttribute("title") || "";
    b.classList.add("av-lock");
    b.setAttribute("aria-disabled", "true");
    b.title = "Look only";
  });
  const box = document.getElementById("chatbox");
  if (box) {
    box.readOnly = true;
    box.placeholder = `Look only: you can’t write as ${adFirst(avOn.user.name)}`;
  }
}
// the banner at the top of every student page
function avBannerHTML() {
  const u = avOn.user,
    first = adEsc(adFirst(u.name));
  return `<div class="adm-sv adm-va" role="status"><span class="av-bw">${adAv(u.name, u.color)}<span class="av-bt"><b>Viewing as ${adEsc(u.name)}</b>${u.status === "blocked" ? ` <span class="av-flag av-flag-bad">Blocked: can’t log in</span>` : u.status === "suspended" ? ` <span class="av-flag">Suspended until ${admUntil(u.until)}</span>` : ""} · look only: nothing you do is saved or sent as ${first}.</span></span>
    <span class="adm-sv-b"><button type="button" class="btn btn-ghost btn-sm" onclick="avPicker()">Switch student</button><button type="button" class="btn btn-primary btn-sm" onclick="setStudentView(false)">Back to admin</button></span></div>`;
}

/* ---------- choose who to view CCP as ---------- */
function avPicker() {
  const m = document.getElementById("auth-modal"),
    back = document.activeElement;
  if (!m || !isAdmin()) return;
  const people = admUsers().filter((u) => u.role !== "admin" && u.academicId !== authUser.academicId);
  m.innerHTML = `<div class="auth-box av-box" role="dialog" aria-modal="true" aria-labelledby="av-h">
    <div class="auth-hd"><button class="x" type="button" data-av="close" aria-label="Close">✕</button><h3 id="av-h">Student view</h3><p>See CCP the way students see it.</p></div>
    <div class="auth-body">
      <button type="button" class="av-new" data-av="new">${adI("sparkle", 20)}<span><b>As a new student</b><small>Nothing made yet: what someone sees on the first day</small></span>${adI("right", 16)}</button>
      <p class="av-or">or as one student</p>
      <label class="av-search">${adI("search", 18)}<span class="ad-sr">Search students</span><input type="search" id="av-q" placeholder="Search a name or an academic ID" autocomplete="off"></label>
      <ul class="av-list" id="av-list" role="listbox" aria-label="Students"></ul>
      <p class="av-note">${adI("eyeOff", 15)}<span>Look only: you see their pages (blocked and suspended accounts too, to check what they did), but nothing you do is saved or sent as them. Each time is kept in the admin history; they aren’t told.</span></p>
    </div></div>`;
  m.classList.add("open");
  const list = m.querySelector("#av-list"),
    q = m.querySelector("#av-q");
  const draw = () => {
    const t = q.value.trim().toLowerCase(),
      hits = people.filter((u) => !t || (u.name + " " + u.academicId).toLowerCase().includes(t)).sort((a, b) => !t ? (b.last || 0) - (a.last || 0) : a.name.localeCompare(b.name));
    list.innerHTML = hits.length
      ? hits.map((u) => {
          const why = avWhyNot(u),
            cur = avOn && avOn.user.academicId === u.academicId;
          return `<li><button type="button" class="av-row" role="option" data-av-id="${adEsc(u.academicId)}"${why ? ` aria-disabled="true" data-why="${adEsc(why)}"` : ""}${cur ? ' aria-selected="true"' : ""}>${adAv(u.name, u.color)}<span class="av-row-t"><b>${adEsc(u.name)}</b><small>${u.academicId}${u.tutor ? " · Tutor" : ""}${why ? " · Not activated" : `${u.status === "blocked" ? " · Blocked" : u.status === "suspended" ? " · Suspended" : ""}${u.last ? ` · active ${adAgo(u.last)}` : ""}`}</small></span>${cur ? `<span class="ad-chip ad-chip-brand">Now</span>` : why ? "" : `<span class="av-go">View${adI("right", 15)}</span>`}</button></li>`;
        }).join("")
      : `<li class="av-none">No student matches “${adEsc(q.value.trim())}”.</li>`;
  };
  draw();
  const close = () => {
    m.removeEventListener("click", onClick);
    m.removeEventListener("keydown", onKey);
    m.classList.remove("open");
    m.innerHTML = "";
    if (back && back.isConnected) back.focus({ preventScroll: true });
  };
  const onClick = (e) => {
    if (e.target === m || e.target.closest('[data-av="close"]')) return close();
    if (e.target.closest('[data-av="new"]')) {
      close();
      return setStudentView(true);
    }
    const r = e.target.closest(".av-row");
    if (!r) return;
    if (r.dataset.why) return admToast(r.dataset.why, "info");
    close();
    avStart(r.dataset.avId);
  };
  const onKey = (e) => {
    const rows = [...list.querySelectorAll(".av-row")],
      i = rows.indexOf(document.activeElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = e.key === "ArrowDown" ? (i < 0 ? 0 : Math.min(rows.length - 1, i + 1)) : i <= 0 ? -1 : i - 1;
      (n < 0 ? q : rows[n])?.focus();
    } else if (e.key === "Tab") {
      const f = [...m.querySelectorAll("button, input")].filter((x) => x.offsetParent !== null),
        k = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(k + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  q.addEventListener("input", draw);
  m.addEventListener("click", onClick);
  m.addEventListener("keydown", onKey);
  q.focus();
}

/* ---------- the history (Admin → Users) ---------- */
function avHistory(filter) {
  const now = Date.now(),
    cur = avStored();
  return Object.entries(admLoad().viewAs || {})
    .map(([id, e]) => ({ id, ...e, live: !e.end && cur && cur.entry === id, ended: e.end || e.last || e.start }))
    .filter((e) => !filter || filter(e))
    .map((e) => ({ ...e, mins: Math.max(0, Math.round(((e.live ? now : e.ended) - e.start) / 60e3)) }))
    .sort((a, b) => b.start - a.start);
}
const AV_PAGES = { home: "Home", sets: "Study Sets", quiz: "Live Quiz", partner: "Find a Partner", rooms: "Study Rooms", resources: "Resources", library: "Resources" };
const avLen = (e) => (e.live ? "Now" : e.mins < 1 ? "Under a minute" : e.mins < 60 ? `${e.mins} min` : `${Math.floor(e.mins / 60)} h ${String(e.mins % 60).padStart(2, "0")} min`);
function admViewAsHTML() {
  const list = avHistory();
  const row = (e) => `<tr>
    <td data-l="When"><time datetime="${new Date(e.start).toISOString()}">${adWhen(e.start)}</time><small class="aw-ago">${adAgo(e.start)}</small></td>
    <td data-l="Admin">${awWho({ id: e.adminId, name: e.adminName, color: (admUser(e.adminId) || {}).color || pcolor(e.adminName) }, "aw-pp", `${adAv(e.adminName, (admUser(e.adminId) || {}).color || pcolor(e.adminName))}<b>${adEsc(e.adminName)}</b>`)}</td>
    <td data-l="Viewed as">${awWho({ id: e.studentId, name: e.studentName }, "aw-pp", `${adAv(e.studentName, (admUser(e.studentId) || {}).color || pcolor(e.studentName))}<b>${adEsc(e.studentName)}</b>`)}</td>
    <td data-l="How long">${e.live ? `<span class="ad-live">${adI("dot", 10)}Now</span>` : avLen(e)}</td>
    <td data-l="Pages">${(e.pages || []).length ? [...new Set(e.pages.map((p) => AV_PAGES[p] || p))].map(adEsc).join(", ") : "—"}</td></tr>`;
  return `${adCrumbs([["Users", "users"], ["View-as history"]])}
    <section class="aw-sec" aria-labelledby="av-hist-h">
      ${awSecHd("av-hist-h", "View-as history", "Every time an admin saw CCP as a student (look only). Students aren’t told; this list keeps the power checked.")}
      ${list.length ? `<div class="ad-card ad-table-card"><table class="ad-table aw-table av-table"><caption class="ad-sr">View as, newest first</caption>
        <thead><tr><th scope="col">When</th><th scope="col">Admin</th><th scope="col">Viewed as</th><th scope="col">How long</th><th scope="col">Pages seen</th></tr></thead>
        <tbody>${list.map(row).join("")}</tbody></table></div>` : adEmpty("eye", "Nobody has viewed CCP as a student yet", "Use Student view, or “View as” on a student’s page.")}
    </section>`;
}
// a student's page: "View as …" and who has viewed CCP as them
function avProfileHTML(u) {
  const list = avHistory((e) => e.studentId === u.academicId);
  return `<section class="ad-card" aria-labelledby="ad-prof-va"><header class="ad-card-hd"><h2 id="ad-prof-va">${adI("eye", 18)}Viewed as (support)</h2><a class="ad-link" href="${admHref("users", "view-as")}" data-ad-go="users" data-ad-sub="view-as">All${adI("right", 15)}</a></header>
    ${list.length ? `<ul class="ad-mini-reps">${list.slice(0, 5).map((e) => `<li><div class="ad-mini-rep av-mini">${adAv(e.adminName, (admUser(e.adminId) || {}).color || pcolor(e.adminName), "")}<span><b>${adEsc(e.adminName)}</b><small>${adWhen(e.start)} · ${avLen(e)}${(e.pages || []).length ? " · " + [...new Set(e.pages.map((p) => AV_PAGES[p] || p))].join(", ") : ""}</small></span></div></li>`).join("")}</ul>` : `<p class="ad-muted-s">Nobody has viewed CCP as ${adEsc(adFirst(u.name))}.</p>`}
  </section>`;
}
const avProfileBtn = (u) => {
  const why = avWhyNot(u);
  if (u.role === "admin" || (typeof authUser === "object" && authUser && u.academicId === authUser.academicId)) return "";
  return `<button type="button" class="ad-btn ad-btn-ghost" onclick="avStart('${u.academicId}')"${why ? ` disabled title="${adEsc(why)}"` : ` title="See CCP the way ${adEsc(adFirst(u.name))} sees it (look only)"`}>${adI("eye", 17)}View as ${adEsc(adFirst(u.name))}</button>`;
};
window.ccpViewAs = { on: () => !!avOn, user: () => avOn && avOn.user, start: avStart, stop: avStop, sync: avSync, picker: avPicker };
