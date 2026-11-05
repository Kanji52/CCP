"use strict";
/* admin-insights.js — v2.5.0 (update 3): Admin → Overview
   - Activity: one chart for 7 days, 30 days, 3 months or 1 year, for sign-ups, active students, visits, study sets,
     live quizzes, hours in study rooms, questions to Sanad and resources shared; with a table view.
   - Visitors (#admin/overview/visitors): who visits CCP, how long they stay, which pages (js/analytics.js).
   Where the numbers come from: the sample students (when they joined, when they were active), sample activity spread
   over the days since the first sign-up, and what really happened in this browser (visits, resources shared).
   TODO(backend): GET /api/admin/stats?metric=&from=&to=&by=day|week|month and GET /api/admin/visits */
const AI_METRICS = [
  { id: "signups", label: "Sign-ups", one: "sign-up", many: "sign-ups", what: "new student accounts" },
  { id: "active", label: "Active students", one: "active student", many: "active students", what: "students who used CCP (each counted once a bar)" },
  { id: "visits", label: "Visits", one: "visit", many: "visits", what: "visits to CCP by students and visitors" },
  { id: "sets", label: "Study sets made", one: "study set", many: "study sets", what: "new study sets" },
  { id: "quizzes", label: "Live quizzes", one: "live quiz", many: "live quizzes", what: "live quizzes hosted" },
  { id: "hours", label: "Hours in study rooms", one: "hour", many: "hours", what: "hours students spent in study rooms" },
  { id: "sanad", label: "Questions to Sanad", one: "question", many: "questions", what: "questions people asked Sanad" },
  { id: "resources", label: "Resources shared", one: "resource", many: "resources", what: "notes, papers, slides, links and files shared" },
];
const AI_RANGES = [
  { id: "7", label: "7 days", last: "the last 7 days", by: "day", n: 7, prev: "the 7 days before" },
  { id: "30", label: "30 days", last: "the last 30 days", by: "day", n: 30, prev: "the 30 days before" },
  { id: "3m", label: "3 months", last: "the last 3 months", by: "week", n: 13, prev: "the 3 months before" },
  { id: "1y", label: "1 year", last: "the last 12 months", by: "month", n: 12, prev: "the 12 months before" },
];
Object.assign(admState, { aiM: "signups", aiR: "30" });
const aiMetric = () => AI_METRICS.find((m) => m.id === admState.aiM) || AI_METRICS[0];
const aiRange = () => AI_RANGES.find((r) => r.id === admState.aiR) || AI_RANGES[1];
const aiDayKey = (t) => Math.floor((t - new Date(t).getTimezoneOffset() * 60e3) / AD_D);

