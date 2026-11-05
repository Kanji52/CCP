"use strict";
/* admin-content.js — v2.5.0 (update 3): more of CCP can be changed in Admin → Site content.
   Homepage: Prices, Top tutors, FAQ, Live rooms, Sanad’s answers (js/admin.js, as before).
   Selling: Coupons (js/coupons.js): make, change, pause, delete; who used each one; the one Sanad may offer.
   The app: Page names and Home (put in place by js/site-content.js), Study rooms now (rename, change when it closes,
   end), Files (Resources: rename, public or private, hide, delete).
   Who may do what once roles exist (the owner and admins) is in the feature roadmap; for now every admin can.
   TODO(backend): PUT /api/admin/site/{key}; /api/admin/coupons; PATCH /api/admin/rooms/:id; /api/admin/resources/:id */
Object.assign(AD_IC, {
  ticket: '<path d="M3.5 8.5V6a1.5 1.5 0 0 1 1.5-1.5h14A1.5 1.5 0 0 1 20.5 6v2.5a3.5 3.5 0 0 0 0 7V18a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18v-2.5a3.5 3.5 0 0 0 0-7z"/><path d="M14 5v2.5M14 11v2M14 16.5V19"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h10"/>',
  home: '<path d="M4 11.5 12 5l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z"/>',
  folder: '<path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
});
Object.assign(admState, { cpEdit: "", fq: "", ff: "all" });
const AC_PAGE_PLACES = { home: "Home (the dashboard)", sets: "Study Sets", quiz: "Live Quiz", partner: "Find a Partner", rooms: "Study Rooms", resources: "Resources" };
const AC_WORD_PLACES = [
  ["hero", "The line under “Welcome back, NAME!”"],
  ["rooms", "Live Study Rooms card"],
  ["partner", "Find a Partner card"],
  ["quiz", "Live Quiz card"],
  ["top", "Top study rooms: the title"],
  ["topSub", "Top study rooms: the line under the title"],
];
ADM_SECS.push(
  /* ---------- Selling ---------- */
  { id: "coupons", group: "Selling", label: "Coupons", ic: "ticket", one: "coupon", custom: true, data: () => ccpCoupons.all(), count: () => { const l = ccpCoupons.all(); return `${adPlural(l.length, "coupon")} · ${l.filter((c) => ccpCoupons.status(c) === "active").length} active`; }, render: () => acCouponsHTML() },
  /* ---------- The app ---------- */
  { id: "pages", group: "The app", key: "pages", label: "Page names", ic: "menu", one: "page", fixed: true, where: "the menu and the page title",
    data: () => NAV.map((n) => ({ id: n.id, label: n.label, sub: n.sub })), orig: () => CCP_APP_DEFAULTS.pages, apply: (v) => ccpApplyPages(v), savedText: "the app shows them the next time CCP loads",
    desc: "What each page of the app is called in the menu and the tab bar, and the line under its title.",
    title: (x) => `${AC_PAGE_PLACES[x.id] || x.id}: ${x.label || "(no name)"}`, sum: (x) => x.sub || "No line under the title",
    fields: [["label", "Name in the menu and the title", "text", "e.g. Study Rooms"], ["sub", "The line under the title", "opt", "e.g. Study together in real time."]], wide: ["sub"],
    preview: (rows) => `<div class="ac-pv-nav">${rows.map((x) => `<div class="ac-pv-navi"><b>${adEsc(x.label || "…")}</b><small>${adEsc(x.sub || "")}</small></div>`).join("")}</div>` },
  { id: "home", group: "The app", key: "homeWords", label: "Home: the words", ic: "home", one: "line", fixed: true, where: "the words on Home",
    data: () => AC_WORD_PLACES.map(([id, place]) => ({ id, place, text: HOME_DATA.words[id] })), orig: () => AC_WORD_PLACES.map(([id, place]) => ({ id, place, text: CCP_APP_DEFAULTS.homeWords[id] })), apply: (v) => ccpApplyHomeWords(v), savedText: "Home shows them now",
    desc: "The words students read on Home, the first page after they log in.",
    title: (x) => x.place, sum: (x) => admCut(x.text, "Empty"), fields: [["text", "Words", "area", "Write what students read here"]],
    preview: (rows) => {
      const w = Object.fromEntries(rows.map((x) => [x.id, x.text]));
      return `<div class="ac-pv-home"><p class="ac-pv-hero"><b>Welcome back, Sara! 👋</b><span>${adEsc(w.hero)}</span></p><div class="ac-pv-cards"><p><b>Live Study Rooms</b>${adEsc(w.rooms)}</p><p><b>Find a Partner</b>${adEsc(w.partner)}</p><p><b>Live Quiz</b>${adEsc(w.quiz)}</p></div><p class="ac-pv-top"><b>${adEsc(w.top)}</b><span>${adEsc(w.topSub)}</span></p></div>`;
    } },
  { id: "homeRooms", group: "The app", key: "homeRooms", label: "Home: top study rooms", ic: "star", one: "room", where: "“Top study rooms this week” on Home",
    data: () => HOME_DATA.rooms, orig: () => CCP_APP_DEFAULTS.homeRooms, savedText: "Home shows them now",
    desc: "The rooms on Home, ranked by help points. A Tutor ★ shows the host’s 1-to-1 rating (0: no badge).",
    blank: () => ({ id: Date.now(), title: "", course: "CS360", host: "", color: ADM_COLORS[(admDraft.homeRooms || []).length % ADM_COLORS.length], points: 0, tutor: 0, live: false, seats: "", time: "Today 8 PM" }),
    title: (x) => x.title || "New room", sum: (x) => `${x.course} · ${x.host || "No host"} · ${+x.points || 0} help points${+x.tutor ? ` · Tutor ★ ${(+x.tutor).toFixed(1)}` : ""} · ${x.live ? `live, ${x.seats || "?"} students` : x.time || "no time"}`,
    fields: [["title", "Room name", "text", "e.g. Subnetting step by step"], ["course", "Course", "course"], ["host", "Host", "text", "e.g. Faisal R."], ["points", "Help points", "int"], ["tutor", "Tutor ★ (0 to 5; 0 = no badge)", "rating"], ["live", "Live now?", "yesno"], ["seats", "Students in it (when live)", "opt", "e.g. 8/12"], ["time", "When it starts (when not live)", "opt", "e.g. Today 7 PM"], ["color", "Colour", "color"]],
    preview: (rows) =>
      rows.length
        ? `<div class="ac-pv-rows">${[...rows].sort((a, b) => (+b.points || 0) - (+a.points || 0)).slice(0, 5).map((r, i) => `<div class="ac-pv-row"><span class="ac-pv-rank">${i + 1}</span><span class="ad-av ad-av-xs" style="--av:${adEsc(r.color)}" aria-hidden="true">${adEsc(initials(r.host || "?"))}</span><span><b>${adEsc(r.title || "Room name")}</b><small>${adEsc(r.course)} · ${adEsc(r.host || "Host")}${+r.tutor ? ` · Tutor ★ ${(+r.tutor).toFixed(1)}` : ""}</small></span><span class="ac-pv-pts">★ ${+r.points || 0}</span></div>`).join("")}</div><p class="ad-muted-s">Home shows the 5 with the most help points for the chosen course.</p>`
        : `<p class="ad-muted-s">Home shows “No rooms for this course yet.”</p>` },
  { id: "roomsNow", group: "The app", label: "Study rooms now", ic: "rooms", one: "room", custom: true, data: () => acLiveRooms(), count: () => adPlural(acLiveRooms().length, "room") + " open", render: () => acRoomsHTML() },
  { id: "files", group: "The app", label: "Files", ic: "folder", one: "file", custom: true, data: () => acFiles(), count: () => adPlural(acFiles().length, "resource"), render: () => acFilesHTML() },
);

