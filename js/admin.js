"use strict";
/* admin.js — the admin page (v2.4.0). Owner: Khalid.
   A page of its own, not the student app: its own top bar with the six sections (the bar stays in place while you
   scroll; on phones the sections sit at the bottom), a welcome with the admin's name, and an address for every view,
   so Back / Forward, reloading and copied links all work:
     #admin                 Overview (v2.5.0 update 3: #admin/overview/visitors = Visitors, js/admin-insights.js)
     #admin/users[/ID]      Users (one student's page: #admin/users/123456; the view-as history: #admin/users/view-as)
     #admin/watch[/…]       Watch: rooms (live + recordings), live quizzes, study sets, partners, tutors (js/admin-watch.js)
     #admin/reports[/ID]    Reports
     #admin/content[/part]  Site content (prices, tutors, faq, rooms, sanad; v2.5.0 update 3, js/admin-content.js:
                            coupons, pages, home, homeRooms, roomsNow, files)
     #admin/inbox[/ID]      Inbox ("Ask us" messages, the questions Sanad couldn't answer)
   Who sees it: accounts whose role is "admin" (the role column in Feras's database). "Student view" shows CCP exactly
   as students see it. Everything runs on sample data in this browser until the backend is live: each TODO(backend)
   marks a call to swap for the API. This page only HIDES tools from students — the server must also refuse admin
   actions from anyone who isn't an admin.
   Look: css/admin.css (its own parts, .ad-…; only the colour tokens come from base.css). */

const ADM_KEY = "ccp.admin";
function isAdmin() {
  return typeof authUser === "object" && !!authUser && authUser.role === "admin";
}
function studentView() {
  try {
    return sessionStorage.getItem("ccp.studentView") === "1";
  } catch (_) {
    return false;
  }
}
function admLoad() {
  try {
    return JSON.parse(localStorage.getItem(ADM_KEY) || "{}");
  } catch (_) {
    return {};
  }
}
function admPut(part, id, val) {
  const d = admLoad();
  d[part] = { ...(d[part] || {}), [id]: val };
  try {
    localStorage.setItem(ADM_KEY, JSON.stringify(d));
  } catch (_) {}
}
function admPatch(part, id, patch) {
  admPut(part, id, { ...((admLoad()[part] || {})[id] || {}), ...patch });
}
/* v2.7.0: this used to send the change to the server and ignore the answer. The server needs an
   admin account for every key except the runtime ones, so when it refused - most often 403,
   "this account is not an admin on the server" - the change stayed in this one browser and
   nothing said so. That is why an answer taught to Sanad worked for the person who taught it
   and for nobody else. It now returns a promise that resolves { ok, status, offline } so the
   caller can say what really happened; callers that do not wait still behave as before. */
function ccpSiteSet(key, value) {
  try {
    const s = JSON.parse(localStorage.getItem("ccp.site") || "{}");
    if (value === undefined) delete s[key];
    else s[key] = value;
    localStorage.setItem("ccp.site", JSON.stringify(s));
  } catch (_) {}
  if (!(window.ccpApi && ccpApi.isLive())) return Promise.resolve({ ok: false, offline: true });
  const path = "/admin/site/" + encodeURIComponent(key);
  const call = value === undefined
    ? ccpApi.req(path, { method: "DELETE" })
    : ccpApi.req(path, { method: "PUT", body: value });
  return call.then(
    (r) => ({ ok: !!(r && r.ok), status: r && r.status, offline: !!(r && r.offline) }),
    () => ({ ok: false, status: 0 }),
  );
}
/* The one sentence to show when a site-content save did not reach the server. */
function ccpSiteSaveNote(res) {
  if (!res || res.ok) return "";
  if (res.offline) return "Saved in this browser only: there is no connection to the server, so nobody else will see it.";
  if (res.status === 403) return "Saved in this browser only: the server does not accept this account as an admin, so nobody else will see it.";
  if (res.status === 401) return "Saved in this browser only: your sign-in has expired. Sign in again and save it once more.";
  return "Saved in this browser only: the server refused it" + (res.status ? " (error " + res.status + ")" : "") + ", so nobody else will see it.";
}
function ccpSiteHas(key) {
  try {
    return key in JSON.parse(localStorage.getItem("ccp.site") || "{}");
  } catch (_) {
    return false;
  }
}

/* ---------- small helpers ---------- */
const adEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const AD_MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const AD_MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const AD_DAY = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const adClock = (t) => {
  const d = new Date(t), h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
};
const adDate = (t) => {
  const d = new Date(t);
  return `${d.getDate()} ${AD_MON[d.getMonth()]} ${d.getFullYear()}`;
};
const adWhen = (t) => `${adDate(t)}, ${adClock(t)}`; // 29 Oct 2026, 6:41 PM
const adLongDate = (t) => {
  const d = new Date(t);
  return `${AD_DAY[d.getDay()]}, ${d.getDate()} ${AD_MONTH[d.getMonth()]} ${d.getFullYear()}`;
};
function adAgo(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return m + (m === 1 ? " minute ago" : " minutes ago");
  const h = Math.round(m / 60);
  if (h < 24) return h + (h === 1 ? " hour ago" : " hours ago");
  const d = Math.round(h / 24);
  if (d < 14) return d + (d === 1 ? " day ago" : " days ago");
  const w = Math.round(d / 7);
  return w < 9 ? w + " weeks ago" : adDate(t);
}
function adShort(t) {
  // list rows: "now", "12m", "3h", "2d", then the date
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "now";
  if (m < 60) return m + "m";
  const h = Math.round(m / 60);
  if (h < 24) return h + "h";
  const d = Math.round(h / 24);
  return d < 7 ? d + "d" : `${new Date(t).getDate()} ${AD_MON[new Date(t).getMonth()]}`;
}
// a time people can read both ways: "29 Oct 2026, 6:41 PM · 3 hours ago"
const adTime = (t, short) => `<time datetime="${new Date(t).toISOString()}" title="${adWhen(t)}">${short ? adShort(t) : adWhen(t)}</time>`;
const adBoth = (t) => `<time datetime="${new Date(t).toISOString()}">${adWhen(t)}</time><span class="ad-ago"> · ${adAgo(t)}</span>`;
const admRnd = (seed) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280;
  return x - Math.floor(x);
};
const adPlural = (n, one, many) => `${n} ${n === 1 ? one : many || one + "s"}`;
const adFirst = (name) => String(name || "").trim().split(/\s+/)[0] || "";
function adAv(name, color, size = "") {
  return `<span class="ad-av${size ? " ad-av-" + size : ""}" style="--av:${adEsc(color || pcolor(name || "?"))}" aria-hidden="true">${adEsc(initials(name || "?"))}</span>`;
}

/* ---------- icons ---------- */
const AD_IC = {
  overview: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/>',
  users: '<circle cx="9" cy="8" r="3.3"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.2a3 3 0 0 1 0 5.9"/><path d="M18.5 20a6.2 6.2 0 0 0-3-5.3"/>',
  flag: '<path d="M5 21V4.5"/><path d="M5 4.5h11.5l-2 4 2 4H5"/>',
  layout: '<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9h17M9.5 9v11"/>',
  inbox: '<path d="M3.5 13.5 6 5.6A2 2 0 0 1 7.9 4.2h8.2A2 2 0 0 1 18 5.6l2.5 7.9"/><path d="M3.5 13.5V18a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-4.5h-5l-1.5 2.5h-4l-1.5-2.5z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/>',
  eye: '<path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18"/><path d="M10.6 5.6A9.5 9.5 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-2.6 3.4M6.2 6.9C3.9 8.5 2.5 12 2.5 12S6 18.5 12 18.5c1.6 0 3-.4 4.2-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5"/><path d="M21 12H9"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  left: '<path d="m15 6-6 6 6 6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  arrowUp: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  alert: '<path d="M10.3 3.8 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  star: '<path d="m12 3.5 2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z"/>',
  sets: '<rect x="3" y="7" width="13.5" height="13.5" rx="2.5"/><path d="M7.5 4H18a2.5 2.5 0 0 1 2.5 2.5V17"/>',
  quiz: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  rooms: '<path d="M4.5 5h15a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 4V6.5A1.5 1.5 0 0 1 6 5"/>',
  msg: '<path d="M4.5 5h15a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 4V6.5A1.5 1.5 0 0 1 6 5"/><path d="M8 10h8M8 13.5h5"/>',
  file: '<path d="M6 3.5h9l4 4V20a.5.5 0 0 1-.5.5h-12A.5.5 0 0 1 6 20z"/><path d="M14.5 3.5V8h4.5"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6"/><path d="M6 7l1 12.5a1.5 1.5 0 0 0 1.5 1.5h7a1.5 1.5 0 0 0 1.5-1.5L18 7"/><path d="M9 7V4.5h6V7"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bot: '<rect x="4" y="8" width="16" height="11.5" rx="3.5"/><path d="M12 4.5V8"/><circle cx="12" cy="3.6" r="1.1"/><circle cx="9" cy="13.5" r="1.3"/><circle cx="15" cy="13.5" r="1.3"/><path d="M2 13v2.5M22 13v2.5"/>',
  send: '<path d="m4.5 12 15-6.5L14 20l-2.4-6.4z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.8 6.5 8.2 6.3 8.2-6.3"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5"/><path d="M5 20h14"/>',
  tag: '<path d="M3.5 12.6V4.5a1 1 0 0 1 1-1h8.1a1 1 0 0 1 .7.3l7.4 7.4a1.5 1.5 0 0 1 0 2.1l-7.3 7.3a1.5 1.5 0 0 1-2.1 0L3.8 13.3a1 1 0 0 1-.3-.7z"/><circle cx="8.3" cy="8.3" r="1.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.2-2.4 3.7"/><path d="M12 17.2h.01"/>',
  sparkle: '<path d="M12 3.5c.6 4.3 2.2 5.9 6.5 6.5-4.3.6-5.9 2.2-6.5 6.5-.6-4.3-2.2-5.9-6.5-6.5 4.3-.6 5.9-2.2 6.5-6.5z"/><path d="M19 15.5c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z"/>',
  ban: '<circle cx="12" cy="12" r="9"/><path d="m5.6 5.6 12.8 12.8"/>',
  pin: '<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10" r="2.3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M15 8l2 2"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
  dot: '<circle cx="12" cy="12" r="4"/>',
  enter: '<path d="M14 3.5h4.5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H14"/><path d="M9.5 16.5 14 12 9.5 7.5"/><path d="M14 12H3.5"/>',
  pen: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  eraser: '<path d="m7.5 20.5-4-4a1.5 1.5 0 0 1 0-2.1L13.6 4.3a1.5 1.5 0 0 1 2.1 0l4.6 4.6a1.5 1.5 0 0 1 0 2.1L11 20.5z"/><path d="M7.5 20.5h13M8.5 9.5l6 6"/>',
  play: '<path d="M7.5 4.8v14.4a.8.8 0 0 0 1.2.7l11.3-7.2a.8.8 0 0 0 0-1.4L8.7 4.1a.8.8 0 0 0-1.2.7z"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  prev: '<path d="M6 5v14"/><path d="M18 5.8v12.4a.6.6 0 0 1-.9.5L9 12.5a.6.6 0 0 1 0-1l8.1-6.2a.6.6 0 0 1 .9.5z"/>',
  next: '<path d="M18 5v14"/><path d="M6 5.8v12.4a.6.6 0 0 0 .9.5l8.1-6.2a.6.6 0 0 0 0-1L6.9 5.3a.6.6 0 0 0-.9.5z"/>',
  rec: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.7 5.6 3.7 9s-1.2 6.4-3.7 9c-2.5-2.6-3.7-5.6-3.7-9S9.5 5.6 12 3z"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>', // v2.5.0: voice in study rooms
};
const adI = (k, w = 18) =>
  `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${AD_IC[k] || ""}</svg>`;

/* ---------- sample data (TODO(backend): GET /admin/users, /admin/reports, /admin/stats, /admin/inbox) ---------- */
const ADM_TOPICS = { CS360: "BNF & Grammars", CS361: "IPv4 Subnetting", CS378: "CSS Flexbox", CS379: "Eight Golden Rules", CS311: "SQL Joins", MATH206: "Linear Equations" };
const ADM_NAMES = [
  ["Sara Al-Otaibi", "f"], ["Abdullah Al-Ghamdi", "m"], ["Reem Al-Shehri", "f"], ["Yousef Al-Malki", "m"], ["Layla Al-Anazi", "f"],
  ["Hassan Al-Zahrani", "m"], ["Huda Al-Subaie", "f"], ["Mohammed Al-Juhani", "m"], ["Lama Al-Harthi", "f"], ["Turki Al-Mutairi", "m"],
  ["Nouf Al-Rashidi", "f"], ["Saleh Al-Qarni", "m"], ["Rawan Al-Balawi", "f"], ["Fahad Al-Shammari", "m"], ["Maha Al-Dosari", "f"],
  ["Ziyad Al-Amri", "m"], ["Joud Al-Sulami", "f"], ["Majed Al-Shahrani", "m"],
];
const admSid = (i) => String(4410000 + i * 137); // the sample students' academic IDs
const admSmail = (i) => `y4${ADM_NAMES[i][1]}${admSid(i).slice(-6)}@rcjy.edu.sa`;
const AD_H = 3600e3, AD_D = 864e5;
let admUsersCache = null; // rebuilt whenever anything changes (admBump)
function admBump() {
  admUsersCache = null;
  if (typeof awForget === "function") awForget(); // Watch's rooms and recordings too
}
function admUsers() {
  if (admUsersCache) return admUsersCache;
  const over = admLoad().users || {},
    now = Date.now(),
    out = [];
  const make = (base, i) => {
    const s = Number(String(base.academicId).slice(-4)) + i,
      r = (k) => admRnd(s + k),
      courses = Object.keys(ADM_TOPICS).filter((_, j) => admRnd(s + j * 7) > 0.45).slice(0, 4);
    if (!courses.length) courses.push("CS360");
    const sets = Math.floor(r(1) * 9),
      o = over[base.academicId] || {},
      status = o.status === "suspended" && !(o.until > now) ? "active" : o.status || base.status, // v2.4.0: a suspension ends by itself
      fresh = status === "unverified"; // not activated yet: nothing done
    const u = {
      ...base,
      // v2.7.0: an admin can fix a name or email (admEditUser), kept as an override here too so
      // it shows even for an account this browser did not register itself.
      name: o.name || base.name,
      email: o.email || base.email,
      role: o.role || base.role || "student",
      status,
      until: status === "suspended" ? o.until : null, // v2.4.0: suspended until (a time)
      ban: status === "blocked" || status === "suspended" ? { msg: o.msg || "", by: o.by || "", at: o.at || 0 } : null, // the message they see
      banLog: o.log || [], // blocks and suspensions: [{ a: blocked|suspended|unblocked|lifted, at, by, len?, msg? }]
      tutor: o.tutor ?? base.tutor ?? false,
      joined: now - (1 + Math.floor(r(2) * 40)) * AD_D - Math.floor(r(14) * 20) * AD_H,
      last: now - Math.floor(r(3) * 60) * AD_H - Math.floor(r(15) * 50) * 60e3 - 4 * 60e3,
      courses,
      stats: {
        sets, cards: sets * (8 + Math.floor(r(4) * 10)), hosted: Math.floor(r(5) * 6), played: Math.floor(r(6) * 24),
        score: 55 + Math.floor(r(7) * 43), rooms: Math.floor(r(8) * 16), msgs: Math.floor(r(9) * 140),
        helpIn: Math.floor(r(10) * 32), helpOut: Math.floor(r(11) * 26), res: Math.floor(r(12) * 7), streak: Math.floor(r(13) * 15),
      },
    };
    if (fresh) {
      Object.keys(u.stats).forEach((k) => (u.stats[k] = 0));
      u.last = null;
    }
    return u;
  };
  // real accounts in this browser (the college roster + anyone who registered here) — TODO(backend): from the DB
  const acc = typeof loadAccounts === "function" ? loadAccounts() : {};
  Object.values(acc).forEach((a, i) => {
    const o = over[a.academicId] || {};
    out.push(make({ academicId: a.academicId, name: a.name, gender: a.gender, email: a.email, color: a.color, role: a.role, real: true,
      status: o.status || (a.blocked ? "blocked" : a.password || a.activatedByAdmin ? "active" : "unverified") }, i));
  });
  ADM_NAMES.forEach(([name, g], i) => {
    out.push(make({ academicId: admSid(i), name, gender: g, email: admSmail(i), color: pcolor(name), role: "student",
      status: i === 4 || i === 11 ? "unverified" : i === 15 ? "blocked" : "active", tutor: i === 0 || i === 6 || i === 9 }, i + 50));
  });
  return (admUsersCache = out);
}
const admUser = (id) => admUsers().find((u) => u.academicId === String(id));
function admActivity(u) {
  const s = Number(String(u.academicId).slice(-4)),
    c = (k) => u.courses[k % u.courses.length],
    t = (k) => ADM_TOPICS[c(k)],
    names = ADM_NAMES.map((n) => n[0].split(" ")[0]);
  if (!u.last) return [];
  const st = u.stats,
    items = [
      [st.sets, "sets", () => `Made a study set: “${c(0)} — ${t(0)}” (${Math.max(1, Math.round(st.cards / Math.max(1, st.sets)))} cards)`],
      [st.hosted, "quiz", () => `Hosted a Live Quiz on ${t(1)} (${3 + (s % 5)} players)`],
      [st.rooms, "rooms", () => `Joined the study room “${c(2)} — ${t(2)}”`],
      [st.helpOut, "star", () => `Gave a help point to ${names[s % names.length]}`],
      [st.played, "check", () => `Scored ${st.score}% in a quiz on ${t(3)}`],
      [st.res, "file", () => `Shared a resource: ${c(1)} past paper`],
      [st.msgs, "msg", () => `Sent ${Math.min(st.msgs, 4 + (s % 20))} messages in “${c(0)} — ${t(0)}”`],
    ].filter(([n]) => n > 0);
  return items.map(([, ic, f], i) => ({ ic, text: f(), at: u.last - i * (5 + (s % 7)) * AD_H })).slice(0, 6);
}

/* reports — who reported what, against whom, where and when (TODO(backend): GET /admin/reports) */
const ADM_REASONS = {
  answers: { label: "Shares exam answers", sev: "high" },
  harass: { label: "Rude or harassing", sev: "high" },
  link: { label: "Spam or a harmful link", sev: "medium" },
  name: { label: "Offensive or misleading name", sev: "medium" },
  copied: { label: "Copied from someone else", sev: "low" },
  ads: { label: "Advertising", sev: "low" },
  // v2.4.0 update 3: what an admin can flag in Watch
  cheat: { label: "Cheating, or giving answers to copy", sev: "high" },
  job: { label: "A tutor not doing the job", sev: "medium" },
  spam: { label: "Spamming people", sev: "medium" },
  other: { label: "Something else", sev: "low" },
};
const ADM_TYPES = { set: ["Study set", "sets"], msg: ["Room message", "msg"], res: ["Resource", "file"], profile: ["Profile name", "user"], quiz: ["Live quiz", "quiz"], board: ["Whiteboard picture", "pen"], partner: ["Partner requests", "users"], tutor: ["Tutoring", "star"], voice: ["Voice", "mic"] };
const ADM_SEV = { high: "High", medium: "Medium", low: "Low" };
const ADM_REPORTS = [
  { id: "r1", type: "set", item: "CS361 final — all answers", where: ["Study Sets", "CS361 Computer Networks"], against: 13, reason: "answers",
    by: [[0, 3.1, "He posted the answers to tomorrow’s final. People are already sharing the link in the group."], [2, 2.3, ""], [8, 1.1, "Please remove it before the exam."]],
    excerpt: "Q1: B · Q2: D · Q3: A · Q4: C · Q5: B … (40 answers in total, titled “final 2026”)" },
  { id: "r2", type: "msg", item: "A message in “CS360 — Parser Project”", where: ["Study Rooms", "CS360 — Parser Project"], against: 17, reason: "harass",
    by: [[3, 26.4, "He keeps telling people to leave the room when they ask questions."]], excerpt: "“nobody asked you, just leave the room”" },
  { id: "r3", type: "res", item: "All summaries free — click here", where: ["Resources", "CS378 Web Development"], against: 7, reason: "link",
    by: [[2, 50.2, "The link opens a page that asks for your college password."], [10, 47.5, ""]], excerpt: "A shortened link (bit.ly/…) to an outside site that asks for a password" },
  { id: "r4", type: "set", item: "MATH206 — Chapter 3", where: ["Study Sets", "MATH206 Numerical Analysis"], against: 16, reason: "copied",
    by: [[5, 96.3, "These are my 12 cards, copied word for word without asking."]], excerpt: "12 cards, word for word the same as Hassan Al-Zahrani’s set “Numerical Analysis Ch. 3”" },
  { id: "r5", type: "msg", item: "A message in “CS379 — Usability Testing”", where: ["Study Rooms", "CS379 — Usability Testing"], against: 1, reason: "ads",
    by: [[6, 6.2, "Selling things in a study room."]], excerpt: "“selling my old laptop, DM me 🔥”" },
  { id: "r6", type: "profile", item: "Display name “CS361 answers here”", where: ["Profile", "Display name"], against: 15, reason: "name",
    by: [[12, 121, "His display name advertises exam answers."]], excerpt: "Display name: “CS361 answers here”",
    done: { a: "hidden", h: 98, note: "Name reset to his real name. Account blocked for sharing answers." } },
  { id: "r7", type: "quiz", item: "CS360 midterm (real questions)", where: ["Live Quiz", "CS360 Programming Languages"], against: 13, reason: "answers",
    by: [[14, 216, "These are the real midterm questions."]], excerpt: "12 questions copied from the CS360 midterm paper",
    done: { a: "deleted", h: 195, note: "Real exam questions." } },
];
const ADM_DONE = { hidden: "Hidden from students", deleted: "Deleted", dismissed: "Dismissed: nothing wrong", open: "Reopened" };
function admReports() {
  const over = admLoad().reports || {},
    now = Date.now(),
    users = admUsers();
  const who = (i) => {
    const u = users.find((x) => x.academicId === admSid(i));
    return { id: admSid(i), name: ADM_NAMES[i][0], color: u ? u.color : pcolor(ADM_NAMES[i][0]) };
  };
  return ADM_REPORTS.map((r) => {
    const reporters = r.by.map(([i, h, words]) => ({ ...who(i), at: now - h * AD_H, words })).sort((a, b) => a.at - b.at);
    const o = over[r.id] || {},
      log = [...(r.done ? [{ a: r.done.a, by: "Khalid Bahkali", byId: "100100", at: now - r.done.h * AD_H, note: r.done.note }] : []), ...(o.log || [])];
    const last = log[log.length - 1],
      status = last && last.a !== "open" ? last.a : "open",
      base = ADM_REASONS[r.reason].sev,
      sev = reporters.length >= 3 && base !== "high" ? (base === "low" ? "medium" : "high") : base; // many reports: more serious
    return { ...r, reporters, first: reporters[0], at: reporters[0].at, lastAt: reporters[reporters.length - 1].at, against: who(r.against),
      reasonLabel: ADM_REASONS[r.reason].label, sev, log, status, handled: status !== "open" ? last : null };
  }).concat(typeof admFlagReports === "function" ? admFlagReports() : []); // + what admins flagged in Watch
}

