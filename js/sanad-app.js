"use strict";
/* sanad-app.js — v2.5.0 (update 3): Sanad in the dashboard (the logged-in app), not only the homepage.
   It uses the same brain as the homepage helper (sanadAnswer / sanadKb in auth.js, the matching in sanad-match.js),
   so the answers are the same. The homepage one has the mascot show (js/auth.js initSanad); this one is a small
   floating assistant that fits the app: a button at the bottom-right (above the phone tab bar) that opens a chat.
   Actions route to the app: "Join CCP Pro" opens the window, "Ask the CCP team" opens Contact us, and a link to a
   page inside the app (Study Rooms, Resources…) or to a real page (Support, Privacy) goes there.
   TODO(backend): the same real-AI swap as the homepage (one GET /api/sanad/ask for both). */
(function () {
  const $ = (s, r = document) => (r || document).querySelector(s);
  const less = () => (typeof ccpLessMotion === "function" ? ccpLessMotion() : false);
  const NAV_IDS = ["home", "sets", "quiz", "partner", "rooms", "resources", "library"];
  let root = null, panel = null, launch = null, log = null, input = null, face = null;
  let greeted = false, waitT = 0, moodT = 0, last = "";

  function mount() {
    if (root || typeof sanadAnswer !== "function") return;
    const app = $(".app");
    if (!app) return;
    root = document.createElement("div");
    root.className = "sda";
    root.id = "app-sanad";
    root.innerHTML = `
      <button type="button" class="sda-launch" aria-controls="sda-panel" aria-expanded="false" aria-label="Ask Sanad, CCP’s AI assistant">
        <span class="sda-face" aria-hidden="true">${typeof sanadBot === "function" ? sanadBot("app") : ""}</span>
        <span class="sda-pill"><b>Ask Sanad</b></span>
      </button>
      <div class="sda-panel" id="sda-panel" role="dialog" aria-label="Chat with Sanad, CCP’s AI assistant" aria-modal="false">
        <div class="sda-head"><span class="sda-hface" aria-hidden="true">${typeof sanadBot === "function" ? sanadBot("apph") : ""}</span>
          <span class="sda-t"><b>Sanad</b><small><i aria-hidden="true"></i>CCP’s AI assistant</small></span>
          <button type="button" class="sda-x" aria-label="Close the chat">✕</button></div>
        <div class="sda-msgs" role="log" aria-live="polite"></div>
        <form class="sda-form" autocomplete="off"><label class="sda-sr" for="sda-q">Ask Sanad a question</label>
          <input id="sda-q" type="text" maxlength="300" placeholder="Ask Sanad…" enterkeyhint="send">
          <button type="submit" class="sda-send" aria-label="Send"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 12 19.5 5.5 14 20l-2.4-6.4z"/></svg></button></form>
      </div>`;
    app.appendChild(root);
    panel = $(".sda-panel", root);
    launch = $(".sda-launch", root);
    log = $(".sda-msgs", root);
    input = $("#sda-q", root);
    face = $(".sda-hface", root);
    wire();
  }

  const isOpen = () => root.classList.contains("is-open");
  function mood(m, ms) {
    clearTimeout(moodT);
    if (!face) return;
    face.classList.remove("is-think", "is-happy");
    if (!m) return;
    void face.offsetWidth;
    face.classList.add("is-" + m);
    if (ms) moodT = setTimeout(() => face.classList.remove("is-" + m), ms);
  }
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  function add(cls, html) {
    const m = document.createElement("div");
    m.className = "sda-m " + cls;
    m.innerHTML = html;
    log.append(m);
    log.scrollTop = log.scrollHeight;
    return m;
  }
  // an action becomes a button (never a stray link that changes the app's address)
  function say(a) {
    const acts = (a.acts || [])
      .map((x) => `<button type="button" class="sda-act" data-act="${esc(x.act || "")}"${x.href ? ` data-href="${esc(x.href)}"` : ""}${x.code ? ` data-code="${esc(x.code)}"` : ""}>${esc(x.label)} →</button>`)
      .join("");
    const chips = (a.chips || []).map((q) => `<button type="button" class="sda-chip" data-q="${esc(q)}">${esc(q)}</button>`).join("");
    add("bot", a.text + (acts ? `<span class="sda-acts">${acts}</span>` : "") + (chips ? `<span class="sda-chips">${chips}</span>` : ""));
  }
  function open() {
    if (isOpen()) return input.focus({ preventScroll: true });
    root.classList.add("is-open");
    launch.setAttribute("aria-expanded", "true");
    input.focus({ preventScroll: true });
    if (!greeted) {
      greeted = true;
      const who = typeof ccpShownUser === "function" ? ccpShownUser() : typeof authUser !== "undefined" ? authUser : null;
      const name = who && who.name ? String(who.name).split(" ")[0] : "";
      say({ text: `Hi${name ? " " + esc(name) : ""}! 👋 I’m Sanad, CCP’s assistant. Ask me anything about CCP — study rooms, resources, prices, or how something works.`, chips: typeof SANAD_START !== "undefined" ? SANAD_START : [] });
    }
    mood("happy", 1200);
  }
  function close(returnFocus) {
    if (!isOpen()) return;
    root.classList.remove("is-open");
    launch.setAttribute("aria-expanded", "false");
    if (returnFocus) launch.focus({ preventScroll: true });
  }
  function ask(q) {
    q = (q || "").trim();
    if (!q) return;
    open();
    add("me", "").textContent = q;
    last = q;
    const dots = add("bot sda-typing", "<span></span><span></span><span></span>");
    dots.setAttribute("aria-hidden", "true");
    mood("think");
    const a = sanadAnswer(q);
    clearTimeout(waitT);
    waitT = setTimeout(() => {
      dots.remove();
      say(a);
      mood("happy", 1200);
    }, less() ? 120 : 420 + Math.min(650, a.text.length * 3));
  }
  // where an action goes, in the app
  function doAct(btn) {
    const what = btn.dataset.act,
      href = btn.dataset.href || "";
    close(false);
    if (what === "pro" && typeof openPro === "function") return openPro(btn.dataset.code);
    if (what === "team") return (location.href = "contact.html");
    if (what === "register" || what === "login") return typeof openPro === "function" && !authUser ? openPro() : null;
    if (/\.html(\?|#|$)/.test(href)) return (location.href = href); // Support, Privacy, Terms, Contact
    if (href[0] === "#") {
      const id = href.slice(1).split(/[?#]/)[0];
      if (id === "pricing" && typeof openPro === "function") return openPro();
      if (NAV_IDS.includes(id) && typeof go === "function") return go(id);
    }
    // a homepage-only link (features / tutors / courses / about / faq): nothing to go to inside the app
  }
  function wire() {
    launch.addEventListener("click", () => (isOpen() ? close(true) : open()));
    panel.querySelector(".sda-form").addEventListener("submit", (e) => {
      e.preventDefault();
      ask(input.value);
      input.value = "";
    });
    panel.addEventListener("click", (e) => {
      const chip = e.target.closest(".sda-chip");
      if (chip) {
        ask(chip.dataset.q);
        return input.focus({ preventScroll: true });
      }
      if (e.target.closest(".sda-x")) return close(true);
      const act = e.target.closest(".sda-act");
      if (act) doAct(act);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen() && !document.querySelector("#auth-modal.open, #modal-root.open")) close(true);
    });
  }

  window.ccpSanadApp = { mount, ask: (q) => (mount(), ask(q)), open: () => (mount(), open()) };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