/* ===================================================================== COUPONS */
const AC_ST = { active: ["Active", "good", "check"], paused: ["Paused", "warn", "pause"], soon: ["Starts later", "brand", "clock"], ended: ["Ended", "bad", "x"], used: ["Used up", "bad", "ban"] };
const acDate = (t) => (t == null ? "" : new Date(t - new Date(t).getTimezoneOffset() * 60e3).toISOString().slice(0, 10)); // for <input type="date">
const acDay = (v) => {
  if (!v) return null;
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
};
function acCouponsHTML() {
  const list = ccpCoupons.all(),
    edit = admState.cpEdit,
    usesAll = list.reduce((a, c) => a + ccpCoupons.uses(c.code).length, 0);
  const head = `<header class="ad-csec-hd">
      <div><h2 id="ad-csec-h" tabindex="-1">${adI("ticket", 22)}Coupons</h2><p>Discounts on CCP Pro. Students type the code in the Join CCP Pro window; Sanad can offer one coupon to visitors who ask about prices.</p></div>
      <div class="ad-csec-acts"><button type="button" class="ad-btn ad-btn-primary ad-btn-sm" onclick="acCpEdit('new')"${edit === "new" ? " disabled" : ""}>${adI("plus", 16)}New coupon</button></div>
    </header>`;
  const form = edit ? acCouponForm(edit === "new" ? null : ccpCoupons.find(edit)) : "";
  return `${head}
    <p class="ac-sum">${adPlural(list.length, "coupon")} · ${list.filter((c) => ccpCoupons.status(c) === "active").length} active · used ${adPlural(usesAll, "time")} in all · CCP Pro is ${ccpCoupons.money(ccpCoupons.base())} a month now (Prices)</p>
    ${edit === "new" ? form : ""}
    ${list.length ? `<ul class="ac-cps">${list.map((c) => (edit && edit !== "new" && ccpCoupons.norm(edit) === ccpCoupons.norm(c.code) ? `<li>${form}</li>` : `<li>${acCouponCard(c)}</li>`)).join("")}</ul>` : adEmpty("ticket", "No coupons yet", "Make one with New coupon.")}`;
}
function acCouponCard(c) {
  const st = ccpCoupons.status(c),
    [lab, tone, ic] = AC_ST[st],
    uses = ccpCoupons.uses(c.code),
    code = adEsc(c.code),
    when = [c.from != null ? `from ${adDate(c.from)}` : "", c.until != null ? `until ${adDate(c.until)}` : ""].filter(Boolean).join(" ") || "No end date";
  const who = uses.length
    ? `<details class="ac-uses"><summary>${adI("users", 15)}Who used it (${uses.length})</summary><ul>${uses
        .map((u) => {
          const a = admUser(u.uid);
          return `<li>${adAv(u.name, a && a.color, "xs")}<span>${a ? `<a href="${admHref("users", u.uid)}" data-ad-go="users" data-ad-sub="${adEsc(u.uid)}">${adEsc(u.name)}</a>` : adEsc(u.name)} <small>${adEsc(u.uid)}</small></span><span class="ac-use-t">${adTime(u.at)}${u.price != null ? ` · kept ${ccpCoupons.money(u.price)} a month` : ""}</span></li>`;
        })
        .join("")}</ul></details>`
    : `<p class="ad-muted-s ac-nouse">Nobody has used it yet.</p>`;
  return `<article class="ac-cp" aria-labelledby="ac-cp-${code}">
      <div class="ac-cp-top">
        <span class="ac-code" id="ac-cp-${code}">${code}</span>
        <span class="ad-st ad-st-${tone}">${adI(ic, 13)}${lab}</span>
        ${c.sanad ? `<span class="ad-chip ad-chip-brand">${adI("bot", 13)}Sanad offers it</span>` : ""}
        ${c.only && c.only.length ? `<span class="ad-chip">${adI("user", 13)}${adPlural(c.only.length, "student")} only</span>` : ""}
      </div>
      <dl class="ac-cp-facts">
        <div><dt>Discount</dt><dd>${ccpCoupons.off(c)} · ${ccpCoupons.money(ccpCoupons.priceWith(c))} a month</dd></div>
        <div><dt>Used</dt><dd>${uses.length}${c.total != null ? ` of ${c.total}` : ""} · ${c.per == null ? "no limit for one student" : `${adPlural(c.per, "time")} for one student`}</dd></div>
        <div><dt>When</dt><dd>${adEsc(when)}</dd></div>
        <div><dt>Made</dt><dd>${c.made ? adEsc(adDate(c.made)) : "—"}${c.by ? ` by ${adEsc(c.by)}` : ""}</dd></div>
      </dl>
      ${c.note ? `<p class="ac-cp-note">${adI("info", 14)}${adEsc(c.note)}</p>` : ""}
      ${who}
      <div class="ac-cp-acts">
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="acCpCopy('${code}')">${adI("copy", 15)}Copy code</button>
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="acCpEdit('${code}')">${adI("pen", 15)}Edit</button>
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="acCpPause('${code}')">${adI(c.paused ? "play" : "pause", 15)}${c.paused ? "Resume" : "Pause"}</button>
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ac-bad" onclick="acCpDelete('${code}')">${adI("trash", 15)}Delete</button>
      </div>
    </article>`;
}
function acCouponForm(c) {
  const v = c || { code: "", kind: "pct", amount: 10, from: null, until: null, total: null, per: 1, only: [], sanad: false, note: "" },
    f = (k) => `ac-f-${k}`;
  return `<form class="ac-cpform" id="ac-cpform" onsubmit="event.preventDefault();acCpSave(${c ? `'${adEsc(c.code)}'` : "''"})" aria-labelledby="ac-cpform-h" novalidate>
      <h3 id="ac-cpform-h">${c ? `Edit ${adEsc(c.code)}` : "New coupon"}</h3>
      <div class="ad-fields">
        <label class="ad-field" for="${f("code")}"><span>Code <small>(letters and numbers, 3 to 20)</small></span><input id="${f("code")}" value="${adEsc(v.code)}" maxlength="20" autocomplete="off" spellcheck="false" placeholder="e.g. NEWTERM25" class="ac-mono"><em class="ad-err" id="${f("code")}-err" hidden></em></label>
        <fieldset class="ad-field"><legend>Discount</legend><div class="ac-row">
          <select id="${f("kind")}" aria-label="Kind of discount"><option value="pct"${v.kind === "pct" ? " selected" : ""}>% off</option><option value="sar"${v.kind === "sar" ? " selected" : ""}>${adEsc(CCP_PLANS.currency)} off</option></select>
          <input id="${f("amount")}" type="number" min="0.01" step="0.01" inputmode="decimal" value="${adEsc(v.amount)}" aria-label="How much off"></div><em class="ad-err" id="${f("amount")}-err" hidden></em></fieldset>
        <label class="ad-field" for="${f("from")}"><span>Starts <small>(empty: now)</small></span><input id="${f("from")}" type="date" value="${acDate(v.from)}"></label>
        <label class="ad-field" for="${f("until")}"><span>Ends <small>(empty: no end; it works all of that day)</small></span><input id="${f("until")}" type="date" value="${acDate(v.until)}"><em class="ad-err" id="${f("until")}-err" hidden></em></label>
        <label class="ad-field" for="${f("total")}"><span>Uses in all <small>(empty: no limit)</small></span><input id="${f("total")}" type="number" min="1" step="1" inputmode="numeric" value="${v.total == null ? "" : v.total}"><em class="ad-err" id="${f("total")}-err" hidden></em></label>
        <label class="ad-field" for="${f("per")}"><span>Uses for one student <small>(empty: no limit)</small></span><input id="${f("per")}" type="number" min="1" step="1" inputmode="numeric" value="${v.per == null ? "" : v.per}"><em class="ad-err" id="${f("per")}-err" hidden></em></label>
        <label class="ad-field is-wide" for="${f("only")}"><span>Only for these students <small>(academic IDs, separated by commas; empty: everyone)</small></span><input id="${f("only")}" value="${adEsc((v.only || []).join(", "))}" inputmode="numeric" placeholder="e.g. 4410137, 4410411"><em class="ad-err" id="${f("only")}-err" hidden></em></label>
        <label class="ad-field is-wide" for="${f("note")}"><span>Note for the team <small>(optional, only admins see it)</small></span><input id="${f("note")}" value="${adEsc(v.note || "")}" maxlength="140" placeholder="e.g. For the tutors to give out"></label>
        <label class="ad-check is-wide"><input type="checkbox" id="${f("sanad")}"${v.sanad ? " checked" : ""}> Sanad may offer it to visitors who ask about prices <small>(one coupon at a time: the others stop; not for coupons that are only for some students)</small></label>
      </div>
      <p class="ac-pv" id="ac-pv" aria-live="polite"></p>
      <div class="ac-form-acts"><button type="button" class="ad-btn ad-btn-ghost" onclick="acCpEdit('')">Cancel</button><button type="submit" class="ad-btn ad-btn-primary">${adI("check", 17)}${c ? "Save changes" : "Make the coupon"}</button></div>
    </form>`;
}
// the form's values (and what's wrong with them)
function acCpRead(old) {
  const g = (k) => document.getElementById("ac-f-" + k),
    code = ccpCoupons.norm(g("code").value),
    kind = g("kind").value,
    amount = +g("amount").value,
    total = g("total").value === "" ? null : +g("total").value,
    per = g("per").value === "" ? null : +g("per").value,
    only = g("only").value.split(/[\s,]+/).map((x) => x.trim()).filter(Boolean),
    from = acDay(g("from").value),
    until = acDay(g("until").value);
  const errs = [];
  if (!/^[A-Z0-9]{3,20}$/.test(code)) errs.push(["code", "3 to 20 letters and numbers, no spaces."]);
  else if (ccpCoupons.all().some((c) => ccpCoupons.norm(c.code) === code && ccpCoupons.norm(c.code) !== ccpCoupons.norm(old))) errs.push(["code", "Another coupon has this code."]);
  if (!(amount > 0) || (kind === "pct" && amount > 100) || (kind === "sar" && amount > ccpCoupons.base())) errs.push(["amount", kind === "pct" ? "From 1 to 100 (%)." : `From 0.01 to ${ccpCoupons.base()} (the price now).`]);
  if (from != null && until != null && until < from) errs.push(["until", "It can’t end before it starts."]);
  if (total != null && !(Number.isInteger(total) && total >= 1)) errs.push(["total", "A whole number, 1 or more."]);
  if (per != null && !(Number.isInteger(per) && per >= 1)) errs.push(["per", "A whole number, 1 or more."]);
  if (only.some((x) => !/^\d{5,10}$/.test(x))) errs.push(["only", "Academic IDs are numbers, like 4410137."]);
  return { v: { code, kind, amount: Math.round(amount * 100) / 100, from, until, total, per, only, sanad: g("sanad").checked && !only.length, note: g("note").value.trim().slice(0, 140) }, errs };
}
function acCpPreview() {
  const pv = document.getElementById("ac-pv");
  if (!pv) return;
  const { v } = acCpRead(admState.cpEdit === "new" ? "" : admState.cpEdit);
  pv.innerHTML = v.amount > 0 ? `${adI("tag", 15)}With it, CCP Pro costs <b>${ccpCoupons.money(ccpCoupons.priceWith(v))} a month</b> instead of ${ccpCoupons.money(ccpCoupons.base())}.` : "";
}
document.addEventListener("input", (e) => e.target.closest && e.target.closest("#ac-cpform") && acCpPreview());
document.addEventListener("change", (e) => e.target.closest && e.target.closest("#ac-cpform") && acCpPreview());
function acCpEdit(code) {
  admState.cpEdit = code;
  admRefreshEditor("coupons");
  if (code) {
    acCpPreview();
    document.getElementById("ac-f-code")?.focus();
  } else document.getElementById("ad-csec-h")?.focus({ preventScroll: true });
}
function acCpSave(old) {
  const { v, errs } = acCpRead(old);
  document.querySelectorAll("#ac-cpform [aria-invalid]").forEach((el) => admFieldErr(el, ""));
  errs.forEach(([k, msg]) => admFieldErr(document.getElementById("ac-f-" + k), msg));
  if (errs.length) {
    document.getElementById("ac-f-" + errs[0][0])?.focus();
    return admToast(`Fix the ${errs.length === 1 ? "highlighted field" : errs.length + " highlighted fields"} first`, "error");
  }
  let list = ccpCoupons.all().map((c) => ({ ...c }));
  const i = old ? list.findIndex((c) => ccpCoupons.norm(c.code) === ccpCoupons.norm(old)) : -1;
  if (v.sanad) list.forEach((c) => (c.sanad = false)); // Sanad offers one coupon at a time
  if (i >= 0) list[i] = { ...list[i], ...v };
  else list.unshift({ ...v, paused: false, made: Date.now(), by: authUser.name, seed: [] });
  // a new code keeps who used the old one
  if (old && ccpCoupons.norm(old) !== v.code) {
    try {
      const u = JSON.parse(localStorage.getItem(ccpCoupons.USES) || "{}");
      if (u[ccpCoupons.norm(old)]) {
        u[v.code] = u[ccpCoupons.norm(old)];
        delete u[ccpCoupons.norm(old)];
        localStorage.setItem(ccpCoupons.USES, JSON.stringify(u));
      }
    } catch (_) {}
  }
  ccpSiteSet("coupons", list);
  admState.cpEdit = "";
  admToast(i >= 0 ? `${v.code} saved` : `${v.code} made: students can use it${v.from && v.from > Date.now() ? ` from ${adDate(v.from)}` : " now"}`, "success");
  admRefreshEditor("coupons");
  document.getElementById("ac-cp-" + v.code)?.closest(".ac-cp")?.querySelector(".ac-cp-acts button")?.focus();
}
function acCpPause(code) {
  const list = ccpCoupons.all().map((c) => ({ ...c })),
    c = list.find((x) => ccpCoupons.norm(x.code) === ccpCoupons.norm(code));
  if (!c) return;
  c.paused = !c.paused;
  ccpSiteSet("coupons", list);
  admToast(c.paused ? `${c.code} paused: nobody can use it until you resume it` : `${c.code} works again`, "success");
  admRefreshEditor("coupons");
  [...document.querySelectorAll(`#ad-csec .ac-cp[aria-labelledby="ac-cp-${c.code}"] .ac-cp-acts button`)][2]?.focus();
}
async function acCpDelete(code) {
  const c = ccpCoupons.find(code);
  if (!c || !(await admConfirm({ title: `Delete ${c.code}?`, text: "Nobody can use it after this. Prices students already kept with it stay.", ok: "Delete", danger: true }))) return;
  ccpSiteSet("coupons", ccpCoupons.all().filter((x) => ccpCoupons.norm(x.code) !== ccpCoupons.norm(code)));
  admToast(`${c.code} deleted`, "success");
  admRefreshEditor("coupons", ".ad-csec-acts .ad-btn");
}
function acCpCopy(code) {
  const done = () => admToast(`${code} copied`);
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, () => admToast(code, "info"));
  else admToast(code, "info");
}

