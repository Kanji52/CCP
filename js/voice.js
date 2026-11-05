"use strict";
/* voice.js — v2.5.0: the microphone in study rooms (and in the private 1-to-1 rooms Find a Partner opens).
   Real now: your own microphone (the browser asks first), on / off, a live level, choosing which microphone,
   and — because study rooms are recorded — your voice is kept with the room recording while your mic is on
   (in this browser: IndexedDB "ccp-voice", a piece of audio every second, so little is lost if the tab closes).
   The mic is always off when you join a room, and it turns off when you leave the room (another page, another
   room, the tab closes). Students are told that the voice is recorded in the Terms of Use, the Privacy Policy and the FAQ
   (update 3: nothing about it is shown inside rooms).
   TODO(backend, CS361): hearing each other — WebRTC (Web Real-Time Communication) audio between the people in a room,
   with the room server ([WS] /ws/rooms/:id) passing the offers, answers and ICE candidates. Each browser then uploads
   its own clips to the room recording (POST /api/rooms/:id/recordings/:sid/voice) instead of keeping them here. */
(function () {
  const DB_NAME = "ccp-voice",
    STORE = "chunks",
    SLICE = 1000, // ms of audio per stored piece
    DEV_KEY = "ccp.micDevice"; // the microphone they chose (this browser)
  const IC = {
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0"/><path d="M12 17.5V21"/>',
    micOff: '<path d="M15 9.4V6a3 3 0 0 0-5.7-1.3"/><path d="M9 9v2a3 3 0 0 0 4.6 2.5"/><path d="M5.5 11a6.5 6.5 0 0 0 10.6 5"/><path d="M18.5 11c0 .8-.1 1.5-.4 2.2"/><path d="M12 17.5V21"/><path d="M4 4l16 16"/>',
    down: '<path d="M7 10l5 5 5-5"/>',
    check: '<path d="M5 12.5l4.2 4.2L19 7"/>',
  };
  const ic = (n, w = 18) => `<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${IC[n]}</svg>`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const ERR = {
    blocked: "Your browser blocked the microphone. Allow it from the icon next to the web address, then try again.",
    none: "No microphone was found. Plug one in, or check your device’s sound settings.",
    busy: "Your microphone is busy in another app. Close it there, then try again.",
    insecure: "The microphone needs a secure page (an https:// address).",
    other: "The microphone couldn’t start. Try again.",
  };
  const ERR_OF = { NotAllowedError: "blocked", SecurityError: "blocked", PermissionDeniedError: "blocked", NotFoundError: "none", OverconstrainedError: "none", DevicesNotFoundError: "none", NotReadableError: "busy", AbortError: "busy", TrackStartError: "busy", insecure: "insecure" };

  // what is going on now
  const S = { on: false, busy: false, room: null, stream: null, ac: null, an: null, buf: null, rec: null, clip: "", sid: "", t0: 0, lvl: 0, raf: 0, err: "", errRoom: null };

  const roomById = (id) => (typeof ROOMS !== "undefined" ? ROOMS.find((r) => r.id === id) : null) || null;
  const inRoom = (id) => typeof state !== "undefined" && state.section === "rooms" && state.params && state.params.room === id;
  const curRoom = () => (typeof state !== "undefined" && state.section === "rooms" && state.params ? roomById(state.params.room) : null);
  const savedDev = () => {
    try {
      return localStorage.getItem(DEV_KEY) || "";
    } catch (_) {
      return "";
    }
  };
  /* ---------- storage: the voice clips (IndexedDB) ---------- */
  let dbP = null;
  function openDb(version) {
    return new Promise((res, rej) => {
      const q = version ? indexedDB.open(DB_NAME, version) : indexedDB.open(DB_NAME);
      q.onupgradeneeded = () => {
        if (q.result.objectStoreNames.contains(STORE)) return;
        const s = q.result.createObjectStore(STORE, { keyPath: "k" });
        s.createIndex("clip", "clip");
        s.createIndex("sid", "sid");
      };
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    });
  }
  function db() {
    if (dbP) return dbP;
    dbP = (async () => {
      if (!window.indexedDB) throw new Error("no IndexedDB");
      const d = await openDb(0);
      if (d.objectStoreNames.contains(STORE)) return d;
      // the database is there without its store (an older or broken copy): add the store with a new version
      const v = d.version + 1;
      d.close();
      return openDb(v);
    })().catch((e) => {
      dbP = null;
      throw e;
    });
    return dbP;
  }
  function put(row) {
    db()
      .then((d) => d.transaction(STORE, "readwrite").objectStore(STORE).put(row))
      .catch(() => {});
  }
  function rowsOf(sid) {
    return db()
      .then((d) => new Promise((res) => {
        const q = d.transaction(STORE).objectStore(STORE).index("sid").getAll(sid);
        q.onsuccess = () => res(q.result || []);
        q.onerror = () => res([]);
      }))
      .catch(() => []);
  }
  // a recording's voice clips: { clipId: { url, blob, secs, mime } } (the caller revokes the urls)
  async function clips(sid) {
    const by = {},
      out = {};
    (await rowsOf(sid)).forEach((r) => (by[r.clip] ||= []).push(r));
    Object.entries(by).forEach(([clip, list]) => {
      list.sort((a, b) => a.seq - b.seq);
      const blob = new Blob(list.map((x) => x.blob), { type: list[0].mime || "audio/webm" });
      out[clip] = { blob, url: URL.createObjectURL(blob), secs: (list.length * SLICE) / 1000, mime: list[0].mime };
    });
    return out;
  }
  // a recording was deleted (older than the admin's setting): its voice goes too
  function drop(sids) {
    if (!sids || !sids.length) return;
    db()
      .then((d) => {
        const tx = d.transaction(STORE, "readwrite"),
          store = tx.objectStore(STORE),
          ix = store.index("sid");
        sids.forEach((sid) => {
          const q = ix.openKeyCursor(IDBKeyRange.only(sid));
          q.onsuccess = () => {
            const c = q.result;
            if (!c) return;
            store.delete(c.primaryKey);
            c.continue();
          };
        });
      })
      .catch(() => {});
  }

  /* ---------- the microphone ---------- */
  const gum = (dev) => navigator.mediaDevices.getUserMedia({ audio: { deviceId: dev ? { exact: dev } : undefined, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  async function start(room) {
    if (S.busy || !room) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return fail(room, "insecure");
    Object.assign(S, { busy: true, err: "", room: room.id });
    paint();
    const want = savedDev();
    let stream = null,
      err = null;
    try {
      stream = await gum(want);
    } catch (e) {
      err = e;
      if (want && /NotFound|Overconstrained/.test(e && e.name)) {
        // the chosen microphone is gone: use the default one
        try {
          localStorage.removeItem(DEV_KEY);
        } catch (_) {}
        try {
          stream = await gum("");
          err = null;
        } catch (e2) {
          err = e2;
        }
      }
    }
    S.busy = false;
    if (!stream) return fail(room, err && err.name);
    // they left the room while the browser was asking
    if (!inRoom(room.id)) {
      stream.getTracks().forEach((t) => t.stop());
      S.room = null;
      return paint();
    }
    Object.assign(S, { on: true, stream, room: room.id, err: "", lvl: 0 });
    const track = stream.getAudioTracks()[0];
    if (track) track.addEventListener("ended", () => S.stream === stream && off("unplugged"));
    meter();
    record(room);
    paint();
  }
  function fail(room, name) {
    const msg = ERR[ERR_OF[name] || "other"];
    Object.assign(S, { busy: false, on: false, room: null, err: msg, errRoom: room ? room.id : null });
    paint();
    toast(esc(msg), "error");
  }
  // turn it off: the clip ends, the browser lets go of the microphone
  function off(why) {
    if (!S.on && !S.busy) return;
    const room = roomById(S.room);
    if (S.rec) {
      try {
        if (S.rec.state !== "inactive") S.rec.stop();
      } catch (_) {}
    }
    if (S.clip && S.sid && room && window.ccpRec) ccpRec.mic(room, false, S.clip, Date.now() - S.t0);
    if (S.stream) S.stream.getTracks().forEach((t) => t.stop());
    if (S.ac) S.ac.close().catch(() => {});
    cancelAnimationFrame(S.raf);
    Object.assign(S, { on: false, busy: false, room: null, stream: null, ac: null, an: null, buf: null, rec: null, clip: "", sid: "", lvl: 0 });
    paint();
    if (why === "unplugged") toast("Your microphone was disconnected, so your mic is off", "info");
  }
  // the live level: the bars on the button and the ring on your picture
  function meter() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      S.ac = new AC();
      S.an = S.ac.createAnalyser();
      S.an.fftSize = 512;
      S.ac.createMediaStreamSource(S.stream).connect(S.an);
      S.buf = new Float32Array(S.an.fftSize);
      if (S.ac.state === "suspended") S.ac.resume().catch(() => {});
    } catch (_) {
      S.ac = S.an = null;
    }
    let last = 0;
    const tick = (now) => {
      if (!S.on) return;
      S.raf = requestAnimationFrame(tick);
      if (now - last < 66) return; // about 15 times a second
      last = now;
      if (!inRoom(S.room)) return off("left"); // (also turned off by the recorder when leaving)
      let v = 0;
      if (S.an) {
        S.an.getFloatTimeDomainData(S.buf);
        let sum = 0;
        for (let i = 0; i < S.buf.length; i++) sum += S.buf[i] * S.buf[i];
        v = Math.min(1, Math.sqrt(sum / S.buf.length) * 5);
      }
      S.lvl = Math.max(v, S.lvl * 0.8); // rises at once, falls gently
      paintLevel();
    };
    S.raf = requestAnimationFrame(tick);
  }
  // your voice goes into the room recording (one clip from mic on to mic off)
  function record(room) {
    S.clip = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    S.t0 = Date.now();
    S.sid = window.ccpRec ? ccpRec.mic(room, true, S.clip) || "" : "";
    S.rec = null;
    if (!S.sid || typeof MediaRecorder === "undefined") return; // (not recorded, or this browser can't record)
    const type = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => {
      try {
        return MediaRecorder.isTypeSupported(t);
      } catch (_) {
        return false;
      }
    });
    try {
      const rec = new MediaRecorder(S.stream, type ? { mimeType: type, audioBitsPerSecond: 32000 } : undefined),
        clip = S.clip,
        sid = S.sid,
        t0 = S.t0,
        mime = rec.mimeType || type || "audio/webm";
      let seq = 0;
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size) put({ k: clip + ":" + String(seq).padStart(5, "0"), clip, sid, seq: seq++, t0, mime, blob: e.data });
      };
      rec.start(SLICE);
      S.rec = rec;
    } catch (_) {
      S.rec = null;
    }
  }

  /* ---------- on screen ---------- */
  function noteText(room) {
    return S.err && S.errRoom === room.id ? esc(S.err) : ""; // (only a problem shows here)
  }
  function html(room) {
    const on = S.on && S.room === room.id,
      busy = S.busy && S.room === room.id,
      err = !!S.err && S.errRoom === room.id;
    return `<div class="vc${on ? " is-on" : ""}${err ? " is-err" : ""}" id="vc" data-room="${room.id}">
      <div class="vc-ctl">
        <button type="button" class="vc-btn" id="vc-btn" aria-pressed="${on}" onclick="micToggle()" title="${on ? "Turn your mic off" : "Turn your mic on"}"${busy ? ' aria-busy="true"' : ""}>
          <span class="vc-ic">${ic(on ? "mic" : "micOff", 18)}</span><span class="vc-l">${busy ? "Starting…" : on ? "Mic on" : "Mic off"}</span><span class="vc-lvl" aria-hidden="true"><i></i><i></i><i></i></span>
        </button>
        <button type="button" class="vc-dev" id="vc-dev" aria-expanded="false" aria-controls="vc-menu" aria-label="Choose a microphone" title="Choose a microphone" onclick="micMenu()">${ic("down", 16)}</button>
      </div>
      <p class="vc-note" id="vc-note" role="status">${noteText(room)}</p>
    </div>`;
  }
  // the mic sign beside each person in the room (others: off until voice between people works — TODO(backend))
  function pres(room, m) {
    const me = m === "You",
      on = me && S.on && S.room === room.id;
    return `<span class="vc-pres${on ? " is-on" : ""}"${me ? ' id="vc-pres"' : ""} title="${on ? "Mic on" : "Mic off"}" aria-label="${on ? "Mic on" : "Mic off"}" role="img">${ic(on ? "mic" : "micOff", 15)}</span>`;
  }
  function paint() {
    const el = document.getElementById("vc"),
      room = el ? roomById(+el.dataset.room) : null;
    if (el && room) {
      const f = document.activeElement && document.activeElement.id;
      el.outerHTML = html(room);
      if (f === "vc-btn" || f === "vc-dev") document.getElementById(f)?.focus({ preventScroll: true });
    }
    const p = document.getElementById("vc-pres"),
      r = curRoom();
    if (p && r) p.outerHTML = pres(r, "You");
    paintLevel();
  }
  function paintLevel() {
    const l = S.on ? S.lvl : 0,
      b = document.getElementById("vc-btn"),
      av = document.getElementById("vc-av");
    if (b) b.style.setProperty("--lvl", l.toFixed(2));
    if (av) {
      av.style.setProperty("--lvl", l.toFixed(2));
      av.classList.toggle("is-talking", S.on && l > 0.08);
    }
  }

  /* ---------- choose a microphone ---------- */
  function closeMenu(focus) {
    const m = document.getElementById("vc-menu");
    if (!m) return;
    m.remove();
    const d = document.getElementById("vc-dev");
    if (d) {
      d.setAttribute("aria-expanded", "false");
      if (focus) d.focus({ preventScroll: true });
    }
  }
  async function menu() {
    if (document.getElementById("vc-menu")) return closeMenu(true);
    let list = [];
    try {
      list = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "audioinput");
    } catch (_) {}
    const box = document.getElementById("vc");
    if (!box) return;
    const named = list.filter((d) => d.label),
      track = S.stream && S.stream.getAudioTracks()[0],
      cur = (track && track.getSettings && track.getSettings().deviceId) || savedDev() || "default";
    const items = named.length
      ? named.map((d) => `<button type="button" class="vc-mi" role="menuitemradio" aria-checked="${d.deviceId === cur}" data-dev="${esc(d.deviceId)}" onclick="micPick(this.dataset.dev)"><span class="vc-mi-c">${d.deviceId === cur ? ic("check", 16) : ""}</span><span class="vc-mi-t">${esc(d.label)}</span></button>`).join("")
      : `<p class="vc-mi-x">${list.length ? "Turn your mic on once, and your microphones show here." : "No microphone was found."}</p>`;
    box.insertAdjacentHTML("beforeend", `<div class="vc-menu" id="vc-menu" role="menu" aria-label="Microphone"><p class="vc-mh">Microphone</p>${items}</div>`);
    document.getElementById("vc-dev")?.setAttribute("aria-expanded", "true");
    (document.querySelector('#vc-menu .vc-mi[aria-checked="true"]') || document.querySelector("#vc-menu .vc-mi"))?.focus({ preventScroll: true });
  }
  function pick(dev) {
    try {
      localStorage.setItem(DEV_KEY, dev || "");
    } catch (_) {}
    const label = (document.querySelector(`#vc-menu .vc-mi[data-dev="${CSS.escape(dev || "")}"] .vc-mi-t`) || {}).textContent || "that microphone";
    closeMenu(true);
    if (S.on) {
      const room = roomById(S.room);
      off("switch");
      start(room);
    }
    toast("Using " + esc(label), "info");
  }
  document.addEventListener("click", (e) => {
    if (document.getElementById("vc-menu") && !e.target.closest(".vc")) closeMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    const m = document.getElementById("vc-menu");
    if (!m) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeMenu(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const items = [...m.querySelectorAll(".vc-mi")],
        i = items.indexOf(document.activeElement);
      if (!items.length) return;
      e.preventDefault();
      items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
    }
  });

  /* ---------- the buttons (globals, so Student view can lock them) ---------- */
  window.micToggle = function () {
    const room = curRoom();
    if (!room || S.busy) return;
    if (S.on && S.room === room.id) return off("user");
    if (S.on) off("switch"); // (on in another room: can't happen, but just in case)
    start(room);
  };
  window.micMenu = () => menu();
  window.micPick = (dev) => pick(dev);

  window.ccpVoice = {
    html,
    pres,
    paint,
    clips,
    drop,
    off,
    // a room was drawn: an old error from another room goes away
    room(r) {
      if (S.err && r && S.errRoom !== r.id) S.err = "";
    },
    state: () => ({ on: S.on, busy: S.busy, room: S.room, lvl: S.lvl, err: S.err, clip: S.clip, sid: S.sid, recording: !!S.rec }),
    SLICE,
  };
})();
