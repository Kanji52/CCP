"use strict";
/* analytics.js — v2.5.0 (update 3): visits to CCP, so the team can see who comes, which pages they open and for how
   long, and improve CCP (Admin → Overview → Visitors). Told in the Privacy Policy ("Visits to CCP").
   One visit = one stay on CCP: it ends after 30 minutes with nothing happening. Kept per visit:
   - who: a guest, or the student (once they log in); a random code saved in this browser tells a first visit from a
     return visit (no IP address, no exact location);
   - the pages, in order, with the time on each (only while the page is on screen and someone is there: the count
     pauses after 5 minutes with no mouse, touch, key or scroll);
   - the device (phone, tablet, computer), browser, system, screen size, language, time zone, and the site or app that
     sent them (Google, WhatsApp…; a link with ?ref=NAME shows as NAME);
   - what they did: made an account, logged in, asked Sanad.
   Admins are not counted (nor an admin viewing CCP as a student).
   Kept in this browser for now (localStorage "ccp.visits", 12 months, the newest 300 visits).
   TODO(backend): POST /api/visits (navigator.sendBeacon) and GET /api/admin/visits; the server keeps them 12 months. */
(function () {
  const KEY = "ccp.visits",
    VID = "ccp.vid",
    GAP = 30 * 60e3, // quiet time that ends a visit
    IDLE = 5 * 60e3, // no input for this long: the time on the page stops counting
    STEADY = 2000, // a page counts once it has been on screen this long (scrolling past a part doesn't)
    MAX = 300,
    KEEP = 365 * 864e5;
  const now = () => Date.now();
  const rid = (n = 8) => Math.random().toString(36).slice(2, 2 + n).padEnd(n, "0");
  function load() {
    try {
      const a = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(a) ? a : [];
    } catch (_) {
      return [];
    }
  }
  function save(list) {
    const old = now() - KEEP;
    list = list.filter((v) => v && (v.last || v.start) > old).slice(-MAX);
    for (let i = 0; i < 4; i++) {
      try {
        localStorage.setItem(KEY, JSON.stringify(list));
        return;
      } catch (_) {
        list = list.slice(Math.floor(list.length / 2)); // the storage is full: the older half goes
      }
    }
  }
  function store(k, fallback) {
    try {
      return localStorage.getItem(k) || fallback();
    } catch (_) {
      return fallback();
    }
  }
  // the visitor: a random code in this browser (to tell a first visit from a return visit)
  const vid = store(VID, () => {
    const v = "v" + rid(10);
    try {
      localStorage.setItem(VID, v);
    } catch (_) {}
    return v;
  });
  const here = "p" + rid(6); // this page load (its pages get their own keys, so tabs and reloads don't overwrite each other)

  /* ---------- who, on what ---------- */
  function who() {
    let u = null;
    try {
      u = typeof authUser !== "undefined" ? authUser : JSON.parse(localStorage.getItem("ccp.user") || sessionStorage.getItem("ccp.user") || "null");
    } catch (_) {}
    if (window.ccpViewAs && window.ccpViewAs.on()) return { who: "admin" };
    if (!u || !u.academicId) return { who: "guest" };
    return u.role === "admin" ? { who: "admin" } : { who: "student", uid: String(u.academicId), name: String(u.name || "") };
  }
  function device() {
    const ua = navigator.userAgent || "",
      touchMac = /Macintosh/.test(ua) && navigator.maxTouchPoints > 1; // an iPad asking for the computer site
    const dev = /iPad|Tablet|PlayBook|Silk/.test(ua) || touchMac || (/Android/.test(ua) && !/Mobile/.test(ua)) ? "Tablet" : /Mobi|iPhone|iPod|Android/.test(ua) ? "Phone" : "Computer";
    const os = /iPhone|iPad|iPod/.test(ua) || touchMac ? "iOS" : /Android/.test(ua) ? "Android" : /CrOS/.test(ua) ? "ChromeOS" : /Windows/.test(ua) ? "Windows" : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Other";
    const br = /Instagram/.test(ua) ? "Instagram app" : /Snapchat/.test(ua) ? "Snapchat app" : /musical_ly|TikTok/i.test(ua) ? "TikTok app" : /FBAN|FBAV/.test(ua) ? "Facebook app" : /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /OPR\/|Opera/.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS|Chromium/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "Other";
    return { dev, os, br };
  }
  // where they came from: ?ref= / utm_source, then the site that linked here, else "Direct"
  function source() {
    let ref = "";
    try {
      const q = new URLSearchParams(location.search);
      ref = (q.get("ref") || q.get("utm_source") || "").trim().slice(0, 40);
    } catch (_) {}
    if (ref) {
      // a name we know is written our way (?ref=whatsapp → WhatsApp); any other name as it was given
      const names = { whatsapp: "WhatsApp", wa: "WhatsApp", x: "X", twitter: "X", instagram: "Instagram", ig: "Instagram", snapchat: "Snapchat", snap: "Snapchat", facebook: "Facebook", fb: "Facebook", linkedin: "LinkedIn", telegram: "Telegram", youtube: "YouTube", tiktok: "TikTok", google: "Google", bing: "Bing", college: "College website" };
      return { from: names[ref.toLowerCase()] || ref.charAt(0).toUpperCase() + ref.slice(1), ref: "" };
    }
    let host = "";
    try {
      host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
    } catch (_) {}
    if (!host || host === location.hostname) return { from: "Direct", ref: "" };
    const known = [
      [/(^|\.)google\./, "Google"], [/(^|\.)bing\.com$/, "Bing"], [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"], [/(^|\.)whatsapp\.(com|net)$|^wa\.me$/, "WhatsApp"],
      [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X"], [/(^|\.)instagram\.com$/, "Instagram"], [/(^|\.)snapchat\.com$/, "Snapchat"], [/(^|\.)(facebook\.com|fb\.com)$/, "Facebook"],
      [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"], [/(^|\.)(t\.me|telegram\.org)$/, "Telegram"], [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"], [/(^|\.)tiktok\.com$/, "TikTok"],
      [/(^|\.)(rcjy\.edu\.sa|yic\.edu\.sa)$/, "College website"],
    ].find(([re]) => re.test(host));
    return { from: known ? known[1] : "Other sites", ref: known ? "" : host.slice(0, 60) };
  }
  // the page someone is on now (an id; Admin → Visitors gives it its name). "" = not counted (the admin page)
  const LEGAL = { "privacy.html": "privacy", "terms.html": "terms", "contact.html": "contact", "support.html": "support" };
  function pageNow() {
    const file = (location.pathname.split("/").pop() || "index.html").toLowerCase();
    if (LEGAL[file]) return LEGAL[file];
    const app = document.querySelector(".app");
    const loggedIn = typeof authUser !== "undefined" && authUser && app && app.style.display !== "none";
    if (typeof state === "object" && state && state.section === "admin") return "";
    if (document.querySelector("#pay-root.open")) return "pay"; // the CCP Pro checkout (js/coupons.js)
    if (document.querySelector("#auth-modal.open .pro-box")) return "pro"; // the Join CCP Pro window (js/coupons.js)
    if (loggedIn && typeof state === "object" && state) {
      if (state.section === "rooms" && state.params && state.params.room) return "room";
      return state.section || "home";
    }
    const m = document.getElementById("auth-modal");
    if (m && m.classList.contains("open")) return m.querySelector("#su-name") ? "signup" : "login";
    const land = document.getElementById("landing");
    if (!land || land.hidden || land.style.display === "none") return "lp";
    let cur = "";
    land.querySelectorAll("section[id]").forEach((s) => {
      if (s.id !== "top" && s.getBoundingClientRect().top < innerHeight * 0.4) cur = s.id;
    });
    return cur ? "lp:" + cur : "lp";
  }

  /* ---------- this tab's part of the visit ---------- */
  let visit = null, // { id } of the visit being counted (the stored copy holds every tab's pages)
    mine = [], // the pages this page load added: { k, p, t, ms }
    ev = {}, // what happened since the last save
    seq = 0,
    cur = null, // the page being counted
    cand = "", // a part of the homepage that just came on screen (it counts after 2 seconds)
    candAt = 0,
    candMs = 0,
    lastTick = now(),
    lastInput = now(),
    lastActive = now(),
    dirty = false,
    ticks = 0;
  function begin() {
    const me = who();
    if (me.who === "admin") return (visit = null);
    const list = load(),
      t = now();
    // the same visit goes on (another page, a reload, a new tab) while it has been less than 30 minutes
    const prev = [...list].reverse().find((v) => v.vid === vid);
    if (prev && t - (prev.last || prev.start) < GAP && prev.who !== "admin" && !(prev.uid && me.uid && prev.uid !== me.uid)) visit = { id: prev.id };
    else {
      const src = source(),
        d = device();
      const v = {
        id: "vs" + t.toString(36) + rid(4),
        vid,
        start: t,
        last: t,
        who: me.who,
        uid: me.uid || "",
        name: me.name || "",
        dev: d.dev,
        br: d.br,
        os: d.os,
        scr: `${screen.width}×${screen.height}`,
        lang: (navigator.language || "").slice(0, 12),
        tz: (() => {
          try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || "";
          } catch (_) {
            return "";
          }
        })(),
        from: src.from,
        ref: src.ref,
        pages: [],
        ev: {},
      };
      list.push(v);
      save(list);
      visit = { id: v.id };
    }
    mine = [];
    cur = null;
    cand = "";
    candMs = 0;
  }
  function flush() {
    if (!visit || !dirty) return;
    dirty = false;
    const list = load();
    let v = list.find((x) => x.id === visit.id);
    if (!v) return begin(); // deleted meanwhile (too old, or the list was full): a new visit starts
    const me = who();
    if (me.who === "admin") v.who = "admin"; // an admin logged in during the visit: not counted
    else if (me.who === "student" && v.who !== "admin") Object.assign(v, { who: "student", uid: me.uid, name: me.name });
    mine.forEach((p) => {
      const i = v.pages.findIndex((q) => q.k === p.k);
      if (i >= 0) v.pages[i] = { ...p };
      else v.pages.push({ ...p });
    });
    v.pages.sort((a, b) => a.t - b.t);
    if (v.pages.length > 80) v.pages = v.pages.slice(-80);
    Object.entries(ev).forEach(([k, n]) => (v.ev[k] = (v.ev[k] || 0) + n));
    ev = {};
    v.last = Math.max(v.last || 0, lastActive); // the last time someone was there (not just the tab being open)
    save(list);
    if (mine.length > 40) mine = mine.slice(-20);
  }
  function tick() {
    const t = now(),
      step = Math.min(2000, t - lastTick); // a sleeping computer doesn't add hours
    lastTick = t;
    if (++ticks % 15 === 0) flush(); // saved every 15 seconds, and when the page changes, hides or closes
    const p = pageNow();
    if (!p || who().who === "admin") {
      // the admin page, or an admin: nothing is counted (a visit an admin logged into is left out)
      if (visit) {
        dirty = true;
        flush();
      }
      visit = cur = null;
      return;
    }
    const counting = document.visibilityState === "visible" && t - lastInput < IDLE;
    if (!counting) return;
    if (!visit || t - lastActive > GAP) {
      flush();
      begin(); // the first page, or back after 30 quiet minutes: a new visit (or the one another tab kept going)
    }
    lastActive = t;
    if (!visit) return;
    if (cur && p === cur.p) {
      cur.ms += step + candMs; // (a part of the homepage that only went past)
      cand = "";
      candMs = 0;
      dirty = true;
      return;
    }
    if (p !== cand) {
      cand = p;
      candAt = t;
      candMs = 0;
    } else candMs += step;
    // another page counts at once; a part of the homepage once it has stayed on screen for 2 seconds
    if (!cur || p.indexOf("lp") !== 0 || t - candAt >= STEADY) {
      cur = { k: here + "-" + ++seq, p, t: candAt, ms: candMs };
      mine.push(cur);
      cand = "";
      candMs = 0;
      dirty = true;
      if (seq === 1 || p.indexOf("lp") !== 0) flush();
    }
  }
  const input = () => (lastInput = now());
  ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"].forEach((t) => addEventListener(t, input, { passive: true, capture: true }));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
    else input();
  });
  addEventListener("pagehide", flush);
  addEventListener("storage", (e) => {
    if (e.key === KEY && visit && !load().some((x) => x.id === visit.id)) visit = null; // an admin deleted the visits
  });
  // counting starts once the page is ready (the app has drawn: logged in or not, which page)
  const startUp = () => {
    begin();
    tick();
    setInterval(tick, 1000);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startUp, { once: true });
  else startUp();

  window.ccpVisits = {
    KEY,
    // every visit kept in this browser (Admin → Visitors leaves out admins)
    list: () => {
      flush();
      return load();
    },
    // something happened in this visit: "signup", "login", "sanad", "pro" (opened Join CCP Pro), "coupon" (used one)
    mark(k) {
      if (!visit) begin();
      if (!visit) return;
      ev[k] = (ev[k] || 0) + 1;
      dirty = true;
      flush();
    },
    current: () => (visit ? visit.id : ""),
    clear() {
      try {
        localStorage.removeItem(KEY);
      } catch (_) {}
      visit = null;
    },
  };
})();
