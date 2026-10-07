"use strict";
/* auth.js — Landing (logged-out homepage) + login / register / profile / logout + the gate
   that shows the landing when logged out and the app when logged in.
   Owner: Khalid. DEMO note: real login, sending the email code, confirming a student, and
   admin roles all live on the BACKEND. Here it is a front-end simulation (localStorage). */

/* ---------- marketing / example content (illustrative — real data comes from the backend) ---------- */
const CCP_INSTRUCTORS = [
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
];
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
const CCP_LIVE_ROOMS = [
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
];
// promo ticker: emoji on the RIGHT (the gift icon already sits on the left of the bar)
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
  const landing = $("#landing"),
    app = document.querySelector(".app");
  if (authUser) {
    clearLpTimers();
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
    if (typeof render === "function") render(); // refresh home now that CCP_* data exists
  } else {
    if (app) app.style.display = "none";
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
  if (authUser) {
    el.innerHTML = `<button class="tb-pfp" title="Edit your profile" style="background:${authUser.color || "#4f46e5"}" onclick="openProfile()">${initials(authUser.name)}</button>
      <button class="btn btn-ghost btn-sm" onclick="askLogout()">Log out</button>`;
  } else {
    el.innerHTML = "";
  }
}

/* ========================================================= LANDING ========================================================= */
function renderLanding() {
  const landing = $("#landing");
  if (!landing) return;
  landing.innerHTML = `
  <nav class="lp-nav"><div class="lp-wrap lp-nav-in">
    <div class="lp-brand">
      <img class="logo" src="assets/ccp-logo.png" alt="CCP logo">
      <div><div class="bn">CCP<span class="dot">.</span></div><div class="bf">Colleague Collaboration Platform</div></div>
    </div>
    <div class="lp-nav-actions">
      <button
  class="lp-icon"
  id="lp-theme"
  title="Toggle theme"
  aria-label="Toggle light or dark theme"
  onclick="toggleTheme(this)"
></button>
      <button class="lp-btn ghost" onclick="openAuth('login')">Log in</button>
      <button class="lp-btn grad" onclick="openAuth('register')">Register</button>
    </div>
  </div></nav>

  <div class="lp-promo"><div class="lp-wrap lp-promo-in">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12v9H4v-9"/><path d="M2 7h20v5H2z"/><path d="M12 22V7M12 7S10.5 3 8 3 5 5 5 6s1 1 3 1M12 7s1.5-4 4-4 3 2 3 3-1 1-3 1"/></svg>
    <span class="lp-promo-msg" id="lp-promo-msg">${CCP_PROMOS[0]}</span>
  </div></div>

  <section class="lp-hero">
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

          <a class="lp-btn lite lg" href="#lp-how-it-works">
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
  </section>
  
  <section class="lp-stats"><div class="lp-wrap lp-stats-in">
    <div class="lp-stat"><div class="n grad-text" id="lp-stat-n">1,240</div><div class="l">studying right now</div></div>
    <div class="lp-stat"><div class="n grad-text">37</div><div class="l">live study rooms</div></div>
    <div class="lp-stat"><div class="n grad-text">9,800</div><div class="l">study sets shared</div></div>
    <div class="lp-stat"><div class="n grad-text">52k</div><div class="l">help points given</div></div>
  </div></section>

  <section class="lp-sec" id="lp-instructors"><div class="lp-wrap">
    <div class="lp-head">
      <div><span class="lp-eye">Learn from the best</span><h2>Top instructors in every course.</h2><p class="lede">Real students who topped the course — get help for a fraction of a private tutor’s price.</p></div>
      <button class="lp-btn ghost" onclick="openAuth('register')">See all 5 →</button>
    </div>
    <div class="lp-cards c3">${CCP_INSTRUCTORS.slice(0, 3).map(insCard).join("")}</div>
  </div></section>

  <section class="lp-sec" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head"><div><span class="lp-eye">Happening now</span><h2>Jump into a live room.</h2></div></div>
    <div class="lp-cards c3">${CCP_LIVE_ROOMS.map(roomCard).join("")}</div>
  </div></section>

  <section class="lp-sec" style="padding-top:0"><div class="lp-wrap">
    <div class="lp-head"><div><span class="lp-eye">Student reviews</span><h2>See what students are saying.</h2><p class="lede">Real words from students — about our tools and our top instructors.</p></div></div>
    <div class="lp-cards c3">
      ${pickRatings("feature", 2).concat(pickRatings("instructor", 2)).map(rateCard).join("")}
      <div class="rate-more">
        <div class="st" style="color:var(--warn);font-size:18px">★★★★★</div>
        <div style="font-weight:700">More reviews of our top instructors</div>
        <div class="muted" style="font-size:13px;color:var(--muted)">Log in to read what students say about every instructor.</div>
        <button class="lp-btn grad" onclick="openAuth('login')">Log in to see more</button>
      </div>
    </div>
  </div></section>

  <section class="lp-sec" id="lp-how-it-works" style="padding-top:0"><div class="lp-wrap">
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
        <h3>Your AI study assistant</h3>
        <p>Let AI handle the busywork so you can focus on learning — it turns your notes into study material and lends a hand when a topic won’t click.</p>
      </div>
      <div class="lp-ai-list">
        <div class="lp-ai-item">${svg("sets", 18)}<span>Make quizzes &amp; flashcards from your notes in seconds</span></div>
        <div class="lp-ai-item">${svg("home", 18)}<span>Organise your dashboard the way you like it</span></div>
        <div class="lp-ai-item">${svg("quiz", 18)}<span>Explain a hard concept simply — a helping hand, not a replacement for your instructors</span></div>
      </div>
    </div>
  </div></section>

  <section class="lp-sec" style="padding-top:0"><div class="lp-wrap"><div class="lp-cta">
    <h2>Your classmates are <span class="grad-text">already here.</span></h2>
    <p>Over a thousand students are studying on CCP right now. Jump in and never study alone again.</p>
    <div style="position:relative;margin-top:24px;display:flex;justify-content:center"><button class="lp-btn grad lg" onclick="openAuth('register')">Create your account</button></div>
  </div></div></section>

  <footer class="lp-foot"><div class="lp-wrap lp-foot-in">
    <div>
      <div class="lp-brand"><svg class="logo" style="width:30px;height:30px" viewBox="0 0 40 40" fill="none" aria-hidden="true"><rect x="4" y="9" width="21" height="21" rx="6" fill="var(--primary)"/><rect x="15" y="15" width="21" height="21" rx="6" fill="var(--accent)" fill-opacity=".92"/></svg><div><div class="bn">CCP<span class="dot">.</span></div></div></div>
      <div class="legal">Colleague Collaboration Platform<br>Yanbu Industrial College</div>
    </div>
    <div class="cols">
      <div class="col"><h4>Platform</h4><a onclick="toast('Coming soon','info')">Study Sets</a><a onclick="toast('Coming soon','info')">Live Quiz</a><a onclick="toast('Coming soon','info')">Study Rooms</a></div>
      <div class="col"><h4>Help</h4><a onclick="toast('Coming soon','info')">FAQ</a><a onclick="toast('Coming soon','info')">Contact us</a><a onclick="toast('Coming soon','info')">Support</a></div>
      <div class="col"><h4>About</h4><a onclick="toast('Coming soon','info')">About CCP</a><a onclick="toast('Coming soon','info')">Privacy</a><a onclick="toast('Coming soon','info')">Terms</a></div>
    </div>
  </div></footer>`;
  startLandingMotion();
  paintThemeBtns();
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
  <div class="muted" style="font-size:13px;color:var(--muted);margin-top:9px">${r.count} studying now</div>
</div>`;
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

function clearLpTimers() {
  lpTimers.forEach((t) => clearInterval(t));
  lpTimers = [];
}
function startLandingMotion() {
  clearLpTimers();
  if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
  let p = 0,
    n = 1240;
  lpTimers.push(
    setInterval(() => {
      p = (p + 1) % CCP_PROMOS.length;
      const el = $("#lp-promo-msg");
      if (el) {
        el.textContent = CCP_PROMOS[p];
        el.style.animation = "none";
        void el.offsetWidth;
        el.style.animation = "promoFade .5s ease";
      }
    }, 3600),
  );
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
  <div class="auth-note">${SHIELD}<span><b>Quick check.</b> We’ll email a 6-digit code to your college email to confirm you’re a student — it keeps CCP a trusted space for real classmates.</span></div>
  <label class="remember"><input type="checkbox" id="su-remember" checked> Remember me</label>
  <button class="lp-btn grad lg auth-sub" type="submit">Create account</button>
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
  const acct = loadAccounts()[id];
  // 1) not in the DB at all -> they need to register
  if (!acct) {
    toast("No record found for that ID — please register", "info");
    switchAuthTab("register");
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
    remember = $("#su-remember").checked;
  if (!name || !id || !pass) return false;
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
          ${[0, 1, 2, 3, 4, 5].map((i) => `<input id="cd${i}" maxlength="1" inputmode="numeric" autocomplete="one-time-code" oninput="codeHop(${i})" onkeydown="codeKey(event,${i})" onfocus="this.select()">`).join("")}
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
function codeHop(i) {
  const el = $("#cd" + i);
  if (el && el.value && i < 5) $("#cd" + (i + 1))?.focus();
  if (codeFilled()) $("#cd0")?.closest("form")?.requestSubmit(); // auto-check once all six are in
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
  saveAccount({
    name: u.name,
    academicId: u.academicId,
    gender: u.gender,
    email: u.email,
    password: p1,
    color: u.color,
    role: u.role || "student",
  });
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
  closeAuth();
  // small branded loading beat so the jump to the dashboard isn't abrupt (and it mirrors
  // the real wait once the backend is doing the sign-in).
  showAuthLoading();
  setTimeout(() => {
    hideAuthLoading();
    gate();
    window.scrollTo(0, 0);
    toast(msg);
  }, 850);
}
function showAuthLoading(text) {
  let o = $("#ccp-load");
  if (!o) {
    o = document.createElement("div");
    o.id = "ccp-load";
    o.className = "ccp-load";
    document.body.appendChild(o);
  }
  o.innerHTML = `<div class="ccp-load-card"><span class="ccp-spin" aria-hidden="true"></span><div class="ccp-load-t">${text || "Signing you in…"}</div></div>`;
  requestAnimationFrame(() => o.classList.add("show"));
}
function hideAuthLoading() {
  const o = $("#ccp-load");
  if (o) o.classList.remove("show");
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
  clearUserStore();
  authUser = null;
  closeAuth();
  gate();
  window.scrollTo(0, 0);
}

/* ---------- init (runs after app.js since this script loads last) ---------- */
seedRoster();
gate();