/* ---------- the numbers: one value a day for the last 2 years ---------- */
// the sample part is worked out once a day; what really happened in this browser is read each time (it changes)
let aiMemo = null;
function aiSample(today) {
  const N = 2 * 366,
    days = admDays(N),
    students = admUsers().filter((u) => u.role !== "admin"),
    launch = Math.min(...students.map((u) => u.joined)),
    open = days.map((t) => t + AD_D > launch); // CCP was open that day (from the first sign-up)
  const R = (salt, i) => admRnd(aiDayKey(days[i]) * 7 + salt);
  const active = days.map((t, i) => (open[i] ? students.filter((u) => admWasActive(u, t)).length : 0));
  // a total spread over the open days, more on busy days (whole numbers that add up exactly)
  const spread = (total, salt) => {
    const w = days.map((_, i) => (open[i] ? active[i] + 0.5 + R(salt, i) : 0)),
      sum = w.reduce((a, b) => a + b, 0) || 1,
      raw = w.map((x) => (x / sum) * total),
      out = raw.map(Math.floor);
    let left = total - out.reduce((a, b) => a + b, 0);
    raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => left-- > 0 && out[i]++);
    return out;
  };
  const D = { today, days, open, students, launch, active };
  // sample visits (each with its pages and times: Visitors shows them), at least one for each sign-up
  const signups = days.map((t) => students.filter((u) => u.joined >= t && u.joined < t + AD_D).length);
  D.svN = days.map((_, i) => (open[i] ? Math.max(signups[i], Math.round(active[i] * (1.4 + 0.8 * R(11, i)) + 2 + 8 * R(12, i))) : 0));
  D.sv = days.map((_, i) => aiSampleDay(D, i));
  D.v = {
    signups,
    active,
    sets: spread(students.reduce((a, u) => a + u.stats.sets, 0), 21),
    quizzes: spread(students.reduce((a, u) => a + u.stats.hosted, 0), 31),
    hours: days.map((_, i) => (open[i] ? Math.round(active[i] * (0.3 + 0.6 * R(41, i)) * 10) / 10 : 0)),
    resources: days.map((_, i) => (open[i] && R(61, i) < 0.3 ? 1 : 0)),
  };
  D.base = { visits: D.sv.map((l) => l.length), sanad: D.sv.map((l) => l.reduce((a, x) => a + (x.ev.sanad || 0), 0)), resources: D.v.resources };
  return D;
}
// visits recorded in this browser (js/analytics.js), without admins
const aiRealVisits = () => (typeof ccpVisits === "object" ? ccpVisits.list() : []).filter((v) => v && v.who !== "admin" && Array.isArray(v.pages) && v.pages.length);
function aiDaily() {
  const today = admDays(1)[0];
  if (!aiMemo || aiMemo.today !== today) aiMemo = aiSample(today);
  const D = aiMemo;
  if (D.at && Date.now() - D.at < 400) return D; // one drawing asks many times
  D.at = Date.now();
  const idx = {};
  D.days.forEach((t, i) => (idx[aiDayKey(t)] = i));
  const perDay = (list, val = () => 1) => {
    const out = D.days.map(() => 0);
    list.forEach((x) => {
      const i = idx[aiDayKey(x.t)];
      if (i != null) out[i] += val(x);
    });
    return out;
  };
  const real = aiRealVisits();
  let shared = [];
  try {
    shared = Object.values(JSON.parse(localStorage.getItem("ccp.res") || "{}")).flat().map((r) => ({ t: r.at || 0 })).filter((r) => r.t);
  } catch (_) {}
  const vHere = perDay(real.map((v) => ({ t: v.start }))),
    sHere = perDay(real.map((v) => ({ t: v.start, n: (v.ev && v.ev.sanad) || 0 })), (x) => x.n),
    rHere = perDay(shared);
  D.real = real;
  D.v.visits = D.base.visits.map((n, i) => n + vHere[i]);
  D.v.sanad = D.base.sanad.map((n, i) => n + sHere[i]);
  D.v.resources = D.base.resources.map((n, i) => n + rHere[i]);
  return D;
}
// the bars: days, weeks or months; "active" counts each student once a bar (the others add up)
function aiBars(metric, range, back = 0) {
  const D = aiDaily(),
    N = D.days.length,
    end = N - 1;
  const sum = (a, b) => D.v[metric].slice(a, b + 1).reduce((x, y) => x + y, 0);
  const uniq = (a, b) => D.students.filter((u) => D.days.slice(a, b + 1).some((t, k) => D.open[a + k] && admWasActive(u, t))).length;
  const val = (a, b) => (metric === "active" ? uniq(a, b) : Math.round(sum(a, b) * 10) / 10);
  const bars = [];
  if (range.by === "day") {
    for (let k = range.n - 1; k >= 0; k--) {
      const i = end - back * range.n - k;
      bars.push({ a: i, b: i, t: D.days[i], v: i >= 0 ? val(i, i) : 0, open: i >= 0 && D.open[i] });
    }
  } else if (range.by === "week") {
    for (let k = range.n - 1; k >= 0; k--) {
      const b = end - (back * range.n + k) * 7,
        a = b - 6;
      bars.push({ a, b, t: D.days[Math.max(0, a)], v: a >= 0 ? val(a, b) : 0, open: a >= 0 && D.open[b] });
    }
  } else {
    const now = new Date(D.days[end]);
    for (let k = range.n - 1; k >= 0; k--) {
      const m0 = new Date(now.getFullYear(), now.getMonth() - k - back * range.n, 1).getTime(),
        m1 = new Date(now.getFullYear(), now.getMonth() - k - back * range.n + 1, 1).getTime();
      const a = D.days.findIndex((t) => t >= m0),
        bIdx = D.days.findIndex((t) => t >= m1),
        b = (bIdx < 0 ? N : bIdx) - 1;
      bars.push({ a, b, t: m0, v: a >= 0 && b >= a ? val(a, b) : 0, open: a >= 0 && b >= a && D.open[b] });
    }
  }
  return bars;
}
// the top of the chart: a round number just above the biggest bar (its half is round too: 4/2, 12/6, 160/80, 300/150)
const aiNice = (max) => {
  if (max <= 2) return 2;
  if (max <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(max))),
    steps = p === 1 ? [4, 6, 8, 10] : [1, 1.2, 1.6, 2, 3, 4, 5, 6, 8, 10].map((s) => s * p);
  return steps.find((s) => s >= max) || 10 * p;
};
const awNumSafe = (n) => Number(n).toLocaleString("en-US");
const aiFmt = (n) => (Number.isInteger(n) ? awNumSafe(n) : n.toFixed(1));
const aiAxis = (n) => (n >= 1000 ? (n / 1000).toFixed(n % 1000 ? 1 : 0).replace(/\.0$/, "") + "k" : aiFmt(n)); // 1,600 → 1.6k
function aiBarName(x, range, long) {
  const d = new Date(x.t);
  if (range.by === "month") return long ? `${AD_MONTH[d.getMonth()]} ${d.getFullYear()}` : AD_MON[d.getMonth()];
  if (range.by === "week") return `${long ? "The week of " : ""}${d.getDate()} ${AD_MON[d.getMonth()]}`;
  return long ? `${AD_DAY[d.getDay()]} ${d.getDate()} ${AD_MON[d.getMonth()]}` : `${d.getDate()} ${AD_MON[d.getMonth()]}`;
}