/* ===================================================================== STUDY ROOMS NOW */
// every room open now: the ones Admin → Watch sees live, and the rooms students made (saved in this browser) that are
// still open, even with nobody in them yet. Rooms students made can also be renamed and given another closing time.
function acRoomDefs() {
  let all = {},
    closed = {};
  try {
    all = JSON.parse(localStorage.getItem("ccp.rooms") || "{}") || {};
    closed = JSON.parse(localStorage.getItem("ccp.roomsClosed") || "{}") || {};
  } catch (_) {}
  const out = [],
    now = Date.now();
  Object.entries(all).forEach(([owner, list]) =>
    (list || []).forEach((def, i) => {
      const c = closed[def.id];
      if ((c && c.at >= (def.created || 0)) || (def.endsAt && now >= def.endsAt)) return; // ended, or its time is up
      out.push({ owner, i, def, all });
    }),
  );
  return out;
}
function acLiveRooms() {
  const live = typeof awRooms === "function" && typeof awLive === "function" ? awLive(awRooms()).map((r) => ({ s: r.sessions.find((x) => x.live) })).filter((x) => x.s) : [],
    defs = acRoomDefs();
  live.forEach((x) => {
    const id = String(x.s.room.id).replace(/^loc-/, "");
    x.d = x.s.room.local ? defs.find((d) => String(d.def.id) === id) || null : null;
    x.key = String(x.s.room.id);
  });
  defs.filter((d) => !live.some((x) => x.d === d)).forEach((d) => live.push({ s: null, d, key: "loc-" + d.def.id }));
  return live;
}
function acRoomsHTML() {
  const rows = acLiveRooms();
  const card = ({ s, d, key }) => {
    const room = s ? s.room : { name: d.def.name, course: d.def.course, private: d.def.private },
      people = s ? [...new Set(s.events.filter((e) => e.by && e.by.name).map((e) => e.by.name))] : [],
      k = adEsc(key),
      who = d ? (admUser(d.owner) || {}).name || (authUser && d.owner === authUser.academicId ? authUser.name : "a student") : "";
    const tools = d
      ? `<form class="ac-rename" onsubmit="event.preventDefault();acRoomRename('${k}',this)"><label class="ad-field"><span>Name</span><input name="n" value="${adEsc(d.def.name)}" maxlength="60" required></label><button type="submit" class="ad-btn ad-btn-ghost ad-btn-sm">${adI("check", 15)}Rename</button></form>
         <label class="ad-field ac-closes"><span>Closes</span><select onchange="acRoomHours('${k}',this.value)">${[1, 2, 3, 4].map((h) => { const t = d.def.created + h * 3600e3; return `<option value="${h}"${+d.def.hours === h ? " selected" : ""}${t <= Date.now() ? " disabled" : ""}>${h} hour${h > 1 ? "s" : ""} after it opened (${adClock(t)})</option>`; }).join("")}</select></label>`
      : `<p class="ad-muted-s ac-roomnote">${adI("info", 14)}<span>A room CCP shows on the homepage: rename it in Homepage → <a href="${admHref("content", "rooms")}" data-ad-go="content" data-ad-sub="rooms">Live rooms</a>.</span></p>`;
    return `<li class="ac-room"><div class="ac-room-top">${s ? `<span class="ad-live">${adI("dot", 10)}Live</span>` : `<span class="ad-chip">Open</span>`}<b>${adEsc(room.name)}</b><small>${adEsc(room.course || "")}${room.private ? " · private" : ""}${d ? ` · made by ${adEsc(who)} · opened ${adClock(d.def.created)} · closes ${adClock(d.def.endsAt)}` : ""}</small></div>
      <p class="ac-room-ppl">${adI("users", 14)}${people.length ? adEsc(people.slice(0, 6).join(", ")) + (people.length > 6 ? ` and ${people.length - 6} more` : "") : "Nobody in it right now"}</p>
      <div class="ac-room-tools">${tools}
        <span class="ac-room-end">${s ? `<a class="ad-btn ad-btn-ghost ad-btn-sm" href="${admHref("watch", s.id)}" data-ad-go="watch" data-ad-sub="${adEsc(s.id)}">${adI("eye", 15)}Watch</a>` : ""}<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ac-bad" onclick="acRoomEnd('${k}')">${adI("x", 15)}End room</button></span></div></li>`;
  };
  return `<header class="ad-csec-hd"><div><h2 id="ad-csec-h" tabindex="-1">${adI("rooms", 22)}Study rooms now</h2><p>Every study room open right now. Rooms students made close by themselves (1 to 4 hours after they open, or after 5 minutes with nobody in them); you can rename them, change when they close, or end any room.</p></div></header>
    ${rows.length ? `<ul class="ac-rooms">${rows.map(card).join("")}</ul>` : adEmpty("rooms", "No room is open", "Rooms show up here while they’re open.")}`;
}
function acRoomFind(key) {
  return acLiveRooms().find((x) => x.key === String(key)) || null;
}
// change a room a student made (its saved copy; the student's CCP puts it in place: js/room-life.js)
function acRoomPatch(key, patch) {
  const x = acRoomFind(key),
    d = x && x.d;
  if (!d) return null;
  Object.assign(d.all[d.owner][d.i], patch, { edited: { by: authUser.name, at: Date.now() } });
  try {
    localStorage.setItem("ccp.rooms", JSON.stringify(d.all));
  } catch (_) {}
  if (typeof awForget === "function") awForget();
  return d.all[d.owner][d.i];
}
function acRoomRename(key, form) {
  const name = form.n.value.trim().slice(0, 60);
  if (!name) return form.n.focus();
  const r = acRoomPatch(key, { name });
  if (!r) return admToast("That room has closed", "error");
  admToast(`Renamed: “${name}”`, "success");
  admRefreshEditor("roomsNow");
}
function acRoomHours(key, h) {
  const x = acRoomFind(key),
    d = x && x.d;
  if (!d) return;
  const endsAt = d.def.created + +h * 3600e3;
  if (endsAt <= Date.now()) return admToast("That time has already passed", "error");
  acRoomPatch(key, { hours: +h, endsAt });
  admToast(`It closes at ${adClock(endsAt)} now`, "success");
  admRefreshEditor("roomsNow");
}
function acRoomEnd(key) {
  const x = acRoomFind(key);
  if (!x || typeof awEndRoomNow !== "function") return;
  // a room nobody has been in yet has no recording: the same steps as Watch, for the room the student made
  if (!x.s) x.s = { room: { id: x.key, local: true, name: x.d.def.name, course: x.d.def.course } };
  const m = document.getElementById("auth-modal"),
    back = document.activeElement;
  m.innerHTML = `<div class="auth-box confirm-card ad-confirm aw-endbox" role="alertdialog" aria-modal="true" aria-labelledby="ac-end-t" aria-describedby="ac-end-p">
      <h3 id="ac-end-t">End “${adEsc(x.s.room.name)}”?</h3><p id="ac-end-p">It closes for everyone: the people in it are moved out and told that the CCP team ended it. The recording stays.</p>
      <label class="ad-field is-wide" for="ac-end-msg"><span>Message for the people in it <small>(optional)</small></span><textarea id="ac-end-msg" rows="3" maxlength="300" placeholder="e.g. This room was used to share exam answers."></textarea></label>
      <div class="confirm-row"><button type="button" class="lp-btn ghost" data-cf="0">Cancel</button><button type="button" class="lp-btn ad-cf-danger" data-cf="1">End room</button></div></div>`;
  m.classList.add("open");
  const finish = (yes) => {
    const msg = (document.getElementById("ac-end-msg") || {}).value || "";
    m.removeEventListener("click", onClick);
    document.removeEventListener("keydown", onKey, true);
    m.classList.remove("open");
    m.innerHTML = "";
    if (back && back.isConnected) back.focus({ preventScroll: true });
    if (yes) awEndRoomNow(x.s, msg.trim().slice(0, 300)); // the same as Watch → End room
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
  document.getElementById("ac-end-msg")?.focus();
}

/* ===================================================================== FILES (Resources) */
// everything in Resources: what students shared in this browser (public and private), and the shared ones already there
function acFiles() {
  const adm = resRead(RES_ADMIN_KEY),
    out = [];
  Object.entries(resRead(RES_KEY)).forEach(([owner, list]) => (list || []).forEach((r, j) => out.push({ ...r, _src: "st", _owner: owner, _j: j, author: (r.by && r.by.name) || "A student" })));
  RESOURCES.forEach((r, i) => {
    const o = adm["base:" + i] || {};
    if (!o.deleted) out.push({ ...r, ...o, id: "base:" + i, _src: "base", _i: i, vis: "public" });
  });
  return out;
}
function acFilesHTML() {
  const all = acFiles(),
    q = admState.fq.trim().toLowerCase(),
    f = admState.ff;
  const n = { all: all.length, public: all.filter((r) => r.vis !== "private" && !r.hidden).length, private: all.filter((r) => r.vis === "private").length, hidden: all.filter((r) => r.hidden).length };
  const list = all.filter((r) => (f === "all" || (f === "hidden" ? r.hidden : f === "private" ? r.vis === "private" : r.vis !== "private" && !r.hidden)) && (!q || [r.title, r.course, r.author, r.kind, r.file && r.file.name].join(" ").toLowerCase().includes(q)));
  const row = (r) => {
    const id = adEsc(r.id),
      file = r.file ? `${adI("file", 14)}${adEsc(r.file.name)} · ${ccpFiles.size(r.file.size)}` : r.link ? `${adI("link", 14)}${adEsc(r.link)}` : "";
    return `<li class="ac-file${r.hidden ? " is-hidden" : ""}" data-id="${id}"><div class="ac-file-main">
        <b>${adEsc(r.title)}</b>
        <small>${adEsc(resKind(r.kind).one || r.kind || "")} · ${adEsc(r.course || "")} · ${adEsc(r.author || "")}${r.at ? ` · ${adEsc(adDate(r.at))}` : ""}</small>
        ${file ? `<small class="ac-file-f">${file}</small>` : ""}
        <span class="ac-file-tags">${r.vis === "private" ? `<span class="ad-chip">${adI("lock", 13)}Private: only its owner</span>` : `<span class="ad-chip">${adI("globe", 13)}Public</span>`}${r.hidden ? `<span class="ad-chip ad-chip-hot">${adI("eyeOff", 13)}Hidden by the CCP team</span>` : ""}</span>
      </div>
      <div class="ac-file-acts">
        ${r.file ? `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="acFileGet('${id}')">${adI("download", 15)}Download</button>` : ""}
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="acFileRename('${id}')">${adI("pen", 15)}Rename</button>
        ${r._src === "st" ? `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="acFileVis('${id}')">${adI(r.vis === "private" ? "globe" : "lock", 15)}${r.vis === "private" ? "Make public" : "Make private"}</button>` : ""}
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="acFileHide('${id}')">${adI(r.hidden ? "eye" : "eyeOff", 15)}${r.hidden ? "Show it" : "Hide it"}</button>
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ac-bad" onclick="acFileDelete('${id}')">${adI("trash", 15)}Delete</button>
      </div></li>`;
  };
  return `<header class="ad-csec-hd"><div><h2 id="ad-csec-h" tabindex="-1">${adI("folder", 22)}Files</h2><p>Everything in Resources: links and uploaded files, public and private. Hidden ones stay with their owner, marked “Hidden by the CCP team”; nobody else sees them.</p></div></header>
    <div class="ad-toolbar">
      <label class="ad-search">${adI("search", 18)}<span class="ad-sr">Search files</span><input type="search" id="ac-fq" placeholder="Search titles, courses, names, files" value="${adEsc(admState.fq)}" oninput="admState.fq=this.value;acFilesRefresh()" autocomplete="off"></label>
      <div class="ad-seg" role="group" aria-label="Show">${[["all", "All"], ["public", "Public"], ["private", "Private"], ["hidden", "Hidden"]].map(([v, l]) => `<button type="button" aria-pressed="${f === v}" onclick="admState.ff='${v}';acFilesRefresh(this)">${l} <span>${n[v]}</span></button>`).join("")}</div>
    </div>
    <div id="ac-flist">${list.length ? `<ul class="ac-files">${list.map(row).join("")}</ul>` : adEmpty("folder", "Nothing here", q ? "No file matches your search." : "")}</div>`;
}
function acFilesRefresh(btn) {
  const sec = document.getElementById("ad-csec");
  if (!sec) return;
  const typing = document.activeElement && document.activeElement.id === "ac-fq",
    pos = typing ? document.activeElement.selectionStart : 0;
  admRefreshEditor("files");
  if (typing) {
    const i = document.getElementById("ac-fq");
    i.focus();
    i.setSelectionRange(pos, pos);
  } else if (btn) [...document.querySelectorAll("#ad-csec .ad-seg button")].find((b) => b.getAttribute("onclick") === btn.getAttribute("onclick"))?.focus();
}
const acFileFind = (id) => acFiles().find((r) => String(r.id) === String(id)) || null;
// change one file: a student's (in "ccp.res") or one of the shared ones (in "ccp.resAdmin")
function acFilePatch(r, patch) {
  if (r._src === "st") {
    const all = resRead(RES_KEY),
      list = all[r._owner] || [],
      j = list.findIndex((x) => x.id === r.id);
    if (j < 0) return;
    if (patch === null) list.splice(j, 1);
    else list[j] = { ...list[j], ...patch };
    if (list.length) all[r._owner] = list;
    else delete all[r._owner];
    localStorage.setItem(RES_KEY, JSON.stringify(all));
  } else {
    const adm = resRead(RES_ADMIN_KEY);
    adm[r.id] = { ...(adm[r.id] || {}), ...(patch === null ? { deleted: true } : patch) };
    localStorage.setItem(RES_ADMIN_KEY, JSON.stringify(adm));
  }
}
async function acFileGet(id) {
  const r = acFileFind(id);
  const blob = r && r.file ? await ccpFiles.get(r.file.id) : null;
  if (!blob) return admToast("This file isn’t kept in this browser", "error");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = r.file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function acFileRename(id) {
  const r = acFileFind(id);
  if (!r) return;
  const li = [...document.querySelectorAll("#ad-csec .ac-file")].find((x) => x.dataset.id === String(id));
  const main = li && li.querySelector(".ac-file-main b");
  if (!main) return;
  main.outerHTML = `<form class="ac-rename ac-rename-f" onsubmit="event.preventDefault();acFileRenameNow('${adEsc(id)}',this)"><label class="ad-field"><span class="ad-sr">New title</span><input name="n" value="${adEsc(r.title)}" maxlength="120" required></label><button type="submit" class="ad-btn ad-btn-primary ad-btn-sm">Save</button><button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="admRefreshEditor('files')">Cancel</button></form>`;
  const inp = li.querySelector(".ac-rename-f input");
  inp.focus();
  inp.select();
}
function acFileRenameNow(id, form) {
  const r = acFileFind(id),
    title = form.n.value.trim().slice(0, 120);
  if (!r || !title) return form.n.focus();
  acFilePatch(r, { title });
  admToast(`Renamed: “${title}”`, "success");
  admRefreshEditor("files");
}
function acFileVis(id) {
  const r = acFileFind(id);
  if (!r || r._src !== "st") return;
  const vis = r.vis === "private" ? "public" : "private";
  acFilePatch(r, { vis });
  admToast(vis === "private" ? `“${r.title}” is private: only its owner sees it` : `“${r.title}” is public`, "success");
  admRefreshEditor("files");
}
function acFileHide(id) {
  const r = acFileFind(id);
  if (!r) return;
  acFilePatch(r, { hidden: !r.hidden });
  admToast(r.hidden ? `“${r.title}” shows again` : `“${r.title}” is hidden from students`, "success");
  admRefreshEditor("files");
}
async function acFileDelete(id) {
  const r = acFileFind(id);
  if (!r || !(await admConfirm({ title: `Delete “${r.title}”?`, text: r.file ? "The file is deleted for everyone, its owner too." : "It’s deleted for everyone, its owner too.", ok: "Delete", danger: true }))) return;
  if (r.file && r._src === "st") ccpFiles.del(r.file.id);
  acFilePatch(r, null);
  admToast(`“${r.title}” deleted`, "success");
  admRefreshEditor("files");
}

/* ===================================================================== PRIVACY & TERMS (legal pages) */
// Owners/admins edit the Privacy Policy and Terms of Use here; the pages (privacy.html / terms.html) and this preview
// both render from js/legal-content.js, so they always match. In the feature roadmap this is owner-only.
ADM_SECS.push(
  { id: "privacyText", group: "Legal", key: "legalPrivacy", label: "Privacy Policy", ic: "shield", custom: true,
    data: () => ccpLegalData("privacy"), saved: () => ccpLegalData("privacy"), orig: () => CCP_LEGAL.privacy, apply: () => {},
    validate: () => acLegalValid("privacy"), render: () => acLegalHTML("privacy"),
    count: () => adPlural(ccpLegalData("privacy").sections.length, "section"), savedText: "the Privacy Policy page shows it the next time it’s opened" },
  { id: "termsText", group: "Legal", key: "legalTerms", label: "Terms of Use", ic: "file", custom: true,
    data: () => ccpLegalData("terms"), saved: () => ccpLegalData("terms"), orig: () => CCP_LEGAL.terms, apply: () => {},
    validate: () => acLegalValid("terms"), render: () => acLegalHTML("terms"),
    count: () => adPlural(ccpLegalData("terms").sections.length, "section"), savedText: "the Terms of Use page shows it the next time it’s opened" },
);
const acLegId = (which) => (which === "terms" ? "termsText" : "privacyText");
function acLegalHTML(which) {
  const id = acLegId(which),
    s = admSec(id),
    d = admWork(id),
    edited = ccpSiteHas(s.key),
    secs = d.sections || [];
  const head = `<header class="ad-csec-hd">
      <div><h2 id="ad-csec-h" tabindex="-1">${adI(s.ic, 22)}${adEsc(s.label)}</h2><p>What students read on the ${adEsc(s.label)} page (${which}.html). Changes show there the next time it’s opened.</p></div>
      <div class="ad-csec-acts">${edited ? `<span class="ad-chip ad-chip-brand">${adI("layout", 13)}Edited</span>` : `<span class="ad-chip">Original</span>`}
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ad-restore" onclick="admRestore('${id}')"${edited || admDirty(id) ? "" : " disabled"}>${adI("undo", 16)}Restore the original</button></div>
    </header>`;
  const hint = `<p class="ac-leg-hint">${adI("info", 15)}<span>Each line is a paragraph; a line that starts with <b>- </b> is a bullet; <b>**text**</b> is bold; <b>[words](link)</b> is a link — to a CCP page (<code>terms.html</code>, <code>support.html</code>) or a spot on this page (<code>#rules</code>); <b>{{keep}}</b> becomes how long recordings are kept. Sections are numbered for you, and the “On this page” list follows the headings.</span></p>`;
  return `${head}
    <div class="ad-cgrid">
      <div class="ad-editor" id="ad-editor" aria-label="${adEsc(s.label)}: edit">
        ${hint}
        <div class="ad-fields">
          <label class="ad-field" for="leg-updated"><span>Last updated</span><input id="leg-updated" type="date" value="${adEsc(d.updated)}" data-leg="updated"></label>
        </div>
        <label class="ad-field is-wide ac-leg-top" for="leg-lead"><span>The line under the title</span><textarea id="leg-lead" rows="3" data-leg="lead" placeholder="A short intro">${adEsc(d.lead)}</textarea></label>
        <label class="ad-field is-wide ac-leg-top" for="leg-sum"><span>“In short” <small>(one point per line)</small></span><textarea id="leg-sum" rows="5" data-leg="summary" placeholder="One short point per line">${adEsc((d.summary || []).join("\n"))}</textarea></label>
        <h3 class="ai-sub">Sections <small>(${adPlural(secs.length, "section")})</small></h3>
        ${secs.map((x, i) => acLegalSecHTML(x, i, secs.length)).join("")}
        <button type="button" class="ad-add" onclick="acLegalAdd('${which}')">${adI("plus", 18)}Add a section</button>
      </div>
      <aside class="ad-preview" aria-label="Preview"><p class="ad-preview-t">${adI("eye", 16)}Preview <span>the ${which}.html page</span></p><div class="ad-preview-body"><div class="ac-legal-pv" id="ad-preview">${ccpLegalRenderData(d)}</div></div></aside>
    </div>`;
}
function acLegalSecHTML(x, i, n) {
  return `<article class="ad-item is-open ac-leg-sec" data-i="${i}">
      <header class="ad-item-hd">
        <span class="ad-item-n">${i + 1}</span>
        <label class="ad-field ac-leg-h" for="leg-sec-h-${i}"><span class="ad-sr">Section ${i + 1} heading</span><input id="leg-sec-h-${i}" value="${adEsc(x.h)}" data-leg="sec-h" data-i="${i}" maxlength="90" placeholder="Heading"></label>
        <span class="ad-item-tools">
          <button type="button" class="ad-ib" onclick="acLegalMove('${""}',${i},-1)" aria-label="Move section ${i + 1} up"${i ? "" : " disabled"}>${adI("up", 17)}</button>
          <button type="button" class="ad-ib" onclick="acLegalMove('${""}',${i},1)" aria-label="Move section ${i + 1} down"${i < n - 1 ? "" : " disabled"}>${adI("down", 17)}</button>
          <button type="button" class="ad-ib ad-ib-bad" onclick="acLegalRemove(${i})" aria-label="Remove section ${i + 1}">${adI("trash", 17)}</button>
        </span>
      </header>
      <label class="ad-field is-wide" for="leg-sec-b-${i}"><span class="ad-sr">Section ${i + 1} text</span><textarea id="leg-sec-b-${i}" rows="5" data-leg="sec-body" data-i="${i}" placeholder="Write this section… (one line per paragraph; “- ” for a bullet)">${adEsc(x.body)}</textarea></label>
    </article>`;
}
const acLegWhich = () => (admState.sub === "termsText" ? "terms" : "privacy");
function acLegalDraft() {
  return admWork(acLegId(acLegWhich()));
}
let acLegT = 0;
function acLegalRepaintPreview() {
  clearTimeout(acLegT);
  acLegT = setTimeout(() => {
    const pv = document.getElementById("ad-preview");
    if (pv) pv.innerHTML = ccpLegalRenderData(acLegalDraft());
    admSaveBar();
    admPaintNav();
    admPaintCnav();
  }, 140);
}
document.addEventListener("input", (e) => {
  const el = e.target.closest && e.target.closest("#ad-csec [data-leg]");
  if (!el) return;
  const d = acLegalDraft(),
    k = el.dataset.leg;
  if (k === "updated") d.updated = el.value;
  else if (k === "lead") d.lead = el.value;
  else if (k === "summary") d.summary = el.value.split("\n");
  else if (k === "sec-h") (d.sections[+el.dataset.i] || {}).h = el.value;
  else if (k === "sec-body") (d.sections[+el.dataset.i] || {}).body = el.value;
  if (el.getAttribute("aria-invalid")) el.removeAttribute("aria-invalid");
  acLegalRepaintPreview();
});
function acLegalAdd(which) {
  const d = admWork(acLegId(which));
  d.sections.push({ id: "s" + Math.random().toString(36).slice(2, 7), h: "", body: "" });
  admRefreshEditor(acLegId(which), `#leg-sec-h-${d.sections.length - 1}`);
}
function acLegalMove(_which, i, dir) {
  const d = acLegalDraft(),
    j = i + dir;
  if (j < 0 || j >= d.sections.length) return;
  [d.sections[i], d.sections[j]] = [d.sections[j], d.sections[i]];
  admRefreshEditor(admState.sub, `.ac-leg-sec[data-i="${j}"] input`);
}
function acLegalRemove(i) {
  const d = acLegalDraft(),
    x = d.sections[i];
  d.sections.splice(i, 1);
  admToast(`Removed “${(x && x.h) || "section"}”. Discard to bring it back, or Save.`, "info");
  admRefreshEditor(admState.sub, d.sections.length ? `.ac-leg-sec[data-i="${Math.min(i, d.sections.length - 1)}"] input` : ".ad-add");
}
function acLegalValid(which) {
  const id = acLegId(which),
    d = admWork(id),
    bad = [];
  const need = (sel, okv) => {
    const el = document.querySelector(sel);
    if (el && !okv) {
      el.setAttribute("aria-invalid", "true");
      bad.push(el);
    }
  };
  need("#leg-updated", /^\d{4}-\d{2}-\d{2}$/.test(d.updated || ""));
  need("#leg-lead", (d.lead || "").trim());
  need("#leg-sum", (d.summary || []).some((x) => String(x).trim()));
  (d.sections || []).forEach((x, i) => need(`#leg-sec-h-${i}`, String(x.h || "").trim()));
  if (!(d.sections || []).length) {
    admToast("Add at least one section", "error");
    return false;
  }
  if (bad.length) {
    bad[0].focus && bad[0].focus();
    admToast(`Fill in the ${bad.length === 1 ? "highlighted field" : bad.length + " highlighted fields"} first`, "error");
  }
  return !bad.length;
}
