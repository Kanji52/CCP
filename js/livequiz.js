"use strict";
/* ---- LIVE QUIZ (v2.5.0: Host Access Toggle + QR Code & Guest Name Join) ---- */

/* ---------- Pure-JS SVG QR Code Generator (Version 1-6, ECC Level L, Byte Mode — zero external network needed) ---------- */
const ccpQr = (() => {
  const CAP = [0, 17, 32, 53, 78, 106, 134];
  const EC_LEN = [0, 7, 10, 15, 20, 26, 18]; // V6-L has 2 blocks of (68 data, 18 ec) -> up to V5-L is 1 block (106 bytes)
  const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34]];

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (() => {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 256) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function rsMul(p, q) {
    const r = new Uint8Array(p.length + q.length - 1);
    for (let i = 0; i < p.length; i++) {
      if (!p[i]) continue;
      const li = LOG[p[i]];
      for (let j = 0; j < q.length; j++) {
        if (q[j]) r[i + j] ^= EXP[li + LOG[q[j]]];
      }
    }
    return r;
  }

  function rsGenPoly(deg) {
    let g = new Uint8Array([1]);
    for (let i = 0; i < deg; i++) g = rsMul(g, new Uint8Array([1, EXP[i]]));
    return g;
  }

  function rsEncode(data, ecLen) {
    const gen = rsGenPoly(ecLen);
    const msg = new Uint8Array(data.length + ecLen);
    msg.set(data, 0);
    for (let i = 0; i < data.length; i++) {
      const coef = msg[i];
      if (coef !== 0) {
        const lc = LOG[coef];
        for (let j = 0; j < gen.length; j++) {
          msg[i + j] ^= EXP[lc + LOG[gen[j]]];
        }
      }
    }
    return msg.slice(data.length);
  }

  function makeMatrix(text) {
    const bytes = new TextEncoder().encode(String(text || ""));
    let ver = 1;
    while (ver < 5 && bytes.length > CAP[ver]) ver++;
    // v2.6.0 bug fix: the old guard was `ver <= 5 ? bytes : bytes.slice(0, CAP[5])`, and the loop above
    // stops at ver = 5, so the condition was always true and nothing was ever clamped. A join URL over
    // CAP[5] = 106 bytes then wrote past the codeword buffer and produced a corrupt, unscannable
    // symbol. Today's URL is about 70 bytes, but a custom domain could cross that line.
    const dataBytes = bytes.length > CAP[ver] ? bytes.slice(0, CAP[ver]) : bytes;
    const totalDataCw = CAP[ver] + 2;
    const ecLen = EC_LEN[ver];

    const bits = [];
    const pushBits = (val, n) => {
      for (let i = n - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };
    pushBits(0b0100, 4);
    pushBits(dataBytes.length, 8);
    dataBytes.forEach((b) => pushBits(b, 8));
    for (let i = 0; i < 4 && bits.length < totalDataCw * 8; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const dataCw = new Uint8Array(totalDataCw);
    for (let i = 0; i < bits.length / 8; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
      dataCw[i] = b;
    }
    for (let i = bits.length / 8, p = 0; i < totalDataCw; i++, p ^= 1) {
      dataCw[i] = p ? 0x11 : 0xec;
    }

    const ecCw = rsEncode(dataCw, ecLen);
    const allCw = new Uint8Array(dataCw.length + ecCw.length);
    allCw.set(dataCw, 0);
    allCw.set(ecCw, dataCw.length);

    const size = ver * 4 + 17;
    const mod = Array.from({ length: size }, () => new Int8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, dark) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      mod[r][c] = dark ? 1 : 0;
      isFunc[r][c] = 1;
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const ok =
            dr >= 0 &&
            dr <= 6 &&
            dc >= 0 &&
            dc <= 6 &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFunc(r0 + dr, c0 + dc, ok);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    const al = ALIGN[ver];
    if (al.length) {
      for (const r of al) {
        for (const c of al) {
          if ((r === 6 && c === 6) || (r === 6 && c === size - 7) || (r === size - 7 && c === 6)) continue;
          for (let dr = -2; dr <= 2; dr++) {
            for (let dc = -2; dc <= 2; dc++) {
              setFunc(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
            }
          }
        }
      }
    }

    setFunc(4 * ver + 9, 8, true);
    for (let i = 0; i < 9; i++) {
      if (i !== 6) {
        isFunc[8][i] = 1;
        isFunc[i][8] = 1;
      }
    }
    for (let i = 0; i < 8; i++) {
      isFunc[8][size - 1 - i] = 1;
      isFunc[size - 1 - i][8] = 1;
    }

    let bitIdx = 0;
    const totalBits = allCw.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          const upward = ((right + 1) & 2) === 0;
          const r = upward ? size - 1 - vert : vert;
          if (!isFunc[r][c]) {
            let dark = false;
            if (bitIdx < totalBits) {
              dark = ((allCw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1) !== 0;
              bitIdx++;
            }
            if ((r + c) % 2 === 0) dark = !dark; // Mask 0
            mod[r][c] = dark ? 1 : 0;
          }
        }
      }
    }

    // Format info for ECC L (01) + Mask 0 (000) -> 0x77c4
    //
    // v2.6.0 bug fix: this block used to be transposed. setFunc takes (row, column), but these seven
    // lines were written with (column, row) — so every format module landed on its mirror image across
    // the diagonal. The symbol still LOOKED like a QR code (finders, timing and data were all correct),
    // but a scanner reads the error-correction level and mask number from exactly these cells, so it
    // could never decode the symbol and simply ignored it. That is why the lobby QR "did not work".
    // Verified with OpenCV's QR decoder: fails to decode before, decodes correctly after, for every
    // version 1-5.
    const fmt = 0x77c4;
    const fBits = (i) => ((fmt >>> i) & 1) !== 0;
    // First copy: bits 0-7 run down column 8, bits 8-14 run leftward along row 8.
    for (let i = 0; i <= 5; i++) setFunc(i, 8, fBits(i));
    setFunc(7, 8, fBits(6));
    setFunc(8, 8, fBits(7));
    setFunc(8, 7, fBits(8));
    for (let i = 9; i < 15; i++) setFunc(8, 14 - i, fBits(i));
    // Second copy: bits 0-7 along row 8 from the right edge, bits 8-14 down column 8 at the bottom.
    for (let i = 0; i < 8; i++) setFunc(8, size - 1 - i, fBits(i));
    for (let i = 8; i < 15; i++) setFunc(size - 15 + i, 8, fBits(i));

    return { size, mod };
  }

  function svg(text, px = 156) {
    const { size, mod } = makeMatrix(text);
    const pad = 3;
    const view = size + pad * 2;
    let path = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (mod[r][c]) path += `M${c + pad},${r + pad}h1v1h-1z`;
      }
    }
    return `<svg class="lq-qr-svg" viewBox="0 0 ${view} ${view}" width="${px}" height="${px}" shape-rendering="crispEdges" role="img" aria-label="QR code to join live quiz"><rect width="${view}" height="${view}" rx="2.5" fill="#ffffff"/><path d="${path}" fill="#121420"/></svg>`;
  }

  return { svg };
})();

