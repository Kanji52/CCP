"use strict";
/* voice.js — v2.5.0+: Live microphone & real-time room voice audio.
   Streams crystal-clear 16 kHz PCM audio over STOMP WebSockets (/app/room/:id/signal -> /topic/room/:id/signal)
   with automatic HTTP fallback and WebRTC peer tracking so room members always hear each other clearly
   across Chrome, Incognito, and file:// or localhost origins. */
(function () {
  const DB_NAME = "ccp-voice",
    STORE = "chunks",
    SLICE = 1000, // ms of audio per stored piece
    DEV_KEY = "ccp.micDevice"; // the microphone they chose (this browser)
  const TAB_RAND = Math.random().toString(36).slice(2, 7);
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
    insecure: "The microphone needs a secure page (an https:// or localhost address).",
    other: "The microphone couldn’t start. Try again.",
  };
  const ERR_OF = { NotAllowedError: "blocked", SecurityError: "blocked", PermissionDeniedError: "blocked", NotFoundError: "none", OverconstrainedError: "none", DevicesNotFoundError: "none", NotReadableError: "busy", AbortError: "busy", TrackStartError: "busy", insecure: "insecure" };

  // what is going on now
  const S = { on: false, busy: false, room: null, stream: null, ac: null, an: null, proc: null, buf: null, rec: null, clip: "", sid: "", t0: 0, lvl: 0, raf: 0, err: "", errRoom: null };

  /* ---------- Live Voice Audio Playback Context (WebAudio Receiver) ---------- */
  let rxAc = null;
  const rxNextTime = {}; // peerId -> scheduled playback time in rxAc

  function ensureRxAudioContext() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!rxAc || rxAc.state === "closed") {
        rxAc = new AC();
      }
      if (rxAc.state === "suspended") {
        rxAc.resume().catch(() => {});
      }
      return rxAc;
    } catch (_) {
      return null;
    }
  }

  // Unlock & resume playback AudioContext on any user gesture so Chrome autoplay never blocks incoming room voice
  ["pointerdown", "pointerup", "keydown", "click", "touchstart"].forEach((evName) => {
    document.addEventListener(
      evName,
      () => {
        if (typeof state === "object" && state && state.section === "rooms") {
          ensureRxAudioContext();
        }
      },
      { passive: true },
    );
  });

  function encodePcmBase64(float32Arr, inSampleRate, targetRate = 16000) {
    const ratio = Math.max(1, Math.round(inSampleRate / targetRate));
    const outLen = Math.floor(float32Arr.length / ratio);
    if (!outLen) return null;
    const int16 = new Int16Array(outLen);
    let sumSq = 0;
    const gain = 1.85; // clarity boost for quiet external/plugged-in mics
    for (let i = 0; i < outLen; i++) {
      // Average across decimation window for cleaner anti-aliased voice
      let acc = 0;
      const base = i * ratio;
      for (let k = 0; k < ratio; k++) acc += float32Arr[base + k] || 0;
      const raw = acc / ratio;
      sumSq += raw * raw;
      const boosted = Math.max(-1, Math.min(1, raw * gain));
      int16[i] = boosted < 0 ? boosted * 0x8000 : boosted * 0x7fff;
    }
    const rms = Math.sqrt(sumSq / outLen);
    if (rms < 0.0004) return null; // very low silence gate so quiet speech is never cut off
    const bytes = new Uint8Array(int16.buffer);
    let bin = "";
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return { b64: btoa(bin), sr: Math.round(inSampleRate / ratio) };
  }

  function playPcmBase64(fromPeer, b64, sampleRate = 16000) {
    const ac = ensureRxAudioContext();
    if (!ac || !b64) return;
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const int16 = new Int16Array(bytes.buffer);
      if (!int16.length) return;
      const audioBuf = ac.createBuffer(1, int16.length, sampleRate || 16000);
      const ch = audioBuf.getChannelData(0);
      for (let i = 0; i < int16.length; i++) {
        ch[i] = int16[i] / 32768;
      }
      const src = ac.createBufferSource();
      src.buffer = audioBuf;
      src.connect(ac.destination);
      const now = ac.currentTime;
      let startAt = rxNextTime[fromPeer] || 0;
      if (startAt < now || startAt > now + 0.5) {
        startAt = now + 0.03; // low-latency jitter buffer
      }
      src.start(startAt);
      rxNextTime[fromPeer] = startAt + audioBuf.duration;
    } catch (_) {}
  }

  /* ---------- Peer tracking & WebRTC signaling ---------- */
  const PEERS = {}; // peerKey -> { pc, audio, pendingCandidates, makingOffer }
  const ICE_CFG = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
  const myUid = () => (typeof authUser === "object" && authUser && authUser.id) || 0;
  const myPeerId = () => "p" + (myUid() || "0");
  const myTabId = () => myPeerId() + "_" + TAB_RAND;

  function sendSignal(roomId, type, payload, targetPeerId = null) {
    if (!roomId || !window.ccpApi || !ccpApi.isLive()) return;
    const msg = {
      type,
      senderId: myUid() || 1,
      targetUserId: null,
      payload: { ...payload, fromPeer: myPeerId(), fromTab: myTabId(), toPeer: targetPeerId, ts: Date.now() },
    };
    const sent = ccpApi.sendWs("/app/room/" + roomId + "/signal", msg);
    if (!sent) {
      if (type === "voice-pcm") {
        // Fallback HTTP voice relay if STOMP WS is still handshaking
        ccpApi.req("/site/roomVoice_" + encodeURIComponent(roomId), { method: "PUT", body: msg });
      } else {
        ccpApi.req("/site/roomSig_" + encodeURIComponent(roomId), { method: "PUT", body: msg });
      }
    }
  }

  function closePeer(peerId) {
    const p = PEERS[peerId];
    if (!p) return;
    delete PEERS[peerId];
    delete rxNextTime[peerId];
    try {
      p.pc.close();
    } catch (_) {}
    if (p.audio) {
      try {
        p.audio.srcObject = null;
        p.audio.remove();
      } catch (_) {}
    }
  }

  function closeAllPeers() {
    Object.keys(PEERS).forEach(closePeer);
  }

  function getOrCreatePeerEntry(roomId, remotePeerId) {
    if (PEERS[remotePeerId]) return PEERS[remotePeerId];
    if (typeof RTCPeerConnection === "undefined") return null;
    const pc = new RTCPeerConnection(ICE_CFG);
    const audio = document.createElement("audio");
    // Muted because live audio is played reliably via WebAudio (playPcmBase64) without WebRTC glare/autoplay issues
    audio.muted = true;
    audio.style.display = "none";
    document.body.appendChild(audio);
    const entry = { pc, audio, pendingCandidates: [], makingOffer: false };
    PEERS[remotePeerId] = entry;

    if (S.on && S.stream && S.room === roomId) {
      S.stream.getTracks().forEach((track) => {
        try {
          pc.addTrack(track, S.stream);
        } catch (_) {}
      });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal(roomId, "candidate", { candidate: ev.candidate }, remotePeerId);
      }
    };

    pc.ontrack = (ev) => {
      const stream = (ev.streams && ev.streams[0]) || new MediaStream([ev.track]);
      if (audio.srcObject !== stream) {
        audio.srcObject = stream;
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        closePeer(remotePeerId);
      }
    };

    return entry;
  }

  async function flushCandidates(entry) {
    if (!entry || !entry.pc || !entry.pc.remoteDescription) return;
    while (entry.pendingCandidates.length) {
      const c = entry.pendingCandidates.shift();
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(c));
      } catch (_) {}
    }
  }

  async function offerToPeer(roomId, remotePeerId, forceRenegotiate = false) {
    const entry = getOrCreatePeerEntry(roomId, remotePeerId);
    if (!entry || !entry.pc) return;
    const pc = entry.pc;
    if (!forceRenegotiate && (pc.signalingState !== "stable" || pc.connectionState === "connected" || pc.connectionState === "connecting")) {
      return;
    }
    try {
      entry.makingOffer = true;
      if (S.on && S.stream && S.room === roomId) {
        const senders = pc.getSenders();
        S.stream.getTracks().forEach((track) => {
          if (!senders.some((s) => s.track === track)) {
            try {
              pc.addTrack(track, S.stream);
            } catch (_) {}
          }
        });
      }
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      if (pc.signalingState !== "stable") return;
      await pc.setLocalDescription(offer);
      sendSignal(roomId, "offer", { sdp: pc.localDescription }, remotePeerId);
    } catch (_) {
    } finally {
      entry.makingOffer = false;
    }
  }

  let lastPlayedChunkTs = 0;

  async function onSignal(room, sig) {
    if (!room || !sig || !sig.payload) return;
    const p = sig.payload;
    const fromTab = p.fromTab || "";
    const fromPeer = p.fromPeer || (p.uid ? "p" + p.uid : null);
    // Ignore our own tab's echo
    if (fromTab ? fromTab === myTabId() : (!fromPeer || fromPeer === myPeerId())) return;
    if (p.toPeer && p.toPeer !== myPeerId()) return;

    // 1. Live STOMP / HTTP audio chunk: ALWAYS play immediately via WebAudio!
    if (sig.type === "voice-pcm" && p.d) {
      if (p.ts && p.ts === lastPlayedChunkTs) return;
      if (p.ts) lastPlayedChunkTs = p.ts;
      if (fromPeer && !PEERS[fromPeer]) {
        getOrCreatePeerEntry(room.id, fromPeer);
      }
      playPcmBase64(fromTab || fromPeer || "peer", p.d, p.sr || 16000);
      return;
    }

    if (sig.type === "join-voice") {
      if (fromPeer) getOrCreatePeerEntry(room.id, fromPeer);
      if (S.on && S.room === room.id && fromPeer) {
        offerToPeer(room.id, fromPeer, true);
      }
      return;
    }

    if (sig.type === "presence") {
      if (p.leaving) {
        if (fromPeer) closePeer(fromPeer);
        return;
      }
      if (S.on && S.room === room.id && fromPeer && !PEERS[fromPeer]) {
        offerToPeer(room.id, fromPeer, false);
      }
      return;
    }

    if (sig.type === "offer" && p.sdp && fromPeer) {
      const entry = getOrCreatePeerEntry(room.id, fromPeer);
      if (!entry || !entry.pc) return;
      const pc = entry.pc;
      const polite = myPeerId() < fromPeer;
      const offerCollision = entry.makingOffer || pc.signalingState !== "stable";
      if (offerCollision) {
        if (!polite) return;
        try {
          await pc.setLocalDescription({ type: "rollback" });
        } catch (_) {}
      }
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
        await flushCandidates(entry);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal(room.id, "answer", { sdp: pc.localDescription }, fromPeer);
      } catch (_) {}
    } else if (sig.type === "answer" && p.sdp && fromPeer) {
      const entry = PEERS[fromPeer];
      if (!entry || !entry.pc) return;
      try {
        if (entry.pc.signalingState === "have-local-offer") {
          await entry.pc.setRemoteDescription(new RTCSessionDescription(p.sdp));
          await flushCandidates(entry);
        }
      } catch (_) {}
    } else if (sig.type === "candidate" && p.candidate && fromPeer) {
      const entry = getOrCreatePeerEntry(room.id, fromPeer);
      if (!entry || !entry.pc) return;
      if (entry.pc.remoteDescription && entry.pc.remoteDescription.type) {
        try {
          await entry.pc.addIceCandidate(new RTCIceCandidate(p.candidate));
        } catch (_) {}
      } else {
        entry.pendingCandidates.push(p.candidate);
      }
    }
  }

  function broadcastMicJoin(roomId) {
    if (!window.ccpApi || !ccpApi.isLive()) return;
    ccpApi.updateRoomPresence(roomId, true, false);
    sendSignal(roomId, "join-voice", { mic: true });
    const pres = ccpApi.roomLiveState[String(roomId)] || {};
    Object.values(pres).forEach((peer) => {
      if (peer && peer.uid && peer.uid !== myUid()) {
        const pid = peer.peerId || ("p" + peer.uid);
        offerToPeer(roomId, pid, true);
      }
    });
  }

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
  // echoCancellation: false prevents Windows/Chrome from muting your mic when testing 2 tabs on the same PC!
  const gum = (dev) =>
    navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: dev ? { exact: dev } : undefined,
        echoCancellation: false,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  async function start(room) {
    if (S.busy || !room) return;
    ensureRxAudioContext();
    if (window.ccpApi && ccpApi.isLive()) ccpApi.ensureWs();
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
    if (!inRoom(room.id)) {
      stream.getTracks().forEach((t) => t.stop());
      S.room = null;
      return paint();
    }
    Object.assign(S, { on: true, stream, room: room.id, err: "", lvl: 0 });
    const track = stream.getAudioTracks()[0];
    if (track) {
      track.addEventListener("ended", () => S.stream === stream && off("unplugged"));
      if (track.label) {
        toast("Mic on · " + esc(track.label), "info");
      }
    }
    meter(room.id);
    record(room);
    broadcastMicJoin(room.id);
    paint();
  }
  function fail(room, name) {
    const msg = ERR[ERR_OF[name] || "other"];
    Object.assign(S, { busy: false, on: false, room: null, err: msg, errRoom: room ? room.id : null });
    paint();
    toast(esc(msg), "error");
  }
  function off(why) {
    if (!S.on && !S.busy) return;
    const room = roomById(S.room);
    if (S.rec) {
      try {
        if (S.rec.state !== "inactive") S.rec.stop();
      } catch (_) {}
    }
    if (S.clip && S.sid && room && window.ccpRec) ccpRec.mic(room, false, S.clip, Date.now() - S.t0);
    if (S.proc) {
      try {
        S.proc.onaudioprocess = null;
        S.proc.disconnect();
      } catch (_) {}
    }
    if (S.stream) S.stream.getTracks().forEach((t) => t.stop());
    if (S.ac) S.ac.close().catch(() => {});
    cancelAnimationFrame(S.raf);
    const prevRoomId = S.room;
    Object.assign(S, { on: false, busy: false, room: null, stream: null, ac: null, an: null, proc: null, buf: null, rec: null, clip: "", sid: "", lvl: 0 });
    if (prevRoomId && window.ccpApi && ccpApi.isLive()) {
      ccpApi.updateRoomPresence(prevRoomId, false, why === "left" || why === "closed" || why === "end");
    }
    if (why === "left" || why === "closed" || why === "end") {
      closeAllPeers();
    }
    paint();
    if (why === "unplugged") toast("Your microphone was disconnected, so your mic is off", "info");
  }

  // the live level + live STOMP PCM audio relay
  function meter(roomId) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      S.ac = new AC();
      S.an = S.ac.createAnalyser();
      S.an.fftSize = 512;
      const src = S.ac.createMediaStreamSource(S.stream);
      src.connect(S.an);
      S.buf = new Float32Array(S.an.fftSize);
      if (S.ac.state === "suspended") S.ac.resume().catch(() => {});

      // Attach ScriptProcessorNode to stream live 16 kHz audio over STOMP to room peers
      if (S.ac.createScriptProcessor) {
        const proc = S.ac.createScriptProcessor(4096, 1, 1);
        const zeroGain = S.ac.createGain();
        zeroGain.gain.value = 0;
        src.connect(proc);
        proc.connect(zeroGain);
        zeroGain.connect(S.ac.destination);
        proc.onaudioprocess = (ev) => {
          if (!S.on || S.room !== roomId || !window.ccpApi || !ccpApi.isLive()) return;
          const input = ev.inputBuffer.getChannelData(0);
          const encoded = encodePcmBase64(input, S.ac.sampleRate || 48000, 16000);
          if (encoded && encoded.b64) {
            sendSignal(roomId, "voice-pcm", { d: encoded.b64, sr: encoded.sr });
          }
        };
        S.proc = proc;
      }
    } catch (_) {
      S.ac = S.an = S.proc = null;
    }
    let last = 0;
    const tick = (now) => {
      if (!S.on) return;
      S.raf = requestAnimationFrame(tick);
      if (now - last < 66) return;
      last = now;
      if (!inRoom(S.room)) return off("left");
      let v = 0;
      if (S.an) {
        S.an.getFloatTimeDomainData(S.buf);
        let sum = 0;
        for (let i = 0; i < S.buf.length; i++) sum += S.buf[i] * S.buf[i];
        v = Math.min(1, Math.sqrt(sum / S.buf.length) * 5);
      }
      S.lvl = Math.max(v, S.lvl * 0.8);
      paintLevel();
    };
    S.raf = requestAnimationFrame(tick);
  }

  function record(room) {
    S.clip = "v" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    S.t0 = Date.now();
    S.sid = window.ccpRec ? ccpRec.mic(room, true, S.clip) || "" : "";
    S.rec = null;
    if (!S.sid || typeof MediaRecorder === "undefined") return;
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
    return S.err && S.errRoom === room.id ? esc(S.err) : "";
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
  function pres(room, m) {
    const me = m === "You",
      on = me ? (S.on && S.room === room.id) : !!(window.ccpApi && ccpApi.isLive() && ccpApi.isMemberMicOn(room.id, m));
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
    if (S.on) off("switch");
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
    onSignal,
    peers: () => Object.keys(PEERS),
    room(r) {
      ensureRxAudioContext();
      if (window.ccpApi && ccpApi.isLive()) ccpApi.ensureWs();
      if (S.err && r && S.errRoom !== r.id) S.err = "";
    },
    state: () => ({ on: S.on, busy: S.busy, room: S.room, lvl: S.lvl, err: S.err, clip: S.clip, sid: S.sid, recording: !!S.rec }),
    SLICE,
  };
})();
