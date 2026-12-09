"use strict";
/* =====================================================================================================
   livequiz-game.js (v2.6.0) — the Live Quiz game, from the moment the host presses Start.

   How a game runs
   - The HOST's device runs the game (LQHost): it builds the questions from the set, keeps the clock,
     judges every answer, keeps the scores, deals the ability cards and applies them. It publishes all
     of that through LQNet (js/livequiz-net.js).
   - EVERY device (the host's too) shows the game (LQArena): a full-screen arena that follows the shared
     clock, so all players see the same question at the same moment, the same reveal, and the same
     break after each question.
   - The break after every question is the same length for everyone: the animated leaderboard
     (scores count up, rows overtake each other), or, for a player holding an ability, the ability
     screen instead. It is a little longer when someone has an ability to use.

   Every question has two parts (v2.6.0)
   - A reading window first: the question alone, with grey shapes where the answers will be. Nobody
     can answer yet, so reading slowly costs nothing. A flat LQG.READ_MS (5 s) for every question as
     of v2.6.0b — it was 5-9 s by length, which made the wait itself unpredictable and made Freeze
     worth more against a long question than a short one.
   - Then the answers appear and the clock starts. R.readAt is when the question appeared, R.qAt when
     answering opened. Scoring and Extra Time measure from qAt; the attack cards measure from readAt
     (v2.6.0b — see attackFrom).

   Abilities (LQ_CARDS) — who gets a card (v2.6.0)
   - Every LQG.EVERY_N (3) questions, EVERY player gets one from LQ_EVERY_POOL, streak or no streak.
     Before v2.6.0 only streak holders and last place ever got one, so a student who never got three
     in a row finished the whole game without using a single ability.
   - 3 right answers in a row deals one from LQ_STREAK_POOL, which keeps the cards that cost a rival
     points or seconds (Steal, Freeze) as something earned. Steal is never dealt to the leader.
     Very rarely the secret card instead.
   - LQG.LAST_RUN (4) questions stuck in last place deals Blizzard, the comeback card. It was every
     2 questions before v2.6.0, which meant it arrived after almost every question.
   - Cards are used in the break and act on the next question (Steal acts at once). Hold 2 at most.

   The thirteen cards
   - Attack:  Freeze (one player, 5 s) · Blizzard (everyone else, 3 s) · Blackout (one player, 7.5 s)
              · Steal (10% of a rival's points) · Silence (v2.6.0d: cancels everything one player
              played this break — even a Steal or a Mirror — and locks them until after next question)
              Two opposite attacks, as of v2.6.0d:
              - Freeze / Blizzard measure from qAt (answers open): the victim READS the question with
                everyone else, then cannot ANSWER for the duration once the options appear. "You can
                see it, you just can't touch it."
              - Blackout measures from readAt (question appears): it HIDES the question for 7.5 s
                (the whole reading window plus 2.5 s into the answer clock) but leaves the tiles live,
                so the victim can guess blind or wait. "You can touch it, you just can't see it."
              History: v2.6.0b moved all three to readAt so a freeze bit into reading; v2.6.0d moved
              Freeze and Blizzard back to qAt, on Kanji's call, so Freeze blocks answering instead.
   - Defend:  Shield (streak survives a wrong answer) · Mirror (sends the next attack back)
   - Help:    50/50 · Extra Time (+5 s) · Second Chance (change your answer once) · Sanad's Whisper
   - Risk:    Double Points (x2) · Double or Nothing (x3 if right, -400 if wrong, never below zero)

   Who is still here (v2.6.0)
   - Every device refreshes its own j:<id> record every LQG.BEAT_MS, and says left:true when the
     player goes. The host counts out anyone silent for LQG.GONE_MS. Their score stays on the
     leaderboard, but the round no longer waits for them — before this a player who closed their tab
     left the game running the full timer on every question for the rest of the game.

   Question types, all made from the set's own cards: multiple choice, true/false, type the answer
   (small typos still count), reverse (see the answer, pick the question), and one lightning round
   (8 seconds, double points) in a mixed game.

   Accessibility: follows Reduce Motion (no shaking, flying or counting animations) and High Contrast;
   keys 1-4 answer, Enter sends a typed answer; results are announced to screen readers.
   ===================================================================================================== */

const LQG = {
  COUNTDOWN_MS: 4200,
  // v2.6.0b: 2500 -> 4500. The reveal screen carries the right answer and the one-line explanation,
  // which is the part of a quiz a student actually learns from, and 2.5 s was not long enough to
  // read it before the leaderboard slid over the top of it.
  REVEAL_MS: 4500,
  BREAK_MS: 6000,
  // v2.6.0c: 9000 -> 7000. The break runs long whenever ANYONE holds a card, which at EVERY_N 2 is
  // nearly every break — so the old 9 s would have added ~3 s to most breaks, undoing the pacing cut.
  // The card descriptions are one line each now, so 7 s is enough to read one and choose.
  BREAK_ABILITY_MS: 7000,
  FINAL_BREAK_MS: 5000,
  FREEZE_MS: 5000,
  EXTRA_MS: 5000,
  HAND_MAX: 2,
  SECRET_CHANCE: 0.06,
  // v2.6.0 abilities.
  // FREEZE_MS went 3000 -> 5000: Freeze now picks one player and stops them for 5 seconds.
  // BLIZZARD_MS is the last-place card, which stops EVERYONE ELSE, so it is shorter and rarer.
  // EVERY_N gives a card to every player that often, so a student who never gets a streak still
  // gets to use abilities — before this only streak holders and last place ever saw one.
  // LAST_RUN went 2 -> 4 because the comeback card was arriving after almost every question.
  FREEZE_MAX: 7000,
  BLIZZARD_MS: 3000,
  /* v2.6.0c Blackout, measured like the other two from the moment the question appears. 7500 = the
     whole 5 s reading window plus 2500 over the start of the answer clock. What makes it a different
     card from Freeze rather than a longer one: it hides the QUESTION, never the answers, so for that
     last 2.5 s the victim is looking at four live buttons and no question. They can guess at once or
     wait it out and answer properly with 2.5 s less clock. Freeze is a tax; this is a choice.
     Its own cap, because DARK_MS alone is already above FREEZE_MAX. */
  DARK_MS: 7500,
  DARK_OVER: 2500,
  DARK_MAX: 11000,
  GAMBLE_MULT: 3,
  GAMBLE_LOSS: 400,
  // v2.6.0c: EVERY_N 3 -> 2. Deliberately more chaotic — a card in nearly every break.
  // LAST_RUN stays at 4: Blizzard hits the whole room, and a common Blizzard is just noise.
  EVERY_N: 2,
  LAST_RUN: 4,
  // v2.6.0 presence. Every device refreshes its own j:<id> record every BEAT_MS while it is in the
  // game. The host treats a player with no sign of life for GONE_MS as gone, so a player who closed
  // the tab, lost signal or walked out stops holding up the round.
  // v2.6.0b: 6000/24000 -> 5000/15000. A clean leave (closing the tab) is still instant, because the
  // leaving device writes left:true — the timeout is only for a crash, a locked phone or lost signal.
  // At 24 s a player who dropped during question 3 was still a legal freeze target in the break after
  // question 4, so the card was spent on nobody. Three missed beats is still slack enough for a phone
  // on a weak connection.
  BEAT_MS: 5000,
  GONE_MS: 15000,
  // v2.6.0 reading phase. Every question is now shown on its own first, with the answers hidden, and
  // only then do the options appear and the clock start. Before this the options and the countdown
  // arrived together, so the quickest reader had answered before a slower reader had finished the
  // question — which rewarded reading speed rather than knowing the material.
  // v2.6.0b: a flat 5 s for every question. The length-based 5-9 s window meant the wait before a long
  // question was itself unpredictable, and the whole round felt slow; the answer clock absorbs the
  // difference instead.
  READ_MS: 5000,
  LIGHTNING_SECS: 8,
};

/* v2.6.0b: every description rewritten to one short line — who it hits and for how long, nothing
   else. These are read in a few seconds during a break, on a phone, by a student who wants to get
   back to the game, and the old two-sentence rules text simply was not read. `desc` is what shows on
   the card in your hand; `short` is the line under the big "New ability!" card. Anything that needed
   a second sentence to explain was a sign the card itself was too complicated. */
const LQ_CARDS = {
  freeze: { name: "Freeze", icon: "❄️", tone: "ice", target: "any", foe: true, desc: "Stop a player answering for 5 seconds.", short: "Block answering · 5 s" },
  blizzard: { name: "Blizzard", icon: "🌨️", tone: "ice", foe: true, desc: "Stop everyone else answering for 3 seconds.", short: "Block the room · 3 s" },
  blackout: { name: "Blackout", icon: "🌑", tone: "dark", target: "any", foe: true, desc: "Hides their question — they guess or wait.", short: "Hide a question · 7.5 s" },
  mirror: { name: "Mirror", icon: "🪞", tone: "glass", desc: "The next attack on you bounces back.", short: "Bounce the next attack" },
  double: { name: "Double Points", icon: "⚡", tone: "gold", desc: "Double points on your next right answer.", short: "×2 next right answer" },
  gamble: { name: "Double or Nothing", icon: "🎲", tone: "rose", desc: "Next question: ×3 if right, −400 if wrong.", short: "×3 if right, −400 if wrong" },
  fifty: { name: "50/50", icon: "✂️", tone: "violet", desc: "Removes two wrong answers.", short: "Removes 2 wrong answers" },
  shield: { name: "Shield", icon: "🛡️", tone: "mint", desc: "Your streak survives one wrong answer.", short: "Streak survives one miss" },
  second: { name: "Second Chance", icon: "🔁", tone: "teal", desc: "Change your answer after you lock it in.", short: "Change a locked answer" },
  time: { name: "Extra Time", icon: "⏳", tone: "lime", desc: "+5 seconds on the next question.", short: "+5 seconds for you" },
  steal: { name: "Steal", icon: "🦊", tone: "fox", target: "above", foe: true, desc: "Take 10% of the points of someone ahead.", short: "Take 10% from a rival" },
  // v2.6.0d: Kanji's idea — lock a rival out of their abilities. See useCard for the rules.
  silence: { name: "Silence", icon: "🤐", tone: "mute", target: "any", foe: true, desc: "Cancel a player's abilities and lock them out.", short: "Cancel & lock abilities" },
  sanad: { name: "Sanad's Whisper", icon: "✨", tone: "secret", secret: true, desc: "Sanad lights up the right answer.", short: "Sanad shows the way" },
};
/* Which cards come from where.
   - STREAK: three right in a row. Keeps the two cards that can take points or time off a rival,
     because those should be earned.
   - EVERY: v2.6.0, the card every player gets every LQG.EVERY_N questions whether or not they are on
     a streak. Gentler on the whole: it can slow a rival down but never costs anyone points. */
const LQ_STREAK_POOL = ["double", "fifty", "shield", "time", "steal", "freeze", "gamble"];
const LQ_EVERY_POOL = ["fifty", "shield", "time", "second", "blackout", "mirror", "double", "gamble", "silence"];
const LQ_TYPE_LABEL = { mc: "Multiple choice", tf: "True or false", type: "Type the answer", rev: "Reverse" };

/* Reading time for one question. v2.6.0b: a flat LQG.READ_MS for every question, replacing the
   5-9 s window that scaled with the length of the prompt. Two reasons. A variable wait is a wait a
   player cannot plan around — you did not know whether the answers were two seconds away or six.
   And the freeze cards now run during this window (see startRound), so a window whose length changed
   from question to question made Freeze worth five seconds against one player and two against
   another. One number, the same for everybody, every question. */
function lqgReadMs(cfg) {
  // v2.7.0: the host can shorten or lengthen the reading window per quiz. No setting = LQG.READ_MS.
  const v = cfg && +cfg.readMs;
  return Number.isFinite(v) && v >= 0 ? v : LQG.READ_MS;
}

/* v2.7.0 — the v2.6.0 ability rules were fixed constants, so a host could not change how often
   cards arrive, how many a player may hold, or turn them off. Everything the dealer needs now
   comes through H.cfg, and anything the host did not set keeps its v2.6.0 value, so a quiz
   hosted without touching the settings plays exactly as it did before. */
function lqgRule(cfg, key, fallback) {
  const v = cfg && +cfg[key];
  return Number.isFinite(v) ? v : fallback;
}
function lqgAbilitiesOn(cfg) {
  return !(cfg && cfg.abilities === false);
}
/* The pool the host allows. An empty or missing list means "all of them", which is v2.6.0. */
function lqgPool(cfg, pool) {
  const allow = cfg && Array.isArray(cfg.cards) ? cfg.cards : null;
  if (!allow || !allow.length) return pool;
  const kept = pool.filter((c) => allow.indexOf(c) !== -1);
  return kept.length ? kept : pool;
}

/* v2.6.0: true/false used to get 0.6 x the question time with an 8-second floor, which several of the
   written course-set statements could not be read, judged and answered inside. It is now 0.8 with a
   9-second floor. True/false still runs shorter than multiple choice, because there are only two
   options to weigh, but it is no longer the tightest question in the game.
   v2.6.0b: floor 10 -> 9, to go with the shorter base time; the 5 s reading window now carries the
   reading, so the answer clock only has to cover deciding. */
function lqgTfSecs(base) {
  return Math.max(9, Math.round(base * 0.8));
}

/* ---------- small helpers ---------- */
const lqgEsc = (s) =>
  typeof hmEsc === "function"
    ? hmEsc(String(s == null ? "" : s))
    : String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const lqgFmt = (n) => (Math.round(+n || 0)).toLocaleString("en-US");