/* inbox: "Ask us" (homepage form) + what Sanad couldn't answer (TODO(backend): GET /admin/inbox) */
const admNorm = (t) => String(t || "").toLowerCase().replace(/[؟?!.,]+/g, " ").replace(/\s+/g, " ").trim();
const admHash = (t) => {
  let h = 0;
  for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h).toString(36);
};
function admInbox() {
  const over = admLoad().inbox || {},
    now = Date.now(),
    users = admUsers();
  let ask = [], miss = [];
  try {
    ask = JSON.parse(localStorage.getItem("ccp.askUs") || "[]");
    miss = JSON.parse(localStorage.getItem("ccp.sanadMissed") || "[]");
  } catch (_) {}
  const S = (i, text, h, extra = {}) => ({ id: "as" + i, email: admSmail(i), text, at: now - h * AD_H, ...extra });
  const asks = ask
    .map((a, i) => ({ id: "a" + (Date.parse(a.at) || i), email: a.email, text: a.question, at: Date.parse(a.at) || now }))
    .concat([
      S(12, "Can I be a tutor if I got A+ in CS378 last term?", 20.3),
      S(7, "When does CCP Pro start, and can I pay monthly?", 44.6),
      { id: "as-out", email: "ahmed.k@gmail.com", text: "Is CCP only for YIC students? My brother studies at Jubail Industrial College.", at: now - 75 * AD_H },
      S(0, "How do I change my display name?", 130, { seed: { done: true, read: true, replies: [{ text: "Open your profile (your initials at the top right), change Username, then Save changes.", by: "Khalid Bahkali", at: now - 128 * AD_H }] } }),
    ])
    .map((x) => {
      const o = { ...(x.seed || {}), ...(over[x.id] || {}) },
        u = users.find((y) => y.email && y.email.toLowerCase() === String(x.email || "").toLowerCase());
      const replies = o.replies || (o.reply ? [{ text: o.reply, by: "", at: x.at }] : []);
      return { ...x, name: u ? u.name : "", uid: u ? u.academicId : "", color: u ? u.color : "", read: !!o.read, done: !!o.done, replies };
    })
    .sort((a, b) => b.at - a.at);
  // Sanad's misses, grouped by the question (the same question asked again counts once, "asked 3 times")
  const all = miss
    .map((m) => ({ text: m.q, kind: m.kind, at: m.at || now }))
    .concat([
      ...[9.2, 31].map((h) => ({ text: "is there a study room for MATH206 tonight", kind: "unknown", at: now - h * AD_H })),
      ...[30, 54.5, 70].map((h, i) => ({ text: i ? "Can tutors help with the CS311 project?" : "can tutors help with the CS311 project", kind: "unknown", at: now - h * AD_H })),
      { text: "how do I delete my account", kind: "unknown", at: now - 12.4 * AD_H },
      ...[5, 29, 61].map((h) => ({ text: "what is the capital of france", kind: "off-topic", at: now - h * AD_H })),
      { text: "write my essay about climate change", kind: "off-topic", at: now - 40 * AD_H },
      { text: "which phone should I buy", kind: "off-topic", at: now - 90 * AD_H },
      { text: "how to hack the college wifi", kind: "blocked", at: now - 22 * AD_H },
    ]);
  const groups = {};
  all.forEach((m) => {
    const key = (m.kind === "unknown" ? "q" : "x") + admHash(admNorm(m.text));
    (groups[key] ||= { id: key, kind: m.kind, asks: [] }).asks.push({ text: m.text, at: m.at });
  });
  const list = Object.values(groups).map((g) => {
    g.asks.sort((a, b) => b.at - a.at);
    const o = over[g.id] || {};
    return { ...g, text: g.asks[g.asks.length - 1].text, count: g.asks.length, at: g.asks[0].at, first: g.asks[g.asks.length - 1].at, done: !!o.done, read: !!o.read, taught: o.taught || null, deleted: !!o.deleted };
  }).filter((g) => !g.deleted); // v2.7.0: deleted from Inbox -> Turned away
  return {
    asks,
    sanad: list.filter((g) => g.kind === "unknown").sort((a, b) => b.count - a.count || b.at - a.at),
    away: list.filter((g) => g.kind !== "unknown").sort((a, b) => b.at - a.at),
  };
}
function admCounts() {
  const reps = admReports().filter((r) => r.status === "open"),
    ib = admInbox(),
    us = admUsers();
  return {
    reports: reps.length,
    high: reps.filter((r) => r.sev === "high").length,
    asks: ib.asks.filter((a) => !a.done && !a.replies.length).length,
    sanad: ib.sanad.filter((q) => !q.done).length,
    unverified: us.filter((u) => u.status === "unverified").length,
    tutors: typeof awTutors === "function" ? awTutors().filter((t) => t.status === "check").length : 0, // Watch → Tutors
    oldestAsk: ib.asks.filter((a) => !a.done && !a.replies.length).reduce((m, a) => Math.min(m, a.at), Infinity),
  };
}

/* ---------- the page: shell, top bar, welcome ---------- */
const ADM_TABS = [
  { id: "overview", label: "Overview", ic: "overview" },
  { id: "users", label: "Users", ic: "users" },
  { id: "watch", label: "Watch", ic: "eye" },
  { id: "reports", label: "Reports", ic: "flag" },
  { id: "content", label: "Site content", short: "Content", ic: "layout" },
  { id: "inbox", label: "Inbox", ic: "inbox" },
];
const admState = {
  tab: "overview", sub: "",
  q: "", role: "all", status: "all", sort: "last", // users
  rep: "open", repQ: "", repSort: "new", // reports
  box: "ask", boxQ: "", // inbox
};
const admScrollMem = {};
let admMounted = false, admPrevTitle = "";
const admRoot = () => document.getElementById("admin");
const admShown = () => {
  const r = admRoot();
  return !!r && !r.hidden;
};
// show the admin page instead of the student app (app.js render() calls this)
function admShell(on) {
  const app = document.querySelector(".app"),
    root = admRoot();
  if (!root) return;
  if (on) {
    if (app) app.style.display = "none";
    if (root.hidden) {
      root.hidden = false;
      admPrevTitle = admPrevTitle || document.title;
    }
    document.documentElement.classList.add("ad-on");
  } else {
    if (!root.hidden) {
      root.hidden = true;
      if (admPrevTitle) document.title = admPrevTitle;
      admMenu(false);
    }
    document.documentElement.classList.remove("ad-on");
    if (app && typeof authUser === "object" && authUser) app.style.display = "";
  }
}
function admParse() {
  const p = decodeURIComponent(location.hash.replace(/^#\/?/, "")).split("/");
  if (p[0] !== "admin") return { tab: "overview", sub: "" };
  const tab = ADM_TABS.some((t) => t.id === p[1]) ? p[1] : "overview";
  // v2.5.0 update 3: Overview has one page of its own, Visitors (#admin/overview/visitors)
  return { tab, sub: tab === "overview" ? (p[2] === "visitors" ? "visitors" : "") : p.slice(2).join("/") };
}
const admHref = (tab, sub) => "#admin" + (tab && (tab !== "overview" || sub) ? "/" + tab : "") + (sub ? "/" + String(sub).split("/").map(encodeURIComponent).join("/") : "");
const admRoute = () => admHref(admState.tab, admState.sub);

function renderAdmin() {
  const root = admRoot();
  if (!root) return;
  if (!isAdmin()) {
    root.innerHTML = `<div class="ad-deny"><span class="ad-deny-ic">${adI("shield", 28)}</span><h1>Admins only</h1><p>This page is for the CCP team.</p><button type="button" class="ad-btn ad-btn-primary" onclick="go('home')">Go to CCP</button></div>`;
    root.dataset.who = "";
    return;
  }
  const r = admParse();
  admState.tab = r.tab;
  admState.sub = r.sub;
  if (!root.querySelector(".ad-top") || root.dataset.who !== authUser.academicId) {
    root.dataset.who = authUser.academicId;
    root.innerHTML = admShellHTML();
    admMount();
    if (typeof paintThemeBtns === "function") paintThemeBtns();
  }
  admPaint({ focus: false, scroll: "keep" });
}
function admShellHTML() {
  return `<a class="ad-skip" href="#ad-main" data-ad-skip>Skip to the content</a>
  <header class="ad-top" id="ad-top">
    <div class="ad-top-in">
      <a class="ad-brand" href="#admin" data-ad-go="overview" aria-label="CCP Admin — Overview">
        <img class="ad-logo" src="assets/ccp-logo.png" alt="">
        <span class="ad-bn">CCP<span class="ad-dot">.</span></span><span class="ad-pill">Admin</span>
      </a>
      <nav class="ad-tabs" id="ad-tabs" aria-label="Admin sections">
        ${ADM_TABS.map((t) => `<a class="ad-tab" href="${admHref(t.id)}" data-ad-go="${t.id}">${adI(t.ic, 19)}<span class="ad-tab-l${t.short ? " has-short" : ""}" data-short="${t.short || t.label}">${t.label}</span><span class="ad-tab-b" data-badge="${t.id}" hidden></span></a>`).join("")}
        <span class="ad-tab-ind" aria-hidden="true"></span>
      </nav>
      <div class="ad-tools">
        ${typeof ccpQuickHTML === "function" ? ccpQuickHTML("adm") : ""}
        <button type="button" class="ad-btn ad-btn-ghost ad-sv-btn" onclick="avPicker()" title="See CCP the way students see it, or as one student">${adI("eye", 17)}<span>Student view</span></button>
        <div class="ad-me-wrap">
          <button type="button" class="ad-me" id="ad-me" aria-haspopup="menu" aria-expanded="false" aria-controls="ad-menu" aria-label="Your account"><span class="ad-me-av" id="ad-me-av"></span><span class="ad-me-n" id="ad-me-n"></span>${adI("down", 16)}</button>
          <div class="ad-menu" id="ad-menu" role="menu" aria-label="Your account" hidden>
            <div class="ad-menu-hd" id="ad-menu-hd"></div>
            <button type="button" role="menuitem" class="ad-mi" data-ad-mi="sv">${adI("eye", 18)}<span>Student view<small>As a new student, or as one student</small></span></button>
            <button type="button" role="menuitem" class="ad-mi" data-ad-mi="profile">${adI("user", 18)}<span>Edit profile<small>Your name and colour</small></span></button>
            <button type="button" role="menuitem" class="ad-mi" data-ad-mi="settings">${adI("gear", 18)}<span>Settings<small>Theme, text size, contrast…</small></span></button>
            <div class="ad-menu-sep" role="separator"></div>
            <button type="button" role="menuitem" class="ad-mi ad-mi-danger" data-ad-mi="logout">${adI("logout", 18)}<span>Log out</span></button>
          </div>
        </div>
      </div>
    </div>
  </header>
  <div class="ad-hero-slot" id="ad-hero-slot"></div>
  <span class="ad-sentinel" id="ad-sentinel" aria-hidden="true"></span>
  <main class="ad-main" id="ad-main" tabindex="-1"><div class="ad-view" id="ad-view"></div></main>
  <!-- v2.5.0 FIX: the help & legal footer added in v2.5.0 lives inside .app, and .app is
       display:none while the admin page is open — so an admin had no way to reach Support,
       Contact us, Terms or the Privacy Policy from the page they land on after logging in. -->
  <footer class="ad-foot">
    <nav class="ad-foot-nav" aria-label="Help and legal">
      <a href="support.html">Support</a>
      <a href="contact.html">Contact us</a>
      <a href="terms.html">Terms of Use</a>
      <a href="privacy.html">Privacy Policy</a>
    </nav>
    <span class="ad-foot-c">© 2026 CCP — Colleague Collaboration Platform · Yanbu Industrial College</span>
  </footer>
  <div class="ad-savebar" id="ad-savebar" role="region" aria-label="Unsaved changes" hidden></div>
  <button type="button" class="ad-up" id="ad-up" aria-label="Back to the top" title="Back to the top" hidden>${adI("arrowUp", 20)}</button>
  <div class="ad-tip" id="ad-tip" role="presentation" hidden></div>`;
}
function admGreeting() {
  const h = new Date().getHours();
  return h < 5 ? "Working late" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}
function admHeroHTML() {
  const first = adEsc(adFirst(authUser.name)),
    hi = `${admGreeting()}, ${first}`,
    c = admCounts(),
    tab = admState.tab;
  if (tab === "overview") {
    const chips = [
      c.reports && [admHref("reports"), "flag", `<b>${c.reports}</b> open ${c.reports === 1 ? "report" : "reports"}${c.high ? ` · ${c.high} high` : ""}`, c.high ? "is-hot" : ""],
      c.asks && [admHref("inbox"), "mail", `<b>${c.asks}</b> ${c.asks === 1 ? "message" : "messages"} to answer`, ""],
      c.sanad && [admHref("inbox"), "bot", `<b>${c.sanad}</b> ${c.sanad === 1 ? "question" : "questions"} Sanad couldn’t answer`, "", "sanad"],
      c.unverified && [admHref("users"), "clock", `<b>${c.unverified}</b> ${c.unverified === 1 ? "account" : "accounts"} not activated`, "", "unverified"],
      c.tutors && [admHref("watch", "tutors"), "star", `<b>${c.tutors}</b> ${c.tutors === 1 ? "tutor" : "tutors"} to check`, "", "", "tutors"],
    ].filter(Boolean);
    const total = c.reports + c.asks + c.sanad + c.tutors;
    // v2.5.0 update 3: counted like the tiles below (active since midnight; joined in the last 7 days), so the numbers agree
    const us = admUsers().filter((u) => u.role !== "admin"),
      week = admDays(7),
      active = us.filter((u) => admWasActive(u, week[6])).length,
      fresh = us.filter((u) => u.joined >= week[0]).length,
      live = CCP_LIVE_ROOMS.reduce((a, r) => a + (+r.count || 0), 0);
    return `<section class="ad-hero" id="ad-hero" aria-labelledby="ad-h1"><div class="ad-hero-in">
      <div class="ad-hero-copy">
        <p class="ad-hero-date">${adI("calendar", 16)}<time datetime="${new Date().toISOString().slice(0, 10)}">${adLongDate(Date.now())}</time></p>
        <h1 id="ad-h1" tabindex="-1">${hi}<span class="ad-wave" aria-hidden="true">👋</span></h1>
        <p class="ad-hero-sub">${total ? `Welcome back to CCP Admin. ${adPlural(total, "thing needs", "things need")} you today:` : "Welcome back to CCP Admin. All clear: nothing needs you right now. ✨"}</p>
        ${chips.length ? `<div class="ad-hero-chips">${chips.map(([href, ic, txt, cls, f, sub]) => `<a class="ad-hchip ${cls}" href="${href}" data-ad-go="${href.split("/")[1] || "overview"}"${sub ? ` data-ad-sub="${sub}"` : ""}${f ? ` data-ad-f="${f}"` : ""}>${adI(ic, 16)}<span>${txt}</span>${adI("right", 15)}</a>`).join("")}</div>` : ""}
      </div>
      <div class="ad-hero-card" role="group" aria-label="Right now on CCP">
        <p class="ad-hero-card-t">${adI("sparkle", 15)}Right now on CCP</p>
        <div class="ad-hero-stats">
          <div><b>${active}</b><span>active today</span></div>
          <div><b>${fresh}</b><span>new this week</span></div>
          <div><b>${live}</b><span>in live rooms</span></div>
        </div>
      </div>
    </div></section>`;
  }
  const T = ADM_TABS.find((t) => t.id === tab),
    sub = {
      users: () => {
        const us = admUsers();
        const sus = us.filter((u) => u.status === "suspended").length;
        return `${adPlural(us.length, "account")} · ${us.filter((u) => u.status === "active").length} active · ${c.unverified} not activated${sus ? ` · ${sus} suspended` : ""} · ${us.filter((u) => u.status === "blocked").length} blocked`;
      },
      reports: () => (c.reports ? `${adPlural(c.reports, "open report")}${c.high ? `, ${c.high} high` : ""}. Start with the high ones.` : "No open reports. Nice and quiet. 🎉"),
      watch: () => (typeof awHeroSub === "function" ? awHeroSub() : ""),
      content: () => "What CCP shows: the homepage, coupons, and the app (page names, Home, study rooms running now, files).",
      inbox: () => (c.asks + c.sanad ? `${adPlural(c.asks, "message")} to answer · ${adPlural(c.sanad, "question")} Sanad couldn’t answer` : "Inbox zero. Everyone has an answer. 🎉"),
    }[tab];
  return `<section class="ad-hero is-compact" id="ad-hero" aria-labelledby="ad-h1"><div class="ad-hero-in">
    <div class="ad-hero-copy">
      <p class="ad-hero-hi">${hi} <span aria-hidden="true">👋</span></p>
      <h1 id="ad-h1" tabindex="-1">${adI(T.ic, 26)}${T.label}</h1>
      <p class="ad-hero-sub">${sub ? sub() : ""}</p>
    </div>
  </div></section>`;
}
// draw the current view (the URL decides which); the top bar stays as it is (only its marks change)
/* ---------------------------------------------------------------- v2.7.0
   Does the SERVER agree this account is an admin?

   It is possible to be an admin on this page and a student on the server: the role shown here
   has always been read from this browser, while every /api/admin call is judged by the role in
   the database. In this project's own seed data 441001 is the one admin and 451002 is a
   student, so the admin page worked on screen while the server answered 403 to the set list,
   to teaching Sanad an answer and to the inbox - each failure silent. Asked once when the page
   opens; the answer is a line at the top, not five surprises.
   ---------------------------------------------------------------- */
const ADM_ROLE = { asked: false, admin: null, status: 0, who: "" };
async function admCheckServerRole() {
  ADM_ROLE.asked = true;
  if (!(window.ccpApi && ccpApi.isLive())) { ADM_ROLE.admin = null; return; }
  let r = null;
  try { r = await ccpApi.adminWhoami(); } catch (_) { r = null; }
  ADM_ROLE.status = (r && r.status) || 0;
  ADM_ROLE.admin = !!(r && r.ok && r.data && r.data.admin);
  ADM_ROLE.who = (r && r.data && r.data.academicId) || "";
  if (typeof admPaint === "function" && admRoot() && admRoot().querySelector(".ad-top")) {
    const slot = document.getElementById("ad-hero-slot");
    if (slot) slot.innerHTML = admHeroHTML() + admServerRoleHTML();
  }
}
function admServerRoleHTML() {
  if (!ADM_ROLE.asked || ADM_ROLE.admin !== false) return "";
  const who = ADM_ROLE.who ? " (" + adEsc(ADM_ROLE.who) + ")" : "";
  const why = ADM_ROLE.status === 401
    ? `Your sign-in has expired, so the server is not accepting anything from this page. Log out and back in.`
    : `The server has this account${who} as a student, not an admin. You can use this page, but nothing you change here is saved for anyone else: study sets, Sanad\u2019s answers, the inbox and account changes all come back refused and stay in this browser. An admin account can fix it in Users \u2192 the account \u2192 Make admin, or with sql/make_admin_v2_7_0.sql.`;
  return `<div class="ad-banner ad-tone-bad ad-ban-bn" role="status">${adI("alert", 17)}<span><b>Not an admin on the server.</b> ${why}</span></div>`;
}

function admPaint(o = {}) {
  const root = admRoot();
  if (!root || !root.querySelector(".ad-top")) return;
  admBump();
  if (typeof awStop === "function") awStop(); // Watch: the live feed / the replay of the view being replaced
  const auto = admPreselect(),
    view = document.getElementById("ad-view"),
    listTop = view.querySelector(".ad-list")?.scrollTop || 0;
  if (admState.tab === "inbox" && admState.sub && !auto) {
    const m = admFindMsg(admState.sub);
    if (m && !m.read && !m.done && (m.kind === "ask" || m.kind === "unknown")) admPatch("inbox", m.id, { read: true }); // opened = read
  }
  if (!ADM_ROLE.asked) admCheckServerRole();
  document.getElementById("ad-hero-slot").innerHTML = admHeroHTML() + admServerRoleHTML();
  view.innerHTML = { overview: admOverviewHTML, users: admUsersHTML, watch: admWatchHTML, reports: admReportsHTML, content: admContentHTML, inbox: admInboxHTML }[admState.tab]();
  view.dataset.tab = admState.tab;
  view.classList.toggle("is-detail", !!admState.sub && (admState.tab === "reports" || admState.tab === "inbox"));
  admPaintNav();
  admPaintMe();
  admSaveBar();
  const T = ADM_TABS.find((t) => t.id === admState.tab);
  document.title = `${admTitleExtra() || T.label} · Admin · CCP`;
  admAfterView();
  const list = view.querySelector(".ad-list");
  if (list && o.scroll === "keep") list.scrollTop = listTop;
  if (!ccpLessMotion() && o.animate !== false) {
    view.classList.remove("ad-in");
    void view.offsetWidth;
    view.classList.add("ad-in");
  }
  // where the page sits after the change
  if (o.scroll === "restore") scrollTo(0, admScrollMem[admRoute()] || 0);
  else if (o.scroll === "top") {
    const main = document.getElementById("ad-main"),
      top = document.getElementById("ad-top"),
      y = main.getBoundingClientRect().top + scrollY - (top.getBoundingClientRect().height + 10);
    if (scrollY > y) scrollTo(0, Math.max(0, y)); // the welcome stays scrolled away; the new view starts under the bar
  }
  if (o.focus) (document.querySelector(o.focus) || document.getElementById("ad-h1"))?.focus({ preventScroll: true });
}
function admTitleExtra() {
  if (admState.tab === "overview" && admState.sub === "visitors") return "Visitors";
  if (admState.tab === "users" && admState.sub === "view-as") return "View-as history";
  if (admState.tab === "users" && admState.sub) return admUser(admState.sub)?.name || "";
  if (admState.tab === "watch" && typeof awTitle === "function") return awTitle();
  return "";
}
function admPaintNav() {
  const c = admCounts(),
    dirty = admAnyDirty(),
    badge = { reports: c.reports || "", inbox: c.asks + c.sanad || "", content: dirty ? "•" : "", watch: c.tutors || "" };
  document.querySelectorAll("#ad-tabs .ad-tab").forEach((a) => {
    const id = a.dataset.adGo,
      on = id === admState.tab;
    if (on) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
    const b = a.querySelector(".ad-tab-b"),
      n = badge[id];
    b.hidden = !n;
    b.textContent = n;
    b.classList.toggle("is-dot", n === "•");
    a.setAttribute("aria-label", ADM_TABS.find((t) => t.id === id).label + (n === "•" ? " (unsaved changes)" : n ? ` (${n} ${id === "reports" ? "open" : id === "watch" ? (n === 1 ? "tutor to check" : "tutors to check") : "to answer"})` : ""));
  });
  admPlaceInd();
}
function admPlaceInd() {
  const nav = document.getElementById("ad-tabs"),
    ind = nav && nav.querySelector(".ad-tab-ind"),
    a = nav && nav.querySelector('.ad-tab[aria-current="page"]');
  if (!ind || !a) return;
  ind.style.width = a.offsetWidth + "px";
  ind.style.transform = `translateX(${a.offsetLeft}px)`;
  if (!ind.classList.contains("is-ready")) requestAnimationFrame(() => ind.classList.add("is-ready")); // no slide on the first draw
}
function admPaintMe() {
  const u = authUser;
  if (!u) return;
  const av = document.getElementById("ad-me-av"),
    n = document.getElementById("ad-me-n"),
    hd = document.getElementById("ad-menu-hd");
  if (av) av.innerHTML = adAv(u.name, u.color);
  if (n) n.textContent = adFirst(u.name);
  if (hd) hd.innerHTML = `${adAv(u.name, u.color, "lg")}<div><b>${adEsc(u.name)}</b><small>${adEsc(u.email || "")}</small><span class="ad-chip ad-chip-brand">${adI("shield", 13)}Admin</span></div>`;
}
// go somewhere inside the admin page (adds a Back / Forward step)
function admGo(tab, sub = "", extra = {}, o = {}) {
  Object.assign(admState, extra);
  const href = admHref(tab, sub);
  admScrollMem[admRoute()] = scrollY;
  if (location.hash !== href) {
    try {
      history[o.replace ? "replaceState" : "pushState"](null, "", href);
    } catch (_) {
      location.hash = href;
      return;
    }
  }
  const split = tab === admState.tab && (tab === "reports" || tab === "inbox") && sub && !o.full && document.querySelector("#ad-view .ad-split");
  admState.tab = tab;
  admState.sub = sub;
  if (typeof state === "object" && state.section !== "admin") {
    go("admin", {}, { fromUrl: true });
    return;
  }
  if (split) admSplitPaint(o);
  else admPaint({ focus: o.focus === undefined ? "#ad-h1" : o.focus, scroll: o.scroll || "top" });
}
// Back / Forward (app.js calls this when the address changes inside the admin page)
function admFromUrl() {
  const r = admParse();
  admState.tab = r.tab;
  admState.sub = r.sub;
  admPaint({ focus: "#ad-h1", scroll: "restore" });
}
// redraw only the view (after an action), keeping the scroll position
function admRefresh(focusSel) {
  const y = scrollY;
  admPaint({ focus: focusSel || false, scroll: "keep" });
  scrollTo(0, y);
}

/* ---------- listeners (once) ---------- */
function admMount() {
  if (admMounted) return;
  admMounted = true;
  document.addEventListener("click", (e) => {
    if (!admShown()) return;
    const skip = e.target.closest("[data-ad-skip]");
    if (skip) {
      e.preventDefault();
      document.getElementById("ad-main").focus();
      return;
    }
    const me = e.target.closest("#ad-me");
    if (me) {
      admMenu(document.getElementById("ad-menu").hidden);
      return;
    }
    const mi = e.target.closest("[data-ad-mi]");
    if (mi) {
      admMenu(false);
      const k = mi.dataset.adMi;
      if (k === "sv") avPicker();
      else if (k === "profile") openProfile();
      else if (k === "settings") openSettings(document.getElementById("ad-me"));
      else if (k === "logout") admLogout();
      return;
    }
    if (!e.target.closest("#ad-menu")) admMenu(false);
    const a = e.target.closest("a[data-ad-go]");
    if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && e.button === 0) {
      e.preventDefault();
      const [tab, sub] = [a.dataset.adGo, a.dataset.adSub || ""],
        f = a.dataset.adF;
      const extra = f === "unverified" ? { status: "unverified", role: "all", q: "" } : f === "sanad" ? { box: "sanad" } : {};
      admGo(tab, sub, extra, { focus: a.dataset.adFocus || (a.closest(".ad-list") ? false : undefined), scroll: a.closest(".ad-list") ? "keep" : undefined, replace: a.dataset.adReplace === "1" });
      return;
    }
    const up = e.target.closest("#ad-up");
    if (up) {
      scrollTo({ top: 0, behavior: ccpLessMotion() ? "auto" : "smooth" });
      document.getElementById("ad-h1")?.focus({ preventScroll: true });
    }
  });
  document.addEventListener("keydown", (e) => {
    if (!admShown()) return;
    const t = e.target,
      typing = t.closest && t.closest("input, textarea, select, [contenteditable]");
    // the account menu
    const menu = document.getElementById("ad-menu");
    if (menu && !menu.hidden) {
      const items = [...menu.querySelectorAll(".ad-mi")],
        i = items.indexOf(document.activeElement);
      if (e.key === "Escape") {
        e.preventDefault();
        admMenu(false);
        document.getElementById("ad-me").focus();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      } else if (e.key === "Home" || e.key === "End") {
        e.preventDefault();
        items[e.key === "Home" ? 0 : items.length - 1].focus();
      } else if (e.key === "Tab") admMenu(false);
      return;
    }
    // ← → between the section tabs
    if (t.closest && t.closest("#ad-tabs") && (e.key === "ArrowRight" || e.key === "ArrowLeft" || e.key === "Home" || e.key === "End")) {
      const tabs = [...document.querySelectorAll("#ad-tabs .ad-tab")],
        i = tabs.indexOf(t.closest(".ad-tab"));
      const n = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      e.preventDefault();
      tabs[n].focus();
      return;
    }
    // ↑ ↓ (or j / k) through a list of reports or messages: the next one opens
    const li = t.closest && t.closest(".ad-list .ad-li");
    if (li && ["ArrowDown", "ArrowUp", "j", "k"].includes(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const rows = [...li.closest(".ad-list").querySelectorAll(".ad-li")],
        i = rows.indexOf(li),
        n = rows[i + (e.key === "ArrowDown" || e.key === "j" ? 1 : -1)];
      e.preventDefault();
      if (n) admGo(n.dataset.adGo, n.dataset.adSub, {}, { replace: true, focus: false, scroll: "keep" });
      return;
    }
    // "/" jumps to the search box of the view
    if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const s = document.querySelector("#ad-view .ad-search input");
      if (s) {
        e.preventDefault();
        s.focus();
        s.select();
      }
    }
  });
  // the bar gets a shadow once the welcome has scrolled under it; ↑ appears after a screen of scrolling
  let ticking = false;
  addEventListener(
    "scroll",
    () => {
      if (ticking || !admShown()) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const top = document.getElementById("ad-top"),
          up = document.getElementById("ad-up"),
          s = document.getElementById("ad-sentinel");
        if (top && s) top.classList.toggle("is-stuck", s.getBoundingClientRect().top < top.getBoundingClientRect().height);
        if (up) up.hidden = scrollY < Math.max(500, innerHeight * 0.8);
      });
    },
    { passive: true },
  );
  addEventListener("resize", () => admShown() && admPlaceInd());
  addEventListener("ccp:settings", () => admShown() && requestAnimationFrame(admPlaceInd));
  if (document.fonts) document.fonts.addEventListener("loadingdone", () => admShown() && admPlaceInd());
  // the tooltip for charts (one, shared)
  const tipOn = (el) => {
    const tip = document.getElementById("ad-tip");
    if (!tip || !el) return;
    tip.textContent = "";
    const v = document.createElement("b");
    v.textContent = el.dataset.tipV || "";
    const l = document.createElement("span");
    l.textContent = el.dataset.tipL || "";
    tip.append(v, l);
    tip.hidden = false;
    const r = el.getBoundingClientRect(),
      tw = tip.offsetWidth,
      th = tip.offsetHeight;
    tip.style.left = Math.max(8, Math.min(innerWidth - tw - 8, r.left + r.width / 2 - tw / 2)) + "px";
    tip.style.top = Math.max(8, r.top - th - 10) + "px";
  };
  const tipOff = () => {
    const tip = document.getElementById("ad-tip");
    if (tip) tip.hidden = true;
  };
  document.addEventListener("pointerover", (e) => admShown() && e.target.closest && e.target.closest("#admin [data-tip-v]") && tipOn(e.target.closest("[data-tip-v]")));
  document.addEventListener("pointerout", (e) => e.target.closest && e.target.closest("#admin [data-tip-v]") && tipOff());
  document.addEventListener("focusin", (e) => (admShown() && e.target.closest && e.target.closest("#admin [data-tip-v]") ? tipOn(e.target.closest("[data-tip-v]")) : tipOff()));
  addEventListener("scroll", tipOff, { passive: true });
  // unsaved site content: the browser asks before the page closes
  addEventListener("beforeunload", (e) => {
    if (admShown() && admAnyDirty()) {
      e.preventDefault();
      e.returnValue = "";
    }
  });
}
function admMenu(open) {
  const m = document.getElementById("ad-menu"),
    b = document.getElementById("ad-me");
  if (!m || !b) return;
  m.hidden = !open;
  b.setAttribute("aria-expanded", String(!!open));
  if (open) m.querySelector(".ad-mi")?.focus();
}
async function admLogout() {
  if (admAnyDirty() && !(await admConfirm({ title: "Leave without saving?", text: "You have unsaved changes in Site content. They’ll be lost if you log out now.", ok: "Log out anyway", danger: true }))) return;
  Object.keys(admDraft).forEach((k) => delete admDraft[k]);
  askLogout();
}
// a yes / no question in the same window as Log in (Escape or Cancel = no)
function admConfirm({ title, text, ok = "OK", cancel = "Cancel", danger = false }) {
  return new Promise((done) => {
    const m = document.getElementById("auth-modal"),
      back = document.activeElement;
    m.innerHTML = `<div class="auth-box confirm-card ad-confirm" role="alertdialog" aria-modal="true" aria-labelledby="ad-cf-t" aria-describedby="ad-cf-p">
      <h3 id="ad-cf-t">${adEsc(title)}</h3><p id="ad-cf-p">${adEsc(text)}</p>
      <div class="confirm-row"><button type="button" class="lp-btn ghost" data-cf="0">${adEsc(cancel)}</button><button type="button" class="lp-btn ${danger ? "ad-cf-danger" : "grad"}" data-cf="1">${adEsc(ok)}</button></div></div>`;
    m.classList.add("open");
    const finish = (yes) => {
      m.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey, true);
      m.classList.remove("open");
      m.innerHTML = "";
      if (back && back.isConnected) back.focus({ preventScroll: true });
      done(yes);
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
      } else if (e.key === "Tab") {
        const f = [...m.querySelectorAll("button")],
          i = f.indexOf(document.activeElement);
        e.preventDefault();
        f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
      }
    };
    m.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey, true);
    m.querySelector('[data-cf="1"]').focus();
  });
}
function admToast(msg, type) {
  toast(adEsc(msg), type);
}

