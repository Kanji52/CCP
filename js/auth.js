"use strict";
/* auth.js — Landing (logged-out homepage) + login / register / profile / logout + the gate
   that shows the landing when logged out and the app when logged in.
   Owner: Khalid. DEMO note: real login, sending the email code, confirming a student, and
   admin roles all live on the BACKEND. Here it is a front-end simulation (localStorage). */

/* ---------- marketing / example content (illustrative — real data comes from the backend) ---------- */
// v2.4.0: what an admin changed in Admin → Site content (saved in this browser for now: "ccp.site");
// TODO(backend): the same keys come from the server.
const CCP_SITE_DEFAULTS = {}; // the original content, so Admin → Site content can bring it back at once
function ccpSite(key, fallback) {
  if (!(key in CCP_SITE_DEFAULTS)) CCP_SITE_DEFAULTS[key] = JSON.parse(JSON.stringify(fallback));
  try {
    const v = JSON.parse(localStorage.getItem("ccp.site") || "{}")[key];
    return v === undefined ? fallback : v;
  } catch (_) {
    return fallback;
  }
}
const CCP_INSTRUCTORS = ccpSite("instructors", [
  {
    name: "Noura K.",
    course: "CS379",
    rank: "#1 in Interface Design",
    rating: 4.9,
    sessions: 142,
    color: "#fb6a4a",
  },
  {
    name: "Faisal R.",
    course: "CS361",
    rank: "#1 in Computer Networks",
    rating: 4.8,
    sessions: 118,
    color: "#0f9d94",
  },
  {
    name: "Omar T.",
    course: "CS360",
    rank: "#1 in Programming Languages",
    rating: 4.9,
    sessions: 97,
    color: "#7c3aed",
  },
  {
    name: "Sara H.",
    course: "CS311",
    rank: "#1 in Database Systems",
    rating: 4.7,
    sessions: 88,
    color: "#e0448a",
  },
  {
    name: "Yousef M.",
    course: "CS378",
    rank: "#1 in Web Development",
    rating: 4.8,
    sessions: 76,
    color: "#2563eb",
  },
]);
const CCP_RATINGS = [
  // about: 'feature' (praises a tool) or 'instructor' (names a top instructor)
  {
    name: "Layla A.",
    course: "CS360",
    stars: 5,
    about: "feature",
    text: "The live quizzes turned revision into a game — I actually looked forward to studying.",
  },
  {
    name: "Huda S.",
    course: "CS379",
    stars: 5,
    about: "feature",
    text: "The study rooms kept me focused through finals week — whiteboard and timer all in one place.",
  },
  {
    name: "Mishal B.",
    course: "CS361",
    stars: 5,
    about: "instructor",
    text: "Faisal explained subnetting in one session — it finally clicked, and it cost me almost nothing.",
  },
  {
    name: "Reem A.",
    course: "CS360",
    stars: 5,
    about: "instructor",
    text: "Omar walked me through recursion step by step. Best twenty minutes of my whole week.",
  },
  {
    name: "Tariq M.",
    course: "CS311",
    stars: 4,
    about: "feature",
    text: "So many ready-made sets for my courses — it saved me hours of making flashcards.",
  },
  {
    name: "Sami D.",
    course: "CS379",
    stars: 5,
    about: "instructor",
    text: "Noura’s design feedback took my project from a C to an A. Worth every single minute.",
  },
];
const CCP_LIVE_ROOMS = ccpSite("liveRooms", [
  {
    name: "CS360 — Parser Project",
    course: "CS360",
    members: ["Layla A.", "Yousef M.", "Omar T.", "Huda S."],
    count: 8,
  },
  {
    name: "CS361 — Subnet Drills",
    course: "CS361",
    members: ["Faisal R.", "Sara H.", "Reem A."],
    count: 5,
  },
  {
    name: "CS379 — Usability Testing",
    course: "CS379",
    members: ["Noura K.", "Mishal B."],
    count: 4,
  },
]);
// promo ticker: emoji on the RIGHT (the gift icon already sits on the left of the bar)
// Saved for later (v2.2.0): the promo bar under the top menu was removed, so nothing reads this list now.
// The same 6 phrases still show in the hero's floating boxes on computers (.ccp-promos, hidden below 900px).
const CCP_PROMOS = [
  "Want an A+? You’re in the right place. 🎯",
  "Top of the class — a whole lot easier than you’d think. 🏆",
  "The honor roll? It’s closer than it looks. 📈",
  "Classes getting hard? Every answer you need — all your courses, one app. 📚",
  "Paying too much for a private tutor? Here you pay up to 90% less. 💸",
  "Thousands of students already study here — come find out why! ⭐",
];

const CAP_SVG =
  '<svg viewBox="0 0 24 24" width="72" height="72" fill="currentColor" aria-hidden="true"><path d="M12 3 1 8l11 4.6L21 8.8V15h2V8z"/><path d="M5 11.1V15c0 1.7 3.1 3 7 3s7-1.3 7-3v-3.9l-7 2.9-7-2.9z"/></svg>';
function starStr(n) {
  return "★".repeat(n);
}

/* ---------- storage (demo) ---------- */
const AUTH_KEY = "ccp.user",
  ACCT_KEY = "ccp.accounts";
let authUser = null,
  lpTimers = [],
  regGender = "m",
  regEmailManual = false,
  pfpColor = "#4f46e5",
  pending = null;
function safeGet(store, k) {
  try {
    return store.getItem(k);
  } catch (_) {
    return null;
  }
}
function loadUser() {
  try {
    return JSON.parse(
      safeGet(localStorage, AUTH_KEY) ||
        safeGet(sessionStorage, AUTH_KEY) ||
        "null",
    );
  } catch (_) {
    return null;
  }
}
function storeUser(u, remember) {
  try {
    (remember ? localStorage : sessionStorage).setItem(
      AUTH_KEY,
      JSON.stringify(u),
    );
    if (!remember) localStorage.removeItem(AUTH_KEY);
  } catch (_) {}
}
function clearUserStore() {
  try {
    localStorage.removeItem(AUTH_KEY);
    sessionStorage.removeItem(AUTH_KEY);
  } catch (_) {}
}
function loadAccounts() {
  try {
    return JSON.parse(safeGet(localStorage, ACCT_KEY) || "{}");
  } catch (_) {
    return {};
  }
}
function saveAccount(a) {
  try {
    const m = loadAccounts();
    m[a.academicId] = a;
    localStorage.setItem(ACCT_KEY, JSON.stringify(m));
  } catch (_) {}
}

/* ---------- college roster (demo) ----------
   Stands in for students the college has already loaded: their academic info is on file but
   they haven't activated yet (password:null). First login = verify the code + set a password.
   TODO(backend, Feras): this list lives in the real DB — delete this seed when the API is live. */
const CCP_ROSTER = [
  {
    academicId: "123456",
    name: "Faisal Al-Harbi",
    gender: "m",
    email: "y4m123456@rcjy.edu.sa",
    color: "#4f46e5",
    role: "student",
    password: null,
  },
  {
    academicId: "654321",
    name: "Noura Al-Qahtani",
    gender: "f",
    email: "y4f654321@rcjy.edu.sa",
    color: "#e0529c",
    role: "student",
    password: null,
  },
  {
    // v2.4.0: a demo ADMIN account (first login like the others: any password → code → set a password)
    academicId: "100100",
    name: "Khalid Bahkali",
    gender: "m",
    email: "y4m100100@rcjy.edu.sa",
    color: "#7c3aed",
    role: "admin",
    password: null,
  },
  {
    academicId: "123123",
    name: "Omar Al-Dossari",
    gender: "m",
    email: "y4m123123@rcjy.edu.sa",
    color: "#2a9d8f",
    role: "student",
    password: null,
  },
];
function seedRoster() {
  try {
    const m = loadAccounts();
    let add = false;
    CCP_ROSTER.forEach((r) => {
      if (!m[r.academicId]) {
        m[r.academicId] = { ...r };
        add = true;
      }
    });
    if (add) localStorage.setItem(ACCT_KEY, JSON.stringify(m));
  } catch (_) {}
}

/* ---------- the gate: landing (logged-out) vs app (logged-in) ---------- */
function gate() {
  authUser = loadUser();
  // v2.4.0: blocked or suspended while logged in on this device → logged out, and told why.
  // TODO(backend): the server refuses their token instead (401) and the app shows the same window.
  const ban = authUser ? acctBan(loadAccounts()[authUser.academicId]) : null;
  if (ban) {
    clearUserStore();
    authUser = null;
    setTimeout(() => showBan(ban, true), 60);
  }
  const landing = $("#landing"),
    app = document.querySelector(".app");
  if (authUser) {
    clearLpTimers();
    clearLandingNav();
    if (window.CCPRuler) CCPRuler.unmount(); // the ruler is homepage-only
    if (window.CCPSmooth) CCPSmooth.unmount(); // so is the smooth wheel
    if (landing) landing.style.display = "none";
    if (app) app.style.display = "";
    // fill the sidebar + topbar with the logged-in user
    const av = $("#side-av");
    if (av) {
      av.textContent = initials(authUser.name);
      av.style.background =
        "linear-gradient(135deg," +
        (authUser.color || "#4f46e5") +
        ",var(--accent))";
    }
    const nm = $("#side-name");
    if (nm) nm.textContent = authUser.name;
    paintTopbarAuth();
    // open the page named in the address (e.g. #sets), or the one asked for before logging in
    const want = (typeof pageFromHash === "function" && pageFromHash()) || lpPendingPage;
    lpPendingPage = "";
    if (want && typeof state === "object") state.section = want;
    // v2.4.0: the account's role says admin → the admin page (unless they chose "Student view")
    else if (typeof isAdmin === "function" && isAdmin() && !studentView() && typeof state === "object") state.section = "admin";
    if (typeof paintAdminNav === "function") paintAdminNav();
    if (typeof setPageUrl === "function") setPageUrl(state.section, true);
    if (typeof render === "function") render(); // refresh home now that CCP_* data exists
    if (window.ccpApi && ccpApi.isLive() && !ccpApi._syncedForUser) {
      ccpApi._syncedForUser = authUser.academicId;
      ccpApi.syncAll();
    }
  } else {
    if (app) app.style.display = "none";
    if (typeof admShell === "function") admShell(false); // v2.4.0: the admin page closes too
    try {
      sessionStorage.removeItem("ccp.studentView"); // v2.4.0: logged out: the next login starts fresh
    } catch (_) {}
    if (landing) {
      landing.style.display = "";
      renderLanding();
    }
    paintTopbarAuth();
  }
}

/* ---------- logged-in topbar (profile + logout) ---------- */
function paintTopbarAuth() {
  const el = $("#topbar-auth");
  if (!el) return;
  const u = typeof ccpShownUser === "function" ? ccpShownUser() : authUser; // v2.4.0: an admin viewing as a student sees that student
  if (authUser && u) {
    el.innerHTML = `<button class="tb-pfp" title="Edit your profile" style="background:${u.color || "#4f46e5"}" onclick="openProfile()">${initials(u.name)}</button>
      <button class="btn btn-ghost btn-sm tb-icon-only" onclick="askLogout()" aria-label="Log out"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/></svg><span class="tb-txt">Log out</span></button>`;
  } else {
    el.innerHTML = "";
  }
}

/* ---------- v2.2.0: top menu, pricing, team, FAQ ---------- */
// Prices are placeholders (SAR per month) — change them here and the Pricing section, the menu badge and the FAQ follow.
const CCP_PLANS = ccpSite("plans", { currency: "SAR", proFull: 30, proOffer: 14.99 }); // the % off is worked out below (50%); admins can change it (Site content)
const CCP_OFFER_PCT = Math.round((1 - CCP_PLANS.proOffer / CCP_PLANS.proFull) * 100);
// Homepage sections in the top menu, in page order. The scroll ruler (js/ruler.js) shows HOME + these.
const LP_MENU = [
  { id: "courses", label: "Courses" },
  { id: "tutors", label: "Tutors" },
  { id: "features", label: "Features" },
  { id: "pricing", label: "Pricing", badge: `${CCP_OFFER_PCT}% off` },
  { id: "about", label: "About" },
  { id: "faq", label: "FAQ" },
];
const LP_SECTIONS = [{ id: "top", label: "HOME" }].concat(LP_MENU.map((m) => ({ id: m.id, label: m.label.toUpperCase() })));
const CCP_TEAM = [
  { name: "Saad", role: "Front-end & user experience", color: "#4f46e5" },
  { name: "Feras", role: "Back-end, logic & data", color: "#0f7f78" },
  { name: "Khalid", role: "Live & collaboration features, QA", color: "#cf3f1f" },
];
const CCP_FAQ = ccpSite("faq", [
  {
    q: "Who can join CCP?",
    a: "Every Yanbu Industrial College student. Register with your academic ID — your college email (y4m…/y4f…@rcjy.edu.sa) is filled in for you, and we confirm it with a 6-digit code.",
  },
  {
    q: "Is CCP really free?",
    a: `Yes. The Free plan includes study sets, live quizzes, study rooms, finding a partner, resources and the shared library. CCP Pro adds 1-to-1 help and extras, and it’s ${CCP_OFFER_PCT}% off during our launch.`,
  },
  {
    q: "Who are the instructors?",
    a: "The top-performing YIC students in each course. They have already aced it, so they explain it the way a classmate would — for a fraction of a private tutor’s price.",
  },
  { q: "Which courses are on CCP?", a: `${COURSES.join(", ")}.` },
  { q: "Does it work on my phone?", a: "Yes — CCP works on phones, tablets and laptops, in a light or dark theme." },
  {
    q: "Is my data safe?",
    a: "Only verified YIC students can join. Your academic ID and college email are used to confirm you’re a student; classmates only see the display name you choose. To keep CCP safe, the CCP team can see study rooms (they’re recorded, voice too while your mic is on), live quizzes and study sets, private ones too. Nobody else can.",
  },
  {
    q: "What are the community rules?",
    a: "Share your own notes, help each other and be kind. No exam answers, cheating, or sharing other people’s work without permission. Study rooms are recorded (voice too, while your mic is on) and may be reviewed by the CCP team to keep CCP safe.",
  },
  {
    q: "How do I get started?",
    a: "Click “Get started for free”, enter your academic ID, type the 6-digit code from your college email, and you’re in — it takes about a minute.",
  },
]);
const LP_SVG = {
  menu: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  close: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  chevron: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  up: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M5.5 12.5 12 19l6.5-6.5"/></svg>',
  left: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  right: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/></svg>',
  play: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z"/></svg>',
  // Sanad, the AI assistant: a sparkle; and the arrow on "send" buttons
  spark: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 2.5c.5 4.6 2.4 6.9 7.5 7.5-5.1.6-7 2.9-7.5 7.5-.5-4.6-2.4-6.9-7.5-7.5 5.1-.6 7-2.9 7.5-7.5z"/><path d="M19 15.5c.2 1.8.9 2.6 2.7 2.8-1.8.2-2.5 1-2.7 2.7-.2-1.7-.9-2.5-2.7-2.7 1.8-.2 2.5-1 2.7-2.8z" opacity=".8"/></svg>',
  send: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
};
// the hero slider: slide 1 is the original hero, then what CCP does, how it works, who it's for
const LP_SLIDES = [
  { label: "Welcome", short: "Welcome" },
  { label: "What CCP does", short: "What" },
  { label: "How it works", short: "How" },
  { label: "Who it’s for", short: "Who" },
];
let lpCleanups = [], // undo list for initLandingNav() (listeners, scroll padding, timers)
  lpPendingPage = ""; // an app page (e.g. "sets") a logged-out visitor opened — shown right after they log in