/* ---------- the Activity card ---------- */
function aiCardHTML() {
  const m = aiMetric(),
    rg = aiRange(),
    bars = aiBars(m.id, rg),
    before = aiBars(m.id, rg, 1);
  const total = m.id === "active" ? aiBarsUnique(rg) : Math.round(bars.reduce((a, x) => a + x.v, 0) * 10) / 10,
    prevTotal = m.id === "active" ? aiBarsUnique(rg, 1) : Math.round(before.reduce((a, x) => a + x.v, 0) * 10) / 10,
    max = Math.max(...bars.map((x) => x.v), 0),
    top = aiNice(max || 1),
    ties = bars.filter((x) => x.v === max).length,
    best = max && ties === 1 ? bars.findIndex((x) => x.v === max) : -1, // the busiest bar, when one bar is the busiest
    last = bars.length - 1,
    closedBefore = before.every((x) => !x.open);
  const unit = (n) => `${aiFmt(n)} ${n === 1 ? m.one : m.many}`;
  const diff = Math.round((total - prevTotal) * 10) / 10;
  const vs = closedBefore ? `CCP wasn’t open yet in ${rg.prev}` : diff > 0 ? `${adI("up", 14)}<b>${aiFmt(diff)}</b> more than ${rg.prev}` : diff < 0 ? `${adI("down", 14)}<b>${aiFmt(-diff)}</b> fewer than ${rg.prev}` : `The same as ${rg.prev}`;
  const sumLine = `<b>${unit(total)}</b> in ${rg.last}${m.id === "active" ? " (each student counted once)" : ""} · <span class="ai-vs ${!closedBefore && diff > 0 ? "is-up" : !closedBefore && diff < 0 ? "is-down" : ""}">${vs}</span>`;
  const every = rg.by === "day" ? (rg.n > 10 ? 5 : 1) : rg.by === "week" ? 3 : 1;
  const per = { day: "a bar is a day", week: "a bar is a week", month: "a bar is a month" }[rg.by];
  const striped = bars.some((x) => !x.open);
  const most = best >= 0 ? ` · busiest: ${adEsc(aiBarName(bars[best], rg, true))} (${aiFmt(max)})` : max ? ` · most in a ${rg.by}: ${aiFmt(max)}` : "";
  const chart = `<div class="ad-chart ai-chart" style="--n:${bars.length}" role="group" aria-label="${adEsc(m.label)}, ${rg.last} (${per}). ${best >= 0 ? `Busiest: ${aiBarName(bars[best], rg, true)}, ${unit(max)}.` : max ? `Most in a ${rg.by}: ${unit(max)}.` : "Nothing yet."}">
      <div class="ad-chart-y" aria-hidden="true">${[top, top / 2, 0].map((v) => `<span>${aiAxis(v)}</span>`).join("")}</div>
      <div class="ad-chart-plot">
        <div class="ad-chart-grid" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="ad-chart-bars">${bars
          .map((x, i) => {
            const name = aiBarName(x, rg, true) + (i === last ? (rg.by === "day" ? " (today)" : rg.by === "week" ? " (this week)" : " (this month)") : "");
            return `<span class="ad-col${i === last ? " is-today" : ""}${x.open ? "" : " ai-before"}" tabindex="${i === last ? 0 : -1}" role="img" aria-label="${adEsc(name)}: ${x.open ? unit(x.v) : "before CCP opened"}" data-tip-v="${x.open ? adEsc(unit(x.v)) : "Before CCP opened"}" data-tip-l="${adEsc(name)}"><i style="height:${x.open ? (x.v / top) * 100 : 100}%"></i>${i === best ? `<b class="ad-col-v" style="bottom:${(x.v / top) * 100}%">${aiFmt(x.v)}</b>` : ""}</span>`;
          })
          .join("")}</div>
        <div class="ad-chart-x ai-x-${rg.by}" aria-hidden="true">${bars.map((x, i) => `<span>${i === last ? (rg.by === "day" ? "Today" : rg.by === "week" ? "This week" : aiBarName(x, rg)) : (last - i) % every === 0 ? aiBarName(x, rg) : ""}</span>`).join("")}</div>
      </div>
      ${striped ? `<p class="ai-note"><i aria-hidden="true"></i>Striped: before CCP opened</p>` : ""}
    </div>
    <table class="ad-table ad-chart-table" id="ai-table" hidden><caption class="ad-sr">${adEsc(m.label)}, ${rg.last}</caption><thead><tr><th scope="col">${rg.by === "day" ? "Day" : rg.by === "week" ? "Week" : "Month"}</th><th scope="col">${adEsc(m.label)}</th></tr></thead><tbody>${bars.map((x) => `<tr><td>${adEsc(aiBarName(x, rg, true))}</td><td>${x.open ? aiFmt(x.v) : "Before CCP opened"}</td></tr>`).join("")}</tbody></table>`;
  return `<header class="ad-card-hd ai-hd"><div><h2 id="ad-ov-chart">${adI("chart", 18)}Activity</h2><p class="ai-what">${adEsc(m.label)}: ${adEsc(m.what)} · ${per}</p></div>
      <div class="ai-ctl">
        <label class="ad-select ai-metric"><span class="ad-sr">What to show</span><select id="ai-metric" onchange="aiSet('aiM',this.value,'#ai-metric')">${AI_METRICS.map((x) => `<option value="${x.id}"${x.id === m.id ? " selected" : ""}>${x.label}</option>`).join("")}</select></label>
        <div class="ad-seg ai-range" role="group" aria-label="How far back">${AI_RANGES.map((x) => `<button type="button" id="ai-r-${x.id}" aria-pressed="${x.id === rg.id}" onclick="aiSet('aiR','${x.id}','#ai-r-${x.id}')">${x.label}</button>`).join("")}</div>
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" aria-pressed="false" aria-controls="ai-table" onclick="admTableView(this)">${adI("table", 16)}<span>Table</span></button>
      </div></header>
    <p class="ai-sum">${sumLine}${most}</p>
    ${chart}`;
}
// active students over the whole range (each student once)
function aiBarsUnique(rg, back = 0) {
  const bars = aiBars("active", rg, back).filter((x) => x.a >= 0 && x.b >= x.a),
    D = aiDaily();
  if (!bars.length) return 0;
  const a = Math.min(...bars.map((x) => x.a)),
    b = Math.max(...bars.map((x) => x.b));
  return D.students.filter((u) => D.days.slice(a, b + 1).some((t, k) => D.open[a + k] && admWasActive(u, t))).length;
}
function aiSet(k, v, focus) {
  admState[k] = v;
  const card = document.getElementById("ai-card");
  if (!card) return;
  card.innerHTML = aiCardHTML();
  card.querySelectorAll(".ad-chart-bars").forEach(admChartKeys); // ← → between the bars again
  document.querySelector(focus)?.focus({ preventScroll: true });
}