function renderQuiz(v, opts = {}) {
  const q = state.params.q;
  if (!q) {
    clearLqPoll();
    clearLqAdvance();
    if (opts && opts.fromSync && v.querySelector(".lq-home")) {
      const setsWrap = v.querySelector(".lq-sets");
      if (setsWrap) {
        const nextHtml = lqSetsListHTML();
        if (setsWrap.innerHTML !== nextHtml) setsWrap.innerHTML = nextHtml;
        return;
      }
    }
    return renderQuizStart(v);
  }
  if (q.phase === "lobby") return renderLobby(v, opts);
  // v2.6.0: the game itself (and its final results) is the full-screen arena in js/livequiz-game.js
  if (q.phase === "play" || q.phase === "results") return lqgRender(v, q, opts);
}

function lqSetsListHTML() {
  const isGuest = !!(typeof authUser === "object" && authUser && authUser.guestQuizOnly);
  const uid = (typeof authUser === "object" && authUser && authUser.id) || null;
  const hostable = isGuest ? [] : SETS.filter((s) => !s.guestOnly && (!uid || !s.ownerId || s.ownerId === uid || s._saved));
  return hostable.length
    ? hostable
        .map(
          (s) => `<button class="lq-set" onclick="hostFromSet(${s.id})">
                <span class="set-swatch" style="background:${s.color}">${hmEsc(String(s.course || "").replace(/[^0-9]/g, "").slice(0, 3) || "SET")}</span>
                <span class="lq-set-t"><b>${hmEsc(s.title)}</b><small>${hmEsc(s.course)} \u00b7 ${s.cards.length} question${s.cards.length === 1 ? "" : "s"}</small></span>
                ${hmIcon("arrow", 18)}
              </button>`,
        )
        .join("")
    : `<p class="hm-p" style="margin:0">Create a study set first, then host it here. <button class="hm-link" onclick="go('sets')">Go to Study Sets ${hmIcon("arrow", 15)}</button></p>`;
}

function renderQuizStart(v) {
  v.innerHTML = `
  <div class="lq-home">
    ${typeof lqgResumeHTML === "function" ? lqgResumeHTML() : ""}
    <section class="hm-hero hm-hero-accent">
      <div class="hm-hero-txt">
        <h2>Turn any set into a live game ${hmIcon("bolt", 24)}</h2>
        <p>Host one of your sets and share the code or QR \u2014 classmates join from their phones and race to answer.</p>
      </div>
      <div class="hm-hero-ill">${HM_ART_HERO}</div>
    </section>

    <div class="hm-grid lq-grid">
      <section class="card hm-card">
        <div class="hm-h"><span class="hm-hi">${hmIcon("bolt", 22)}</span><h3>Host a quiz</h3></div>
        <p class="hm-p">Pick one of your sets to play live.</p>
        <div class="lq-sets">${lqSetsListHTML()}</div>
      </section>

      <section class="card hm-card hm-has-art hm-quiz">
        <div class="hm-card-txt">
          <div class="hm-h"><i class="hm-reddot"></i><h3>Join a quiz</h3></div>
          <p class="hm-p">Got a code or QR from a classmate? Enter the code to join their live game.</p>
          <div class="hm-join">
            <input id="join-code" placeholder="Enter quiz code (e.g. 402 517)" maxlength="7" autocomplete="off" aria-label="Quiz code" onkeydown="if(event.key==='Enter')joinGame()">
            <button class="btn btn-primary" onclick="joinGame()">Join quiz ${hmIcon("arrow")}</button>
          </div>
          <p class="hm-note">Hosts can make a quiz open to logged-in students only, or let anyone join by scanning the QR code and entering their name.</p>
        </div>${HM_ART_QUIZ}
      </section>
    </div>
  </div>`;
}

