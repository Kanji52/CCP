"use strict";
/* coupons.js — v2.5.0 (update 3): coupons for CCP Pro, and the "Join CCP Pro" window.
   - The CCP team makes and controls the coupons (Admin → Site content → Coupons, js/admin-content.js). The feature
     roadmap says only the owner will make them once roles exist; for now every admin can.
   - A coupon: a code, a discount (a % or SAR off the monthly price), when it starts and ends, how many times it can be
     used (in all, and by one student), who can use it (everyone, or only some students), paused or not, and whether
     Sanad may offer it to visitors.
   - "Join CCP Pro" (the homepage's "Get Pro" button, Edit your profile, Sanad's coupon) shows the price; a coupon
     lowers it. Payment isn't open yet: "Keep this price" saves the student's price, and counts as a use of the coupon.
   Kept in this browser for now: the coupons in "ccp.site" (coupons), the uses in "ccp.couponUses", the saved prices
   in "ccp.proKept". TODO(backend): GET /api/coupons/:code (check), POST /api/pro/keep {code}, the admin's
   GET/POST/PUT/DELETE /api/admin/coupons; payment (and its emails) comes later. */
const ccpCoupons = (function () {
  const USES = "ccp.couponUses",
    KEPT = "ccp.proKept",
    DAY = 864e5;
  const norm = (c) => String(c || "").trim().toUpperCase().replace(/[\s-]+/g, "");
  const read = (k, d) => {
    try {
      const v = JSON.parse(localStorage.getItem(k) || "null");
      return v == null ? d : v;
    } catch (_) {
      return d;
    }
  };
  const write = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (_) {}
  };
  // the coupons CCP starts with (until an admin changes the list)
  const d0 = new Date();
  d0.setHours(0, 0, 0, 0);
  const at = (days) => d0.getTime() + days * DAY;
  const SEED = [
    { code: "WELCOME20", kind: "pct", amount: 20, from: null, until: null, total: null, per: 1, only: [], sanad: true, paused: false, note: "For visitors: Sanad offers it when they ask about prices.", made: at(-40), by: "Khalid Bahkali",
      seed: [["4410137", "Abdullah Al-Ghamdi", -21], ["4410411", "Yousef Al-Malki", -16], ["4410822", "Huda Al-Subaie", -9], ["4411096", "Lama Al-Harthi", -4], ["4411370", "Nouf Al-Rashidi", -2]] },
    { code: "TUTORS5", kind: "sar", amount: 5, from: null, until: at(58), total: 30, per: 1, only: [], sanad: false, paused: false, note: "Given out by the top tutors in their sessions.", made: at(-25), by: "Khalid Bahkali",
      seed: [["4410000", "Sara Al-Otaibi", -12], ["4410274", "Reem Al-Shehri", -6]] },
    { code: "EXAMWEEK30", kind: "pct", amount: 30, from: at(28), until: at(42), total: 100, per: 1, only: [], sanad: false, paused: false, note: "Final exams week.", made: at(-3), by: "Khalid Bahkali", seed: [] },
    { code: "LAUNCH25", kind: "pct", amount: 25, from: at(-42), until: at(-14), total: null, per: 1, only: [], sanad: false, paused: false, note: "The first four weeks.", made: at(-44), by: "Khalid Bahkali", seed: [["4410548", "Layla Al-Anazi", -30], ["4410685", "Hassan Al-Zahrani", -19]] },
  ];
  const all = () => {
    const v = read("ccp.site", {}).coupons;
    return Array.isArray(v) ? v : SEED;
  };
  const find = (code) => all().find((c) => norm(c.code) === norm(code)) || null;
  // who used a coupon: the sample uses it came with, then the real ones from this browser
  function uses(code) {
    const c = find(code),
      seed = c && Array.isArray(c.seed) ? c.seed.map(([uid, name, d]) => ({ uid, name, at: at(d) + (9 + (+String(uid).slice(-3) % 12)) * 3600e3 + (+String(uid).slice(-2) % 60) * 60e3, price: null, seed: true })) : []; // (a time of day from 9 AM)
    return seed.concat((read(USES, {})[norm(code)] || []).slice()).sort((a, b) => b.at - a.at);
  }
  const base = () => (typeof CCP_PLANS === "object" ? +CCP_PLANS.proOffer : 14.99);
  const full = () => (typeof CCP_PLANS === "object" ? +CCP_PLANS.proFull : 30);
  const cur = () => (typeof CCP_PLANS === "object" ? CCP_PLANS.currency : "SAR");
  const round = (n) => Math.round(n * 100) / 100;
  const money = (n) => `${cur()} ${round(n).toFixed(2).replace(/\.00$/, "")}`;
  const off = (c) => (c.kind === "sar" ? `${money(c.amount)} off` : `${c.amount}% off`);
  const priceWith = (c) => round(Math.max(0, c ? (c.kind === "sar" ? base() - c.amount : base() * (1 - c.amount / 100)) : base()));
  const dateText = (t) => {
    const d = new Date(t);
    return `${d.getDate()} ${["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"][d.getMonth()]} ${d.getFullYear()}`;
  };
  // where a coupon stands now: active · paused · soon (starts later) · ended · used (used up)
  function status(c, t = Date.now()) {
    if (c.paused) return "paused";
    if (c.until != null && t >= c.until + DAY) return "ended"; // it works until the end of its last day
    if (c.from != null && t < c.from) return "soon";
    if (c.total != null && uses(c.code).length >= c.total) return "used";
    return "active";
  }
  // can this person use the code? { ok, c, why, price }
  function check(code, uid) {
    const c = find(code);
    if (!norm(code)) return { ok: false, why: "Type a coupon code." };
    if (!c) return { ok: false, why: "That code isn’t right. Check it and try again." };
    const st = status(c);
    if (st === "paused") return { ok: false, c, why: "This coupon can’t be used right now." };
    if (st === "ended") return { ok: false, c, why: `This coupon ended on ${dateText(c.until)}.` };
    if (st === "soon") return { ok: false, c, why: `This coupon starts on ${dateText(c.from)}.` };
    if (st === "used") return { ok: false, c, why: "This coupon has been used up." };
    if (c.only && c.only.length) {
      if (!uid) return { ok: true, c, price: priceWith(c), later: "Log in to use it: it’s for some students only." };
      if (!c.only.map(String).includes(String(uid))) return { ok: false, c, why: "This coupon is for other students." };
    }
    if (uid && c.per != null && uses(c.code).filter((u) => String(u.uid) === String(uid)).length >= c.per) return { ok: false, c, why: c.per === 1 ? "You’ve already used this coupon." : `You’ve already used this coupon ${c.per} times.` };
    return { ok: true, c, price: priceWith(c) };
  }
  // a student keeps the price (payment opens later): counts as a use of the coupon
  function keep(code, user) {
    const r = code ? check(code, user.academicId) : { ok: true, c: null, price: base() };
    if (!r.ok || r.later) return r;
    const now = Date.now(),
      price = r.price;
    if (r.c) {
      const u = read(USES, {}),
        k = norm(r.c.code);
      (u[k] || (u[k] = [])).push({ uid: String(user.academicId), name: user.name, at: now, price });
      write(USES, u);
    }
    const kept = read(KEPT, {});
    kept[user.academicId] = { price, code: r.c ? r.c.code : "", at: now };
    write(KEPT, kept);
    if (window.ccpVisits && r.c) ccpVisits.mark("coupon");
    return { ...r, kept: kept[user.academicId] };
  }
  const kept = (uid) => (uid ? read(KEPT, {})[uid] || null : null);
  // the coupon Sanad may offer now (one at a time; only one that anyone can use)
  const forSanad = () => all().find((c) => c.sanad && !(c.only && c.only.length) && status(c) === "active") || null;
  return { SEED, USES, KEPT, all, find, uses, status, check, keep, kept, forSanad, priceWith, money, off, base, full, norm, dateText };
})();