const lqgLessMotion = () => !!(window.ccpLessMotion && window.ccpLessMotion());
function lqgRng(seed) {
  let s = (Math.abs(Math.floor(+seed || 1)) % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
function lqgShuffle(arr, seed) {
  const a = [...arr],
    rnd = lqgRng(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function lqgInitials(name) {
  const n = String(name || "?").trim();
  return typeof initials === "function" ? initials(n || "?") : n.slice(0, 2).toUpperCase();
}
function lqgColor(name) {
  return typeof pcolor === "function" ? pcolor(String(name || "?")) : "#4f46e5";
}

/* ---------- typed answers: forgiving comparison ---------- */
function lqgNorm(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[–—]/g, "-")
    .replace(/[“”"'’`]/g, "")
    .replace(/[^a-z0-9؀-ۿ\s-]+/g, " ")
    .replace(/-/g, " ")
    .replace(/\b(the|a|an)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function lqgLev(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function lqgAccepts(answer) {
  const out = new Set();
  const add = (x) => {
    const n = lqgNorm(x);
    if (n) out.add(n);
  };
  const a = String(answer || "");
  add(a);
  add(a.replace(/\([^)]*\)/g, " ")); // "Recognizer (parser)" -> "recognizer"
  (a.match(/\(([^)]*)\)/g) || []).forEach((p) => add(p.slice(1, -1))); // -> "parser"
  a.split(/\s*(?:\/|,|\bor\b)\s*/i).forEach(add);
  const num = lqgNorm(a).match(/^(\d+)\s+[a-z]+$/); // "32 bits" -> "32"
  if (num) add(num[1]);
  return [...out];
}
function lqgJudgeText(text, accepts) {
  const t = lqgNorm(text);
  if (!t) return false;
  return (accepts || []).some((a) => {
    if (a === t) return true;
    if (/^\d+$/.test(a)) return t.split(" ").includes(a);
    const allowed = a.length >= 10 ? 2 : a.length >= 6 ? 1 : 0; // short words must be exact
    return allowed > 0 && lqgLev(a, t) <= allowed;
  });
}
function lqgTypeable(answer) {
  const n = lqgNorm(answer);
  return !!n && n.length <= 24 && n.split(" ").length <= 3;
}
// a written question's own answers: capital letters never matter, but the spelling must be right
// (a number also counts inside a short answer: "3 fonts" for "3")
function lqgJudgeStrict(text, accepts) {
  const t = lqgNorm(text);
  if (!t) return false;
  return (accepts || []).some((a) => a === t || (/^\d+$/.test(a) && t.split(" ").includes(a)));
}
// a card written as a question of its own type (js/course-sets.js), or null for a plain flashcard
function lqgKind(card) {
  if (!card || !card.kind) return null;
  const a = String(card.a || "").trim();
  if (card.kind === "tf") return /^(true|false)$/i.test(a) ? "tf" : null;
  if (card.kind === "type") return a ? "type" : null;
  if (card.kind === "mc") return Array.isArray(card.opts) && card.opts.map((o) => String(o).trim()).includes(a) ? "mc" : null;
  return null;
}
// 50/50 on a typed answer: the first letter of every word, "Backus–Naur Form" -> "B•••••–N••• F•••".
// strong (Sanad's Whisper): the first half of all the letters, "Lexeme" -> "Lex•••"
function lqgHint(answer, strong) {
  const a = String(answer || "").replace(/\([^)]*\)/g, "").trim() || String(answer || "");
  const isL = (ch) => /[A-Za-z0-9؀-ۿ]/.test(ch || "");
  const letters = a.split("").filter(isL).length;
  const most = Math.max(0, letters - 1); // never the whole answer (a one-character answer like "0" stays hidden)
  let seen = 0,
    shown = 0;
  return a
    .split("")
    .map((ch, k) => {
      if (!isL(ch)) return ch;
      seen++;
      const wordStart = k === 0 || !isL(a[k - 1]);
      const show = (strong ? seen <= Math.ceil(letters / 2) : wordStart) && shown < most;
      if (show) shown++;
      return show ? ch : "•";
    })
    .join("");
}

/* ---------- the questions (built by the host from the set) ---------- */
function lqgBuildPlan(set, cfg) {
  const all = (set.cards || []).filter((c) => c && String(c.q || "").trim() && String(c.a || "").trim());
  const byIdx = (i) => set.cards && set.cards[i];
  let list = (cfg.orderArr || []).map(byIdx).filter((c) => c && String(c.q || "").trim() && String(c.a || "").trim());
  if (!list.length) list = all.slice(0, Math.max(1, Math.min(5, all.length)));
  if (!list.length) list = [{ q: "Ready to play?", a: "Yes" }];
  const seed = +cfg.seed || 1;
  const mixed = cfg.types !== "mc";
  const n = list.length;
  const distinctQs = new Set(all.map((c) => String(c.q).trim())).size;
  // written questions keep their own type; their lightning round is the card marked for it (if any)
  const written = list.some((c) => lqgKind(c));
  const lightningAt = written
    ? mixed
      ? list.findIndex((c) => c.lightning && (lqgKind(c) === "mc" || lqgKind(c) === "tf"))
      : -1
    : mixed && n >= 4
      ? Math.min(n - 1, Math.max(2, Math.round(n * 0.6)))
      : -1;
  const rnd = lqgRng(seed * 7 + 3);

  const types = [];
  list.forEach((card, i) => {
    const own = lqgKind(card);
    if (own) return types.push(own);
    if (!mixed || i === 0 || i === lightningAt) return types.push("mc");
    const revOk = distinctQs >= 4 && String(card.q).length <= 110 && String(card.a).length <= 80;
    let pool = [
      ["mc", 3],
      ["tf", 2.3],
      ["rev", revOk ? 2 : 0],
      ["type", lqgTypeable(card.a) ? 2 : 0],
    ].filter((p) => p[1] > 0);
    // no type three times in a row, and less of the type we just had
    const p1 = types[i - 1],
      p2 = types[i - 2];
    pool = pool.map(([t, w]) => [t, t === p1 && t === p2 ? 0 : t === p1 ? w * 0.35 : w]).filter((p) => p[1] > 0);
    const total = pool.reduce((s, p) => s + p[1], 0);
    let x = rnd() * total;
    for (const [t, w] of pool) {
      if ((x -= w) <= 0) return types.push(t);
    }
    types.push(pool.length ? pool[pool.length - 1][0] : "mc");
  });
  // a mixed game of 5+ always shows at least one true/false and one other kind
  if (mixed && n >= 5 && !written) {
    const free = types.map((t, i) => i).filter((i) => i !== 0 && i !== lightningAt);
    if (!types.includes("tf") && free.length) types[free[free.length - 1]] = "tf";
    if (!types.some((t) => t === "type" || t === "rev")) {
      const k = free.find((i) => types[i] === "mc" && lqgTypeable(list[i].a));
      if (k !== undefined) types[k] = "type";
    }
  }

  const pub = [],
    key = [];
  list.forEach((card, i) => {
    const b = lqgBuildQ(set, all, card, types[i], i, seed, cfg, i === lightningAt);
    pub.push(b.pub);
    key.push(b.key);
  });
  return { pub, key };
}

function lqgBuildQ(set, all, card, type, i, seed, cfg, lightning) {
  const b = lqgBuildQ0(set, all, card, type, i, seed, cfg, lightning);
  b.pub.cardId = card.id || null;
  return b;
}
/* v2.6.0b: the answer clock was cut across the board, because v2.6.0 had added a 5 s reading window
   in front of every question without taking anything off the back. A 20 s multiple-choice question
   had become a 25 s question, and the rounds dragged. The base default is now 15 s, and the per-type
   additions came down with it: typed answers +6 (was +10), reverse +3 (was +5), a picture +6 (was
   +10, and the picture is now on screen during the reading window anyway). The reading window carries
   the reading; the answer clock only has to carry the deciding. */
function lqgBuildQ0(set, all, card, type, i, seed, cfg, lightning) {
  const base = Math.max(5, Math.min(120, +cfg.secs || 15));
  const s = seed * 37 + i * 101;
  if (lqgKind(card)) return lqgBuildWritten(card, lqgKind(card), s, base, cfg, lightning);
  if (type === "tf") {
    const others = [...new Set(all.map((c) => String(c.a).trim()))].filter((a) => a !== String(card.a).trim());
    const truthy = !others.length || lqgRng(s)() < 0.5;
    const shown = truthy ? card.a : others[Math.floor(lqgRng(s + 5)() * others.length)];
    return {
      pub: { type: "tf", prompt: card.q, shown, opts: ["True", "False"], secs: lightning ? LQG.LIGHTNING_SECS : lqgTfSecs(base), lightning: !!lightning },
      key: { correct: truthy ? 0 : 1, answer: card.a },
    };
  }
  if (type === "type") {
    return {
      pub: { type: "type", prompt: card.q, secs: base + 6 },
      key: { answer: card.a, accept: lqgAccepts(card.a) },
    };
  }
  if (type === "rev") {
    const otherQs = [...new Set(all.map((c) => String(c.q).trim()))].filter((q) => q !== String(card.q).trim());
    const opts = lqgShuffle([card.q, ...lqgShuffle(otherQs, s + 9).slice(0, 3)], s + 13);
    return { pub: { type: "rev", prompt: card.a, opts, secs: base + 3 }, key: { correct: opts.indexOf(card.q), answer: card.q } };
  }
  const opts = typeof lqBuildOptions === "function" ? lqBuildOptions(set, card, s) : lqgShuffle([card.a], s);
  return {
    pub: { type: "mc", prompt: card.q, opts, secs: lightning ? LQG.LIGHTNING_SECS : base, lightning: !!lightning },
    key: { correct: opts.indexOf(card.a), answer: card.a },
  };
}

// a written question: its own options, statement or one-word answer, picture and explanation.
// Standard mode uses the seconds written on the card; Custom mode uses the host's seconds.
function lqgBuildWritten(card, kind, s, base, cfg, lightning) {
  const pic = card.img ? { img: String(card.img), alt: String(card.alt || "") } : {};
  const why = String(card.why || "");
  const own = +card.secs > 0 && cfg.cardSecs ? Math.max(5, Math.min(120, Math.round(+card.secs))) : 0;
  const plus = card.img && !own ? 6 : 0; // a picture needs a little longer — but it is on screen during the reading window too
  if (kind === "tf") {
    const isTrue = /^true$/i.test(String(card.a).trim());
    const secs = lightning ? LQG.LIGHTNING_SECS : own || lqgTfSecs(base) + plus;
    return {
      pub: { type: "tf", stmt: true, prompt: card.q, opts: ["True", "False"], secs, lightning: !!lightning, ...pic },
      key: { correct: isTrue ? 0 : 1, answer: isTrue ? "True" : "False", why },
    };
  }
  if (kind === "type") {
    const accept = [...new Set([...lqgAccepts(card.a), ...(card.accept || []).map(lqgNorm)].filter(Boolean))];
    return {
      pub: { type: "type", strict: true, prompt: card.q, secs: own || base + 6 + plus, ...pic },
      key: { answer: String(card.a), accept, strict: true, why },
    };
  }
  const opts = lqgShuffle([...new Set(card.opts.map((o) => String(o).trim()).filter(Boolean))], s + 3);
  return {
    pub: { type: "mc", prompt: card.q, opts, secs: lightning ? LQG.LIGHTNING_SECS : own || base + plus, lightning: !!lightning, ...pic },
    key: { correct: opts.indexOf(String(card.a).trim()), answer: String(card.a), why },
  };
}

/* ---------- sound: tiny synthesised effects (no files), with a mute switch ---------- */
const LQSound = (() => {
  let ctx = null;
  let on = true;
  try {
    on = localStorage.getItem("ccp.lqSound") !== "off";
  } catch (_) {}
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      try {
        ctx = new C();
      } catch (_) {
        return null;
      }
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  }
  function tone(f, dur, type = "sine", vol = 0.12, when = 0, f2 = 0) {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + when;
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }
  function noise(dur, vol = 0.08, when = 0, freq = 3000) {
    const c = ac();
    if (!c) return;
    const len = Math.floor(c.sampleRate * dur),
      buf = c.createBuffer(1, len, c.sampleRate),
      d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource(),
      flt = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = buf;
    flt.type = "bandpass";
    flt.frequency.value = freq;
    g.gain.value = vol;
    src.connect(flt).connect(g).connect(c.destination);
    src.start(c.currentTime + when);
  }
  const FX = {
    count: () => tone(660, 0.12, "square", 0.06),
    go: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, "triangle", 0.1, i * 0.06)),
    tick: () => tone(1200, 0.05, "square", 0.04),
    lock: () => tone(520, 0.1, "triangle", 0.09, 0, 780),
    right: () => [659, 831, 988, 1319].forEach((f, i) => tone(f, 0.22, "triangle", 0.11, i * 0.07)),
    wrong: () => (tone(220, 0.32, "sawtooth", 0.07, 0, 140), tone(180, 0.32, "sawtooth", 0.05, 0.05, 110)),
    card: () => [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.18, "sine", 0.09, i * 0.06)),
    use: () => (tone(300, 0.25, "sawtooth", 0.05, 0, 1200), noise(0.25, 0.05, 0, 2400)),
    freeze: () => (noise(0.6, 0.12, 0, 6000), tone(1800, 0.4, "sine", 0.05, 0.05, 900)),
    crack: () => (noise(0.18, 0.14, 0, 1600), noise(0.12, 0.1, 0.08, 4200)),
    steal: () => [880, 660, 990].forEach((f, i) => tone(f, 0.12, "square", 0.05, i * 0.08)),
    whoosh: () => noise(0.35, 0.06, 0, 900),
    podium: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, 0.3, "triangle", 0.1, i * 0.14)),
    up: () => tone(700, 0.08, "sine", 0.05, 0, 1100),
  };
  return {
    play(name) {
      if (on && FX[name]) {
        try {
          FX[name]();
        } catch (_) {}
      }
    },
    unlock: () => on && ac(),
    isOn: () => on,
    toggle() {
      on = !on;
      try {
        localStorage.setItem("ccp.lqSound", on ? "on" : "off");
      } catch (_) {}
      if (on) ac();
      return on;
    },
  };
})();

