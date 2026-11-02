"use strict";
/* recorder.js — v2.4.0: study rooms are recorded, so the CCP team can look back at what happened when someone reports
   a problem (Admin → Watch). Students are told in the community rules and the FAQ.
   What is kept, per room visit ("session"): who joined and left, every chat message, whiteboard pictures (a small
   picture a moment after drawing stops), the focus timer and help points. A new session starts after 30 minutes
   of silence.
   Kept in this browser for now (localStorage "ccp.rec"). Recordings older than the admin's setting (90 days at the
   start) delete themselves, unless an admin chose to keep them or a report about them is still open.
   TODO(backend): the room server ([WS] /ws/rooms/:id) records every member's events instead, and this file goes. */
(function () {
  const KEY = "ccp.rec",
    GAP = 30 * 60e3, // silence that ends a session
    BOARD_WAIT = 2500, // the picture is taken this long after the last stroke
    BOARD_MAX = 15, // whiteboard pictures kept per session (the newest)
    DAY = 864e5;
  let cur = null, // the room being recorded now (its id)
    boardT = 0;
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "{}") || {};
    } catch (_) {
      return {};
    }
  };
  // the admin's setting (Admin → Watch): how many days recordings are kept (null = until an admin deletes them)
  function keepDays() {
    try {
      const s = (JSON.parse(localStorage.getItem("ccp.admin") || "{}").settings || {}).rec || {};
      return s.days === null ? null : Number(s.days) > 0 ? Number(s.days) : 90;
    } catch (_) {
      return 90;
    }
  }
  // the recordings that stay: an admin chose to keep them, or a report about them is still open
  function kept() {
    try {
      const a = JSON.parse(localStorage.getItem("ccp.admin") || "{}"),
        k = { ...(a.keep || {}) };
      Object.entries(a.flags || {}).forEach(([id, f]) => {
        const log = ((a.reports || {})[id] || {}).log || [],
          last = log[log.length - 1];
        if (f && f.sid && (!last || last.a === "open") && k[f.sid] !== true) k[f.sid] = "report";
      });
      return k;
    } catch (_) {
      return {};
    }
  }
  // delete what is older than the setting (kept recordings stay)
  function purge(d) {
    const days = keepDays(),
      keep = kept();
    if (days === null) return d;
    const old = Date.now() - days * DAY;
    Object.values(d).forEach((r) => (r.sessions = (r.sessions || []).filter((s) => keep[s.id] || (s.last || s.start) >= old)));
    Object.keys(d).forEach((k) => {
      if (!d[k].sessions.length) delete d[k];
    });
    return d;
  }
  // the browser's storage is full: drop the oldest whiteboard pictures first (the chat and who was there stay)
  function trim(d) {
    const boards = [];
    Object.values(d).forEach((r) => r.sessions.forEach((s) => s.events.forEach((e) => e.img && boards.push(e))));
    if (!boards.length) return false;
    boards.sort((a, b) => a.t - b.t);
    boards.slice(0, Math.max(1, Math.ceil(boards.length / 3))).forEach((e) => {
      delete e.img;
      e.gone = true;
    });
    return true;
  }
  function save(d) {
    for (let i = 0; i < 8; i++) {
      try {
        localStorage.setItem(KEY, JSON.stringify(d));
        return;
      } catch (_) {
        if (!trim(d)) return;
      }
    }
  }
  const me = () => (typeof authUser === "object" && authUser ? { id: authUser.academicId, name: authUser.name } : { id: "", name: "You" });
  const viewingAs = () => !!(window.ccpViewAs && window.ccpViewAs.on()); // an admin viewing as a student: not recorded
  function add(room, ev) {
    if (!room || room.id == null || viewingAs()) return;
    const d = purge(load()),
      now = Date.now(),
      r = d[room.id] || (d[room.id] = { id: room.id, name: room.name, course: room.course, sessions: [] });
    if (room.name) r.name = room.name;
    if (room.course) r.course = room.course;
    let s = r.sessions[r.sessions.length - 1];
    if (!s || now - (s.last || s.start) > GAP || (ev.k === "join" && s.closed)) {
      s = { id: "loc-" + room.id + "-" + now.toString(36), start: now, last: now, events: [] };
      r.sessions.push(s);
    }
    s.events.push({ t: now, by: me(), ...ev });
    s.last = now;
    s.closed = ev.k === "leave"; // the next visit is a new session
    if (ev.k === "board") {
      const pics = s.events.filter((e) => e.k === "board" && e.img);
      if (pics.length > BOARD_MAX) delete pics[0].img;
    }
    save(d);
  }
  // a small picture of the whiteboard (white paper, 480px wide)
  function snap(canvas) {
    try {
      const w = Math.min(480, canvas.width),
        h = Math.round((canvas.height * w) / canvas.width),
        c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const x = c.getContext("2d");
      x.fillStyle = "#ffffff";
      x.fillRect(0, 0, w, h);
      x.drawImage(canvas, 0, 0, w, h);
      return c.toDataURL("image/jpeg", 0.72);
    } catch (_) {
      return "";
    }
  }
  const roomOf = (id) => (typeof ROOMS !== "undefined" ? ROOMS.find((x) => x.id === id) : null) || { id };
  window.ccpRec = {
    KEY,
    load: () => purge(load()),
    // delete now what is older than the admin's setting (after the setting changes)
    prune: () => save(purge(load())),
    keepDays,
    // the student opens a room
    enter(room) {
      if (!room || viewingAs()) return;
      if (cur === room.id) return;
      if (cur != null) this.leave();
      cur = room.id;
      add(room, { k: "join" });
    },
    // the student leaves the room (another page, another room, the tab closes)
    leave() {
      if (cur == null) return;
      clearTimeout(boardT);
      const room = roomOf(cur);
      cur = null;
      add(room, { k: "leave" });
    },
    msg(room, text) {
      add(room, { k: "msg", text: String(text).slice(0, 2000) });
    },
    board(room, canvas) {
      clearTimeout(boardT);
      boardT = setTimeout(() => {
        const img = canvas && snap(canvas);
        if (img) add(room, { k: "board", img });
      }, BOARD_WAIT);
    },
    clear(room) {
      clearTimeout(boardT);
      add(room, { k: "clear" });
    },
    timer(room, text) {
      add(room, { k: "timer", text });
    },
    hp(room, to, given) {
      add(room, { k: "hp", to, given: !!given });
    },
    current: () => cur,
  };
  addEventListener("pagehide", () => window.ccpRec.leave());
})();