/* ===================================================================== VISITORS (#admin/overview/visitors) */
Object.assign(AD_IC, {
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>',
  monitor: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  route: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8.2 18H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.8"/>',
});
Object.assign(admState, { vR: "30", vW: "all", vMore: 10 });
// the pages people can be on (js/analytics.js records these ids)
const AI_PAGES = {
  lp: "Homepage (top)", "lp:courses": "Homepage: Courses", "lp:tutors": "Homepage: Tutors", "lp:features": "Homepage: Features", "lp:pricing": "Homepage: Pricing", "lp:about": "Homepage: About", "lp:faq": "Homepage: FAQ",
  login: "Log in window", signup: "Create an account window", pro: "Join CCP Pro window", pay: "CCP Pro checkout",
  home: "Home (dashboard)", sets: "Study Sets", quiz: "Live Quiz", partner: "Find a Partner", rooms: "Study Rooms (the list)", room: "Inside a study room", resources: "Resources", library: "Resources",
  privacy: "Privacy Policy", terms: "Terms of Use", contact: "Contact us", support: "Support",
};
const aiPageName = (p) => AI_PAGES[p] || String(p);
const AI_SOURCES = [["Direct", 40], ["WhatsApp", 22], ["Google", 14], ["College website", 8], ["X", 5], ["Instagram", 5], ["Snapchat", 4], ["Telegram", 2]];
const AI_HOUR_W = [1, 0.6, 0.3, 0.2, 0.2, 0.3, 0.6, 1.2, 2, 2.4, 2.4, 2.2, 2, 2.2, 2.6, 3, 3.6, 4.2, 4.6, 5, 5.2, 5, 4, 2.2]; // evenings most
const aiPick = (r, list) => {
  let x = r * list.reduce((a, it) => a + it[1], 0);
  for (const it of list) if ((x -= it[1]) < 0) return it[0];
  return list[list.length - 1][0];
};
const aiLang = (l) => (/^ar/i.test(l || "") ? "Arabic" : /^en/i.test(l || "") ? "English" : l ? String(l).split("-")[0].toUpperCase() : "Not known");
const aiVisitMs = (v) => v.pages.reduce((a, p) => a + (p.ms || 0), 0);
const aiWho = (v) => (v.uid ? "s" + v.uid : v.vid); // one person (a student is one person on every device)
// 35 s · 4 min 20 s · 1 h 5 min
function aiDur(ms) {
  const s = Math.round((ms || 0) / 1000);
  if (s < 60) return s + " s";
  const m = Math.floor(s / 60);
  if (m < 60) return m + " min" + (m < 10 && s % 60 ? ` ${s % 60} s` : "");
  return Math.floor(m / 60) + " h" + (m % 60 ? ` ${m % 60} min` : "");
}
// a guest has no name: a short code (the same guest keeps it)
function aiGuestCode(vid) {
  let h = 0;
  for (const c of String(vid)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h.toString(36).toUpperCase().slice(-4).padStart(4, "0");
}
// one day of sample visits: the students active that day, guests, and a visit for each sign-up (it ends with the new account)
function aiSampleDay(D, i) {
  const n = D.svN[i];
  if (!n) return [];
  const day = D.days[i],
    key = aiDayKey(day),
    nowT = Date.now(),
    isToday = i === D.days.length - 1;
  const joiners = D.students.filter((u) => u.joined >= day && u.joined < day + AD_D),
    act = D.students.filter((u) => admWasActive(u, day));
  const out = [];
  for (let k = 0; k < n; k++) {
    const r = (x) => admRnd(key * 977 + k * 53 + x * 7);
    const joiner = joiners[k] || null,
      stu = joiner || (act.length && r(1) < 0.6 ? act[Math.floor(r(2) * act.length)] : null);
    const hours = isToday ? AI_HOUR_W.slice(0, new Date(nowT).getHours() + 1) : AI_HOUR_W;
    // the pages first (times from 0), then when the visit started
    const pages = [],
      ev = {};
    let t = 0,
      signedAt = 0;
    const add = (p, lo, hi) => {
      const ms = Math.round((lo + (hi - lo) * r(10 + pages.length)) * 1000);
      pages.push({ p, t, ms });
      t += ms + 1500;
    };
    if (stu && !joiner) {
      if (r(6) < 0.22) {
        add("lp", 4, 25);
        add("login", 8, 40);
        ev.login = 1;
      }
      add("home", 8, 90);
      const more = 1 + Math.floor(r(5) * 3.2);
      for (let j = 0; j < more; j++) {
        const p = aiPick(r(20 + j), [["sets", 30], ["rooms", 24], ["quiz", 14], ["resources", 16], ["partner", 10]]);
        if (pages[pages.length - 1].p === p) continue;
        add(p, ...{ sets: [60, 900], rooms: [15, 90], quiz: [120, 1200], resources: [30, 420], partner: [30, 240] }[p]);
        if (p === "rooms" && r(30 + j) < 0.7) add("room", 300, 3000);
      }
    } else {
      add("lp", 6, 60);
      [["lp:courses", 0.35], ["lp:tutors", 0.2], ["lp:features", 0.3], ["lp:pricing", 0.42], ["lp:about", 0.15], ["lp:faq", 0.25]].forEach(([p, pr], j) => r(40 + j) < pr && add(p, 6, 75));
      if (r(50) < 0.05) add(aiPick(r(51), [["privacy", 2], ["terms", 2], ["support", 3], ["contact", 2]]), 15, 200);
      if (r(55) < 0.2) ev.sanad = 1 + Math.floor(r(56) * 3);
      if (joiner) {
        add("signup", 40, 150);
        signedAt = t; // the account exists from here
        ev.signup = 1;
        ev.login = 1;
        add("home", 10, 80);
        if (r(52) < 0.6) add("sets", 60, 600);
      } else if (r(53) < 0.1) add("login", 10, 60);
      else if (r(54) < 0.07) add("signup", 15, 90); // opened "Create an account" and left
    }
    let start = joiner ? joiner.joined - signedAt : day + aiPick(r(3), hours.map((w, h) => [h, w])) * 3600e3 + Math.floor(r(4) * 3600e3);
    if (!joiner && start + t > nowT - 60e3) start = Math.max(day, nowT - t - 60e3); // today: the visit is over by now
    pages.forEach((p) => (p.t += start));
    // nothing after now (a visit that would still be going is cut where "now" is)
    while (pages.length > 1 && pages[pages.length - 1].t >= nowT) pages.pop();
    const lastP = pages[pages.length - 1];
    lastP.ms = Math.max(1000, Math.min(lastP.ms, nowT - lastP.t));
    t = lastP.t + lastP.ms;
    // the device, browser, system, screen, language, time zone and where they came from
    const dev = aiPick(r(60), [["Phone", 58], ["Computer", 35], ["Tablet", 7]]);
    const os = dev === "Phone" ? aiPick(r(61), [["iOS", 55], ["Android", 45]]) : dev === "Tablet" ? aiPick(r(61), [["iOS", 70], ["Android", 30]]) : aiPick(r(61), [["Windows", 70], ["macOS", 30]]);
    const br =
      os === "iOS" ? aiPick(r(62), [["Safari", 80], ["Chrome", 12], ["Instagram app", 8]]) : os === "Android" ? aiPick(r(62), [["Chrome", 70], ["Samsung Internet", 22], ["Snapchat app", 8]]) : os === "Windows" ? aiPick(r(62), [["Chrome", 68], ["Edge", 26], ["Firefox", 6]]) : aiPick(r(62), [["Safari", 55], ["Chrome", 45]]);
    const scr = { Phone: ["390×844", "393×852", "412×915", "360×800", "430×932"], Computer: ["1920×1080", "1366×768", "1536×864", "1440×900", "2560×1440"], Tablet: ["820×1180", "768×1024", "800×1280"] }[dev];
    out.push({
      id: `sv-${key}-${k}`,
      sample: true,
      vid: stu ? "s" + stu.academicId : "g" + Math.floor(r(7) * 260),
      start,
      last: t,
      who: stu ? "student" : "guest",
      uid: stu ? stu.academicId : "",
      name: stu ? stu.name : "",
      dev,
      br,
      os,
      scr: scr[Math.floor(r(63) * scr.length)],
      lang: r(64) < 0.66 ? "ar-SA" : r(65) < 0.6 ? "en-US" : "en-GB",
      tz: r(66) < 0.96 ? "Asia/Riyadh" : aiPick(r(67), [["Asia/Dubai", 2], ["Asia/Bahrain", 1], ["Europe/London", 1]]),
      from: stu && !joiner && r(68) < 0.5 ? "Direct" : aiPick(r(69), AI_SOURCES),
      ref: "",
      pages,
      ev,
    });
  }
  return out;
}
const aiVisRange = () => AI_RANGES.find((r) => r.id === admState.vR) || AI_RANGES[1];
// the visits in a range (back = 1: the range before it), newest first, for the chosen people
function aiVisitsIn(rg, back = 0) {
  const D = aiDaily(),
    bars = aiBars("visits", rg, back),
    a = Math.max(0, bars[0].a),
    b = bars[bars.length - 1].b;
  if (b < a) return [];
  const from = D.days[a],
    to = D.days[b] + AD_D;
  let list = D.sv.slice(a, b + 1).flat().concat(D.real.filter((v) => v.start >= from && v.start < to));
  if (admState.vW === "student") list = list.filter((v) => v.who === "student");
  else if (admState.vW === "guest") list = list.filter((v) => v.who !== "student" || (v.ev && v.ev.signup));
  return list.sort((x, y) => y.start - x.start);
}
function aiVisitStats(list) {
  const time = list.reduce((a, v) => a + aiVisitMs(v), 0),
    guests = list.filter((v) => v.who !== "student" || (v.ev && v.ev.signup)).length,
    signups = list.filter((v) => v.ev && v.ev.signup).length;
  return {
    n: list.length,
    people: new Set(list.map(aiWho)).size,
    avg: list.length ? time / list.length : 0,
    ppv: list.length ? list.reduce((a, v) => a + v.pages.length, 0) / list.length : 0,
    guests,
    signups,
    quick: list.filter((v) => v.pages.length <= 1 && aiVisitMs(v) < 30e3).length,
  };
}
// when each person came for the first time (every visit kept)
function aiFirstSeen() {
  const D = aiDaily(),
    m = {};
  D.sv.flat().concat(D.real).forEach((v) => {
    const k = aiWho(v);
    if (!(k in m) || v.start < m[k]) m[k] = v.start;
  });
  return m;
}
const aiPct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
// horizontal bars: a label, the bar, the number and its share
function aiHbars(rows, label) {
  const total = rows.reduce((a, r) => a + r[1], 0),
    max = Math.max(...rows.map((r) => r[1]), 1);
  return rows.length
    ? `<ul class="ad-hbars ai-hbars" aria-label="${adEsc(label)}">${rows.map(([l, n]) => `<li><span class="ad-hbar-l" title="${adEsc(l)}"><b>${adEsc(l)}</b></span><span class="ad-hbar-t"><i style="width:${(n / max) * 100}%"></i></span><span class="ad-hbar-v">${awNumSafe(n)} <small>${aiPct(n, total)}%</small></span></li>`).join("")}</ul>`
    : `<p class="ad-muted-s">Nothing yet.</p>`;
}
const aiCount = (list, f) => {
  const m = {};
  list.forEach((v) => {
    const k = f(v);
    if (k) m[k] = (m[k] || 0) + 1;
  });
  return Object.entries(m).sort((a, b) => b[1] - a[1]);
};
function aiOvNav() {
  const v = admState.sub === "visitors";
  return `<nav class="ai-ovnav" aria-label="Overview pages">
      <a href="${admHref("overview")}" data-ad-go="overview" data-ad-focus="#ai-ov-sum"${v ? "" : ' aria-current="page"'} id="ai-ov-sum">${adI("chart", 16)}<span>Summary</span></a>
      <a href="${admHref("overview", "visitors")}" data-ad-go="overview" data-ad-sub="visitors" data-ad-focus="#ai-ov-vis"${v ? ' aria-current="page"' : ""} id="ai-ov-vis">${adI("users", 16)}<span>Visitors</span></a>
    </nav>`;
}
function aiVisitorsHTML() {
  const rg = aiVisRange(),
    list = aiVisitsIn(rg),
    before = aiVisitsIn(rg, 1),
    S = aiVisitStats(list),
    P = aiVisitStats(before),
    first = aiFirstSeen(),
    D = aiDaily(),
    a = Math.max(0, aiBars("visits", rg)[0].a),
    from = D.days[a];
  const people = [...new Set(list.map(aiWho))],
    fresh = people.filter((k) => first[k] >= from).length;
  const prevOpen = aiBars("visits", rg, 1).some((x) => x.open);
  const delta = (now, then) => (prevOpen ? now - then : null);
  const kpis = [
    admKpi({ label: "Visitors", def: "Different people who came", value: awNumSafe(S.people), delta: delta(S.people, P.people), more: `# more than ${rg.prev}`, less: `# fewer than ${rg.prev}`, same: `Same as ${rg.prev}`, note: "CCP wasn’t open before" }),
    admKpi({ label: "Visits", def: "Each time someone came to CCP", value: awNumSafe(S.n), delta: delta(S.n, P.n), more: `# more than ${rg.prev}`, less: `# fewer than ${rg.prev}`, same: `Same as ${rg.prev}`, note: "CCP wasn’t open before" }),
    admKpi({ label: "Time on CCP", def: "Average for one visit", value: aiDur(S.avg), note: "Counted only while CCP is on screen" }),
    admKpi({ label: "Pages per visit", def: "Average for one visit", value: S.ppv.toFixed(1), note: `${aiPct(S.quick, S.n)}% left within 30 seconds` }),
    admKpi({ label: "New visitors", def: "Came for the first time", value: `${aiPct(fresh, people.length)}%`, note: `${adPlural(people.length - fresh, "person", "people")} came back` }),
    admKpi({ label: "Made an account", def: "Guests who signed up", value: awNumSafe(S.signups), note: `${aiPct(S.signups, S.guests)}% of guest visits` }),
  ];
  // the pages: views, people, time on each, where visits start and end
  const pg = {};
  list.forEach((v) =>
    v.pages.forEach((p, i) => {
      const x = pg[p.p] || (pg[p.p] = { p: p.p, views: 0, people: new Set(), ms: 0, ins: 0, outs: 0 });
      x.views++;
      x.people.add(aiWho(v));
      x.ms += p.ms || 0;
      if (i === 0) x.ins++;
      if (i === v.pages.length - 1) x.outs++;
    }),
  );
  const pages = Object.values(pg).sort((a, b) => b.views - a.views),
    vmax = Math.max(...pages.map((x) => x.views), 1);
  const pagesHTML = pages.length
    ? `<div class="ai-tw"><table class="ad-table ai-pages"><caption class="ad-sr">Pages, ${adEsc(rg.last)}</caption><thead><tr><th scope="col">Page</th><th scope="col">Views</th><th scope="col">People</th><th scope="col">Time on page</th><th scope="col">First page</th><th scope="col">Last page</th></tr></thead><tbody>${pages
        .map(
          (x, i) =>
            `<tr${i >= 10 ? ' class="ai-more" hidden' : ""}><th scope="row">${adEsc(aiPageName(x.p))}</th><td><span class="ai-cell"><span class="ai-cellbar" aria-hidden="true"><i style="width:${(x.views / vmax) * 100}%"></i></span>${awNumSafe(x.views)}</span></td><td>${awNumSafe(x.people.size)}</td><td title="Average for one view">${aiDur(x.ms / x.views)}</td><td title="Visits that started here">${aiPct(x.ins, S.n)}%</td><td title="Visits that ended here">${aiPct(x.outs, S.n)}%</td></tr>`,
        )
        .join("")}</tbody></table></div>${pages.length > 10 ? `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ai-showall" aria-expanded="false" onclick="aiAllPages(this)">${adI("down", 16)}<span>Show all ${pages.length} pages</span></button>` : ""}`
    : adEmpty("users", "No visits yet", "Visits show up here as people use CCP.");
  // when people come (a bar an hour, in your time zone)
  const hrs = Array(24).fill(0);
  list.forEach((v) => hrs[new Date(v.start).getHours()]++);
  const hmax = Math.max(...hrs, 0),
    htop = aiNice(hmax || 1),
    hbest = hmax && hrs.filter((x) => x === hmax).length === 1 ? hrs.indexOf(hmax) : -1;
  const hname = (h) => `${h % 12 || 12} ${h < 12 ? "AM" : "PM"}`;
  const hours = `<div class="ad-chart ai-chart ai-hours" style="--n:24" role="group" aria-label="Visits by the hour they started${hbest >= 0 ? `. Busiest: ${hname(hbest)}, ${adPlural(hmax, "visit")}` : ""}.">
      <div class="ad-chart-y" aria-hidden="true">${[htop, htop / 2, 0].map((v) => `<span>${aiAxis(v)}</span>`).join("")}</div>
      <div class="ad-chart-plot">
        <div class="ad-chart-grid" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="ad-chart-bars">${hrs.map((n, h) => `<span class="ad-col" tabindex="${h === (hbest >= 0 ? hbest : 20) ? 0 : -1}" role="img" aria-label="${hname(h)} to ${hname((h + 1) % 24)}: ${adPlural(n, "visit")}" data-tip-v="${adPlural(n, "visit")}" data-tip-l="${hname(h)} to ${hname((h + 1) % 24)}"><i style="height:${(n / htop) * 100}%"></i>${h === hbest ? `<b class="ad-col-v" style="bottom:${(n / htop) * 100}%">${n}</b>` : ""}</span>`).join("")}</div>
        <div class="ad-chart-x ai-x-hour" aria-hidden="true">${hrs.map((_, h) => `<span>${h % 6 === 0 ? hname(h) : ""}</span>`).join("")}</div>
      </div>
    </div>`;
  const W = [["all", "Everyone"], ["guest", "Guests"], ["student", "Students"]];
  return `${aiOvNav()}
    <div class="ad-toolbar ai-vbar">
      <div class="ad-seg" role="group" aria-label="How far back">${AI_RANGES.map((x) => `<button type="button" id="ai-vr-${x.id}" aria-pressed="${x.id === rg.id}" onclick="aiVSet('vR','${x.id}','#ai-vr-${x.id}')">${x.label}</button>`).join("")}</div>
      <div class="ad-seg" role="group" aria-label="Who">${W.map(([v, l]) => `<button type="button" id="ai-vw-${v}" aria-pressed="${admState.vW === v}" onclick="aiVSet('vW','${v}','#ai-vw-${v}')">${l}</button>`).join("")}</div>
      <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ai-csv" onclick="aiVisitsCsv()">${adI("download", 16)}<span>Download (CSV)</span></button>
    </div>
    <p class="ai-vnote">${adI("info", 15)}<span><b>${adPlural(S.n, "visit")}</b> in ${rg.last}. A visit ends after 30 minutes with nothing happening. Admins aren’t counted. Times are in your time zone.</span></p>
    <div class="ad-kpis ai-vkpis">${kpis.join("")}</div>
    <div class="ad-grid ai-vg1">
      <section class="ad-card" aria-labelledby="ai-v-pages"><header class="ad-card-hd"><div><h2 id="ai-v-pages">${adI("layout", 18)}Pages</h2><p>Which pages people open, and for how long</p></div></header>${pagesHTML}</section>
      <section class="ad-card" aria-labelledby="ai-v-from"><header class="ad-card-hd"><div><h2 id="ai-v-from">${adI("link", 18)}Where they came from</h2><p>The site or app that sent them. Add <code>?ref=name</code> to a link you share to see it here.</p></div></header>${aiHbars(aiCount(list, (v) => v.from || "Direct"), "Where visits came from")}</section>
    </div>
    <div class="ad-grid ai-vg2">
      <section class="ad-card" aria-labelledby="ai-v-dev"><header class="ad-card-hd"><div><h2 id="ai-v-dev">${adI("phone", 18)}Devices</h2><p>What they use CCP on</p></div></header>
        <h3 class="ai-sub">Device</h3>${aiHbars(aiCount(list, (v) => v.dev), "Devices")}
        <h3 class="ai-sub">Browser</h3>${aiHbars(aiCount(list, (v) => v.br).slice(0, 6), "Browsers")}
        <h3 class="ai-sub">System</h3>${aiHbars(aiCount(list, (v) => v.os), "Systems")}</section>
      <section class="ad-card ad-card-chart" aria-labelledby="ai-v-when"><header class="ad-card-hd"><div><h2 id="ai-v-when">${adI("clock", 18)}When they come</h2><p>Visits by the hour they started${hbest >= 0 ? ` · busiest: ${hname(hbest)}` : ""}</p></div></header>${hours}</section>
      <section class="ad-card" aria-labelledby="ai-v-lang"><header class="ad-card-hd"><div><h2 id="ai-v-lang">${adI("globe", 18)}Language and place</h2><p>From their device’s settings</p></div></header>
        <h3 class="ai-sub">Language</h3>${aiHbars(aiCount(list, (v) => aiLang(v.lang)), "Languages")}
        <h3 class="ai-sub">Time zone</h3>${aiHbars(aiCount(list, (v) => v.tz || "Not known").slice(0, 5), "Time zones")}
        <h3 class="ai-sub">Students and guests</h3>${aiHbars(aiCount(list, (v) => (v.ev && v.ev.signup ? "Made an account" : v.who === "student" ? "Students" : "Guests")), "Students and guests")}</section>
    </div>
    <section class="ad-card ai-recent" aria-labelledby="ai-v-recent"><header class="ad-card-hd"><div><h2 id="ai-v-recent">${adI("route", 18)}Visits, newest first</h2><p>Open one to see each page and the time on it</p></div></header>
      <div id="ai-vlist">${aiVisitListHTML(list, first)}</div></section>`;
}
function aiVisitListHTML(list, first) {
  if (!list.length) return adEmpty("users", "No visits", "Nobody came in this time.");
  const show = list.slice(0, admState.vMore);
  return `<ul class="ai-visits">${show.map((v) => aiVisitHTML(v, first)).join("")}</ul>${list.length > show.length ? `<button type="button" class="ad-btn ad-btn-ghost ai-more-btn" onclick="aiMoreVisits()">${adI("down", 16)}<span>Show 10 more (${awNumSafe(list.length - show.length)} left)</span></button>` : ""}`;
}
function aiVisitHTML(v, first) {
  const u = v.uid ? admUser(v.uid) : null,
    name = v.uid ? (u ? u.name : v.name || "A student") : `Guest #${aiGuestCode(v.vid)}`,
    back = first[aiWho(v)] < v.start - 60e3,
    ms = aiVisitMs(v),
    tags = [v.ev.signup && "Made an account", v.ev.login && !v.ev.signup && "Logged in", v.ev.sanad && `Asked Sanad ${adPlural(v.ev.sanad, "question")}`, v.ev.pro && "Opened Join CCP Pro", v.ev.coupon && "Used a coupon"].filter(Boolean);
  const av = v.uid ? adAv(name, u && u.color) : `<span class="ad-av ai-guest" aria-hidden="true">${adI("user", 16)}</span>`;
  const facts = [["Device", v.dev], ["Browser", v.br], ["System", v.os], ["Screen", v.scr], ["Language", aiLang(v.lang)], ["Time zone", v.tz || "Not known"], ["Came from", v.from + (v.ref ? ` (${v.ref})` : "")]];
  return `<li><details class="ai-visit">
      <summary><span class="ai-v-who">${av}<span><b>${adEsc(name)}</b><small>${v.who === "student" && !v.ev.signup ? "Student" : v.ev.signup ? "Guest, now a student" : "Guest"} · ${back ? "came back" : "first visit"}</small></span></span>
        <span class="ai-v-when">${adTime(v.start)}</span>
        <span class="ai-v-facts">${adEsc(v.dev)} · ${adEsc(v.br)} · ${adEsc(v.from)}</span>
        <span class="ai-v-len"><b>${aiDur(ms)}</b><small>${adPlural(v.pages.length, "page")}</small></span>
        <span class="ai-v-chev" aria-hidden="true">${adI("down", 16)}</span></summary>
      <div class="ai-v-body">
        <ol class="ai-path" aria-label="Pages in this visit, in order">${v.pages.map((p) => `<li><span class="ai-path-t">${adClock(p.t)}</span><b>${adEsc(aiPageName(p.p))}</b><span class="ai-path-d">${aiDur(p.ms)}</span></li>`).join("")}</ol>
        <div class="ai-v-side">
          ${tags.length ? `<ul class="ai-v-tags">${tags.map((t) => `<li>${adEsc(t)}</li>`).join("")}</ul>` : ""}
          <dl class="ai-v-facts-l">${facts.map(([k, x]) => `<div><dt>${k}</dt><dd>${adEsc(x || "Not known")}</dd></div>`).join("")}</dl>
          ${v.uid && u ? `<a class="ad-link" href="${admHref("users", v.uid)}" data-ad-go="users" data-ad-sub="${adEsc(v.uid)}">Open ${adEsc(adFirst(name))}’s account${adI("right", 15)}</a>` : ""}
        </div>
      </div>
    </details></li>`;
}
function aiVSet(k, v, focus) {
  admState[k] = v;
  admState.vMore = 10;
  const y = scrollY;
  admPaint({ focus: focus, scroll: "keep", animate: false });
  scrollTo(0, y);
}
function aiMoreVisits() {
  admState.vMore += 10;
  const box = document.getElementById("ai-vlist");
  if (!box) return;
  const n = box.querySelectorAll(".ai-visit").length;
  box.innerHTML = aiVisitListHTML(aiVisitsIn(aiVisRange()), aiFirstSeen());
  box.querySelectorAll(".ai-visit summary")[n]?.focus();
}
function aiAllPages(btn) {
  const on = btn.getAttribute("aria-expanded") !== "true";
  btn.closest(".ad-card").querySelectorAll("tr.ai-more").forEach((tr) => (tr.hidden = !on));
  btn.setAttribute("aria-expanded", String(on));
  btn.querySelector("span").textContent = on ? "Show the top 10" : `Show all ${btn.closest(".ad-card").querySelectorAll("tbody tr").length} pages`;
  btn.querySelector("svg").outerHTML = adI(on ? "up" : "down", 16);
}
// every visit in the range as a spreadsheet: one row a page (open it in Excel or Google Sheets)
function aiVisitsCsv() {
  const rg = aiVisRange(),
    list = aiVisitsIn(rg),
    q = (x) => `"${String(x ?? "").replace(/"/g, '""')}"`,
    iso = (t) => new Date(t).toISOString();
  const rows = [["Visit", "Visit started", "Who", "Student ID", "Device", "Browser", "System", "Screen", "Language", "Time zone", "Came from", "Made an account", "Asked Sanad", "Page", "Page opened", "Seconds on page"]];
  list.forEach((v) => v.pages.forEach((p) => rows.push([v.id, iso(v.start), v.uid ? "Student" : `Guest #${aiGuestCode(v.vid)}`, v.uid || "", v.dev, v.br, v.os, v.scr, aiLang(v.lang), v.tz, v.from + (v.ref ? ` (${v.ref})` : ""), v.ev.signup ? "Yes" : "No", v.ev.sanad || 0, aiPageName(p.p), iso(p.t), Math.round((p.ms || 0) / 1000)])));
  const blob = new Blob(["﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ccp-visits-${rg.id}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  admToast(`Downloaded ${adPlural(list.length, "visit")} (${awNumSafe(rows.length - 1)} rows)`);
}