/* ---------- visual effects: confetti and bursts on one canvas ---------- */
const LQFx = (() => {
  let cv = null,
    g = null,
    parts = [],
    raf = 0;
  const COLORS = ["#ff5f6d", "#ffc371", "#5b5bf7", "#22d3ee", "#34d399", "#f472b6", "#facc15", "#ffffff"];
  function attach(canvas) {
    cv = canvas;
    g = cv ? cv.getContext("2d") : null;
    size();
  }
  function size() {
    if (!cv) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.floor(innerWidth * dpr);
    cv.height = Math.floor(innerHeight * dpr);
    cv.style.width = innerWidth + "px";
    cv.style.height = innerHeight + "px";
    if (g) g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener("resize", size);
  function loop() {
    raf = 0;
    if (!g || !cv) return;
    g.clearRect(0, 0, innerWidth, innerHeight);
    const now = performance.now();
    parts = parts.filter((p) => now - p.t0 < p.life);
    parts.forEach((p) => {
      const k = (now - p.t0) / p.life;
      p.vy += p.grav;
      p.vx *= p.drag;
      p.vy *= p.drag;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      g.save();
      g.globalAlpha = Math.max(0, 1 - Math.pow(k, 3));
      g.translate(p.x, p.y);
      g.rotate(p.rot);
      g.fillStyle = p.c;
      if (p.shape === "txt") {
        g.font = `${p.size}px system-ui, "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
        g.fillText(p.txt, -p.size / 2, p.size / 2);
      } else if (p.shape === "circle") {
        g.beginPath();
        g.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        g.fill();
      } else g.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      g.restore();
    });
    if (parts.length) raf = requestAnimationFrame(loop);
  }
  function add(list) {
    if (lqgLessMotion() || !g) return;
    parts.push(...list);
    if (!raf) raf = requestAnimationFrame(loop);
  }
  function confetti(n = 160) {
    const W = innerWidth;
    add(
      Array.from({ length: n }, (_, i) => ({
        x: W * (0.1 + Math.random() * 0.8),
        y: -20 - Math.random() * 120,
        vx: (Math.random() - 0.5) * 6,
        vy: 2 + Math.random() * 4,
        grav: 0.09,
        drag: 0.992,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.3,
        size: 7 + Math.random() * 7,
        c: COLORS[i % COLORS.length],
        shape: Math.random() < 0.3 ? "circle" : "rect",
        life: 3200 + Math.random() * 1600,
        t0: performance.now() + Math.random() * 400,
      })),
    );
  }
  function burst(x, y, opts = {}) {
    const n = opts.n || 26,
      cols = opts.colors || COLORS;
    add(
      Array.from({ length: n }, (_, i) => {
        const a = (Math.PI * 2 * i) / n + Math.random() * 0.4,
          sp = (opts.speed || 6) * (0.5 + Math.random());
        return {
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (opts.lift || 2),
          grav: opts.grav == null ? 0.18 : opts.grav,
          drag: 0.97,
          rot: Math.random() * 6,
          vr: (Math.random() - 0.5) * 0.4,
          size: (opts.size || 8) * (0.6 + Math.random() * 0.8),
          c: cols[i % cols.length],
          shape: opts.txt ? "txt" : Math.random() < 0.5 ? "circle" : "rect",
          txt: opts.txt,
          life: opts.life || 1100,
          t0: performance.now(),
        };
      }),
    );
  }
  function clear() {
    parts = [];
    if (g) g.clearRect(0, 0, innerWidth, innerHeight);
  }
  return { attach, confetti, burst, clear, size };
})();

/* =====================================================================================================
   LQHost — runs on the host's device only. The single source of truth for the game.
   Keys it writes: plan, clock, board, res:<n>, eff:<n>, feed (and meta in the lobby).
   ===================================================================================================== */
const LQHost = (() => {
  let H = null;

  const now = () => LQNet.now();
  const name = (id) => (H && H.board.names[id]) || "Someone";

  function start({ code, set, cfg, me, myName }) {
    stop();
    const { pub, key } = lqgBuildPlan(set, cfg);
    H = {
      code,
      me,
      cfg,
      pub,
      key,
      rng: lqgRng((+cfg.seed || 1) * 13 + 7),
      clock: { startAt: now() + LQG.COUNTDOWN_MS, cur: -1, total: pub.length, rounds: [], final: false },
      board: {
        ids: [],
        names: {},
        scores: {},
        prev: {},
        streaks: {},
        best: {},
        hands: {},
        gone: {}, // v2.6.0: id -> true once this player left or went quiet; score stays, round does not wait
        silenced: {}, // v2.6.0d: id -> { until, by } — no abilities in any break up to and including round `until`
        refused: {}, // v2.6.0d: id -> [card ids the host turned down], so the phone puts them back in the hand
        rank: {},
        rankPrev: {},
        fx: null,
        round: -1,
        awards: null,
      },
      // private bookkeeping (not published)
      lastRun: {},
      sinceCard: {}, // v2.6.0: questions since this player last got any card
      worst: {},
      right: {},
      msSum: {},
      onOthers: {},
      beat: {}, // id -> when this device last showed a sign of life
      done: {}, // card ids already processed
      pending: [],
      steals: [], // v2.6.0d: Steals taken this break, so a Silence can give the points back
      recv: {}, // when the host first saw each answer
      effs: {},
      feed: [],
      feedSeq: 0,
      fxSeq: 0,
      cidSeq: 0,
      timer: null,
    };
    // everyone who joined the lobby (and the host)
    LQNet.keys("j:").forEach(([k, v]) => addPlayer(k.slice(2), v && v.name));
    addPlayer(me, myName);
    LQNet.put("plan", {
      v: 1,
      title: set.title || "Live Quiz",
      course: set.course || "",
      color: set.color || "#4f46e5",
      scoring: cfg.scoring || "speed",
      qs: pub,
      host: me,
      hostName: myName,
    });
    publishBoard();
    LQNet.put("feed", []);
    LQNet.put("clock", H.clock);
    LQNet.on(onNet);
    H.timer = setInterval(tick, 100);
  }

  function stop() {
    if (!H) return;
    clearInterval(H.timer);
    LQNet.off(onNet);
    H = null;
  }

  function addPlayer(id, nm) {
    if (!id || H.board.ids.includes(id)) return false;
    let base = String(nm || "Player").trim().slice(0, 40) || "Player",
      label = base,
      k = 2;
    const taken = new Set(Object.values(H.board.names));
    while (taken.has(label)) label = `${base} (${k++})`;
    H.board.ids.push(id);
    H.board.names[id] = label;
    H.board.scores[id] = 0;
    H.board.prev[id] = 0;
    H.board.streaks[id] = 0;
    H.board.best[id] = 0;
    H.board.hands[id] = [];
    H.board.gone[id] = false;
    H.beat[id] = now(); // joining counts as a sign of life
    return true;
  }

  function publishBoard() {
    LQNet.put("board", JSON.parse(JSON.stringify(H.board)));
  }

  /* ---------- v2.6.0: who is still here ----------
     Before this, a player who left stayed in board.ids for the rest of the game, so allAnswered()
     could never be true again and every later round ran its full timer waiting for someone who was
     not there. A player is counted out either because their device said so (they pressed Leave, or
     the page was closed) or because nothing has been heard from them for GONE_MS. Their score and
     their row on the leaderboard stay exactly as they were. */
  function markBeat(id) {
    if (!id) return;
    H.beat[id] = now();
    if (H.board.gone[id]) {
      H.board.gone[id] = false; // came back
      say(`${name(id)} is back`, "join", [id]);
    }
  }
  function markLeft(id) {
    if (!id || H.board.gone[id]) return false;
    H.board.gone[id] = true;
    H.beat[id] = 0;
    return true;
  }
  function isGone(id) {
    if (H.board.gone[id]) return true;
    const b = H.beat[id];
    return b != null && now() - b > LQG.GONE_MS;
  }
  // refresh the gone map from the clock; returns true when something changed
  function sweepGone() {
    let changed = false;
    H.board.ids.forEach((id) => {
      const g = isGone(id);
      if (!!H.board.gone[id] !== g) {
        H.board.gone[id] = g;
        changed = true;
        if (g) say(`${name(id)} dropped out — the round will not wait for them`, "info", [id]);
      }
    });
    return changed;
  }
  // everyone the game should still wait for
  function activeIds() {
    return H.board.ids.filter((id) => !H.board.gone[id]);
  }
  function say(msg, kind = "info", who = []) {
    H.feed.push({ n: ++H.feedSeq, msg, kind, who, at: now(), round: H.clock.cur });
    if (H.feed.length > 24) H.feed = H.feed.slice(-24);
    LQNet.put("feed", H.feed.slice(-14));
  }

  function ranks(scores) {
    const ids = [...H.board.ids].sort((a, b) => (scores[b] || 0) - (scores[a] || 0));
    const out = {};
    let r = 0,
      last = null;
    ids.forEach((id, i) => {
      if (scores[id] !== last) {
        r = i + 1;
        last = scores[id];
      }
      out[id] = r;
    });
    return out;
  }

  function answerOf(id, i) {
    const p = LQNet.get("p:" + id);
    return p && p.ans && p.ans[i];
  }
  function allAnswered(i) {
    const live = activeIds();
    return live.length > 0 && live.every((id) => !!answerOf(id, i));
  }

  function tick() {
    if (!H) return;
    const t = now(),
      c = H.clock;
    if (c.final) return;
    // v2.6.0: notice players who went quiet, about twice a second. Doing it here rather than on a
    // timer of its own means it runs on the same clock as the round it affects.
    if (t - (H.sweptAt || 0) > 2000) {
      H.sweptAt = t;
      if (sweepGone()) publishBoard();
    }
    if (c.cur < 0) {
      if (t >= c.startAt) startRound(0, c.startAt);
      return;
    }
    const R = c.rounds[c.rounds.length - 1]; // the list keeps only the last few rounds
    if (!R) return;
    if (!R.ended) {
      if (t >= R.endAt || (t >= R.qAt + 1200 && allAnswered(c.cur))) endRound(c.cur, t);
      return;
    }
    if (t >= R.nextAt) {
      if (c.cur + 1 >= c.total) finish();
      else startRound(c.cur + 1, R.nextAt);
    }
  }

  // what each waiting card does to question i
  function resolvePending(i) {
    const q = H.pub[i],
      k = H.key[i],
      effs = {},
      keep = [];
    const add = (id, patch) => (effs[id] = { ...(effs[id] || {}), ...patch });

    /* v2.6.0 Mirror. Who is holding a mirror has to be known before anything is aimed, because every
       card in this list was played during the same break — there is no running order to speak of. The
       first attack that lands on a mirror holder is sent back at whoever sent it, and that uses the
       mirror up, so a mirror stops one attack and not the whole round. */
    const mirrors = new Set(H.pending.filter((u) => u.card === "mirror").map((u) => u.id));
    const spent = new Set();
    const aim = (from, to) => {
      if (!to || to === from || !mirrors.has(to) || spent.has(to)) return to;
      spent.add(to);
      say(`${name(to)} mirrored ${name(from)}'s attack straight back 🪞`, "card", [from, to]);
      return from;
    };
    // freezing stacks up to FREEZE_MAX, so two attackers cannot put anyone out for the whole question
    const chill = (id, ms, by) => {
      if (!id) return;
      const cur = (effs[id] && effs[id].freeze) || null;
      add(id, { freeze: { ms: Math.min(LQG.FREEZE_MAX, (cur ? cur.ms : 0) + ms), by: cur ? cur.by + " & " + by : by } });
    };
    const darken = (id, ms, by) => {
      if (!id) return;
      const cur = (effs[id] && effs[id].dark) || null;
      add(id, { dark: { ms: Math.min(LQG.DARK_MAX, (cur ? cur.ms : 0) + ms), by: cur ? cur.by + " & " + by : by } });
    };

    H.pending.forEach((u) => {
      switch (u.card) {
        case "freeze":
          chill(aim(u.id, u.target), LQG.FREEZE_MS, name(u.id));
          break;
        case "blizzard":
          // the whole room except the player who used it; a mirror holder sends their share back
          activeIds().forEach((t) => {
            if (t !== u.id) chill(aim(u.id, t), LQG.BLIZZARD_MS, name(u.id));
          });
          break;
        case "blackout":
          darken(aim(u.id, u.target), LQG.DARK_MS, name(u.id));
          break;
        case "mirror":
          add(u.id, { mirror: true }); // for the badge; the redirect above is the real work
          break;
        case "double":
          add(u.id, { double: true });
          break;
        case "gamble":
          add(u.id, { gamble: true });
          break;
        case "second":
          add(u.id, { second: true });
          break;
        case "shield":
          add(u.id, { shield: true });
          break;
        case "time":
          add(u.id, { extraMs: LQG.EXTRA_MS });
          break;
        case "fifty":
          if (q.type === "tf") keep.push(u); // nothing to remove on true/false: wait for the next question
          else if (q.type === "type") add(u.id, { hint: lqgHint(k.answer, false), fifty: true });
          else {
            const wrong = q.opts.map((_, x) => x).filter((x) => x !== k.correct);
            add(u.id, { hide: lqgShuffle(wrong, (+H.cfg.seed || 1) + i * 7 + 1).slice(0, 2), fifty: true });
          }
          break;
        case "sanad":
          if (q.type === "type") add(u.id, { hint: lqgHint(k.answer, true), sanad: true });
          else add(u.id, { glow: k.correct, sanad: true });
          break;
      }
    });
    H.pending = keep;
    return effs;
  }

  function startRound(i, at) {
    const q = H.pub[i];
    const effs = resolvePending(i);
    H.effs[i] = effs;
    const anyExtra = Object.values(effs).some((e) => e.extraMs);
    // v2.6.0: `at` is when the QUESTION appears; qAt, when answering opens, is readMs later.
    // v2.6.0b: Freeze, Blizzard and Blackout now run from readAt, not qAt. Before this they began
    // only once the answers opened, by which time the victim had already read the question at their
    // leisure and spent the frozen seconds deciding — so being frozen cost a little speed and nothing
    // else. Running the same seconds over the reading window instead means the victim comes to the
    // question cold and has to read it against the clock, which is what the card is supposed to do.
    // Scoring and extra time still measure from qAt; only the two attack windows moved.
    const readMs = lqgReadMs(H.cfg); // v2.7.0: the host's reading window, not a constant
    const qAt = at + readMs;
    const baseEnd = qAt + q.secs * 1000;
    const R = { i, readAt: at, readMs, qAt, baseEnd, endAt: baseEnd + (anyExtra ? LQG.EXTRA_MS : 0), ended: false };
    H.clock.cur = i;
    H.clock.rounds.push(R);
    if (H.clock.rounds.length > 4) H.clock.rounds = H.clock.rounds.slice(-4); // clients only need the latest
    LQNet.put("eff:" + i, effs);
    LQNet.put("clock", H.clock);
  }

  function judge(i, a) {
    const q = H.pub[i],
      k = H.key[i];
    if (!a) return false;
    if (q.type === "type") return k.strict ? lqgJudgeStrict(a.text, k.accept) : lqgJudgeText(a.text, k.accept);
    return a.pick === k.correct;
  }

  function endRound(i, t) {
    const c = H.clock,
      R = c.rounds[c.rounds.length - 1],
      q = H.pub[i],
      k = H.key[i],
      b = H.board;
    R.ended = true;
    R.endAt = Math.min(R.endAt, Math.max(t, R.qAt));
    R.revealEnd = R.endAt + LQG.REVEAL_MS;
    sweepGone(); // v2.6.0: settle who is still here before the round is scored
    const live = activeIds();
    const res = { i, correct: k.correct == null ? null : k.correct, answer: k.answer, why: k.why || "", per: {}, answered: 0, right: 0, total: live.length };
    const effs = H.effs[i] || {};
    b.prev = { ...b.scores };
    b.rankPrev = { ...b.rank };
    b.fx = null;
    b.ids.forEach((id) => {
      const a = answerOf(id, i),
        e = effs[id] || {};
      const limit = q.secs * 1000 + (e.extraMs || 0);
      let ok = false,
        gain = 0,
        ms = null,
        streak = b.streaks[id] || 0,
        shielded = false,
        mult = 1;
      if (a) {
        res.answered++;
        ok = judge(i, a);
        // the answer's own time on the shared clock, but never before the question opened, and for a
        // frozen player never before the ice melted
        // v2.6.0b: the ice now starts at readAt, so it has usually melted by the time answering
        // opens; the clamp only bites when a stacked freeze runs past qAt.
        // v2.6.0d: a frozen player cannot answer until the ice melts, which is now freeze.ms after
        // qAt (answering opens), not after readAt — so their speed is counted from there at the
        // earliest. Everyone else is simply timed from qAt.
        const seen = (H.recv[id] && H.recv[id][i]) || t;
        const earliest = R.qAt + (e.freeze ? e.freeze.ms + 250 : 0);
        const at = Math.max(+a.at || seen, earliest);
        ms = Math.max(0, Math.min(limit, at - R.qAt));
      }
      if (ok) {
        res.right++;
        const base = H.cfg.scoring === "flat" ? 1000 : Math.round(1000 * (1 - 0.5 * (ms / limit)));
        streak += 1;
        mult = streak >= 5 ? 1.5 : streak >= 3 ? 1.2 : 1;
        if (q.lightning) mult *= 2;
        if (e.double) mult *= 2;
        if (e.gamble) mult *= LQG.GAMBLE_MULT; // v2.6.0 Double or Nothing: the half that pays
        gain = Math.round((base * mult) / 10) * 10;
        H.right[id] = (H.right[id] || 0) + 1;
        H.msSum[id] = (H.msSum[id] || 0) + ms;
      } else {
        // v2.6.0 Double or Nothing: the half that costs. Capped at what the player actually holds, so
        // a bad gamble can empty a score but can never put anyone into negative points.
        if (e.gamble) gain = -Math.min(LQG.GAMBLE_LOSS, b.scores[id] || 0);
        if (e.shield && streak > 0) shielded = true;
        else streak = 0;
      }
      b.streaks[id] = streak;
      b.best[id] = Math.max(b.best[id] || 0, streak);
      b.scores[id] = (b.scores[id] || 0) + gain;
      res.per[id] = {
        ok,
        gain,
        ms,
        streak,
        mult: Math.round(mult * 100) / 100,
        pick: a && a.pick != null ? a.pick : null,
        text: a && a.text != null ? String(a.text).slice(0, 60) : null,
        shielded,
        double: !!e.double,
        gamble: !!e.gamble,
        second: !!e.second,
      };
    });
    b.rank = ranks(b.scores);
    b.round = i;
    const last = i + 1 >= c.total;

    // who got what this round (only when there is a next question to use it on)
    // v2.6.0: a player who left must not be "last place" — the comeback card would go to nobody.
    const maxRank = live.length ? Math.max(...live.map((id) => b.rank[id])) : 0;
    const allTied = live.length < 2 || live.every((id) => b.rank[id] === 1);
    live.forEach((id) => {
      H.worst[id] = Math.max(H.worst[id] || 0, b.rank[id]);
      const isLast = !allTied && b.rank[id] === maxRank;
      H.lastRun[id] = isLast ? (H.lastRun[id] || 0) + 1 : 0;
      H.sinceCard[id] = (H.sinceCard[id] || 0) + 1;
      if (last) return;
      const per = res.per[id],
        hand = b.hands[id] || (b.hands[id] = []);
      let card = null,
        why = "";
      const draw = (pool) => {
        // v2.7.0: honour the host's chosen card list before anything else
        const allowed = lqgPool(H.cfg, pool);
        // the leader may not be handed Steal: there is nobody above them to take points from
        const usable = allowed.filter((x) => !(x === "steal" && b.rank[id] === 1));
        if (!usable.length) return null;
        return usable[Math.floor(H.rng() * usable.length)];
      };
      // v2.7.0: a host can switch ability cards off entirely and play a plain quiz.
      if (!lqgAbilitiesOn(H.cfg)) return;
      if (H.lastRun[id] >= lqgRule(H.cfg, "lastRun", LQG.LAST_RUN)) {
        // v2.6.0: the comeback card is now Blizzard, and comes after LAST_RUN questions in last place
        // rather than 2, because at 2 it was arriving after almost every question.
        card = "blizzard";
        why = "last";
        H.lastRun[id] = 0;
      } else if (per.ok && per.streak > 0 && per.streak % lqgRule(H.cfg, "streakN", 3) === 0) {
        why = "streak";
        card = H.rng() < LQG.SECRET_CHANCE ? "sanad" : draw(LQ_STREAK_POOL);
      } else if (H.sinceCard[id] >= lqgRule(H.cfg, "everyN", LQG.EVERY_N)) {
        // v2.6.0: everyone's turn. Before this a player who never got three right in a row and never
        // sat in last place finished the whole game without once using an ability.
        why = "turn";
        card = draw(LQ_EVERY_POOL);
      }
      if (!card) return;
      if (hand.length >= lqgRule(H.cfg, "handMax", LQG.HAND_MAX)) {
        // a turn card comes round often, so staying quiet about it beats repeating the same line
        if (why !== "turn") say(`${name(id)} earned a card but their hand is full`, "info", [id]);
        return;
      }
      hand.push({ cid: "c" + ++H.cidSeq + "-" + i, card, why, at: i });
      H.sinceCard[id] = 0;
      if (why === "last") say(`${name(id)} is last and gets a comeback card 🌨️`, "card", [id]);
      else if (why === "turn") say(`${name(id)} gets an ability card`, "card", [id]);
      else say(`${name(id)} is on a ${per.streak}-answer streak 🔥 and wins a card`, "card", [id]);
    });
    // a word about the round
    if (live.length >= 3 && res.right <= Math.max(1, Math.floor(live.length / 3)))
      say(`Only ${res.right} of ${live.length} got that one`, "info");
    live.forEach((id) => {
      if (res.per[id].streak === 5) say(`${name(id)} has 5 in a row 🔥🔥`, "streak", [id]);
    });

    const holds = live.some((id) => (b.hands[id] || []).length);
    R.nextAt = R.revealEnd + (last ? LQG.FINAL_BREAK_MS : holds ? LQG.BREAK_ABILITY_MS : LQG.BREAK_MS);
    LQNet.put("res:" + i, res);
    publishBoard();
    LQNet.put("clock", c);
  }

  function useCard(id, u) {
    const b = H.board,
      hand = b.hands[id] || [];
    const at = hand.findIndex((h) => h.cid === u.cid);
    if (at < 0) return;
    const card = hand[at].card,
      def = LQ_CARDS[card];
    // v2.6.0d Silence: checked by the host, not just greyed out on the phone — a phone that has not
    // received the latest board yet could still send a card. Refused, so it stays in the hand.
    // v2.6.0d: a refused card stays in the hand AND is listed in board.refused, so the player's phone —
    // which hid it the moment it was tapped — shows it again and it can be played later.
    const refuse = () => {
      const r = b.refused || (b.refused = {});
      const list = r[id] || (r[id] = []);
      if (!list.includes(u.cid)) list.push(u.cid);
      if (list.length > 6) list.shift();
      return publishBoard();
    };
    const sil = (b.silenced || {})[id];
    if (sil && sil.until >= H.clock.cur) return refuse();
    if (def.target) {
      /* v2.6.0b: the host checks `gone` here as well as the arena checking it in the picker. The
         picker is drawn from whatever board that player's device last received, so a player who
         dropped out a second ago can still be on screen as a target; without this check the card
         would be spent freezing an empty chair. sweepGone() first, so the answer is current rather
         than however stale the last round left it. Refusing leaves the card in the hand — the only
         cost is the tap. */
      sweepGone();
      const tgt = u.target;
      const okTarget =
        tgt && tgt !== id && b.ids.includes(tgt) && !b.gone[tgt] && (def.target !== "above" || (b.scores[tgt] || 0) > (b.scores[id] || 0));
      if (!okTarget) {
        if (tgt && b.gone[tgt]) say(`${name(tgt)} has left — ${name(id)} keeps their card`, "info", [id]);
        return refuse(); // nothing happened: the card stays in the hand
      }
    }
    hand.splice(at, 1);
    if (b.refused && b.refused[id]) b.refused[id] = b.refused[id].filter((c) => c !== u.cid);
    if (def.foe) H.onOthers[id] = (H.onOthers[id] || 0) + 1; // v2.6.0: Blizzard counts too, though it picks no target
    if (card === "steal") {
      const amount = Math.max(50, Math.round(((b.scores[u.target] || 0) * 0.1) / 10) * 10);
      const take = Math.min(amount, b.scores[u.target] || 0);
      b.scores[u.target] = (b.scores[u.target] || 0) - take;
      b.scores[id] = (b.scores[id] || 0) + take;
      b.rank = ranks(b.scores);
      b.fx = { n: ++H.fxSeq, kind: "steal", from: u.target, to: id, amount: take, at: now() };
      H.steals.push({ id, from: u.target, take, cid: u.cid, round: H.clock.cur });
      say(`${name(id)} stole ${lqgFmt(take)} points from ${name(u.target)} 🦊`, "steal", [id, u.target]);
    } else if (card === "silence") {
      /* v2.6.0d Silence — the card with the upper hand (Kanji: "this ability has to have the upper hand
         on other abilities"). Acts at once, like Steal, and does two things to the target:
         1. CANCELS everything they played THIS break, whatever it was and whoever tapped first:
            - queued cards (Freeze, Blizzard, Blackout, Mirror, Double, Shield, ...) are pulled out of
              the queue before they ever reach the next question;
            - a Steal they already took is reversed — the points go back;
            - a Silence they put on someone else is lifted.
            Mirror is NOT an exception: a Mirror they raised is cancelled like anything else, so it
            cannot bounce the Silence. Cancelled cards go back to their hand (and onto board.refused,
            so their phone shows them again) — cancelled, not destroyed.
         2. LOCKS them for the rest of this break and the whole next one (rounds up to clock.cur + 1).
         Only cards from this break are touched; a 50/50 still waiting from an earlier break (it skips
         true/false questions) stays. Two players racing to Silence each other: the first one lands,
         and the second is refused because they are already silenced. */
      const to = u.target,
        cur = H.clock.cur,
        undone = [];
      const giveBack = (cid, c) => {
        (b.hands[to] || (b.hands[to] = [])).push({ cid, card: c, why: "back", at: cur });
        const r = b.refused || (b.refused = {});
        const list = r[to] || (r[to] = []);
        if (!list.includes(cid)) list.push(cid);
        if (LQ_CARDS[c] && LQ_CARDS[c].foe) H.onOthers[to] = Math.max(0, (H.onOthers[to] || 0) - 1);
        undone.push(LQ_CARDS[c] ? LQ_CARDS[c].name : c);
      };
      H.pending = H.pending.filter((x) => {
        if (x.id !== to || x.round !== cur) return true;
        giveBack(x.cid, x.card);
        return false;
      });
      H.steals = H.steals.filter((st) => {
        if (st.id !== to || st.round !== cur) return true;
        b.scores[st.from] = (b.scores[st.from] || 0) + st.take;
        b.scores[to] = Math.max(0, (b.scores[to] || 0) - st.take);
        giveBack(st.cid, "steal");
        return false;
      });
      Object.keys(b.silenced || {}).forEach((v) => {
        const e = b.silenced[v];
        if (e && e.byId === to && e.round === cur) {
          delete b.silenced[v];
          giveBack(e.cid, "silence");
        }
      });
      b.rank = ranks(b.scores);
      (b.silenced || (b.silenced = {}))[to] = { until: cur + 1, by: name(id), byId: id, round: cur, cid: u.cid, cancelled: undone.length };
      b.fx = { n: ++H.fxSeq, kind: "silence", from: id, to, at: now() };
      say(`${name(id)} silenced ${name(to)} 🤐 — no abilities until after the next question`, "freeze", [id, to]);
      if (undone.length) say(`…and cancelled ${name(to)}'s ${undone.join(", ")} — back in their hand, locked`, "freeze", [id, to]);
    } else {
      H.pending.push({ id, card, target: u.target || null, cid: u.cid, round: H.clock.cur });
      b.fx = { n: ++H.fxSeq, kind: card, from: id, to: u.target || id, at: now() };
      if (card === "freeze") say(`${name(id)} froze ${name(u.target)} ❄️ for the next question`, "freeze", [id, u.target]);
      else if (card === "blizzard") say(`${name(id)} called a blizzard 🌨️ — everyone else is frozen next question`, "freeze", [id]);
      else if (card === "blackout") say(`${name(id)} blacked out ${name(u.target)}'s answers 🌑 for the next question`, "freeze", [id, u.target]);
      else if (card === "mirror") say(`${name(id)} is holding up a mirror 🪞`, "card", [id]);
      else if (card === "gamble") say(`${name(id)} is going double or nothing 🎲`, "card", [id]);
      else if (card === "second") say(`${name(id)} has a second chance 🔁 on the next question`, "card", [id]);
      else if (card === "sanad") say(`Sanad is whispering to ${name(id)}… ✨`, "card", [id]);
      else say(`${name(id)} used ${def.name} ${def.icon}`, "card", [id]);
    }
    publishBoard();
  }

  function onNet(k, v, src) {
    if (!H || H.clock.final) return;
    if (k.startsWith("j:")) {
      const id = k.slice(2);
      if (addPlayer(id, v && v.name)) {
        publishBoard();
        say(`${name(id)} joined the game`, "join");
        return;
      }
      // v2.6.0: the same key is now also the heartbeat, and carries left:true when the player goes.
      if (v && v.left) {
        if (markLeft(id)) {
          say(`${name(id)} left the game`, "info", [id]);
          publishBoard();
        }
      } else {
        const was = !!H.board.gone[id];
        markBeat(id);
        if (was) publishBoard();
      }
      return;
    }
    if (k.startsWith("p:") && v) {
      const id = k.slice(2);
      if (!H.board.ids.includes(id) && addPlayer(id, v.name)) publishBoard();
      markBeat(id); // v2.6.0: anyone still sending answers is plainly still here
      const t = now();
      const seen = H.recv[id] || (H.recv[id] = {});
      Object.keys(v.ans || {}).forEach((i) => {
        if (seen[i] == null) seen[i] = t;
      });
      /* v2.6.0d: an attempt is identified by card id AND the moment it was played. Keyed on the card
         id alone, a card the host REFUSED (silenced, target left, target no longer above you) was
         still marked done — so it could never be played again, and it sat in the hand for the rest
         of the game taking one of the two slots. Every attempt is still processed exactly once. */
      (v.uses || []).forEach((u) => {
        if (!u || !u.cid) return;
        const key = u.cid + "@" + (u.at || 0);
        if (H.done[key]) return;
        H.done[key] = true;
        useCard(id, u);
      });
    }
  }

  function finish() {
    const c = H.clock,
      b = H.board;
    c.final = true;
    c.finalAt = now();
    const ids = b.ids;
    const pickTop = (score, min) => {
      let best = null,
        bv = -Infinity;
      ids.forEach((id) => {
        const v = score(id);
        if (v == null || v < min) return;
        // a tie goes to the player with more points
        if (v > bv || (v === bv && best && (b.scores[id] || 0) > (b.scores[best] || 0))) {
          bv = v;
          best = id;
        }
      });
      return best ? { id: best, v: bv } : null;
    };
    const awards = [];
    const fast = pickTop((id) => (H.right[id] ? -(H.msSum[id] / H.right[id]) : null), -Infinity);
    if (fast) awards.push({ key: "fast", id: fast.id, title: "Fastest Finger", icon: "⚡", note: `${(-fast.v / 1000).toFixed(1)} s per right answer` });
    const streak = pickTop((id) => b.best[id] || 0, 3);
    if (streak) awards.push({ key: "streak", id: streak.id, title: "Longest Streak", icon: "🔥", note: `${streak.v} in a row` });
    const sharp = pickTop((id) => (H.right[id] === c.total ? b.scores[id] : null), 0);
    if (sharp) awards.push({ key: "sharp", id: sharp.id, title: "Sharpshooter", icon: "🎯", note: "Every answer right" });
    const comeback = pickTop((id) => (H.worst[id] || 0) - (b.rank[id] || 0), 2);
    if (comeback) awards.push({ key: "comeback", id: comeback.id, title: "Comeback", icon: "🚀", note: `Up ${comeback.v} places from #${H.worst[comeback.id]}` });
    const sab = pickTop((id) => H.onOthers[id] || 0, 1);
    if (sab) awards.push({ key: "sab", id: sab.id, title: "Mastermind", icon: "🦊", note: `${sab.v} card${sab.v > 1 ? "s" : ""} played on rivals` });
    b.awards = awards;
    b.prev = { ...b.scores };
    publishBoard();
    LQNet.put("clock", c);
    clearInterval(H.timer);
    // the lobby record says the game is over (Admin can see it), with everyone's final score
    try {
      const byName = {};
      ids.forEach((id) => (byName[b.names[id]] = b.scores[id] || 0));
      if (typeof saveQuizAccessMeta === "function") {
        const q = state.params && state.params.q;
        saveQuizAccessMeta(H.code, q && q.access, q ? lqSet(q.set) : null, q && q.sessionId, { status: "finished", scores: byName });
      }
    } catch (_) {}
  }

  // the host ends the game early (from the arena's menu)
  function endNow() {
    if (!H || H.clock.final) return;
    const c = H.clock,
      R = c.rounds[c.rounds.length - 1];
    if (R && !R.ended) endRound(c.cur, now());
    finish();
  }

  return { start, stop, endNow, running: () => !!H && !H.clock.final, code: () => (H ? H.code : null) };
})();

/* =====================================================================================================
   LQArena — the game screen on every device (the host's too). It never decides anything: it shows
   what the host published, and sends this player's answers and card uses (key p:<my id>).
   ===================================================================================================== */
const LQArena = (() => {
  let A = null;
  const $a = (sel) => (A && A.root ? A.root.querySelector(sel) : null);
  const $$a = (sel) => (A && A.root ? [...A.root.querySelectorAll(sel)] : []);
  const now = () => LQNet.now();
  const get = (k) => LQNet.get(k);
  const SHAPES = ["◆", "●", "▲", "■"];

  /* ---------- open / close ---------- */
  function enter(q) {
    if (A && A.code === q.code && document.getElementById("lq-arena")) {
      if (A.root) A.root.hidden = false;
      document.documentElement.classList.add("lqa-open");
      return;
    }
    leave();
    const myName = q.myName || (typeof lqMeName === "function" ? lqMeName() : "You");
    A = {
      code: q.code,
      me: LQNet.myId(),
      myName,
      isHost: !!q.host,
      root: null,
      key: "",
      screen: "",
      round: -1,
      upd: null,
      raf: 0,
      lastTick: 0,
      shownScore: 0,
      scoreAnim: null,
      dismissed: {},
      seenCards: new Set(),
      usedCids: new Set(),
      seenFeed: 0,
      seenFx: 0,
      boardPlayed: {},
      revealDone: -1,
      lockedRound: -1,
      secondUsed: {}, // v2.6.0: rounds on which Second Chance has already been spent
      changing: null, // v2.6.0: the round whose answer is currently being changed
      darkRound: -1,
      iceRound: -1,
      sel: null,
      tgt: null,
      menu: false,
      leaveAsk: false,
      unlockUntil: 0,
      lastSec: null,
    };
    LQNet.connect(q.code);
    const mine = get("p:" + A.me);
    A.rec = { name: myName, ans: { ...((mine && mine.ans) || {}) }, uses: [...((mine && mine.uses) || [])] };
    A.rec.uses.forEach((u) => A.usedCids.add(u.cid));
    if (!get("j:" + A.me)) LQNet.put("j:" + A.me, { name: myName, at: now() });
    lqaBeat(); // v2.6.0: start telling the host this device is here
    // Closing the tab, the browser or the whole phone is the commonest way to leave a quiz, and none
    // of them run leave(). pagehide fires for all three (and for the back button) on every browser
    // that matters, including Safari on iOS, where beforeunload does not.
    A.onHide = () => lqaBeat(true);
    window.addEventListener("pagehide", A.onHide);
    const feed = get("feed");
    A.seenFeed = Array.isArray(feed) && feed.length ? feed[feed.length - 1].n : 0;
    const board = get("board");
    A.seenFx = board && board.fx ? board.fx.n : 0;
    A.shownScore = board && board.scores ? board.scores[A.me] || 0 : 0;
    mount();
    LQNet.on(onNet);
    preloadPics(get("plan"));
    A.raf = requestAnimationFrame(frame);
  }

  function leave() {
    if (!A) return;
    if (A.onHide) window.removeEventListener("pagehide", A.onHide);
    cancelAnimationFrame(A.raf);
    LQNet.off(onNet);
    document.removeEventListener("keydown", onKey);
    const el = document.getElementById("lq-arena");
    if (el) el.remove();
    document.documentElement.classList.remove("lqa-open");
    LQFx.clear();
    A = null;
  }

  /* v2.6.0: one line to the host saying "still here" (or, with left, "not any more").
     It reuses the join key, so no new key had to be added to the relay, the BroadcastChannel path or
     localStorage; the host reads at/left from the same record it already watches. */
  function lqaBeat(left) {
    if (!A) return;
    A.beatAt = now();
    const prev = get("j:" + A.me) || {};
    LQNet.put("j:" + A.me, { ...prev, name: prev.name || A.myName || "Player", at: now(), left: !!left });
  }

  function mount() {
    let el = document.getElementById("lq-arena");
    if (!el) {
      el = document.createElement("div");
      el.id = "lq-arena";
      document.body.appendChild(el);
    }
    A.root = el;
    el.className = "lqa";
    el.hidden = false;
    el.setAttribute("role", "region");
    el.setAttribute("aria-label", "Live Quiz game");
    const plan = get("plan");
    const shapes = Array.from({ length: 14 }, (_, k) => {
      const x = (k * 53 + 7) % 100,
        y = (k * 37 + 11) % 100,
        d = 14 + ((k * 7) % 12),
        s = 18 + ((k * 13) % 34);
      return `<i style="left:${x}%;top:${y}%;font-size:${s}px;animation-duration:${d}s;animation-delay:-${k * 1.3}s">${SHAPES[k % 4]}</i>`;
    }).join("");
    el.innerHTML = `
      <div class="lqa-bg" aria-hidden="true"><i class="lqa-blob b1"></i><i class="lqa-blob b2"></i><i class="lqa-blob b3"></i><i class="lqa-blob b4"></i><div class="lqa-shapes">${shapes}</div><div class="lqa-grid"></div></div>
      <header class="lqa-top">
        <div class="lqa-title"><span class="lqa-logo" aria-hidden="true">${typeof svg === "function" ? svg("quiz", 15) : "⚡"}</span><b id="lqa-title">${lqgEsc(plan ? plan.title : "Live Quiz")}</b></div>
        <div class="lqa-qn" id="lqa-qn" aria-live="off"></div>
        <div class="lqa-net" id="lqa-net" hidden>Reconnecting…</div>
        <div class="lqa-me" title="Your score"><span class="lqa-av" style="background:${lqgColor(A.myName)}">${lqgEsc(lqgInitials(A.myName))}</span><b id="lqa-score">${lqgFmt(A.shownScore)}</b><span class="lqa-flame" id="lqa-flame" hidden></span></div>
        <button type="button" class="lqa-ib" data-act="sound" id="lqa-sound" aria-label="Sound"></button>
        <button type="button" class="lqa-ib" data-act="menu" aria-label="Game menu" aria-haspopup="true">⋯</button>
      </header>
      <main class="lqa-stage" id="lqa-stage"></main>
      <div class="lqa-feed" id="lqa-feed" aria-live="polite"></div>
      <div class="lqa-sr" id="lqa-sr" aria-live="assertive"></div>
      <div class="lqa-menu" id="lqa-menu" hidden></div>
      <canvas class="lqa-fx" id="lqa-fx" aria-hidden="true"></canvas>`;
    paintSound();
    LQFx.attach($a("#lqa-fx"));
    el.addEventListener("click", onClick);
    el.addEventListener("submit", onSubmit);
    el.addEventListener("pointerdown", () => LQSound.unlock(), { passive: true });
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("lqa-open");
  }

  /* ---------- the loop: work out where the game is, and draw it ---------- */
  function frame() {
    if (!A) return;
    A.raf = requestAnimationFrame(frame);
    const q = typeof state === "object" && state.params ? state.params.q : null;
    if (typeof state === "object" && (state.section !== "quiz" || !q || q.code !== A.code)) {
      // the app moved to another page: close the game screen (a host's game keeps running)
      const code = A.code;
      leave();
      if (!LQHost.running() && LQNet.code() === code) LQNet.close();
      return;
    }
    const t = now();
    const ph = phase(t);
    const key = ph.ph + ":" + (ph.i == null ? "" : ph.i) + ":" + (ph.sub || "");
    if (key !== A.key) {
      A.key = key;
      draw(ph);
    }
    if (A.upd) A.upd(t, ph);
    if (t - (A.beatAt || 0) > LQG.BEAT_MS) lqaBeat();
    if (performance.now() - A.lastTick > 200) {
      A.lastTick = performance.now();
      paintTop(ph);
    }
  }

  function phase(t) {
    const plan = get("plan"),
      clock = get("clock");
    if (!plan || !clock || !Array.isArray(plan.qs)) return { ph: "wait" };
    if (clock.final) return { ph: "final" };
    const R = clock.rounds && clock.rounds.length ? clock.rounds[clock.rounds.length - 1] : null;
    if (!R || clock.cur < 0 || t < clock.startAt) return { ph: "count" };
    // v2.6.0: the question is shown on its own first; the answers are still on their way.
    if (!R.ended && R.qAt && t < R.qAt) return { ph: "q", i: R.i, R, sub: "read" };
    if (!R.ended) return { ph: "q", i: R.i, R };
    if (t < R.revealEnd) return { ph: "reveal", i: R.i, R };
    return { ph: "break", i: R.i, R, sub: breakSub(R.i) };
  }

  function myHand() {
    const b = get("board");
    // v2.6.0d: a card I tapped is hidden at once — unless the host has since turned it down
    const back = new Set((b && b.refused && b.refused[A.me]) || []);
    return ((b && b.hands && b.hands[A.me]) || []).filter((h) => !A.usedCids.has(h.cid) || back.has(h.cid));
  }
  function breakSub(i) {
    const clock = get("clock");
    if (i + 1 >= clock.total) return "board";
    if (A.holdCards && A.holdCards.i === i && performance.now() < A.holdCards.until) return "cards";
    const hand = myHand();
    if (!hand.length || A.dismissed[i]) return "board";
    // a card I haven't seen yet: show it big first ("New ability!"), then the ability screen
    if (A.unlocking || hand.some((h) => !A.seenCards.has(h.cid))) return "unlock";
    return "cards";
  }

  function draw(ph) {
    A.upd = null;
    A.screen = ph.ph;
    A.round = ph.i == null ? -1 : ph.i;
    closeMenu();
    switch (ph.ph) {
      case "wait":
        return screenWait();
      case "count":
        return screenCount();
      case "q":
        if (ph.sub === "read") return screenRead(ph.i);
        return screenQuestion(ph.i);
      case "reveal":
        return screenReveal(ph.i);
      case "break":
        if (ph.sub === "unlock") return screenUnlock(ph.i);
        if (ph.sub === "cards") return screenCards(ph.i);
        return screenBoard(ph.i);
      case "final":
        return screenFinal();
    }
  }

  function setStage(html) {
    const st = $a("#lqa-stage");
    if (!st) return;
    A.epoch = (A.epoch || 0) + 1; // delayed animations check this, so they never touch a newer screen
    unzoom(); // a picture left open closes with its question
    st.innerHTML = html;
    st.classList.remove("lqa-in");
    void st.offsetWidth;
    st.classList.add("lqa-in");
    st.scrollTop = 0;
  }
  function announce(msg) {
    const sr = $a("#lqa-sr");
    if (sr) sr.textContent = msg;
  }

  /* ---------- top bar ---------- */
  function paintTop(ph) {
    const clock = get("clock"),
      board = get("board");
    const qn = $a("#lqa-qn");
    if (qn) {
      const txt = clock && clock.final ? "Final" : clock && ph.i != null ? `Q ${ph.i + 1} / ${clock.total}` : "";
      if (qn.textContent !== txt) qn.textContent = txt;
    }
    const target = board && board.scores ? board.scores[A.me] || 0 : 0;
    if (target !== A.shownScore && !A.scoreAnim) animateScore(target);
    const st = board && board.streaks ? board.streaks[A.me] || 0 : 0;
    const fl = $a("#lqa-flame");
    if (fl) {
      fl.hidden = st < 2;
      fl.textContent = "🔥" + st;
    }
    const net = $a("#lqa-net");
    if (net) net.hidden = LQNet.status() !== "retry";
  }
  function animateScore(target) {
    const el = $a("#lqa-score");
    const from = A.shownScore;
    A.shownScore = target;
    if (!el) return;
    if (lqgLessMotion()) {
      el.textContent = lqgFmt(target);
      return;
    }
    const t0 = performance.now(),
      dur = 700;
    A.scoreAnim = true;
    const stepFn = () => {
      if (!A) return;
      const k = Math.min(1, (performance.now() - t0) / dur);
      el.textContent = lqgFmt(from + (target - from) * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(stepFn);
      else A.scoreAnim = null;
    };
    el.parentElement.classList.remove("is-bump");
    void el.offsetWidth;
    el.parentElement.classList.add("is-bump");
    requestAnimationFrame(stepFn);
  }
  function paintSound() {
    const b = $a("#lqa-sound");
    if (!b) return;
    const on = LQSound.isOn();
    b.textContent = on ? "🔊" : "🔇";
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.title = on ? "Sound on" : "Sound off";
  }

  /* ---------- waiting & countdown ---------- */
  function screenWait() {
    setStage(`<section class="lqa-wait">
      <div class="lqa-orb" aria-hidden="true"><span>⚡</span></div>
      <h2>Get ready!</h2>
      <p>Waiting for the host to start the game…</p>
      <p class="lqa-dim">You're in as <b>${lqgEsc(A.myName)}</b> · code ${lqgEsc(A.code)}</p>
    </section>`);
  }

  function screenCount() {
    const plan = get("plan"),
      board = get("board");
    const n = plan.qs.length,
      players = board && board.ids ? board.ids.length : 1;
    setStage(`<section class="lqa-count">
      <div class="lqa-chip" style="--c:${lqgEsc(plan.color || "#4f46e5")}">${lqgEsc(plan.course || "Live Quiz")}</div>
      <h1>${lqgEsc(plan.title)}</h1>
      <p class="lqa-dim">${n} question${n === 1 ? "" : "s"} · ${players} player${players === 1 ? "" : "s"}</p>
      <div class="lqa-cnum" id="lqa-cnum" aria-live="assertive"><span>3</span></div>
      <ul class="lqa-tips">
        <li><span>⚡</span>Faster right answers score more</li>
        <li><span>🔥</span>3 right in a row wins an ability card</li>
        <li><span>❄️</span>Last place twice? You get a Freeze</li>
      </ul>
    </section>`);
    let last = null;
    A.upd = (t) => {
      const clock = get("clock");
      if (!clock) return;
      const left = clock.startAt - t;
      const v = left >= 3000 ? "3" : left >= 2000 ? "2" : left >= 1000 ? "1" : "GO!";
      if (v === last) return;
      last = v;
      const el = $a("#lqa-cnum");
      if (!el) return;
      el.innerHTML = `<span class="${v === "GO!" ? "is-go" : ""}">${v}</span>`;
      LQSound.play(v === "GO!" ? "go" : "count");
    };
  }

  /* ---------- a question ---------- */
  const myEff = (i) => ((get("eff:" + i) || {})[A.me]) || {};
  function sizeClass(text, tile) {
    const n = String(text || "").length;
    if (tile) return n > 90 ? "sz-xs" : n > 55 ? "sz-s" : n > 28 ? "sz-m" : "";
    return n > 160 ? "sz-xs" : n > 100 ? "sz-s" : n > 55 ? "sz-m" : "";
  }
  function tilesHtml(q, eff) {
    const hide = new Set(eff.hide || []);
    if (q.type === "tf")
      return q.opts
        .map(
          (o, k) => `<button type="button" class="lqa-tile ${k === 0 ? "tf-true" : "tf-false"}" data-pick="${k}">
            <span class="lqa-shape" aria-hidden="true">${k === 0 ? "✓" : "✕"}</span><span class="lqa-tx">${lqgEsc(o)}</span><kbd aria-hidden="true">${k + 1}</kbd></button>`,
        )
        .join("");
    return q.opts
      .map(
        (o, k) => `<button type="button" class="lqa-tile t${k + 1}${hide.has(k) ? " is-cut" : ""}" data-pick="${k}"${hide.has(k) ? ' disabled aria-hidden="true" tabindex="-1"' : ""}>
          <span class="lqa-shape" aria-hidden="true">${SHAPES[k] || "◆"}</span><span class="lqa-tx ${sizeClass(o, true)}">${lqgEsc(o)}</span><kbd aria-hidden="true">${k + 1}</kbd></button>`,
      )
      .join("");
  }
  function effBadges(eff) {
    const out = [];
    if (eff.double) out.push(["gold", "⚡", "Double points"]);
    if (eff.shield) out.push(["mint", "🛡️", "Shield on"]);
    if (eff.extraMs) out.push(["lime", "⏳", "+5 seconds"]);
    if (eff.fifty) out.push(["violet", "✂️", "50/50"]);
    if (eff.sanad) out.push(["secret", "✨", "Sanad's whisper"]);
    if (eff.gamble) out.push(["rose", "🎲", "Double or nothing"]);
    if (eff.second) out.push(["teal", "🔁", "Second chance"]);
    if (eff.mirror) out.push(["glass", "🪞", "Mirror up"]);
    if (eff.freeze) out.push(["ice", "❄️", "Frozen by " + eff.freeze.by]);
    if (eff.dark) out.push(["dark", "🌑", "Blacked out by " + eff.dark.by]);
    return out.map(([tone, ico, tx]) => `<span class="lqa-eff tone-${tone}"><i aria-hidden="true">${ico}</i>${lqgEsc(tx)}</span>`).join("");
  }
  function typeForm(eff) {
    return `<form class="lqa-typeform" id="lqa-typeform" autocomplete="off">
      <div class="lqa-hint" id="lqa-hint"${eff.hint ? "" : " hidden"}>${eff.sanad ? "Sanad whispers" : "Hint"}: <b>${lqgEsc(eff.hint || "")}</b></div>
      <div class="lqa-typerow">
        <input id="lqa-typein" type="text" maxlength="60" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type your answer…" aria-label="Your answer" enterkeyhint="send">
        <button type="submit" class="lqa-send">Send</button>
      </div>
    </form>`;
  }

  // v2.6.0: the question card itself, used by both the reading screen and the answering screen, so
  // the prompt does not move or re-wrap at the moment the options appear.
  function qCardHtml(q) {
    return `<div class="lqa-card" id="lqa-card">
        ${
          q.img
            ? `<button type="button" class="lqa-pic" data-act="zoom" aria-label="Show the picture bigger"><img src="${lqgEsc(q.img)}" alt="${lqgEsc(q.alt || "")}" decoding="async" draggable="false"><span class="lqa-pic-z" aria-hidden="true">⤢</span></button>`
            : ""
        }
        ${q.type === "rev" ? '<p class="lqa-kicker">Which question has this answer?</p>' : ""}
        ${q.type === "tf" && q.stmt ? '<p class="lqa-kicker">True or false?</p>' : ""}
        <p class="lqa-prompt ${sizeClass(q.prompt)}">${lqgEsc(q.prompt)}</p>
        ${q.type === "tf" && !q.stmt ? `<div class="lqa-shown"><span>Is the answer…</span><b>${lqgEsc(q.shown)}</b></div>` : ""}
        ${q.type === "type" ? `<p class="lqa-kicker">${q.strict ? "Type one word. Capital letters don't matter." : "Type it in. Small typos still count."}</p>` : ""}
      </div>`;
  }

  /* v2.6.0 — the reading screen.
     The question, with the answers deliberately withheld. Grey shapes stand in for the options so a
     player can see how many are coming and where they will be, and the ring counts down to the moment
     they can answer. Nobody can answer during this window, so reading slowly costs nothing. */
  function screenRead(i) {
    const plan = get("plan"),
      q = plan.qs[i],
      eff = myEff(i),
      n = plan.qs.length;
    const R = currentRound();
    const readMs = (R && R.readMs) || LQG.READ_MS;
    const ghosts =
      q.type === "type"
        ? `<div class="lqa-ghost-type" aria-hidden="true"><span></span></div>`
        : `<div class="lqa-ghosts n${q.opts.length}${q.type === "tf" ? " is-tf" : ""}" aria-hidden="true">${q.opts
            .map((_, k) => `<span class="lqa-ghost g${k + 1}"></span>`)
            .join("")}</div>`;
    setStage(`<section class="lqa-q is-read t-${q.type}${q.lightning ? " is-light" : ""}${q.img ? " has-img" : ""}" data-i="${i}">
      <div class="lqa-qhead">
        <span class="lqa-badge">📖 Read it</span>
        <div class="lqa-ring is-read" id="lqa-ring" role="timer" aria-label="Seconds until the answers appear">
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="44"/><circle class="bar" id="lqa-ringbar" cx="50" cy="50" r="44" pathLength="100"/></svg>
          <b id="lqa-sec">${Math.ceil(readMs / 1000)}</b>
        </div>
        <span class="lqa-ansn" title="Question number"><i aria-hidden="true">📄</i><b>${i + 1}/${n}</b></span>
      </div>
      ${qCardHtml(q)}
      <div class="lqa-darktag" id="lqa-darktag" hidden><span aria-hidden="true">🌑</span> <span id="lqa-dark-what">Question hidden for</span> <b id="lqa-dark-by"></b><strong id="lqa-dark-n">3</strong>s</div>
      <div class="lqa-effs" id="lqa-effs">${effBadges(eff)}</div>
      ${ghosts}
      <p class="lqa-readtip">Answers appear when the timer runs out — read it through first.</p>
      <div class="lqa-ice" id="lqa-ice" hidden><div class="lqa-ice-in"><span class="lqa-ice-ico" aria-hidden="true">❄️</span><b>Frozen!</b><span id="lqa-ice-by"></span><strong id="lqa-ice-n">3</strong></div></div>
    </section>`);
    LQSound.play("whoosh");
    /* Read the whole question out now, so a screen reader is not still speaking when the clock
       starts — but not to a blacked-out player, because reading it aloud would hand back exactly what
       Blackout took away. v2.6.0d: a frozen player is NOT held back here — Freeze no longer touches
       the reading window, so they read the question like everyone else and are only blocked from
       answering once the options open. */
    const hit = isDark(i);
    announce(
      hit
        ? `Question ${i + 1} of ${n}. The question is hidden for the moment.`
        : `Question ${i + 1} of ${n}. ${q.img && q.alt ? "Picture: " + q.alt + " " : ""}${q.type === "rev" ? "Which question has this answer: " : ""}${q.type === "tf" && q.stmt ? "True or false: " : ""}${q.prompt}${q.type === "tf" && !q.stmt ? ". Is the answer " + q.shown + "?" : ""} Answers appear in ${Math.round(readMs / 1000)} seconds.`,
    );
    A.readSpoken = !hit; // say it once the blackout lifts, if it was held back
    A.lastSec = null;
    A.upd = (t, ph) => {
      const Rr = ph.R;
      if (!Rr || !Rr.qAt) return;
      const total = Rr.readMs || readMs;
      const left = Math.max(0, Rr.qAt - t);
      const bar = $a("#lqa-ringbar");
      if (bar) bar.style.strokeDashoffset = String(100 - (left / total) * 100);
      const sec = Math.ceil(left / 1000);
      if (sec !== A.lastSec) {
        A.lastSec = sec;
        const el = $a("#lqa-sec");
        if (el) el.textContent = String(sec);
        if (sec <= 3 && sec > 0) LQSound.play("tick");
      }
      paintAttacks(t, i, true);
      if (!A.readSpoken && !isDark(i, t)) {
        A.readSpoken = true;
        announce(`${q.type === "tf" && q.stmt ? "True or false: " : ""}${q.prompt}`);
      }
    };
    paintAttacks(now(), i, true); // draw the ice on the first frame, not 16 ms late
  }

  function screenQuestion(i) {
    const plan = get("plan"),
      q = plan.qs[i],
      eff = myEff(i),
      n = plan.qs.length;
    const label = q.lightning ? "Lightning round" : q.type === "type" && q.strict ? "Fill in the blank" : LQ_TYPE_LABEL[q.type] || "Question";
    setStage(`<section class="lqa-q t-${q.type}${q.lightning ? " is-light" : ""}${q.img ? " has-img" : ""}" data-i="${i}">
      <div class="lqa-qhead">
        <span class="lqa-badge">${q.lightning ? "⚡ " : ""}${lqgEsc(label)}</span>
        <div class="lqa-ring" id="lqa-ring" role="timer" aria-label="Seconds left">
          <svg viewBox="0 0 100 100" aria-hidden="true"><circle class="trk" cx="50" cy="50" r="44"/><circle class="bar" id="lqa-ringbar" cx="50" cy="50" r="44" pathLength="100"/></svg>
          <b id="lqa-sec">${q.secs}</b>
        </div>
        <span class="lqa-ansn" id="lqa-ansn" title="Players who answered"><i aria-hidden="true">👥</i><b>0</b></span>
      </div>
      ${q.lightning ? `<div class="lqa-lightbar" aria-hidden="true"><span>⚡ Double points</span><span>${q.secs} seconds</span></div>` : ""}
      ${qCardHtml(q)}
      <div class="lqa-effs" id="lqa-effs">${effBadges(eff)}</div>
      ${q.type === "type" ? typeForm(eff) : `<div class="lqa-ans n${q.opts.length}${q.type === "rev" ? " is-rev" : ""}${q.type === "tf" ? " is-tf" : ""}" id="lqa-ans" role="group" aria-label="Answers">${tilesHtml(q, eff)}</div>`}
      <div class="lqa-darktag" id="lqa-darktag" hidden><span aria-hidden="true">🌑</span> <span id="lqa-dark-what">Question hidden — guess or wait ·</span> <b id="lqa-dark-by"></b><strong id="lqa-dark-n">3</strong>s</div>
      <div class="lqa-ice" id="lqa-ice" hidden><div class="lqa-ice-in"><span class="lqa-ice-ico" aria-hidden="true">❄️</span><b>Frozen!</b><span id="lqa-ice-by"></span><strong id="lqa-ice-n">3</strong></div></div>
      <div class="lqa-lock" id="lqa-lock" hidden></div>
      <div class="lqa-result" id="lqa-result" hidden></div>
    </section>`);
    if (A.rec.ans[i]) lockUi(i, A.rec.ans[i], true);
    else if (q.type === "type") setTimeout(() => !isFrozen(i) && $a("#lqa-typein")?.focus({ preventScroll: true }), 120);
    if (eff.glow != null) glowTile(eff.glow);
    LQSound.play("whoosh");
    // v2.6.0: after a reading window the question has already been announced, so only say that the
    // answers are now open; without one (an older plan) announce the whole question as before.
    const R0 = currentRound();
    announce(
      R0 && R0.readMs
        ? `Answers are open. ${q.secs} seconds.`
        : `Question ${i + 1} of ${n}. ${q.img && q.alt ? "Picture: " + q.alt + " " : ""}${q.type === "rev" ? "Which question has this answer: " : ""}${q.type === "tf" && q.stmt ? "True or false: " : ""}${q.prompt}${q.type === "tf" && !q.stmt ? ". Is the answer " + q.shown + "?" : ""}`,
    );
    A.lastSec = null;
    A.upd = (t, ph) => updateQuestion(t, ph, i);
  }

  /* v2.6.0b: both attack windows are measured from readAt — the moment the question appears — not
     from qAt. attackFrom() is the single place that decides this, so the reading screen, the question
     screen and the answer lock can never disagree about when the ice melts. */
  function attackFrom(R) {
    return R ? (R.readAt != null ? R.readAt : R.qAt) : 0;
  }
  /* v2.6.0d: Freeze (and Blizzard, the room-wide freeze) are measured from qAt — the moment answering
     opens — NOT from readAt. So a frozen player reads the question with everyone else, and then cannot
     ANSWER for freeze.ms once the options appear. This is the deliberate opposite of Blackout, which
     hides the question but leaves the answer tiles live. Kanji, after playing the readAt version:
     "make the freeze stop one from answering, which means it takes effect after reading time."
     Blackout (dark) still runs from readAt via attackFrom — it is the only attack that touches the
     reading window now. */
  function freezeEnd(i) {
    const eff = myEff(i),
      R = currentRound();
    return eff.freeze && R && R.i === i ? R.qAt + eff.freeze.ms : 0;
  }
  function darkEnd(i) {
    const eff = myEff(i),
      R = currentRound();
    return eff.dark && R && R.i === i ? attackFrom(R) + eff.dark.ms : 0;
  }
  // active only once answering has opened (t >= qAt), so the reading window is never frozen
  function isFrozen(i, t = now()) {
    const R = currentRound();
    return !!(R && R.i === i && t >= R.qAt && t < freezeEnd(i));
  }
  // v2.6.0 Blackout: the answers are hidden, so answering is blocked the same way a freeze blocks it.
  // Without this the keyboard shortcuts would still work on tiles nobody can see.
  function isDark(i, t = now()) {
    return t < darkEnd(i);
  }
  /* v2.6.0b — one painter for both attack overlays, called from the reading screen and the question
     screen alike. Before this only the question screen drew them, so a freeze that now begins during
     the reading window would have come and gone without the victim ever seeing it.
     `reading` decides what Blackout covers: during the reading window there are no answers on screen
     yet, so it covers the question card itself, which is the whole point of hitting someone early.
     Both overlays lift the moment the player has answered, so nothing hangs over a locked screen. */
  function paintAttacks(t, i, reading) {
    /* Read the effects live rather than taking them from the screen that called us. The screen is
       built once, the moment the round starts, and eff:<i> can arrive a beat later than clock over a
       slow link — a screen holding its own copy would then never show the attack at all, and the
       victim would be blocked with nothing on screen to say why. */
    const plan = get("plan"),
      q = (plan && plan.qs && plan.qs[i]) || {},
      eff = myEff(i),
      answered = !!A.rec.ans[i];
    const refocus = () => {
      if (!reading && q.type === "type" && !A.rec.ans[i]) $a("#lqa-typein")?.focus({ preventScroll: true });
    };
    if (eff.freeze) {
      // v2.6.0d: the ice only shows once answering has opened (t >= qAt). On the reading screen the
      // frozen player sees the question like everyone else; the ice drops when the options appear.
      const R = currentRound(),
        fEnd = freezeEnd(i),
        ice = $a("#lqa-ice");
      if (ice) {
        if (R && t >= R.qAt && t < fEnd && !answered) {
          if (ice.hidden) {
            ice.hidden = false;
            $a(".lqa-q")?.classList.add("is-frozen");
            const by = $a("#lqa-ice-by");
            if (by) by.textContent = "by " + eff.freeze.by;
            if (A.iceRound !== i) {
              A.iceRound = i;
              LQSound.play("freeze");
              announce("You are frozen by " + eff.freeze.by + " for " + Math.round(eff.freeze.ms / 1000) + " seconds — you cannot answer yet.");
            }
          }
          const nEl = $a("#lqa-ice-n");
          const n = String(Math.ceil((fEnd - t) / 1000));
          if (nEl && nEl.textContent !== n) nEl.textContent = n;
        } else if (!ice.hidden) {
          ice.classList.add("is-crack");
          LQSound.play("crack");
          setTimeout(() => {
            if (!A) return;
            ice.hidden = true;
            ice.classList.remove("is-crack");
            $a(".lqa-q")?.classList.remove("is-frozen");
            refocus();
          }, 380);
        }
      }
    }
    if (eff.dark) {
      /* v2.6.0c: the question card on BOTH screens. It used to darken the answers once they opened,
         which blocked answering and made this Freeze in a different colour. */
      const dEnd = darkEnd(i),
        box = $a("#lqa-card"),
        tag = $a("#lqa-darktag");
      if (box) {
        if (t < dEnd && !answered) {
          if (!box.classList.contains("is-dark")) {
            box.classList.add("is-dark");
            if (tag) {
              tag.hidden = false;
              const by = $a("#lqa-dark-by");
              /* On the reading screen the effect badge right above already reads "Blacked out by
                 <name>", so repeating the name here only costs a second of reading. The tag carries
                 the countdown and nothing else. On the answer screen there is no such badge in the
                 same place, so it names the attacker itself. */
              const what = $a("#lqa-dark-what");
              if (what) what.textContent = reading ? "Question hidden for" : "Question hidden — guess or wait ·";
              if (by) by.textContent = "";
            }
            if (A.darkRound !== i) {
              A.darkRound = i;
              LQSound.play("freeze");
              announce("Blacked out by " + eff.dark.by + ". The question is hidden; the answers still work if you want to guess.");
            }
          }
          if (tag) {
            const nEl = $a("#lqa-dark-n");
            const n = String(Math.ceil((dEnd - t) / 1000));
            if (nEl && nEl.textContent !== n) nEl.textContent = n;
          }
        } else if (box.classList.contains("is-dark")) {
          box.classList.remove("is-dark");
          if (tag) tag.hidden = true;
          refocus();
        }
      }
    }
  }

  function currentRound() {
    const c = get("clock");
    return c && c.rounds && c.rounds.length ? c.rounds[c.rounds.length - 1] : null;
  }
  function myDeadline(R, i) {
    return R.baseEnd + (myEff(i).extraMs || 0);
  }

  function updateQuestion(t, ph, i) {
    const R = ph.R,
      plan = get("plan"),
      q = plan.qs[i],
      eff = myEff(i);
    const end = myDeadline(R, i),
      total = q.secs * 1000 + (eff.extraMs || 0);
    const left = Math.max(0, end - t);
    const bar = $a("#lqa-ringbar");
    if (bar) bar.style.strokeDashoffset = String(100 - (left / total) * 100);
    const sec = Math.ceil(left / 1000);
    if (sec !== A.lastSec) {
      A.lastSec = sec;
      const s = $a("#lqa-sec");
      if (s) s.textContent = String(sec);
      const ring = $a("#lqa-ring");
      if (ring) ring.classList.toggle("is-hurry", sec <= 5);
      if (sec <= 5 && sec > 0 && !A.rec.ans[i]) LQSound.play("tick");
      // how many have answered
      const b = get("board");
      if (b && b.ids) {
        // v2.6.0: count only players who are still here, or the counter sticks at 3/4 all game and
        // looks like the game is broken when in fact someone just closed their tab.
        const here = b.ids.filter((id) => !(b.gone || {})[id]);
        let n = 0;
        here.forEach((id) => {
          const p = get("p:" + id);
          if (p && p.ans && p.ans[i]) n++;
        });
        const el = $a("#lqa-ansn b");
        if (el) el.textContent = `${n}/${here.length}`;
      }
    }
    paintAttacks(t, i, false);
    // my time is up (others with Extra Time may still be answering)
    if (left <= 0 && !A.rec.ans[i] && A.lockedRound !== i) lockUi(i, null);
    if ((A.rec.ans[i] || left <= 0) && R.endAt > end && t < R.endAt) {
      const lock = $a("#lqa-lock");
      if (lock && !lock.dataset.extra) {
        lock.dataset.extra = "1";
        lock.hidden = false;
        lock.innerHTML = `<span class="lqa-spin" aria-hidden="true"></span>Someone has Extra Time ⏳ hold on…`;
      }
    }
  }

  function lockUi(i, a, quiet) {
    A.lockedRound = i;
    const tiles = $$a(".lqa-tile");
    tiles.forEach((b) => {
      b.disabled = true;
      if (a && a.pick != null && +b.dataset.pick === a.pick) b.classList.add("is-picked");
      else b.classList.add("is-dim");
    });
    const inp = $a("#lqa-typein");
    if (inp) {
      if (a && a.text != null) inp.value = a.text;
      inp.disabled = true;
      const send = $a(".lqa-send");
      if (send) send.disabled = true;
    }
    const lock = $a("#lqa-lock");
    if (lock) {
      lock.hidden = false;
      // v2.6.0 Second Chance: the answer is in, but this player may still change it once. The host
      // scores whatever answer is on the record when the round closes, and takes the speed from that
      // answer's own timestamp, so a change costs the points the extra seconds would have cost anyway.
      const canSwap = !!a && myEff(i).second && !A.secondUsed[i] && now() < myDeadline(currentRound() || { baseEnd: 0 }, i);
      lock.innerHTML = a
        ? canSwap
          ? `<span class="lqa-lockline"><span class="lqa-spin" aria-hidden="true"></span>Locked in — or think again?</span><button type="button" class="lqa-again" data-act="swap">🔁 Change my answer</button>`
          : `<span class="lqa-spin" aria-hidden="true"></span>Locked in! Waiting for the others…`
        : `⏰ Time's up!`;
    }
    if (!quiet && !a) announce("Time's up");
  }

  /* v2.6.0 Second Chance — let this player answer once more.
     The first answer is deliberately left on the record: if they open the tiles again and then never
     choose, or run out of time, the answer they already gave still stands. */
  function useSecondChance(i) {
    const R = currentRound();
    if (!A || !R || R.i !== i || R.ended) return;
    if (!myEff(i).second || A.secondUsed[i]) return;
    if (now() >= myDeadline(R, i)) return;
    A.secondUsed[i] = true;
    A.changing = i;
    A.lockedRound = -1;
    const eff = myEff(i);
    $$a(".lqa-tile").forEach((b) => {
      const cut = (eff.hide || []).includes(+b.dataset.pick);
      b.classList.remove("is-dim", "is-picked");
      if (!cut) b.disabled = false;
    });
    const inp = $a("#lqa-typein");
    if (inp) {
      inp.disabled = false;
      const send = $a(".lqa-send");
      if (send) send.disabled = false;
      inp.focus({ preventScroll: true });
    }
    const lock = $a("#lqa-lock");
    if (lock) {
      lock.hidden = false;
      lock.innerHTML = `🔁 Second chance — pick again, or leave it and your first answer stands.`;
    }
    LQSound.play("whoosh");
    announce("Second chance. Choose again, or leave it and your first answer stands.");
  }

  function glowTile(k) {
    const t = $a(`.lqa-tile[data-pick="${k}"]`);
    if (!t) return;
    t.classList.add("is-whisper");
    setTimeout(() => t && t.classList.remove("is-whisper"), 1500);
    const card = $a("#lqa-card");
    if (card && !$a(".lqa-sanad")) card.insertAdjacentHTML("beforeend", `<div class="lqa-sanad" aria-hidden="true"><span>✨</span>Psst… Sanad says look here</div>`);
  }

  // an effect that arrived after the question was already drawn
  function lateEffects(i) {
    if (A.screen !== "q" || A.round !== i) return;
    const eff = myEff(i),
      plan = get("plan"),
      q = plan.qs[i];
    const box = $a("#lqa-effs");
    if (box) box.innerHTML = effBadges(eff);
    (eff.hide || []).forEach((k) => {
      const b = $a(`.lqa-tile[data-pick="${k}"]`);
      if (b && !b.classList.contains("is-cut")) {
        b.classList.add("is-cut");
        b.disabled = true;
      }
    });
    if (q.type === "type" && eff.hint) {
      const h = $a("#lqa-hint");
      if (h) {
        h.hidden = false;
        h.innerHTML = `${eff.sanad ? "Sanad whispers" : "Hint"}: <b>${lqgEsc(eff.hint)}</b>`;
      }
    }
    if (eff.glow != null) glowTile(eff.glow);
  }

  function pick(k) {
    const ph = phase(now());
    if (ph.ph !== "q") return;
    const i = ph.i,
      q = get("plan").qs[i],
      eff = myEff(i);
    // v2.6.0c: isDark is NOT checked here any more. Blackout hides the question, not the answers, so
    // a blacked-out player may absolutely tap — they just do not know what they are answering.
    if ((A.rec.ans[i] && A.changing !== i) || q.type === "type" || isFrozen(i)) return;
    if (now() >= myDeadline(ph.R, i)) return;
    if ((eff.hide || []).includes(k) || k < 0 || k >= q.opts.length) return;
    submit(i, { pick: k, at: now() });
    const tile = $a(`.lqa-tile[data-pick="${k}"]`);
    if (tile && !lqgLessMotion()) {
      const r = tile.getBoundingClientRect();
      LQFx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 14, speed: 4, size: 6, life: 600, colors: ["#ffffff", "#fde68a", "#c4b5fd"] });
    }
  }
  function submitText(text) {
    const ph = phase(now());
    if (ph.ph !== "q") return;
    const i = ph.i,
      q = get("plan").qs[i];
    if (q.type !== "type" || (A.rec.ans[i] && A.changing !== i) || isFrozen(i) || now() >= myDeadline(ph.R, i)) return;
    const val = String(text || "").trim().slice(0, 60);
    if (!val) {
      $a("#lqa-typein")?.focus();
      return;
    }
    submit(i, { text: val, at: now() });
  }
  function submit(i, a) {
    A.changing = null; // v2.6.0: a second chance is spent as soon as the new answer goes in
    A.rec.ans[i] = a;
    saveRec();
    lockUi(i, a);
    LQSound.play("lock");
    if (navigator.vibrate) {
      try {
        navigator.vibrate(18);
      } catch (_) {}
    }
  }
  function saveRec() {
    LQNet.put("p:" + A.me, { name: A.myName, ans: { ...A.rec.ans }, uses: A.rec.uses.slice(-20) });
  }

  /* ---------- the reveal ---------- */
  function screenReveal(i) {
    if (!$a(`.lqa-q[data-i="${i}"]`)) {
      screenQuestion(i); // joined late or reloaded: draw the question first
      A.screen = "reveal";
    }
    A.upd = null;
    const lock = $a("#lqa-lock");
    if (lock && A.revealDone !== i) {
      lock.hidden = false;
      lock.innerHTML = `<span class="lqa-spin" aria-hidden="true"></span>Checking answers…`;
      delete lock.dataset.extra;
    }
    const ice = $a("#lqa-ice");
    if (ice) ice.hidden = true;
    applyReveal(i);
  }

  function applyReveal(i) {
    if (!A || A.screen !== "reveal" || A.round !== i || A.revealDone === i) return;
    const res = get("res:" + i);
    if (!res) return; // not here yet: onNet calls again when it arrives
    A.revealDone = i;
    const q = get("plan").qs[i];
    const per = (res.per && res.per[A.me]) || null;
    const sec = $a(".lqa-q");
    if (sec) sec.classList.add("is-reveal");
    $a("#lqa-lock") && ($a("#lqa-lock").hidden = true);
    const ring = $a("#lqa-ring");
    if (ring) ring.classList.add("is-done");
    $$a(".lqa-tile").forEach((b) => {
      const k = +b.dataset.pick;
      b.disabled = true;
      b.classList.remove("is-dim");
      if (k === res.correct) b.classList.add("is-right");
      else {
        b.classList.add("is-wrong");
        if (per && per.pick === k) b.classList.add("is-mine");
      }
    });
    if (q.type === "type") {
      const form = $a("#lqa-typeform");
      if (form)
        form.insertAdjacentHTML(
          "afterend",
          `<div class="lqa-truth"><span>Answer</span><b>${lqgEsc(res.answer)}</b>${per && per.text ? `<small class="${per.ok ? "ok" : "bad"}">You wrote “${lqgEsc(per.text)}” ${per.ok ? "✓" : "✕"}</small>` : ""}</div>`,
        );
    }
    const box = $a("#lqa-result");
    let msg = "";
    if (box) {
      let cls = "none",
        big = "",
        line = "";
      if (per && per.ok) {
        cls = "ok";
        big = "+" + lqgFmt(per.gain);
        const bits = [];
        if (per.streak >= 2) bits.push(`🔥 ${per.streak} in a row`);
        if (per.mult > 1) bits.push(`×${per.mult}`);
        if (per.double) bits.push("⚡ double");
        line = ["Correct!", ...bits].join(" · ");
        msg = `Correct! Plus ${per.gain} points.`;
      } else if (per && (per.pick != null || per.text != null)) {
        cls = "bad";
        big = "Not this time";
        line = per.shielded ? "🛡️ Your shield kept your streak" : `The answer was: ${res.answer}`;
        msg = `Wrong. The answer was ${res.answer}.`;
      } else {
        cls = "none";
        big = "Time's up";
        line = `The answer was: ${res.answer}`;
        msg = `Time's up. The answer was ${res.answer}.`;
      }
      box.className = "lqa-result is-" + cls;
      box.hidden = false;
      box.innerHTML = `<div class="lqa-res-ico" aria-hidden="true">${cls === "ok" ? "✓" : cls === "bad" ? "✕" : "⏰"}</div>
        <div class="lqa-res-tx"><b>${lqgEsc(big)}</b><span>${lqgEsc(line)}</span></div>
        <div class="lqa-res-stat">${res.right} of ${res.total} got it</div>`;
      if (cls === "ok") {
        LQSound.play("right");
        const r = (($a(".lqa-tile.is-right") || box).getBoundingClientRect());
        LQFx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 34, speed: 7, size: 9, life: 1200 });
      } else {
        LQSound.play("wrong");
        if (!lqgLessMotion() && sec) {
          sec.classList.remove("is-shake");
          void sec.offsetWidth;
          sec.classList.add("is-shake");
        }
      }
    }
    announce(msg);
    // when Feras's server is reachable, it gets the answer too (the admin page and saved results read it)
    try {
      const q0 = state.params && state.params.q;
      if (per && q0 && q0.sessionId && q0.playerId && window.ccpApi && ccpApi.isLive()) {
        const qq = get("plan").qs[i];
        ccpApi.req("/quiz/sessions/" + q0.sessionId + "/answer", {
          method: "POST",
          body: {
            playerId: q0.playerId,
            cardId: qq.cardId || 1,
            chosenAnswer: per.text != null ? per.text : per.pick != null && qq.opts ? qq.opts[per.pick] : "timeout",
            isCorrect: !!per.ok,
            timeMs: per.ms || 0,
          },
        });
      }
    } catch (_) {}
  }

  /* ---------- the break: animated leaderboard ---------- */
  function sortIds(ids, scores, names) {
    return [...ids].sort((a, b) => (scores[b] || 0) - (scores[a] || 0) || String(names[a] || "").localeCompare(String(names[b] || "")));
  }
  function visibleIds(board) {
    const K = innerWidth >= 900 ? 8 : 6;
    const prev = sortIds(board.ids, board.prev || {}, board.names),
      cur = sortIds(board.ids, board.scores, board.names);
    const set = new Set([...prev.slice(0, K), ...cur.slice(0, K)]);
    if (board.ids.includes(A.me)) set.add(A.me);
    return { prev: prev.filter((id) => set.has(id)), cur: cur.filter((id) => set.has(id)), rankAll: cur };
  }
  function rowHtml(id, board, score, rankNo, res) {
    const nm = board.names[id] || "Player",
      me = id === A.me;
    const st = board.streaks[id] || 0,
      per = res && res.per ? res.per[id] : null;
    const gain = per && per.gain ? per.gain : 0;
    /* v2.6.0b: a player who left keeps their row and their score — they earned it, and deleting
       people mid-game makes the board look like it lost their points. But the row is now greyed and
       tagged "left", because an unmarked name sitting in last place reads as a live rival: players
       were aiming Freeze at someone who was not there and wondering why nothing happened. The host
       refuses those targets (see useCard); this is so nobody tries in the first place. */
    const gone = !!(board.gone || {})[id];
    return `<li class="lqa-row${me ? " is-me" : ""}${gone ? " is-gone" : ""}" data-id="${lqgEsc(id)}">
      <span class="lqa-rk">${rankNo}</span>
      <span class="lqa-av" style="background:${lqgColor(nm)}">${lqgEsc(lqgInitials(nm))}</span>
      <span class="lqa-nm"><b>${lqgEsc(nm)}${me ? " <em>(you)</em>" : ""}</b>${
        gone ? `<small class="lqa-left">left</small>` : st >= 2 ? `<small class="lqa-st">🔥${st}</small>` : ""
      }</span>
      <span class="lqa-mv" aria-hidden="true"></span>
      <span class="lqa-gn${gain > 0 ? "" : gain < 0 ? " is-minus" : " is-zero"}">${gain > 0 ? "+" + lqgFmt(gain) : gain < 0 ? lqgFmt(gain) : ""}</span>
      <b class="lqa-sc">${lqgFmt(score)}</b>
    </li>`;
  }
  function nextBar(label) {
    return `<div class="lqa-next"><div class="lqa-nextbar"><i id="lqa-nexti"></i></div><span id="lqa-nexttx" data-label="${lqgEsc(label)}">${lqgEsc(label)}</span></div>`;
  }
  function updateNextBar(t, R) {
    const i = $a("#lqa-nexti"),
      tx = $a("#lqa-nexttx");
    if (!R || !i || !tx) return;
    const total = Math.max(1, R.nextAt - R.revealEnd),
      left = Math.max(0, R.nextAt - t);
    i.style.transform = `scaleX(${left / total})`;
    const s = Math.ceil(left / 1000),
      txt = left > 0 ? `${tx.dataset.label} ${s}` : "Get ready…";
    if (tx.textContent !== txt) tx.textContent = txt;
  }

  function screenBoard(i) {
    const board = get("board"),
      clock = get("clock"),
      res = get("res:" + i);
    if (!board || !board.ids) return;
    const last = i + 1 >= clock.total;
    const vis = visibleIds(board);
    const prevRank = {},
      curRank = {};
    sortIds(board.ids, board.prev || {}, board.names).forEach((id, k) => (prevRank[id] = k + 1));
    vis.rankAll.forEach((id, k) => (curRank[id] = k + 1));
    const played = !!A.boardPlayed[i] || lqgLessMotion();
    const order = played ? vis.cur : vis.prev;
    const rows = order.map((id) => rowHtml(id, board, played ? board.scores[id] : (board.prev || {})[id] || 0, played ? curRank[id] : prevRank[id], res)).join("");
    setStage(`<section class="lqa-board${played ? " is-settled" : ""}">
      <div class="lqa-bhead"><h2>${last ? "Final standings" : "Leaderboard"}</h2><p>after question ${i + 1} of ${clock.total}</p></div>
      <ol class="lqa-rows" id="lqa-rows">${rows}</ol>
      <div class="lqa-ticker" id="lqa-ticker"></div>
      ${nextBar(last ? "Results in" : "Next question in")}
    </section>`);
    A.boardPlayed[i] = true;
    if (played) markMoves(prevRank, curRank, false);
    else runBoardAnim(i, board, vis.cur, prevRank, curRank);
    fillTicker(i, res);
    A.upd = (t, ph) => updateNextBar(t, ph.R);
    const me = board.ids.includes(A.me) ? curRank[A.me] : null;
    if (me) announce(`You are number ${me} of ${board.ids.length} with ${board.scores[A.me] || 0} points.`);
  }

  function runBoardAnim(i, board, finalOrder, prevRank, curRank) {
    const list = $a("#lqa-rows");
    if (!list) return;
    const ep = A.epoch;
    const live = () => A && A.epoch === ep && list.isConnected; // still this very leaderboard on screen?
    // once the rows have slid in, they stay put (so the overtaking slide below is the only movement)
    setTimeout(() => live() && $$a(".lqa-row").forEach((el) => el.classList.add("is-in")), 800);
    // 1) the points pop, and every score counts up
    setTimeout(() => {
      if (!live()) return;
      $$a(".lqa-gn").forEach((g) => !g.classList.contains("is-zero") && g.classList.add("is-pop"));
      LQSound.play("up");
      const t0 = performance.now(),
        dur = 1100;
      const rows = $$a(".lqa-row").map((r) => ({ el: r.querySelector(".lqa-sc"), from: (board.prev || {})[r.dataset.id] || 0, to: board.scores[r.dataset.id] || 0 }));
      const stepFn = () => {
        if (!live()) return;
        const k = Math.min(1, (performance.now() - t0) / dur),
          e = 1 - Math.pow(1 - k, 3);
        rows.forEach((r) => r.el && (r.el.textContent = lqgFmt(r.from + (r.to - r.from) * e)));
        if (k < 1) requestAnimationFrame(stepFn);
      };
      requestAnimationFrame(stepFn);
    }, 450);
    // 2) rows overtake each other
    setTimeout(() => {
      if (!live()) return;
      flipTo(list, finalOrder);
      $$a(".lqa-row").forEach((r) => {
        const rk = r.querySelector(".lqa-rk");
        if (rk) rk.textContent = curRank[r.dataset.id];
      });
      markMoves(prevRank, curRank, true);
      list.closest(".lqa-board")?.classList.add("is-settled");
    }, 1750);
  }

  function flipTo(list, order) {
    const els = new Map([...list.children].filter((el) => el.dataset && el.dataset.id).map((el) => [el.dataset.id, el]));
    // moving a row in the page would replay its slide-in (rows blink out); switch that off first
    els.forEach((el) => el.classList.add("is-in"));
    const first = new Map();
    els.forEach((el, id) => first.set(id, el.getBoundingClientRect().top));
    order.forEach((id) => {
      const el = els.get(id);
      if (el) list.appendChild(el);
    });
    if (lqgLessMotion()) return;
    els.forEach((el, id) => {
      const dy = first.get(id) - el.getBoundingClientRect().top;
      if (dy) {
        el.style.transition = "none";
        el.style.transform = `translateY(${dy}px)`;
        el.classList.add(dy > 0 ? "is-rising" : "is-falling");
      }
    });
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        els.forEach((el) => {
          el.style.transition = "";
          el.style.transform = "";
        }),
      ),
    );
  }

  function markMoves(prevRank, curRank, withSound) {
    let rose = false;
    $$a(".lqa-row").forEach((r) => {
      const id = r.dataset.id,
        d = (prevRank[id] || 0) - (curRank[id] || 0);
      const mv = r.querySelector(".lqa-mv");
      if (!mv) return;
      if (d > 0) {
        mv.className = "lqa-mv is-up";
        mv.textContent = "▲" + d;
        if (id === A.me) rose = true;
      } else if (d < 0) {
        mv.className = "lqa-mv is-down";
        mv.textContent = "▼" + -d;
      } else {
        mv.className = "lqa-mv";
        mv.textContent = "";
      }
      const top = curRank[id];
      r.classList.toggle("is-gold", top === 1);
      r.classList.toggle("is-silver", top === 2);
      r.classList.toggle("is-bronze", top === 3);
    });
    if (withSound && rose) LQSound.play("up");
  }

  function fillTicker(i, res) {
    const box = $a("#lqa-ticker");
    if (!box) return;
    const lines = [];
    if (res && res.total) lines.push({ msg: `${res.right} of ${res.total} got it right`, kind: "info" });
    const feed = get("feed") || [];
    feed.filter((f) => f.round === i && f.kind !== "join").slice(-3).forEach((f) => lines.push(f));
    box.innerHTML = lines
      .slice(0, 4)
      .map((l, k) => `<p class="lqa-tk k-${lqgEsc(l.kind || "info")}${(l.who || []).includes(A.me) ? " is-me" : ""}" style="animation-delay:${2.1 + k * 0.35}s">${lqgEsc(l.msg)}</p>`)
      .join("");
  }

  // a Steal (or another card) played while the leaderboard is up: update it on the spot
  function boardFx(fx) {
    const board = get("board");
    if (!board || A.screen !== "break" || !$a("#lqa-rows")) return;
    const list = $a("#lqa-rows");
    if (fx.kind === "steal") {
      // stop the leaderboard's own count-up and reorder (they hold the scores from before the steal)
      // and settle it right here with the newest scores
      A.epoch = (A.epoch || 0) + 1;
      const prevRank = {};
      sortIds(board.ids, board.prev || {}, board.names).forEach((id, k) => (prevRank[id] = k + 1));
      [...list.children].forEach((r) => {
        const sc = r.querySelector(".lqa-sc");
        if (sc && r.dataset.id) sc.textContent = lqgFmt(board.scores[r.dataset.id] || 0);
      });
      [fx.from, fx.to].forEach((id) => {
        const row = list.querySelector(`.lqa-row[data-id="${CSS.escape(id)}"]`);
        if (!row) return;
        const sc = row.querySelector(".lqa-sc"),
          gn = row.querySelector(".lqa-gn");
        if (sc) sc.textContent = lqgFmt(board.scores[id] || 0);
        if (gn) {
          gn.className = "lqa-gn is-pop " + (id === fx.to ? "is-plus" : "is-minus");
          gn.textContent = (id === fx.to ? "+" : "−") + lqgFmt(fx.amount);
        }
        row.classList.remove("is-hit");
        void row.offsetWidth;
        row.classList.add("is-hit");
      });
      const cur = sortIds(board.ids, board.scores, board.names);
      const ranks = {};
      cur.forEach((id, k) => (ranks[id] = k + 1));
      flipTo(
        list,
        cur.filter((id) => list.querySelector(`.lqa-row[data-id="${CSS.escape(id)}"]`)),
      );
      [...list.children].forEach((r) => {
        const rk = r.querySelector(".lqa-rk");
        if (rk) rk.textContent = ranks[r.dataset.id];
      });
      markMoves(prevRank, ranks, false);
      list.closest(".lqa-board")?.classList.add("is-settled");
      LQSound.play("steal");
    }
  }

  /* ---------- the break: a new card, then the ability screen ---------- */
  function screenUnlock(i) {
    const fresh = myHand().filter((h) => !A.seenCards.has(h.cid));
    const c = fresh[fresh.length - 1];
    if (!c) {
      A.unlocking = null;
      A.key = "";
      return;
    }
    A.unlocking = c.cid;
    const def = LQ_CARDS[c.card] || LQ_CARDS.double;
    setStage(`<section class="lqa-unlock">
      <div class="lqa-rays" aria-hidden="true"></div>
      <p class="lqa-kicker">${def.secret ? "Secret card!" : "New ability!"}</p>
      <div class="lqa-bigcard tone-${def.tone}"><span class="lqa-bigico" aria-hidden="true">${def.icon}</span><b>${lqgEsc(def.name)}</b><small>${lqgEsc(def.short)}</small></div>
      <p class="lqa-why">${c.why === "last" ? "Last place two questions in a row. Time for a comeback!" : def.secret ? "Only a few players ever see this one." : "Three right in a row. You earned it!"}</p>
    </section>`);
    LQSound.play("card");
    const r = $a(".lqa-bigcard") && $a(".lqa-bigcard").getBoundingClientRect();
    if (r) LQFx.burst(r.left + r.width / 2, r.top + r.height / 2, { n: 40, speed: 8, size: 9, life: 1300 });
    announce(`New ability: ${def.name}. ${def.desc}`);
    A.unlockUntil = performance.now() + 1700;
    A.upd = () => {
      if (performance.now() >= A.unlockUntil) {
        fresh.forEach((h) => A.seenCards.add(h.cid));
        A.unlocking = null;
        A.key = ""; // draw the ability screen next frame
      }
    };
  }

  function screenCards(i) {
    const board = get("board"),
      hand = myHand();
    hand.forEach((h) => A.seenCards.add(h.cid));
    A.sel = hand.length === 1 ? hand[0].cid : null;
    A.tgt = null;
    const rank = board.rank ? board.rank[A.me] : "?";
    setStage(`<section class="lqa-abil">
      <div class="lqa-bhead"><h2>Your abilities</h2><p>You're <b>#${lqgEsc(rank)}</b> with ${lqgFmt(board.scores[A.me] || 0)} points. Use one now, or keep it for later.</p></div>
      ${silencedNow() ? `<p class="lqa-silenced">🤐 Silenced by <b>${lqgEsc(silencedNow().by)}</b> — your abilities are locked until after the next question. You keep them.${silencedNow().cancelled ? " What you played this break was cancelled and is back in your hand." : ""}</p>` : ""}
      <div class="lqa-hand n${hand.length}" id="lqa-hand">${hand
        .map((h) => {
          const d = LQ_CARDS[h.card];
          return `<button type="button" class="lqa-acard tone-${d.tone}${A.sel === h.cid ? " is-sel" : ""}" data-card="${lqgEsc(h.cid)}" aria-pressed="${A.sel === h.cid}">
            <span class="lqa-aico" aria-hidden="true">${d.icon}</span><b>${lqgEsc(d.name)}</b><small>${lqgEsc(d.desc)}</small></button>`;
        })
        .join("")}</div>
      <div class="lqa-targets" id="lqa-targets" hidden></div>
      <div class="lqa-foot">
        <div class="lqa-actions"><button type="button" class="lqa-btn lqa-go" data-act="use" id="lqa-use" disabled>Pick a card</button><button type="button" class="lqa-btn lqa-ghost" data-act="keep">Keep for later</button></div>
        ${nextBar("Next question in")}
      </div>
    </section>`);
    paintCardChoice();
    const silAtDraw = !!silencedNow();
    A.upd = (t, ph) => {
      updateNextBar(t, ph.R);
      if (!!silencedNow() !== silAtDraw) A.key = ""; // a Silence landed (or lifted) — redraw
    };
  }

  function paintCardChoice() {
    const board = get("board"),
      hand = myHand();
    const h = hand.find((x) => x.cid === A.sel);
    $$a(".lqa-acard").forEach((b) => {
      const on = b.dataset.card === A.sel;
      b.classList.toggle("is-sel", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const box = $a("#lqa-targets"),
      use = $a("#lqa-use");
    if (!use || !box) return;
    if (!h) {
      box.hidden = true;
      use.disabled = true;
      use.textContent = "Pick a card";
      return;
    }
    const def = LQ_CARDS[h.card];
    if (silencedNow()) {
      box.hidden = true;
      use.disabled = true;
      use.textContent = "🤐 Silenced";
      return;
    }
    if (!def.target) {
      box.hidden = true;
      use.disabled = false;
      use.innerHTML = `Use ${lqgEsc(def.name)} ${def.icon}`;
      return;
    }
    const mine = board.scores[A.me] || 0;
    // v2.6.0: a player who left is no target — the card would be spent on nobody
    const options = sortIds(board.ids, board.scores, board.names).filter(
      (id) => id !== A.me && !(board.gone || {})[id] && (def.target !== "above" || (board.scores[id] || 0) > mine),
    );
    if (A.tgt && !options.includes(A.tgt)) A.tgt = null;
    box.hidden = false;
    box.innerHTML = options.length
      ? `<p class="lqa-tq">${def.target === "above" ? "Steal from who?" : h.card === "blackout" ? "Whose question do you hide?" : h.card === "silence" ? "Who do you silence?" : "Who do you freeze?"}</p><div class="lqa-tlist">${options
          .map((id) => {
            const nm = board.names[id];
            return `<button type="button" class="lqa-tgt${A.tgt === id ? " is-sel" : ""}" data-tgt="${lqgEsc(id)}" aria-pressed="${A.tgt === id}">
              <span class="lqa-av" style="background:${lqgColor(nm)}">${lqgEsc(lqgInitials(nm))}</span><span class="lqa-tn">#${board.rank[id]} ${lqgEsc(nm)}</span><b>${lqgFmt(board.scores[id] || 0)}</b></button>`;
          })
          .join("")}</div>`
      : `<p class="lqa-tq">${def.target === "above" ? "Nobody is ahead of you right now. Keep it for later!" : "There is nobody else left to use it on. Keep it for later!"}</p>`;
    use.disabled = !A.tgt;
    use.innerHTML = A.tgt ? `${def.icon} ${lqgEsc(def.name)} ${lqgEsc(board.names[A.tgt])}` : "Pick a player";
  }

  /* v2.6.0d: am I silenced in this break? Read live from the board every time it is asked. */
  function silencedNow() {
    const b = get("board"),
      c = get("clock");
    const s = b && b.silenced && b.silenced[A.me];
    return s && c && s.until >= c.cur ? s : null;
  }

  function useSelected() {
    if (silencedNow()) return; // the host would refuse it anyway; do not even play the animation
    const hand = myHand(),
      h = hand.find((x) => x.cid === A.sel);
    if (!h) return;
    const def = LQ_CARDS[h.card];
    if (def.target && !A.tgt) return;
    const ph = phase(now());
    if (ph.ph !== "break") return;
    A.rec.uses.push({ cid: h.cid, card: h.card, target: A.tgt || null, at: now() });
    A.usedCids.add(h.cid);
    saveRec();
    const el = $a(`.lqa-acard[data-card="${CSS.escape(h.cid)}"]`);
    if (el) el.classList.add("is-used");
    LQSound.play(h.card === "freeze" ? "freeze" : h.card === "steal" ? "steal" : "use");
    const board = get("board");
    feedPill({ msg: `${def.icon} ${def.name} used${A.tgt ? " on " + board.names[A.tgt] : ""}!`, kind: "card", who: [A.me] }, true);
    if (el && !lqgLessMotion()) {
      const r = el.getBoundingClientRect();
      LQFx.burst(r.left + r.width / 2, r.top + r.height / 3, { n: 30, speed: 7, size: 8, life: 1000 });
    }
    const i = ph.i;
    // keep the ability screen up while the used card plays its animation, then move on
    A.holdCards = { i, until: performance.now() + 650 };
    setTimeout(() => {
      if (!A) return;
      A.holdCards = null;
      if (!myHand().length) A.dismissed[i] = true;
      if (A.screen === "break" && A.round === i && $a(".lqa-abil")) A.key = ""; // redraw: the next card, or the leaderboard
    }, 650);
  }

  /* ---------- the end ---------- */
  function screenFinal() {
    const board = get("board"),
      plan = get("plan"),
      clock = get("clock");
    if (!board || !plan) return;
    const order = sortIds(board.ids, board.scores, board.names);
    const top = order.slice(0, 3);
    const myPos = order.indexOf(A.me) + 1;
    const pod = (id, place) => {
      if (!id) return `<div class="lqa-pod p${place} is-empty"></div>`;
      const nm = board.names[id];
      return `<div class="lqa-pod p${place}${id === A.me ? " is-me" : ""}">
        <div class="lqa-pav" style="background:${lqgColor(nm)}">${place === 1 ? '<span class="lqa-crown" aria-hidden="true">👑</span>' : ""}${lqgEsc(lqgInitials(nm))}</div>
        <b class="lqa-pn">${lqgEsc(nm)}</b><span class="lqa-ps">${lqgFmt(board.scores[id] || 0)}</span>
        <div class="lqa-blk"><span>${place}</span></div></div>`;
    };
    const missed = [];
    for (let i = 0; i < clock.total; i++) {
      const res = get("res:" + i),
        q = plan.qs[i];
      if (!res || !q) continue;
      const per = res.per ? res.per[A.me] : null;
      if (!per || !per.ok) missed.push({ q, res, per });
    }
    const awards = board.awards || [];
    const rest = order.slice(3, 12);
    setStage(`<section class="lqa-final">
      <h1 class="lqa-ftitle"><span aria-hidden="true">🏆</span> Final results</h1>
      <div class="lqa-podium">${pod(top[1], 2)}${pod(top[0], 1)}${pod(top[2], 3)}</div>
      ${
        board.ids.includes(A.me)
          ? `<div class="lqa-mine"><b>You finished #${myPos} of ${order.length}</b><span>${lqgFmt(board.scores[A.me] || 0)} points · best streak ${board.best[A.me] || 0}</span></div>`
          : ""
      }
      ${
        awards.length
          ? `<div class="lqa-awards">${awards
              .map((a) => `<div class="lqa-award${a.id === A.me ? " is-me" : ""}"><span class="lqa-awi" aria-hidden="true">${a.icon}</span><b>${lqgEsc(a.title)}</b><span>${lqgEsc(board.names[a.id] || "")}</span><small>${lqgEsc(a.note)}</small></div>`)
              .join("")}</div>`
          : ""
      }
      ${rest.length ? `<ol class="lqa-rest" start="4">${rest.map((id) => `<li${id === A.me ? ' class="is-me"' : ""}><span>${lqgEsc(board.names[id])}</span><b>${lqgFmt(board.scores[id] || 0)}</b></li>`).join("")}</ol>` : ""}
      ${
        missed.length
          ? `<details class="lqa-missed" open><summary>Study what you missed (${missed.length})</summary><ol>${missed
              .map(({ q, res, per }) => {
                const ask = q.type === "rev" ? res.answer : q.prompt,
                  ans = q.type === "rev" ? q.prompt : res.answer;
                return `<li><p>${lqgEsc(ask)}</p><b>${lqgEsc(ans)}</b>${per && per.text ? `<small>You wrote: ${lqgEsc(per.text)}</small>` : ""}${res.why ? `<span class="lqa-why">${lqgEsc(res.why)}</span>` : ""}</li>`;
              })
              .join("")}</ol></details>`
          : `<div class="lqa-perfect">🎯 Nothing to review: every answer right!</div>`
      }
      <div class="lqa-factions" id="lqa-factions">${finalActions()}</div>
    </section>`);
    LQSound.play("podium");
    setTimeout(() => A && A.screen === "final" && LQFx.confetti(), 500);
    announce(board.ids.includes(A.me) ? `Game over. You finished number ${myPos} of ${order.length}.` : "Game over.");
  }
  function finalActions() {
    const next = get("next");
    const isGuest = !!(typeof authUser === "object" && authUser && authUser.guestQuizOnly);
    if (A.isHost)
      return `<button type="button" class="lqa-btn lqa-go" data-act="again">Play again</button><button type="button" class="lqa-btn lqa-ghost" data-act="leave">Host another set</button>`;
    return `${next && next.code ? `<button type="button" class="lqa-btn lqa-go is-pulse" data-act="next">Join the next game →</button>` : ""}<button type="button" class="lqa-btn lqa-ghost" data-act="leave">${isGuest ? "Exit" : "Back to Live Quiz"}</button>`;
  }

  /* ---------- messages from the room ---------- */
  function feedPill(f, mine) {
    const box = $a("#lqa-feed");
    if (!box) return;
    const el = document.createElement("div");
    const aboutMe = mine || (f.who || []).includes(A.me);
    el.className = `lqa-toast k-${f.kind || "info"}${aboutMe ? " is-me" : ""}`;
    el.textContent = f.msg;
    box.appendChild(el);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => el.classList.add("is-out"), 3400);
    setTimeout(() => el.remove(), 3900);
  }

  function onNet(k, v) {
    if (!A) return;
    if (k === "plan") return preloadPics(v);
    if (k === "feed" && Array.isArray(v)) {
      v.filter((f) => f.n > A.seenFeed).forEach((f) => {
        A.seenFeed = Math.max(A.seenFeed, f.n);
        if (f.kind === "join" && A.screen !== "count" && A.screen !== "wait") return;
        // my own card use is already shown
        if ((f.kind === "card" || f.kind === "freeze" || f.kind === "steal") && (f.who || [])[0] === A.me && A.usedCids.size) return;
        if (f.kind === "freeze" && (f.who || [])[1] === A.me) {
          feedPill({ ...f, msg: `❄️ ${f.msg.split(" froze ")[0]} froze you! You'll be stuck for 3 seconds.` });
          LQSound.play("freeze");
          return;
        }
        if (f.kind === "steal" && (f.who || [])[1] === A.me) {
          feedPill({ ...f, msg: "🦊 " + f.msg.replace(/ from .* 🦊$/, " from you!") });
          return;
        }
        feedPill(f);
      });
      return;
    }
    if (k === "board" && v && v.fx && v.fx.n > A.seenFx) {
      A.seenFx = v.fx.n;
      boardFx(v.fx);
      return;
    }
    if (k === "next" && v && v.code && A.screen === "final") {
      const fa = $a("#lqa-factions");
      if (fa) fa.innerHTML = finalActions();
      feedPill({ msg: `${v.by || "The host"} started a new game!`, kind: "card" });
      return;
    }
    if (k.startsWith("res:")) return applyReveal(+k.slice(4));
    if (k.startsWith("eff:")) return lateEffects(+k.slice(4));
  }

  /* ---------- clicks, keys, the menu ---------- */
  function onClick(e) {
    const b = e.target.closest("[data-pick],[data-act],[data-card],[data-tgt]");
    if (!b || b.disabled || !A) return;
    if (b.dataset.pick != null) return pick(+b.dataset.pick);
    if (b.dataset.card) {
      A.sel = A.sel === b.dataset.card && myHand().length > 1 ? null : b.dataset.card;
      A.tgt = null;
      LQSound.play("lock");
      return paintCardChoice();
    }
    if (b.dataset.tgt) {
      A.tgt = b.dataset.tgt;
      LQSound.play("lock");
      return paintCardChoice();
    }
    switch (b.dataset.act) {
      case "sound":
        LQSound.toggle();
        paintSound();
        return;
      case "menu":
        return A.menu ? closeMenu() : openMenu();
      case "close-menu":
        return closeMenu();
      case "leave-ask":
        A.leaveAsk = true;
        return openMenu();
      case "leave":
        return doLeave();
      case "end":
        LQHost.endNow();
        closeMenu();
        return;
      case "zoom":
        return zoom();
      case "unzoom":
        return unzoom();
      case "swap":
        return useSecondChance(A.round);
      case "use":
        return useSelected();
      case "keep": {
        const ph = phase(now());
        if (ph.i != null) A.dismissed[ph.i] = true;
        A.key = "";
        return;
      }
      case "again":
        return typeof lqgPlayAgain === "function" && lqgPlayAgain();
      case "next": {
        const n = get("next");
        return n && n.code && typeof lqgJoinNext === "function" && lqgJoinNext(n.code);
      }
    }
  }
  function onSubmit(e) {
    if (!e.target.closest || !e.target.closest("#lqa-typeform")) return;
    e.preventDefault();
    submitText(($a("#lqa-typein") || {}).value);
  }
  function onKey(e) {
    if (!A || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape" && $a("#lqa-zoom")) return unzoom();
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.key === "Escape" && A.menu) return closeMenu();
    const n = { 1: 0, 2: 1, 3: 2, 4: 3 }[e.key];
    if (n != null && A.screen === "q") {
      e.preventDefault();
      pick(n);
    }
  }
  // a question's picture, full screen (tap anywhere or press Escape to go back; the timer keeps running)
  function zoom() {
    const img = $a(".lqa-pic img");
    if (!img || !A.root || $a("#lqa-zoom")) return;
    A.root.insertAdjacentHTML(
      "beforeend",
      `<div class="lqa-zoom" id="lqa-zoom" data-act="unzoom" role="dialog" aria-label="Picture"><img src="${lqgEsc(img.getAttribute("src"))}" alt="${lqgEsc(img.alt)}" draggable="false"><span class="lqa-zoom-x">Tap anywhere to go back</span></div>`,
    );
  }
  function unzoom() {
    const z = $a("#lqa-zoom");
    if (z) z.remove();
  }
  // load the pictures as soon as the questions arrive, so they show at once on phones
  function preloadPics(plan) {
    if (!A || !plan || !Array.isArray(plan.qs)) return;
    A.pics = A.pics || {};
    plan.qs.forEach((q) => {
      if (q && q.img && !A.pics[q.img]) {
        const im = new Image();
        im.decoding = "async";
        im.src = q.img;
        A.pics[q.img] = im;
      }
    });
  }
  function openMenu() {
    const m = $a("#lqa-menu");
    if (!m) return;
    A.menu = true;
    const hostLive = A.isHost && LQHost.running();
    m.hidden = false;
    m.innerHTML = A.leaveAsk
      ? `<div class="lqa-mbox" role="dialog" aria-label="Leave the game"><b>${hostLive ? "Leave and stop the game for everyone?" : "Leave the game?"}</b><p>${hostLive ? "You are the host: the game ends for every player." : "Your score stays on the leaderboard."}</p>
          <button type="button" class="lqa-btn lqa-bad" data-act="leave">Leave</button><button type="button" class="lqa-btn lqa-ghost" data-act="close-menu">Stay</button></div>`
      : `<div class="lqa-mbox" role="menu" aria-label="Game menu">
          <button type="button" class="lqa-mi" data-act="sound" role="menuitem">${LQSound.isOn() ? "🔇 Sound off" : "🔊 Sound on"}</button>
          ${hostLive ? `<button type="button" class="lqa-mi" data-act="end" role="menuitem">🏁 End the game now</button>` : ""}
          <button type="button" class="lqa-mi is-bad" data-act="leave-ask" role="menuitem">🚪 Leave the game</button>
          <button type="button" class="lqa-mi" data-act="close-menu" role="menuitem">Close</button></div>`;
  }
  function closeMenu() {
    if (!A) return;
    A.menu = false;
    A.leaveAsk = false;
    const m = $a("#lqa-menu");
    if (m) {
      m.hidden = true;
      m.innerHTML = "";
    }
  }
  function doLeave() {
    closeMenu();
    lqaBeat(true); // v2.6.0: tell the host now, so the next round does not wait out the 24 s timeout
    if (typeof leaveQuizLobby === "function") leaveQuizLobby();
    else {
      leave();
      LQNet.close();
    }
  }

  return { enter, leave, isOpen: () => !!A, code: () => (A ? A.code : null) };
})();