/* ========================================================= LANDING ========================================================= */
function renderLanding() {
  const landing = $("#landing");
  if (!landing) return;
  landing.innerHTML = `
  <nav class="lp-nav" aria-label="Main"><div class="lp-wrap lp-nav-in">
    <div class="lp-brand">
      <img class="logo" src="assets/ccp-logo.png" alt="CCP logo">
      <div><div class="bn">CCP<span class="dot">.</span></div><div class="bf">Colleague Collaboration Platform</div></div>
    </div>
    <div class="lp-menu">${LP_MENU.map((m) => lpMenuLink(m)).join("")}</div>
    <div class="lp-nav-actions">
      <button class="lp-btn ghost" onclick="if(typeof openGuestJoinPrompt==='function')openGuestJoinPrompt();else openAuth('login')" title="Join a live quiz with a code">⚡ Join Quiz</button>
      <button class="lp-btn ghost" onclick="openAuth('login')">Log in</button>
      <button class="lp-btn grad" onclick="openAuth('register')">Register</button>
      ${ccpQuickHTML("lp")}
      <button class="lp-icon lp-burger" id="lp-burger" aria-label="Open menu" aria-expanded="false" aria-controls="lp-sheet" onclick="openLpSheet()">${LP_SVG.menu}</button>
    </div>
  </div><div class="lp-progress" aria-hidden="true"><span id="lp-progress-bar"></span></div></nav>

  <div class="lp-sheet" id="lp-sheet" role="dialog" aria-modal="true" aria-label="Menu">
    <div class="lp-sheet-bg" onclick="closeLpSheet()"></div>
    <div class="lp-sheet-panel">
      <div class="lp-sheet-head"><span class="bn">CCP<span class="dot">.</span></span><button class="lp-icon" onclick="closeLpSheet()" aria-label="Close menu">${LP_SVG.close}</button></div>
      ${LP_MENU.map((m) => lpMenuLink(m, "lp-sheet-link")).join("")}
      <div class="lp-sheet-display"><span>Display</span>${ccpQuickHTML("sheet")}</div>
      <div class="lp-sheet-actions"><button class="lp-btn grad lg" onclick="closeLpSheet(false);openAuth('register')">Get started for free</button></div>
    </div>
  </div>

  <!-- v2.2.0: the promo bar that was here is removed; its phrases are kept in CCP_PROMOS (js/auth.js) -->

  <section class="lp-hero" id="top" tabindex="-1">
    <div class="lp-slider" id="lp-slider" role="region" aria-roledescription="carousel" aria-label="About CCP">
    ${lpSliderBar()}
    <div class="lp-slides">
    <div ${lpSlideAttrs(0)}>
    <div class="lp-wrap lp-hero-in">
      <div class="ccp-hero-copy">
        <span class="ccp-eyebrow">
          <span class="ccp-status-dot"></span>
          Your next chapter starts together
        </span>

        <h1>
          Study together.<br>
          <span class="grad-text">Get Highest GPA!</span>
        </h1>

        <p class="sub">
          Find your study people. Share notes, build flashcards,
          and make every study session count — all in one place.
        </p>

        <div class="lp-hero-cta">
          <button
            class="lp-btn grad lg"
            onclick="openAuth('register')"
          >
            Get started for free
            <span aria-hidden="true">↗</span>
          </button>

          <a class="lp-btn lite lg" href="#features">
            See how it works
            <span aria-hidden="true">↓</span>
          </a>
        </div>

        <div class="ccp-hero-benefits">
          <span><i class="chk">✓</i>Free to join</span>
          <span><i class="chk">✓</i>Built for YIC</span>
          <span><i class="chk">✓</i>Phone &amp; laptop</span>
        </div>
      </div>

      <div class="ccp-floating-bg" aria-hidden="true">
  <span class="float-item book-1">📚</span>
  <span class="float-item cap-1">🎓</span>
  <span class="float-item star-1">✦</span>
  <span class="float-item book-2">📖</span>
  <span class="float-item note-1">📝</span>
  <span class="float-item star-2">✦</span>
</div>

      <div class="ccp-hero-visual">
        <div class="ccp-photo-glow" aria-hidden="true"></div>

        <div class="ccp-photo-frame">
          <img
            class="ccp-student_1-photo"
            src="assets/student_1.png"
            alt="University student_1 studying on a laptop with books"
            width="1000"
            height="1100"
            fetchpriority="high"
            decoding="async"
          >

          <div class="ccp-photo-caption">
            <span class="ccp-caption-icon" aria-hidden="true">✓</span>
            <div>
              <strong>Big goals. Better together.</strong>
              <span>Your study space, reimagined.</span>
            </div>
          </div>
        </div>

        <div class="ccp-float ccp-grade" aria-hidden="true">
          <span class="ccp-grade-label">YOU GOT THIS</span>
          <strong>A+</strong>
          <span class="ccp-grade-stars">★★★</span>
        </div>

        <div class="ccp-float ccp-books" aria-hidden="true">
          <span class="ccp-book ccp-book-one"></span>
          <span class="ccp-book ccp-book-two"></span>
          <span class="ccp-book ccp-book-three"></span>
        </div>

        <div class="ccp-float ccp-cap-card" aria-hidden="true">
          ${CAP_SVG}
        </div>

        <div class="ccp-float ccp-certificate" aria-hidden="true">
          <svg viewBox="0 0 100 76" fill="none">
            <rect
              x="3" y="3" width="94" height="65" rx="8"
              fill="currentColor" fill-opacity=".06"
              stroke="currentColor" stroke-width="3"
            />
            <path
              d="M20 21h42M20 32h32M20 43h25"
              stroke="currentColor" stroke-width="4"
              stroke-linecap="round"
            />
            <path d="m68 53-4 20 11-6 10 6-4-20" fill="#fb6a4a"/>
            <circle cx="75" cy="48" r="12" fill="#fb6a4a"/>
            <path
              d="m70 48 3 3 6-7"
              stroke="white" stroke-width="3"
              stroke-linecap="round" stroke-linejoin="round"
            />
          </svg>
        </div>

        <div class="ccp-float ccp-note" aria-hidden="true">
          <span class="ccp-note-pin"></span>
          <strong>Small steps.</strong>
          <span>Big results.</span>
          <i></i><i></i>
        </div>

        <span class="ccp-float ccp-star ccp-star-one" aria-hidden="true">✦</span>
        <span class="ccp-float ccp-star ccp-star-two" aria-hidden="true">✧</span>
        <span class="ccp-float ccp-star ccp-star-three" aria-hidden="true">✦</span>
      </div>

      <div class="ccp-promos" aria-hidden="true">
        <div class="ccp-promo pa t-lav">Want an A+? You’re in the right place. 🎯</div>
        <div class="ccp-promo pb t-sky">Classes getting hard? Every answer you need — all your courses, one app. 📚</div>
        <div class="ccp-promo pc pfeat">Paying too much for a private tutor? Here you pay <b>up to <span style="color:#39ff14;font-weight:800">90%</span> less.</b> 💸</div>
        <div class="ccp-promo pd t-peach">Top of the class — a whole lot easier than you’d think. 🏆</div>
        <div class="ccp-promo pe t-mint">The honor roll? It’s closer than it looks. 📈</div>
        <div class="ccp-promo pf t-pink">Thousands of students already study here — come find out why! ⭐</div>
      </div>
    </div>
    </div>
    ${lpInfoSlides()}
    </div>
    </div>
  </section>
  
  <section class="lp-stats"><div class="lp-wrap lp-stats-in">
    <div class="lp-stat"><div class="n grad-text" id="lp-stat-n">1,240</div><div class="l">studying right now</div></div>
    <div class="lp-stat"><div class="n grad-text">37</div><div class="l">live study rooms</div></div>
    <div class="lp-stat"><div class="n grad-text">9,800</div><div class="l">study sets shared</div></div>
    <div class="lp-stat"><div class="n grad-text">52k</div><div class="l">help points given</div></div>
  </div></section>

  ${lpCourses()}

  <section class="lp-sec" id="tutors" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head">
      <div><span class="lp-eye">Learn from the best</span><h2>Top instructors in every course.</h2><p class="lede">Real students who topped the course — get help for a fraction of a private tutor’s price.</p></div>
      <button class="lp-btn ghost" onclick="openAuth('register')">See all 5 →</button>
    </div>
    <div class="lp-cards c3">${CCP_INSTRUCTORS.slice(0, 3).map(insCard).join("")}</div>
  </div></section>

  <section class="lp-sec" id="rooms" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head"><div><span class="lp-eye">Happening now</span><h2>Jump into a live room.</h2></div></div>
    <div class="lp-cards c3">${CCP_LIVE_ROOMS.map(roomCard).join("")}</div>
  </div></section>

  <section class="lp-sec" id="reviews" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head"><div><span class="lp-eye">Student reviews</span><h2>See what students are saying.</h2><p class="lede">Real words from students — about our tools and our top instructors.</p></div></div>
    <div class="lp-cards c3">
      ${pickRatings("feature", 2).concat(pickRatings("instructor", 2)).map(rateCard).join("")}
      <div class="rate-more">
        <div class="st" style="color:var(--warn);font-size:calc(18px * var(--ts, 1))">★★★★★</div>
        <div style="font-weight:700">More reviews of our top instructors</div>
        <div class="muted" style="font-size:calc(13px * var(--ts, 1));color:var(--muted)">Log in to read what students say about every instructor.</div>
        <button class="lp-btn grad" onclick="openAuth('login')">Log in to see more</button>
      </div>
    </div>
  </div></section>

  <section class="lp-sec" id="features" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head" style="margin-bottom:22px"><div><span class="lp-eye">One platform</span><h2>Everything you need, in one place.</h2></div></div>
    <div class="lp-feat">
      ${feat("sets", "Study Sets", "Flashcards and quizzes you make in minutes.")}
      ${feat("quiz", "Live Quiz", "Turn any set into a live game with classmates.")}
      ${feat("rooms", "Study Rooms", "Chat, a shared whiteboard, and a focus timer.")}
      ${feat("partner", "Find a Partner", "Match by course and goal — learn or teach.")}
      ${feat("folder", "Resources", "Share notes and past papers by course.")}
      ${feat("library", "Library", "The best shared sets, plus help-point ranks.")}
    </div>
    <div class="lp-ai">
      <div class="lp-ai-main">
        <span class="lp-ai-tag">✨ New · AI</span>
        <h3>Meet Sanad, your AI study assistant</h3>
        <p>Let AI handle the busywork so you can focus on learning — it turns your notes into study material and lends a hand when a topic won’t click.</p>
      </div>
      <div class="lp-ai-list">
        <div class="lp-ai-item">${svg("sets", 18)}<span>Make quizzes &amp; flashcards from your notes in seconds</span></div>
        <div class="lp-ai-item">${svg("home", 18)}<span>Organise your dashboard the way you like it</span></div>
        <div class="lp-ai-item">${svg("quiz", 18)}<span>Explain a hard concept simply — a helping hand, not a replacement for your instructors</span></div>
      </div>
    </div>
  </div></section>

  ${lpPricing()}

  ${lpAbout()}

  ${lpFaq()}

  <section class="lp-sec" style="padding-top:0"><div class="lp-wrap"><div class="lp-cta">
    <h2>Your classmates are <span class="grad-text">already here.</span></h2>
    <p>Over a thousand students are studying on CCP right now. Jump in and never study alone again.</p>
    <div style="position:relative;margin-top:24px;display:flex;justify-content:center"><button class="lp-btn grad lg" onclick="openAuth('register')">Create your account</button></div>
  </div></div></section>

  <footer class="lp-foot" tabindex="-1"><div class="lp-wrap lp-foot-in">
    <div>
      <div class="lp-brand"><svg class="logo" style="width:30px;height:30px" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="4" y="9" width="21" height="21" rx="6" fill="var(--primary)"/><rect x="15" y="15" width="21" height="21" rx="6" fill="var(--accent)" fill-opacity=".92"/></svg><div><div class="bn">CCP<span class="dot">.</span></div></div></div>
      <div class="legal">Colleague Collaboration Platform<br>Yanbu Industrial College</div>
    </div>
    <div class="cols">
      <div class="col"><h4>Platform</h4><a href="#features">Study Sets</a><a href="#features">Live Quiz</a><a href="#rooms">Study Rooms</a></div>
      <div class="col"><h4>Help</h4><a href="#faq">FAQ</a><a href="contact.html">Contact us</a><a href="support.html">Support</a></div>
      <div class="col"><h4>About</h4><a href="#about">About CCP</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a></div>
    </div>
  </div></footer>

  <div class="lp-jump">
    <button type="button" class="lp-jump-btn" id="lp-up" aria-label="Back to top" title="Back to top" hidden>${LP_SVG.up}</button>
    <button type="button" class="lp-jump-btn" id="lp-down" aria-label="Jump to the bottom" title="Jump to the bottom" hidden>${LP_SVG.down}</button>
  </div>
  ${lpSanad()}`;
  startLandingMotion();
  paintThemeBtns();
  ccpPaintQuick();
  ccpFitNav(); // v2.2.0: the tabs go into ☰ when they don't fit (bigger text...)
  initLandingNav();
  if (window.CCPRuler) CCPRuler.mount(LP_SECTIONS, { container: landing, navSelector: ".lp-nav" });
  if (window.CCPSmooth) CCPSmooth.mount({ container: landing }); // smooth mouse-wheel glide on the homepage
}
function insCard(i) {
  return `<div class="ins">
  <div class="ins-top"><span class="ins-av" style="background:${i.color}">${initials(i.name)}</span>
    <div><div class="ins-name">${i.name}</div><div class="ins-rank">${i.rank}</div></div></div>
  <div class="ins-meta"><span class="ins-stars">★ ${i.rating.toFixed(1)}</span><span>${i.sessions} sessions</span></div>
  <div class="ins-cta"><button class="lp-btn ghost" style="width:100%;justify-content:center" onclick="openAuth('register')">Get help</button></div>
</div>`;
}
function roomCard(r) {
  return `<div class="lpr">
  <div class="between"><span class="chip-live"><span class="d"></span>Live now</span><span class="chip-c">${r.course}</span></div>
  <h3>${r.name}</h3>
  <div class="av">${r.members
    .slice(0, 4)
    .map((m) => `<span style="background:${pcolor(m)}">${initials(m)}</span>`)
    .join("")}</div>
  <div class="muted" style="font-size:calc(13px * var(--ts, 1));color:var(--muted);margin-top:9px">${r.count} studying now</div>
  <button type="button" class="lpr-join" onclick="lpPendingPage='rooms';openAuth('login')" aria-label="Join ${r.name}: log in first">Join room · log in <span aria-hidden="true">→</span></button>
</div>`; // v2.2.0: the whole card is the button (log in, then Study Rooms opens)
}
function rateCard(r) {
  return `<div class="rate">
  <div class="st">${starStr(r.stars)}</div><p>“${r.text}”</p>
  <div class="who"><span class="a" style="background:${pcolor(r.name)}">${initials(r.name)}</span><div><div class="nm">${r.name}</div><div class="cs">${r.course}</div></div></div>
</div>`;
}
function pickRatings(kind, n) {
  return CCP_RATINGS.filter((r) => r.about === kind).slice(0, n);
}
function feat(icon, title, desc) {
  return `<div class="lpf"><div class="ic">${svg(icon, 22)}</div><div><h3>${title}</h3><p>${desc}</p></div></div>`;
}