let lqPollHandle = null;
let lqAdvanceHandle = null;
function clearLqPoll() {
  if (lqPollHandle) {
    clearInterval(lqPollHandle);
    lqPollHandle = null;
  }
}
function clearLqAdvance() {
  if (lqAdvanceHandle) {
    clearTimeout(lqAdvanceHandle);
    lqAdvanceHandle = null;
  }
}
function lqMeName() {
  return (typeof authUser === "object" && authUser && authUser.name) || "You";
}
function lqHashSeed(val) {
  const str = String(val || "1");
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0) || 1;
}
function lqSeededShuffle(arr, seedNum) {
  const a = [...arr];
  let s = (Math.abs(+seedNum || 1) % 2147483647) || 1;
  for (let i = a.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function lqBuildOptions(set, card, seedNum) {
  const uniqueOthers = [];
  const seen = new Set([String(card.a || "").trim()]);
  (set.cards || []).forEach((c) => {
    const ans = String(c.a || "").trim();
    if (ans && !seen.has(ans)) {
      seen.add(ans);
      uniqueOthers.push(c.a);
    }
  });
  const distract = lqSeededShuffle(uniqueOthers, seedNum * 17 + 7).slice(0, 3);
  const fallbacks = ["\u2014", "N/A", "None of these", "All of the above"];
  let fi = 0;
  while (distract.length < 3 && fi < fallbacks.length) {
    if (!seen.has(fallbacks[fi])) {
      seen.add(fallbacks[fi]);
      distract.push(fallbacks[fi]);
    }
    fi++;
  }
  return lqSeededShuffle([card.a, ...distract], seedNum * 31 + 13);
}
function lqDedupeNames(list, existing = []) {
  const out = [];
  const seen = new Set();
  const add = (n) => {
    const clean = String(n || "").trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    out.push(clean);
  };
  // Keep existing order first so player badges never jump around on polls
  const incomingSet = new Set((list || []).map((x) => String(x || "").trim()).filter(Boolean));
  (existing || []).forEach((n) => {
    if (incomingSet.has(String(n || "").trim())) add(n);
  });
  (list || []).forEach(add);
  return out;
}

/* ---------- Access Mode ("account" vs "open" QR + Guest Name) & Cross-Session Meta Sync ---------- */
let quizAccess = "open"; // Default to "open" so the QR code and guest-name join work immediately in the lobby

function lqJoinUrl(code) {
  const clean = String(code || "").replace(/\s+/g, "").toUpperCase();
  const base = location.href.split("?")[0].split("#")[0];
  return `${base}?quiz=${encodeURIComponent(clean)}`;
}

/* v2.5.0: a QR code is only useful if another device can actually open the link it carries.
   The link is built from location.href, so when CCP is opened from a local file or from
   localhost the address only exists on the host's own machine: a classmate's phone scans the
   code, opens the link and gets nothing. That is indistinguishable from a broken QR code, so
   say it on screen instead of letting people guess. */
function lqJoinUrlReachable() {
  try {
    if (location.protocol === "file:") return false;
    return !/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[?::1\]?)$/i.test(location.hostname);
  } catch (_) {
    return true;
  }
}

async function saveQuizAccessMeta(code, access, setObj, sessionId, extra = {}) {
  const clean = String(code || "").replace(/\s+/g, "").toUpperCase();
  if (!clean) return null;
  let prev = null;
  try {
    const localMap = JSON.parse(localStorage.getItem("ccp.quizAccess") || "{}");
    prev = localMap[clean] || null;
  } catch (_) {}
  if (!prev && window.ccpApi && ccpApi.isLive()) {
    try {
      const r = await ccpApi.req("/site/quizAccess_" + encodeURIComponent(clean));
      if (r.ok && r.data && typeof r.data === "object" && r.data.code) prev = r.data;
    } catch (_) {}
  }
  const mergedPlayers = lqDedupeNames(
    [...((prev && prev.players) || []), ...(extra.players || [])],
    (prev && prev.players) || [],
  );
  const mergedScores = { ...((prev && prev.scores) || {}) };
  if (extra.scores && typeof extra.scores === "object") {
    Object.entries(extra.scores).forEach(([k, v]) => {
      mergedScores[k] = Math.max(mergedScores[k] || 0, +v || 0);
    });
  }
  const meta = {
    ...(prev || {}),
    code: clean,
    access: (access || (prev && prev.access)) === "open" ? "open" : "account",
    sessionId: sessionId || (prev && prev.sessionId) || null,
    setId: setObj ? setObj.id : (prev && prev.setId) || 1,
    setSnapshot: setObj ? lqSnapSet(setObj) : (prev && prev.setSnapshot) || null,
    status: extra.status || (prev && prev.status) || "lobby",
    cfg: extra.cfg || (prev && prev.cfg) || null,
    players: mergedPlayers,
    scores: mergedScores,
    updatedAt: Date.now(),
  };
  try {
    const localMap = JSON.parse(localStorage.getItem("ccp.quizAccess") || "{}");
    localMap[clean] = meta;
    localStorage.setItem("ccp.quizAccess", JSON.stringify(localMap));
  } catch (_) {}
  // v2.6.0: the host also puts the lobby record in the game's room (js/livequiz-net.js), so a phone
  // that scans the QR code finds the game even when Feras's server is not reachable from it
  if (typeof LQNet === "object" && lqgHostCode === clean) {
    LQNet.connect(clean);
    LQNet.put("meta", meta);
  }
  if (window.ccpApi && ccpApi.isLive()) {
    await ccpApi.req("/site/quizAccess_" + encodeURIComponent(clean), {
      method: "PUT",
      body: meta,
    });
  }
  return meta;
}

async function loadQuizAccessMeta(code) {
  const clean = String(code || "").replace(/\s+/g, "").toUpperCase();
  if (!clean) return null;
  let localMeta = null;
  try {
    const localMap = JSON.parse(localStorage.getItem("ccp.quizAccess") || "{}");
    localMeta = localMap[clean] || null;
  } catch (_) {}
  if (window.ccpApi && ccpApi.isLive()) {
    const r = await ccpApi.req("/site/quizAccess_" + encodeURIComponent(clean));
    if (r.ok && r.data && typeof r.data === "object" && r.data.code) {
      try {
        const localMap = JSON.parse(localStorage.getItem("ccp.quizAccess") || "{}");
        localMap[clean] = r.data;
        localStorage.setItem("ccp.quizAccess", JSON.stringify(localMap));
      } catch (_) {}
      return r.data;
    }
  }
  // v2.6.0: the game's room — a phone reaches the host's lobby record through the relay
  if (typeof LQNet === "object") {
    const room = await LQNet.peek(clean);
    if (room && room.meta && typeof room.meta === "object" && room.meta.code) return room.meta;
  }
  return localMeta;
}

async function setQuizAccess(mode) {
  quizAccess = mode === "open" ? "open" : "account";
  const q = state.params.q;
  if (q) {
    q.access = quizAccess;
    const s = lqSet(q.set);
    await saveQuizAccessMeta(q.code, quizAccess, s, q.sessionId, { players: q.players });
  }
  document.querySelectorAll(".lq-acc-btn").forEach((b) => b.classList.toggle("active", b.dataset.acc === quizAccess));
  const qrWrap = $("#lq-qr-wrap");
  if (qrWrap) qrWrap.hidden = false;
  const qrTitle = $("#lq-qr-title");
  if (qrTitle) {
    qrTitle.textContent = quizAccess === "open" ? "Scan to join with your name" : "Scan to join with your YIC account";
  }
  const qrDesc = $("#lq-qr-desc");
  if (qrDesc) {
    qrDesc.textContent =
      quizAccess === "open"
        ? "Colleagues scan this QR code on their phone or open the link, enter only their name, and join immediately."
        : "Logged-in YIC students scan this QR code on their phone or open the link to join immediately.";
  }
  const accNote = $("#lq-acc-note");
  if (accNote) {
    accNote.textContent =
      quizAccess === "open"
        ? "Anyone can scan the QR code or enter the code and type their name to join — no account needed."
        : "Only logged-in YIC students can join this quiz.";
  }
}

function copyQuizLink(code) {
  const url = lqJoinUrl(code);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(
      () => toast("Join link copied!"),
      () => toast(url, "info"),
    );
  } else {
    toast(url, "info");
  }
}

/* v2.6.0: tap the QR code to blow it up full screen.
   At 156 px in the lobby card the code is only scannable from arm's length, which is no use when the
   host has the lobby on a projector and the class is scanning from their seats. This overlay fills the
   screen with the same code, so it can be read from across the room, and shows the join code in large
   type underneath for anyone whose camera will not focus. */
function lqBigQr(code) {
  const clean = String(code || "").replace(/\s+/g, "").toUpperCase();
  if (!clean) return;
  lqCloseBigQr();
  const wrap = document.createElement("div");
  wrap.className = "lq-qrbig";
  wrap.id = "lq-qrbig";
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.setAttribute("aria-label", "Join QR code, enlarged");
  wrap.innerHTML = `
    <div class="lq-qrbig-in">
      <div class="lq-qrbig-code">${ccpQr.svg(lqJoinUrl(clean), 512)}</div>
      <div class="lq-qrbig-meta">
        <span class="lq-qrbig-label">Join code</span>
        <b class="lq-qrbig-pin">${hmEsc(clean)}</b>
      </div>
      <button type="button" class="lq-qrbig-x" aria-label="Close the enlarged QR code">Close</button>
      <p class="lq-qrbig-tip">Scan with a phone camera · tap anywhere or press Esc to close</p>
    </div>`;
  const shut = (e) => {
    // the code itself is not a close target: a stray tap while scanning should not dismiss it
    if (e && e.target.closest(".lq-qrbig-code")) return;
    lqCloseBigQr();
  };
  wrap.addEventListener("click", shut);
  document.body.appendChild(wrap);
  document.body.classList.add("lq-qrbig-open");
  lqCloseBigQr._esc = (e) => {
    if (e.key === "Escape") lqCloseBigQr();
  };
  document.addEventListener("keydown", lqCloseBigQr._esc);
  wrap.querySelector(".lq-qrbig-x")?.focus({ preventScroll: true });
}

function lqCloseBigQr() {
  const el = document.getElementById("lq-qrbig");
  if (el) el.remove();
  document.body.classList.remove("lq-qrbig-open");
  if (lqCloseBigQr._esc) {
    document.removeEventListener("keydown", lqCloseBigQr._esc);
    lqCloseBigQr._esc = null;
  }
}