/* =====================================================================================================
   Glue used by js/livequiz.js (the lobby): join the room, start, play again, and leave.
   ===================================================================================================== */
let lqgLobbyFn = null;
let lqgHostCode = null; // the game code this device is hosting (its lobby record goes to the room)
let lqgLastQ = null;

// the lobby listens to the room: players who join, and (for a player) the moment the host starts
function lqgLobbyWire(q) {
  if (!q || !q.code) return;
  // this device was still running another game it hosted: that one stops (one game per device)
  if (LQHost.running() && LQHost.code() !== q.code) LQHost.stop();
  LQNet.connect(q.code);
  const me = LQNet.myId(),
    mine = LQNet.get("j:" + me);
  if (!mine || mine.name !== q.myName) LQNet.put("j:" + me, { name: q.myName || "Player", host: !!q.host, at: LQNet.now() });
  lqgLobbyUnwire();
  lqgLobbyFn = (k) => {
    const cur = state.params && state.params.q;
    if (!cur || cur.code !== q.code || cur.phase !== "lobby") return;
    if (k.startsWith("j:") || k === "$snap") {
      const names = LQNet.keys("j:")
        .map(([, v]) => v && v.name)
        .filter(Boolean);
      const merged = lqDedupeNames([...(cur.players || []), ...names], cur.players || []);
      if (merged.join("\0") !== (cur.players || []).join("\0")) {
        cur.players = merged;
        if (typeof paintLobby === "function") paintLobby();
      }
    }
    if (!cur.host && (k === "clock" || k === "plan" || k === "$snap") && LQNet.get("clock") && LQNet.get("plan")) {
      lqgLobbyUnwire();
      if (typeof beginPlayRound === "function") beginPlayRound();
    }
  };
  LQNet.on(lqgLobbyFn);
  lqgLobbyFn("$snap");
}
function lqgLobbyUnwire() {
  if (lqgLobbyFn) LQNet.off(lqgLobbyFn);
  lqgLobbyFn = null;
}