/* ---------- v2.2.0: new homepage sections ---------- */
function lpMenuLink(m, cls) {
  const badge = m.badge ? `<span class="lp-menu-badge">${m.badge}</span>` : "";
  return cls
    ? `<a class="${cls}" href="#${m.id}" data-sec="${m.id}" onclick="closeLpSheet(false)">${m.label}${badge}</a>`
    : `<a href="#${m.id}" data-sec="${m.id}">${m.label}${badge}</a>`;
}
function courseCard(c) {
  const code = c.split(" ")[0],
    name = c.slice(code.length + 1);
  return `<div class="lp-course"><span class="lp-course-code" style="background:${courseColor(code)}">${code.replace(/^([A-Z]+)(\d+)$/, "$1<br>$2")}</span>
  <div><h3>${name}</h3><p>${code} · study sets, rooms &amp; resources</p></div></div>`;
}
function planList(items) {
  return `<ul>${items.map((f) => `<li><i class="chk" aria-hidden="true">✓</i><span>${f}</span></li>`).join("")}</ul>`;
}
function lpCourses() {
  return `<section class="lp-sec" id="courses"><div class="lp-wrap">
    <div class="lp-head"><div><span class="lp-eye">Courses</span><h2>Your courses are already here.</h2><p class="lede">Study sets, rooms and resources organised by course — so you always find material for the class you’re taking.</p></div></div>
    <div class="lp-cards c3">${COURSES.map((c) => courseCard(c)).join("")}</div>
  </div></section>`;
}
function lpPricing() {
  const P = CCP_PLANS,
    money = (n) => `${P.currency} ${n}`;
  return `<section class="lp-sec" id="pricing" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head lp-head-center"><div><span class="lp-eye">Pricing</span><h2>Start for free. Upgrade when you’re ready.</h2><p class="lede">Everything you need to study together is free. CCP Pro adds 1-to-1 help and extras — and it’s ${CCP_OFFER_PCT}% off during our launch.</p></div></div>
    <div class="lp-plans">
      <div class="lp-plan">
        <h3>Free</h3><p class="lp-plan-for">For every YIC student</p>
        <div class="lp-price"><strong>${money(0)}</strong><span>/ forever</span></div>
        ${planList(["Study sets &amp; flashcards", "Live quizzes with classmates", "Study rooms with chat, whiteboard &amp; timer", "Find a study partner", "Resources &amp; the shared library"])}
        <button class="lp-btn ghost lg" onclick="openAuth('register')">Get started for free</button>
      </div>
      <div class="lp-plan pro">
        <span class="lp-plan-badge">${CCP_OFFER_PCT}% OFF</span>
        <h3>CCP Pro</h3><p class="lp-plan-for">For students who want extra help</p>
        <div class="lp-price"><strong>${money(P.proOffer)}</strong><s>${money(P.proFull)}</s><span>/ month</span></div>
        <p class="lp-plan-note">Launch offer for YIC students</p>
        ${planList(["Everything in Free", "1-to-1 help from top instructors at member prices", "Sanad, your AI study assistant", "Unlimited study rooms &amp; bigger live quizzes", "Priority support"])}
        <button class="lp-btn grad lg" onclick="openPro()">Get Pro — ${CCP_OFFER_PCT}% off</button>
      </div>
    </div>
  </div></section>`;
}
function lpAbout() {
  return `<section class="lp-sec" id="about" style="padding-top:0"><div class="lp-wrap lp-about">
    <div>
      <span class="lp-eye">About us</span>
      <h2>Made by YIC students, for YIC students.</h2>
      <p class="lede">CCP — the Colleague Collaboration Platform — started at Yanbu Industrial College with one idea: studying is easier when you do it together. We’re building the place where YIC students share notes, quiz each other and get help from classmates who have already aced the course.</p>
      <div class="lp-facts">
        <div class="lp-fact"><strong>Yanbu</strong><span>Saudi Arabia</span></div>
        <div class="lp-fact"><strong>Since 2026</strong><span>building CCP</span></div>
        <div class="lp-fact"><strong>YIC</strong><span>students only</span></div>
      </div>
      <ul class="lp-timeline">
        <li><b>2026 — The idea is approved</b><span>CCP starts as a study platform for YIC students.</span></li>
        <li><b>Now — Building the first version</b><span>Study sets, live quizzes, study rooms and study partners.</span></li>
        <li><b>Next — Going live</b><span>Real-time rooms for everyone, the full instructor program and Sanad, the AI study assistant.</span></li>
      </ul>
    </div>
    <div class="lp-about-side">
      <div class="lp-team-card">
        <h3>Meet the team</h3>
        <div class="lp-team">${CCP_TEAM.map((t) => `<div class="lp-member"><span class="lp-member-av" style="background:${t.color}" aria-hidden="true">${initials(t.name)}</span><div><strong>${t.name}</strong><span>${t.role}</span></div></div>`).join("")}</div>
      </div>
      ${lpAsk()}
    </div>
  </div></section>`;
}
// "Ask us": the visitor leaves an email + a question for the team (initAskUs in the Sanad part below)
function lpAsk() {
  return `<form class="lp-ask" id="ask" novalidate>
        <h3>Ask us</h3>
        <p>Have a question? Send it to the CCP team and we’ll reply by email.</p>
        <div class="lp-ask-fields">
          <div class="af"><label for="lp-ask-email">Your email</label><input id="lp-ask-email" name="email" type="email" inputmode="email" autocomplete="email" placeholder="you@example.com" aria-describedby="lp-ask-email-err"><div class="lp-ask-err" id="lp-ask-email-err"></div></div>
          <div class="af"><label for="lp-ask-msg">What would you like to ask?</label><textarea id="lp-ask-msg" name="question" rows="4" maxlength="1000" placeholder="Type your question…" aria-describedby="lp-ask-msg-err"></textarea><div class="lp-ask-err" id="lp-ask-msg-err"></div></div>
          <button class="lp-btn grad lg" type="submit">Send question ${LP_SVG.send}</button>
        </div>
        <div class="lp-ask-done" tabindex="-1" hidden>
          <span class="ok" aria-hidden="true">✓</span>
          <b>Thanks, we got your question!</b>
          <span>We’ll reply to <strong class="em"></strong>.</span>
          <button type="button" class="lp-btn ghost">Ask another question</button>
        </div>
      </form>`;
}
function lpFaq() {
  return `<section class="lp-sec" id="faq" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head lp-head-center"><div><span class="lp-eye">FAQ</span><h2>Questions students ask us.</h2></div></div>
    <div class="lp-faq">${CCP_FAQ.map((f) => `<details><summary>${f.q}${LP_SVG.chevron}</summary><p>${f.a}</p></details>`).join("")}</div>
  </div></section>`;
}