async function hostFromSet(id) {
  clearTimer();
  clearLqPoll();
  clearLqAdvance();
  const s = lqSet(id);
  const myName = lqMeName();
  // a course set (js/course-sets.js) is not stored on Feras's server: it plays through the game's room
  // only, so hosting it never makes a plain copy of it in the host's sets
  if (window.ccpApi && ccpApi.isLive() && !s.builtIn) {
    const hostId = (typeof authUser === "object" && authUser && authUser.id) || 1;
    // Ensure the set exists in MySQL before creating a quiz_session (prevents FK error on newly created / sample sets)
    let dbSetId = s.id;
    const checkSet = await ccpApi.req("/sets/" + encodeURIComponent(dbSetId));
    if (!checkSet.ok || !checkSet.data || !checkSet.data.set) {
      const created = await ccpApi.createSet(s);
      if (created && created.id) dbSetId = created.id;
    } else if (Array.isArray(checkSet.data.cards) && checkSet.data.cards.length) {
      checkSet.data.cards.forEach((rc, idx) => {
        if (s.cards[idx] && rc.id) s.cards[idx].id = rc.id;
      });
    }
    const sr = await ccpApi.req("/quiz/sessions", {
      method: "POST",
      body: { setId: dbSetId, hostId },
    });
    if (sr.ok && sr.data && sr.data.code) {
      const code = String(sr.data.code).replace(/\s+/g, "").toUpperCase();
      const jr = await ccpApi.req("/quiz/sessions/" + encodeURIComponent(code) + "/join", {
        method: "POST",
        body: { displayName: myName, userId: hostId },
      });
      const playerId = jr.ok && jr.data && jr.data.player ? jr.data.player.id : null;
      try {
        const localMap = JSON.parse(localStorage.getItem("ccp.quizAccess") || "{}");
        delete localMap[code];
        localStorage.setItem("ccp.quizAccess", JSON.stringify(localMap));
      } catch (_) {}
      if (typeof lqgLeave === "function") lqgLeave(); // a game this device was in before
      lqgHostCode = code; // v2.6.0: this device hosts this game's room
      await saveQuizAccessMeta(code, quizAccess, s, sr.data.id, {
        status: "lobby",
        players: [myName],
        scores: { [myName]: 0 },
      });
      go("quiz", {
        q: {
          phase: "lobby",
          set: s.id,
          setSnapshot: lqSnapSet(s),
          code,
          sessionId: sr.data.id,
          playerId,
          myName,
          players: [myName],
          host: true,
          access: quizAccess,
        },
      });
      return;
    }
  }
  const code = String(100000 + Math.floor(Math.random() * 900000));
  try {
    const localMap = JSON.parse(localStorage.getItem("ccp.quizAccess") || "{}");
    delete localMap[code];
    localStorage.setItem("ccp.quizAccess", JSON.stringify(localMap));
  } catch (_) {}
  if (typeof lqgLeave === "function") lqgLeave(); // a game this device was in before
  lqgHostCode = code; // v2.6.0: this device hosts this game's room
  await saveQuizAccessMeta(code, quizAccess, s, null, {
    status: "lobby",
    players: [myName],
    scores: { [myName]: 0 },
  });
  go("quiz", {
    q: {
      phase: "lobby",
      set: s.id,
      setSnapshot: lqSnapSet(s),
      code,
      myName,
      players: [myName],
      host: true,
      access: quizAccess,
    },
  });
}
function playAgain(id) {
  hostFromSet(id);
}

/* ---------- Join Flow (Supports Logged-in Accounts AND Guest QR / Name Join) ---------- */
async function joinGame(codeOverride, guestNameOverride) {
  const raw = (codeOverride !== undefined ? codeOverride : ($("#join-code")?.value || $("#lp-join-code")?.value || "")).trim();
  if (!raw) {
    toast("Enter a game code to join", "error");
    return;
  }
  const code = raw.replace(/\s+/g, "").toUpperCase();
  const isLogged = typeof authUser === "object" && authUser && !authUser.guestQuizOnly;
  const meta = await loadQuizAccessMeta(code);
  const accessMode = (meta && meta.access) || "account";

  // 1. If not logged in (or guest) and the host set "Logged-in accounts only" -> require login
  if (!isLogged && accessMode !== "open") {
    toast("This quiz is for logged-in students only — please log in to join", "error");
    if (typeof openAuth === "function") openAuth("login");
    return;
  }

  // 2. If not logged in and the quiz IS open ("Anyone with QR / code"), ask for their display name if not provided yet
  if (!isLogged && !guestNameOverride) {
    openGuestJoinPrompt(code, meta);
    return;
  }

  const myName = guestNameOverride ? String(guestNameOverride).trim() : lqMeName();
  const uid = isLogged && authUser.id ? authUser.id : null;
  let setSnapshot = (meta && meta.setSnapshot) || null;

  if (window.ccpApi && ccpApi.isLive()) {
    const jr = await ccpApi.req("/quiz/sessions/" + encodeURIComponent(code) + "/join", {
      method: "POST",
      body: { displayName: myName, userId: uid },
    });
    if (!jr.ok || !jr.data) {
      // If session exists in meta (e.g. local/fallback session), allow joining via meta
      if (!meta) {
        toast((jr.data && jr.data.error) || "Quiz session not found or already started", "error");
        return;
      }
    }
    const sessionId = (jr.ok && jr.data && jr.data.sessionId) || (meta && meta.sessionId) || null;
    const playerId = jr.ok && jr.data && jr.data.player ? jr.data.player.id : null;
    let setId = (meta && meta.setId) || (SETS[0] ? SETS[0].id : 2);
    if (!setSnapshot && sessionId) {
      const qr = await ccpApi.req("/admin/quizzes");
      if (qr.ok && Array.isArray(qr.data)) {
        const found = qr.data.find((x) => x.id === sessionId || x.code === code);
        if (found && found.setId) setId = found.setId;
      }
      setSnapshot = SETS.find((x) => String(x.id) === String(setId)) || null;
      if (!setSnapshot) {
        const det = await ccpApi.req("/sets/" + encodeURIComponent(setId));
        if (det.ok && det.data && det.data.set) {
          const rs = det.data.set;
          const rc = Array.isArray(det.data.cards) ? det.data.cards : [];
          setSnapshot = {
            id: rs.id,
            title: rs.title || "Live Quiz",
            course: ccpApi.courseCode(rs.courseId),
            color: rs.color || "#4f46e5",
            cards: rc.map((c) => ({ id: c.id, q: c.question, a: c.answer })),
          };
        }
      }
    }
    let lbPlayers = [];
    if (sessionId) {
      const lb = await ccpApi.req("/quiz/sessions/" + sessionId + "/leaderboard");
      if (lb.ok && Array.isArray(lb.data) && lb.data.length) {
        lbPlayers = lb.data.map((p) => p.displayName || "Player");
      }
    }
    const updatedMeta = await saveQuizAccessMeta(code, accessMode, setSnapshot, sessionId, {
      players: [...lbPlayers, myName],
      scores: { [myName]: 0 },
    });
    const players = lqDedupeNames([
      ...((updatedMeta && updatedMeta.players) || []),
      ...lbPlayers,
      myName,
    ]);

    enterGuestAppModeIfNeeded(myName);
    clearTimer();
    clearLqPoll();
    clearLqAdvance();
    go("quiz", {
      q: {
        phase: "lobby",
        set: setId,
        setSnapshot,
        code,
        sessionId,
        playerId,
        myName,
        players,
        host: false,
        access: accessMode,
      },
    });
    toast("Joined live quiz lobby as " + myName + "!");
    return;
  }

  // Offline / multi-tab fallback
  if (meta) {
    const updatedMeta = await saveQuizAccessMeta(code, accessMode, setSnapshot, meta.sessionId || null, {
      players: [...(meta.players || []), myName],
      scores: { [myName]: 0 },
    });
    const players = lqDedupeNames([...((updatedMeta && updatedMeta.players) || []), myName]);
    enterGuestAppModeIfNeeded(myName);
    clearTimer();
    clearLqPoll();
    clearLqAdvance();
    go("quiz", {
      q: {
        phase: "lobby",
        set: meta.setId || (SETS[0] ? SETS[0].id : 1),
        setSnapshot,
        code,
        myName,
        players,
        host: false,
        access: accessMode,
      },
    });
    toast("Joined live quiz lobby as " + myName + "!");
    return;
  }
  toast("Quiz session not found — check the code with the host", "error");
}

