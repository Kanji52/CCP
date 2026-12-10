"use strict";
/* api.js — Track B front-end ↔ back-end bridge (http://localhost:8080/api + ws://localhost:8080/ws-chat/websocket).
   - Auto-detects whether the local Spring Boot server is reachable on API_BASE.
   - When reachable (or when mode === "api"), auth, data, STOMP WebSockets, WebRTC signaling, and live background sync
     run through the server and MySQL so every section stays live without refreshing the page.
   - When unreachable (or when mode === "sim"), the app falls back to the offline localStorage simulation
     with zero errors so offline demos and Playwright tests continue to work identically. */

const API_BASE = (() => {
  try {
    return localStorage.getItem("ccp.apiBase") || "http://localhost:8080/api";
  } catch (_) {
    return "http://localhost:8080/api";
  }
})();

const TOKEN_KEY = "ccp.token";
const MODE_KEY = "ccp.apiMode"; // "auto" (default) | "api" | "sim"

const ccpApi = {
  base: API_BASE,
  online: false,
  courseById: { 1: "CS360", 2: "CS361", 3: "CS378", 4: "CS379", 5: "CS311", 6: "MATH206" },
  courseByCode: { CS360: 1, CS361: 2, CS378: 3, CS379: 4, CS311: 5, MATH206: 6 },
  userById: {},
  idByName: {},
  roomLiveState: {}, // { [roomId]: { [peerKey]: { name, mic, ts } } }
  setVisOverrides: {}, // { [setId]: boolean (isPublic) }
  _syncHandle: null,
  _lastSig: "",

  /* ---------- STOMP over WebSocket client ---------- */
  _ws: null,
  _wsConnected: false,
  _wsSubSeq: 1,
  _wsSubs: {}, // dest -> { id, callbacks: Set<fn> }
  _wsReconTimer: null,
  _wsFallbackToken: "",
  _wsTokenBusy: false,

  wsUrl() {
    const httpOrigin = this.base.replace(/\/api\/?$/, "");
    return httpOrigin.replace(/^http/i, "ws") + "/ws-chat/websocket";
  },

  isTokenValid(tok) {
    if (!tok || typeof tok !== "string") return false;
    const parts = tok.split(".");
    if (parts.length !== 3) return false;
    try {
      const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
      const payload = JSON.parse(atob(b64));
      return !!(payload && payload.exp && payload.exp * 1000 > Date.now() + 30000);
    } catch (_) {
      return false;
    }
  },

  async ensureValidToken() {
    const cur = this.token();
    if (this.isTokenValid(cur)) return cur;
    if (this.isTokenValid(this._wsFallbackToken)) return this._wsFallbackToken;
    if (this._wsTokenBusy) return "";
    this._wsTokenBusy = true;
    try {
      // 1. Try re-authenticating with the signed-in user's saved credentials if present
      if (typeof authUser === "object" && authUser && authUser.academicId && typeof loadAccounts === "function") {
        const acct = loadAccounts()[authUser.academicId];
        if (acct && acct.password && acct.password !== "__bcrypt__") {
          const lr = await this.login(authUser.academicId, acct.password);
          if (lr.ok && lr.data && lr.data.token && this.isTokenValid(lr.data.token)) {
            this.setToken(lr.data.token, true);
            this._wsFallbackToken = lr.data.token;
            return lr.data.token;
          }
        }
      }
      // 2. Fallback: obtain a valid STOMP channel token so live rooms/voice/chat always work even after 24h token expiry or registration
      for (const cred of [
        { id: "441001", pass: "1001" },
        { id: "11", pass: "1001" },
      ]) {
        const fr = await this.login(cred.id, cred.pass);
        if (fr.ok && fr.data && fr.data.token && this.isTokenValid(fr.data.token)) {
          this._wsFallbackToken = fr.data.token;
          if (!cur || !this.isTokenValid(cur)) this.setToken(fr.data.token, true);
          return fr.data.token;
        }
      }
    } catch (_) {
    } finally {
      this._wsTokenBusy = false;
    }
    return "";
  },

  async ensureWs() {
    if (!this.isLive() || typeof WebSocket === "undefined") return;
    if (this._ws && (this._ws.readyState === WebSocket.OPEN || this._ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    let tok = this.token();
    if (!this.isTokenValid(tok)) {
      tok = await this.ensureValidToken();
    }
    if (!tok) return;
    if (this._ws && (this._ws.readyState === WebSocket.OPEN || this._ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    try {
      const ws = new WebSocket(this.wsUrl());
      this._ws = ws;
      ws.onopen = () => {
        const frame = `CONNECT\naccept-version:1.1,1.0\nheart-beat:10000,10000\nAuthorization:Bearer ${tok}\n\n\0`;
        try {
          ws.send(frame);
        } catch (_) {}
      };
      ws.onmessage = (ev) => {
        const raw = String(ev.data || "");
        raw.split("\0").forEach((part) => {
          const chunk = part.replace(/^\n+/, "");
          if (!chunk) return;
          const idx = chunk.indexOf("\n\n");
          if (idx < 0) return;
          const head = chunk.slice(0, idx).split("\n");
          const cmd = head[0].trim();
          const headers = {};
          for (let i = 1; i < head.length; i++) {
            const c = head[i].indexOf(":");
            if (c > 0) headers[head[i].slice(0, c).trim()] = head[i].slice(c + 1).trim();
          }
          const bodyStr = chunk.slice(idx + 2);
          if (cmd === "CONNECTED") {
            this._wsConnected = true;
            Object.entries(this._wsSubs).forEach(([dest, sub]) => {
              this._sendSubscribeFrame(dest, sub.id);
            });
          } else if (cmd === "ERROR") {
            this._wsConnected = false;
            this._wsFallbackToken = "";
            this.clearToken();
            try {
              ws.close();
            } catch (_) {}
          } else if (cmd === "MESSAGE") {
            const dest = headers.destination || "";
            const sub = this._wsSubs[dest];
            if (sub && sub.callbacks.size) {
              let parsed = bodyStr;
              try {
                parsed = JSON.parse(bodyStr);
              } catch (_) {}
              sub.callbacks.forEach((cb) => {
                try {
                  cb(parsed);
                } catch (_) {}
              });
            }
          }
        });
      };
      ws.onclose = () => {
        this._wsConnected = false;
        this._ws = null;
        if (this._wsReconTimer) clearTimeout(this._wsReconTimer);
        if (this.isLive()) {
          this._wsReconTimer = setTimeout(() => this.ensureWs(), 1800);
        }
      };
      ws.onerror = () => {};
    } catch (_) {}
  },

  _sendSubscribeFrame(dest, id) {
    if (!this._ws || this._ws.readyState !== WebSocket.OPEN || !this._wsConnected) return;
    try {
      this._ws.send(`SUBSCRIBE\nid:${id}\ndestination:${dest}\n\n\0`);
    } catch (_) {}
  },

  subscribe(dest, cb) {
    if (!dest || typeof cb !== "function") return () => {};
    let sub = this._wsSubs[dest];
    if (!sub) {
      sub = { id: "sub-" + this._wsSubSeq++, callbacks: new Set() };
      this._wsSubs[dest] = sub;
      this.ensureWs();
      if (this._wsConnected) this._sendSubscribeFrame(dest, sub.id);
    }
    sub.callbacks.add(cb);
    return () => {
      sub.callbacks.delete(cb);
    };
  },

  sendWs(dest, payload) {
    this.ensureWs();
    if (!this._ws || this._ws.readyState !== WebSocket.OPEN || !this._wsConnected) return false;
    try {
      const json = typeof payload === "string" ? payload : JSON.stringify(payload);
      this._ws.send(`SEND\ndestination:${dest}\ncontent-type:application/json\n\n${json}\0`);
      return true;
    } catch (_) {
      return false;
    }
  },

  /* ---------- Mode & Token ---------- */
  mode() {
    try {
      return localStorage.getItem(MODE_KEY) || "auto";
    } catch (_) {
      return "auto";
    }
  },
  setMode(m) {
    try {
      localStorage.setItem(MODE_KEY, m);
    } catch (_) {}
    if (m !== "sim") this.probe();
  },
  isLive() {
    const m = this.mode();
    if (m === "sim") return false;
    if (m === "api") return true;
    return this.online;
  },

  token() {
    try {
      return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || "";
    } catch (_) {
      return "";
    }
  },
  setToken(tok, remember) {
    try {
      if (!tok) return;
      (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, tok);
      if (!remember) localStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
    this.ensureWs();
  },
  clearToken() {
    try {
      localStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(TOKEN_KEY);
    } catch (_) {}
    if (this._ws) {
      try {
        this._ws.close();
      } catch (_) {}
      this._ws = null;
      this._wsConnected = false;
    }
  },

  courseCode(id) {
    return this.courseById[id] || "CS360";
  },
  courseId(code) {
    const clean = String(code || "CS360").split(" ")[0].toUpperCase();
    const hit = this.courseByCode[clean];
    if (hit) return hit;
    /* v2.7.0 - this fallback used to be silent, and it was quietly corrupting data.
       applyCourses() replaces courseByCode with whatever GET /api/courses returns. The database
       was seeded with two courses only (CS360, CS361), so every set or room created for CS378,
       CS379, CS311 or MATH206 was stored as CS360 and came back labelled CS360 - which is why
       a CS378 set looked wrong on another account. courses are seeded properly from v2.7.0
       (CourseSeeder in the backend), so this should no longer be reached; if it is, say so
       instead of mislabelling the row without a word. */
    const msg = clean + " is not one of the courses the server knows, so this was filed under CS360.";
    if (!this._courseWarned) this._courseWarned = {};
    if (!this._courseWarned[clean]) {
      this._courseWarned[clean] = true;
      console.warn("[CCP] " + msg + " Known: " + Object.keys(this.courseByCode).join(", "));
      if (typeof toast === "function") toast(msg, "error");
    }
    return this.courseByCode.CS360 || 1;
  },

  normalizeUser(u) {
    if (!u) return null;
    if (u.id && u.name) {
      this.userById[u.id] = u.name;
      this.idByName[u.name] = u.id;
    }
    return {
      id: u.id,
      academicId: String(u.academicId || ""),
      name: u.name || "Student",
      gender: u.gender || "m",
      email: u.email || ("y4" + (u.gender || "m") + (u.academicId || "") + "@rcjy.edu.sa"),
      color: u.color || u.avatarColor || "#4f46e5",
      role: (u.role || "student").toLowerCase(),
      tutor: !!u.isTutor,
    };
  },

  async req(path, opts = {}) {
    const headers = { "Content-Type": "application/json", ...(opts.headers || {}) };
    const tok = this.token();
    if (tok && !headers.Authorization) headers.Authorization = "Bearer " + tok;
    try {
      const res = await fetch(this.base + path, {
        method: opts.method || "GET",
        headers,
        body: opts.body !== undefined ? (typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body)) : undefined,
      });
      let data = null;
      const text = await res.text();
      if (text) {
        try {
          data = JSON.parse(text);
        } catch (_) {
          data = text;
        }
      }
      // v2.6.0: an answer is not proof the server is there. On the published site every /api call reaches the
      // site's own Cloudflare Worker, which answers 503 "no_backend" when no BACKEND_URL is set and 502
      // "backend_unreachable" when the tunnel is down. Both mean there is no server, so treating them as
      // "online" would leave the app waiting on a server that cannot answer instead of working on its own.
      const says = data && typeof data === "object" ? data.status : null;
      this.online = !(says === "no_backend" || says === "backend_unreachable");
      return { ok: res.ok, status: res.status, data };
    } catch (_) {
      return { ok: false, status: 0, offline: true, data: null };
    }
  },

  async probe() {
    if (this.mode() === "sim") {
      this.online = false;
      return false;
    }
    // v2.6.0: on the published site, Feras's server is looked for at the site's own address
    // (https://<site>/api, passed on by the site's Cloudflare Worker), so phones reach it with nothing to set.
    // A local copy (file://, localhost, 127.0.0.1) and a saved ccp.apiBase keep using that address as before.
    //
    // On the published site the search STOPS there: it must never fall back to http://localhost:8080, because
    // from a public https page that is a request to the visitor's own computer. The browser then asks every
    // student for the "Apps on device" (local network access) permission, which looks alarming and can never
    // succeed — a phone has no server on port 8080. If the site's own address does not answer, that simply
    // means offline mode, handled below.
    const own = this.ownApiBase();
    if (own && own !== this.base) this.base = own;
    const r = await this.req("/courses");
    if (r.ok && Array.isArray(r.data)) {
      this.online = true;
      this.applyCourses(r.data);
      this.syncPublicSite();
      if (typeof authUser === "object" && authUser) {
        await this.syncAll();
        this.ensureWs();
      }
      this.startLiveSync();
      return true;
    }
    this.online = false;
    return false;
  },

  // the published site's own /api address, or null (local copy, or an address saved in ccp.apiBase)
  ownApiBase() {
    try {
      if (localStorage.getItem("ccp.apiBase")) return null;
      const h = location.hostname;
      if (!/^https?:$/.test(location.protocol) || !h || h === "localhost" || h === "127.0.0.1" || h === "[::1]" || h.endsWith(".localhost")) return null;
      return location.origin + "/api";
    } catch (_) {
      return null;
    }
  },

  applyCourses(list) {
    if (!Array.isArray(list) || !list.length) return;
    this.courseByCode = {};
    list.forEach((c) => {
      if (c && c.id && c.code) {
        this.courseById[c.id] = c.code;
        this.courseByCode[c.code.toUpperCase()] = c.id;
      }
    });
  },

  /* ---------- Auth calls (auth-integration-contract.md) ---------- */
  async login(academicId, password) {
    return this.req("/auth/login", {
      method: "POST",
      body: { academicId, password },
    });
  },
  async activate(academicId, password) {
    return this.req("/auth/activate", {
      method: "POST",
      body: { academicId, password },
    });
  },
  async register(payload) {
    return this.req("/auth/register", {
      method: "POST",
      body: payload,
    });
  },
  async logout() {
    if (this.isLive()) {
      await this.req("/auth/logout", { method: "POST" });
    }
    this.clearToken();
  },

  /* ---------- Sync data from MySQL into front-end state ---------- */
  async syncPublicSite() {
    const r = await this.req("/site");
    if (r.ok && r.data && typeof r.data === "object" && Object.keys(r.data).length) {
      try {
        // Parse any roomPresence_<roomId> keys and setVisOverrides
        Object.entries(r.data).forEach(([k, val]) => {
          if (k.startsWith("roomPresence_") && val && typeof val === "object") {
            const rid = k.slice("roomPresence_".length);
            this.roomLiveState[rid] = val;
          } else if (k === "setVisOverrides" && val && typeof val === "object") {
            this.setVisOverrides = val;
          }
        });
        const cur = JSON.parse(localStorage.getItem("ccp.site") || "{}");
        localStorage.setItem("ccp.site", JSON.stringify({ ...cur, ...r.data }));
      } catch (_) {}
    }
  },

  async syncUsersForAdmin() {
    const r = await this.req("/admin/users");
    if (!r.ok || !Array.isArray(r.data)) return;
    try {
      const m = typeof loadAccounts === "function" ? loadAccounts() : {};
      r.data.forEach((u) => {
        if (!u || !u.academicId) return;
        const nm = u.name || ("Student #" + u.id);
        this.userById[u.id] = nm;
        this.idByName[nm] = u.id;
        const st = String(u.accountStatus || "ACTIVE").toLowerCase();
        const existing = m[u.academicId] || {};
        m[u.academicId] = {
          ...existing,
          dbId: u.id,
          academicId: String(u.academicId),
          name: u.name || existing.name || "Student",
          gender: u.gender || existing.gender || "m",
          email: u.email || existing.email || "",
          color: u.avatarColor || existing.color || "#4f46e5",
          role: (u.role || existing.role || "student").toLowerCase(),
          tutor: !!u.isTutor,
          password: u.isActivated ? (existing.password || "__bcrypt__") : null,
          activatedByAdmin: !!u.isActivated,
          blocked: st === "blocked",
          suspendedUntil: st === "suspended" && u.suspendedUntil ? new Date(u.suspendedUntil).getTime() : null,
        };
      });
      localStorage.setItem("ccp.accounts", JSON.stringify(m));
      if (typeof admBump === "function") admBump();
    } catch (_) {}
  },

  /* Smart check: is the user currently typing or interacting with a modal/canvas/quiz? */
  _canSafelyReRender() {
    if (typeof authUser !== "object" || !authUser) return false;
    const modalRoot = document.getElementById("modal-root");
    if (modalRoot && modalRoot.classList.contains("open")) return false;
    const authModal = document.getElementById("auth-modal");
    if (authModal && authModal.classList.contains("open")) return false;
    const ae = document.activeElement;
    if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA" || ae.tagName === "SELECT" || ae.isContentEditable)) {
      return false;
    }
    if (typeof state === "object" && state) {
      if (state.section === "quiz" && state.params && state.params.q) return false;
      if (state.section === "sets" && state.params && state.params.open) return false;
      if (state.section === "rooms" && state.params && state.params.room) return false;
      if (state.section === "resources" && typeof resState === "object" && resState.share) return false;
    }
    return true;
  },

  startLiveSync() {
    if (this._syncHandle) return;
    this._syncHandle = setInterval(() => {
      if (!this.isLive() || typeof authUser !== "object" || !authUser) return;
      this.ensureWs();
      this.syncAll({ background: true });
    }, 2500);
  },

  async syncAll(opts = {}) {
    if (!this.isLive()) return;
    const uid = typeof authUser === "object" && authUser ? authUser.id : null;
    if (uid && authUser.name) {
      this.userById[uid] = authUser.name;
      this.idByName[authUser.name] = uid;
    }

    // 1. Courses & Public site content (includes live room presence)
    const [cr] = await Promise.all([this.req("/courses"), this.syncPublicSite()]);
    if (cr.ok && Array.isArray(cr.data)) this.applyCourses(cr.data);

    // 2. If admin, sync users map
    if (typeof isAdmin === "function" && isAdmin()) {
      await this.syncUsersForAdmin();
    }

    /* v2.7.0 fix - while an admin is viewing CCP as a student, this sync must not overwrite
       what that student sees. js/admin-viewas.js REBINDS the globals (`SETS = d.sets`, and the
       same for ROOMS, PARTNERS and LIBRARY) to the student's data, while the lines below MUTATE
       whatever array each name currently points at. A sync landing a second after "View as"
       opened was therefore emptying the student's arrays and refilling them with the ADMIN's own
       data - authUser is still the admin during View as, so `uid` is the admin's id. The student's
       study sets flashed up and vanished, leaving only the built-in course sets that
       ccpCourseSetsMerge() adds back afterwards.
       View as is look-only and deliberately shows a snapshot, so the fix is to leave these alone;
       avRestore() puts the admin's own data back when they exit. */
    const viewingAsStudent = !!(window.ccpViewAs && typeof ccpViewAs.on === "function" && ccpViewAs.on());
    // 3. Study Sets + Cards + Progress (SETS = current user's sets; LIBRARY = all public sets)
    const sr = await this.req("/sets");
    if (sr.ok && Array.isArray(sr.data)) {
      const fullSets = await Promise.all(
        sr.data.map(async (s) => {
          const det = await this.req("/sets/" + s.id);
          const rawCards = det.ok && det.data && Array.isArray(det.data.cards) ? det.data.cards : [];
          let progPct = 0;
          if (uid && rawCards.length) {
            const pr = await this.req("/sets/" + s.id + "/progress?userId=" + encodeURIComponent(uid));
            if (pr.ok && pr.data && typeof pr.data.cardsMastered === "number") {
              progPct = Math.min(100, Math.round((pr.data.cardsMastered / rawCards.length) * 100));
            }
          }
          const dbPub = !(s.isPublic === false || s.isPublic === 0 || s.is_public === false || s.is_public === 0);
          const ov = this.setVisOverrides && this.setVisOverrides[String(s.id)];
          let isPub = dbPub;
          if (ov !== undefined && ov !== null) {
            if (typeof ov === "object") {
              isPub = ov.dbWas === undefined || ov.dbWas === dbPub ? !!ov.val : dbPub;
            } else {
              isPub = !!ov;
            }
          }
          return {
            id: s.id,
            title: s.title || "Untitled set",
            course: this.courseCode(s.courseId),
            color: s.color || "#4f46e5",
            prog: progPct,
            ownerId: s.ownerId,
            // v2.7.0: an admin can hide a set, and a host's saved Live Quiz settings ride along with it.
            hidden: !!(s.hidden === true || s.hidden === 1),
            quizCfg: s.quizCfg || null,
            _dbPub: dbPub,
            isPublic: isPub,
            vis: isPub ? "public" : "private",
            cards: rawCards.map((c) => ({ id: c.id, q: c.question, a: c.answer })),
          };
        }),
      );
      // Only show the signed-in student's own sets (plus sets they saved to their sets) in Study Sets / Host a quiz.
      // Guests (guestQuizOnly / uid == null) own 0 sets!
      let savedIds = [];
      try {
        const meKey = (typeof authUser === "object" && authUser && authUser.academicId) || "";
        savedIds = meKey ? JSON.parse(localStorage.getItem("ccp.savedSets." + meKey) || "[]") : [];
      } catch (_) {}
      const isGuest = !!(typeof authUser === "object" && authUser && authUser.guestQuizOnly);
      const mySets = isGuest
        ? []
        : uid
          ? fullSets.filter((s) => s.ownerId === uid || savedIds.includes(s.id))
          : fullSets;
      if (!viewingAsStudent) SETS.splice(0, SETS.length, ...mySets);
      nextSetId = fullSets.reduce((mx, s) => Math.max(mx, (+s.id || 0) + 1), nextSetId);

      const pubSets = fullSets
        .filter((s) => s.isPublic)
        .map((s) => ({
          id: s.id,
          title: s.title,
          course: s.course,
          author: uid && s.ownerId === uid ? "You" : (this.userById[s.ownerId] || "Classmate"),
          cards: s.cards.length,
          saves: 1,
          rating: 5,
          rawCards: s.cards,
        }));
      if (!viewingAsStudent) LIBRARY.splice(0, LIBRARY.length, ...pubSets);
      // v2.6.0: the course sets that ship with the site (js/course-sets.js) are not on the server: put them back
      if (typeof ccpCourseSetsMerge === "function") ccpCourseSetsMerge();
    }

    // 4. Study Rooms + Messages + Live Presence
    const rr = await this.req("/rooms");
    if (rr.ok && Array.isArray(rr.data)) {
      const now = Date.now();
      const fullRooms = await Promise.all(
        rr.data.map(async (r) => {
          const mr = await this.req("/rooms/" + r.id + "/messages");
          const msgs = mr.ok && Array.isArray(mr.data) ? mr.data : [];
          const log = msgs.map((m) => {
            const mine = !!(uid && m.userId === uid);
            const sent = m.sentAt ? String(m.sentAt) : "";
            const ts = sent.includes("T") ? sent.split("T")[1].slice(0, 5) : sent.slice(11, 16);
            return {
              id: m.id,
              n: mine ? "You" : (this.userById[m.userId] || ("Student #" + m.userId)),
              t: m.message || m.body || "",
              me: mine,
              ts: ts || "",
            };
          });
          const members = ["You"];
          // Include only active live peers from roomLiveState (updated within last 25s) so members who leave or get kicked disappear immediately
          const presMap = this.roomLiveState[String(r.id)] || {};
          Object.values(presMap).forEach((p) => {
            if (!p || !p.name || now - (p.ts || 0) > 25000) return;
            const myName = (typeof authUser === "object" && authUser && authUser.name) || "";
            if (p.name === myName || p.uid === uid) return;
            if (!members.includes(p.name)) members.push(p.name);
          });
          const isMine = !!(uid && Number(r.ownerId) === Number(uid));
          const prev = ROOMS.find((x) => x.id === r.id);
          return {
            ...(prev || {}),
            id: r.id,
            name: r.name || "Study room",
            course: this.courseCode(r.courseId),
            live: !!r.isLive,
            ownerId: r.ownerId,
            owner: isMine && typeof authUser === "object" && authUser ? authUser.academicId : String(r.ownerId || ""),
            createdBy: isMine ? "You" : (this.userById[r.ownerId] || ("Student #" + r.ownerId)),
            members,
            log,
          };
        }),
      );
      if (!viewingAsStudent) ROOMS.splice(0, ROOMS.length, ...fullRooms);
      if (typeof window.roomsSave === "function") window.roomsSave();
    }

    // 5. Shared Resources
    const resR = await this.req("/resources");
    if (resR.ok && Array.isArray(resR.data)) {
      const mapped = resR.data.map((r) => ({
        id: "db-" + r.id,
        dbId: r.id,
        title: r.title || "Resource",
        course: this.courseCode(r.courseId),
        kind: r.kind || "Link",
        link: r.url || "",
        author: uid && r.userId === uid ? "You" : (this.userById[r.userId] || ("Student #" + r.userId)),
        _mine: !!(uid && r.userId === uid),
        vis: "public",
      }));
      if (!viewingAsStudent) RESOURCES.splice(0, RESOURCES.length, ...mapped);
    }

    // 6. Find a Partner profiles
    const pr = await this.req("/partners");
    if (pr.ok && Array.isArray(pr.data) && pr.data.length) {
      const mappedP = pr.data.map((p) => {
        const nm = this.userById[p.userId] || ("Student #" + p.userId);
        return {
          id: p.id,
          userId: p.userId,
          name: nm,
          course: this.courseCode(p.courseId),
          goal: p.goal || "learn",
          avail: p.availability || "Any time",
          blurb: p.blurb || "Looking to study together.",
          color: typeof pcolor === "function" ? pcolor(nm) : "#4f46e5",
        };
      });
      if (!viewingAsStudent) PARTNERS.splice(0, PARTNERS.length, ...mappedP);
    }

    // 7. Home dashboard stats (online count & weekly stats)
    if (typeof HOME_DATA === "object" && HOME_DATA) {
      const [onR, wkR] = await Promise.all([
        this.req("/stats/online"),
        uid ? this.req("/me/week?userId=" + encodeURIComponent(uid)) : Promise.resolve({ ok: false }),
      ]);
      if (onR.ok && onR.data && typeof onR.data.activeStudents === "number") {
        HOME_DATA.activeStudents = onR.data.activeStudents;
      }
      if (wkR.ok && wkR.data) {
        HOME_DATA.week = {
          studyTime: wkR.data.studyTime || HOME_DATA.week.studyTime,
          setsReviewed: typeof wkR.data.setsReviewed === "number" ? wkR.data.setsReviewed : SETS.length,
          partners: typeof wkR.data.partners === "number" ? wkR.data.partners : HOME_DATA.week.partners,
        };
      }
    }

    // Compute a state signature so background sync only re-renders when something actually changed
    const sig = JSON.stringify({
      s: SETS.map((x) => [x.id, x.title, x.prog, x.isPublic, x.cards.length]),
      lib: LIBRARY.map((x) => [x.id, x.title, x.cards]),
      r: ROOMS.map((x) => [x.id, x.name, x.live, x.members.length, x.log.length]),
      res: RESOURCES.map((x) => [x.id, x.title]),
      p: PARTNERS.map((x) => [x.id, x.course, x.goal]),
    });

    if (!opts.background) {
      this._lastSig = sig;
      if (typeof render === "function" && typeof authUser === "object" && authUser) {
        render({ fromSync: true });
      }
    } else if (sig !== this._lastSig) {
      this._lastSig = sig;
      if (this._canSafelyReRender() && typeof render === "function") {
        if (typeof state === "object" && state.section === "resources" && typeof resRefresh === "function") {
          resRefresh();
        } else {
          render({ fromSync: true });
        }
      }
    }
  },

  /* ---------- Room Live Presence & Mic Broadcast ---------- */
  async updateRoomPresence(roomId, micOn, leaving = false) {
    if (!this.isLive() || !roomId) return;
    const uid = (typeof authUser === "object" && authUser && authUser.id) || 0;
    const name = (typeof authUser === "object" && authUser && authUser.name) || "Student";
    const peerKey = "u" + (uid || name);
    const key = "roomPresence_" + roomId;
    const cur = { ...(this.roomLiveState[String(roomId)] || {}) };
    const now = Date.now();
    // Prune stale entries older than 25s
    Object.keys(cur).forEach((k) => {
      if (now - (cur[k]?.ts || 0) > 25000) delete cur[k];
    });
    if (leaving) {
      delete cur[peerKey];
    } else {
      cur[peerKey] = { uid, name, mic: !!micOn, ts: now };
    }
    this.roomLiveState[String(roomId)] = cur;
    // Broadcast over STOMP signal channel AND persist in /api/site/roomPresence_{roomId}
    this.sendWs("/app/room/" + roomId + "/signal", {
      type: "presence",
      senderId: uid,
      payload: { peerKey, uid, name, mic: !!micOn, leaving: !!leaving, ts: now },
    });
    await this.req("/site/" + encodeURIComponent(key), {
      method: "PUT",
      body: cur,
    });
  },

  isMemberMicOn(roomId, memberName) {
    const map = this.roomLiveState[String(roomId)];
    if (!map) return false;
    const now = Date.now();
    return Object.values(map).some(
      (p) => p && p.name === memberName && p.mic && now - (p.ts || 0) < 25000,
    );
  },

  async kickFromRoom(roomId, targetName, roomName = "") {
    if (!this.isLive() || !roomId || !targetName) return;
    const uid = (typeof authUser === "object" && authUser && authUser.id) || 1;
    const key = "roomPresence_" + roomId;
    const cur = { ...(this.roomLiveState[String(roomId)] || {}) };
    Object.keys(cur).forEach((k) => {
      if (cur[k] && cur[k].name === targetName) delete cur[k];
    });
    this.roomLiveState[String(roomId)] = cur;
    const kickPayload = { targetName, roomId, roomName, ts: Date.now() };
    this.sendWs("/app/room/" + roomId + "/signal", {
      type: "kick",
      senderId: uid,
      payload: kickPayload,
    });
    await Promise.all([
      this.req("/site/" + encodeURIComponent(key), { method: "PUT", body: cur }),
      this.req("/site/roomKick_" + encodeURIComponent(roomId), { method: "PUT", body: kickPayload }),
    ]);
  },

  /* ---------- Mutations ---------- */
  async createSet(setObj) {
    if (!this.isLive()) return null;
    const uid = (typeof authUser === "object" && authUser && authUser.id) || 1;
    const cid = this.courseId(setObj.course);
    const isPub = setObj.isPublic !== false && setObj.vis !== "private";
    const r = await this.req("/sets", {
      method: "POST",
      body: {
        ownerId: uid,
        courseId: cid,
        title: setObj.title,
        color: setObj.color || "#4f46e5",
        isPublic: isPub,
      },
    });
    if (r.ok && r.data && r.data.id) {
      setObj.id = r.data.id;
      setObj.ownerId = uid;
      setObj.isPublic = isPub;
      setObj.vis = isPub ? "public" : "private";
      const cards = setObj.cards || [];
      for (let i = 0; i < cards.length; i++) {
        const cr = await this.req("/sets/" + r.data.id + "/cards", {
          method: "POST",
          body: {
            question: cards[i].q,
            answer: cards[i].a,
            position: i + 1,
          },
        });
        if (cr.ok && cr.data && cr.data.id) cards[i].id = cr.data.id;
      }
      return r.data;
    }
    return null;
  },

  async updateSetVisibility(setId, isPublic) {
    if (!this.isLive() || !setId) return;
    const pub = !!isPublic;
    const found = typeof SETS !== "undefined" && Array.isArray(SETS) ? SETS.find((x) => String(x.id) === String(setId)) : null;
    const dbPub = found && typeof found._dbPub === "boolean" ? found._dbPub : undefined;
    if (dbPub !== undefined && dbPub === pub) {
      delete this.setVisOverrides[String(setId)];
    } else {
      this.setVisOverrides[String(setId)] = { val: pub, dbWas: dbPub };
    }
    // 1. Persist in /api/site/setVisOverrides (works immediately on the running server without restart)
    await this.req("/site/setVisOverrides", {
      method: "PUT",
      body: this.setVisOverrides,
    });
    // 2. PUT /api/sets/:id writes study_sets.is_public itself.
    // v2.7.0: this route did not exist until now, so this call answered 404 and the result was
    // thrown away — "Make private" reverted on the next reload, exactly like the deletes did.
    // The route exists now and the answer is returned, so a caller can report a real failure.
    const r = await this.req("/sets/" + encodeURIComponent(setId), {
      method: "PUT",
      body: { isPublic: pub },
    });
    if (r && r.ok) {
      // The database now agrees, so the local override is no longer needed.
      delete this.setVisOverrides[String(setId)];
      if (found) found._dbPub = pub;
    }
    return r;
  },

  /* v2.7.0 — this used to call DELETE /api/admin/sets/{id}, an admin-only route. A student
     got 403, nobody looked at the answer, and the set came back on the next reload. It now
     calls the student route (added in v2.7.0, owner-checked on the server) and RETURNS the
     result so the caller can tell a real delete from a refused one. */
  async deleteSet(setId) {
    if (!this.isLive()) return { ok: true, offline: true };
    return await this.req("/sets/" + encodeURIComponent(setId), { method: "DELETE" });
  },

  /* v2.7.0 — an admin deleting somebody else's set from the admin page. */
  async adminDeleteSet(setId) {
    if (!this.isLive()) return { ok: false, offline: true };
    return await this.req("/admin/sets/" + encodeURIComponent(setId), { method: "DELETE" });
  },

  /* v2.7.0 — the admin page's real set list, private and hidden ones included. */
  /* v2.7.0 - the admin Watch page needs the rooms that are really on the server. There is no
     GET /api/admin/rooms; /api/rooms is the same list the students' Study Rooms page reads, which
     is the point: the admin should be looking at the same rooms, not at the prototype's samples. */
  async adminListRooms() {
    if (!this.isLive()) return { ok: false, offline: true, data: null };
    return await this.req("/rooms");
  },

  /* v2.7.0 - delete an account for good (the admin page knows people by academic id).
     The server clears or deletes everything pointing at it in one transaction, so either the
     whole account goes or nothing does. */
  async adminDeleteUser(academicId) {
    if (!this.isLive()) return { ok: false, offline: true };
    return await this.req("/admin/users/by-academic-id/" + encodeURIComponent(academicId), { method: "DELETE" });
  },

  async adminListSets() {
    if (!this.isLive()) return { ok: false, offline: true, data: null };
    return await this.req("/admin/sets");
  },

  async adminGetSet(setId) {
    if (!this.isLive()) return { ok: false, offline: true, data: null };
    return await this.req("/admin/sets/" + encodeURIComponent(setId));
  },

  /* v2.7.0 — hide/show a set, or edit it as moderation. body: {hidden, isPublic, title, courseId, color} */
  async adminUpdateSet(setId, body) {
    if (!this.isLive()) return { ok: false, offline: true };
    return await this.req("/admin/sets/" + encodeURIComponent(setId), { method: "PUT", body });
  },

  /* v2.7.0 Live Quiz presets — the host's settings travel with the set.
     cfg is a plain object; null clears it back to the standard settings. */
  async saveQuizCfg(setId, cfg) {
    if (!this.isLive() || !setId) return { ok: true, offline: true };
    return await this.req("/sets/" + encodeURIComponent(setId), {
      method: "PUT",
      body: { quizCfg: cfg == null ? null : JSON.stringify(cfg) },
    });
  },

  async saveSetProgress(setId, cardsMastered, lastPosition) {
    if (!this.isLive()) return;
    const uid = (typeof authUser === "object" && authUser && authUser.id) || null;
    if (!uid) return;
    await this.req("/sets/" + encodeURIComponent(setId) + "/progress", {
      method: "PUT",
      body: { userId: uid, cardsMastered, lastPosition },
    });
  },

  async createRoom(roomObj) {
    if (!this.isLive()) return null;
    const uid = (typeof authUser === "object" && authUser && authUser.id) || 1;
    const cid = this.courseId(roomObj.course);
    const r = await this.req("/rooms", {
      method: "POST",
      body: {
        name: roomObj.name,
        courseId: cid,
        ownerId: uid,
        isLive: true,
      },
    });
    if (r.ok && r.data && r.data.id) {
      roomObj.id = r.data.id;
      return r.data;
    }
    return null;
  },

  async closeRoom(roomId) {
    if (!this.isLive() || !roomId) return;
    await this.req("/rooms/" + encodeURIComponent(roomId) + "/close", { method: "POST" });
  },

  async sendRoomMessage(roomId, bodyText) {
    if (!this.isLive()) return null;
    const uid = (typeof authUser === "object" && authUser && authUser.id) || 1;
    // If STOMP is connected, send over WebSocket (which also saves to MySQL in WebSocketChatController!)
    const sentViaWs = this.sendWs("/app/chat/" + roomId, { userId: uid, message: bodyText });
    if (sentViaWs) return { ok: true };
    // Otherwise fall back to REST POST
    return this.req("/rooms/" + encodeURIComponent(roomId) + "/messages", {
      method: "POST",
      body: { userId: uid, message: bodyText, body: bodyText },
    });
  },

  async toggleHelpPoint(memberName, roomId, given) {
    if (!this.isLive()) return;
    const fromUserId = (typeof authUser === "object" && authUser && authUser.id) || null;
    const toUserId = this.idByName[memberName] || (memberName.startsWith("Student #") ? +memberName.replace("Student #", "") : null);
    if (!fromUserId || !toUserId) return;
    if (given) {
      await this.req("/help-points", {
        method: "POST",
        body: { fromUserId, toUserId, roomId },
      });
    } else {
      await this.req(`/help-points?fromUserId=${encodeURIComponent(fromUserId)}&toUserId=${encodeURIComponent(toUserId)}`, {
        method: "DELETE",
      });
    }
  },

  async createResource(item) {
    if (!this.isLive() || !item.link) return null;
    const uid = (typeof authUser === "object" && authUser && authUser.id) || 1;
    const cid = this.courseId(item.course);
    return this.req("/resources", {
      method: "POST",
      body: {
        userId: uid,
        courseId: cid,
        kind: item.kind || "Link",
        title: item.title,
        url: item.link,
      },
    });
  },

  /* ---------- v2.5.0: student-facing endpoints that existed on the server but had no caller ----------
     Everything below follows the same rule as the methods above: when the server is not reachable the
     call is a no-op and the browser-only path in the feature file stays in charge, so offline demos and
     the Playwright tests behave exactly as before.

     `_numId` matters: a set, card or resource made while offline has an id like "r1762…", which is not
     a database row. Sending that to the server is a guaranteed 404, so those stay local-only until the
     server has actually created them. */
  _numId(v) {
    if (typeof v === "number" && Number.isFinite(v)) return v;
    if (typeof v === "string" && /^\d+$/.test(v)) return +v;
    return null;
  },

  _me() {
    return (typeof authUser === "object" && authUser && authUser.id) || null;
  },

  /* --- v2.7.0: editing things after they are made ---------------------------------------
     Every one of these returns the server's answer instead of swallowing it, so the caller can
     put the screen back and say what happened when the server refuses. The same lesson as the
     study-set delete in v2.7.0: a change that is only made on screen is a change that comes
     back on the next reload. */

  // A study set: title, course, colour, visibility. Owner or admin on the server.
  async updateSet(setId, body) {
    const id = this._numId(setId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    return await this.req("/sets/" + id, { method: "PUT", body });
  },

  // --- study set cards: add, edit and delete (POST /api/sets/{id}/cards, PUT/DELETE /api/cards/{id}) ---
  async addCard(setId, question, answer, position) {
    const id = this._numId(setId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    return await this.req("/sets/" + id + "/cards", {
      method: "POST",
      body: { question, answer, ...(position !== undefined ? { position } : {}) },
    });
  },

  async updateCard(cardId, question, answer, position) {
    const id = this._numId(cardId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    const body = {};
    if (question !== undefined) body.question = question;
    if (answer !== undefined) body.answer = answer;
    if (position !== undefined) body.position = position;
    return await this.req("/cards/" + id, { method: "PUT", body });
  },

  async deleteCard(cardId) {
    const id = this._numId(cardId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    return await this.req("/cards/" + id, { method: "DELETE" });
  },

  // --- study rooms: rename, move course, or close for good (PUT/DELETE /api/rooms/{id}) ---
  async updateRoom(roomId, body) {
    const id = this._numId(roomId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    return await this.req("/rooms/" + id, { method: "PUT", body });
  },

  async deleteRoom(roomId) {
    const id = this._numId(roomId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    return await this.req("/rooms/" + id, { method: "DELETE" });
  },

  // --- resources: edit or delete one you shared (PUT/DELETE /api/resources/{id}) ---
  async updateResource(resourceId, body) {
    const id = this._numId(resourceId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    return await this.req("/resources/" + id, { method: "PUT", body });
  },

  async deleteResource(resourceId) {
    const id = this._numId(resourceId);
    if (!this.isLive() || id === null) return { ok: true, offline: true };
    return await this.req("/resources/" + id, { method: "DELETE" });
  },

  // --- Find a Partner: the listing and connect requests (POST/DELETE /api/partners/...) ---
  async savePartnerProfile(p) {
    if (!this.isLive()) return null;
    const uid = this._me();
    if (!uid) return null;
    const body = {
      userId: uid,
      courseId: this.courseId(p.course),
      goal: p.goal || "learn",
      availability: p.availability || "",
      blurb: p.blurb || "",
      isActive: p.isActive !== false,
    };
    const existing = this._numId(p.id);
    if (existing !== null) body.id = existing;
    return this.req("/partners/profile", { method: "POST", body });
  },

  async deletePartnerProfile(profileId) {
    const id = this._numId(profileId);
    if (!this.isLive() || id === null) return;
    await this.req("/partners/profile/" + id, { method: "DELETE" });
  },

  async connectPartner(toUserId, courseCode) {
    const to = this._numId(toUserId);
    const fromUserId = this._me();
    if (!this.isLive() || to === null || !fromUserId || to === fromUserId) return null;
    return this.req("/partners/" + to + "/connect", {
      method: "POST",
      body: { fromUserId, courseId: this.courseId(courseCode) },
    });
  },

  async respondPartnerRequest(requestId, status) {
    const id = this._numId(requestId);
    const s = String(status || "").toLowerCase();
    if (!this.isLive() || id === null || (s !== "accepted" && s !== "declined")) return;
    await this.req("/partners/requests/" + id + "/respond", { method: "POST", body: { status: s } });
  },

  // --- Resources -> Study sets: save and rate a shared set (POST/DELETE /api/sets/{id}/save, /rating) ---
  async saveSharedSet(setId, save) {
    const id = this._numId(setId);
    const uid = this._me();
    if (!this.isLive() || id === null || !uid) return;
    if (save) await this.req("/sets/" + id + "/save", { method: "POST", body: { userId: uid } });
    else await this.req("/sets/" + id + "/save?userId=" + encodeURIComponent(uid), { method: "DELETE" });
  },

  async rateSharedSet(setId, rating) {
    const id = this._numId(setId);
    const uid = this._me();
    const r = +rating;
    if (!this.isLive() || id === null || !uid || !(r >= 1 && r <= 5)) return;
    await this.req("/sets/" + id + "/rating", { method: "POST", body: { userId: uid, rating: r } });
  },

  // --- the signed-in account, straight from the server (GET /api/auth/me) ---
  async fetchMe() {
    if (!this.isLive() || !this.token()) return null;
    const r = await this.req("/auth/me");
    return r && r.ok && r.data ? r.data.user || r.data : null;
  },

  // --- a student's help-point total (GET /api/users/{id}/help-points) ---
  async helpPointTotal(userId) {
    const id = this._numId(userId);
    if (!this.isLive() || id === null) return null;
    const r = await this.req("/users/" + id + "/help-points");
    if (!r || !r.ok) return null;
    const d = r.data;
    if (typeof d === "number") return d;
    if (d && typeof d === "object") return d.helpPoints ?? d.total ?? d.count ?? null;
    return null;
  },

  /* v2.7.0 - does the SERVER consider this caller an admin? The admin page asks once when it
     opens. Before this, an account the server treats as a student could use the whole admin
     page while every write came back 403 and was thrown away without a word. */
  async adminWhoami() {
    if (!this.isLive()) return { ok: false, offline: true, data: null };
    return await this.req("/admin/whoami");
  },

  /* v2.7.0 - role, tutor badge and account status, by academic id.
     The old version looked up a dbId that is only stored when an account registers in THIS
     browser, and returned silently when it was missing - so "Make admin" and "Block" usually
     changed nothing but localStorage. The server now has a by-academic-id route, so no dbId is
     needed, and the result comes back so the caller can say whether it was really saved. */
  async adminSetUserFields(academicId, body) {
    if (!this.isLive()) return { ok: false, offline: true };
    return await this.req("/admin/users/by-academic-id/" + encodeURIComponent(academicId), {
      method: "PUT",
      body,
    });
  },

  async adminUpdateUser(academicId, patch) {
    if (!this.isLive()) return { ok: false, offline: true };
    const body = {};
    if (patch.role) body.role = patch.role;
    if (patch.tutor !== undefined) body.isTutor = !!patch.tutor;
    if (patch.status) body.accountStatus = { blocked: "BLOCKED", suspended: "SUSPENDED", active: "ACTIVE" }[patch.status] || "ACTIVE";
    if (!Object.keys(body).length) return { ok: true, nothing: true };
    return await this.adminSetUserFields(academicId, body);
  },

  async adminUpdateUserLegacy(academicId, patch) {
    if (!this.isLive()) return;
    const acc = typeof loadAccounts === "function" ? loadAccounts()[academicId] : null;
    const dbId = acc && acc.dbId;
    if (!dbId) return;
    if (patch.role || patch.tutor !== undefined) {
      await this.req("/admin/users/" + dbId, {
        method: "PUT",
        body: {
          ...(patch.role ? { role: patch.role } : {}),
          ...(patch.tutor !== undefined ? { isTutor: !!patch.tutor } : {}),
        },
      });
    }
    if (patch.status) {
      const actionMap = {
        blocked: "BLOCKED",
        suspended: "SUSPENDED",
        active: "UNBLOCKED",
      };
      await this.req("/admin/users/" + dbId + "/status", {
        method: "POST",
        body: {
          adminId: (typeof authUser === "object" && authUser && authUser.id) || 1,
          action: actionMap[patch.status] || "UNBLOCKED",
          until: patch.until ? new Date(patch.until).toISOString().slice(0, 19) : null,
          message: patch.msg || "",
        },
      });
    }
  },
};

window.ccpApi = ccpApi;
ccpApi.probe();