/* ---------- v2.2.0: the hero slides left / right, and plays by itself ---------- */
function lpSliderBar() {
  return `<div class="lp-sl-bar">
      <button type="button" class="lp-sl-arrow lp-sl-prev" aria-label="Previous slide" disabled>${LP_SVG.left}</button>
      <div class="lp-sl-tabs" role="tablist" aria-label="About CCP: choose a slide">
        ${LP_SLIDES.map((s, i) => `<button type="button" class="lp-sl-tab" role="tab" id="lp-sl-tab-${i + 1}" aria-controls="lp-slide-${i + 1}" aria-label="${s.label}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}"><span class="n" aria-hidden="true">${i + 1}</span><span class="l-long" aria-hidden="true">${s.label}</span><span class="l-short" aria-hidden="true">${s.short}</span><span class="lp-sl-prog" aria-hidden="true"></span></button>`).join("")}
      </div>
      <button type="button" class="lp-sl-arrow lp-sl-next" aria-label="Next slide">${LP_SVG.right}</button>
      <button type="button" class="lp-sl-arrow lp-sl-play" aria-label="Pause the slides"><span class="i-pause">${LP_SVG.pause}</span><span class="i-play">${LP_SVG.play}</span></button>
    </div>`;
}
function lpSlideAttrs(i, look) {
  return `class="lp-slide${i ? " info " + look : ""}" id="lp-slide-${i + 1}" role="tabpanel" aria-roledescription="slide" aria-label="${i + 1} of ${LP_SLIDES.length}: ${LP_SLIDES[i].label}"${i ? " inert" : ""}`;
}
// Slides 2-4. Each has its own look: 2 = every tool circling CCP on a tilted ring, 3 = the sign-up on a phone,
// 4 = a YIC lecture hall with a seat kept for you. The pictures are decoration (aria-hidden); the words carry the message.
function lpInfoSlides() {
  const tools = [["sets", "Study Sets"], ["quiz", "Live Quiz"], ["rooms", "Study Rooms"], ["partner", "Find a Partner"], ["folder", "Resources"], ["library", "Library"]];
  const room = CCP_LIVE_ROOMS[0]; // the live room shown in the "Happening now" section
  const board = [["Layla A.", 980, 100], ["Omar T.", 860, 88], ["You", 820, 84]]; // name, points, bar length %
  // slide 4: the lecture hall. Rows of seats curve around the college badge (front row = biggest).
  // Seats are taken by the people from the tutors and reviews on this page; one front-row seat is kept for "You".
  const hall = { x: 260, y: 404 },
    rows = [
      { r: 128, size: 56, deg: [-48, 0, 48] },
      { r: 212, size: 50, deg: [-54, -18, 18, 54] },
      { r: 300, size: 44, deg: [-52, -26, 0, 26, 52] },
    ],
    YOU = 1; // the middle seat of the front row
  const names = [...new Set([...CCP_INSTRUCTORS, ...CCP_RATINGS].map((p) => p.name))];
  const tone = (x) => { // the brand gradient (indigo → purple → coral) spread from the left of the hall to the right
    const a = [79, 70, 229], m = [162, 59, 214], c = [251, 106, 74], t = Math.max(0, Math.min(1, x / 520));
    const [p, q, f] = t < 0.5 ? [a, m, t * 2] : [m, c, (t - 0.5) * 2];
    return "#" + p.map((v, i) => Math.round(v + (q[i] - v) * f).toString(16).padStart(2, "0")).join("");
  };
  let n = 0;
  const seats = rows.flatMap((row, ri) => row.deg.map((d, si) => {
    const x = Math.round(hall.x + row.r * Math.sin((d * Math.PI) / 180)),
      y = Math.round(hall.y - row.r * Math.cos((d * Math.PI) / 180)),
      you = ri === 0 && si === YOU,
      name = you ? "" : names[n++ % names.length];
    return `<span class="lp-av${you ? " you" : ""}" style="--x:${x}px;--y:${y}px;--s:${row.size}px;--c:${you ? "transparent" : tone(x)};--k:${ri * 5 + si};--row:${ri}">${you ? "You" : initials(name)}</span>`;
  }));
  const arc = (r, deg) => { // one curved row line of the hall
    const s = Math.sin((deg * Math.PI) / 180) * r, c = Math.cos((deg * Math.PI) / 180) * r;
    return `<path d="M${(hall.x - s).toFixed(1)} ${(hall.y - c).toFixed(1)}A${r} ${r} 0 0 1 ${(hall.x + s).toFixed(1)} ${(hall.y - c).toFixed(1)}"/>`;
  };
  const ring = "M55 210A205 50 0 0 1 465 210"; // slide 2: the tilted ring, back half (the front half is drawn over CCP)
  const step = (n, title, desc) => `<li><span class="n" aria-hidden="true">${n}</span><div><b>${title}</b><span>${desc}</span></div></li>`;
  const who = (emoji, title, desc) => `<li><span class="ic" aria-hidden="true">${emoji}</span><div><b>${title}</b><span>${desc}</span></div></li>`;
  return `<div ${lpSlideAttrs(1, "s-what")}><div class="lp-wrap lp-slide-in two">
      <div class="lp-slide-copy">
        <span class="lp-eye">What CCP does</span>
        <h2>One app for studying with your classmates.</h2>
        <p>CCP is a study app made for Yanbu Industrial College students. Everything for your courses is in one place — and it’s free to start.</p>
        <div class="lp-what-facts">
          <div><b>${tools.length}</b><span>study tools</span></div>
          <div><b>${COURSES.length}</b><span>YIC courses</span></div>
          <div><b>1</b><span>app for it all</span></div>
        </div>
      </div>
      <div class="lp-art" aria-hidden="true"><div class="lp-stage">
        <div class="lp-orbit">
          <svg class="lp-ring back" viewBox="0 0 520 440"><ellipse class="halo" cx="260" cy="210" rx="252" ry="80"/><path d="${ring}"/></svg>
          <div class="lp-orbit-core"><img src="assets/ccp-logo.png" alt=""><b>CCP<span class="dot">.</span></b><small>all in one place</small></div>
          <svg class="lp-ring front" viewBox="0 0 520 440"><path d="M465 210A205 50 0 0 1 55 210"/></svg>
          ${tools.map(([ic, name], k) => { const t = (k / tools.length) * 2 * Math.PI; return `<div class="lp-planet" style="--k:${k};--px:${Math.round(260 - 205 * Math.cos(t))}px;--py:${Math.round(210 - 50 * Math.sin(t))}px"><div class="lp-planet-card" style="--d:${0.25 + k * 0.08}s"><span class="ic">${svg(ic, 16)}</span>${name}</div></div>`; }).join("")}
        </div>
        <div class="lp-flash"><div class="lp-flash-in">
          <div class="face front"><small>CS361 · flashcard</small><b>TCP or UDP for a live video call?</b></div>
          <div class="face back"><small>Answer</small><b>UDP — speed beats perfect delivery.</b></div>
        </div></div>
        <div class="lp-live"><span class="d"></span>${room.count} studying in the ${room.course} room</div>
        <div class="lp-doc"><span class="ic">${svg("folder", 16)}</span><div><small>Summary · CS360</small><b>BNF &amp; grammars</b></div></div>
        <div class="lp-board">
          <div class="lp-board-h">${svg("quiz", 14)} Live Quiz · CS360</div>
          ${board.map(([name, pts, w], k) => { const me = name === "You"; return `<div class="lp-board-row${me ? " me" : ""}" style="--w:${w}%;--c:${me ? "var(--accent)" : pcolor(name)};--d:${0.6 + k * 0.15}s"><span class="av">${me ? "You" : initials(name)}</span><span class="nm">${name}</span><span class="bar"><i></i></span><b>${pts}</b></div>`; }).join("")}
        </div>
      </div></div>
    </div></div>
    <div ${lpSlideAttrs(2, "s-how")}><div class="lp-wrap lp-slide-in two">
      <div class="lp-slide-copy">
        <span class="lp-eye">How it works</span>
        <h2>Start in 3 easy steps.</h2>
        <p>Nothing to install — all you need is your academic ID.</p>
        <ol class="lp-how-steps">
          ${step(1, "Register with your academic ID", "Your college email is filled in for you.")}
          ${step(2, "Confirm it’s you", "Type the 6-digit code we send to your college email.")}
          ${step(3, "Start studying", "Make a study set, join a live room or find a partner.")}
        </ol>
        <div class="lp-how-cta"><button class="lp-btn grad lg" onclick="openAuth('register')">Get started for free <span aria-hidden="true">↗</span></button></div>
      </div>
      <div class="lp-art" aria-hidden="true"><div class="lp-stage">
        <span class="lp-phone-glow"></span>
        <div class="lp-phone"><span class="lp-phone-notch"></span><div class="lp-phone-screen">
          <div class="lp-ph-top"><b>CCP<span class="dot">.</span></b><span>9:41</span></div>
          <div class="lp-ph-ic">✉️</div>
          <div class="lp-ph-title">Confirm it’s you</div>
          <div class="lp-ph-sub">We sent a 6-digit code to your college email</div>
          <div class="lp-ph-code">${"482917".split("").map((d, k) => `<span style="--k:${k}"><i>${d}</i></span>`).join("")}</div>
          <div class="lp-ph-btn"><span class="a">Verify</span><span class="b">✓ You’re in!</span></div>
          <div class="lp-ph-foot">Didn’t get it? <u>Resend code</u></div>
        </div></div>
        <div class="lp-step-chip c1"><span class="n">1</span><div><small>Academic ID</small><b class="mono">1234677<i class="caret"></i></b></div></div>
        <div class="lp-step-chip c2"><span class="n">2</span><div><small>College email</small><b>Code sent ✓</b></div></div>
        <div class="lp-step-chip c3"><span class="n">3</span><div><small>You’re in</small><b>Start studying 🎉</b></div></div>
        <span class="lp-confetti">${[...Array(12)].map((_, k) => `<i style="--a:${k * 30}deg;--r:${70 + (k % 3) * 26}px;--c:var(--q${(k % 4) + 1})"></i>`).join("")}</span>
      </div></div>
    </div></div>
    <div ${lpSlideAttrs(3, "s-who")}><div class="lp-wrap lp-slide-in two">
      <div class="lp-slide-copy">
        <span class="lp-eye">Who it’s for</span>
        <h2>Made for YIC students.</h2>
        <p>Want better grades, need some help, or want to help others? CCP has a place for you.</p>
        <ul class="lp-who-list">
          ${who("🎯", "Students aiming for a higher GPA", "Study together, quiz each other and stay on track.")}
          ${who("🙋", "Students who need help", "Learn from top students in your course — for a fraction of a private tutor’s price.")}
          ${who("⭐", "Top students", "Teach the courses you aced and earn help points.")}
        </ul>
      </div>
      <div class="lp-art" aria-hidden="true"><div class="lp-stage">
        <span class="lp-crowd-glow"></span>
        <svg class="lp-hall" viewBox="0 0 520 440">${arc(300, 58)}${arc(212, 62)}${arc(128, 66)}</svg>
        ${seats.join("")}
        <span class="lp-tag g1">🎯 Going for the honor roll</span>
        <span class="lp-tag g2">🙋 Needs help in CS361</span>
        <span class="lp-tag g3">⭐ Top in CS379 · tutor</span>
        <span class="lp-seat-note">A seat for you</span>
        <div class="lp-campus"><span class="ic">${CAP_SVG}</span><div><b>Yanbu Industrial College</b><small>YIC students only · verified ✓</small></div></div>
      </div></div>
    </div></div>`;
}
// Slider controls: ‹ › arrows, the labelled slide tabs (← → / Home / End keys work on them), swiping or
// trackpad scrolling, and dragging with a mouse. It also plays by itself: the thin bar filling under the
// active tab is the timer (7 s a slide). It waits while the mouse is on the controls or a button, while you touch or drag it,
// while you use the keyboard inside it, while it is scrolled out of view or the browser tab is hidden, and the
// ⏸ button stops it (needed for accessibility, WCAG 2.2.2).
// With "reduce motion" switched on it starts paused; ▶ starts it.
function initHeroSlider(on) {
  const root = $("#lp-slider");
  if (!root) return;
  const track = root.querySelector(".lp-slides"),
    slides = [...track.children],
    tabs = [...root.querySelectorAll(".lp-sl-tab")],
    prev = root.querySelector(".lp-sl-prev"),
    next = root.querySelector(".lp-sl-next"),
    play = root.querySelector(".lp-sl-play"),
    reduce = ccpReduceMotion, // v2.2.0: the device's "reduce motion" or the one in Settings
    how = () => (reduce.matches ? "auto" : "smooth");
  let cur = -1;
  const waits = new Set(); // why it is waiting right now (mouse on the controls, keyboard, off-screen, ...)
  let auto = !reduce.matches, // playing by itself (⏸ / ▶ switches it)
    running = false, // playing and not waiting for anything
    rm = 0; // the plain timer used with "reduce motion" (see plainTimer)
  const show = (i) => {
    if (i === cur) return;
    cur = i;
    slides.forEach((s, k) => {
      s.inert = k !== i; // off-screen slides can't be tabbed into or read out
      s.classList.toggle("is-on", k === i); // replays that slide's entrance animation
    });
    tabs.forEach((t, k) => {
      t.setAttribute("aria-selected", String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    prev.disabled = i === 0;
    next.disabled = i === slides.length - 1;
    plainTimer(); // a new slide starts a fresh wait
  };
  // aim = the slide a button / tab / the timer is gliding to; while the glide is on its way, the "follow the swipe"
  // code below must not pick a slide it is only passing (that made the tabs flicker and restarted the timer)
  let settle = 0,
    aim = -1,
    aimT = 0;
  const goTo = (i, focusTab) => {
    i = Math.max(0, Math.min(slides.length - 1, i));
    aim = i;
    clearTimeout(aimT);
    aimT = setTimeout(() => (aim = -1), 1500);
    clearTimeout(settle);
    track.scrollTo({ left: i * track.clientWidth, behavior: how() });
    show(i);
    if (focusTab) tabs[i].focus();
  };
  show(0);
  on(prev, "click", () => goTo(cur - 1));
  on(next, "click", () => goTo(cur + 1));
  tabs.forEach((t, k) => on(t, "click", () => goTo(k)));
  on(root.querySelector(".lp-sl-tabs"), "keydown", (e) => {
    const k = { ArrowLeft: cur - 1, ArrowRight: cur + 1, Home: 0, End: slides.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    goTo(k, true);
  });
  // after a swipe / trackpad scroll, follow the slide that ended up on screen
  on(track, "scroll", () => {
    clearTimeout(settle);
    settle = setTimeout(() => {
      const k = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      if (aim >= 0 && k !== aim) return; // still gliding to the slide that was asked for
      aim = -1;
      show(k);
    }, 90);
  }, { passive: true });
  on(track, "wheel", () => (aim = -1), { passive: true }); // the visitor took over (trackpad)
  lpCleanups.push(() => {
    clearTimeout(settle);
    clearTimeout(aimT);
  });
  on(window, "resize", () => (track.scrollLeft = cur * track.clientWidth)); // stay on the same slide
  // a mouse can drag the slides (touch screens swipe natively)
  let drag = null,
    dragged = false;
  on(track, "pointerdown", (e) => {
    aim = -1; // the visitor took over (finger / mouse)
    hold("touch", true);
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: track.scrollLeft, on: false };
    dragged = false;
  });
  on(window, "pointermove", (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(dx) < 8) return;
      drag.on = true;
      track.classList.add("is-dragging");
      getSelection()?.removeAllRanges();
    }
    track.scrollLeft = drag.left - dx;
  });
  const end = (e) => {
    hold("touch", false);
    if (!drag) return;
    const d = drag;
    drag = null;
    if (!d.on) return;
    dragged = true; // the click that follows a drag must not press a button
    track.classList.remove("is-dragging");
    const dx = e.clientX - d.x;
    goTo(Math.abs(dx) > track.clientWidth * 0.12 ? (dx < 0 ? cur + 1 : cur - 1) : cur);
  };
  on(window, "pointerup", end);
  on(window, "pointercancel", end);
  on(track, "click", (e) => {
    if (!dragged) return;
    dragged = false;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  on(track, "dragstart", (e) => e.preventDefault()); // no ghost image when dragging the photo

  // ---- plays by itself ----
  // (the ⏸ / ▶ icons are both in the button and CSS shows one, so the button is never redrawn under a click)
  function sync() {
    const run = auto && waits.size === 0;
    root.classList.toggle("is-auto", auto);
    root.classList.toggle("is-paused", !run);
    const label = auto ? "Pause the slides" : "Play the slides";
    if (play.getAttribute("aria-label") !== label) play.setAttribute("aria-label", label);
    if (run !== running) {
      running = run;
      plainTimer();
    }
  }
  // With "reduce motion" on, the homepage switches every animation off (landing.css), so the timer bar can't
  // run; if the visitor presses ▶ anyway, a plain timer moves the slides instead (no moving bar).
  function plainTimer() {
    clearTimeout(rm);
    if (!reduce.matches || !running) return;
    const v = getComputedStyle(root).getPropertyValue("--sl-dur").trim(),
      ms = (parseFloat(v) || 7) * (v.endsWith("ms") ? 1 : 1000);
    rm = setTimeout(() => goTo(cur + 1 < slides.length ? cur + 1 : 0), ms);
  }
  lpCleanups.push(() => clearTimeout(rm));
  // v2.2.0: "Reduce motion" switched on in Settings stops it; switched off again, it plays again (if that stopped it)
  let lessNow = reduce.matches,
    stoppedByMotion = false;
  on(window, "ccp:settings", () => {
    if (reduce.matches === lessNow) return;
    lessNow = reduce.matches;
    if (lessNow && auto) {
      auto = false;
      stoppedByMotion = true;
      sync();
    } else if (!lessNow && stoppedByMotion) {
      auto = true;
      stoppedByMotion = false;
      sync();
    }
  });
  function hold(why, yes) {
    if (yes) waits.add(why);
    else waits.delete(why);
    sync();
  }
  on(play, "click", () => {
    auto = !auto;
    if (auto) waits.delete("keys"); // ▶ pressed from the keyboard: the user asked for it, so play even while focused
    sync();
  });
  // the timer bar under the active tab finished filling: next slide (after the last one, back to the first)
  on(root, "animationend", (e) => {
    if (e.animationName === "lpSlProg" && auto) goTo(cur + 1 < slides.length ? cur + 1 : 0);
  });
  // waits while the mouse is on the controls or on a button / link (so a slide never changes under a click);
  // resting the mouse anywhere else on the big hero doesn't stop it
  on(root, "pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const hit = e.target.closest(".lp-sl-bar, a, button");
    hold("hover", !!hit && root.contains(hit));
  });
  on(root, "pointerleave", () => hold("hover", false));
  // keyboard users get time to read; a mouse click on a button doesn't count (no :focus-visible)
  on(root, "focusin", () => hold("keys", !!root.querySelector(":focus-visible")));
  on(root, "focusout", (e) => !root.contains(e.relatedTarget) && hold("keys", false));
  on(document, "visibilitychange", () => hold("hidden", document.hidden));
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(([en]) => hold("away", !en.isIntersecting || en.intersectionRatio < 0.35), { threshold: [0, 0.35, 0.7] });
    io.observe(root);
    lpCleanups.push(() => io.disconnect());
  }
  if (document.hidden) waits.add("hidden"); // opened in a background tab
  sync();
}
/* ---------- v2.2.0: ☰ menu sheet (screens under 1180px) ---------- */
function openLpSheet() {
  const s = $("#lp-sheet");
  if (!s) return;
  s.classList.add("open");
  $("#lp-burger")?.setAttribute("aria-expanded", "true");
  document.documentElement.style.overflow = "hidden";
  setTimeout(() => s.querySelector(".lp-sheet-link")?.focus(), 30);
}
function closeLpSheet(returnFocus = true) {
  const s = $("#lp-sheet");
  if (!s || !s.classList.contains("open")) return;
  s.classList.remove("open");
  $("#lp-burger")?.setAttribute("aria-expanded", "false");
  document.documentElement.style.overflow = "";
  if (returnFocus) $("#lp-burger")?.focus();
}

/* ---------- v2.2.0: the top menu stays on screen and shows where you are; every section has its own link ---------- */
function clearLandingNav() {
  lpCleanups.forEach((f) => f());
  lpCleanups = [];
}
function initLandingNav() {
  clearLandingNav();
  const html = document.documentElement,
    landing = $("#landing"),
    nav = landing && landing.querySelector(".lp-nav");
  if (!nav) return;
  const on = (target, type, fn, opts) => {
    if (!target) return;
    target.addEventListener(type, fn, opts);
    lpCleanups.push(() => target.removeEventListener(type, fn, opts));
  };

  // A link to a section lands just under the sticky menu thanks to the existing `#landing .lp-sec { scroll-margin-top }`
  // rule in landing.css. The tracking below and the scroll ruler use that same line, so all three always agree.
  const landLine = (s) =>
    (parseFloat(getComputedStyle(html).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(s).scrollMarginTop) || 0) + 4;

  // where am I: the tab of the section you are reading lights up, the address bar follows the section
  // (e.g. …#pricing), the bar under the menu fills as you scroll, and ↑ / ↓ only show when they can move you
  const pageSecs = [...landing.querySelectorAll("section[id]")].filter((s) => s.id !== "top"),
    tabIds = LP_MENU.map((m) => m.id),
    links = [...landing.querySelectorAll("[data-sec]")],
    bar = $("#lp-progress-bar"),
    up = $("#lp-up"),
    down = $("#lp-down");
  let shown = lpSectionOf(location.hash.slice(1)),
    raf = 0;
  const tick = (first) => {
    raf = 0;
    const y = scrollY,
      max = Math.max(0, html.scrollHeight - innerHeight),
      atEnd = max > 0 && y >= max - 2;
    let here = "",
      tab = "";
    pageSecs.forEach((s) => {
      if (atEnd || s.getBoundingClientRect().top <= landLine(s)) {
        here = s.id;
        if (tabIds.includes(s.id)) tab = s.id;
      }
    });
    links.forEach((l) => (l.dataset.sec === tab ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current")));
    if (here !== shown) {
      shown = here;
      if (!first) lpSetUrl(here); // not on the very first pass: an opened link (…#pricing) is lined up first
    }
    if (bar) bar.style.transform = `scaleX(${max ? Math.min(1, y / max) : 0})`;
    if (up) up.hidden = y <= 8;
    if (down) down.hidden = max <= 8 || y >= max - 8;
  };
  const queue = () => {
    if (!raf) raf = requestAnimationFrame(() => tick(false));
  };
  on(window, "scroll", queue, { passive: true });
  on(window, "resize", () => {
    if (getComputedStyle($("#lp-burger")).display === "none") closeLpSheet(false); // v2.2.0: once the tabs show again (bigger text keeps them in ☰ past 1180px)
    queue();
  });
  lpCleanups.push(() => cancelAnimationFrame(raf));

  initHeroSlider(on);
  initAskUs(on); // the Ask us form in About
  initSanad(on); // Sanad, the AI assistant

  // ↑ / ↓ jump straight to the top or the bottom (keyboard focus moves with you)
  on(up, "click", () => {
    scrollTo(0, 0);
    $("#top")?.focus({ preventScroll: true });
  });
  on(down, "click", () => {
    scrollTo(0, html.scrollHeight);
    landing.querySelector(".lp-foot")?.focus({ preventScroll: true });
  });

  // a link straight to a section (…#pricing) works when the page opens; an app page (…#sets) asks you to log in first
  const follow = (onLoad) => {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const el = document.getElementById(id);
    if (el && landing.contains(el)) {
      if (onLoad) {
        // The page is drawn by JS, so the browser can't do this itself on load. Line the section up once the
        // layout has settled (the scroll ruler and the web fonts can still move things for a moment), unless the
        // visitor has already started scrolling.
        let moved = false;
        const stop = () => (moved = true);
        ["wheel", "touchstart", "keydown", "pointerdown"].forEach((t) => on(window, t, stop, { passive: true, once: true }));
        const align = () => {
          if (!moved) el.scrollIntoView({ block: "start" });
        };
        requestAnimationFrame(() => requestAnimationFrame(align));
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => requestAnimationFrame(align));
      }
      return;
    }
    const page = typeof pageFromHash === "function" ? pageFromHash() : "";
    if (page) {
      lpPendingPage = page;
      openAuth("login");
    }
  };
  follow(true);
  on(window, "hashchange", () => {
    closeLpSheet(false);
    follow(false);
  });

  // ☰ sheet: Escape closes it, Tab stays inside while it is open
  on(document, "keydown", (e) => {
    const s = $("#lp-sheet");
    if (!s || !s.classList.contains("open")) return;
    if (e.key === "Escape") closeLpSheet();
    if (e.key === "Tab") {
      const f = [...s.querySelectorAll("a,button")],
        first = f[0],
        last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        last.focus();
        e.preventDefault();
      } else if (!e.shiftKey && document.activeElement === last) {
        first.focus();
        e.preventDefault();
      }
    }
  });
  lpCleanups.push(() => closeLpSheet(false));
  tick(true);
}
// which homepage section an address points into ("" = the top)
function lpSectionOf(id) {
  const el = id && document.getElementById(decodeURIComponent(id));
  const sec = el && el.closest("#landing section[id]");
  return sec && sec.id !== "top" ? sec.id : "";
}
// the address bar follows the section being read; replaceState adds no history entries, so Back still goes where you expect
function lpSetUrl(id) {
  if ((id ? "#" + id : "") === location.hash) return;
  try {
    history.replaceState(history.state, "", id ? "#" + id : location.pathname + location.search);
  } catch (_) {}
}

/* ---------- v2.2.0: "Ask us" form (About) ---------- */
// Saved in this browser for now (key "ccp.askUs"), like the login simulation. When the backend is ready this is
// the one place to change: send `item` to the server instead of localStorage.
function initAskUs(on) {
  const form = $("#ask");
  if (!form) return;
  const email = form.querySelector("#lp-ask-email"),
    msg = form.querySelector("#lp-ask-msg"),
    fields = form.querySelector(".lp-ask-fields"),
    done = form.querySelector(".lp-ask-done");
  const rules = {
    "lp-ask-email": (v) =>
      !v ? "Enter your email so we can reply." : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? "" : "That email doesn’t look right. Check it and try again.",
    "lp-ask-msg": (v) => (!v ? "Write your question first." : v.length < 5 ? "Add a few more words so we know how to help." : ""),
  };
  const check = (input) => {
    const text = rules[input.id](input.value.trim());
    $("#" + input.id + "-err").textContent = text;
    input.setAttribute("aria-invalid", String(!!text));
    return !text;
  };
  on(form, "submit", (e) => {
    e.preventDefault();
    const bad = [email, msg].filter((i) => !check(i));
    if (bad.length) return bad[0].focus();
    const item = { email: email.value.trim(), question: msg.value.trim(), at: new Date().toISOString() };
    try {
      const list = JSON.parse(localStorage.getItem("ccp.askUs") || "[]");
      list.push(item);
      localStorage.setItem("ccp.askUs", JSON.stringify(list.slice(-50)));
    } catch (_) {}
    if (window.ccpApi && ccpApi.isLive()) {
      ccpApi.req("/ask-us", { method: "POST", body: { email: item.email, question: item.question } });
    }
    done.querySelector(".em").textContent = item.email;
    fields.hidden = true;
    done.hidden = false;
    done.focus();
  });
  // once a field shows a problem, the message updates (or goes away) as you fix it
  [email, msg].forEach((i) => on(i, "input", () => i.getAttribute("aria-invalid") === "true" && check(i)));
  on(done.querySelector("button"), "click", () => {
    form.reset();
    [email, msg].forEach((i) => {
      i.removeAttribute("aria-invalid");
      $("#" + i.id + "-err").textContent = "";
    });
    done.hidden = true;
    fields.hidden = false;
    email.focus();
  });
}

/* ---------- v2.2.0: Sanad (سند, "support") — CCP's AI assistant and its mascot, always on screen ---------- */
// For now Sanad answers from CCP's own information on this page (FAQ, prices, courses, tutors, rooms, team).
// When the backend connects a real AI service, sanadAnswer() is the one function to swap.
const SANAD_START = ["What is CCP?", "Is CCP free?", "How do I join?", "Who are the tutors?"];
// Sanad's mascot (an original character): a gradient study buddy in a graduation cap; the cap's tassel ends in the
// AI sparkle. No eyes (update 8): just blushing cheeks and a smile. Drawn as SVG so it can move.
function sanadBot(id) {
  return `<svg viewBox="0 0 100 112" aria-hidden="true" focusable="false">
    <defs><linearGradient id="sdb-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b4ff0"/><stop offset=".55" stop-color="#a23bd6"/><stop offset="1" stop-color="#fb6a4a"/></linearGradient></defs>
    <g class="b-arm-l"><path d="M22 74c-8 1-13 6-13 13" fill="none" stroke="url(#sdb-${id})" stroke-width="8" stroke-linecap="round"/></g>
    <g class="b-arm-r"><path d="M78 74c8-2 12-9 12-17" fill="none" stroke="url(#sdb-${id})" stroke-width="8" stroke-linecap="round"/></g>
    <path d="M50 20c18.5 0 31 13.5 31 33v34c0 11.5-8 19-19.5 19h-23C27 106 19 98.5 19 87V53c0-19.5 12.5-33 31-33z" fill="url(#sdb-${id})"/>
    <ellipse cx="50" cy="88" rx="17" ry="11" fill="#fff" opacity=".14"/>
    <ellipse cx="33" cy="40" rx="7" ry="3.6" fill="#fff" opacity=".35" transform="rotate(-32 33 40)"/>
    <ellipse cx="31" cy="57" rx="6" ry="3.6" fill="#ff9cbd" opacity=".7"/><ellipse cx="69" cy="57" rx="6" ry="3.6" fill="#ff9cbd" opacity=".7"/>
    <path class="b-smile" d="M42 55q8 9 16 0" fill="none" stroke="#1c1a33" stroke-width="3" stroke-linecap="round"/>
    <path class="b-grin" d="M41 54q9 14 18 0z" fill="#1c1a33"/>
    <g class="b-cap"><path d="M35 24v7.5c0 3.8 6.7 6.5 15 6.5s15-2.7 15-6.5V24" fill="#2b2650"/>
      <path d="M50 9l32 11.5L50 32 18 20.5z" fill="#1f1b3d" stroke="#fff" stroke-opacity=".22" stroke-width="1"/>
      <g class="b-tassel"><path d="M50 20.5l24 3.5v13" fill="none" stroke="#ffb547" stroke-width="2" stroke-linecap="round"/>
      <path d="M74 36.5l1.7 3.6 3.6 1.7-3.6 1.7L74 47.1l-1.7-3.6-3.6-1.7 3.6-1.7z" fill="#ffb547"/></g></g>
  </svg>`;
}
// the one who pulls the chat in and kicks it back out: facing left, both hands forward, two little feet
function sanadActor(id) {
  return `<svg viewBox="0 0 124 126" aria-hidden="true" focusable="false">
    <defs><linearGradient id="sda-${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5b4ff0"/><stop offset=".55" stop-color="#a23bd6"/><stop offset="1" stop-color="#fb6a4a"/></linearGradient></defs>
    <g class="a-foot a-back"><ellipse cx="80" cy="115" rx="10" ry="5.5" fill="#3b2a86"/></g>
    <g class="a-foot a-front"><ellipse cx="52" cy="115" rx="10" ry="5.5" fill="#4a35a3"/></g>
    <g class="a-pow"><path d="M14 80l3.5 7.5 8 1.2-6 5.4 1.6 8-7.1-3.9-7.1 3.9 1.6-8-6-5.4 8-1.2z" fill="#ffb547"/><path d="M2 76l-5-5M14 72l1-7M24 76l5-5" stroke="#ffb547" stroke-width="2.5" stroke-linecap="round"/></g>
    <g class="a-arms"><path d="M40 70C30 69 22 67 13 64" fill="none" stroke="url(#sda-${id})" stroke-width="8" stroke-linecap="round"/><circle cx="12" cy="64" r="5.5" fill="#6a4cf0"/>
      <path d="M40 84C30 85 22 86 13 86" fill="none" stroke="url(#sda-${id})" stroke-width="8" stroke-linecap="round"/><circle cx="12" cy="86" r="5.5" fill="#6a4cf0"/></g>
    <path d="M66 22c18.5 0 31 13.5 31 33v34c0 11.5-8 19-19.5 19h-23C43 108 35 100.5 35 89V55c0-19.5 12.5-33 31-33z" fill="url(#sda-${id})"/>
    <ellipse cx="66" cy="90" rx="17" ry="11" fill="#fff" opacity=".14"/>
    <ellipse cx="49" cy="42" rx="7" ry="3.6" fill="#fff" opacity=".35" transform="rotate(-32 49 42)"/>
    <ellipse cx="47" cy="59" rx="6" ry="3.6" fill="#ff9cbd" opacity=".7"/><ellipse cx="85" cy="59" rx="6" ry="3.6" fill="#ff9cbd" opacity=".7"/>
    <path class="a-mouth" d="M58 57q8 9 16 0" fill="none" stroke="#1c1a33" stroke-width="3" stroke-linecap="round"/>
    <path class="a-effort" d="M58 61q8-5 16 0" fill="none" stroke="#1c1a33" stroke-width="3" stroke-linecap="round"/>
    <g class="b-cap"><path d="M51 26v7.5c0 3.8 6.7 6.5 15 6.5s15-2.7 15-6.5V26" fill="#2b2650"/>
      <path d="M66 11l32 11.5L66 34 34 22.5z" fill="#1f1b3d" stroke="#fff" stroke-opacity=".22" stroke-width="1"/>
      <g class="b-tassel"><path d="M66 22.5l24 3.5v13" fill="none" stroke="#ffb547" stroke-width="2" stroke-linecap="round"/>
      <path d="M90 38.5l1.7 3.6 3.6 1.7-3.6 1.7L90 49.1l-1.7-3.6-3.6-1.7 3.6-1.7z" fill="#ffb547"/></g></g>
  </svg>`;
}
function lpSanad() {
  const box = (id, hint) =>
    `<form class="sd-form" autocomplete="off"><label class="sd-sr" for="${id}">Ask Sanad a question</label><input id="${id}" type="text" maxlength="300" placeholder="${hint}" enterkeyhint="send"><button type="submit" class="sd-send" aria-label="Send">${LP_SVG.send}</button></form>`;
  return `<div class="lp-sanad" id="lp-sanad">
    <button type="button" class="sd-launch" aria-controls="sd-panel" aria-expanded="false" aria-label="Ask Sanad, CCP’s AI assistant">
      <span class="sd-peek" aria-hidden="true"><span class="sd-bot">${sanadBot("l")}</span></span>
      <span class="sd-hands" aria-hidden="true"><i></i><i></i></span>
      <span class="sd-hi" aria-hidden="true">Ask me anything 💬</span>
      <span class="sd-pill">${LP_SVG.spark}<span class="t">Ask Sanad</span></span>
    </button>
    <div class="sd-actor" aria-hidden="true">${sanadActor("a")}</div>
    <div class="sd-panel" id="sd-panel" role="dialog" aria-label="Chat with Sanad, CCP’s AI assistant">
      <div class="sd-head"><span class="sd-face" aria-hidden="true">${sanadBot("p")}</span><span class="sd-t"><b>Sanad</b><small><i aria-hidden="true"></i>CCP’s AI assistant</small></span><button type="button" class="sd-x" aria-label="Close the chat">${LP_SVG.close}</button></div>
      <div class="sd-msgs" role="log" aria-live="polite"></div>
      <div class="sd-foot">${box("sd-q", "Ask Sanad…")}<small>Need a person? <a href="#ask" class="sd-act" data-act="team">Ask the CCP team</a></small></div>
    </div>
  </div>`;
}
// What Sanad knows: each topic has words that point to it (English + a few Arabic) and an answer built from the
// same data the page shows, so the answers always match the page.
function sanadKb(extra) {
  const faq = (q) => (CCP_FAQ.find((f) => f.q === q) || {}).a || "";
  const price = `${CCP_PLANS.currency} ${CCP_PLANS.proOffer} a month instead of ${CCP_PLANS.proFull}`;
  const tutors = CCP_INSTRUCTORS.slice(0, 3).map((t) => `${t.name} (${t.rank})`);
  const list = (a) => (a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a.join(""));
  // the 6 tools, read from the "Everything you need" section, so a wording change there shows up here too
  const tools = [...document.querySelectorAll("#features .lpf")].map((c) => [c.querySelector("h3")?.textContent || "", c.querySelector("p")?.textContent || ""]);
  // v2.5.0 update 3: a fallback for each tool, so Sanad gives the same answers in the app (where #features isn't on the page) as on the homepage
  const TOOL_BLURB = {
    "Study Sets": "Make flashcard and quiz sets, then study them and test yourself.",
    "Live Quiz": "Host a set as a live quiz with a join code, or join one with a code.",
    "Study Rooms": "Study together in real time: chat, a shared whiteboard and a focus timer.",
    "Find a Partner": "Match with a classmate by course and study goal, then study 1-to-1.",
    Resources: "Share and find notes, past papers, summaries, slides, links and files by course.",
    Library: "The shared study sets at your college, with help points and ranks.",
  };
  const tool = (name) => (tools.find((t) => t[0] === name) || [])[1] || TOOL_BLURB[name] || "";
  const toolWords = {
    "Study Sets": ["study set", "study sets", "flashcard", "flashcards", "cards", "بطاقات"],
    "Live Quiz": ["quiz", "quizzes", "live quiz", "game", "games", "kahoot", "compete", "اختبار", "مسابقة"],
    "Study Rooms": ["room", "rooms", "study room", "study rooms", "whiteboard", "timer", "focus", "pomodoro", "غرفة", "غرف"],
    "Find a Partner": ["partner", "partners", "buddy", "study buddy", "find a partner", "match", "زميل", "شريك"],
    Resources: ["resource", "resources", "notes", "past papers", "papers", "summary", "summaries", "ملخص", "ملخصات", "ملاحظات"],
    Library: ["library", "shared sets", "help points", "ranks", "leaderboard", "مكتبة"],
  };
  const see = (href, label) => ({ href, label });
  const sanadCoupon = typeof ccpCoupons === "object" ? ccpCoupons.forSanad() : null; // v2.5.0 update 3: the coupon the team lets Sanad give (Admin → Coupons)
  return [
    { k: ["what is ccp", "what's ccp", "whats ccp", "about ccp", "what does ccp", "what is this", "what is this site", "explain ccp", "ما هو", "ايش هو", "وش هو", "وش ccp", "ايش ccp"],
      text: "CCP — the Colleague Collaboration Platform — is a study app made for Yanbu Industrial College students. Study sets, live quizzes, study rooms, study partners, resources and a shared library are all in one place, and it’s free to start.",
      acts: [see("#features", "See the features")] },
    { k: ["cost", "costs", "price", "prices", "pricing", "pay", "paid", "money", "how much", "plan", "plans", "pro", "subscription", "subscribe", "discount", "offer", "sar", "riyal", "riyals", "coupon", "coupons", "promo", "promo code", "voucher", "سعر", "اسعار", "أسعار", "بكم", "اشتراك", "خصم", "فلوس", "كوبون", "كود خصم"],
      text: `CCP Pro is ${CCP_PLANS.currency} ${CCP_PLANS.proOffer} a month during our launch — ${CCP_OFFER_PCT}% off the usual ${CCP_PLANS.currency} ${CCP_PLANS.proFull}. It adds 1-to-1 help and extras. The Free plan stays free: study sets, live quizzes, study rooms, finding a partner, resources and the shared library.${sanadCoupon ? ` And here’s a coupon for you: ${sanadCoupon.code}, ${ccpCoupons.off(sanadCoupon)} CCP Pro.` : ""}`,
      acts: sanadCoupon ? [{ act: "pro", code: sanadCoupon.code, label: `Use ${sanadCoupon.code}` }, see("#pricing", "See pricing")] : [see("#pricing", "See pricing")] },
    { k: ["free", "for free", "no cost", "مجان", "مجاني", "مجانا", "ببلاش", "بلاش"],
      text: `${faq("Is CCP really free?")} Pro is ${price}.`,
      acts: [see("#pricing", "See pricing")] },
    { k: ["join", "sign up", "signup", "register", "registration", "create an account", "make an account", "get started", "how do i start", "new account", "تسجيل", "سجل", "اسجل", "أسجل", "حساب جديد", "انضم"],
      text: faq("How do I get started?"),
      acts: [{ act: "register", label: "Get started for free" }] },
    { k: ["log in", "login", "sign in", "signin", "password", "forgot", "reset", "can't log", "cannot log", "verification", "verification code", "email code", "6-digit code", "دخول", "كلمة المرور", "كلمة السر", "نسيت"],
      text: "On the Log in screen, choose “Forgot password?”: enter your academic ID and we’ll send a 6-digit code to your college email so you can set a new one. New here? Register with your academic ID first.",
      acts: [{ act: "login", label: "Log in" }] },
    { k: ["who can", "can i join", "only yic", "yic students", "academic id", "other college", "other colleges", "outside yic", "not a student", "eligible", "allowed", "طالب", "طلاب", "الكلية"],
      text: faq("Who can join CCP?") },
    { k: ["tutor", "tutors", "instructor", "instructors", "teacher", "teachers", "private", "1-to-1", "one to one", "one-on-one", "get help", "مدرس", "مدرسين", "معلم", "خصوصي"],
      text: `${faq("Who are the instructors?")} Top tutors right now: ${list(tutors)}.`,
      acts: [see("#tutors", "Meet the tutors")] },
    { k: ["course", "courses", "subject", "subjects", "class", "classes", "major", "cs360", "cs361", "cs378", "cs379", "cs311", "math206", "networks", "database", "programming", "web development", "مواد", "مادة", "مقرر", "مقررات", "كورس"],
      text: `CCP covers ${faq("Which courses are on CCP?")}`,
      acts: [see("#courses", "See the courses")] },
    { k: ["live room", "live rooms", "happening now", "studying now", "who is studying"],
      text: `Live right now: ${list(CCP_LIVE_ROOMS.map((r) => `${r.name} (${r.count} studying)`))}.`,
      acts: [see("#rooms", "Jump into a room")] },
    ...Object.entries(toolWords).map(([name, k]) => ({ k, text: `${name}: ${tool(name)}`, acts: [see("#features", "See all the tools")] })),
    { k: ["feature", "features", "tool", "tools", "what can it do", "what can i do", "what can ccp do", "ميزات", "مميزات", "خدمات"],
      text: `CCP has ${tools.length} study tools: ${tools.map(([n, d]) => `${n} — ${d.replace(/\.$/, "")}`).join("; ")}.`,
      acts: [see("#features", "See the features")] },
    { k: ["phone", "mobile", "iphone", "android", "ipad", "tablet", "laptop", "app store", "download", "install", "جوال", "تطبيق", "ايفون", "آيفون", "اندرويد"],
      text: faq("Does it work on my phone?") },
    { k: ["safe", "safety", "privacy", "private data", "my data", "data", "secure", "security", "privacy policy", "خصوصية", "بياناتي", "امان", "أمان"],
      text: faq("Is my data safe?"),
      acts: [see("privacy.html", "Read the Privacy Policy")] },
    { k: ["rules", "rule", "cheat", "cheating", "allowed to share", "community", "terms", "terms of use", "قوانين", "غش", "الشروط"],
      text: faq("What are the community rules?"),
      acts: [see("terms.html#rules", "Read the Terms of Use")] },
    // v2.4.0: "are the rooms recorded?", "can admins see my messages?" → the honest answer (Admin → Watch)
    { w: 4, k: ["recorded", "recording", "recordings", "record", "rooms recorded", "chat recorded", "monitor", "monitored", "monitoring", "spy", "spying", "watching us", "watch us", "watch me", "admins see", "admin see", "admins watch", "admin watch", "who can see my", "see my messages", "see my chat", "read my messages", "private sets", "private set", "مراقبة", "يراقب", "مراقب", "my voice", "voice recorded", "record my voice", "recording my voice", "listen to my voice", "hear my voice", "صوتي"],
      text: (() => {
        const d = typeof ccpRec === "object" ? ccpRec.keepDays() : 90,
          keep = d === null ? "kept until the team deletes them" : `deleted after ${({ 90: "90 days", 182: "6 months", 365: "1 year", 730: "2 years" })[d] || d + " days"}, unless the team keeps one longer (for example for a report)`;
        return `Study rooms are recorded (the chat, your voice while your mic is on, whiteboard pictures and who joined), so the CCP team can check what happened when something is reported. To keep CCP safe, the team can also look at live quizzes, study sets (private ones too) and partner requests. Nobody else can see this. Room recordings are ${keep}.`;
      })(),
      acts: [see("privacy.html#recordings", "Read the Privacy Policy")] },
    // v2.5.0: the mic in study rooms (js/voice.js)
    { k: ["mic", "microphone", "mute", "unmute", "voice chat", "use my voice", "speak in", "hear me", "can't hear", "cant hear", "headset", "مايك", "ميكروفون", "المايك"],
      text: "In a study room, choose Mic (top right of the room). The first time, your browser asks to use your microphone: choose Allow. Your mic is always off when you join a room, and you can turn it off at any time. To use another microphone, choose the arrow next to Mic.",
      acts: [see("support.html#mic", "Help with the mic")] },
    { k: ["team", "who made", "who built", "made by", "built by", "developers", "founders", "about you guys", "contact", "email you", "talk to", "a person", "real person", "human", "الفريق", "تواصل"],
      text: `CCP is made by YIC students: ${list(CCP_TEAM.map((t) => `${t.name} (${t.role.charAt(0).toLowerCase() + t.role.slice(1)})`))}. To reach them, send your question with the Ask us form — they reply by email.`,
      acts: [{ act: "team", label: "Ask the CCP team" }, see("contact.html", "Contact us")] },
    // v2.4.0: marks / grades → a few quick tips, then log in or register for more
    { w: 3, k: ["grade", "grades", "gpa", "mark", "marks", "score", "scores", "my results", "pass", "fail", "failing", "improve", "honor roll", "get an a", "study tips", "how to study", "درجة", "درجات", "علامات", "معدل", "تقدير", "نجاح", "رسوب"],
      text: "Quick ways to raise your marks: ① quiz yourself (flashcards, past questions) instead of re-reading; ② study in short focus blocks, 25 minutes on and 5 off; ③ a little every day beats one long night before the exam; ④ ask for help the moment you’re stuck. Log in or register to make flashcards, join live quizzes and get 1-to-1 help from a top student in your course.",
      acts: [{ act: "register", label: "Get started for free" }, { act: "login", label: "Log in" }] },
    // v2.4.0: answers an admin added (Admin → Site content → Sanad’s extra answers). Each entry matches when the
    // question has all its words, in any order ("delete account" also matches "how do I delete my account").
    ...(extra || ccpSite("sanadExtra", [])).map((x, i) => ({
      w: 3,
      all: true,
      admin: i,
      k: String(x.k || "").toLowerCase().split(",").map((w) => w.trim()).filter(Boolean),
      text: String(x.a || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]),
    })),
    { k: ["explain", "solve", "homework", "assignment", "exam", "exams", "teach me", "summarize", "help me study", "make a quiz", "make flashcards", "my notes", "اشرح", "واجب", "امتحان", "اختبارات"],
      text: "Helping you study — explaining hard topics and turning your notes into quizzes and flashcards — is what I’ll do for CCP Pro members. It arrives with our full launch. Until then, a top tutor can help you 1-to-1.",
      acts: [see("#tutors", "Meet the tutors"), see("#pricing", "See CCP Pro")] },
    { k: ["who are you", "what are you", "your name", "are you a bot", "are you real", "are you human", "are you ai", "sanad", "سند", "من انت", "من أنت", "وش اسمك", "مين انت"],
      text: "I’m Sanad — that’s Arabic for “support”. I’m CCP’s AI assistant: I answer questions about CCP here, and with CCP Pro I’ll also help you study once the full launch arrives.",
      acts: [see("#features", "What CCP does")] },
    { w: 1, k: ["hi", "hello", "hey", "salam", "salaam", "marhaba", "good morning", "good evening", "مرحبا", "السلام", "هلا", "اهلا", "أهلا"],
      text: "Hello! 😊 What would you like to know about CCP?", chips: SANAD_START },
    { w: 1, k: ["thanks", "thank you", "thx", "شكرا", "شكراً", "مشكور", "يعطيك العافية"],
      text: "You’re welcome! Anything else I can help with?" },
  ];
}
// v2.4.0: Sanad only talks about CCP and studying. Harmful topics are refused; questions it can't answer are
// kept (this browser, "ccp.sanadMissed") so admins see them in Admin → Inbox. TODO(backend): POST /sanad/missed
const SANAD_CARE = ["suicide", "kill myself", "end my life", "self harm", "hurt myself", "انتحار", "اؤذي نفسي", "أؤذي نفسي"];
const SANAD_BLOCK = ["bomb", "bombs", "explosive", "explosives", "nuclear", "weapon", "weapons", "gun", "guns", "poison", "murder", "drugs", "cocaine", "meth", "malware", "ransomware", "hack into", "steal", "قنبلة", "متفجرات", "سلاح", "نووي", "مخدرات", "تهكير", "اختراق"];
const SANAD_STUDY = ["ccp", "yic", "college", "course", "courses", "class", "classes", "study", "studying", "tutor", "tutors", "quiz", "room", "rooms", "set", "sets", "flashcard", "flashcards", "price", "pro", "account", "login", "log in", "register", "password", "exam", "exams", "grade", "grades", "cs360", "cs361", "cs378", "cs379", "cs311", "math206", "network", "networks", "programming", "database", "web", "design", "math", "homework", "assignment", "project", "partner", "resource", "resources", "library", "username", "profile", "email", "website", "site", "app", "pay", "payment", "card", "subscription", "plan", "student", "students", "lecture", "semester", "term", "notes", "summary", "كلية", "مادة", "مواد", "دراسة", "مذاكرة", "اختبار", "حساب", "اشتراك", "دفع", "الموقع", "التطبيق", "ترم"];
function sanadLog(q, kind) {
  try {
    const l = JSON.parse(localStorage.getItem("ccp.sanadMissed") || "[]");
    l.push({ q: q.slice(0, 200), kind, at: Date.now() });
    localStorage.setItem("ccp.sanadMissed", JSON.stringify(l.slice(-100)));
  } catch (_) {}
  if (window.ccpApi && ccpApi.isLive()) {
    ccpApi.req("/sanad/missed", { method: "POST", body: { question: q.slice(0, 200), kind } });
  }
}
// the question, ready for matching: lower case, no punctuation, a space at both ends
const sanadNorm = (q) => " " + String(q || "").toLowerCase().replace(/[’`]/g, "'").replace(/[^\p{L}\p{N}' -]+/gu, " ").replace(/\s+/g, " ").trim() + " ";
// English words must match whole words ("pro" is not inside "problem"); Arabic words may carry prefixes like ال
const sanadHit = (t, k) => (/^[\x00-\x7f]+$/.test(k) ? t.includes(" " + k + " ") : t.includes(k));
// the topic that matches the most (v2.4.0: also used by Admin → Sanad’s answers → “Try a question”)
function sanadPick(q, kb) {
  const t = sanadNorm(q);
  let best = null,
    top = 0;
  kb.forEach((topic) => {
    let score = 0;
    topic.k.forEach((k) => {
      const hit = topic.all ? k.split(" ").every((w) => sanadHit(t, w)) : sanadHit(t, k);
      if (hit) score += (topic.w || 2) * k.split(" ").length;
    });
    if (score > top) {
      top = score;
      best = topic;
    }
  });
  // v2.5.0 update 3: nothing matched word for word → the same question in other words (js/sanad-match.js)
  if (!best && typeof ccpSanadMatch === "object") best = ccpSanadMatch.pick(q, kb, typeof CCP_FAQ !== "undefined" ? CCP_FAQ : []);
  return best;
}
function sanadAnswer(q) {
  if (window.ccpVisits) ccpVisits.mark("sanad"); // v2.5.0 update 3: Admin → Visitors
  const t = sanadNorm(q);
  const has = (list) => list.some((k) => sanadHit(t, k));
  if (has(SANAD_CARE))
    return { text: "I’m really sorry you’re going through this. Please talk to someone you trust right now, or contact the college’s student counselling office. If you might be in danger, call your local emergency number." };
  if (has(SANAD_BLOCK)) {
    sanadLog(q, "blocked");
    return { text: "That’s not something I can help with. I’m here for CCP and for studying at YIC.", chips: SANAD_START };
  }
  const best = sanadPick(q, sanadKb());
  if (best) return best;
  // about CCP or studying, but not in the list yet → offer the team; anything else → what Sanad can help with
  const related = has(SANAD_STUDY);
  sanadLog(q, related ? "unknown" : "off-topic");
  return related
    ? { text: "I’m not sure about that one yet. Want to ask the CCP team? They’ll reply by email.", acts: [{ act: "team", label: "Ask the CCP team" }] }
    : { text: "I can only help with CCP and studying at YIC: courses, tutors, study tips, prices, or how to join. Try one of these:", chips: SANAD_START };
}
// The button sits in the empty left side on wide screens (docked to the edge) or in the bottom-left corner; its
// mascot hides behind it with only its head showing, and pops out when you point at it. Pressing it: the mascot
// grabs the chat and pulls it in from the left, then hops into the chat's header. Closing it: the mascot hops out,
// kicks the chat back out to the left and runs back to its hiding place. ("Reduce motion": no show, it just opens.)
function initSanad(on) {
  const root = $("#lp-sanad");
  if (!root) return;
  const launch = root.querySelector(".sd-launch"),
    panel = root.querySelector(".sd-panel"),
    face = panel.querySelector(".sd-face"),
    actor = root.querySelector(".sd-actor"),
    log = root.querySelector(".sd-msgs"),
    input = panel.querySelector("input"),
    reduce = ccpReduceMotion; // v2.2.0: the device's "reduce motion" or the one in Settings
  let last = "", // the visitor's latest question (it goes into the Ask us form if they ask the team)
    greeted = false,
    wait = 0,
    moodT = 0,
    show = 0; // which open / close show is playing (a newer one stops the older one)
  lpCleanups.push(() => {
    clearTimeout(wait);
    clearTimeout(moodT);
    show++;
  });
  // the mascot in the chat: waves hello, tilts its head while it "thinks", grins when it answers
  const mood = (m, ms) => {
    clearTimeout(moodT);
    face.classList.remove("is-wave", "is-think", "is-happy");
    if (!m) return;
    void face.offsetWidth; // restart the animation if the same mood comes twice
    face.classList.add("is-" + m);
    if (ms) moodT = setTimeout(() => face.classList.remove("is-" + m), ms);
  };
  const add = (cls, html) => {
    const m = document.createElement("div");
    m.className = "sd-m " + cls;
    m.innerHTML = html;
    log.append(m);
    log.scrollTop = log.scrollHeight;
    return m;
  };
  const say = (a) => {
    const acts = (a.acts || [])
      .map((x) =>
        x.href || x.act === "team"
          ? `<a class="sd-act" href="${x.href || "#ask"}"${x.act ? ` data-act="${x.act}"` : ""}>${x.label} →</a>`
          : `<button type="button" class="sd-act" data-act="${x.act}"${x.code ? ` data-code="${x.code}"` : ""}>${x.label}</button>`,
      )
      .join("");
    const chips = (a.chips || []).map((q) => `<button type="button" class="sd-chip" data-q="${q}">${q}</button>`).join("");
    add("bot", a.text + (acts ? `<span class="sd-acts">${acts}</span>` : "") + (chips ? `<span class="sd-chips">${chips}</span>` : ""));
  };
  const isOpen = () => root.classList.contains("is-open") && !root.classList.contains("is-leaving");

  // ---- a welcome when you arrive, then an offer to help (once per visit: a reload in the same tab doesn't repeat it) ----
  const hiEl = launch.querySelector(".sd-hi"),
    HOVER_HI = hiEl.textContent;
  let greetT = [];
  const endGreet = () => {
    greetT.forEach(clearTimeout);
    greetT = [];
    launch.classList.remove("is-greeting");
    hiEl.classList.remove("is-new");
    hiEl.textContent = HOVER_HI;
  };
  lpCleanups.push(endGreet);
  let greeted0 = false;
  try {
    greeted0 = sessionStorage.getItem("ccp.sanadHello") === "1";
    sessionStorage.setItem("ccp.sanadHello", "1");
  } catch (_) {
    /* private mode: it just greets again next time */
  }
  if (!greeted0) {
    const sayHi = (text, ms) =>
      greetT.push(
        setTimeout(() => {
          hiEl.textContent = text;
          hiEl.classList.remove("is-new");
          void hiEl.offsetWidth; // pop the bubble again for the second message
          hiEl.classList.add("is-new");
          launch.classList.add("is-greeting");
        }, ms),
      );
    sayHi("Welcome to CCP! 👋 I’m Sanad.", 1600);
    sayHi("Need help? I’m here for you, just ask.", 5200);
    greetT.push(setTimeout(endGreet, 10000));
    on(launch, "pointerenter", endGreet); // pointing at it: the usual hover bubble takes over
  }

  // ---- the show: where things are (px, measured each time, so it works at every screen size) ----
  const live = new Set(); // the show's animations, kept until the show stops them (one dropped half-way could leave the chat stuck)
  const anim = (el, frames, opts) => {
    const a = el.animate(frames, opts);
    live.add(a);
    return a;
  };
  const AW = () => actor.offsetWidth || 74, // the actor's size
    AH = () => actor.offsetHeight || 75,
    GRIP = 0.09; // its hands are this far into its width (it holds the chat's edge with them)
  const at = (x, y, s = 1) => `translate(${Math.round(x)}px, ${Math.round(y)}px) scale(${s})`;
  const tx = (x) => `translateX(${Math.round(x)}px)`;
  const edgeY = () => panel.offsetTop + panel.offsetHeight * 0.42 - AH() / 2; // where it holds the chat
  const faceSpot = () => {
    // the header mascot's place, as a translate for the (bigger) actor scaled down to its size
    const s = face.offsetWidth / AW();
    return { x: panel.offsetLeft + face.offsetLeft + face.offsetWidth / 2 - AW() / 2, y: panel.offsetTop + face.offsetTop + (face.offsetHeight - AH()) / 2, s };
  };
  const hideSpot = () => {
    const r = root.querySelector(".sd-peek").getBoundingClientRect();
    return { x: r.left + r.width / 2 - AW() / 2, y: r.bottom - AH() * 0.55 };
  };
  // a show stopped half-way: where the chat and the mascot are right now, so the next show carries on from there (no jumps)
  const now = () => {
    if (!root.classList.contains("is-acting")) return null;
    const p = new DOMMatrixReadOnly(getComputedStyle(panel).transform),
      a = new DOMMatrixReadOnly(getComputedStyle(actor).transform);
    return { px: p.m41, at: { x: a.m41, y: a.m42, s: a.a || 1 } };
  };
  const stopShow = () => {
    show++;
    live.forEach((a) => a.cancel());
    live.clear();
    actor.classList.remove("is-pull", "is-kick", "is-hop");
    root.classList.remove("is-acting", "is-leaving");
  };
  const done = () => {
    stopShow();
    root.classList.remove("is-open");
  };
  const hold = (px) => anim(panel, [{ transform: tx(px) }, { transform: tx(px) }], { duration: 1, fill: "forwards" }); // keeps the chat where it is
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  const hop = (from, to, ms, lift = 70) =>
    anim(
      actor,
      [
        { transform: at(from.x, from.y, from.s || 1) },
        { transform: at((from.x + to.x) / 2, Math.min(from.y, to.y) - lift, ((from.s || 1) + (to.s || 1)) / 2), offset: 0.5 },
        { transform: at(to.x, to.y, to.s || 1) },
      ],
      { duration: ms, easing: "ease-in-out", fill: "forwards" },
    ).finished;

  async function open() {
    endGreet();
    if (isOpen()) return input.focus({ preventScroll: true });
    const was = now(); // pressed again during the kick: the chat is pulled back from where it is
    stopShow();
    const id = show;
    root.classList.add("is-open");
    launch.setAttribute("aria-expanded", "true");
    input.focus({ preventScroll: true });
    if (!greeted) {
      greeted = true;
      say({ text: "Hi! I’m Sanad — Arabic for “support” 👋 I’m CCP’s AI assistant. Ask me anything about CCP: courses, tutors, pricing or how to join.", chips: SANAD_START });
    }
    if (reduce.matches) return mood("wave", 1900);
    try {
      root.classList.add("is-acting");
      const w = panel.offsetWidth,
        y = edgeY(),
        grip = -AW() * GRIP,
        px = was ? Math.max(-w, Math.min(0, was.px)) : -w; // the chat's edge is at w + px
      let from = was ? was.at : hideSpot();
      if (px < -8) {
        // 1. out of its hiding place, down to the chat's edge at the side of the screen
        const held = hold(px); // the chat waits where it is
        actor.classList.add("is-hop");
        await hop(from, { x: w + px + grip, y }, 300, 30);
        if (id !== show) return;
        // 2. it grabs the chat's edge and walks backwards, pulling it in
        actor.classList.replace("is-hop", "is-pull");
        const ease = "cubic-bezier(.45,.05,.35,1)",
          D = Math.round(250 + 700 * (-px / w)); // all the way in: 950ms
        anim(panel, [{ transform: tx(px) }, { transform: "none" }], { duration: D, easing: ease });
        held.cancel();
        await anim(actor, [{ transform: at(w + px + grip, y) }, { transform: at(w + grip, y) }], { duration: D, easing: ease, fill: "forwards" }).finished;
        if (id !== show) return;
        from = { x: w + grip, y };
      }
      // 3. it lets go and hops into the chat's header
      actor.classList.remove("is-pull");
      actor.classList.add("is-hop");
      await hop(from, faceSpot(), 480, 60);
      if (id !== show) return;
      stopShow();
      mood("wave", 1900);
    } catch (_) {
      /* a newer show took over */
    }
  }
  async function close(returnFocus) {
    if (!isOpen()) return;
    const was = now(); // closed during the pull: the kick starts from where things are
    stopShow();
    const id = show;
    root.classList.add("is-leaving"); // the button comes back at once, so keyboard focus can go to it
    launch.setAttribute("aria-expanded", "false");
    mood("");
    if (returnFocus) launch.focus({ preventScroll: true });
    if (reduce.matches) return done();
    try {
      root.classList.add("is-acting");
      const w = panel.offsetWidth,
        y = edgeY(),
        px = was ? Math.max(-w, Math.min(0, was.px)) : 0, // the chat's edge is at w + px
        from = was ? was.at : faceSpot(),
        out = [{ transform: tx(px) }, { transform: tx(-w * 1.04) }];
      hold(px);
      actor.classList.add("is-hop");
      if (px < -w * 0.85) {
        // it had hardly come in: the chat slips back out while the mascot runs home
        anim(panel, out, { duration: 200, easing: "ease-in", fill: "forwards" });
        await hop(from, hideSpot(), 560, 60);
        if (id === show) done();
        return;
      }
      const spot = { x: w + px - AW() * 0.3, y };
      // 1. out of the header, to the chat's edge
      await hop(from, spot, 420, 50);
      if (id !== show) return;
      // 2. wind up… and kick: the chat flies back out to the left
      actor.classList.replace("is-hop", "is-kick");
      await pause(280); // the foot lands...
      if (id !== show) return;
      await anim(panel, out, { duration: 430, easing: "cubic-bezier(.25,.6,.4,1)", fill: "forwards" }).finished;
      if (id !== show) return;
      root.classList.remove("is-open"); // out of sight
      // 3. it runs back to its hiding place behind the button
      actor.classList.replace("is-kick", "is-hop");
      await hop(spot, hideSpot(), 650, 80);
      if (id === show) done();
    } catch (_) {
      /* a newer show took over */
    }
  }
  function ask(q) {
    q = q.trim();
    if (!q) return;
    open();
    add("me", "").textContent = q; // the visitor's words are shown as plain text, never as HTML
    last = q;
    const dots = add("bot sd-typing", "<span></span><span></span><span></span>");
    dots.setAttribute("aria-hidden", "true");
    mood("think");
    const a = sanadAnswer(q);
    clearTimeout(wait);
    wait = setTimeout(() => {
      dots.remove();
      say(a);
      mood("happy", 1200);
    }, reduce.matches ? 150 : 450 + Math.min(650, a.text.length * 3));
  }
  on(launch, "click", () => (isOpen() ? close(true) : open()));
  on(panel.querySelector(".sd-form"), "submit", (e) => {
    e.preventDefault();
    ask(input.value);
    input.value = "";
  });
  on(panel, "click", (e) => {
    const chip = e.target.closest(".sd-chip");
    if (chip) {
      ask(chip.dataset.q);
      return input.focus({ preventScroll: true });
    }
    if (e.target.closest(".sd-x")) return close(true);
    const act = e.target.closest(".sd-act");
    if (!act) return;
    const what = act.dataset.act;
    close(false); // step aside so the part of the page you asked for shows (the chat is kept for next time)
    if (what === "register" || what === "login") return openAuth(what);
    if (what === "pro") return openPro(act.dataset.code); // v2.5.0 update 3: Sanad's coupon (js/coupons.js)
    if (what === "team") {
      const q = last; // the link scrolls to the form first; then the question goes in and the email box is ready
      requestAnimationFrame(() => {
        const box = $("#lp-ask-msg"),
          em = $("#lp-ask-email");
        if (box && q && !box.value.trim()) box.value = q;
        (em && !em.value.trim() ? em : box)?.focus({ preventScroll: true });
      });
    }
  });
  on(document, "keydown", (e) => {
    if (e.key === "Escape" && isOpen() && !document.querySelector("#auth-modal.open, #lp-sheet.open")) close(true);
  });
}