/* ---------- the "Join CCP Pro" window (on the homepage and in the app) ---------- */
let proCode = ""; // the coupon in the window
function proEsc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
function proUser() {
  if (window.ccpViewAs && window.ccpViewAs.on()) return null; // an admin looking as a student can't keep a price
  return typeof authUser === "object" && authUser ? authUser : null;
}
function openPro(code) {
  const m = document.getElementById("auth-modal");
  if (!m) return;
  if (window.ccpViewAs && window.ccpViewAs.on()) {
    if (typeof toast === "function") toast("Look only: you can’t join CCP Pro as this student.", "info");
    return;
  }
  proCode = code ? ccpCoupons.norm(code) : "";
  if (window.ccpVisits) ccpVisits.mark("pro");
  m.innerHTML = `<div class="auth-box pro-box" role="dialog" aria-modal="true" aria-labelledby="pro-h">${proBodyHTML()}</div>`;
  m.classList.add("open");
  setTimeout(() => (document.getElementById(proCode ? "pro-keep" : "pro-code") || m.querySelector("button"))?.focus(), 60);
}
function proBodyHTML(err) {
  const u = proUser(),
    k = u && ccpCoupons.kept(u.academicId),
    C = ccpCoupons;
  const hd = `<div class="auth-hd"><button class="x" onclick="closeAuth()" aria-label="Close">✕</button>
      <h3 id="pro-h">Join CCP Pro</h3><p>1-to-1 help from top instructors at member prices, Sanad as your study assistant, unlimited study rooms and bigger live quizzes, and priority support.</p></div>`;
  if (k)
    return `${hd}<div class="auth-body"><div class="pro-done" role="status">
        <span class="pro-done-ic" aria-hidden="true">✓</span>
        <p><b>Your price is saved: ${C.money(k.price)} a month</b>${k.code ? ` (coupon ${proEsc(k.code)})` : ""}.</p>
        <p>Payment opens soon. You’ll pay this price, and we’ll email you at ${proEsc(u.email || "your college email")} first.</p>
      </div><button class="lp-btn grad lg auth-sub" type="button" onclick="closeAuth()">Done</button></div>`;
  const r = proCode ? C.check(proCode, u && u.academicId) : null,
    good = r && r.ok,
    price = good ? r.price : C.base();
  const coupon = good
    ? `<div class="pro-applied"><span><b>${proEsc(r.c.code)}</b> · ${C.off(r.c)}</span><button type="button" class="pro-x" onclick="proApply('')" aria-label="Remove the coupon ${proEsc(r.c.code)}">✕</button></div>${r.later ? `<p class="pro-msg" role="status">${proEsc(r.later)}</p>` : ""}`
    : `<form class="pro-form" onsubmit="event.preventDefault();proApply(document.getElementById('pro-code').value)">
        <label for="pro-code">Have a coupon?</label>
        <div class="pro-row"><input id="pro-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="Coupon code" value="${proEsc(proCode)}"${r && !r.ok ? ' aria-invalid="true" aria-describedby="pro-err"' : ""}><button type="submit" class="lp-btn ghost">Apply</button></div>
        ${r && !r.ok ? `<p class="pro-err" id="pro-err" role="alert">${proEsc(r.why)}</p>` : ""}
      </form>`;
  return `${hd}<div class="auth-body">
      <div class="pro-price" aria-live="polite">
        <div><strong>${C.money(price)}</strong><span>/ month</span></div>
        <p>${good ? `<s>${C.money(C.base())}</s> · you save ${C.money(C.base() - price)} a month` : `<s>${C.money(C.full())}</s> · launch offer for YIC students`}</p>
      </div>
      ${coupon}
      ${err ? `<p class="pro-err" role="alert">${proEsc(err)}</p>` : ""}
      <p class="pro-note">Payment isn’t live yet. Reserve your price now, and we’ll email you before your first payment — you won’t be charged today.</p>
      ${u ? `<button class="lp-btn grad lg auth-sub" id="pro-keep" type="button" onclick="openPay()">Continue to payment</button>` : `<button class="lp-btn grad lg auth-sub" id="pro-keep" type="button" onclick="proJoin()">Create an account to continue</button><p class="pro-small">Already have one? <button type="button" class="pro-link" onclick="proJoin('login')">Log in</button></p>`}
      <p class="pro-small">A coupon can be used once by each student unless it says otherwise. See the <a href="terms.html#prices">Terms of Use</a>.</p>
    </div>`;
}
function proPaint(err) {
  const box = document.querySelector("#auth-modal .pro-box");
  if (box) box.innerHTML = proBodyHTML(err);
}
function proApply(code) {
  proCode = ccpCoupons.norm(code);
  proPaint();
  const r = proCode && ccpCoupons.check(proCode, proUser() && proUser().academicId);
  document.getElementById(r && r.ok ? "pro-keep" : "pro-code")?.focus();
}
function proKeep() {
  const u = proUser();
  if (!u) return proJoin();
  const r = ccpCoupons.keep(proCode, u);
  if (!r.ok) return proPaint(r.why);
  proPaint();
  if (typeof toast === "function") toast(`Saved: ${ccpCoupons.money(r.kept.price)} a month when payment opens`, "success");
  document.querySelector("#auth-modal .pro-box .auth-sub")?.focus();
}
// a visitor: make an account (or log in) first; the window comes back after that, with the same coupon
function proJoin(tab) {
  // carry a code they typed but hadn't pressed Apply on, so it's there when the window reopens after sign-in
  const typed = (document.getElementById("pro-code") || {}).value;
  if (typed !== undefined && String(typed).trim()) proCode = ccpCoupons.norm(typed);
  try {
    sessionStorage.setItem("ccp.proNext", proCode || "-");
  } catch (_) {}
  if (typeof openAuth === "function") openAuth(tab || "register");
}
// after logging in (auth.js finishAuth): the window opens again if they came from it
function proAfterLogin() {
  let c = null;
  try {
    c = sessionStorage.getItem("ccp.proNext");
    sessionStorage.removeItem("ccp.proNext");
  } catch (_) {}
  if (c != null && proUser() && proUser().role !== "admin") setTimeout(() => openPro(c === "-" ? "" : c), 120);
}
// Edit your profile: CCP Pro (join, or the price you kept)
function profileProHTML() {
  const u = proUser();
  if (!u || u.role === "admin") return "";
  const k = ccpCoupons.kept(u.academicId);
  return `<div class="pro-in-profile">${k ? `<p><b>CCP Pro:</b> your price is saved, ${ccpCoupons.money(k.price)} a month.</p><button type="button" class="lp-btn ghost" onclick="openPro()">See it</button>` : `<p><b>CCP Pro</b> from ${ccpCoupons.money(ccpCoupons.base())} a month. Have a coupon? Use it there.</p><button type="button" class="lp-btn ghost" onclick="openPro()">Join CCP Pro</button>`}</div>`;
}

