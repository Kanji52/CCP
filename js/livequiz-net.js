"use strict";
/* =====================================================================================================
   livequiz-net.js (v2.6.0) — how the devices in one Live Quiz game talk to each other.

   Three paths, used together, so the game works wherever it is opened:
   1. The relay (worker/live-quiz-relay.js on the CCP site), one room per game code over a WebSocket.
      This is what lets classmates' phones play the same game.
   2. BroadcastChannel: other windows of the same browser on this computer (instant, no server).
   3. localStorage: a copy of the room, for a window opened later on the same computer.

   The game is a small shared store of keys. Each device writes only its own keys (j:<id> when it
   joins, p:<id> for its answers); the host writes the game keys (meta, plan, clock, board, res:<n>,
   eff:<n>, feed). Every value has a revision r, and the newer revision always wins.

   LQNet.now() is the shared clock (the relay's time when it is reachable), so every screen shows the
   same question at the same moment. Later, Feras's real-time channel can replace path 1 without the
   game code changing: it only uses connect / put / get / keys / on / now.
   ===================================================================================================== */
const LQNet = (() => {
  const ID_KEY = "ccp.lqId"; // per window (sessionStorage), so two windows on one computer are two players
  const listeners = new Set();
  let room = null;
  let offset = 0; // relay clock minus this device's clock
  let bestRtt = Infinity;

  function myId() {
    let id = null;
    try {
      id = sessionStorage.getItem(ID_KEY);
    } catch (_) {}
    if (!id || !/^[A-Za-z0-9_-]{4,40}$/.test(id)) {
      id = "p" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-5);
      try {
        sessionStorage.setItem(ID_KEY, id);
      } catch (_) {}
    }
    return id;
  }

  const now = () => Date.now() + offset;
  const cleanCode = (c) => String(c || "").replace(/\s+/g, "").toUpperCase();
  const lsKey = (code) => "ccp.lqRoom." + code;

  function relayUrl(code) {
    if (location.protocol !== "https:" && location.protocol !== "http:") return null; // opened as a file
    let base = null;
    try {
      base = localStorage.getItem("ccp.lqRelay"); // optional override, e.g. wss://my-relay.example
    } catch (_) {}
    if (!base) base = (location.protocol === "https:" ? "wss://" : "ws://") + location.host;
    return base.replace(/\/+$/, "") + "/lq-relay/" + encodeURIComponent(code);
  }

  function emit(k, v, src) {
    listeners.forEach((fn) => {
      try {
        fn(k, v, src);
      } catch (e) {
        console.error("LQNet listener", e);
      }
    });
  }

  // apply one value if it is newer than what we have
  function apply(k, v, r, src) {
    if (!room) return false;
    const cur = room.store.get(k);
    if (cur && cur.r > r) return false;
    if (cur && cur.r === r && JSON.stringify(cur.v) === JSON.stringify(v)) return false;
    room.store.set(k, { v, r });
    saveLocal();
    emit(k, v, src);
    return true;
  }

  let saveTimer = null;
  function saveLocal() {
    if (!room || saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      if (!room) return;
      try {
        const obj = {};
        room.store.forEach((val, key) => (obj[key] = val));
        localStorage.setItem(lsKey(room.code), JSON.stringify({ at: Date.now(), d: obj }));
      } catch (_) {
        /* storage full or blocked: the relay still has everything */
      }
    }, 120);
  }

  function loadLocal(code) {
    try {
      const raw = JSON.parse(localStorage.getItem(lsKey(code)) || "null");
      if (raw && raw.d && Date.now() - (raw.at || 0) < 6 * 3600 * 1000) return raw.d;
    } catch (_) {}
    return null;
  }

  function sendWs(msg) {
    const ws = room && room.ws;
    if (ws && ws.readyState === 1) {
      try {
        ws.send(JSON.stringify(msg));
        return true;
      } catch (_) {}
    }
    return false;
  }

  function ping() {
    sendWs({ t: "ping", c: Date.now() });
  }

  // Does this site have the relay? (A copy opened from a laptop's own server or as a file does not.)
  let relayKnown = null; // null = not checked yet, true / false
  async function hasRelay() {
    if (relayKnown !== null) return relayKnown;
    const url = relayUrl("HEALTH");
    if (!url || typeof WebSocket === "undefined" || typeof fetch !== "function") return (relayKnown = false);
    const health = url.replace(/^ws/, "http").replace(/\/lq-relay\/HEALTH$/, "/lq-relay/health");
    try {
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      const t = setTimeout(() => ctl && ctl.abort(), 4000);
      const res = await fetch(health, { cache: "no-store", signal: ctl ? ctl.signal : undefined });
      clearTimeout(t);
      const j = res.ok ? await res.json().catch(() => null) : null;
      relayKnown = !!(j && j.relay === "ccp-live-quiz");
    } catch (_) {
      // a network blip on a phone: try again next time instead of deciding "no relay" forever
      return false;
    }
    return relayKnown;
  }

  async function openWs() {
    if (!room || room.closed) return;
    const r0 = room;
    if (!(await hasRelay())) {
      if (room !== r0) return;
      if (relayKnown === false) {
        r0.relay = "none"; // this computer only: other windows of this browser still play together
        emit("$status", "none", "net");
        return;
      }
      // could not tell (offline for a moment): look again shortly
      r0.relay = "retry";
      clearTimeout(r0.retryTimer);
      r0.retryTimer = setTimeout(openWs, 2500);
      return;
    }
    if (room !== r0 || r0.closed) return;
    const url = relayUrl(room.code);
    let ws;
    try {
      ws = new WebSocket(url);
    } catch (_) {
      room.relay = "retry";
      clearTimeout(room.retryTimer);
      room.retryTimer = setTimeout(openWs, 2000);
      return;
    }
    room.ws = ws;
    room.relay = "connecting";
    const r = room;
    ws.onopen = () => {
      if (room !== r) return ws.close();
      r.relay = "open";
      r.tries = 0;
      ws.send(JSON.stringify({ t: "hello", id: myId() }));
      // line the clocks up: a few quick pings now, then one every 15 s
      [0, 250, 600, 1200].forEach((d) => setTimeout(ping, d));
      clearInterval(r.pingTimer);
      r.pingTimer = setInterval(ping, 15000);
      // what we wrote while the relay was out of reach (or before it answered)
      r.outbox.forEach((m) => sendWs(m));
      r.outbox.clear();
      emit("$status", "open", "net");
    };
    ws.onmessage = (ev) => {
      if (room !== r) return;
      let m;
      try {
        m = JSON.parse(ev.data);
      } catch (_) {
        return;
      }
      if (m.t === "pong" && typeof m.c === "number" && typeof m.now === "number") {
        const t = Date.now(),
          rtt = t - m.c;
        if (rtt >= 0 && rtt <= bestRtt + 40) {
          // the quickest round trips give the most accurate clock
          bestRtt = Math.min(bestRtt, rtt);
          offset = m.now - (m.c + rtt / 2);
        }
        return;
      }
      if (m.t === "snap" && m.d && typeof m.d === "object") {
        if (typeof m.now === "number" && bestRtt === Infinity) offset = m.now - Date.now();
        Object.entries(m.d).forEach(([k, row]) => row && apply(k, row.v, +row.r || 0, "relay"));
        r.gotSnap = true;
        emit("$snap", true, "relay");
        // the relay may have been reset or missed our last writes: send ours again (older ones are ignored)
        r.store.forEach((row, k) => {
          if (r.mine.has(k)) sendWs({ t: "put", k, v: row.v, r: row.r });
        });
        return;
      }
      if (m.t === "put" && typeof m.k === "string") {
        apply(m.k, m.v, +m.r || 0, "relay");
        return;
      }
    };
    ws.onclose = () => {
      if (room !== r) return;
      clearInterval(r.pingTimer);
      r.ws = null;
      if (r.closed) return;
      // the site has a relay, so keep trying (a phone that locked its screen, a Wi-Fi blip)
      r.relay = "retry";
      emit("$status", "retry", "net");
      const wait = Math.min(8000, 600 * Math.pow(1.6, r.tries++));
      clearTimeout(r.retryTimer);
      r.retryTimer = setTimeout(openWs, wait);
    };
  }

  // a phone coming back from a locked screen: reconnect at once instead of waiting for the backoff
  if (typeof document !== "undefined") {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && room && !room.closed && room.relay === "retry") {
        clearTimeout(room.retryTimer);
        room.tries = 0;
        openWs();
      }
    });
  }

  function connect(code) {
    code = cleanCode(code);
    if (!code) return null;
    if (room && room.code === code && !room.closed) return room;
    close();
    room = {
      code,
      store: new Map(),
      mine: new Set(), // keys this device wrote (sent again after a reconnect)
      outbox: new Map(),
      ws: null,
      bc: null,
      relay: "connecting",
      tries: 0,
      closed: false,
      everOpen: false,
      gotSnap: false,
    };
    const local = loadLocal(code);
    if (local) Object.entries(local).forEach(([k, row]) => row && room.store.set(k, { v: row.v, r: +row.r || 0 }));
    try {
      room.bc = new BroadcastChannel("ccp-lq-" + code);
      const r = room;
      room.bc.onmessage = (ev) => {
        const m = ev.data;
        if (room !== r || !m) return;
        if (m.t === "put") apply(m.k, m.v, +m.r || 0, "window");
        if (m.t === "ask") r.bc.postMessage({ t: "all", d: Object.fromEntries(r.store) });
        if (m.t === "all" && m.d) Object.entries(m.d).forEach(([k, row]) => row && apply(k, row.v, +row.r || 0, "window"));
      };
      room.bc.postMessage({ t: "ask" });
    } catch (_) {
      room.bc = null;
    }
    openWs();
    return room;
  }

  function close() {
    if (!room) return;
    const r = room;
    room = null;
    r.closed = true;
    clearInterval(r.pingTimer);
    clearTimeout(r.retryTimer);
    try {
      r.ws && r.ws.close();
    } catch (_) {}
    try {
      r.bc && r.bc.close();
    } catch (_) {}
  }

  function put(k, v) {
    if (!room) return;
    const cur = room.store.get(k);
    const r = Math.max(now(), cur ? cur.r + 1 : 0);
    room.mine.add(k);
    apply(k, v, r, "me");
    try {
      room.bc && room.bc.postMessage({ t: "put", k, v, r });
    } catch (_) {}
    const msg = { t: "put", k, v, r };
    if (!sendWs(msg)) room.outbox.set(k, msg);
  }

  const get = (k) => (room && room.store.has(k) ? room.store.get(k).v : undefined);
  function keys(prefix) {
    const out = [];
    if (room) room.store.forEach((row, k) => k.startsWith(prefix) && out.push([k, row.v]));
    return out;
  }

  // Look at a room without staying in it (used before joining: does this game exist, is it open?)
  function peek(code, timeoutMs = 3500) {
    code = cleanCode(code);
    if (room && room.code === code && (room.gotSnap || room.store.size)) return Promise.resolve(Object.fromEntries([...room.store].map(([k, row]) => [k, row.v])));
    return new Promise((resolve) => {
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        try {
          ws && ws.close();
        } catch (_) {}
        try {
          bc && bc.close();
        } catch (_) {}
        resolve(val);
      };
      const local = loadLocal(code);
      const fromRows = (d) => {
        const o = {};
        Object.entries(d || {}).forEach(([k, row]) => row && (o[k] = row.v));
        return o;
      };
      let bc = null,
        ws = null;
      // another window on this computer may be hosting it
      try {
        bc = new BroadcastChannel("ccp-lq-" + code);
        bc.onmessage = (ev) => ev.data && ev.data.t === "all" && ev.data.d && Object.keys(ev.data.d).length && finish(fromRows(ev.data.d));
        bc.postMessage({ t: "ask" });
      } catch (_) {}
      const url = relayUrl(code);
      if (url && typeof WebSocket !== "undefined") {
        try {
          ws = new WebSocket(url);
          ws.onmessage = (ev) => {
            try {
              const m = JSON.parse(ev.data);
              if (m.t === "snap") {
                if (typeof m.now === "number" && bestRtt === Infinity) offset = m.now - Date.now();
                const o = fromRows(m.d);
                if (Object.keys(o).length) finish(o);
                else finish(local ? fromRows(local) : null);
              }
            } catch (_) {}
          };
          ws.onerror = () => setTimeout(() => finish(local ? fromRows(local) : null), 400);
        } catch (_) {}
      }
      setTimeout(() => finish(local ? fromRows(local) : null), timeoutMs);
    });
  }

  // Leave one value in another room without joining it (the host's "Play again" tells the players of
  // the game that just ended where the next one is).
  function postTo(code, k, v) {
    code = cleanCode(code);
    if (!code) return;
    const r = now();
    try {
      const bc = new BroadcastChannel("ccp-lq-" + code);
      bc.postMessage({ t: "put", k, v, r });
      setTimeout(() => bc.close(), 400);
    } catch (_) {}
    try {
      const raw = JSON.parse(localStorage.getItem(lsKey(code)) || "null");
      if (raw && raw.d) {
        raw.d[k] = { v, r };
        localStorage.setItem(lsKey(code), JSON.stringify(raw));
      }
    } catch (_) {}
    const url = relayUrl(code);
    if (url && relayKnown && typeof WebSocket !== "undefined") {
      try {
        const ws = new WebSocket(url);
        ws.onopen = () => {
          ws.send(JSON.stringify({ t: "hello", id: myId() }));
          ws.send(JSON.stringify({ t: "put", k, v, r }));
          setTimeout(() => ws.close(), 900);
        };
        ws.onerror = () => {};
      } catch (_) {}
    }
  }

  return {
    myId,
    now,
    connect,
    close,
    put,
    get,
    keys,
    peek,
    postTo,
    on: (fn) => listeners.add(fn),
    off: (fn) => listeners.delete(fn),
    code: () => (room ? room.code : null),
    // "open" = through the relay (phones), "none" = this computer only (windows), else still trying
    status: () => (room ? room.relay : "closed"),
  };
})();