function enterGuestAppModeIfNeeded(guestName) {
  if (typeof authUser === "object" && authUser) return;
  // Create a temporary in-memory guest session for the quiz view without persisting to localStorage
  authUser = {
    id: null,
    academicId: "GUEST",
    name: guestName,
    gender: "m",
    email: "guest@rcjy.edu.sa",
    color: "#fb6a4a",
    role: "student",
    guestQuizOnly: true,
  };
  const landing = $("#landing"),
    app = document.querySelector(".app");
  if (landing) landing.style.display = "none";
  if (app) app.style.display = "";
  const av = $("#side-av");
  if (av) {
    av.textContent = initials(guestName);
    av.style.background = "linear-gradient(135deg,#fb6a4a,var(--accent))";
  }
  const nm = $("#side-name");
  if (nm) nm.textContent = guestName + " (Guest)";
}

function openGuestJoinPrompt(codePrefill = "", meta = null) {
  const clean = String(codePrefill || "").replace(/\s+/g, "").toUpperCase();
  const title = (meta && meta.setSnapshot && meta.setSnapshot.title) || "Live Quiz";
  const m = $("#auth-modal");
  if (!m) return;
  m.innerHTML = `<div class="auth-box"><div class="auth-hd">
      <button class="x" onclick="closeAuth()" aria-label="Close">✕</button>
      <div class="eyebrow" style="color:var(--accent);margin-bottom:4px">Live Quiz · Guest Join</div>
      <h3>Join ${hmEsc(title)}</h3>
      <p>Enter the quiz code and your name to jump straight in — no account required.</p>
    </div><div class="auth-body">
      <form onsubmit="return submitGuestQuizJoin(event)">
        <div class="af"><label for="gq-code">Quiz code</label><input id="gq-code" value="${hmEsc(clean)}" placeholder="e.g. 402517" maxlength="10" required autocomplete="off" style="font-family:var(--f-mono);font-weight:700;letter-spacing:.12em;text-transform:uppercase"></div>
        <div class="af"><label for="gq-name">Your name</label><input id="gq-name" placeholder="e.g. Saad Almutairi" maxlength="40" required autocomplete="name"></div>
        <button class="lp-btn grad lg auth-sub" type="submit" style="margin-top:6px">Join live quiz →</button>
      </form>
    </div></div>`;
  m.classList.add("open");
  setTimeout(() => {
    const focusEl = clean ? $("#gq-name") : $("#gq-code");
    focusEl?.focus();
  }, 60);
}

function submitGuestQuizJoin(e) {
  if (e) e.preventDefault();
  const code = ($("#gq-code")?.value || "").trim().replace(/\s+/g, "").toUpperCase();
  const name = ($("#gq-name")?.value || "").trim();
  if (!code) {
    toast("Enter the quiz code", "error");
    return false;
  }
  if (!name) {
    toast("Enter your name to join", "error");
    return false;
  }
  if (typeof closeAuth === "function") closeAuth();
  joinGame(code, name);
  return false;
}

/* Auto-check ?quiz=CODE on page load (from scanning QR code or opening shared link) */
async function checkQuizUrlParam() {
  try {
    const params = new URLSearchParams(location.search);
    const qCode = (params.get("quiz") || "").trim().replace(/\s+/g, "").toUpperCase();
    if (!qCode) return;
    try {
      history.replaceState(null, "", location.pathname + location.hash);
    } catch (_) {}
    if (window.ccpApi && !ccpApi.online && ccpApi.mode() !== "sim") {
      await ccpApi.probe();
    }
    const meta = await loadQuizAccessMeta(qCode);
    const isLogged = typeof authUser === "object" && authUser && !authUser.guestQuizOnly;
    if (isLogged) {
      joinGame(qCode);
    } else if (meta && meta.access === "open") {
      openGuestJoinPrompt(qCode, meta);
    } else {
      toast("Log in with your YIC account to join quiz " + qCode, "info");
      if (typeof openAuth === "function") openAuth("login");
    }
  } catch (_) {}
}
setTimeout(checkQuizUrlParam, 250);

/* quiz settings: Standard = sensible defaults; Custom = host picks questions / time / scoring / order. */
let quizMode = "standard";
/* v2.7.0 — the pacing and ability settings join the five that were already here. Every one of
   these defaults is the value v2.6.0 used, so a host who opens Custom and changes nothing gets
   exactly the v2.6.0 game. `cards: []` means "all thirteen", which is also v2.6.0. */
let quizCfg = {
  questions: 5, secs: 15, scoring: "speed", order: "shuffle", types: "mixed",
  abilities: true,   // ability cards on at all
  everyN: 2,         // a card to every player every N questions (1 = after each question)
  streakN: 3,        // a card for a run of N right answers
  lastRun: 4,        // the comeback card after N questions stuck in last place
  handMax: 2,        // how many cards a player may hold
  readSecs: 5,       // the reading window before the answers appear
  cards: [],         // [] = every card; otherwise only these
};
/* Every ability card, for the picker. The ids match LQ_CARDS in js/livequiz-game.js. */
const LQ_ALL_CARDS = [
  ["freeze", "Freeze"], ["blizzard", "Blizzard"], ["blackout", "Blackout"], ["mirror", "Mirror"],
  ["double", "Double"], ["gamble", "Gamble"], ["fifty", "50/50"], ["shield", "Shield"],
  ["second", "Second chance"], ["time", "Extra time"], ["steal", "Steal"], ["silence", "Silence"],
  ["sanad", "Sanad"],
];
/* v2.7.0 presets. The host's settings are stored on the study set itself (study_sets.quiz_cfg,
   written by PUT /api/sets/{id}), so hosting the same set again brings them back. Offline, the
   same object is kept in this browser so the feature still works with no server. */