function clearLpTimers() {
  lpTimers.forEach((t) => clearInterval(t));
  lpTimers = [];
}
function startLandingMotion() {
  clearLpTimers();
  if (ccpLessMotion()) return; // v2.2.0: the device's "reduce motion" or the one in Settings
  let n = 1240; // v2.2.0: the promo-bar rotation that was here is removed with the bar
  lpTimers.push(
    setInterval(() => {
      n += Math.floor(Math.random() * 7) - 2;
      if (n < 1180) n = 1180;
      if (n > 1320) n = 1320;
      const t = n.toLocaleString();
      const a = $("#lp-live-n"),
        b = $("#lp-stat-n");
      if (a) a.textContent = t;
      if (b) b.textContent = t;
    }, 2600),
  );
}

/* ========================================================= AUTH MODAL ========================================================= */
function openAuth(tab) {
  renderAuthModal(tab || "login");
  $("#auth-modal").classList.add("open");
}
function closeAuth() {
  $("#auth-modal").classList.remove("open");
  pending = null;
}

/* ---------- v2.4.0: blocked or suspended (Admin → Users) ---------- */
// null, or { kind: "blocked" | "suspended", until?, msg } — a suspension ends by itself
function acctBan(a) {
  if (!a) return null;
  if (a.blocked) return { kind: "blocked", msg: a.banMsg || "" };
  if (a.suspendedUntil && a.suspendedUntil > Date.now()) return { kind: "suspended", until: a.suspendedUntil, msg: a.banMsg || "" };
  return null;
}
function banWhen(t) {
  const d = new Date(t),
    h = d.getHours();
  return `${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()]} ${d.getDate()} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()]}, ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
function banLeft(t) {
  const m = Math.max(1, Math.round((t - Date.now()) / 60000)),
    n = (k, w) => `${k} ${w}${k === 1 ? "" : "s"} left`;
  if (m < 60) return n(m, "minute");
  const h = Math.round(m / 60);
  return h < 48 ? n(h, "hour") : n(Math.round(h / 24), "day");
}
// the window they see instead of logging in. withMsg: it's them (right password or email code), so the admin's message shows
function showBan(b, withMsg) {
  const m = $("#auth-modal"),
    esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]),
    sus = b.kind === "suspended",
    ic = sus
      ? '<path d="M9 5v14M15 5v14"/>'
      : '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>';
  pending = null;
  m.innerHTML = `<div class="auth-box confirm-card ban-card" role="alertdialog" aria-modal="true" aria-labelledby="ban-t" aria-describedby="ban-p">
    <span class="ban-ic${sus ? " is-sus" : ""}" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ic}</svg></span>
    <h3 id="ban-t">${withMsg ? "Your" : "This"} account is ${sus ? "suspended" : "blocked"}</h3>
    <p id="ban-p">${sus ? `${withMsg ? "You" : "It"} can log in again on <b>${banWhen(b.until)}</b> (${banLeft(b.until)}).` : "It can’t be used to log in to CCP."}</p>
    ${withMsg && b.msg ? `<div class="ban-msg"><span>Message from the CCP team</span><p>${esc(b.msg)}</p></div>` : ""}
    <p class="ban-help">Think it’s a mistake? <a href="contact.html" target="_blank" rel="noopener">Contact us</a>. Read the <a href="terms.html#rules" target="_blank" rel="noopener">community rules</a>.</p>
    <div class="confirm-row"><button type="button" class="lp-btn grad" id="ban-ok">OK</button></div>
  </div>`;
  m.classList.add("open");
  const done = () => {
    document.removeEventListener("keydown", onKey, true);
    closeAuth();
  };
  const onKey = (e) => {
    if (!m.querySelector(".ban-card")) return document.removeEventListener("keydown", onKey, true);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      done();
    } else if (e.key === "Tab") {
      const f = [...m.querySelectorAll(".ban-card a, .ban-card button")],
        i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  };
  document.addEventListener("keydown", onKey, true);
  m.querySelector("#ban-ok").onclick = done;
  m.querySelector("#ban-ok").focus();
}
function switchAuthTab(tab) {
  renderAuthModal(tab);
}
const SHIELD =
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>';

function renderAuthModal(tab) {
  const m = $("#auth-modal");
  const login = tab === "login";
  m.innerHTML = `<div class="auth-box">
    <div class="auth-hd">
      <button class="x" onclick="closeAuth()" aria-label="Close">✕</button>
      <h3>${login ? "Welcome back" : "Create your account"}</h3>
      <p>${login ? "Log in to study with your college." : "Join with your college ID — it only takes a minute."}</p>
    </div>
    <div class="auth-body">
      <div class="auth-tabs">
        <button class="auth-tab ${login ? "active" : ""}" onclick="switchAuthTab('login')">Log in</button>
        <button class="auth-tab ${login ? "" : "active"}" onclick="switchAuthTab('register')">Register</button>
      </div>
      ${login ? loginForm() : registerForm()}
    </div>
  </div>`;
  if (!login) {
    regGender = "m";
    regEmailManual = false;
    updateRegEmail();
  }
}
function loginForm() {
  return `<form onsubmit="return doLogin(event)">
  <div class="af"><label>Academic ID</label><input id="li-id" inputmode="numeric" placeholder="e.g. 1234677" required></div>
  <div class="af"><label>Password</label><input id="li-pass" type="password" placeholder="Your password" required>
    <div class="hint">First time logging in? Enter any password — we’ll verify you, then you set your real one.</div>
  </div>
  <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin:2px 0">
    <label class="remember"><input type="checkbox" id="li-remember" checked> Remember me</label>
    <button type="button" class="link" onclick="openForgot()">Forgot password?</button>
  </div>
  <button class="lp-btn grad lg auth-sub" type="submit">Log in</button>
  <p class="auth-legal">By logging in, you agree to our <a href="terms.html" target="_blank" rel="noopener">Terms of Use</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>
  <div class="auth-switch">New here? <button type="button" onclick="switchAuthTab('register')">Create an account</button></div>
