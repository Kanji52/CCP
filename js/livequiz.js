"use strict";
/* ---- LIVE QUIZ ---- */
function renderQuiz(v) {
  const q = state.params.q;
  if (!q) {
    return renderQuizStart(v);
  }
  if (q.phase === "lobby") return renderLobby(v);
  if (q.phase === "play") return renderPlay(v);
  if (q.phase === "results") return renderResults(v);
}
function renderQuizStart(v) {
  v.innerHTML = `
  <div class="lq-home">
    <section class="hm-hero hm-hero-accent">
      <div class="hm-hero-txt">
        <h2>Turn any set into a live game ${hmIcon("bolt", 24)}</h2>
        <p>Host one of your sets and share the code \u2014 classmates join from their phones and race to answer.</p>
      </div>
      <div class="hm-hero-ill">${HM_ART_HERO}</div>
    </section>

    <div class="hm-grid lq-grid">
      <section class="card hm-card">
        <div class="hm-h"><span class="hm-hi">${hmIcon("bolt", 22)}</span><h3>Host a quiz</h3></div>
        <p class="hm-p">Pick one of your sets to play live.</p>
        <div class="lq-sets stagger">
          ${SETS.length
            ? SETS.map((s) => `<button class="lq-set" onclick="hostFromSet(${s.id})">
                <span class="set-swatch" style="background:${s.color}">${s.course.replace(/[^0-9]/g, "").slice(0, 3)}</span>
                <span class="lq-set-t"><b>${hmEsc(s.title)}</b><small>${hmEsc(s.course)} \u00b7 ${s.cards.length} question${s.cards.length === 1 ? "" : "s"}</small></span>
                ${hmIcon("arrow", 18)}
              </button>`).join("")
            : `<p class="hm-p" style="margin:0">Create a study set first, then host it here. <button class="hm-link" onclick="go('sets')">Go to Study Sets ${hmIcon("arrow", 15)}</button></p>`}
        </div>
      </section>

      <section class="card hm-card hm-has-art hm-quiz">
        <div class="hm-card-txt">
          <div class="hm-h"><i class="hm-reddot"></i><h3>Join a quiz</h3></div>
          <p class="hm-p">Got a code from a classmate? Enter it to join their live game.</p>
          <div class="hm-join">
            <input id="join-code" placeholder="Enter quiz code (e.g. 402 517)" maxlength="7" autocomplete="off" aria-label="Quiz code" onkeydown="if(event.key==='Enter')joinGame()">
            <button class="btn btn-primary" onclick="joinGame()">Join quiz ${hmIcon("arrow")}</button>
          </div>
          <p class="hm-note">Joining a classmate\u2019s game runs over the live server (added with the networked version). Host a set on the left to play a round now.</p>
        </div>${HM_ART_QUIZ}
      </section>
    </div>
  </div>`;
}
function hostFromSet(id) {
  const s = SETS.find((x) => x.id === id);
  const code =
    100 +
    Math.floor(Math.random() * 900) +
    " " +
    (100 + Math.floor(Math.random() * 900));
  go("quiz", {
    q: { phase: "lobby", set: id, code, players: ["You"], host: true },
  });
}
function playAgain(id) {
  hostFromSet(id);
  startPlay();
} // replay the same set: re-host it, then jump straight into a fresh round
function joinGame() {
  const code = ($("#join-code")?.value || "").trim();
  if (!code) {
    toast("Enter a game code to join", "error");
    return;
  }
  // TODO: connect to the host's live game over the backend (WebSockets — CS361 / Mission 3).
  toast("Live join needs the class server — host a set to play now");
}
/* quiz settings: Standard = sensible defaults; Custom = host picks questions / time / scoring / order.
   (Later: Standard could pull per-set defaults chosen when the set is created — that lives in Study Sets.) */
let quizMode = "standard";
let quizCfg = { questions: 5, secs: 20, scoring: "speed", order: "shuffle" };
function setQuizMode(m) {
  quizMode = m;
  document
    .querySelectorAll(".lq-mode")
    .forEach((b) => b.classList.toggle("active", b.dataset.m === m));
  const c = $("#lq-custom");
  if (c) c.hidden = m !== "custom";
  const note = document.querySelector(".lq-std-note");
  if (note) note.hidden = m === "custom";
}