function lqPresetKey(setId) { return "ccp.quizPreset." + setId; }
function lqLoadPreset(s) {
  if (!s) return null;
  let raw = s.quizCfg || null;
  if (!raw) { try { raw = localStorage.getItem(lqPresetKey(s.id)); } catch (_) {} }
  if (!raw) return null;
  try { return typeof raw === "string" ? JSON.parse(raw) : raw; } catch (_) { return null; }
}
async function lqSavePreset(setId) {
  const cfg = lqReadCustomFields();
  if (!cfg) return;
  try { localStorage.setItem(lqPresetKey(setId), JSON.stringify(cfg)); } catch (_) {}
  const set = SETS.find((x) => String(x.id) === String(setId));
  if (set) set.quizCfg = JSON.stringify(cfg);
  if (window.ccpApi && ccpApi.isLive()) {
    let r = null;
    try { r = await ccpApi.saveQuizCfg(setId, cfg); } catch (_) { r = null; }
    if (r && r.ok === false && !r.offline) {
      toast("Saved on this device only — the server refused" + (r.status ? " (error " + r.status + ")" : "") + ".", "info");
      return;
    }
  }
  toast("Saved: hosting this set again will use these settings");
}
async function lqClearPreset(setId) {
  try { localStorage.removeItem(lqPresetKey(setId)); } catch (_) {}
  const set = SETS.find((x) => String(x.id) === String(setId));
  if (set) set.quizCfg = null;
  if (window.ccpApi && ccpApi.isLive()) { try { await ccpApi.saveQuizCfg(setId, null); } catch (_) {} }
  toast("Saved settings removed — back to Standard");
}
/* Read the Custom panel into a settings object. Returns null if the panel is not on screen. */
function lqReadCustomFields() {
  if (!$("#cf-q")) return null;
  const num = (sel, lo, hi, dflt) => {
    const v = parseInt($(sel)?.value, 10);
    return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt;
  };
  const picked = LQ_ALL_CARDS
    .map(([id]) => id)
    .filter((id) => { const el = document.querySelector('.lq-card-pick[data-c="' + id + '"]'); return el ? el.checked : true; });
  return {
    questions: num("#cf-q", 1, 999, quizCfg.questions),
    secs: num("#cf-s", 5, 120, quizCfg.secs),
    scoring: $("#cf-score")?.value || "speed",
    order: $("#cf-order")?.value || "shuffle",
    types: $("#cf-types")?.value === "mc" ? "mc" : "mixed",
    abilities: $("#cf-ab") ? !!$("#cf-ab").checked : true,
    everyN: num("#cf-every", 1, 20, quizCfg.everyN),
    streakN: num("#cf-streak", 1, 20, quizCfg.streakN),
    lastRun: num("#cf-last", 1, 20, quizCfg.lastRun),
    handMax: num("#cf-hand", 1, 5, quizCfg.handMax),
    readSecs: num("#cf-read", 0, 30, quizCfg.readSecs),
    cards: picked.length === LQ_ALL_CARDS.length ? [] : picked,
  };
}
/* Grey the ability rows out when the cards are switched off. */
function lqAbilityToggle() {
  const on = $("#cf-ab") ? $("#cf-ab").checked : true;
  document.querySelectorAll(".lq-ab-dep").forEach((el) => {
    el.style.opacity = on ? "" : ".45";
    el.querySelectorAll("input,select").forEach((i) => (i.disabled = !on));
  });
}
function setQuizMode(m) {
  quizMode = m;
  document
    .querySelectorAll(".lq-mode")
    .forEach((b) => b.classList.toggle("active", b.dataset.m === m));
  const c = $("#lq-custom");
  if (c) c.hidden = m !== "custom";
  const ab = $("#lq-custom-ab"); // v2.7.0: the pacing + abilities half of the panel
  if (ab) ab.hidden = m !== "custom";
  if (m === "custom" && typeof lqAbilityToggle === "function") lqAbilityToggle();
  const note = document.querySelector(".lq-std-note");
  if (note) note.hidden = m === "custom";
}

// v2.6.0: the copy of a set that travels with a game. Written questions (js/course-sets.js) keep their
// type, options, picture and explanation; a course set keeps its Standard settings.
function lqSnapCards(cards) {
  return (cards || []).map((c, idx) => {
    const o = { id: c.id || idx + 1, q: c.q, a: c.a };
    ["kind", "opts", "accept", "img", "alt", "why", "secs", "lightning"].forEach((k) => {
      if (c[k] != null) o[k] = c[k];
    });
    return o;
  });
}
function lqSnapSet(s) {
  const snap = { id: s.id, title: s.title || "Live Quiz", course: s.course || "CS360", color: s.color || "#4f46e5", cards: lqSnapCards(s.cards) };
  if (s.builtIn) snap.builtIn = true;
  if (s.std) snap.std = s.std;
  return snap;
}
function lqIsWritten(s) {
  return !!(s && Array.isArray(s.cards) && s.cards.length && s.cards.every((c) => c && c.kind));
}

function lqSet(id) {
  const inSets = SETS.find((x) => String(x.id) === String(id));
  if (typeof state === "object" && state.params && state.params.q && state.params.q.setSnapshot) {
    const snap = state.params.q.setSnapshot;
    if (String(snap.id) === String(id) || !inSets) return snap;
  }
  return inSets || SETS[0] || { id: 1, title: "Live Quiz", course: "CS360", cards: [{ id: 1, q: "Ready?", a: "Yes" }] };
}