</form>`;
}
function registerForm() {
  return `<form onsubmit="return doRegister(event)">
  <div class="af"><label>Username <span style="color:var(--faint);font-weight:400">(your display name)</span></label>
    <input id="su-name" placeholder="Ahmed Ali" required>
    <div class="hint">This is what classmates see. Your real name comes from your college record.</div>
  </div>
  <div class="af"><label>Academic ID</label><input id="su-id" inputmode="numeric" placeholder="1234677" oninput="updateRegEmail()" required></div>
  <div class="af"><label>College email</label>
    <input id="su-email" readonly value="">
    <div class="gender" id="su-gender">
      <button type="button" id="g-m" class="active" onclick="setGender('m')">Male · y4m</button>
      <button type="button" id="g-f" onclick="setGender('f')">Female · y4f</button>
    </div>
    <div class="hint" id="su-emailhint">Filled from your ID and gender: y4<b id="eg">m</b>&lt;id&gt;@rcjy.edu.sa · <button type="button" class="link" onclick="toggleEmailManual()">edit manually</button></div>
  </div>
  <div class="af"><label>Password</label><input id="su-pass" type="password" placeholder="Create a password" required></div>
  <!-- v2.7.0: typed twice, so a typo in the password cannot lock someone out of the account they
       just made. Checked in doRegister() below, the same way doSetPassword() checks sp-pass2. -->
  <div class="af"><label>Confirm password</label><input id="su-pass2" type="password" placeholder="Re-enter it" required></div>
  <div class="auth-note">${SHIELD}<span><b>Quick check.</b> We’ll email a 6-digit code to your college email to confirm you’re a student — it keeps CCP a trusted space for real classmates.</span></div>
  <label class="remember"><input type="checkbox" id="su-remember" checked> Remember me</label>
  <button class="lp-btn grad lg auth-sub" type="submit">Create account</button>
  <p class="auth-legal">By creating an account, you agree to our <a href="terms.html" target="_blank" rel="noopener">Terms of Use</a> and <a href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>.</p>
  <div class="auth-switch">Already have an account? <button type="button" onclick="switchAuthTab('login')">Log in</button></div>