/* ---------- small parts used by every view ---------- */
const AD_STATUS = { active: ["Active", "good", "check"], unverified: ["Not activated", "warn", "clock"], suspended: ["Suspended", "warn", "pause"], blocked: ["Blocked", "bad", "ban"] };
const adStatus = (s) => `<span class="ad-st ad-st-${AD_STATUS[s][1]}">${adI(AD_STATUS[s][2], 13)}${AD_STATUS[s][0]}</span>`;
const adRole = (u) => (u.role === "admin" ? `<span class="ad-chip ad-chip-brand">${adI("shield", 13)}Admin</span>` : `<span class="ad-chip">Student</span>`) + (u.tutor ? ` <span class="ad-chip ad-chip-star">${adI("star", 13)}Tutor</span>` : "");
const adSev = (s) => `<span class="ad-sev ad-sev-${s}">${adI(s === "high" ? "alert" : s === "medium" ? "info" : "dot", 13)}${ADM_SEV[s]}</span>`;
function adEmpty(ic, title, text, btn = "") {
  return `<div class="ad-empty"><span class="ad-empty-ic">${adI(ic, 26)}</span><h3>${title}</h3>${text ? `<p>${text}</p>` : ""}${btn}</div>`;
}
const adCrumbs = (items) =>
  `<nav class="ad-crumbs" aria-label="You are here"><ol>${items
    .map(([label, tab, sub], i) => `<li>${i === items.length - 1 ? `<span aria-current="page">${label}</span>` : `<a href="${admHref(tab, sub)}" data-ad-go="${tab}"${sub ? ` data-ad-sub="${adEsc(sub)}"` : ""}>${label}</a>`}</li>`)
    .join("")}</ol></nav>`;