function renderLobby(v, opts = {}) {
  const q = state.params.q,
    s = lqSet(q.set),
    acc = q.access || quizAccess || "open",
    joinUrl = lqJoinUrl(q.code);
  // If background sync called render() while the lobby is already mounted, only update the player list in place!
  if (opts && opts.fromSync && v.querySelector(".lq-lobby-shell")) {
    paintLobby();
    return;
  }
  v.innerHTML = `
    <div class="lq-lobby-shell">
      <button class="back-link" onclick="leaveQuizLobby()">${svg("back", 16)} Leave</button>
      <div class="lq-hero"><div class="eyebrow" style="color:rgba(255,255,255,.85)">${q.host ? "You are hosting" : "Waiting for host"}</div><h2>${hmEsc(s.title)}</h2><p style="opacity:.9;margin-top:6px">${hmEsc(s.course)} · ${s.cards.length} question${s.cards.length === 1 ? "" : "s"}</p></div>
      <div class="lq-grid" style="margin-top:16px">
        <div class="card pad" style="text-align:center">
          <div class="eyebrow" style="margin-bottom:10px">Game code</div>
          <div class="code-badge">${hmEsc(q.code)}</div>
          ${
            q.host
              ? `<div class="lq-access-box">
                  <div class="eyebrow" style="margin-bottom:8px">Who can join</div>
                  <div class="lq-acc-seg" role="group" aria-label="Who can join">
                    <button type="button" class="lq-acc-btn${acc === "account" ? " active" : ""}" data-acc="account" onclick="setQuizAccess('account')">🔒 Logged-in accounts only</button>
                    <button type="button" class="lq-acc-btn${acc === "open" ? " active" : ""}" data-acc="open" onclick="setQuizAccess('open')">📱 Anyone via QR / Name</button>
                  </div>
                  <p class="muted" id="lq-acc-note" style="font-size:calc(12.5px * var(--ts, 1));margin-top:8px">${
                    acc === "open"
                      ? "Anyone can scan the QR code or enter the code and type their name to join — no account needed."
                      : "Only logged-in YIC students can join this quiz."
                  }</p>
                </div>`
              : `<p class="muted" style="font-size:calc(13px * var(--ts, 1));margin-top:12px">Classmates enter this code or scan the QR code to join.</p>`
          }
          <div class="lq-qr-wrap" id="lq-qr-wrap">
            <div class="lq-qr-card">
              <button type="button" class="lq-qr-tap" onclick="lqBigQr('${hmEsc(q.code)}')" aria-label="Enlarge the QR code so it can be scanned from a distance" title="Tap to enlarge">
                ${ccpQr.svg(joinUrl, 156)}
                <span class="lq-qr-zoom" aria-hidden="true">⤢</span>
              </button>
              <div class="lq-qr-info">
                <strong id="lq-qr-title">${acc === "open" ? "Scan to join with your name" : "Scan to join with your YIC account"}</strong>
                <span id="lq-qr-desc">${
                  acc === "open"
                    ? "Colleagues scan this QR code on their phone or open the link, enter only their name, and join immediately."
                    : "Logged-in YIC students scan this QR code on their phone or open the link to join immediately."
                }</span>
                ${
                  lqJoinUrlReachable()
                    ? ""
                    : `<p class="lq-qr-warn" role="alert">This quiz is open at <b>${hmEsc(
                        location.protocol === "file:" ? "a file on this computer" : location.hostname
                      )}</b>, an address only this computer can reach, so scanning the code on a phone will not open anything. Put CCP on an address classmates can reach — this computer's network IP address, or the published site — and the code will work. The join code below still works for anyone already in CCP.</p>`
                }
                <div class="lq-qr-actions">
                  <button type="button" class="btn btn-ghost btn-sm" onclick="lqBigQr('${hmEsc(q.code)}')">Enlarge QR code</button>
                  <button type="button" class="btn btn-ghost btn-sm" onclick="copyQuizLink('${hmEsc(q.code)}')">Copy join link</button>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="card pad">
          <div class="between"><h3>Players</h3><span class="chip" id="pcount">${(q.players || []).length} joined</span></div>
          <div class="lobby-list" id="lobby"></div>
          <p class="muted" style="font-size:calc(12px * var(--ts, 1));margin-top:12px">Players appear here in real time as they join by code or QR scan.</p>
        </div>
      </div>
      ${
        q.host
          ? `<div class="card pad lq-setup">
        <div class="between" style="margin-bottom:12px"><div class="eyebrow">Quiz settings</div>
          <div class="lq-modes">
            <button class="lq-mode${quizMode === "standard" ? " active" : ""}" data-m="standard" onclick="setQuizMode('standard')">Standard</button>
            <button class="lq-mode${quizMode === "custom" ? " active" : ""}" data-m="custom" onclick="setQuizMode('custom')">Custom</button>
          </div>
        </div>
        <div id="lq-custom" class="lq-cfg"${quizMode === "custom" ? "" : " hidden"}>
          <label class="lq-f"><span>Questions</span><input type="number" id="cf-q" min="1" max="${s.cards.length}" value="${Math.min(quizCfg.questions, s.cards.length)}"></label>
          <label class="lq-f"><span>Seconds / question</span><input type="number" id="cf-s" min="5" max="120" step="5" value="${quizCfg.secs}"></label>
          <label class="lq-f"><span>Scoring</span><select id="cf-score"><option value="speed"${quizCfg.scoring === "speed" ? " selected" : ""}>Speed — faster = more</option><option value="flat"${quizCfg.scoring === "flat" ? " selected" : ""}>Flat — same per correct</option></select></label>
          <label class="lq-f"><span>Order</span><select id="cf-order"><option value="shuffle"${quizCfg.order === "shuffle" ? " selected" : ""}>Shuffled</option><option value="inorder"${quizCfg.order === "inorder" ? " selected" : ""}>In order</option></select></label>
          ${
            lqIsWritten(s)
              ? ""
              : `<label class="lq-f"><span>Question types</span><select id="cf-types"><option value="mixed"${quizCfg.types !== "mc" ? " selected" : ""}>Mixed (+ lightning round)</option><option value="mc"${quizCfg.types === "mc" ? " selected" : ""}>Multiple choice only</option></select></label>`
          }
          <label class="lq-f"><span>Reading time (seconds)</span><input type="number" id="cf-read" min="0" max="30" value="${quizCfg.readSecs}"></label>
        </div>
        <div id="lq-custom-ab" class="lq-cfg"${quizMode === "custom" ? "" : " hidden"}>
          <label class="lq-f lq-f-wide"><span>Ability cards</span>
            <span class="lq-switch"><input type="checkbox" id="cf-ab"${quizCfg.abilities ? " checked" : ""} onchange="lqAbilityToggle()"> <span>On — players earn and play cards</span></span>
          </label>
          <label class="lq-f lq-ab-dep"><span>A card every … questions</span><input type="number" id="cf-every" min="1" max="20" value="${quizCfg.everyN}"></label>
          <label class="lq-f lq-ab-dep"><span>A card for a run of … right</span><input type="number" id="cf-streak" min="1" max="20" value="${quizCfg.streakN}"></label>
          <label class="lq-f lq-ab-dep"><span>Comeback card after … in last place</span><input type="number" id="cf-last" min="1" max="20" value="${quizCfg.lastRun}"></label>
          <label class="lq-f lq-ab-dep"><span>Cards a player may hold</span><input type="number" id="cf-hand" min="1" max="5" value="${quizCfg.handMax}"></label>
          <div class="lq-f lq-f-wide lq-ab-dep"><span>Which cards can be dealt</span>
            <div class="lq-card-picks">${LQ_ALL_CARDS.map(([id, label]) => `<label class="lq-card-pick-l"><input type="checkbox" class="lq-card-pick" data-c="${id}"${!quizCfg.cards.length || quizCfg.cards.indexOf(id) !== -1 ? " checked" : ""}> ${label}</label>`).join("")}</div>
          </div>
          <div class="lq-f lq-f-wide lq-preset-row">
            <button type="button" class="btn btn-ghost btn-sm" onclick="lqSavePreset('${s.id}')">Save these settings to this set</button>
            <button type="button" class="btn btn-ghost btn-sm" onclick="lqClearPreset('${s.id}')">Forget them</button>
          </div>
        </div>
        <p class="muted lq-std-note" style="font-size:calc(12.5px * var(--ts, 1));margin-top:10px"${quizMode === "custom" ? " hidden" : ""}>${hmEsc(lqStdNote(s))}</p>
      </div>
      <button class="btn btn-accent" id="startbtn" style="width:100%;justify-content:center;margin-top:16px;padding:14px" onclick="startPlay()">Start game</button>`
          : `<p class="muted" style="text-align:center;margin-top:16px">The host will start the game shortly…</p>`
      }
    </div>`;
  paintLobby();
  // v2.6.0: players who join (and, for a player, the host pressing Start) arrive through the game's room
  if (typeof lqgLobbyWire === "function") lqgLobbyWire(q);
  clearLqPoll();
  lqPollHandle = setInterval(async () => {
    if (state.section !== "quiz" || !state.params.q || state.params.q.phase !== "lobby") {
      clearLqPoll();
      return;
    }
    let lbNames = [];
    if (q.sessionId && window.ccpApi && ccpApi.isLive()) {
      const lb = await ccpApi.req("/quiz/sessions/" + q.sessionId + "/leaderboard");
      if (lb.ok && Array.isArray(lb.data) && lb.data.length) {
        lbNames = lb.data.map((p) => p.displayName || "Player");
      }
    }
    const meta = await loadQuizAccessMeta(q.code);
    const metaNames = (meta && Array.isArray(meta.players) && meta.players) || [];
    const combined = lqDedupeNames([...q.players, ...lbNames, ...metaNames], q.players);
    if (combined.length) {
      q.players = combined;
      paintLobby();
    }
    if (!q.host) {
      let started = !!(meta && meta.status === "playing");
      if (!started && q.sessionId && window.ccpApi && ccpApi.isLive()) {
        const qr = await ccpApi.req("/admin/quizzes");
        if (qr.ok && Array.isArray(qr.data)) {
          const sess = qr.data.find((x) => x.id === q.sessionId || x.code === q.code);
          if (sess && String(sess.status).toLowerCase() === "playing") started = true;
        }
      }
      if (started) {
        clearLqPoll();
        if (meta && meta.setSnapshot) q.setSnapshot = meta.setSnapshot;
        beginPlayRound(meta && meta.cfg ? meta.cfg : null);
      }
    }
  }, 1200);
}

function leaveQuizLobby() {
  clearTimer();
  clearLqPoll();
  clearLqAdvance();
  if (typeof lqgLeave === "function") lqgLeave(); // v2.6.0: close the game screen and the game's room
  if (typeof authUser === "object" && authUser && authUser.guestQuizOnly) {
    authUser = null;
    if (typeof gate === "function") gate();
    return;
  }
  go("quiz");
}

function paintLobby() {
  const q = state.params.q;
  const el = $("#lobby");
  if (!el || !q) return;
  const me = q.myName || "You";
  q.players = lqDedupeNames(q.players || [me], q.players || []);
  const sig = q.players.join("\0");
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;

  // Incremental DOM update: keep existing .player nodes intact so they never replay their pop animation
  const existingNodes = new Map();
  el.querySelectorAll(".player[data-player]").forEach((node) => {
    existingNodes.set(node.dataset.player, node);
  });
  const frag = document.createDocumentFragment();
  q.players.forEach((p) => {
    let node = existingNodes.get(p);
    if (node) {
      node.classList.add("no-anim");
      existingNodes.delete(p);
    } else {
      node = document.createElement("div");
      node.className = "player";
      node.dataset.player = p;
      const isMe = p === "You" || p === me;
      node.innerHTML = `<span class="pm-av" style="background:${isMe ? "var(--accent)" : pcolor(p)}">${hmEsc(initials(p))}</span>${hmEsc(p)}${isMe ? " (you)" : ""}`;
    }
    frag.appendChild(node);
  });
  el.innerHTML = "";
  el.appendChild(frag);

  const pc = $("#pcount");
  if (pc) pc.textContent = q.players.length + " joined";
}

function computeHostQuizCfg(q, s) {
  const std = (s && s.std) || {};
  let n = Math.min(std.questions || 5, s.cards.length),
    secs = 15, // v2.6.0b: 20 -> 15. The 5 s reading window in front of every question made 20 s feel long.
    scoring = "speed",
    order = std.order === "inorder" ? "inorder" : "shuffle",
    types = "mixed", // v2.6.0: multiple choice, true/false, type the answer, reverse + one lightning round
    cardSecs = true; // Standard mode: a written question's own time
  // v2.7.0: pacing and ability rules. Start from the v2.6.0 values so Standard is unchanged.
  let abilities = true, everyN = 2, streakN = 3, lastRun = 4, handMax = 2, readSecs = 5, cardList = [];
  // A preset saved on the set applies in Standard mode too — that is the point of saving it.
  const preset = lqLoadPreset(s);
  if (preset && quizMode !== "custom") {
    if (Number.isFinite(+preset.questions)) n = Math.max(1, Math.min(+preset.questions, s.cards.length));
    if (Number.isFinite(+preset.secs)) { secs = Math.max(5, Math.min(+preset.secs, 120)); cardSecs = false; }
    if (preset.scoring) scoring = preset.scoring;
    if (preset.order) order = preset.order;
    if (preset.types) types = preset.types === "mc" ? "mc" : "mixed";
    if (preset.abilities === false) abilities = false;
    if (Number.isFinite(+preset.everyN)) everyN = +preset.everyN;
    if (Number.isFinite(+preset.streakN)) streakN = +preset.streakN;
    if (Number.isFinite(+preset.lastRun)) lastRun = +preset.lastRun;
    if (Number.isFinite(+preset.handMax)) handMax = +preset.handMax;
    if (Number.isFinite(+preset.readSecs)) readSecs = +preset.readSecs;
    if (Array.isArray(preset.cards)) cardList = preset.cards;
  }
  if (q.host && quizMode === "custom") {
    cardSecs = false;
    const picked = lqReadCustomFields();
    if (picked) {
      n = Math.max(1, Math.min(picked.questions, s.cards.length));
      secs = picked.secs;
      scoring = picked.scoring;
      order = picked.order;
      types = picked.types;
      abilities = picked.abilities;
      everyN = picked.everyN;
      streakN = picked.streakN;
      lastRun = picked.lastRun;
      handMax = picked.handMax;
      readSecs = picked.readSecs;
      cardList = picked.cards;
      quizCfg = { ...quizCfg, ...picked, questions: n };
    }
  }
  const seed = q.sessionId || lqHashSeed(q.code);
  let idx = s.cards.map((_, i) => i);
  if (order === "shuffle") idx = lqSeededShuffle(idx, seed);
  const orderArr = idx.slice(0, n);
  // readMs / everyN / streakN / lastRun / handMax / cards are read by js/livequiz-game.js,
  // which falls back to its own LQG constants for anything missing.
  return { n, secs, scoring, order, orderArr, seed, types, cardSecs,
           abilities, everyN, streakN, lastRun, handMax, readMs: readSecs * 1000, cards: cardList };
}
// the line under Standard mode, written for this set
function lqStdNote(s) {
  const std = (s && s.std) || {};
  const n = Math.min(std.questions || 5, s.cards.length);
  if (lqIsWritten(s)) {
    const pics = s.cards.some((c) => c.img);
    return `Standard: ${n} questions · time set per question · speed scoring · ${std.order === "inorder" ? "in order" : "shuffled"} · multiple choice, true/false and fill in the blank${pics ? ", with pictures" : ""}.`;
  }
  return `Standard: ${n} questions · 20s each · speed scoring · shuffled · mixed question types.`;
}

async function startPlay() {
  const q = state.params.q;
  if (!q) return;
  const s = lqSet(q.set);
  const cfg = computeHostQuizCfg(q, s);
  // v2.6.0: this device runs the game (js/livequiz-game.js): the questions, the clock and the scores go
  // to every player through the game's room, and everyone (the host too) plays in the full-screen arena
  lqgHostStart(q, s, cfg);
  beginPlayRound();
  // the lobby record and Feras's server hear about it too (an older join path and the admin page use them)
  saveQuizAccessMeta(q.code, q.access, s, q.sessionId, { status: "playing", cfg, players: q.players });
  if (q.sessionId && window.ccpApi && ccpApi.isLive()) {
    ccpApi.req("/quiz/sessions/" + q.sessionId + "/start", { method: "POST" });
  }
}

// v2.6.0: the lobby is over: open the game. (Before v2.6.0 each device ran its own questions and timer
// from here, so players drifted onto different questions; now the host's device runs one clock for all.)
function beginPlayRound() {
  clearTimer();
  clearLqPoll();
  clearLqAdvance();
  if (typeof lqgLobbyUnwire === "function") lqgLobbyUnwire();
  const q = state.params.q;
  if (!q) return;
  go("quiz", { q: { ...q, phase: "play" } });
}