</form>`;
}
function setGender(g) {
  regGender = g;
  $("#g-m").classList.toggle("active", g === "m");
  $("#g-f").classList.toggle("active", g === "f");
  const eg = $("#eg");
  if (eg) eg.textContent = g;
  updateRegEmail();
}
function updateRegEmail() {
  if (regEmailManual) return;
  const id = ($("#su-id")?.value || "").trim();
  const em = $("#su-email");
  if (em)
    em.value = id
      ? "y4" + regGender + id + "@rcjy.edu.sa"
      : "y4" + regGender + "<id>@rcjy.edu.sa";
}
function toggleEmailManual() {
  regEmailManual = !regEmailManual;
  const em = $("#su-email"),
    g = $("#su-gender"),
    hint = $("#su-emailhint");
  if (regEmailManual) {
    em.removeAttribute("readonly");
    em.value = "";
    em.placeholder = "name@rcjy.edu.sa";
    em.focus();
    if (g) g.style.display = "none";
    if (hint)
      hint.innerHTML =
        'Type your college email · <button type="button" class="link" onclick="toggleEmailManual()">use the generated one</button>';
  } else {
    em.setAttribute("readonly", "");
    em.removeAttribute("placeholder");
    if (g) g.style.display = "";
    if (hint)
      hint.innerHTML =
        'Filled from your ID and gender: y4<b id="eg">' +
        regGender +
        '</b>&lt;id&gt;@rcjy.edu.sa · <button type="button" class="link" onclick="toggleEmailManual()">edit manually</button>';
    updateRegEmail();
  }
}

function doLogin(e) {
  e.preventDefault();
  const id = $("#li-id").value.trim(),
    pass = $("#li-pass").value,
    remember = $("#li-remember").checked;
  if (!id) return false;
  if (window.ccpApi && ccpApi.isLive()) {
    ccpApi.login(id, pass).then((r) => {
      if (r.offline) return;
      if (r.status === 404 || (r.data && r.data.status === "not_found")) {
        toast("No record found for that ID — please register", "info");
        switchAuthTab("register");
        return;
      }
      if (r.data && r.data.status === "activation_required") {
        const u = ccpApi.normalizeUser(r.data.user || { academicId: id });
        pending = {
          mode: "firstlogin",
          id: u.id,
          name: u.name,
          academicId: u.academicId || id,
          gender: u.gender,
          email: u.email,
          color: u.color,
          role: u.role || "student",
          remember,
        };
        showSetPassword();
        return;
      }
      if (r.status === 401 || (r.data && r.data.status === "invalid_credentials")) {
        toast("Wrong password — try again", "error");
        return;
      }
      if (r.status === 403 && r.data && (r.data.status === "blocked" || r.data.status === "suspended")) {
        showBan(
          {
            kind: r.data.status,
            until: r.data.until ? new Date(r.data.until).getTime() : null,
            msg: r.data.message || "",
          },
          true,
        );
        return;
      }
      if (r.ok && r.data && r.data.status === "ok") {
        const u = ccpApi.normalizeUser(r.data.user);
        ccpApi.setToken(r.data.token, remember);
        saveAccount({
          ...(loadAccounts()[u.academicId] || {}),
          dbId: u.id,
          name: u.name,
          academicId: u.academicId,
          gender: u.gender,
          email: u.email,
          password: pass,
          color: u.color,
          role: u.role,
          blocked: false,
          suspendedUntil: null,
        });
        ccpApi._syncedForUser = "";
        finishAuth(u, remember, "Welcome back, " + u.name.split(" ")[0] + "!");
      } else {
        toast((r.data && r.data.error) || "Could not log in — try again", "error");
      }
    });
    return false;
  }
  const acct = loadAccounts()[id];
  // 1) not in the DB at all -> they need to register
  if (!acct) {
    toast("No record found for that ID — please register", "info");
    switchAuthTab("register");
    return false;
  }
  // v2.4.0: blocked or suspended by an admin (Admin → Users). Not activated yet: said now, without the admin's message
  // (nothing proves it's them). Otherwise only after the right password, so only the owner reads the message.
  const ban = acctBan(acct);
  if (ban && !acct.password) {
    showBan(ban, false);
    return false;
  }
  // 2) on file but never activated (first login): ignore the typed password, verify then set one
  if (!acct.password) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    pending = {
      mode: "firstlogin",
      name: acct.name,
      academicId: id,
      gender: acct.gender,
      email: acct.email,
      color: acct.color,
      role: acct.role || "student",
      remember,
      code,
    };
    showVerify();
    return false;
  }
  // 3) returning user: check the password
  if (!pass) return false;
  if (acct.password !== pass) {
    toast("Wrong password — try again", "error");
    return false;
  }
  if (ban) {
    showBan(ban, true);
    return false;
  }
  finishAuth(
    {
      name: acct.name,
      academicId: id,
      gender: acct.gender,
      email: acct.email,
      color: acct.color,
      role: acct.role || "student",
    },
    remember,
    "Welcome back, " + acct.name.split(" ")[0] + "!",
  );
  return false;
}
function doRegister(e) {
  e.preventDefault();
  const name = $("#su-name").value.trim(),
    id = $("#su-id").value.trim(),
    pass = $("#su-pass").value,
    pass2 = ($("#su-pass2") ? $("#su-pass2").value : pass), // v2.7.0
    remember = $("#su-remember").checked;
  if (!name || !id || !pass) return false;
  // v2.7.0: both password boxes must agree before anything is sent or saved.
  if (pass !== pass2) {
    toast("Those passwords don\u2019t match \u2014 try again", "error");
    const b = $("#su-pass2");
    if (b) { b.value = ""; b.focus(); }
    return false;
  }
  // already on file (roster or a finished account) -> send them to log in instead
  if (loadAccounts()[id]) {
    toast("You already have an account — please log in", "info");
    switchAuthTab("login");
    return false;
  }
  const email = ($("#su-email").value || "").trim();
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
    toast("Please enter a valid college email", "error");
    return false;
  }
  if (window.ccpApi && ccpApi.isLive()) {
    ccpApi
      .register({
        name,
        academicId: id,
        gender: regGender,
        email,
        password: pass,
        avatarColor: pfpColor,
        role: "student",
      })
      .then(async (r) => {
        if (r.status === 409 || (r.data && r.data.status === "already_exists")) {
          toast("You already have an account — please log in", "info");
          switchAuthTab("login");
          return;
        }
        if (r.ok && r.data) {
          let tok = r.data.token || "";
          let rawUser = r.data.user || r.data;
          if (!tok) {
            const lr = await ccpApi.login(id, pass);
            if (lr.ok && lr.data) {
              tok = lr.data.token || "";
              if (lr.data.user) rawUser = lr.data.user;
            }
          }
          const u = ccpApi.normalizeUser(rawUser || { name, academicId: id, gender: regGender, email, color: pfpColor, role: "student" });
          if (tok) ccpApi.setToken(tok, remember);
          if (window.ccpVisits) ccpVisits.mark("signup");
          saveAccount({
            dbId: u.id,
            name: u.name,
            academicId: u.academicId,
            gender: u.gender,
            email: u.email,
            password: pass,
            color: u.color,
            role: u.role || "student",
          });
          ccpApi._syncedForUser = "";
          finishAuth(u, remember, "You’re verified — welcome to CCP, " + u.name.split(" ")[0] + "!");
        } else {
          toast((r.data && r.data.error) || "Could not create account", "error");
        }
      });
    return false;
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  pending = {
    mode: "register",
    name,
    academicId: id,
    gender: regGender,
    email,
    password: pass,
    color: pfpColor,
    role: "student",
    remember,
    code,
  };
  showVerify();
  return false;
}
function openForgot() {
  const m = $("#auth-modal");
  m.innerHTML = `<div class="auth-box"><div class="auth-hd">
      <button class="x" onclick="closeAuth()" aria-label="Close">✕</button>
      <h3>Forgot your password?</h3><p>Enter your academic ID and we’ll send a 6-digit code to your college email to reset it.</p>
    </div><div class="auth-body">
      <form onsubmit="return doForgot(event)">
        <div class="af"><label>Academic ID</label><input id="fp-id" inputmode="numeric" placeholder="e.g. 123456" required></div>
        <button class="lp-btn grad lg auth-sub" type="submit">Send reset code</button>
        <div class="auth-switch"><button type="button" onclick="switchAuthTab('login')">← Back to log in</button></div>
      </form>
    </div></div>`;
  setTimeout(() => $("#fp-id")?.focus(), 60);
}
function doForgot(e) {
  e.preventDefault();
  const id = $("#fp-id").value.trim();
  if (!id) return false;
  const acct = loadAccounts()[id];
  if (!acct) {
    toast("No account with that ID", "error");
    return false;
  }
  // an account that was never activated has no password to reset -> it's really a first login
  if (!acct.password) {
    toast("This account isn’t set up yet — just log in to activate it", "info");
    switchAuthTab("login");
    return false;
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  pending = {
    mode: "reset",
    name: acct.name,
    academicId: id,
    gender: acct.gender,
    email: acct.email,
    color: acct.color,
    role: acct.role || "student",
    remember: true,
    code,
  };
  showVerify();
  return false;
}
function showVerify() {
  // Placeholder until the backend emails the code: the team reads it from the browser console while testing.
  // TODO(backend, Feras): the server sends the real email -> delete the console line below.
  console.info(
    "CCP • verification code for " + pending.email + ": " + pending.code,
  );
  const back = pending.mode === "register" ? "register" : "login";
  const m = $("#auth-modal");
  m.innerHTML = `<div class="auth-box"><div class="auth-hd">
      <button class="x" onclick="closeAuth()" aria-label="Close">✕</button>
      <h3>${pending.mode === "reset" ? "Verify it’s you" : "Verify your email"}</h3><p>We sent a 6-digit code to <b>${pending.email}</b>. ${pending.mode === "reset" ? "Enter it to reset your password." : "Enter it below to confirm you’re a student."}</p>
    </div><div class="auth-body">
      <form onsubmit="return doVerify(event)">
        <div class="code-row">
          ${[0, 1, 2, 3, 4, 5].map((i) => `<input id="cd${i}" inputmode="numeric" autocomplete="one-time-code" oninput="codeHop(${i},event)" onpaste="codePaste(event,${i})" onkeydown="codeKey(event,${i})" onfocus="this.select()">`).join("")}
        </div>
        <div class="code-hint">Didn’t get the email? Check your spam folder, or <button type="button" class="link" onclick="resendCode()">resend the code</button>.</div>
        <button class="lp-btn grad lg auth-sub" type="submit" style="margin-top:16px">${pending.mode === "register" ? "Verify &amp; finish" : "Verify &amp; continue"}</button>
        <div class="auth-switch"><button type="button" onclick="switchAuthTab('${back}')">← Back</button></div>
      </form>
    </div></div>`;
  setTimeout(() => $("#cd0")?.focus(), 60);
}
function resendCode() {
  if (!pending) return;
  pending.code = String(Math.floor(100000 + Math.random() * 900000));
  console.info(
    "CCP • new verification code for " + pending.email + ": " + pending.code,
  );
  toast("We’ve sent a new code to your email", "info");
}
function codeFilled() {
  return [0, 1, 2, 3, 4, 5].every(
    (i) => ($("#cd" + i)?.value || "").trim() !== "",
  );
}
function codeHop(i, e) {
  const el = $("#cd" + i);
  if (!el) return;
  const v = el.value.replace(/\D/g, ""); // digits only
  if (v.length > 1) {
    if (e && e.inputType === "insertText") {
      el.value = (e.data || "").replace(/\D/g, "").slice(-1) || v.slice(-1); // typing over a filled box keeps the new digit
    } else {
      el.value = "";
      codeSpread(i, v); // phone autofill, or a paste the browser put straight into the box
      return;
    }
  } else el.value = v;
  if (el.value && i < 5) $("#cd" + (i + 1))?.focus();
  if (codeFilled()) $("#cd0")?.closest("form")?.requestSubmit(); // auto-check once all six are in
}
// Ctrl+V / right-click Paste: "482913", "482 913", "482-913" or a whole email line all fill the six boxes.
function codePaste(e, i) {
  const t = (e.clipboardData || window.clipboardData)?.getData("text") || "";
  const runs = t.split(/\D+/).filter((s) => s.length === 6); // a 6-digit number in the text (the last one wins)
  const digits = runs.length ? runs[runs.length - 1] : t.replace(/\D/g, "");
  e.preventDefault();
  if (digits) codeSpread(i, digits);
}
function codeSpread(i, digits) {
  const start = digits.length >= 6 ? 0 : i; // a whole code always starts in the first box
  let k = start;
  for (const d of digits.slice(0, 6 - start)) {
    const box = $("#cd" + k);
    if (box) box.value = d;
    k++;
  }
  if (codeFilled()) {
    $("#cd5")?.focus();
    $("#cd0")?.closest("form")?.requestSubmit(); // auto-check, as when typing the last digit
  } else $("#cd" + Math.min(k, 5))?.focus();
}
function codeKey(e, i) {
  const el = $("#cd" + i);
  if (!el) return;
  if (e.key === "Backspace") {
    if (el.value) {
      el.value = "";
    } // first backspace clears this box
    else if (i > 0) {
      const p = $("#cd" + (i - 1));
      if (p) {
        p.value = "";
        p.focus();
      }
    } // empty box -> jump back and clear
    e.preventDefault();
  } else if (e.key === "ArrowLeft" && i > 0) {
    $("#cd" + (i - 1))?.focus();
    e.preventDefault();
  } else if (e.key === "ArrowRight" && i < 5) {
    $("#cd" + (i + 1))?.focus();
    e.preventDefault();
  }
}
function doVerify(e) {
  e.preventDefault();
  const entered = [0, 1, 2, 3, 4, 5]
    .map((i) => $("#cd" + i)?.value || "")
    .join("");
  if (entered !== pending.code) {
    toast("That code doesn’t match — check and try again", "error");
    return false;
  }
  // first login: code confirmed, now they choose their password
  if (pending.mode === "firstlogin" || pending.mode === "reset") {
    showSetPassword();
    return false;
  }
  // register: the account (with the password they already typed) is created now
  const u = pending;
  if (window.ccpVisits) ccpVisits.mark("signup"); // v2.5.0 update 3: the visit made an account (Admin → Visitors)
  saveAccount({
    name: u.name,
    academicId: u.academicId,
    gender: u.gender,
    email: u.email,
    password: u.password,
    color: u.color,
    role: "student",
  });
  finishAuth(
    {
      name: u.name,
      academicId: u.academicId,
      gender: u.gender,
      email: u.email,
      color: u.color,
      role: "student",
    },
    u.remember,
    "You’re verified — welcome to CCP, " + u.name.split(" ")[0] + "!",
  );
  pending = null;
  return false;
}
function showSetPassword() {
  const first = (pending.name || "").split(" ")[0];
  const m = $("#auth-modal");
  m.innerHTML = `<div class="auth-box"><div class="auth-hd">
      <button class="x" onclick="closeAuth()" aria-label="Close">✕</button>
      <h3>${pending.mode === "reset" ? "New password" : "Set your password"}</h3><p>${pending.mode === "reset" ? "Choose a new password" + (first ? ", " + first : "") + " — you’ll use it next time you log in." : "You’re verified" + (first ? ", " + first : "") + " — create the password you’ll use to log in from now on."}</p>
    </div><div class="auth-body">
      <form onsubmit="return doSetPassword(event)">
        <div class="af"><label>New password</label><input id="sp-pass" type="password" placeholder="Create a password" required></div>
        <div class="af"><label>Confirm password</label><input id="sp-pass2" type="password" placeholder="Re-enter it" required></div>
        <button class="lp-btn grad lg auth-sub" type="submit" style="margin-top:4px">Save &amp; enter CCP</button>
      </form>
    </div></div>`;
  setTimeout(() => $("#sp-pass")?.focus(), 60);
}
function doSetPassword(e) {
  e.preventDefault();
  const p1 = $("#sp-pass").value,
    p2 = $("#sp-pass2").value;
  if (p1.length < 4) {
    toast("Use at least 4 characters for your password", "error");
    return false;
  }
  if (p1 !== p2) {
    toast("Those passwords don’t match — try again", "error");
    return false;
  }
  const u = pending;
  if (window.ccpApi && ccpApi.isLive() && u.mode === "firstlogin") {
    ccpApi.activate(u.academicId, p1).then((r) => {
      if (r.ok && r.data) {
        const normU = ccpApi.normalizeUser(r.data.user || u);
        ccpApi.setToken(r.data.token, u.remember);
        saveAccount({
          ...(loadAccounts()[normU.academicId] || {}),
          dbId: normU.id,
          name: normU.name,
          academicId: normU.academicId,
          gender: normU.gender,
          email: normU.email,
          password: p1,
          color: normU.color,
          role: normU.role || "student",
        });
        if (window.ccpVisits) ccpVisits.mark("signup");
        ccpApi._syncedForUser = "";
        finishAuth(normU, u.remember, "You’re all set — welcome to CCP, " + normU.name.split(" ")[0] + "!");
        pending = null;
      } else {
        toast((r.data && r.data.error) || "Could not activate account", "error");
      }
    });
    return false;
  }
  saveAccount({
    ...(loadAccounts()[u.academicId] || {}), // v2.4.0: keeps what an admin set (blocked, suspended, activated)
    name: u.name,
    academicId: u.academicId,
    gender: u.gender,
    email: u.email,
    password: p1,
    color: u.color,
    role: u.role || "student",
  });
  const ban = acctBan(loadAccounts()[u.academicId]);
  if (ban) {
    // the email code proved it's them: the password is saved, but they can't log in yet
    showBan(ban, true);
    return false;
  }
  if (u.mode === "firstlogin" && window.ccpVisits) ccpVisits.mark("signup"); // v2.5.0 update 3: an account on the roster, used for the first time
  const okMsg =
    u.mode === "reset"
      ? "Password updated — welcome back, " + u.name.split(" ")[0] + "!"
      : "You’re all set — welcome to CCP, " + u.name.split(" ")[0] + "!";
  finishAuth(
    {
      name: u.name,
      academicId: u.academicId,
      gender: u.gender,
      email: u.email,
      color: u.color,
      role: u.role || "student",
    },
    u.remember,
    okMsg,
  );
  pending = null;
  return false;
}
function finishAuth(user, remember, msg) {
  authUser = user;
  storeUser(user, remember);
  if (window.ccpVisits) ccpVisits.mark("login"); // v2.5.0 update 3: Admin → Visitors
  closeAuth();
  /* v2.7.0: the dashboard now appears straight away.
     Up to v2.6.0 this showed a branded spinner and waited 850 ms before calling gate(). That wait
     was not the server - signing in has already finished by the time finishAuth runs - it was a
     fixed delay added while the backend did not exist yet, so the jump to the dashboard would not
     feel abrupt. All it did was make every login 850 ms slower, so it is gone, together with its
     overlay (showAuthLoading / hideAuthLoading here, and .ccp-load / .ccp-spin in css/auth.css).
     Nothing else called either function. */
  gate();
  window.scrollTo(0, 0);
  toast(msg);
  if (typeof proAfterLogin === "function") proAfterLogin(); // v2.5.0 update 3: came from "Join CCP Pro" (js/coupons.js)
}

/* ---------- profile ---------- */
const PFP_COLORS = [
  "#4f46e5",
  "#fb6a4a",
  "#0f9d94",
  "#7c3aed",
  "#e0982a",
  "#e0448a",
  "#2563eb",
];
function openProfile() {
  if (!authUser) return;
  pfpColor = authUser.color || "#4f46e5";
  const m = $("#auth-modal");
  m.innerHTML = `<div class="auth-box"><div class="auth-hd">
      <button class="x" onclick="closeAuth()" aria-label="Close">✕</button>
      <h3>Edit your profile</h3><p>Change how classmates see you.</p>
    </div><div class="auth-body">
      <form onsubmit="return saveProfile(event)">
        <div class="af"><label>Username <span style="color:var(--faint);font-weight:400">(display name)</span></label><input id="pf-name" value="${authUser.name.replace(/"/g, "&quot;")}" required><div class="hint">Your real name comes from your college record.</div></div>
        <div class="af"><label>Academic ID</label><input value="${authUser.academicId}" readonly></div>
        <div class="af"><label>College email</label><input value="${authUser.email}" readonly></div>
        <div class="af"><label>Profile colour</label><div class="pfp-row" id="pf-colors">${PFP_COLORS.map((c) => `<span class="pfp-sw ${c === pfpColor ? "active" : ""}" style="background:${c}" onclick="setPfp('${c}')"></span>`).join("")}</div></div>
        <button class="lp-btn grad lg auth-sub" type="submit" style="margin-top:6px">Save changes</button>
      </form>
      ${typeof profileProHTML === "function" ? profileProHTML() : ""}
    </div></div>`;
  $("#auth-modal").classList.add("open");
}
function setPfp(c) {
  pfpColor = c;
  document
    .querySelectorAll("#pf-colors .pfp-sw")
    .forEach((s) =>
      s.classList.toggle(
        "active",
        s.style.background === c || s.getAttribute("style").includes(c),
      ),
    );
}
function saveProfile(e) {
  e.preventDefault();
  authUser.name = $("#pf-name").value.trim() || authUser.name;
  authUser.color = pfpColor;
  const remembered = !!safeGet(localStorage, AUTH_KEY);
  storeUser(authUser, remembered);
  const acct = loadAccounts()[authUser.academicId];
  if (acct) {
    acct.name = authUser.name;
    acct.color = authUser.color;
    saveAccount(acct);
  }
  closeAuth();
  gate();
  toast("Profile saved");
  return false;
}

/* ---------- logout ---------- */
function askLogout() {
  const m = $("#auth-modal");
  m.innerHTML = `<div class="auth-box confirm-card">
    <h3>Log out?</h3><p>You’ll need your academic ID and password to log back in.</p>
    <div class="confirm-row"><button class="lp-btn ghost" onclick="closeAuth()">Cancel</button><button class="lp-btn grad" onclick="doLogout()">Log out</button></div>
  </div>`;
  m.classList.add("open");
}
function doLogout() {
  if (window.ccpApi) {
    ccpApi._syncedForUser = "";
    ccpApi.logout();
  }
  clearUserStore();
  authUser = null;
  closeAuth();
  // the logged-out homepage starts clean (an app address like #sets would ask to log in again)
  try {
    history.replaceState(null, "", location.pathname + location.search);
  } catch (_) {}
  gate();
  window.scrollTo(0, 0);
}

/* ---------- init (runs after app.js since this script loads last) ---------- */
seedRoster();
gate();