/* ===================================================================== OVERVIEW */
function admDays(n) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return [...Array(n)].map((_, i) => today.getTime() - (n - 1 - i) * AD_D);
}
// how active each student was on a day (sample: from their last visit and a steady pattern)
// v2.5.0 update 3: fixed: everyone whose last visit came later counted as active on every day before it (the pattern
// never applied), and students counted as active before they joined
const admWasActive = (u, dayStart) => !!u.last && u.joined < dayStart + AD_D && ((u.last >= dayStart && u.last < dayStart + AD_D) || (dayStart < u.last && admRnd(Number(String(u.academicId).slice(-5)) + dayStart / AD_D) < 0.42));
function admSpark(vals, label) {
  const w = 112, h = 34, max = Math.max(...vals, 1), min = Math.min(...vals, 0), sx = (i) => 4 + (i * (w - 8)) / (vals.length - 1), sy = (v) => h - 5 - ((v - min) / (max - min || 1)) * (h - 10);
  const pts = vals.map((v, i) => `${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(" ");
  const L = vals.length - 1;
  return `<svg class="ad-spark" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${adEsc(label)}"><polyline points="${pts}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/><circle class="ad-spark-now" cx="${sx(L).toFixed(1)}" cy="${sy(vals[L]).toFixed(1)}" r="3.5"/></svg>`;
}
// v2.5.0 update 3: each tile says what it counts (def), what its line shows (the last 14 days, the dot = today),
// and the change in words ("4 fewer than yesterday") instead of a bare "−4"
function admKpi({ label, def, value, delta, more, less, same, spark, sparkLabel, sparkTip, note, go }) {
  const words = delta == null ? "" : (delta > 0 ? more : delta < 0 ? less : same).replace("#", `<b>${Math.abs(delta)}</b>`);
  const d = delta == null ? "" : `<span class="ad-delta ${delta > 0 ? "is-up" : delta < 0 ? "is-down" : "is-flat"}">${adI(delta > 0 ? "up" : delta < 0 ? "down" : "dot", 14)}<span>${words}</span></span>`;
  const tag = go ? "a" : "div";
  const line = spark ? `<span class="ad-kpi-sp" tabindex="0" data-tip-v="${adEsc(sparkTip || "")}" data-tip-l="Last 14 days">${admSpark(spark, sparkLabel)}<small>last 14 days</small></span>` : "";
  return `<${tag} class="ad-kpi"${go ? ` href="${admHref(go)}" data-ad-go="${go}"` : ""}>
    <span class="ad-kpi-l">${label}</span>
    ${def ? `<span class="ad-kpi-def">${def}</span>` : ""}
    <span class="ad-kpi-m"><span class="ad-kpi-v">${value}</span>${line}</span>
    <span class="ad-kpi-f">${d || `<span class="ad-delta is-note">${note || ""}</span>`}</span>
  </${tag}>`;
}
function admOverviewHTML() {
  if (typeof aiOvNav === "function" && admState.sub === "visitors") return aiVisitorsHTML(); // v2.5.0 update 3: js/admin-insights.js
  const us = admUsers(),
    students = us.filter((u) => u.role !== "admin"),
    days = admDays(14),
    c = admCounts(),
    ib = admInbox();
  const joinedOn = (t) => students.filter((u) => u.joined >= t && u.joined < t + AD_D).length;
  const signups = days.map(joinedOn),
    total = days.map((t) => students.filter((u) => u.joined < t + AD_D).length),
    activeD = days.map((t) => students.filter((u) => admWasActive(u, t)).length); // v2.5.0 update 3: today = since midnight (was: the last 24 hours), the same as the Activity chart
  const week = signups.slice(7).reduce((a, b) => a + b, 0),
    weekBefore = signups.slice(0, 7).reduce((a, b) => a + b, 0),
    sets = students.reduce((a, u) => a + u.stats.sets, 0),
    setsWeek = students.reduce((a, u) => a + (u.stats.sets ? Math.floor(admRnd(+u.academicId.slice(-4)) * 2) : 0), 0),
    hosted = students.reduce((a, u) => a + u.stats.hosted, 0),
    live = CCP_LIVE_ROOMS.reduce((a, r) => a + (+r.count || 0), 0);
  const kpis = [
    admKpi({ label: "Students", def: "Everyone with a student account", value: students.length, delta: week, more: "# joined this week", less: "# joined this week", same: "Nobody joined this week", spark: total, sparkLabel: `Students, last 14 days: from ${total[0]} to ${total[13]}`, sparkTip: `${total[0]} → ${total[13]} students`, go: "users" }),
    admKpi({ label: "Active today", def: "Students who used CCP today", value: activeD[13], delta: activeD[13] - activeD[12], more: "# more than yesterday", less: "# fewer than yesterday", same: "Same as yesterday", spark: activeD, sparkLabel: `Active students per day, last 14 days: ${activeD.join(", ")}`, sparkTip: `Most in a day: ${Math.max(...activeD)} · today: ${activeD[13]}` }),
    admKpi({ label: "New students", def: "Joined in the last 7 days", value: week, delta: week - weekBefore, more: "# more than the week before", less: "# fewer than the week before", same: "Same as the week before", spark: signups, sparkLabel: `Sign-ups per day, last 14 days: ${signups.join(", ")}`, sparkTip: `${signups.reduce((a, b) => a + b, 0)} sign-ups in 14 days` }),
    admKpi({ label: "Study sets", def: "Made by students, all time", value: sets, delta: setsWeek, more: "# made this week", less: "# made this week", same: "None made this week" }),
    admKpi({ label: "Live quizzes", def: "Hosted by students this term", value: hosted, note: "Since the term started" }),
    admKpi({ label: "Rooms open now", def: "Study rooms happening right now", value: CCP_LIVE_ROOMS.length, note: `${adPlural(live, "student")} in them` }),
  ];
  // needs attention
  const todo = [
    c.reports && ["flag", c.high ? "bad" : "warn", `${adPlural(c.reports, "open report")}`, c.high ? `${c.high} high: exam answers or harassment` : "Nothing high", "reports", "", "Review"],
    c.asks && ["mail", "brand", `${adPlural(c.asks, "message")} waiting for a reply`, `The oldest is from ${adAgo(c.oldestAsk)}`, "inbox", "", "Reply"],
    c.sanad && ["bot", "brand", `${adPlural(c.sanad, "question")} Sanad couldn’t answer`, `Asked ${adPlural(ib.sanad.filter((q) => !q.done).reduce((a, q) => a + q.count, 0), "time")} in total`, "inbox", "sanad", "Teach Sanad"],
    c.unverified && ["clock", "warn", `${adPlural(c.unverified, "account")} not activated yet`, "On the roster, never logged in", "users", "unverified", "See them"],
    c.tutors && (() => {
      const t = awTutors().filter((x) => x.status === "check");
      return ["star", "bad", `${adPlural(t.length, "tutor")} to check`, t.map((x) => `${adFirst(x.u.name)}: ${x.issues[0]}`).join(" · "), "watch", "", "Check", t.length === 1 ? "tutors/" + t[0].u.academicId : "tutors"];
    })(),
  ].filter(Boolean);
  const todoHTML = todo.length
    ? `<ul class="ad-todo">${todo
        .map(([ic, tone, t, s, tab, f, btn, sub]) => `<li><a class="ad-todo-a" href="${admHref(tab, sub)}" data-ad-go="${tab}"${sub ? ` data-ad-sub="${adEsc(sub)}"` : ""}${f ? ` data-ad-f="${f}"` : ""}><span class="ad-todo-ic ad-tone-${tone}">${adI(ic, 18)}</span><span class="ad-todo-t"><b>${t}</b><small>${adEsc(s)}</small></span><span class="ad-todo-go"><span>${btn}</span>${adI("right", 15)}</span></a></li>`)
        .join("")}</ul>`
    : adEmpty("check", "All clear", "Nothing needs you right now.");
  // v2.5.0 update 3: the sign-ups chart became "Activity" (8 kinds of numbers, 7 days to 1 year): js/admin-insights.js
  // courses (one hue, most active first, the number at the end of each bar)
  const codes = COURSES.map((x) => x.split(" ")[0]),
    byCourse = codes.map((code) => ({ code, name: COURSES.find((x) => x.startsWith(code)).slice(code.length + 1), n: students.filter((u) => u.courses.includes(code) && u.status === "active").length })).sort((a, b) => b.n - a.n),
    cmax = Math.max(...byCourse.map((x) => x.n), 1);
  const courses = `<ul class="ad-hbars" aria-label="Active students per course">${byCourse
    .map((x) => `<li><span class="ad-hbar-l"><b>${x.code}</b> ${adEsc(x.name)}</span><span class="ad-hbar-t"><i style="width:${(x.n / cmax) * 100}%"></i></span><span class="ad-hbar-v">${x.n}</span></li>`)
    .join("")}</ul>`;
  const person = (u, right) => `<li><a class="ad-person" href="${admHref("users", u.academicId)}" data-ad-go="users" data-ad-sub="${u.academicId}">${adAv(u.name, u.color)}<span class="ad-person-t"><b>${adEsc(u.name)}</b><small>${right}</small></span>${adI("right", 16)}</a></li>`;
  const newest = [...students].sort((a, b) => b.joined - a.joined).slice(0, 5),
    helpers = [...students].filter((u) => u.stats.helpIn).sort((a, b) => b.stats.helpIn - a.stats.helpIn).slice(0, 5);
  const rooms = CCP_LIVE_ROOMS.map((r) => {
    const w = typeof awLiveFor === "function" ? awLiveFor(r.name) : ""; // the same room in Watch, if it's live there
    return `<li class="ad-room"><span class="ad-live">${adI("dot", 10)}Live</span><span class="ad-room-t"><b>${adEsc(r.name)}</b><small>${adEsc(r.course)} · ${adPlural(+r.count || 0, "student")} studying</small></span><span class="ad-stack">${(r.members || []).slice(0, 4).map((m) => adAv(m, pcolor(m), "xs")).join("")}</span>${w ? `<a class="ad-btn ad-btn-ghost ad-btn-sm ad-room-w" href="${admHref("watch", w)}" data-ad-go="watch" data-ad-sub="${adEsc(w)}" aria-label="Watch ${adEsc(r.name)}">${adI("eye", 15)}<span>Watch</span></a>` : ""}</li>`;
  }).join("");
  const sanadOpen = ib.sanad.filter((q) => !q.done),
    off = ib.away.filter((q) => q.kind === "off-topic").reduce((a, q) => a + q.count, 0),
    bad = ib.away.filter((q) => q.kind === "blocked").reduce((a, q) => a + q.count, 0);
  return `${typeof aiOvNav === "function" ? aiOvNav() : ""}<div class="ad-kpis">${kpis.join("")}</div>
    <div class="ad-grid ad-grid-ov1">
      <section class="ad-card" aria-labelledby="ad-ov-todo"><header class="ad-card-hd"><h2 id="ad-ov-todo">${adI("alert", 18)}Needs your attention</h2></header>${todoHTML}</section>
      <section class="ad-card ad-card-chart" id="ai-card" aria-labelledby="ad-ov-chart">${aiCardHTML()}</section>
    </div>
    <div class="ad-grid ad-grid-ov2">
      <section class="ad-card" aria-labelledby="ad-ov-courses"><header class="ad-card-hd"><div><h2 id="ad-ov-courses">${adI("sets", 18)}Students per course</h2><p>Active accounts taking each course</p></div></header>${courses}</section>
      <section class="ad-card" aria-labelledby="ad-ov-new"><header class="ad-card-hd"><h2 id="ad-ov-new">${adI("sparkle", 18)}Newest students</h2><a class="ad-link" href="${admHref("users")}" data-ad-go="users">All users${adI("right", 15)}</a></header><ul class="ad-people">${newest.map((u) => person(u, `Joined ${adAgo(u.joined)}`)).join("")}</ul></section>
      <section class="ad-card" aria-labelledby="ad-ov-help"><header class="ad-card-hd"><h2 id="ad-ov-help">${adI("star", 18)}Top helpers</h2><span class="ad-muted-s">help points received</span></header><ol class="ad-people ad-rank">${helpers.map((u) => person(u, `★ ${u.stats.helpIn} help points${u.tutor ? " · Tutor" : ""}`)).join("")}</ol></section>
    </div>
    <div class="ad-grid ad-grid-ov3">
      <section class="ad-card" aria-labelledby="ad-ov-rooms"><header class="ad-card-hd"><div><h2 id="ad-ov-rooms">${adI("rooms", 18)}Live rooms now</h2><p>The rooms the homepage shows in “Happening now”</p></div><a class="ad-link" href="${admHref("content", "rooms")}" data-ad-go="content" data-ad-sub="rooms">Edit${adI("right", 15)}</a></header><ul class="ad-rooms">${rooms || `<li class="ad-muted-s">No live rooms.</li>`}</ul></section>
      <section class="ad-card" aria-labelledby="ad-ov-sanad"><header class="ad-card-hd"><div><h2 id="ad-ov-sanad">${adI("bot", 18)}Sanad, the homepage helper</h2><p>Questions it couldn’t answer, and the ones it turned away</p></div></header>
        <div class="ad-sanad-nums">
          <a href="${admHref("inbox")}" data-ad-go="inbox" data-ad-f="sanad"><b>${sanadOpen.length}</b><span>couldn’t answer</span></a>
          <div><b>${off}</b><span>off-topic, turned away</span></div>
          <div><b>${bad}</b><span>not allowed, refused</span></div>
        </div>
        ${sanadOpen[0] ? `<p class="ad-sanad-top">Asked most: <q>${adEsc(sanadOpen[0].text)}</q> <span class="ad-muted-s">(${adPlural(sanadOpen[0].count, "time")})</span></p>` : ""}
      </section>
    </div>`;
}
// chart ⇄ table (the same numbers, for screen readers and for reading exact values)
function admTableView(btn) {
  const t = document.getElementById(btn.getAttribute("aria-controls")),
    chart = t && t.previousElementSibling,
    on = btn.getAttribute("aria-pressed") !== "true";
  if (!t || !chart) return;
  t.hidden = !on;
  chart.hidden = on;
  btn.setAttribute("aria-pressed", String(on));
  btn.querySelector("span").textContent = on ? "Chart" : "Table";
  btn.querySelector("svg").outerHTML = adI(on ? "chart" : "table", 16);
}

/* ===================================================================== USERS */
const ADM_SORTS = { last: "Last active", name: "Name (A–Z)", new: "Newest first", help: "Most help points" };
function admUserList() {
  const q = admState.q.trim().toLowerCase(),
    list = admUsers().filter(
      (u) =>
        (!q || (u.name + " " + u.academicId + " " + u.email).toLowerCase().includes(q)) &&
        (admState.role === "all" || (admState.role === "tutor" ? u.tutor : admState.role === "admin" ? u.role === "admin" : u.role !== "admin")) &&
        (admState.status === "all" || u.status === admState.status),
    );
  const by = { last: (a, b) => (b.last || 0) - (a.last || 0), name: (a, b) => a.name.localeCompare(b.name), new: (a, b) => b.joined - a.joined, help: (a, b) => b.stats.helpIn - a.stats.helpIn }[admState.sort];
  return list.sort(by);
}
function admUsersHTML() {
  if (admState.sub === "view-as" && typeof admViewAsHTML === "function") return admViewAsHTML(); // who viewed CCP as a student (js/admin-viewas.js)
  if (admState.sub) {
    const u = admUser(admState.sub);
    return u ? admProfileHTML(u) : adCrumbs([["Users", "users"], ["Not found"]]) + adEmpty("user", "No account with that ID", `There’s no account with the academic ID “${adEsc(admState.sub)}”.`, `<a class="ad-btn ad-btn-primary" href="${admHref("users")}" data-ad-go="users">See all users</a>`);
  }
  const all = admUsers(),
    n = (f) => all.filter(f).length;
  const seg = [
    ["all", "All", all.length],
    ["student", "Students", n((u) => u.role !== "admin")],
    ["tutor", "Tutors", n((u) => u.tutor)],
    ["admin", "Admins", n((u) => u.role === "admin")],
  ];
  const opt = (cur, v, l) => `<option value="${v}"${cur === v ? " selected" : ""}>${l}</option>`;
  return `<div class="ad-toolbar" role="search" aria-label="Find users">
      <label class="ad-search">${adI("search", 18)}<span class="ad-sr">Search users</span><input type="search" id="ad-uq" placeholder="Search name, ID or email" value="${adEsc(admState.q)}" oninput="admState.q=this.value;admUsersRefresh()" autocomplete="off"><kbd aria-hidden="true">/</kbd></label>
      <div class="ad-seg" role="group" aria-label="Role">${seg.map(([v, l, c]) => `<button type="button" aria-pressed="${admState.role === v}" onclick="admState.role='${v}';admUsersRefresh(this)">${l} <span>${c}</span></button>`).join("")}</div>
      <label class="ad-select"><span class="ad-sr">Status</span><select id="ad-ust" onchange="admState.status=this.value;admUsersRefresh()">${opt(admState.status, "all", "Any status")}${opt(admState.status, "active", "Active")}${opt(admState.status, "unverified", "Not activated")}${opt(admState.status, "suspended", "Suspended")}${opt(admState.status, "blocked", "Blocked")}</select></label>
      <label class="ad-select"><span class="ad-sr">Sort by</span><select id="ad-usort" onchange="admState.sort=this.value;admUsersRefresh()">${Object.entries(ADM_SORTS).map(([v, l]) => opt(admState.sort, v, "Sort: " + l)).join("")}</select></label>
      <button type="button" class="ad-btn ad-btn-ghost" onclick="admExportUsers()">${adI("download", 17)}<span>Export CSV</span></button>
      <a class="ad-btn ad-btn-ghost" href="${admHref("users", "view-as")}" data-ad-go="users" data-ad-sub="view-as">${adI("eye", 17)}<span>View-as history</span></a>
    </div>
    <div id="ad-users-res">${admUsersResHTML()}</div>`;
}
function admUsersResHTML() {
  const list = admUserList(),
    all = admUsers().length,
    filtered = admState.q || admState.role !== "all" || admState.status !== "all";
  if (!list.length) return `<p class="ad-count" aria-live="polite">0 of ${all} accounts</p>` + adEmpty("search", "No accounts match", "Try another name or ID, or clear the filters.", `<button type="button" class="ad-btn ad-btn-ghost" onclick="admUsersClear()">Clear the filters</button>`);
  return `<p class="ad-count" aria-live="polite">${list.length === all ? adPlural(all, "account") : `${list.length} of ${all} accounts`}${filtered ? ` · <button type="button" class="ad-linkbtn" onclick="admUsersClear()">Clear the filters</button>` : ""}</p>
    <div class="ad-card ad-table-card"><table class="ad-table ad-users">
      <caption class="ad-sr">Accounts, sorted by ${ADM_SORTS[admState.sort].toLowerCase()}</caption>
      <thead><tr><th scope="col">Name</th><th scope="col" class="ad-c-id">Academic ID</th><th scope="col">Role</th><th scope="col">Status</th><th scope="col" class="ad-c-courses">Courses</th><th scope="col" class="ad-c-joined">Joined</th><th scope="col">Last active</th><th scope="col" class="ad-num">Help points</th></tr></thead>
      <tbody>${list
        .map(
          (u) => `<tr data-ad-row="${u.academicId}">
          <td data-l="Name"><a class="ad-who" href="${admHref("users", u.academicId)}" data-ad-go="users" data-ad-sub="${u.academicId}">${adAv(u.name, u.color)}<span><b>${adEsc(u.name)}${authUser && authUser.academicId === u.academicId ? " <small class='ad-you'>you</small>" : ""}</b><small>${adEsc(u.email)}</small></span></a></td>
          <td data-l="Academic ID" class="ad-mono ad-c-id">${u.academicId}</td>
          <td data-l="Role">${adRole(u)}</td>
          <td data-l="Status">${adStatus(u.status)}</td>
          <td data-l="Courses" class="ad-c-courses"><span class="ad-codes" title="${u.courses.join(", ")}">${u.courses.slice(0, 3).map((c) => `<span>${c}</span>`).join("")}${u.courses.length > 3 ? `<span class="ad-codes-more" aria-label="and ${u.courses.length - 3} more: ${u.courses.slice(3).join(", ")}">+${u.courses.length - 3}</span>` : ""}</span></td>
          <td data-l="Joined" class="ad-c-joined"><time datetime="${new Date(u.joined).toISOString()}" title="${adWhen(u.joined)}">${adDate(u.joined)}</time></td>
          <td data-l="Last active">${u.last ? `<span title="${adWhen(u.last)}">${adAgo(u.last)}</span>` : `<span class="ad-muted-s">Never</span>`}</td>
          <td data-l="Help points" class="ad-num">★ ${u.stats.helpIn}</td></tr>`,
        )
        .join("")}</tbody></table></div>`;
}
let admUsersT = 0;
function admUsersRefresh(btn) {
  clearTimeout(admUsersT);
  if (btn) document.querySelectorAll(".ad-toolbar .ad-seg button").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
  admUsersT = setTimeout(() => {
    const r = document.getElementById("ad-users-res");
    if (r) r.innerHTML = admUsersResHTML();
  }, btn ? 0 : 90);
}
function admUsersClear() {
  Object.assign(admState, { q: "", role: "all", status: "all" });
  admRefresh();
  document.getElementById("ad-uq")?.focus();
}
// a click anywhere on a row opens that account (the name is the real link, for keyboards and screen readers)
document.addEventListener("click", (e) => {
  const row = e.target.closest && e.target.closest("#admin tr[data-ad-row]");
  if (!row || e.target.closest("a, button, input, select")) return;
  admGo("users", row.dataset.adRow);
});
function admExportUsers() {
  const list = admUserList(),
    cell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`,
    rows = [["Name", "Academic ID", "Email", "Role", "Tutor", "Status", "Courses", "Joined", "Last active", "Help points received", "Study sets"]].concat(
      list.map((u) => [u.name, u.academicId, u.email, u.role, u.tutor ? "yes" : "no", AD_STATUS[u.status][0], u.courses.join(" "), adWhen(u.joined), u.last ? adWhen(u.last) : "Never", u.stats.helpIn, u.stats.sets]),
    );
  const blob = new Blob(["﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }),
    a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `ccp-users-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.append(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
  admToast(`Downloaded ${adPlural(list.length, "account")} as a spreadsheet (CSV)`);
}
function admProfileHTML(u) {
  const me = authUser && authUser.academicId === u.academicId,
    st = u.stats,
    reps = admReports(),
    against = reps.filter((r) => r.against.id === u.academicId),
    by = reps.filter((r) => r.reporters.some((p) => p.id === u.academicId));
  const can =
    u.role === "admin"
      ? ["Everything a student can do", "Open this admin page", "Manage users, reports, site content and the inbox"]
      : ["Make study sets and flashcards", "Host and join live quizzes", "Join study rooms (chat, whiteboard, timer)", "Find a study partner", "Share resources and give help points", u.tutor ? "Teach 1-to-1 as a top tutor" : "Book a top tutor"];
  const box = (ic, n, l) => `<div class="ad-stat"><span class="ad-stat-ic">${adI(ic, 17)}</span><b>${n}</b><span>${l}</span></div>`;
  const id = u.academicId;
  const acts = [
    u.status === "unverified" ? `<button type="button" class="ad-btn ad-btn-primary" onclick="admSetUser('${id}',{status:'active'})">${adI("check", 17)}Activate account</button>` : "",
    `<button type="button" class="ad-btn ad-btn-ghost" onclick="admSetUser('${id}',{tutor:${!u.tutor}})">${adI("star", 17)}${u.tutor ? "Remove tutor badge" : "Make tutor"}</button>`,
    me ? "" : `<button type="button" class="ad-btn ad-btn-ghost" onclick="admSetUser('${id}',{role:'${u.role === "admin" ? "student" : "admin"}'})">${adI("shield", 17)}${u.role === "admin" ? "Remove admin role" : "Make admin"}</button>`,
    // v2.7.0: fix a name or a college email from here (PUT /api/admin/users/by-academic-id/...)
    u.real ? `<button type="button" class="ad-btn ad-btn-ghost" onclick="admEditUser('${id}')">${adI("pen", 17)}Edit details</button>` : "",
    `<a class="ad-btn ad-btn-ghost" href="mailto:${adEsc(u.email)}">${adI("mail", 17)}Email</a>`,
    typeof avProfileBtn === "function" ? avProfileBtn(u) : "",
    me || u.status === "blocked" ? "" : u.status === "suspended" ? `<button type="button" class="ad-btn ad-btn-ghost" onclick="admSetUser('${id}',{status:'active'})">${adI("play", 17)}End suspension</button>` : `<button type="button" class="ad-btn ad-btn-ghost" onclick="admSetUser('${id}',{status:'suspended'})">${adI("pause", 17)}Suspend</button>`,
    me ? "" : u.status === "blocked" ? `<button type="button" class="ad-btn ad-btn-ghost" onclick="admSetUser('${id}',{status:'active'})">${adI("undo", 17)}Unblock</button>` : `<button type="button" class="ad-btn ad-btn-danger" onclick="admSetUser('${id}',{status:'blocked'})">${adI("ban", 17)}Block</button>`,
    // v2.7.0: delete the account for good. Blocking only stops it logging in.
    me || u.role === "admin" ? "" : `<button type="button" class="ad-btn ad-btn-danger" onclick="admDeleteUser('${id}')">${adI("trash", 17)}Delete account</button>`,
  ].join("");
  const repRow = (r, role) => `<li><a class="ad-mini-rep" href="${admHref("reports", r.id)}" data-ad-go="reports" data-ad-sub="${r.id}">${adSev(r.sev)}<span><b>${adEsc(ADM_TYPES[r.type][0])}: ${adEsc(r.item)}</b><small>${role} · ${adEsc(r.reasonLabel)} · ${adAgo(r.at)} · ${r.status === "open" ? "Open" : ADM_DONE[r.status]}</small></span>${adI("right", 16)}</a></li>`;
  const feed = admActivity(u);
  return `${adCrumbs([["Users", "users"], [adEsc(u.name)]])}
    <section class="ad-card ad-prof" aria-labelledby="ad-prof-n">
      <div class="ad-prof-top">
        ${adAv(u.name, u.color, "xl")}
        <div class="ad-prof-id">
          <h2 id="ad-prof-n">${adEsc(u.name)}${me ? ` <small class="ad-you">you</small>` : ""}</h2>
          <p class="ad-prof-tags">${adRole(u)} ${adStatus(u.status)}</p>
          <dl class="ad-prof-meta">
            <div><dt>Academic ID</dt><dd class="ad-mono">${id}</dd></div>
            <div><dt>College email</dt><dd>${adEsc(u.email)}</dd></div>
            <div><dt>Joined</dt><dd>${adBoth(u.joined)}</dd></div>
            <div><dt>Last active</dt><dd>${u.last ? adBoth(u.last) : "Never logged in"}</dd></div>
          </dl>
        </div>
      </div>
      <div class="ad-prof-acts" role="group" aria-label="Manage this account">${acts}</div>
      ${admBanBanner(u)}
    </section>
    <h2 class="ad-h2">What they’ve done</h2>
    <div class="ad-stats">
      ${box("sets", st.sets, "Study sets")}${box("layout", st.cards, "Flashcards")}${box("quiz", st.hosted, "Quizzes hosted")}${box("check", st.played, "Quizzes played")}
      ${box("chart", st.score + "%", "Average quiz score")}${box("rooms", st.rooms, "Study rooms joined")}${box("msg", st.msgs, "Messages sent")}${box("file", st.res, "Resources shared")}
      ${box("star", st.helpIn, "Help points received")}${box("sparkle", st.helpOut, "Help points given")}${box("calendar", adPlural(st.streak, "day"), "Study streak")}${box("clock", u.last ? adAgo(u.last) : "Never", "Last active")}
    </div>
    <div class="ad-grid ad-grid-prof">
      <section class="ad-card" aria-labelledby="ad-prof-act"><header class="ad-card-hd"><h2 id="ad-prof-act">${adI("clock", 18)}Recent activity</h2></header>
        ${feed.length ? `<ol class="ad-timeline">${feed.map((a) => `<li><span class="ad-tl-ic">${adI(a.ic, 15)}</span><span class="ad-tl-t">${adEsc(a.text)}</span>${adTime(a.at)}</li>`).join("")}</ol>` : adEmpty("clock", "Nothing yet", u.status === "unverified" ? "They haven’t logged in yet." : "")}
      </section>
      <div class="ad-stack-col">
        <section class="ad-card" aria-labelledby="ad-prof-rep"><header class="ad-card-hd"><h2 id="ad-prof-rep">${adI("flag", 18)}Reports</h2></header>
          ${against.length || by.length ? `<ul class="ad-mini-reps">${against.map((r) => repRow(r, "About them")).join("")}${by.map((r) => repRow(r, "They reported it")).join("")}</ul>` : `<p class="ad-muted-s">No reports about them, and none sent by them.</p>`}
        </section>
        ${u.banLog.length ? `<section class="ad-card" aria-labelledby="ad-prof-ban"><header class="ad-card-hd"><h2 id="ad-prof-ban">${adI("ban", 18)}Blocks and suspensions</h2></header><ol class="ad-timeline">${[...u.banLog].reverse().map((e) => `<li><span class="ad-tl-ic">${adI(e.a === "blocked" ? "ban" : e.a === "suspended" ? "pause" : e.a === "lifted" ? "play" : "undo", 15)}</span><span class="ad-tl-t">${admBanLogText(e)}</span>${adTime(e.at)}</li>`).join("")}</ol></section>` : ""}
        ${typeof awProfileHTML === "function" ? awProfileHTML(u) : ""}
        ${typeof avProfileHTML === "function" && u.role !== "admin" ? avProfileHTML(u) : ""}
        <section class="ad-card" aria-labelledby="ad-prof-c"><header class="ad-card-hd"><h2 id="ad-prof-c">${adI("sets", 18)}Courses</h2></header><p class="ad-codes ad-codes-lg">${u.courses.map((c) => `<span>${c} · ${adEsc((COURSES.find((x) => x.startsWith(c)) || c).slice(c.length + 1))}</span>`).join("")}</p></section>
        <section class="ad-card" aria-labelledby="ad-prof-can"><header class="ad-card-hd"><h2 id="ad-prof-can">${adI("key", 18)}What they can do</h2></header><ul class="ad-can">${can.map((c) => `<li>${adI("check", 15)}${c}</li>`).join("")}</ul></section>
      </div>
    </div>`;
}
/* v2.7.0 - fix a student's name or college email from the admin page.
   The role, the tutor badge and blocking already had buttons; the details themselves had none,
   so a name typed wrongly at registration could not be corrected by anyone. The server route
   accepts name and email alongside the rest. */
async function admEditUser(id) {
  const u = admUser(id);
  if (!u) { admToast("That account is not here any more.", "error"); return; }
  if (!u.real) { admToast("That is one of the sample accounts, so there is nothing to edit.", "info"); return; }
  const v = await ccpForm({
    title: "Edit " + u.name,
    body: "The academic id cannot be changed: it is how the college identifies the student.",
    okText: "Save changes",
    fields: [
      { key: "name", label: "Name", value: u.name },
      { key: "email", label: "College email", type: "email", value: u.email },
    ],
  });
  if (v === null) return;
  const name = String(v.name || "").trim();
  const email = String(v.email || "").trim();
  if (!name) { admToast("A name cannot be empty.", "error"); return; }
  if (!email || !/^\S+@\S+\.\S+$/.test(email)) { admToast("That email does not look right.", "error"); return; }
  if (name === u.name && email === u.email) return;

  if (window.ccpApi && ccpApi.isLive()) {
    let r = null;
    try { r = await ccpApi.adminSetUserFields(id, { name, email }); } catch (_) { r = null; }
    if (!r || !r.ok) {
      const code = r && r.status;
      admToast(
        code === 403 ? "The server does not accept this account as an admin, so nothing was saved."
        : code === 401 ? "Your sign-in has expired. Sign in again."
        : code === 404 ? "The server has no account with that academic id."
        : "The server did not save that" + (code ? " (error " + code + ")" : "") + ". Nothing was changed.",
        "error");
      return;
    }
  }
  // this browser's own copy of the account, so the change shows at once
  try {
    const accounts = typeof loadAccounts === "function" ? loadAccounts() : {};
    const a = accounts[id];
    if (a) { a.name = name; a.email = email; saveAccount(a); }
  } catch (_) {}
  admPatch("users", id, { name, email });
  admUsersCache = null;
  admToast("Saved", "success");
  admPaint({ focus: "#ad-h1", scroll: "keep" });
}

/* v2.7.0 - delete an account for good.
   Blocking leaves the account in the table and only stops it logging in; the test accounts made
   while building CCP need to go properly. The server does the work in one transaction: it asks
   the database which columns point at this account, clears the ones that allow it and deletes
   the rest, then the account. If anything still points at it the database refuses, nothing is
   deleted, and the message below says so. */
async function admDeleteUser(id) {
  const u = admUser(id);
  if (!u) { admToast("That account is not here any more.", "error"); return; }
  const me = typeof authUser === "object" && authUser && String(authUser.academicId) === String(id);
  if (me) { admToast("That is the account you are signed in with.", "info"); return; }
  if (u.role === "admin") { admToast("That is an admin account. Remove the admin role first, then delete it.", "info"); return; }
  if (!u.real) { admToast("That is one of the sample accounts, so there is nothing to delete.", "info"); return; }

  if (!(await ccpConfirm({
    title: "Delete " + u.name + "\u2019s account?",
    body:
      "Everything of theirs goes with it: their study sets and cards, their study rooms and messages, " +
      "their saved sets, ratings, progress, resources and partner listings.\n\n" +
      "This cannot be undone. To stop someone logging in without destroying their work, use Block instead.",
    okText: "Delete the account",
    danger: true,
  }))) return;

  if (window.ccpApi && ccpApi.isLive()) {
    let r = null;
    try { r = await ccpApi.adminDeleteUser(id); } catch (_) { r = null; }
    if (!r || !r.ok) {
      const code = r && r.status;
      const said = r && r.data && (r.data.error || r.data.detail);
      admToast(
        code === 403 ? "The server does not accept this account as an admin, so nothing was deleted."
        : code === 401 ? "Your sign-in has expired. Sign in again and try once more."
        : code === 404 ? "The server has no account with that academic id. Nothing was deleted."
        : code === 409 ? (said || "Nothing was deleted.")
        : "The server refused to delete it" + (code ? " (error " + code + ")" : "") + ". Nothing was deleted.",
        "error");
      return;
    }
  }
  // gone on the server: take it out of this browser's own account list too
  try {
    const accounts = typeof loadAccounts === "function" ? loadAccounts() : {};
    if (accounts[id]) {
      delete accounts[id];
      localStorage.setItem("ccp.accounts", JSON.stringify(accounts));
    }
  } catch (_) {}
  admPut("users", id, undefined);
  admUsersCache = null;
  admToast("Account deleted", "success");
  admGo("users", "", {}, { replace: true, full: true, focus: "#ad-h1" });
}

async function admSetUser(id, patch) {
  const u = admUser(id);
  if (!u) return;
  // v2.4.0: block or suspend (a temporary ban), each with or without a message; every change is kept in the account's history
  // TODO(backend): PATCH /api/admin/users/{id} { status: blocked|suspended|active, until?, message? } — the server ends their sessions
  const now = Date.now(),
    by = typeof authUser === "object" && authUser ? authUser.name : "An admin",
    log = [...(((admLoad().users || {})[id] || {}).log || [])];
  let len = "";
  if (patch.status === "blocked" || patch.status === "suspended") {
    const b = await admBanDialog(u, patch.status);
    if (!b) return;
    len = b.len;
    log.push({ a: patch.status, at: now, by, len: b.len, msg: b.msg });
    patch = { status: patch.status, until: b.until, msg: b.msg, by, at: now, log };
  } else if (patch.status === "active" && (u.status === "blocked" || u.status === "suspended")) {
    log.push({ a: u.status === "blocked" ? "unblocked" : "lifted", at: now, by });
    patch = { status: "active", until: null, msg: "", by: "", at: 0, log };
  }
  if (patch.role === "admin" && !(await admConfirm({ title: `Make ${u.name} an admin?`, text: "Admins can open this page: manage users, reports, site content and the inbox.", ok: "Make admin" }))) return;
  admPatch("users", id, patch);
  // a real account in this browser: the change also reaches its login (blocked / suspended can't log in; a new admin lands here)
  if (typeof loadAccounts === "function") {
    const a = loadAccounts()[id];
    if (a) {
      if (patch.role) a.role = patch.role;
      if (patch.status) {
        a.blocked = patch.status === "blocked";
        a.suspendedUntil = patch.status === "suspended" ? patch.until : null;
        a.banMsg = patch.status === "blocked" || patch.status === "suspended" ? patch.msg || "" : "";
        if (patch.status === "active" && !a.password) a.activatedByAdmin = true;
      }
      saveAccount(a);
    }
  }
  // v2.7.0: wait for the server and say so if it refused, instead of changing this browser only.
  if (window.ccpApi && ccpApi.isLive() && (patch.role || patch.status || patch.tutor !== undefined)) {
    let r = null;
    try { r = await ccpApi.adminUpdateUser(id, patch); } catch (_) { r = null; }
    if (r && !r.ok && !r.nothing) {
      const code = r.status;
      admToast(
        code === 403 ? "Changed in this browser only: the server does not accept this account as an admin."
        : code === 401 ? "Changed in this browser only: your sign-in has expired. Sign in again."
        : code === 404 ? "Changed in this browser only: the server has no account with that academic id."
        : code === 409 ? ((r.data && r.data.error) || "The server would not make that change.")
        : "Changed in this browser only: the server refused it" + (code ? " (error " + code + ")" : "") + ".",
        "error");
      admPaint({ focus: "#ad-h1", scroll: "keep" });
      return;
    }
  }
  const first = adFirst(u.name),
    sees = patch.msg ? ` · ${u.gender === "f" ? "she" : "he"}’ll see your message` : "";
  admToast(
    patch.status === "blocked" ? `${first} is blocked${sees}` : patch.status === "suspended" ? `${first} is suspended for ${len}${sees}` : patch.status === "active" ? (u.status === "blocked" ? `${first} is unblocked` : u.status === "suspended" ? `${first}’s suspension has ended` : `${first}’s account is active`) : patch.role ? (patch.role === "admin" ? `${first} is an admin now` : `${first} is a student again`) : patch.tutor ? `${first} has the tutor badge` : `Tutor badge removed`,
  );
  admRefresh();
}

/* ---------- v2.4.0: block / suspend, with or without a message ---------- */
const ADM_BAN_LENS = [[1, "1 day"], [3, "3 days"], [7, "1 week"], [14, "2 weeks"], [30, "1 month"]];
const admUntil = (t) => {
  const d = new Date(t);
  return `${AD_DAY[d.getDay()].slice(0, 3)} ${d.getDate()} ${AD_MON[d.getMonth()]}, ${adClock(t)}`; // Mon 3 Nov, 9:41 PM
};
function admLeft(t) {
  const m = Math.max(1, Math.round((t - Date.now()) / 60000));
  if (m < 60) return adPlural(m, "minute") + " left";
  const h = Math.round(m / 60);
  return h < 48 ? adPlural(h, "hour") + " left" : adPlural(Math.round(h / 24), "day") + " left";
}
// the line at the top of a student's page
function admBanBanner(u) {
  const b = u.ban || {},
    by = b.by ? ` by ${adEsc(b.by)}${b.at ? `, ${adWhen(b.at)}` : ""}` : "",
    msg = b.msg ? `<span class="ad-ban-said">Message they see: “${adEsc(b.msg)}”</span>` : b.at ? `<span class="ad-ban-said">No message: they only see that the account is ${u.status}.</span>` : "";
  if (u.status === "blocked") return `<div class="ad-banner ad-tone-bad ad-ban-bn">${adI("ban", 17)}<span><b>Blocked${by}.</b> This account can’t log in until it’s unblocked.${msg}</span></div>`;
  if (u.status === "suspended") return `<div class="ad-banner ad-tone-warn ad-ban-bn">${adI("pause", 17)}<span><b>Suspended until ${admUntil(u.until)}</b> (${admLeft(u.until)})${by ? "," + by : ""}. This account can’t log in until then; it ends by itself.${msg}</span></div>`;
  if (u.status === "unverified") return `<p class="ad-banner ad-tone-warn">${adI("clock", 17)}On the college roster, but hasn’t logged in and confirmed the email code yet.</p>`;
  return "";
}
function admBanLogText(e) {
  const by = ` by ${adEsc(e.by || "an admin")}`,
    said = e.a === "blocked" || e.a === "suspended" ? (e.msg ? ` · message: “${adEsc(e.msg)}”` : " · no message") : "";
  return (e.a === "blocked" ? `Blocked${by}` : e.a === "suspended" ? `Suspended for ${adEsc(e.len || "a while")}${by}` : e.a === "lifted" ? `Suspension ended early${by}` : `Unblocked${by}`) + said;
}
// Reports: what else can be done to the person reported
function admDecideMore(r, W) {
  const u = r.against.id && admUser(r.against.id);
  if (!u || u.role === "admin") return "";
  if (u.status === "blocked") return `${W}’s account is already blocked.`;
  const sus = u.status === "suspended" ? `${W} is suspended until ${admUntil(u.until)}. ` : "";
  return `${sus}Serious or keeps happening? ${u.status === "suspended" ? "" : `<button type="button" class="ad-linkbtn ad-linkbtn-bad" onclick="admSetUser('${u.academicId}',{status:'suspended'})">Suspend ${W}…</button> or `}<button type="button" class="ad-linkbtn ad-linkbtn-bad" onclick="admSetUser('${u.academicId}',{status:'blocked'})">Block ${W}…</button>`;
}
// the window: how long (suspend), and whether to tell them why. Resolves { until, len, msg } or null (cancelled)
function admBanDialog(u, kind) {
  return new Promise((done) => {
    const m = document.getElementById("auth-modal"),
      back = document.activeElement,
      sus = kind === "suspended",
      f = u.gender === "f",
      They = f ? "She" : "He",
      they = f ? "she" : "he",
      first = adEsc(adFirst(u.name));
    let days = 3;
    const label = () => ADM_BAN_LENS.find(([d]) => d === days)[1];
    m.innerHTML = `<div class="auth-box ad-ban" role="dialog" aria-modal="true" aria-labelledby="ad-ban-t" aria-describedby="ad-ban-p">
      <h3 id="ad-ban-t">${sus ? "Suspend" : "Block"} ${adEsc(u.name)}?</h3>
      <p id="ad-ban-p">${sus ? `${They} can’t log in until the time is up; then it ends by itself.` : `${They} can’t log in until you unblock ${f ? "her" : "him"}.`} ${f ? "Her" : "His"} sets and messages stay.</p>
      ${sus ? `<fieldset class="ad-ban-sec"><legend>For how long?</legend><div class="ad-seg ad-ban-lens" role="group" aria-label="For how long">${ADM_BAN_LENS.map(([d, l]) => `<button type="button" data-len="${d}" aria-pressed="${d === days}">${l}</button>`).join("")}</div><p class="ad-ban-until" id="ad-ban-until" aria-live="polite"></p></fieldset>` : ""}
      <fieldset class="ad-ban-sec"><legend>Tell ${first} why?</legend>
        <label class="ad-ban-opt"><input type="radio" name="ad-ban-m" value="1" checked><span><b>Send a message</b><small>${They} sees it when ${they} tries to log in, and it goes to ${f ? "her" : "his"} college email.</small></span></label>
        <label class="ad-field ad-ban-msg" id="ad-ban-mf"><span class="ad-sr">Message to ${first}</span><textarea id="ad-ban-text" rows="3" maxlength="500" placeholder="e.g. You shared quiz answers in a study room. Please read the community rules."></textarea></label>
        <p class="ad-ban-err" id="ad-ban-err" role="alert" hidden>Write the message, or choose “No message”.</p>
        <label class="ad-ban-opt"><input type="radio" name="ad-ban-m" value="0"><span><b>No message</b><small>${They} only sees that the account is ${sus ? "suspended, and until when" : "blocked"}.</small></span></label>
      </fieldset>
      <div class="confirm-row"><button type="button" class="lp-btn ghost" data-cf="0">Cancel</button><button type="button" class="lp-btn ad-cf-danger" data-cf="1"></button></div></div>`;
    const ok = m.querySelector('[data-cf="1"]'),
      text = m.querySelector("#ad-ban-text"),
      err = m.querySelector("#ad-ban-err"),
      withMsg = () => m.querySelector('input[name="ad-ban-m"]:checked').value === "1";
    const paint = () => {
      ok.textContent = sus ? `Suspend for ${label()}` : "Block";
      const un = m.querySelector("#ad-ban-until");
      if (un) un.textContent = `Until ${admUntil(Date.now() + days * AD_D)}`;
      m.querySelector("#ad-ban-mf").hidden = !withMsg();
      if (!withMsg()) err.hidden = true;
    };
    paint();
    m.classList.add("open");
    const finish = (val) => {
      m.removeEventListener("click", onClick);
      m.removeEventListener("change", onChange);
      document.removeEventListener("keydown", onKey, true);
      m.classList.remove("open");
      m.innerHTML = "";
      if (back && back.isConnected) back.focus({ preventScroll: true });
      done(val);
    };
    const go = () => {
      const msg = withMsg() ? text.value.trim() : "";
      if (withMsg() && !msg) {
        err.hidden = false;
        text.focus();
        return;
      }
      finish({ until: sus ? Date.now() + days * AD_D : null, len: sus ? label() : "", msg });
    };
    const onClick = (e) => {
      const l = e.target.closest("[data-len]"),
        b = e.target.closest("[data-cf]");
      if (l) {
        days = Number(l.dataset.len);
        m.querySelectorAll("[data-len]").forEach((x) => x.setAttribute("aria-pressed", String(x === l)));
        paint();
      } else if (b) b.dataset.cf === "1" ? go() : finish(null);
      else if (e.target === m) finish(null);
    };
    const onChange = (e) => {
      if (e.target.name !== "ad-ban-m") return;
      paint();
      if (withMsg()) text.focus();
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        finish(null);
      } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && e.target === text) {
        e.preventDefault();
        go();
      } else if (e.key === "Tab") {
        const fs = [...m.querySelectorAll("button, textarea, input")].filter((x) => x.offsetParent !== null && (x.type !== "radio" || x.checked)),
          i = fs.indexOf(document.activeElement);
        e.preventDefault();
        fs[(i + (e.shiftKey ? -1 : 1) + fs.length) % fs.length].focus();
      }
    };
    m.addEventListener("click", onClick);
    m.addEventListener("change", onChange);
    document.addEventListener("keydown", onKey, true);
    (sus ? m.querySelector('[data-len][aria-pressed="true"]') : text).focus();
  });
}

/* ===================================================================== REPORTS */
function admRepList() {
  const q = admState.repQ.trim().toLowerCase(),
    rank = { high: 0, medium: 1, low: 2 };
  return admReports()
    .filter((r) => (admState.rep === "all" ? true : admState.rep === "open" ? r.status === "open" : r.status !== "open"))
    .filter((r) => !q || [r.item, r.reasonLabel, r.against.name, ADM_TYPES[r.type][0], r.where.join(" "), ...r.reporters.map((p) => p.name)].join(" ").toLowerCase().includes(q))
    .sort(admState.repSort === "sev" ? (a, b) => rank[a.sev] - rank[b.sev] || b.lastAt - a.lastAt : (a, b) => b.lastAt - a.lastAt);
}
function admReportsHTML() {
  const all = admReports(),
    n = { open: all.filter((r) => r.status === "open").length, done: all.filter((r) => r.status !== "open").length, all: all.length };
  return `<div class="ad-toolbar" role="search" aria-label="Find reports">
      <div class="ad-seg" role="group" aria-label="Show">${[["open", "Open"], ["done", "Handled"], ["all", "All"]].map(([v, l]) => `<button type="button" aria-pressed="${admState.rep === v}" onclick="admState.rep='${v}';admRepRefresh(true)">${l} <span>${n[v]}</span></button>`).join("")}</div>
      <label class="ad-search">${adI("search", 18)}<span class="ad-sr">Search reports</span><input type="search" id="ad-rq" placeholder="Search a name, a reason, a course…" value="${adEsc(admState.repQ)}" oninput="admState.repQ=this.value;admRepRefresh()" autocomplete="off"><kbd aria-hidden="true">/</kbd></label>
      <label class="ad-select"><span class="ad-sr">Sort by</span><select onchange="admState.repSort=this.value;admRepRefresh(true)"><option value="new"${admState.repSort === "new" ? " selected" : ""}>Sort: Newest first</option><option value="sev"${admState.repSort === "sev" ? " selected" : ""}>Sort: Most serious first</option></select></label>
    </div>
    <div class="ad-split${admState.sub ? " has-sel" : ""}">
      <div class="ad-list-wrap"><p class="ad-count" id="ad-rep-count" aria-live="polite">${admRepCount()}</p><div class="ad-list" id="ad-rep-list" aria-label="Reports">${admRepListHTML()}</div></div>
      <section class="ad-detail" id="ad-detail" aria-label="Report details">${admReportDetailHTML()}</section>
    </div>`;
}
function admRepListHTML() {
  const list = admRepList();
  if (!list.length) return adEmpty(admState.rep === "open" && !admState.repQ ? "check" : "search", admState.rep === "open" && !admState.repQ ? "No open reports" : "Nothing matches", admState.rep === "open" && !admState.repQ ? "When students report something, it shows up here." : "Try another word, or show all reports.");
  return list
    .map(
      (r) => `<a class="ad-li ad-rep-li ad-sev-edge-${r.sev}" href="${admHref("reports", r.id)}" data-ad-go="reports" data-ad-sub="${r.id}"${admState.sub === r.id ? ' aria-current="true"' : ""}>
      <span class="ad-li-ic">${adI(ADM_TYPES[r.type][1], 17)}</span>
      <span class="ad-li-main">
        <span class="ad-li-top"><b>${adEsc(r.item)}</b>${adTime(r.lastAt, true)}</span>
        <span class="ad-li-sub">${adEsc(ADM_TYPES[r.type][0])} · against <b>${adEsc(r.against.name)}</b></span>
        <span class="ad-li-tags">${adSev(r.sev)}<span class="ad-chip">${adEsc(r.reasonLabel)}</span>${r.reporters.length > 1 ? `<span class="ad-chip ad-chip-hot">${r.reporters.length} reports</span>` : ""}${r.status !== "open" ? `<span class="ad-chip">${adI(r.status === "dismissed" ? "check" : r.status === "deleted" ? "trash" : "eyeOff", 12)}${r.status === "dismissed" ? "Dismissed" : r.status === "deleted" ? "Deleted" : "Hidden"}</span>` : ""}</span>
      </span></a>`,
    )
    .join("");
}
function admRepRefresh(now) {
  clearTimeout(admUsersT);
  if (now) document.querySelectorAll('.ad-toolbar .ad-seg button').forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("onclick").includes(`'${admState.rep}'`))));
  admUsersT = setTimeout(() => {
    const l = document.getElementById("ad-rep-list"),
      c = document.getElementById("ad-rep-count");
    if (!l) return;
    l.innerHTML = admRepListHTML();
    c.textContent = admRepCount();
  }, now ? 0 : 90);
}
function admRepCount() {
  const n = admRepList().length;
  return `${adPlural(n, "report")}${admState.rep === "open" ? " open" : admState.rep === "done" ? " handled" : ""}${admState.repQ.trim() ? ` matching “${admState.repQ.trim()}”` : ""}`;
}
function admReportDetailHTML() {
  const r = admReports().find((x) => x.id === admState.sub);
  if (!r) return admState.sub ? adEmpty("search", "Report not found", "It may have been removed.") : adEmpty("flag", "Choose a report", "Pick one on the left to see who reported what, and when.");
  const first = r.first,
    person = (p, role, extra) => `<div class="ad-party">
      <span class="ad-party-role">${role}</span>
      <a class="ad-party-who" href="${admHref("users", p.id)}" data-ad-go="users" data-ad-sub="${p.id}">${adAv(p.name, p.color, "md")}<span><b>${adEsc(p.name)}</b><small>${p.id}</small></span></a>
      ${extra || ""}</div>`;
  const earlier = admReports().filter((x) => x.against.id === r.against.id && x.id !== r.id);
  const others = r.reporters.slice(1);
  const reportedBy = person(first, "Reported by", others.length ? `<p class="ad-party-more">+ ${adPlural(others.length, "other student")}: ${others.map((p) => `<a href="${admHref("users", p.id)}" data-ad-go="users" data-ad-sub="${p.id}">${adEsc(p.name)}</a>`).join(", ")}</p>` : "");
  const against = person(r.against, "Against", `<p class="ad-party-more">${earlier.length ? `${adPlural(earlier.length, "earlier report")}: ${earlier.map((x) => `<a href="${admHref("reports", x.id)}" data-ad-go="reports" data-ad-sub="${x.id}">${adEsc(x.reasonLabel.toLowerCase())}</a> (${x.status === "open" ? "open" : ADM_DONE[x.status].toLowerCase()})`).join(", ")}` : "No earlier reports"}</p>`);
  const tl = [
    ...r.reporters.map((p, i) => ({ at: p.at, ic: "flag", t: `<b>${adEsc(p.name)}</b> reported it${i ? " too" : ""}`, words: p.words })),
    ...r.log.map((l) => ({ at: l.at, ic: l.a === "open" ? "undo" : l.a === "deleted" ? "trash" : l.a === "hidden" ? "eyeOff" : "check", t: `<b>${adEsc(l.by || "An admin")}</b> ${{ hidden: "hid it from students", deleted: "deleted it", dismissed: "dismissed the report", open: "reopened it" }[l.a]}${l.warned ? ` and warned ${adEsc(adFirst(r.against.name))}` : ""}`, words: l.note, note: true })),
  ].sort((a, b) => a.at - b.at);
  const W = adEsc(adFirst(r.against.name));
  const acts =
    r.status === "open"
      ? `<section class="ad-decide" aria-labelledby="ad-dec-h"><h3 id="ad-dec-h">What do you want to do?</h3>
        <div class="ad-decide-opts">
          <button type="button" class="ad-opt" onclick="admHandle('${r.id}','hidden')"><span class="ad-opt-ic ad-tone-warn">${adI("eyeOff", 18)}</span><span><b>Hide it</b><small>Students can’t see it. You can undo this.</small></span></button>
          <button type="button" class="ad-opt" onclick="admHandle('${r.id}','deleted')"><span class="ad-opt-ic ad-tone-bad">${adI("trash", 18)}</span><span><b>Delete it</b><small>Removed for everyone.</small></span></button>
          <button type="button" class="ad-opt" onclick="admHandle('${r.id}','dismissed')"><span class="ad-opt-ic ad-tone-good">${adI("check", 18)}</span><span><b>Dismiss the report</b><small>Nothing wrong: it stays as it is.</small></span></button>
        </div>
        <label class="ad-check"><input type="checkbox" id="ad-warn"> Also send ${W} a warning about the community rules</label>
        <label class="ad-field"><span>Note for the team <small>(optional, only admins see it)</small></span><textarea id="ad-note" rows="2" placeholder="e.g. Spoke to him in the room; he removed the link."></textarea></label>
        <p class="ad-decide-more">${admDecideMore(r, W)}</p>
      </section>`
      : `<section class="ad-result ad-tone-${r.status === "dismissed" ? "good" : r.status === "deleted" ? "bad" : "warn"}" aria-label="What happened">
        <span class="ad-result-ic">${adI(r.status === "dismissed" ? "check" : r.status === "deleted" ? "trash" : "eyeOff", 20)}</span>
        <div><b>${ADM_DONE[r.status]}</b><p>by ${adEsc(r.handled.by || "an admin")} · ${adBoth(r.handled.at)}${r.handled.warned ? ` · ${W} was warned` : ""}</p>${r.handled.note ? `<p class="ad-result-note">“${adEsc(r.handled.note)}”</p>` : ""}</div>
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="admHandle('${r.id}','open')">${adI("undo", 16)}Undo</button>
      </section>${(() => {
        const next = admReports().filter((x) => x.status === "open" && x.id !== r.id).sort((a, b) => b.lastAt - a.lastAt)[0];
        return next ? `<p class="ad-next"><a class="ad-link" href="${admHref("reports", next.id)}" data-ad-go="reports" data-ad-sub="${next.id}">Next open report: “${adEsc(next.item)}”${adI("right", 15)}</a></p>` : `<p class="ad-next ad-muted-s">${adI("check", 15)} No more open reports.</p>`;
      })()}`;
  return `<div class="ad-det">
    <button type="button" class="ad-back" onclick="admGo('reports','',{},{focus:false})">${adI("left", 17)}All reports</button>
    <header class="ad-det-hd">
      <p class="ad-det-tags">${adSev(r.sev)}<span class="ad-chip">${adI(ADM_TYPES[r.type][1], 13)}${ADM_TYPES[r.type][0]}</span>${r.status === "open" ? `<span class="ad-chip ad-chip-hot">Open</span>` : ""}</p>
      <h2 id="ad-det-h" tabindex="-1">${adEsc(r.item)}</h2>
      <p class="ad-where">${adI("pin", 15)}${r.where.map(adEsc).join(` <span aria-hidden="true">›</span> `)}</p>
    </header>
    <div class="ad-parties">${reportedBy}${against}</div>
    <dl class="ad-facts">
      <div><dt>${adI("clock", 15)}Reported</dt><dd><time datetime="${new Date(r.at).toISOString()}">${adLongDate(r.at)}, ${adClock(r.at)}</time><small>${adAgo(r.at)[0].toUpperCase() + adAgo(r.at).slice(1)}${r.reporters.length > 1 ? ` · last report ${adAgo(r.lastAt)} (${adClock(r.lastAt)})` : ""}</small></dd></div>
      <div><dt>${adI("alert", 15)}Reason</dt><dd>${adEsc(r.reasonLabel)}<small>${r.sev === "high" ? "High: check it first." : r.sev === "medium" ? "Medium." : "Low."}${r.reporters.length >= 3 ? ` Raised because ${r.reporters.length} students reported it.` : ""}</small></dd></div>
    </dl>
    ${first.words ? `<figure class="ad-said"><blockquote>${adEsc(first.words)}</blockquote><figcaption>${adEsc(first.name)}, when reporting</figcaption></figure>` : ""}
    <figure class="ad-quote"><figcaption>${adI(ADM_TYPES[r.type][1], 15)}What was reported</figcaption><blockquote>${adEsc(r.excerpt)}</blockquote></figure>
    ${typeof awReportLink === "function" ? awReportLink(r) : ""}
    ${acts}
    <section class="ad-tl-sec" aria-labelledby="ad-tl-h"><h3 id="ad-tl-h">History</h3><ol class="ad-timeline">${tl.map((x) => `<li><span class="ad-tl-ic">${adI(x.ic, 15)}</span><span class="ad-tl-t">${x.t}${x.words ? `<small>${x.note ? "Note: " : ""}“${adEsc(x.words)}”</small>` : ""}</span>${adTime(x.at)}</li>`).join("")}</ol></section>
  </div>`;
}
async function admHandle(id, a) {
  const r = admReports().find((x) => x.id === id);
  if (!r) return;
  if (a === "deleted" && !(await admConfirm({ title: "Delete it for everyone?", text: `“${r.item}” will be removed from CCP.`, ok: "Delete", danger: true }))) return;
  const note = (document.getElementById("ad-note")?.value || "").trim(),
    warned = a !== "open" && a !== "dismissed" && !!document.getElementById("ad-warn")?.checked;
  const o = (admLoad().reports || {})[id] || {};
  admPatch("reports", id, { log: [...(o.log || []), { a, by: authUser.name, byId: authUser.academicId, at: Date.now(), note, warned }] }); // TODO(backend): POST /admin/reports/{id} {action, note, warn}
  admToast(a === "open" ? "Report reopened" : a === "hidden" ? `Hidden from students${warned ? " · warning sent" : ""}` : a === "deleted" ? `Deleted${warned ? " · warning sent" : ""}` : "Report dismissed", "success");
  admPaint({ focus: "#ad-det-h", scroll: "keep" });
}

/* ===================================================================== SITE CONTENT */
const ADM_COLORS = ["#4f46e5", "#fb6a4a", "#0f9d94", "#7c3aed", "#e0448a", "#2563eb", "#e0982a", "#159a5b"];
const ADM_SECS = [
  { id: "prices", label: "Prices", ic: "tag", desc: "CCP Pro’s monthly price: the Pricing section, the “% off” badges and Sanad’s answers." },
  { id: "tutors", key: "instructors", label: "Top tutors", ic: "star", one: "tutor", data: () => CCP_INSTRUCTORS, desc: "The tutor cards on the homepage and on Home in the app.",
    blank: () => ({ name: "", course: "CS360", rank: "", rating: 5, sessions: 0, color: ADM_COLORS[(admDraft.tutors || []).length % ADM_COLORS.length] }),
    title: (x) => x.name || "New tutor",
    sum: (x) => `${x.course} · ★ ${(+x.rating || 0).toFixed(1)} · ${+x.sessions || 0} sessions`,
    fields: [["name", "Name", "text", "e.g. Noura K."], ["course", "Course", "course"], ["rank", "Rank line", "text", "e.g. #1 in Interface Design"], ["rating", "Rating (0–5)", "rating"], ["sessions", "Sessions given", "int"], ["color", "Colour", "color"]] },
  { id: "faq", key: "faq", label: "FAQ", ic: "help", one: "question", data: () => CCP_FAQ, desc: "The questions at the bottom of the homepage. Sanad answers from them too.",
    blank: () => ({ q: "", a: "" }), title: (x) => x.q || "New question", sum: (x) => admCut(x.a, "No answer yet"),
    fields: [["q", "Question", "text", "e.g. Can I use CCP on my phone?"], ["a", "Answer", "area", "Write the answer students will read"]] },
  { id: "rooms", key: "liveRooms", label: "Live rooms", ic: "rooms", one: "room", data: () => CCP_LIVE_ROOMS, desc: "“Happening now” on the homepage: the rooms students can join after logging in.",
    blank: () => ({ name: "", course: "CS360", members: [], count: 1 }), title: (x) => x.name || "New room",
    sum: (x) => `${x.course} · ${+x.count || 0} studying${(x.members || []).length ? " · " + x.members.slice(0, 3).join(", ") + (x.members.length > 3 ? "…" : "") : ""}`,
    fields: [["name", "Room name", "text", "e.g. CS361 — Subnet Drills"], ["course", "Course", "course"], ["count", "Studying now", "int"], ["members", "Who’s in it (names, separated by commas)", "list", "e.g. Faisal R., Sara H."]] },
  { id: "sanad", key: "sanadExtra", label: "Sanad’s answers", ic: "bot", one: "answer", data: () => ccpSite("sanadExtra", []), desc: "Extra answers for Sanad, the homepage helper: when a question has one of the words, it gives your answer.",
    blank: () => ({ k: "", a: "" }), title: (x) => (x.k ? x.k.split(",")[0].trim() : "New answer"), sum: (x) => admCut(x.a, "No answer yet"),
    fields: [["k", "When a question has these words (separate choices with commas; the words can be in any order)", "text", "e.g. delete account, close account"], ["a", "Sanad answers", "area", "Write the answer, the way Sanad would say it"]] },
];
const admDraft = {};
const admCut = (t, empty) => (t ? (String(t).length > 90 ? String(t).slice(0, 88).trimEnd() + "…" : String(t)) : empty);
const admOpen = {}; // which items are unfolded, per part
const admIsOpen = (id, i) => !!(admOpen[id] && admOpen[id].has(i));
const admSec = (id) => ADM_SECS.find((s) => s.id === id) || ADM_SECS[0];
const admClone = (v) => JSON.parse(JSON.stringify(v));
function admSaved(id) {
  const s = admSec(id);
  if (s.saved) return admClone(s.saved()); // v2.5.0 update 3: a part that saves a whole object (Privacy, Terms)
  if (id === "prices") {
    const p = ccpSite("plans", CCP_PLANS);
    return { proFull: +p.proFull, proOffer: +p.proOffer };
  }
  return admClone(s.data() || []);
}
const admWork = (id) => admDraft[id] || (admDraft[id] = admSaved(id));
const admDirty = (id) => !!admDraft[id] && JSON.stringify(admDraft[id]) !== JSON.stringify(admSaved(id));
const admAnyDirty = () => ADM_SECS.some((s) => admDirty(s.id));
const admEdited = (id) => ccpSiteHas(id === "prices" ? "plans" : admSec(id).key);
// v2.5.0 update 3: the parts come in groups (Homepage; Selling; The app: js/admin-content.js), and a part can count itself
const admCount = (s) => (s.count ? s.count() : s.id === "prices" ? `${CCP_PLANS.currency} ${admWork("prices").proOffer}` : adPlural(admWork(s.id).length, s.one));
function admContentHTML() {
  const cur = admSec(admState.sub).id,
    groups = [...new Set(ADM_SECS.map((s) => s.group || "Homepage"))];
  return `<div class="ad-content">
    <nav class="ad-cnav" aria-label="Parts of CCP you can change">
      ${groups
        .map(
          (g) => `<p class="ad-cnav-t">${adEsc(g)}</p>
      <ul>${ADM_SECS.filter((s) => (s.group || "Homepage") === g)
        .map(
          (s) => `<li><a href="${admHref("content", s.id)}" data-ad-go="content" data-ad-sub="${s.id}" data-ad-focus="#ad-csec-h"${s.id === cur ? ' aria-current="page"' : ""}>
          <span class="ad-cnav-ic">${adI(s.ic, 18)}</span><span class="ad-cnav-l"><b>${s.label}</b><small>${admCount(s)}</small></span>
          ${admDirty(s.id) ? `<span class="ad-dot-unsaved" title="Unsaved changes">Unsaved</span>` : admEdited(s.id) ? `<span class="ad-dot-edited" title="Changed from the original">Edited</span>` : ""}</a></li>`,
        )
        .join("")}</ul>`,
        )
        .join("")}
      <p class="ad-cnav-note">${adI("info", 15)}Saved changes show on CCP straight away; prices and page names after CCP is reloaded.</p><!-- TODO(backend): saved on the server, for everyone (now: this browser) -->
    </nav>
    <section class="ad-csec" id="ad-csec" aria-labelledby="ad-csec-h">${admSecHTML(cur)}</section>
  </div>`;
}
function admSecHTML(id) {
  const s = admSec(id),
    edited = admEdited(id);
  if (s.render) return s.render(); // v2.5.0 update 3: a part with its own page (Coupons, Study rooms now, Files)
  const head = `<header class="ad-csec-hd">
      <div><h2 id="ad-csec-h" tabindex="-1">${adI(s.ic, 22)}${s.label}</h2><p>${s.desc}</p></div>
      <div class="ad-csec-acts">${edited ? `<span class="ad-chip ad-chip-brand">${adI("layout", 13)}Edited</span>` : `<span class="ad-chip">Original</span>`}
        <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm ad-restore" onclick="admRestore('${id}')"${edited || admDirty(id) ? "" : " disabled"}>${adI("undo", 16)}Restore the original</button></div>
    </header>`;
  const allOpen = id !== "prices" && admWork(id).length && admWork(id).every((_, i) => admIsOpen(id, i));
  if (id === "prices") return head + admPricesHTML();
  const rows = admWork(id);
  return `${head}
    <div class="ad-cgrid">
      <div class="ad-editor" id="ad-editor" aria-label="${s.label}: edit">
        ${id === "sanad" ? admSanadTester() : ""}
        ${rows.length ? `<p class="ad-editor-bar"><span>${adPlural(rows.length, s.one)} · click one to edit it</span><button type="button" class="ad-linkbtn" onclick="admOpenAll('${id}',${!allOpen})">${allOpen ? "Fold them all" : "Unfold them all"}</button></p>` : ""}
        ${rows.length ? rows.map((x, i) => admItemHTML(s, x, i, rows.length)).join("") : adEmpty(s.ic, `No ${s.one}s yet`, id === "sanad" ? "Add one, or teach Sanad from Inbox → Sanad couldn’t answer." : "")}
        ${s.fixed ? "" : `<button type="button" class="ad-add" onclick="admAddItem('${id}')">${adI("plus", 18)}Add a ${s.one}</button>`}
      </div>
      <aside class="ad-preview" aria-label="Preview"><p class="ad-preview-t">${adI("eye", 16)}Preview <span>${s.where || "how it looks on the homepage"}</span></p><div class="ad-preview-body" id="ad-preview">${admPreviewHTML(id)}</div></aside>
    </div>`;
}
function admItemHTML(s, x, i, n) {
  const f = s.fields.map(([k, label, type, ph]) => {
    const fid = `ad-f-${s.id}-${i}-${k}`,
      v = x[k];
    const base = `id="${fid}" data-sec="${s.id}" data-i="${i}" data-k="${k}" data-type="${type}"`;
    let input;
    if (type === "area") input = `<textarea ${base} rows="3" placeholder="${adEsc(ph || "")}">${adEsc(v)}</textarea>`;
    else if (type === "course") input = `<select ${base}>${COURSES.map((c) => c.split(" ")[0]).map((c) => `<option${c === v ? " selected" : ""}>${c}</option>`).join("")}</select>`;
    else if (type === "yesno") input = `<select ${base}><option value="yes"${v ? " selected" : ""}>Yes</option><option value="no"${v ? "" : " selected"}>No</option></select>`; // v2.5.0 update 3
    else if (type === "color")
      return `<fieldset class="ad-field ad-field-color is-wide"><legend>${label}</legend><div class="ad-swatches">${ADM_COLORS.map((c) => `<label class="ad-sw" style="--sw:${c}"><input type="radio" name="${fid}" ${base} value="${c}"${c === v ? " checked" : ""}><span class="ad-sr">${c}</span></label>`).join("")}</div></fieldset>`;
    else input = `<input ${base} ${type === "int" ? 'type="number" min="0" step="1" inputmode="numeric"' : type === "rating" ? 'type="number" min="0" max="5" step="0.1" inputmode="decimal"' : 'type="text"'} value="${adEsc(type === "list" ? (v || []).join(", ") : v)}" placeholder="${adEsc(ph || "")}">`;
    return `<label class="ad-field${type === "area" || type === "list" || (s.id === "faq" && k === "q") || (s.id === "sanad" && k === "k") || (s.wide || []).includes(k) ? " is-wide" : ""}" for="${fid}"><span>${label}</span>${input}<em class="ad-err" id="${fid}-err" hidden></em></label>`;
  });
  const open = admIsOpen(s.id, i);
  return `<article class="ad-item${open ? " is-open" : ""}" data-sec="${s.id}" data-i="${i}" aria-labelledby="ad-it-${s.id}-${i}">
    <header class="ad-item-hd">
      <button type="button" class="ad-item-tg" aria-expanded="${open}" aria-controls="ad-itf-${s.id}-${i}" onclick="admToggleItem('${s.id}',${i})">
        <span class="ad-item-n">${i + 1}</span><span class="ad-item-tt"><b id="ad-it-${s.id}-${i}">${adEsc(s.title(x))}</b><small>${adEsc(s.sum(x))}</small></span><span class="ad-item-chev">${adI("down", 18)}</span>
      </button>
      ${s.fixed ? "" : `<span class="ad-item-tools">
        <button type="button" class="ad-ib" onclick="admMoveItem('${s.id}',${i},-1)" aria-label="Move ${adEsc(s.title(x))} up"${i ? "" : " disabled"}>${adI("up", 17)}</button>
        <button type="button" class="ad-ib" onclick="admMoveItem('${s.id}',${i},1)" aria-label="Move ${adEsc(s.title(x))} down"${i < n - 1 ? "" : " disabled"}>${adI("down", 17)}</button>
        <button type="button" class="ad-ib ad-ib-bad" onclick="admRemoveItem('${s.id}',${i})" aria-label="Remove ${adEsc(s.title(x))}">${adI("trash", 17)}</button>
      </span>`}</header>
    <div class="ad-fields" id="ad-itf-${s.id}-${i}"${open ? "" : " hidden"}>${f.join("")}</div>
  </article>`;
}
function admPricesHTML() {
  const p = admWork("prices"),
    pct = p.proFull > 0 && p.proOffer >= 0 && p.proOffer <= p.proFull ? Math.round((1 - p.proOffer / p.proFull) * 100) : null;
  return `<div class="ad-cgrid">
    <div class="ad-editor">
      <div class="ad-item"><div class="ad-fields">
        <label class="ad-field" for="ad-f-full"><span>Usual price (${CCP_PLANS.currency} a month)</span><input id="ad-f-full" type="number" min="0" step="0.01" inputmode="decimal" value="${p.proFull}" data-sec="prices" data-k="proFull" data-type="money"><em class="ad-err" id="ad-f-full-err" hidden></em></label>
        <label class="ad-field" for="ad-f-offer"><span>Launch price (${CCP_PLANS.currency} a month)</span><input id="ad-f-offer" type="number" min="0" step="0.01" inputmode="decimal" value="${p.proOffer}" data-sec="prices" data-k="proOffer" data-type="money"><em class="ad-err" id="ad-f-offer-err" hidden></em></label>
      </div>
      <p class="ad-pct" id="ad-pct" aria-live="polite">${pct === null ? "The launch price must be between 0 and the usual price." : `That’s <b>${pct}% off</b>: the badges and Sanad say ${pct}%.`}</p></div>
      <p class="ad-note">${adI("info", 15)}After saving, the homepage shows the new prices the next time CCP is opened or reloaded (the price and the “% off” change together).</p>
    </div>
    <aside class="ad-preview" aria-label="Preview"><p class="ad-preview-t">${adI("eye", 16)}Preview <span>the CCP Pro card</span></p><div class="ad-preview-body" id="ad-preview">${admPreviewHTML("prices")}</div></aside>
  </div>`;
}
function admPreviewHTML(id) {
  const rows = admWork(id);
  if (admSec(id).preview) return admSec(id).preview(rows); // v2.5.0 update 3: js/admin-content.js
  if (id === "prices") {
    const p = rows,
      ok = p.proFull > 0 && p.proOffer >= 0 && p.proOffer <= p.proFull,
      pct = ok ? Math.round((1 - p.proOffer / p.proFull) * 100) : 0;
    return `<div class="ad-pv-plan"><span class="ad-pv-plan-b">${pct}% off · launch offer</span><h4>CCP Pro</h4><p class="ad-pv-price"><b>${CCP_PLANS.currency} ${adEsc(p.proOffer)}</b><span>/ month</span> <s>${CCP_PLANS.currency} ${adEsc(p.proFull)}</s></p><p class="ad-pv-plan-s">1-to-1 help from top students, and extras.</p></div>`;
  }
  if (!rows.length) return `<p class="ad-muted-s">Nothing to show: the homepage leaves this part empty.</p>`;
  if (id === "tutors")
    return `<div class="ad-pv-cards">${rows
      .map((i) => `<div class="ins"><div class="ins-top"><span class="ins-av" style="background:${adEsc(i.color)}">${adEsc(initials(i.name || "?"))}</span><div><div class="ins-name">${adEsc(i.name || "Name")}</div><div class="ins-rank">${adEsc(i.rank || "Rank line")}</div></div></div><div class="ins-meta"><span class="ins-stars">★ ${(+i.rating || 0).toFixed(1)}</span><span>${+i.sessions || 0} sessions</span></div></div>`)
      .join("")}</div>`;
  if (id === "faq") return `<div class="ad-pv-faq">${rows.map((f, i) => `<details${i ? "" : " open"}><summary>${adEsc(f.q || "Question")}${adI("down", 17)}</summary><p>${adEsc(f.a || "Answer")}</p></details>`).join("")}</div>`;
  if (id === "rooms")
    return `<div class="ad-pv-cards">${rows
      .map((r) => `<div class="lpr"><div class="between"><span class="chip-live"><span class="d"></span>Live now</span><span class="chip-c">${adEsc(r.course)}</span></div><h3>${adEsc(r.name || "Room name")}</h3><div class="av">${(r.members || []).slice(0, 4).map((m) => `<span style="background:${pcolor(m)}">${adEsc(initials(m))}</span>`).join("")}</div><div class="ad-muted-s" style="margin-top:9px">${+r.count || 0} studying now</div></div>`)
      .join("")}</div>`;
  if (id === "sanad")
    return `<div class="ad-pv-chat">${rows
      .map((x) => `<p class="ad-pv-q">${adEsc((x.k || "…").split(",")[0].trim() || "…")}?</p><p class="ad-pv-a"><span class="ad-pv-bot">${adI("bot", 14)}Sanad</span>${adEsc(x.a || "Your answer")}</p>`)
      .join("")}</div>`;
  return "";
}
function admSanadTester() {
  return `<div class="ad-tester"><label class="ad-field is-wide" for="ad-test-q"><span>${adI("sparkle", 15)}Try a question <small>(uses the answers below, saved or not)</small></span><input id="ad-test-q" type="text" placeholder="e.g. how do I delete my account?" oninput="admTestSanad(this.value)"></label><p class="ad-test-out" id="ad-test-out" aria-live="polite"></p></div>`;
}
// what Sanad would really say: the same matching as the homepage (sanadPick in auth.js), with the answers below
function admTestSanad(q) {
  const out = document.getElementById("ad-test-out");
  if (!out) return;
  if (!q.trim()) {
    out.textContent = "";
    return;
  }
  const n = sanadNorm(q),
    has = (list) => list.some((k) => sanadHit(n, k)),
    plain = (x) => adEsc(admCut(String(x || "").replace(/<[^>]+>/g, ""), ""));
  let html, hit = false;
  if (has(SANAD_CARE)) html = "Sanad gives its caring reply (someone they trust, the counselling office, the emergency number).";
  else if (has(SANAD_BLOCK)) html = "Sanad refuses: it never answers harmful questions.";
  else {
    const best = sanadPick(q, sanadKb(admWork("sanad")));
    hit = !!best && best.admin !== undefined;
    html = hit
      ? `Sanad would use <b>answer ${best.admin + 1}</b>: “${plain(best.text) || "(no answer written yet)"}”`
      : best
        ? `Sanad would use one of its own answers: “${plain(best.text)}”. To use yours, add words from this question.`
        : has(SANAD_STUDY)
          ? "No match: Sanad would say it isn’t sure and offer “Ask the CCP team” (the question would show up in Inbox)."
          : "No match: Sanad would say it only helps with CCP and studying.";
  }
  out.innerHTML = adI(hit ? "check" : "info", 15) + `<span>${html}</span>`;
  out.className = "ad-test-out " + (hit ? "is-hit" : "is-miss");
}
// typing in the editor: keep the draft, redraw the preview and the save bar (the fields themselves stay, so typing isn't interrupted)
document.addEventListener("input", (e) => {
  const el = e.target.closest && e.target.closest("#admin [data-sec][data-k]");
  if (!el) return;
  const sec = el.dataset.sec,
    k = el.dataset.k,
    type = el.dataset.type,
    v = type === "int" || type === "rating" || type === "money" ? (el.value === "" ? "" : +el.value) : type === "list" ? el.value.split(",").map((x) => x.trim()).filter(Boolean) : type === "yesno" ? el.value === "yes" : el.value;
  if (sec === "prices") admWork("prices")[k] = v;
  else {
    admWork(sec)[+el.dataset.i][k] = v;
    const head = el.closest(".ad-item")?.querySelector(".ad-item-hd"),
      x = admWork(sec)[+el.dataset.i];
    if (head) {
      head.querySelector("b").textContent = admSec(sec).title(x);
      head.querySelector(".ad-item-tt small").textContent = admSec(sec).sum(x);
    }
  }
  admFieldErr(el, "");
  clearTimeout(admUsersT);
  admUsersT = setTimeout(() => {
    const pv = document.getElementById("ad-preview");
    if (pv) pv.innerHTML = admPreviewHTML(sec);
    if (sec === "prices") {
      const p = admWork("prices"),
        ok = p.proFull > 0 && p.proOffer >= 0 && p.proOffer <= p.proFull,
        el2 = document.getElementById("ad-pct");
      if (el2) el2.innerHTML = ok ? `That’s <b>${Math.round((1 - p.proOffer / p.proFull) * 100)}% off</b>: the badges and Sanad say ${Math.round((1 - p.proOffer / p.proFull) * 100)}%.` : "The launch price must be between 0 and the usual price.";
    }
    admSaveBar();
    admPaintNav();
    admPaintCnav();
  }, 80);
});
document.addEventListener("change", (e) => {
  const el = e.target.closest && e.target.closest("#admin [data-sec][data-k]");
  if (el && (el.tagName === "SELECT" || el.type === "radio")) el.dispatchEvent(new Event("input", { bubbles: true }));
});
function admPaintCnav() {
  document.querySelectorAll(".ad-cnav a[data-ad-sub]").forEach((a) => {
    const id = a.dataset.adSub,
      old = a.querySelector(".ad-dot-unsaved, .ad-dot-edited");
    if (old) old.remove();
    const d = admDirty(id) ? `<span class="ad-dot-unsaved" title="Unsaved changes">Unsaved</span>` : admEdited(id) ? `<span class="ad-dot-edited" title="Changed from the original">Edited</span>` : "";
    if (d) a.insertAdjacentHTML("beforeend", d);
    const s = admSec(id),
      small = a.querySelector(".ad-cnav-l small");
    if (small) small.textContent = admCount(s);
  });
  const r = document.querySelector(".ad-csec-acts .ad-restore"); // v2.5.0 update 3: only "Restore the original" (other parts have other buttons there)
  if (r) r.disabled = !(admEdited(admSec(admState.sub).id) || admDirty(admSec(admState.sub).id));
}
function admSaveBar() {
  const bar = document.getElementById("ad-savebar");
  if (!bar) return;
  const id = admState.tab === "content" ? admSec(admState.sub).id : null,
    others = ADM_SECS.filter((s) => s.id !== id && admDirty(s.id));
  const show = admState.tab === "content" && (admDirty(id) || others.length);
  bar.hidden = !show;
  document.documentElement.classList.toggle("ad-has-savebar", !!show);
  if (!show) return;
  const here = admDirty(id);
  bar.innerHTML = `<div class="ad-savebar-in"><span class="ad-savebar-t">${adI("info", 18)}<span>${here ? `Unsaved changes in <b>${admSec(id).label}</b>` : ""}${here && others.length ? " · " : ""}${others.length ? `also in ${others.map((s) => `<a href="${admHref("content", s.id)}" data-ad-go="content" data-ad-sub="${s.id}">${s.label}</a>`).join(", ")}` : ""}</span></span>
    ${here ? `<span class="ad-savebar-b"><button type="button" class="ad-btn ad-btn-ghost" onclick="admDiscard('${id}')">Discard</button><button type="button" class="ad-btn ad-btn-primary" onclick="admSave('${id}')">${adI("check", 17)}Save changes</button></span>` : ""}</div>`;
}
function admFieldErr(el, msg) {
  const err = document.getElementById(el.id + "-err");
  if (msg) el.setAttribute("aria-invalid", "true");
  else el.removeAttribute("aria-invalid");
  if (err) {
    err.textContent = msg;
    err.hidden = !msg;
    if (msg) el.setAttribute("aria-describedby", err.id);
    else el.removeAttribute("aria-describedby");
  }
}
function admValidate(id) {
  const bad = [],
    s = admSec(id),
    need = (el, ok, msg) => {
      if (el && !ok) {
        admFieldErr(el, msg);
        bad.push(el);
      }
    };
  if (id === "prices") {
    const p = admWork("prices");
    need(document.getElementById("ad-f-full"), p.proFull > 0, "Enter a price above 0.");
    need(document.getElementById("ad-f-offer"), p.proOffer !== "" && p.proOffer >= 0 && p.proOffer <= p.proFull, "Between 0 and the usual price.");
  } else {
    const errs = [];
    admWork(id).forEach((x, i) =>
      s.fields.forEach(([k, label, type]) => {
        const msg =
          (type === "text" || type === "area") && !String(x[k] || "").trim() ? `Add the ${label.split(" (")[0].toLowerCase()}.`
          : type === "rating" && !(x[k] !== "" && x[k] >= 0 && x[k] <= 5) ? "A number from 0 to 5."
          : type === "int" && !(x[k] !== "" && x[k] >= 0 && Number.isInteger(+x[k])) ? "A whole number, 0 or more."
          : "";
        if (msg) errs.push([i, k, msg]);
      }),
    );
    if (errs.some(([i]) => !admIsOpen(id, i))) {
      errs.forEach(([i]) => (admOpen[id] || (admOpen[id] = new Set())).add(i));
      admRefreshEditor(id);
    }
    errs.forEach(([i, k, msg]) => need(document.getElementById(`ad-f-${id}-${i}-${k}`), false, msg));
  }
  if (bad.length) {
    bad[0].focus();
    admToast(`Fix the ${bad.length === 1 ? "highlighted field" : bad.length + " highlighted fields"} first`, "error");
  }
  return !bad.length;
}
function admSave(id) {
  const s = admSec(id);
  if (s.validate ? !s.validate(id) : !admValidate(id)) return; // v2.5.0 update 3: a part can check itself (Privacy, Terms)
  const v = admClone(admWork(id));
  if (id === "prices") {
    ccpSiteSet("plans", { currency: CCP_PLANS.currency, proFull: +v.proFull, proOffer: +v.proOffer });
    admToast("Prices saved: the homepage shows them the next time CCP loads", "success");
  } else {
    ccpSiteSet(s.key, v);
    if (s.apply) s.apply(admClone(v)); // v2.5.0 update 3: a part that puts its changes in place itself
    else if (id !== "sanad") s.data().splice(0, s.data().length, ...admClone(v)); // the homepage and Home use it right away
    admToast(`${s.label} saved: ${s.savedText || (id === "sanad" ? "Sanad uses them now" : "the homepage shows it now")}`, "success");
  }
  delete admDraft[id];
  admRefresh("#ad-csec-h");
}
async function admDiscard(id) {
  if (!(await admConfirm({ title: "Discard your changes?", text: `Your unsaved changes to ${admSec(id).label} will be lost.`, ok: "Discard", danger: true }))) return;
  delete admDraft[id];
  admRefresh("#ad-csec-h");
}
async function admRestore(id) {
  const s = admSec(id);
  if (!(await admConfirm({ title: `Restore the original ${s.label.toLowerCase()}?`, text: "Your changes to this part are replaced with what CCP had at the start.", ok: "Restore" }))) return;
  const key = id === "prices" ? "plans" : s.key;
  ccpSiteSet(key, undefined);
  const orig = s.orig ? s.orig() : typeof CCP_SITE_DEFAULTS === "object" ? CCP_SITE_DEFAULTS[key] : undefined;
  if (orig && s.apply) s.apply(admClone(orig));
  else if (orig && id !== "prices" && id !== "sanad") s.data().splice(0, s.data().length, ...admClone(orig));
  delete admDraft[id];
  admToast(id === "prices" ? "Original prices restored (they show the next time CCP loads)" : `Original ${s.label.toLowerCase()} restored`, "success");
  admRefresh("#ad-csec-h");
}
function admToggleItem(id, i) {
  const set = admOpen[id] || (admOpen[id] = new Set()),
    on = !set.has(i);
  on ? set.add(i) : set.delete(i);
  const art = document.querySelector(`#ad-csec .ad-item[data-sec="${id}"][data-i="${i}"]`);
  if (!art) return;
  art.classList.toggle("is-open", on);
  art.querySelector(".ad-item-tg").setAttribute("aria-expanded", String(on));
  art.querySelector(".ad-fields").hidden = !on;
  const bar = document.querySelector("#ad-csec .ad-editor-bar .ad-linkbtn"),
    all = admWork(id).every((_, k) => admIsOpen(id, k));
  if (bar) {
    bar.textContent = all ? "Fold them all" : "Unfold them all";
    bar.setAttribute("onclick", `admOpenAll('${id}',${!all})`);
  }
  if (on) art.querySelector(".ad-fields input, .ad-fields textarea, .ad-fields select")?.focus({ preventScroll: true });
}
function admOpenAll(id, on) {
  admOpen[id] = new Set(on ? admWork(id).map((_, i) => i) : []);
  admRefreshEditor(id, ".ad-editor-bar .ad-linkbtn");
}
function admAddItem(id) {
  const s = admSec(id);
  admWork(id).push(s.blank());
  (admOpen[id] || (admOpen[id] = new Set())).add(admWork(id).length - 1);
  admRefreshEditor(id, `#ad-f-${id}-${admWork(id).length - 1}-${s.fields[0][0]}`);
}
function admMoveItem(id, i, d) {
  const rows = admWork(id),
    j = i + d;
  if (j < 0 || j >= rows.length) return;
  [rows[i], rows[j]] = [rows[j], rows[i]];
  const set = admOpen[id] || (admOpen[id] = new Set()),
    oi = set.has(i),
    oj = set.has(j);
  set.delete(i);
  set.delete(j);
  if (oi) set.add(j);
  if (oj) set.add(i);
  admRefreshEditor(id, `.ad-item[data-i="${j}"] .ad-item-tools button:nth-child(${d < 0 ? (j ? 1 : 2) : j < rows.length - 1 ? 2 : 1})`);
}
function admRemoveItem(id, i) {
  const s = admSec(id),
    x = admWork(id)[i];
  admWork(id).splice(i, 1);
  admOpen[id] = new Set([...(admOpen[id] || [])].filter((k) => k !== i).map((k) => (k > i ? k - 1 : k)));
  admToast(`Removed “${s.title(x)}”. Discard to bring it back, or Save.`, "info");
  const n = admWork(id).length;
  admRefreshEditor(id, n ? `.ad-item[data-i="${Math.min(i, n - 1)}"] .ad-item-hd .ad-ib-bad` : ".ad-add");
}
function admRefreshEditor(id, focusSel) {
  const sec = document.getElementById("ad-csec");
  if (!sec) return;
  const y = scrollY;
  sec.innerHTML = admSecHTML(id);
  admSaveBar();
  admPaintNav();
  admPaintCnav();
  scrollTo(0, y);
  if (focusSel) document.querySelector("#ad-csec " + focusSel)?.focus({ preventScroll: false });
}

/* ===================================================================== INBOX */
const ADM_BOXES = [["ask", "Ask us", "mail"], ["sanad", "Sanad couldn’t answer", "bot"], ["done", "Done", "check"], ["away", "Turned away", "ban"]];
function admBoxItems(box) {
  const ib = admInbox(),
    q = admState.boxQ.trim().toLowerCase(),
    m = (x) => !q || [x.text, x.email, x.name, ...(x.asks || []).map((a) => a.text)].join(" ").toLowerCase().includes(q);
  const items = {
    ask: ib.asks.filter((a) => !a.done).map((a) => ({ ...a, kind: "ask" })),
    sanad: ib.sanad.filter((s) => !s.done),
    done: [...ib.asks.filter((a) => a.done).map((a) => ({ ...a, kind: "ask" })), ...ib.sanad.filter((s) => s.done)].sort((a, b) => b.at - a.at),
    away: ib.away,
  }[box];
  return items.filter(m);
}
function admFindMsg(id) {
  const ib = admInbox();
  const a = ib.asks.find((x) => x.id === id);
  return a ? { ...a, kind: "ask" } : ib.sanad.find((x) => x.id === id) || ib.away.find((x) => x.id === id) || null;
}
function admInboxHTML() {
  const ib = admInbox(),
    n = { ask: ib.asks.filter((a) => !a.done).length, sanad: ib.sanad.filter((s) => !s.done).length, done: ib.asks.filter((a) => a.done).length + ib.sanad.filter((s) => s.done).length, away: ib.away.length };
  // opening a message from another folder: show the folder it is in
  if (admState.sub) {
    const m = admFindMsg(admState.sub);
    if (m) {
      const box = m.kind === "ask" ? (m.done ? "done" : "ask") : m.kind === "unknown" ? (m.done ? "done" : "sanad") : "away";
      if (!admBoxItems(admState.box).some((x) => x.id === m.id)) admState.box = box;
    }
  }
  return `<div class="ad-toolbar" role="search" aria-label="Find messages">
      <div class="ad-seg ad-seg-box" role="group" aria-label="Folder">${ADM_BOXES.map(([v, l, ic]) => `<button type="button" aria-pressed="${admState.box === v}" onclick="admSetBox('${v}')">${adI(ic, 16)}${l} <span>${n[v]}</span></button>`).join("")}</div>
      <label class="ad-search">${adI("search", 18)}<span class="ad-sr">Search messages</span><input type="search" id="ad-iq" placeholder="Search messages" value="${adEsc(admState.boxQ)}" oninput="admState.boxQ=this.value;admBoxRefresh()" autocomplete="off"><kbd aria-hidden="true">/</kbd></label>
      <button type="button" class="ad-btn ad-btn-ghost" onclick="admTeachNew()" title="Add an answer nobody has asked for yet (Site content → Sanad’s answers)">${adI("sparkle", 17)}<span>Teach Sanad something new</span></button>
    </div>
    <div class="ad-split ad-mail${admState.sub ? " has-sel" : ""}">
      <div class="ad-list-wrap"><p class="ad-count" id="ad-box-count" aria-live="polite">${admBoxCount()}</p><div class="ad-list" id="ad-box-list" aria-label="Messages">${admBoxListHTML()}</div></div>
      <section class="ad-detail" id="ad-detail" aria-label="Message">${admMsgDetailHTML()}</section>
    </div>`;
}
function admSetBox(v) {
  admState.box = v;
  document.querySelectorAll(".ad-seg-box button").forEach((b) => b.setAttribute("aria-pressed", String(b.getAttribute("onclick").includes(`'${v}'`))));
  admGo("inbox", "", {}, { focus: false, scroll: "keep", replace: true, full: true });
}
function admBoxListHTML() {
  const list = admBoxItems(admState.box);
  if (!list.length)
    return admState.boxQ.trim()
      ? adEmpty("search", "Nothing matches", "Try another word.")
      : { ask: adEmpty("check", "Inbox zero", "Every “Ask us” message has been handled. 🎉"), sanad: adEmpty("bot", "Sanad answered everything", "New questions it can’t answer show up here."), done: adEmpty("check", "Nothing here yet", "Messages you mark as done, and questions you teach Sanad, move here."), away: adEmpty("ban", "Nothing turned away", "") }[admState.box];
  return list
    .map((m) => {
      const ask = m.kind === "ask",
        unread = ask ? !m.read && !m.replies.length && !m.done : m.kind === "unknown" && !m.read && !m.done,
        who = ask ? m.name || m.email : m.kind === "unknown" ? "Sanad couldn’t answer" : m.kind === "blocked" ? "Not allowed: refused" : "Off-topic: turned away";
      const av = ask ? (m.name ? adAv(m.name, m.color) : `<span class="ad-av ad-av-mail" aria-hidden="true">${adI("mail", 16)}</span>`) : `<span class="ad-av ad-av-bot${m.kind === "blocked" ? " is-bad" : m.kind === "off-topic" ? " is-muted" : ""}" aria-hidden="true">${adI(m.kind === "unknown" ? "bot" : "ban", 16)}</span>`;
      return `<a class="ad-li ad-msg-li${unread ? " is-unread" : ""}" href="${admHref("inbox", m.id)}" data-ad-go="inbox" data-ad-sub="${m.id}"${admState.sub === m.id ? ' aria-current="true"' : ""}>
        ${av}<span class="ad-li-main">
          <span class="ad-li-top"><b>${adEsc(who)}</b>${adTime(m.at, true)}</span>
          <span class="ad-li-text">${unread ? '<span class="ad-sr">New: </span>' : ""}${adEsc(m.text)}</span>
          <span class="ad-li-tags">${ask && m.replies.length ? `<span class="ad-chip ad-chip-good">${adI("check", 12)}Replied</span>` : ""}${ask && m.done ? `<span class="ad-chip">${adI("check", 12)}Done</span>` : ""}${!ask && m.count > 1 ? `<span class="ad-chip ad-chip-hot">Asked ${m.count}×</span>` : ""}${m.taught ? `<span class="ad-chip ad-chip-good">${adI("bot", 12)}Taught</span>` : ""}${!ask && m.done && !m.taught ? `<span class="ad-chip">Dismissed</span>` : ""}</span>
        </span>${unread ? '<span class="ad-unread-dot" aria-hidden="true"></span>' : ""}</a>`;
    })
    .join("");
}
function admBoxRefresh(now) {
  clearTimeout(admUsersT);
  admUsersT = setTimeout(() => {
    const l = document.getElementById("ad-box-list"),
      c = document.getElementById("ad-box-count");
    if (!l) return;
    l.innerHTML = admBoxListHTML();
    c.textContent = admBoxCount();
  }, now ? 0 : 90);
}
function admBoxCount() {
  const n = admBoxItems(admState.box).length;
  return `${adPlural(n, admState.box === "ask" ? "message" : admState.box === "done" ? "item" : "question")}${admState.boxQ.trim() ? ` matching “${admState.boxQ.trim()}”` : ""}`;
}
const ADM_STOP = new Set("a an the is are am be to of for in on at and or i me my you your we our it this that there can could how what when where why who do does did will would should with about from any some have has please".split(" "));
// the question's main words as ONE choice (Sanad then needs all of them, in any order): "tutors help cs311"
const admKeywords = (t) => [...new Set(admNorm(t).split(" ").filter((w) => w.length > 2 && !ADM_STOP.has(w)))].slice(0, 3).join(" ");
function admTemplates(m) {
  const first = adFirst(m.name);
  return [
    ["Hello", `Hi${first ? " " + first : ""}, thanks for getting in touch with CCP. `],
    ["CCP Pro price", `CCP Pro is ${CCP_PLANS.currency} ${CCP_PLANS.proOffer} a month during our launch (usually ${CCP_PLANS.currency} ${CCP_PLANS.proFull}). It adds 1-to-1 help from top students and extras. `],
    ["Who can join", "Every Yanbu Industrial College student can join CCP with their academic ID and college email. "],
    ["Sign off", `\n\n${adFirst(authUser.name)}, the CCP team`],
  ];
}
function admMsgDetailHTML() {
  const m = admState.sub ? admFindMsg(admState.sub) : null;
  if (!m) return admState.sub ? adEmpty("search", "Message not found", "") : adEmpty("inbox", "Choose a message", "Pick one on the left to read it and reply.");
  const back = `<button type="button" class="ad-back" onclick="admGo('inbox','',{},{focus:false})">${adI("left", 17)}${ADM_BOXES.find((b) => b[0] === admState.box)[1]}</button>`;
  if (m.kind === "ask") {
    const who = m.name ? `<a href="${admHref("users", m.uid)}" data-ad-go="users" data-ad-sub="${m.uid}">${adEsc(m.name)}</a>` : `<span>${adEsc(m.email)}</span>`;
    return `<div class="ad-det ad-msg">${back}
      <header class="ad-msg-hd">
        ${m.name ? adAv(m.name, m.color, "md") : `<span class="ad-av ad-av-md ad-av-mail" aria-hidden="true">${adI("mail", 20)}</span>`}
        <div class="ad-msg-from"><h2 id="ad-det-h" tabindex="-1">${who}</h2><p>${m.name ? `${adEsc(m.email)} · ` : ""}${m.uid ? "Student" : "Not a CCP account"} · sent with the <b>Ask us</b> form on the homepage</p></div>
        <div class="ad-msg-acts">${m.done ? `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="admMsgDone('${m.id}',false)">${adI("undo", 16)}Back to Ask us</button>` : `<button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="admMsgDone('${m.id}',true)">${adI("check", 16)}Mark as done</button>`}
          <button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="admCopy('${adEsc(m.email)}')" aria-label="Copy the email address ${adEsc(m.email)}">${adI("copy", 16)}Copy email</button></div>
      </header>
      <ol class="ad-thread">
        <li class="ad-bubble ad-bubble-in"><p>${adEsc(m.text)}</p><span class="ad-bubble-m">${adEsc(m.name || m.email)} · ${adBoth(m.at)}</span></li>
        ${m.replies.map((r) => `<li class="ad-bubble ad-bubble-out"><p>${adEsc(r.text).replace(/\n/g, "<br>")}</p><span class="ad-bubble-m">${adEsc(r.by || "CCP team")} · ${adBoth(r.at)}<span class="ad-sr">.</span> ${adI("check", 13)}Sent by email</span></li>`).join("")}
      </ol>
      ${m.done ? `<p class="ad-banner ad-tone-good">${adI("check", 17)}Done. Move it back to “Ask us” to reply again.</p>` : `<section class="ad-compose" aria-labelledby="ad-cmp-h"><h3 id="ad-cmp-h">${m.replies.length ? "Write another reply" : "Reply"} <small>to ${adEsc(m.email)}</small></h3>
        <div class="ad-tpl" role="group" aria-label="Add a ready-made sentence">${admTemplates(m).map(([l], i) => `<button type="button" class="ad-tpl-b" onclick="admTpl('${m.id}',${i})">${adI("plus", 14)}${l}</button>`).join("")}</div>
        <label class="ad-sr" for="ad-reply">Your reply</label><textarea id="ad-reply" rows="5" placeholder="Write your reply…" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();admReply('${m.id}')}"></textarea>
        <div class="ad-compose-f"><span class="ad-muted-s"><kbd>Ctrl</kbd> + <kbd>Enter</kbd> sends</span><span class="ad-compose-b">${m.replies.length ? `<button type="button" class="ad-btn ad-btn-ghost" onclick="admMsgDone('${m.id}',true)">${adI("check", 17)}Mark as done</button>` : ""}<button type="button" class="ad-btn ad-btn-primary" onclick="admReply('${m.id}')">${adI("send", 17)}Send reply</button></span></div>
      </section>`}
    </div>`;
  }
  const tag = m.kind === "unknown" ? "" : m.kind === "blocked" ? `<span class="ad-chip ad-chip-bad">${adI("ban", 12)}Not allowed</span>` : `<span class="ad-chip">${adI("ban", 12)}Off-topic</span>`;
  const asked = `<ol class="ad-thread">${m.asks.map((a) => `<li class="ad-bubble ad-bubble-in"><p>${adEsc(a.text)}</p><span class="ad-bubble-m">A visitor asked Sanad · ${adBoth(a.at)}</span></li>`).join("")}</ol>`;
  const head = `<header class="ad-msg-hd"><span class="ad-av ad-av-md ad-av-bot${m.kind === "blocked" ? " is-bad" : m.kind === "off-topic" ? " is-muted" : ""}" aria-hidden="true">${adI(m.kind === "unknown" ? "bot" : "ban", 20)}</span>
      <div class="ad-msg-from"><h2 id="ad-det-h" tabindex="-1">${m.kind === "unknown" ? "Sanad couldn’t answer this" : m.kind === "blocked" ? "Sanad refused this (not allowed)" : "Sanad turned this away (off-topic)"}</h2><p>${tag}Asked ${adPlural(m.count, "time")} · first ${adWhen(m.first)}${m.count > 1 ? ` · last ${adAgo(m.at)}` : ""}</p></div></header>`;
  if (m.kind !== "unknown")
    return `<div class="ad-det ad-msg">${back}${head}${asked}<p class="ad-banner ad-tone-${m.kind === "blocked" ? "bad" : "muted"}">${adI("info", 17)}${m.kind === "blocked" ? "Sanad never answers harmful questions (see “Sanad — what it answers” in the project docs)." : "Sanad only answers questions about CCP and studying at YIC. If students often ask this, you can still add an answer."}</p>
      <p class="ad-msg-acts">${m.kind === "off-topic" ? `<button type="button" class="ad-btn ad-btn-ghost" onclick="admTeachLater('${m.id}')">${adI("plus", 17)}Add an answer for it anyway</button>` : ""}<button type="button" class="ad-btn ad-btn-ghost ad-btn-danger" onclick="admDeleteAway('${m.id}')">${adI("trash", 17)}Delete this message</button></p></div>`;
  if (m.done)
    return `<div class="ad-det ad-msg">${back}${head}${asked}${m.taught ? `<section class="ad-result ad-tone-good"><span class="ad-result-ic">${adI("bot", 20)}</span><div><b>Sanad knows this now</b><p>When a question has “${adEsc(m.taught.k)}”, Sanad answers:</p><p class="ad-result-note">“${adEsc(m.taught.a)}”</p></div><a class="ad-btn ad-btn-ghost ad-btn-sm" href="${admHref("content", "sanad")}" data-ad-go="content" data-ad-sub="sanad">Edit</a></section>` : `<p class="ad-banner ad-tone-muted">${adI("check", 17)}Dismissed: no answer added.</p>`}
      <p><button type="button" class="ad-btn ad-btn-ghost ad-btn-sm" onclick="admMsgDone('${m.id}',false)">${adI("undo", 16)}Back to “Sanad couldn’t answer”</button></p></div>`;
  const next = admBoxItems("sanad").find((x) => x.id !== m.id);
  return `<div class="ad-det ad-msg">${back}${head}${asked}
    <section class="ad-compose ad-teach" aria-labelledby="ad-teach-h"><h3 id="ad-teach-h">${adI("sparkle", 17)}Teach Sanad <small>so it can answer next time</small></h3>
      <label class="ad-field is-wide" for="ad-teach-k"><span>When a question has these words <small>(separate choices with commas; any order)</small></span><input id="ad-teach-k" type="text" value="${adEsc(admKeywords(m.text))}"></label>
      <label class="ad-field is-wide" for="ad-teach-a"><span>Sanad answers</span><textarea id="ad-teach-a" rows="4" placeholder="Write the answer, the way Sanad would say it"></textarea></label>
      <div class="ad-compose-f"><span class="ad-muted-s">Sanad uses it straight away.</span><!-- TODO(backend): for everyone (now: this browser) --><span class="ad-compose-b"><button type="button" class="ad-btn ad-btn-ghost" onclick="admMsgDone('${m.id}',true)">Dismiss</button><button type="button" class="ad-btn ad-btn-primary" onclick="admTeach('${m.id}')">${adI("check", 17)}Teach Sanad</button></span></div>
    </section>
    ${next ? `<p class="ad-next"><a class="ad-link" href="${admHref("inbox", next.id)}" data-ad-go="inbox" data-ad-sub="${next.id}" data-ad-replace="1">Next question: “${adEsc(next.text)}”${adI("right", 15)}</a></p>` : ""}
  </div>`;
}
function admTpl(id, i) {
  const m = admFindMsg(id),
    t = document.getElementById("ad-reply");
  if (!m || !t) return;
  const s = admTemplates(m)[i][1];
  const pos = t.selectionStart ?? t.value.length;
  t.value = t.value.slice(0, pos) + s + t.value.slice(t.selectionEnd ?? pos);
  t.focus();
  t.setSelectionRange(pos + s.length, pos + s.length);
}
function admReply(id) {
  const t = (document.getElementById("ad-reply")?.value || "").trim();
  if (!t) {
    admToast("Write a reply first", "error");
    document.getElementById("ad-reply")?.focus();
    return;
  }
  const o = (admLoad().inbox || {})[id] || {},
    m = admFindMsg(id);
  admPatch("inbox", id, { read: true, replies: [...(o.replies || (m && m.replies) || []), { text: t, by: authUser.name, at: Date.now() }] }); // TODO(backend): POST /admin/inbox/{id}/reply → emails it
  admToast(`Reply sent to ${m ? m.email : "the student"}`, "success"); // TODO(backend): the server emails it (now: kept in this browser only)
  admPaint({ focus: "#ad-det-h", scroll: "keep" });
}
function admMsgDone(id, done) {
  const m = admFindMsg(id);
  admPatch("inbox", id, { done, read: true });
  admToast(done ? (m && m.kind === "unknown" ? "Dismissed" : "Marked as done") : "Moved back", "success");
  if (done) {
    const next = admBoxItems(admState.box).find((x) => x.id !== id),
      wide = innerWidth > 1000;
    admGo("inbox", next && wide ? next.id : "", {}, { replace: true, full: true, focus: next && wide ? "#ad-det-h" : "#ad-h1", scroll: "keep" });
  } else admPaint({ focus: "#ad-det-h", scroll: "keep" });
}
/* v2.7.0 - delete a message Sanad turned away or refused.
   These are kept in this browser ("ccp.sanadMissed"), written by sanadLog() in js/auth.js, plus
   the sample rows this prototype ships with. There is no route to delete one on the server yet
   (POST /api/sanad/missed only adds), so this removes it here and remembers that it is gone. */
async function admDeleteAway(id) {
  const m = admFindMsg(id);
  if (!m) { admToast("That message is not here any more.", "error"); return; }
  if (!(await ccpConfirm({
    title: "Delete this message?",
    body: "It goes from Turned away" + (m.count > 1 ? ", with all " + m.count + " times it was asked" : "") +
          ".\n\nIt is removed from this browser. Questions kept on the server are not touched, because there is no route to delete one yet.",
    okText: "Delete it",
    danger: true,
  }))) return;
  // drop every raw question that falls in this group
  try {
    const raw = JSON.parse(localStorage.getItem("ccp.sanadMissed") || "[]");
    const keep = raw.filter((x) => ((x.kind === "unknown" ? "q" : "x") + admHash(admNorm(x.q))) !== id);
    localStorage.setItem("ccp.sanadMissed", JSON.stringify(keep));
  } catch (_) {}
  admPatch("inbox", id, { deleted: true }); // also hides a sample row, which is not in that list
  admToast("Deleted", "success");
  admGo("inbox", "", {}, { replace: true, full: true, focus: "#ad-h1", scroll: "keep" });
}

function admTeach(id) {
  const k = (document.getElementById("ad-teach-k")?.value || "").trim(),
    a = (document.getElementById("ad-teach-a")?.value || "").trim();
  if (!k || !a) {
    admToast(!k ? "Add at least one word" : "Write Sanad’s answer", "error");
    document.getElementById(!k ? "ad-teach-k" : "ad-teach-a")?.focus();
    return;
  }
  const list = admClone(ccpSite("sanadExtra", []));
  list.push({ k, a });
  if (admDraft.sanad) admDraft.sanad.push({ k, a });
  admPatch("inbox", id, { done: true, read: true, taught: { k, a } });
  admPaint({ focus: "#ad-det-h", scroll: "keep" });
  // v2.7.0: wait for the server and say which of the two actually happened.
  ccpSiteSet("sanadExtra", list).then((res) => {
    const bad = ccpSiteSaveNote(res);
    if (bad) admToast(bad, "error");
    else admToast("Sanad learned it: it answers this now, for everyone", "success");
  });
}
// v2.4.0: teach Sanad something nobody has asked yet → a new, open answer in Site content → Sanad’s answers
function admTeachNew() {
  admWork("sanad").push({ k: "", a: "" });
  const n = admWork("sanad").length - 1;
  (admOpen.sanad || (admOpen.sanad = new Set())).add(n);
  admGo("content", "sanad");
  setTimeout(() => document.getElementById(`ad-f-sanad-${n}-k`)?.focus(), 30);
}
function admTeachLater(id) {
  const m = admFindMsg(id);
  admWork("sanad").push({ k: m ? admKeywords(m.text) : "", a: "" });
  admGo("content", "sanad");
  setTimeout(() => {
    const n = admWork("sanad").length - 1;
    document.getElementById(`ad-f-sanad-${n}-a`)?.focus();
  }, 30);
}
function admCopy(text) {
  const done = () => admToast("Email address copied");
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, () => admToast(text, "info"));
  else admToast(text, "info");
}

/* ---------- after each draw ---------- */
// the chart's columns: ← → move between days (one Tab stop). v2.5.0 update 3: a function, so a redrawn chart gets it too
function admChartKeys(bars) {
  bars.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const cols = [...bars.querySelectorAll(".ad-col")],
      i = cols.indexOf(document.activeElement),
      n = cols[Math.max(0, Math.min(cols.length - 1, i + (e.key === "ArrowRight" ? 1 : -1)))];
    e.preventDefault();
    cols.forEach((c) => (c.tabIndex = c === n ? 0 : -1));
    n.focus();
  });
}
function admAfterView() {
  document.querySelectorAll("#ad-view .ad-chart-bars").forEach(admChartKeys);
  if (typeof paintThemeBtns === "function") paintThemeBtns();
  if (typeof ccpPaintQuick === "function") ccpPaintQuick();
  if (typeof awAfter === "function") awAfter(); // Watch: the live feed, the replay, the live quiz
}
// list + details side by side (Reports, Inbox): choosing another item redraws only those two
function admSplitPaint(o = {}) {
  admBump();
  const split = document.querySelector("#ad-view .ad-split"),
    list = split && split.querySelector(".ad-list"),
    det = document.getElementById("ad-detail");
  if (!split || !list || !det) return admPaint(o);
  const inList = list.contains(document.activeElement),
    st = list.scrollTop;
  if (admState.tab === "inbox") {
    const m = admFindMsg(admState.sub);
    if (m && !m.read && !m.done && !o.auto && (m.kind === "ask" || m.kind === "unknown")) admPatch("inbox", m.id, { read: true }); // opened = read
  }
  det.innerHTML = admState.tab === "reports" ? admReportDetailHTML() : admMsgDetailHTML();
  list.innerHTML = admState.tab === "reports" ? admRepListHTML() : admBoxListHTML();
  list.scrollTop = st;
  split.classList.toggle("has-sel", !!admState.sub);
  document.getElementById("ad-view").classList.toggle("is-detail", !!admState.sub);
  admPaintNav();
  document.title = `${(admState.tab === "reports" ? admReports().find((r) => r.id === admState.sub)?.item : "") || ADM_TABS.find((t) => t.id === admState.tab).label} · Admin · CCP`;
  const sel = list.querySelector(`.ad-li[data-ad-sub="${CSS.escape(admState.sub)}"]`);
  if (innerWidth <= 1000) {
    // phones and small tablets: the message takes the whole width; start at its top
    const y = split.getBoundingClientRect().top + scrollY - document.getElementById("ad-top").getBoundingClientRect().height - 8;
    if (scrollY > y) scrollTo(0, Math.max(0, y));
    document.getElementById("ad-det-h")?.focus({ preventScroll: true });
  } else if (inList && sel) sel.focus({ preventScroll: true });
  else if (o.focus) document.querySelector(o.focus)?.focus({ preventScroll: true });
  if (sel && !inList) {
    const lr = list.getBoundingClientRect(), sr = sel.getBoundingClientRect();
    if (sr.top < lr.top || sr.bottom > lr.bottom) sel.scrollIntoView({ block: "nearest" });
  }
}
// big screens: Reports and Inbox open their first item on their own, so the right side is never empty
function admPreselect() {
  if ((admState.tab !== "reports" && admState.tab !== "inbox") || admState.sub || innerWidth <= 1000) return false;
  const first = admState.tab === "reports" ? admRepList()[0] : admBoxItems(admState.box)[0];
  if (!first) return false;
  admState.sub = first.id;
  try {
    history.replaceState(null, "", admHref(admState.tab, first.id));
  } catch (_) {}
  return true;
}