function lqgHostStart(q, set, cfg) {
  lqgLobbyUnwire();
  LQNet.connect(q.code);
  LQHost.start({ code: q.code, set, cfg, me: LQNet.myId(), myName: q.myName || lqMeName() });
}

// renderQuiz() calls this while a game is on: the arena covers the page
function lqgRender(v, q) {
  lqgLastQ = q;
  if (!v.querySelector(".lq-ingame"))
    v.innerHTML = `<div class="lq-ingame card pad"><b>Live Quiz in progress</b><p class="muted" style="margin-top:6px">The game is open on top of this page.</p></div>`;
  LQArena.enter(q);
}

function lqgLeave() {
  lqgLobbyUnwire();
  LQArena.leave();
  LQHost.stop();
  LQNet.close();
  lqgHostCode = null;
}

// the Live Quiz home shows this while this device's game is still running (after Back, say)
function lqgResumeHTML() {
  if (!LQHost.running() || !lqgLastQ) return "";
  return `<div class="lq-resume card"><span aria-hidden="true">⚡</span><div><b>Your game is still running</b><p class="muted">Players are still playing code ${lqgEsc(lqgLastQ.code)}.</p></div><button class="btn btn-accent btn-sm" onclick="lqgResume()">Back to the game</button></div>`;
}
function lqgResume() {
  if (lqgLastQ) go("quiz", { q: { ...lqgLastQ, phase: "play" } });
}

// host: a new game with the same set; players still on the final screen get a "Join the next game" button
async function lqgPlayAgain() {
  const q = state.params && state.params.q;
  if (!q) return;
  const oldCode = q.code;
  LQArena.leave();
  LQHost.stop();
  await hostFromSet(q.set);
  const nq = state.params && state.params.q;
  if (nq && nq.code && nq.code !== oldCode) LQNet.postTo(oldCode, "next", { code: nq.code, by: nq.myName || "The host", at: Date.now() });
}

function lqgJoinNext(code) {
  const guest = typeof authUser === "object" && authUser && authUser.guestQuizOnly ? authUser.name : null;
  LQArena.leave();
  LQNet.close();
  joinGame(code, guest || undefined);
}