/* ---------- the CCP Pro checkout / payment page (js/coupons.js) ----------
   A real-looking checkout for CCP's own Pro plan. It is front-end only: the card is checked here and never leaves the
   browser (nothing is stored or sent), and no charge is taken — the student reserves the price and we email them before
   the first payment once the backend is live. TODO(backend): a real payment provider + POST /api/pro/subscribe. */
function payRoot() {
  let r = document.getElementById("pay-root");
  if (!r) {
    r = document.createElement("div");
    r.id = "pay-root";
    r.className = "pay-root";
    document.body.appendChild(r);
    r.addEventListener("click", (e) => {
      if (e.target === r) payClose();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && r.classList.contains("open") && !document.querySelector(".pay-done")) payClose();
    });
  }
  return r;
}
let payBack = null;
function openPay(code) {
  const u = proUser();
  if (!u) return proJoin();
  if (window.ccpViewAs && window.ccpViewAs.on()) return typeof toast === "function" ? toast("Look only: you can’t check out as this student.", "info") : null;
  if (code !== undefined) proCode = code ? ccpCoupons.norm(code) : ""; // opened straight to checkout with a coupon
  payBack = document.activeElement;
  if (typeof closeAuth === "function") closeAuth(); // the Join CCP Pro window steps aside for the checkout
  const r = payRoot();
  r.innerHTML = payBodyHTML();
  r.classList.add("open");
  document.documentElement.classList.add("pay-on");
  if (window.ccpVisits) ccpVisits.mark("pro");
  setTimeout(() => document.getElementById("pay-name")?.focus(), 60);
}
function payClose() {
  const r = document.getElementById("pay-root");
  if (!r) return;
  r.classList.remove("open");
  r.innerHTML = "";
  document.documentElement.classList.remove("pay-on");
  if (payBack && payBack.isConnected) payBack.focus({ preventScroll: true });
}
const PAY_PERKS = ["1-to-1 help from top instructors at member prices", "Sanad, your study assistant", "Unlimited study rooms and bigger live quizzes", "Priority support"];
function payBodyHTML() {
  const u = proUser(),
    C = ccpCoupons,
    r = proCode ? C.check(proCode, u && u.academicId) : null,
    good = r && r.ok && !r.later,
    price = good ? r.price : C.base();
  const summary = `<aside class="pay-summary" aria-label="Order summary">
      <h3>Order summary</h3>
      <div class="pay-line"><span>CCP Pro <small>billed monthly</small></span><b>${C.money(C.base())}</b></div>
      ${good ? `<div class="pay-line pay-disc"><span>Coupon <b>${proEsc(r.c.code)}</b> <small>${C.off(r.c)}</small></span><b>−${C.money(C.base() - price)}</b></div>` : ""}
      <div class="pay-line pay-total"><span>Due monthly</span><b>${C.money(price)}</b></div>
      ${!good ? `<form class="pay-coupon" onsubmit="event.preventDefault();payApply()"><input id="pay-code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="24" placeholder="Coupon code"><button type="submit" class="lp-btn ghost">Apply</button>${r && !r.ok ? `<p class="pay-err" role="alert">${proEsc(r.why)}</p>` : ""}</form>` : `<button type="button" class="pay-removec" onclick="payApply('')">Remove coupon ${proEsc(r.c.code)}</button>`}
      <ul class="pay-perks">${PAY_PERKS.map((p) => `<li>${proEsc(p)}</li>`).join("")}</ul>
    </aside>`;
  const form = `<section class="pay-form-wrap">
      <h2 id="pay-h">Checkout</h2>
      <p class="pay-sub">CCP Pro for <b>${proEsc((u.name || "").split(" ")[0] || "you")}</b> · ${proEsc(u.email || "your college email")}</p>
      <form class="pay-form" onsubmit="event.preventDefault();paySubmit()" autocomplete="off" novalidate>
        <label class="pay-f" for="pay-name"><span>Name on card</span><input id="pay-name" type="text" autocomplete="off" placeholder="Name as printed on the card"><em class="pay-fe" id="pay-name-e"></em></label>
        <label class="pay-f" for="pay-num"><span>Card number</span><span class="pay-numwrap"><input id="pay-num" type="text" inputmode="numeric" autocomplete="off" maxlength="23" placeholder="1234 5678 9012 3456" oninput="payFmtNum(this)"><span class="pay-brand" id="pay-brand" aria-hidden="true"></span></span><em class="pay-fe" id="pay-num-e"></em></label>
        <div class="pay-row">
          <label class="pay-f" for="pay-exp"><span>Expiry</span><input id="pay-exp" type="text" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="MM/YY" oninput="payFmtExp(this)"><em class="pay-fe" id="pay-exp-e"></em></label>
          <label class="pay-f" for="pay-cvc"><span>CVC</span><input id="pay-cvc" type="text" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="123" oninput="this.value=this.value.replace(/\D/g,'')"><em class="pay-fe" id="pay-cvc-e"></em></label>
        </div>
        <p class="pay-note">${payIcon("info")}<span>Payment isn’t live yet — you won’t be charged today. We’ll email you before your first payment.</span></p>
        <button type="submit" class="lp-btn grad lg pay-go">${payIcon("lock")}Reserve CCP Pro — ${C.money(price)}/month</button>
        <p class="pay-secure">${payIcon("shield")}Your card stays on your device. CCP never sees or stores it.</p>
      </form>
    </section>`;
  return `<div class="pay-card" role="dialog" aria-modal="true" aria-labelledby="pay-h">
      <button type="button" class="pay-x" onclick="payClose()" aria-label="Close checkout">✕</button>
      <div class="pay-grid">${form}${summary}</div>
    </div>`;
}
function payIcon(k) {
  const p = {
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
    shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/>',
    check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  }[k];
  return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}
// apply / change the coupon from inside checkout (keep what's typed in the card fields)
function payApply(code) {
  const keep = ["pay-name", "pay-num", "pay-exp", "pay-cvc"].reduce((o, id) => ((o[id] = (document.getElementById(id) || {}).value || ""), o), {});
  proCode = code !== undefined ? ccpCoupons.norm(code) : ccpCoupons.norm((document.getElementById("pay-code") || {}).value || "");
  const r = document.getElementById("pay-root");
  if (!r) return;
  r.innerHTML = payBodyHTML();
  Object.entries(keep).forEach(([id, v]) => {
    const el = document.getElementById(id);
    if (el && v) el.value = v;
  });
  const applied = proCode && ccpCoupons.check(proCode, (proUser() || {}).academicId).ok;
  document.getElementById(applied ? "pay-name" : "pay-code")?.focus();
}
// card number: groups of 4; show the brand from the first digits
function payFmtNum(el) {
  const d = el.value.replace(/\D/g, "").slice(0, 19);
  el.value = d.replace(/(.{4})/g, "$1 ").trim();
  const b = /^4/.test(d) ? "Visa" : /^(5[1-5]|2[2-7])/.test(d) ? "Mastercard" : /^3[47]/.test(d) ? "Amex" : /^(6011|65|64[4-9])/.test(d) ? "Discover" : /^(50|5[6-9]|6)/.test(d) ? "Mada" : "";
  const el2 = document.getElementById("pay-brand");
  if (el2) el2.textContent = b;
}
function payFmtExp(el) {
  const d = el.value.replace(/\D/g, "").slice(0, 4);
  el.value = d.length > 2 ? d.slice(0, 2) + "/" + d.slice(2) : d;
}
const payLuhn = (s) => {
  let sum = 0, alt = false;
  for (let i = s.length - 1; i >= 0; i--) {
    let n = +s[i];
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
};
function payExpOk(v) {
  const m = /^(\d{2})\/(\d{2})$/.exec(v);
  if (!m) return false;
  const mm = +m[1], yy = 2000 + +m[2];
  if (mm < 1 || mm > 12) return false;
  const now = new Date(),
    end = new Date(yy, mm, 1); // first day after the card's last valid month
  return end > now && yy <= now.getFullYear() + 20;
}
function payCheck() {
  const g = (id) => document.getElementById(id),
    set = (id, msg) => {
      const e = g(id + "-e"), i = g(id);
      if (e) e.textContent = msg || "";
      if (i) i.setAttribute("aria-invalid", msg ? "true" : "false");
      return !msg;
    };
  const num = g("pay-num").value.replace(/\s/g, "");
  let okAll = true, first = null;
  const check = (id, good, msg) => {
    const ok = set(id, good ? "" : msg);
    if (!ok && !first) first = g(id);
    okAll = okAll && ok;
  };
  check("pay-name", g("pay-name").value.trim(), "Enter the name on the card.");
  check("pay-num", /^\d{13,19}$/.test(num) && payLuhn(num), "Enter a valid card number.");
  check("pay-exp", payExpOk(g("pay-exp").value), "Use MM/YY, not in the past.");
  check("pay-cvc", /^\d{3,4}$/.test(g("pay-cvc").value), "3 or 4 digits.");
  if (first) first.focus();
  return okAll;
}
function paySubmit() {
  if (!payCheck()) return;
  const u = proUser();
  if (!u) return payClose();
  const r = ccpCoupons.keep(proCode, u); // reserve the price (nothing about the card is kept)
  const price = r && r.kept ? r.kept.price : ccpCoupons.priceWith(proCode ? ccpCoupons.find(proCode) : null);
  const code = r && r.kept && r.kept.code;
  const root = document.getElementById("pay-root");
  if (root) {
    root.querySelector(".pay-card").innerHTML = `<div class="pay-done" role="status">
        <span class="pay-done-ic" aria-hidden="true">${payIcon("check")}</span>
        <h2>You’re all set, ${proEsc((u.name || "").split(" ")[0] || "")}! 🎉</h2>
        <p>CCP Pro is reserved for you at <b>${ccpCoupons.money(price)} a month</b>${code ? ` with coupon <b>${proEsc(code)}</b>` : ""}.</p>
        <p class="pay-done-note">Payment goes live soon. We’ll email you at <b>${proEsc(u.email || "your college email")}</b> before your first payment — <b>nothing was charged today</b>.</p>
        <button type="button" class="lp-btn grad lg" onclick="payClose()">Done</button>
      </div>`;
    root.querySelector(".pay-done .lp-btn")?.focus();
  }
  if (typeof toast === "function") toast(`CCP Pro reserved at ${ccpCoupons.money(price)} a month`, "success");
}