function renderLobby(v) {
  const q = state.params.q,
    s = SETS.find((x) => x.id === q.set);
  v.innerHTML = `
    <button class="back-link" onclick="go('quiz')">${svg("back", 16)} Leave</button>
    <div class="lq-hero"><div class="eyebrow" style="color:rgba(255,255,255,.85)">${q.host ? "You are hosting" : "Waiting for host"}</div><h2>${s.title}</h2><p style="opacity:.9;margin-top:6px">${s.course} · ${s.cards.length} questions</p></div>
    <div class="lq-grid" style="margin-top:16px">
      <div class="card pad" style="text-align:center">
        <div class="eyebrow" style="margin-bottom:10px">Game code</div>
        <div class="code-badge">${q.code}</div>
        <p class="muted" style="font-size:calc(13px * var(--ts, 1));margin-top:12px">Classmates enter this to join.</p>
      </div>
      <div class="card pad">
        <div class="between"><h3>Players</h3><span class="chip" id="pcount">${q.players.length} joined</span></div>
        <div class="lobby-list" id="lobby"></div>
        <p class="muted" style="font-size:calc(12px * var(--ts, 1));margin-top:12px">In this version you play a solo round. Classmates will appear here and join by the code once the live server is added.</p>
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
      </div>
      <p class="muted lq-std-note" style="font-size:calc(12.5px * var(--ts, 1));margin-top:10px"${quizMode === "custom" ? " hidden" : ""}>Standard: ${Math.min(5, s.cards.length)} questions · 20s each · speed scoring · shuffled.</p>
    </div>
    <button class="btn btn-accent" id="startbtn" style="width:100%;justify-content:center;margin-top:16px;padding:14px" onclick="startPlay()">Start game</button>`
        : `<p class="muted" style="text-align:center;margin-top:16px">The host will start the game shortly…</p>`
    }`;
  paintLobby();
  // TODO: real players join here from their phones via the backend (WebSockets).
}
function paintLobby() {
  const q = state.params.q;
  const el = $("#lobby");
  if (!el) return;
  el.innerHTML = q.players
    .map(
      (p) =>
        `<div class="player"><span class="pm-av" style="background:${p === "You" ? "var(--accent)" : pcolor(p)}">${initials(p)}</span>${p}${p === "You" ? " (you)" : ""}</div>`,
    )
    .join("");
  const pc = $("#pcount");
  if (pc) pc.textContent = q.players.length + " joined";
}
function startPlay() {
  clearTimer();
  const q = state.params.q,
    s = SETS.find((x) => x.id === q.set);
  let n = Math.min(5, s.cards.length),
    secs = 20,
    scoring = "speed",
    order = "shuffle";
  if (quizMode === "custom") {
    const qn = parseInt($("#cf-q")?.value, 10),
      qs = parseInt($("#cf-s")?.value, 10);
    if (Number.isFinite(qn)) n = Math.max(1, Math.min(qn, s.cards.length));
    if (Number.isFinite(qs)) secs = Math.max(5, Math.min(qs, 120));
    scoring = $("#cf-score")?.value || "speed";
    order = $("#cf-order")?.value || "shuffle";
    quizCfg = { questions: n, secs, scoring, order }; // remember for next time / Play again
  }
  let idx = s.cards.map((_, i) => i);
  if (order === "shuffle") idx = shuffle(idx);
  const orderArr = idx.slice(0, n);
  const scores = {};
  q.players.forEach((p) => (scores[p] = 0));
  go("quiz", {
    q: {
      ...q,
      phase: "play",
      i: 0,
      order: orderArr,
      scores,
      secs,
      scoring,
      you: { answered: false },
    },
  });
}
function renderPlay(v) {
  const q = state.params.q,
    s = SETS.find((x) => x.id === q.set),
    card = s.cards[q.order[q.i]];
  const opts = buildOptions(s, card);
  const correct = opts.indexOf(card.a);
  q._correct = correct;
  q.you.answered = false;
  v.innerHTML = `
    <div class="between" style="margin-bottom:14px">
      <span class="chip course">${s.title}</span>
      <span class="eyebrow">Question ${q.i + 1} / ${q.order.length}</span>
      <div class="lq-timer" id="lqtimer"><span>${q.secs || 20}</span></div>
    </div>
    <div class="quiz-q lq-q">${card.q}</div>
    <div class="answer-grid" id="ans">
      ${opts.map((o, i) => `<button class="answer" style="background:var(--q${i + 1})" onclick="pickLive(${i})"><span class="shape">${["◆", "●", "▲", "■"][i]}</span>${o}</button>`).join("")}
    </div>
    <div class="quiz-foot"><span class="muted mono" id="live-live">${q.players.length} playing</span><span class="muted" id="live-fb"></span></div>`;
  const total = q.secs || 20;
  let t = total;
  const timerEl = $("#lqtimer");
  timerEl.style.setProperty("--deg", "360deg");
  timerEl.querySelector("span").textContent = t;
  timerHandle = setInterval(() => {
    t--;
    if (t <= 0) {
      clearTimer();
      if (!q.you.answered) revealLive(-1);
      return;
    }
    timerEl.querySelector("span").textContent = t;
    timerEl.style.setProperty("--deg", (t / total) * 360 + "deg");
  }, 1000);
}
function pickLive(i) {
  const q = state.params.q;
  if (q.you.answered) return;
  q.you.answered = true;
  document.querySelectorAll("#ans .answer")[i].classList.add("picked");
  revealLive(i);
}
function revealLive(pick) {
  clearTimer();
  const q = state.params.q,
    correct = q._correct,
    t = +($("#lqtimer span")?.textContent || 0);
  const btns = document.querySelectorAll("#ans .answer");
  btns.forEach((b, bi) => {
    if (bi !== correct) b.classList.add("dim");
  });
  if (btns[correct]) btns[correct].classList.add("correct");
  if (pick === correct) {
    const gain = q.scoring === "flat" ? 1000 : 500 + t * 25;
    q.scores["You"] += gain;
    $("#live-fb").textContent = "+" + gain + " — correct!";
    $("#live-fb").style.color = "var(--good)";
  } else if (pick >= 0) {
    $("#live-fb").textContent = "Missed it";
    $("#live-fb").style.color = "var(--bad)";
  } else {
    $("#live-fb").textContent = "Time's up";
  }
  // TODO: with real players, their answers and scores arrive from the server here.
  setTimeout(() => {
    if (state.section !== "quiz" || !state.params.q) {
      return;
    }
    q.i++;
    if (q.i >= q.order.length) {
      go("quiz", { q: { ...q, phase: "results" } });
    } else {
      render();
    }
  }, 1500);
}
function renderResults(v) {
  const q = state.params.q,
    s = SETS.find((x) => x.id === q.set);
  const board = Object.entries(q.scores).sort((a, b) => b[1] - a[1]);
  const myRank = board.findIndex((r) => r[0] === "You") + 1;
  v.innerHTML = `
    <div class="lq-hero" style="text-align:center"><div class="eyebrow" style="color:rgba(255,255,255,.85)">Final results</div><h2>${s.title}</h2><p style="opacity:.92;margin-top:6px">You finished #${myRank} of ${board.length}</p></div>
    <div class="card pad" style="margin-top:16px">
      <h3 style="margin-bottom:14px">Leaderboard</h3>
      ${board
        .map(
          (
            r,
            i,
          ) => `<div class="lb-row ${r[0] === "You" ? "me" : ""} ${i === 0 ? "first" : ""}">
        <span class="lb-rank">${i + 1}</span>
        <span class="pm-av" style="width:34px;height:34px;font-size:calc(12px * var(--ts, 1));background:${r[0] === "You" ? "var(--accent)" : pcolor(r[0])}">${initials(r[0])}</span>
        <strong>${r[0]}${r[0] === "You" ? " (you)" : ""}</strong>
        <span class="lb-pts">${r[1].toLocaleString()}</span>
      </div>`,
        )
        .join("")}
    </div>
    <div class="row" style="justify-content:center;margin-top:18px;gap:10px">
      <button class="btn btn-ghost" onclick="go('quiz')">Host another</button>
      <button class="btn btn-primary" onclick="playAgain(${q.set})">Play again</button>
    </div>`;
}