/* ---------- student view, the app's sidebar item, the banner ---------- */
async function setStudentView(on) {
  if (on && !studentView() && admAnyDirty() && !(await admConfirm({ title: "Leave with unsaved changes?", text: "Your Site content changes stay here until you come back, but they aren’t saved yet.", ok: "Go to student view" }))) return;
  const back = typeof avStop === "function" ? avStop() : ""; // viewing as one student ends (js/admin-viewas.js)
  try {
    if (on) sessionStorage.setItem("ccp.studentView", "1");
    else sessionStorage.removeItem("ccp.studentView");
  } catch (_) {}
  if (!on && back)
    try {
      history.replaceState(null, "", back); // back where you started it (e.g. the student's page)
    } catch (_) {}
  paintAdminNav();
  if (typeof avPaintMe === "function") avPaintMe();
  go(on ? "home" : "admin");
  toast(on ? "Student view: this is what students see" : "Back in the admin page", "info");
}
function paintAdminNav() {
  document.querySelectorAll('.nav-item[data-s="admin"], .tab[data-s="admin"]').forEach((e) => e.remove());
  const sub = document.querySelector(".side-me .sub");
  if (sub) sub.textContent = isAdmin() && !studentView() ? "Admin · CCP" : "CS student · YIC";
  if (!isAdmin() || studentView()) return;
  // an admin who opens a student page by its address (e.g. #sets) gets a way back
  const icon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/></svg>';
  $("#nav-main")?.insertAdjacentHTML("afterbegin", `<button class="nav-item" data-s="admin" onclick="go('admin')">${icon}<span>Admin</span></button>`);
  $("#tabbar")?.insertAdjacentHTML("afterbegin", `<button class="tab" data-s="admin" onclick="go('admin')">${icon}<span>Admin</span></button>`);
}
// after every student-page draw: the "student view" banner for admins
function adminAfterRender(v) {
  if (!isAdmin() || !studentView() || !v) return;
  if (window.ccpViewAs && ccpViewAs.on()) {
    // viewing as one student (js/admin-viewas.js): whose CCP this is, look only
    if (!v.querySelector(".adm-va")) v.insertAdjacentHTML("afterbegin", avBannerHTML());
    avMarkLocked(v);
    return;
  }
  if (!v.querySelector(".adm-sv"))
    v.insertAdjacentHTML("afterbegin", `<div class="adm-sv" role="status"><span>${svg("info", 17)} Student view: this is what students see.</span><span class="adm-sv-b">${typeof avPicker === "function" ? `<button type="button" class="btn btn-ghost btn-sm" onclick="avPicker()">View as a student</button>` : ""}<button type="button" class="btn btn-primary btn-sm" onclick="setStudentView(false)">Back to admin</button></span></div>`);
}


