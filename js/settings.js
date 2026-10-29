/* =================================================================
   settings.js — CCP Settings (v2.2.0 update 9)
   Theme, text size, high contrast, easy-to-read font, reading aids (underline links, wider spacing), reduce motion.
   - Loaded in <head>, before the page draws, so a saved choice never flashes the wrong look first.
   - Saved in this browser (localStorage "ccp.settings") and shared by the homepage and the app.
     When accounts are real, load() and save() are the two functions to point at the user's profile.
   - Applied as attributes on <html> (data-theme, data-text, data-contrast, data-font, data-links, data-spacing,
     data-motion); css/settings.css does the rest.
   - The top bars show quick buttons beside ⚙ (theme, text size, contrast); ⚙ opens the Settings window.
================================================================= */
(function () {
  "use strict";
  const KEY = "ccp.settings";
  const html = document.documentElement;
  const DEFAULTS = { theme: "system", text: 0, contrast: false, font: false, links: false, spacing: false, motion: false };
  // text size steps; headings 28px+ grow half as much (css/settings.css: --ts and --ts-h)
  const SIZES = [
    { name: "Default", pct: 100 },
    { name: "Large", pct: 115 },
    { name: "Larger", pct: 130 },
    { name: "Largest", pct: 150 },
  ];
  // Atkinson Hyperlegible Next (Braille Institute; on Google Fonts). Only downloaded when the setting is on.
  const FONT_URL = "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Next:ital,wght@0,200..800;1,200..800&display=swap";
  const deviceLess = matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- saving ---------- */
  function clean(v) {
    v = v && typeof v === "object" ? v : {};
    const out = { ...DEFAULTS };
    if (["light", "dark", "system"].includes(v.theme)) out.theme = v.theme;
    if (Number.isInteger(v.text) && v.text >= 0 && v.text < SIZES.length) out.text = v.text;
    ["contrast", "font", "links", "spacing", "motion"].forEach((k) => (out[k] = v[k] === true));
    return out;
  }
  function load() {
    try {
      return clean(JSON.parse(localStorage.getItem(KEY)));
    } catch (_) {
      return { ...DEFAULTS };
    }
  }
  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
    } catch (_) {
      /* private mode etc.: the setting still works until the page closes */
    }
  }
  let s = load();

  /* ---------- applying ---------- */
  const attr = (name, value) => (value == null ? html.removeAttribute(name) : html.setAttribute(name, value));
  function loadFont() {
    if (document.getElementById("ccp-font-readable")) return;
    const l = document.createElement("link");
    l.id = "ccp-font-readable";
    l.rel = "stylesheet";
    l.href = FONT_URL;
    (document.head || html).appendChild(l);
  }
  function apply() {
    attr("data-theme", s.theme === "system" ? null : s.theme);
    attr("data-text", s.text ? String(s.text) : null);
    attr("data-contrast", s.contrast ? "high" : null);
    attr("data-font", s.font ? "readable" : null);
    attr("data-links", s.links ? "underline" : null);
    attr("data-spacing", s.spacing ? "wide" : null);
    attr("data-motion", s.motion ? "reduce" : null);
    if (s.font) loadFont();
  }
  apply(); // now, before the page draws

  /* ---------- motion: the device's setting OR ours ---------- */
  const lessMotion = () => s.motion || deviceLess.matches;
  window.ccpLessMotion = lessMotion;
  // drop-in for matchMedia("(prefers-reduced-motion: reduce)") where code reads .matches
  window.ccpReduceMotion = {
    get matches() {
      return lessMotion();
    },
  };

  /* ---------- changing ---------- */
  function notify(changed) {
    paintQuick();
    syncWindow();
    if (typeof window.paintThemeBtns === "function") window.paintThemeBtns();
    window.dispatchEvent(new CustomEvent("ccp:settings", { detail: { changed, settings: { ...s } } }));
    // bigger text / another font / wider spacing move things: let measuring code (slides, ruler, Sanad) re-measure
    if (changed.some((k) => ["text", "font", "spacing"].includes(k))) requestAnimationFrame(() => window.dispatchEvent(new Event("resize")));
  }
  function set(patch) {
    const next = clean({ ...s, ...patch });
    const changed = Object.keys(next).filter((k) => next[k] !== s[k]);
    s = next;
    save();
    apply();
    notify(changed);
  }
  window.ccpSettings = {
    get: () => ({ ...s }),
    set,
    reset: () => set({ ...DEFAULTS }),
    sizes: SIZES,
    defaults: { ...DEFAULTS },
  };
  deviceLess.addEventListener("change", () => notify(["motion"]));

  /* ---------- icons ---------- */
  const ic = (d, fill) =>
    `<svg viewBox="0 0 24 24" width="19" height="19" fill="${fill ? "currentColor" : "none"}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
  const IC = {
    size: '<path d="M3 19 8.5 5h1L15 19"/><path d="M5 14.5h7"/><path d="M15.5 19l3-7.5 3 7.5"/><path d="M16.6 16.6h3.8"/>',
    contrast: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    device: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16.5V20"/>',
    font: '<path d="M4 20 10 4h.5l6 16"/><path d="M6.3 14h8.4"/><path d="M18 9v11"/><path d="M15.5 9H20"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
    spacing: '<path d="M4 6h16M4 12h16M4 18h16"/><path d="M2 4v4M22 4v4" opacity=".55"/>',
    motion: '<path d="M4 12h3l2-5 4 10 2-5h5"/>',
  };
  const isDark = () => (html.getAttribute("data-theme") || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";

  /* ---------- quick buttons beside ⚙ (top bars) ---------- */
  // where: "lp" (homepage top bar), "app" (logged-in top bar), "sheet" (the ☰ menu on the homepage)
  function quickHTML(where) {
    if (where === "sheet") {
      return `<div class="st-tiles" role="group" aria-label="Display">
        <button type="button" class="st-tile" data-st="theme"><span class="st-ti" data-st-ico="theme"></span><span class="st-tt"></span></button>
        <button type="button" class="st-tile" data-st="size"><span class="st-ti">${ic(IC.size)}</span><span class="st-tt"></span></button>
        <button type="button" class="st-tile" data-st="contrast"><span class="st-ti">${ic(IC.contrast)}</span><span class="st-tt"></span></button>
        <button type="button" class="st-tile" data-st="open" aria-haspopup="dialog"><span class="st-ti">${ic(IC.gear)}</span><span class="st-tt">All settings</span></button>
      </div>`;
    }
    const themeId = where === "app" ? "theme-btn" : "lp-theme";
    return `<div class="st-quick st-quick-${where}" role="group" aria-label="Display settings">
      <button type="button" class="st-q st-q-theme" id="${themeId}" data-st="theme" title="Toggle theme" aria-label="Toggle light or dark theme"></button>
      <button type="button" class="st-q st-q-size" data-st="size">${ic(IC.size)}<span class="st-lv" aria-hidden="true"><i></i><i></i><i></i></span></button>
      <button type="button" class="st-q st-q-contrast" data-st="contrast" aria-label="High contrast" title="High contrast">${ic(IC.contrast)}</button>
      <button type="button" class="st-q st-q-gear" data-st="open" aria-haspopup="dialog" aria-label="Settings" title="Settings">${ic(IC.gear)}</button>
    </div>`;
  }
  function sizeLabel() {
    const now = SIZES[s.text], nxt = SIZES[(s.text + 1) % SIZES.length];
    return `Text size: ${now.name} (${now.pct}%). Press for ${nxt.name}`;
  }
  function paintQuick() {
    const dark = isDark();
    document.querySelectorAll('[data-st="size"]').forEach((b) => {
      b.setAttribute("aria-label", sizeLabel());
      b.title = sizeLabel();
      b.dataset.level = String(s.text);
      const t = b.querySelector(".st-tt");
      if (t) t.textContent = `Text size: ${SIZES[s.text].name}`;
    });
    document.querySelectorAll('[data-st="contrast"]').forEach((b) => {
      b.setAttribute("aria-pressed", String(s.contrast));
      const t = b.querySelector(".st-tt");
      if (t) t.textContent = `High contrast: ${s.contrast ? "on" : "off"}`;
    });
    // the ☰ menu's theme tile (the top-bar theme buttons are painted by paintThemeBtns in app.js)
    document.querySelectorAll('.st-tile[data-st="theme"]').forEach((b) => {
      b.querySelector('[data-st-ico="theme"]').innerHTML = ic(dark ? IC.sun : IC.moon);
      b.querySelector(".st-tt").textContent = dark ? "Light mode" : "Dark mode";
      b.setAttribute("aria-label", dark ? "Switch to light mode" : "Switch to dark mode");
    });
  }
  window.ccpQuickHTML = quickHTML;
  window.ccpPaintQuick = paintQuick;

  /* ---------- homepage tabs: they move into the ☰ menu whenever they don't fit ----------
     (bigger text, wider spacing or another font make them wider; measured, so any mix of settings works) */
  let navRO = null;
  function fitNav() {
    const nav = document.querySelector("#landing .lp-nav");
    if (!nav) return;
    const inner = nav.querySelector(".lp-nav-in"),
      menu = nav.querySelector(".lp-menu"),
      brand = nav.querySelector(".lp-brand"),
      acts = nav.querySelector(".lp-nav-actions");
    if (!inner || !menu || !brand || !acts) return;
    nav.classList.remove("is-tight"); // measure with the tabs showing (nothing is drawn in between)
    if (getComputedStyle(menu).display !== "none") {
      const m = menu.getBoundingClientRect(),
        b = brand.getBoundingClientRect(),
        a = acts.getBoundingClientRect();
      const tight = m.left < b.right + 2 || m.right > a.left - 2 || menu.scrollWidth > menu.clientWidth + 1; // (the tabs' own padding keeps the words apart; the ⚙ group placed at the far right doesn't count)
      nav.classList.toggle("is-tight", tight);
    }
    if (!navRO && "ResizeObserver" in window) navRO = new ResizeObserver(() => requestAnimationFrame(fitNav));
    if (navRO && !nav.dataset.stFit) {
      nav.dataset.stFit = "1";
      navRO.observe(nav);
    }
  }
  window.ccpFitNav = fitNav;
  window.addEventListener("ccp:settings", () => fitNav());
  if (document.fonts) document.fonts.addEventListener("loadingdone", () => fitNav());

  /* ---------- the Settings window (the same window as Log in / Edit profile) ---------- */
  let opener = null;
  const modal = () => document.getElementById("auth-modal");
  const isOpen = () => {
    const m = modal();
    return !!(m && m.classList.contains("open") && m.querySelector(".st-box"));
  };
  const radio = (name, value, label, icon, extra = "") =>
    `<label class="st-opt"><input type="radio" name="st-${name}" value="${value}" data-st-in="${name}"${extra}><span>${icon || ""}${label}</span></label>`;
  const sw = (key, title, hint, icon) =>
    `<div class="st-row"><span class="st-ic">${ic(icon)}</span><label class="st-lbl" for="st-${key}"><b>${title}</b><small id="st-${key}-hint">${hint}</small></label>
      <input type="checkbox" role="switch" class="st-switch" id="st-${key}" data-st-in="${key}" aria-describedby="st-${key}-hint"></div>`;
  function windowHTML() {
    return `<div class="auth-box st-box" role="dialog" aria-modal="true" aria-labelledby="st-title" aria-describedby="st-intro" tabindex="-1">
      <div class="auth-hd">
        <button type="button" class="x" data-st="close" aria-label="Close settings">✕</button>
        <h3 id="st-title">Settings</h3>
        <p id="st-intro">Make CCP comfortable to read and use. Changes show right away and are saved on this device.</p>
      </div>
      <div class="auth-body st-body">
        <section class="st-sec" aria-labelledby="st-h-look">
          <h4 id="st-h-look">Appearance</h4>
          <fieldset class="st-field"><legend>Theme</legend>
            <div class="st-seg">${radio("theme", "light", "Light", ic(IC.sun))}${radio("theme", "dark", "Dark", ic(IC.moon))}${radio("theme", "system", "Match device", ic(IC.device))}</div>
          </fieldset>
          ${sw("contrast", "High contrast", "Darker text, stronger borders and outlines, no see-through panels.", IC.contrast)}
        </section>
        <section class="st-sec" aria-labelledby="st-h-text">
          <h4 id="st-h-text">Text</h4>
          <fieldset class="st-field"><legend>Text size</legend>
            <div class="st-seg st-sizes">${SIZES.map((z, i) => radio("text", i, `<b class="st-a st-a${i}" aria-hidden="true">A</b><span class="st-sz"><span>${z.name}</span><small>${z.pct}%</small></span>`, "")).join("")}</div>
          </fieldset>
          ${sw("font", "Easy-to-read font", "Atkinson Hyperlegible Next, a font made for low-vision readers.", IC.font)}
          ${sw("links", "Underline links", "Every link gets a line under it, so links don’t rely on colour.", IC.link)}
          ${sw("spacing", "Wider spacing", "More space between lines, letters, words and paragraphs.", IC.spacing)}
        </section>
        <section class="st-sec" aria-labelledby="st-h-motion">
          <h4 id="st-h-motion">Motion</h4>
          ${sw("motion", "Reduce motion", "Stops the slides playing by themselves, Sanad’s show and the smooth scrolling.", IC.motion)}
        </section>
      </div>
      <div class="st-foot">
        <button type="button" class="st-reset" data-st="reset">Reset to default</button>
        <button type="button" class="st-done" data-st="close">Done</button>
      </div>
    </div>`;
  }
  function syncWindow() {
    if (!isOpen()) return;
    const box = modal().querySelector(".st-box");
    box.querySelectorAll('[data-st-in="theme"]').forEach((r) => (r.checked = r.value === s.theme));
    box.querySelectorAll('[data-st-in="text"]').forEach((r) => (r.checked = +r.value === s.text));
    ["contrast", "font", "links", "spacing"].forEach((k) => (box.querySelector(`#st-${k}`).checked = s[k]));
    const m = box.querySelector("#st-motion"),
      hint = box.querySelector("#st-motion-hint");
    m.checked = lessMotion();
    m.disabled = deviceLess.matches; // the device asks for less motion: it stays on
    hint.textContent = deviceLess.matches
      ? "On, because your device is set to reduce motion. Change it in the device’s settings."
      : "Stops the slides playing by themselves, Sanad’s show and the smooth scrolling.";
    box.querySelector(".st-reset").disabled = JSON.stringify(s) === JSON.stringify(DEFAULTS);
  }
  function openSettings(from) {
    const m = modal();
    if (!m) return;
    opener = from || document.activeElement;
    if (document.getElementById("lp-sheet")?.classList.contains("open") && typeof window.closeLpSheet === "function") window.closeLpSheet(false);
    m.innerHTML = windowHTML();
    m.classList.add("open", "st-open");
    syncWindow();
    m.querySelector(".st-box").focus();
  }
  function closeSettings() {
    const m = modal();
    if (!isOpen()) return;
    m.classList.remove("open", "st-open");
    m.innerHTML = "";
    // focus goes back to what opened it; if that is hidden now (the ☰ menu closed), to a visible ⚙ or the ☰ button
    const seen = (el) => el && el.isConnected && el.getClientRects().length > 0;
    const back = [opener, ...document.querySelectorAll(".st-q-gear"), document.getElementById("lp-burger")].find(seen);
    opener = null;
    if (back) back.focus({ preventScroll: true });
  }
  window.openSettings = openSettings;
  window.closeSettings = closeSettings;

  /* ---------- one listener for every button and switch (works for parts drawn later) ---------- */
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-st]");
    if (b) {
      const what = b.dataset.st;
      if (what === "theme") {
        if (typeof window.toggleTheme === "function") window.toggleTheme(b);
        else set({ theme: isDark() ? "light" : "dark" });
      } else if (what === "size") set({ text: (s.text + 1) % SIZES.length });
      else if (what === "contrast") set({ contrast: !s.contrast });
      else if (what === "open") openSettings(b);
      else if (what === "close") closeSettings();
      else if (what === "reset") {
        set({ ...DEFAULTS });
        modal().querySelector(".st-box").focus();
      }
      return;
    }
    // a click on the dimmed page around the window closes it
    if (isOpen() && e.target === modal()) closeSettings();
  });
  document.addEventListener("change", (e) => {
    const i = e.target.closest("[data-st-in]");
    if (!i || !isOpen()) return;
    const k = i.dataset.stIn;
    if (k === "theme") set({ theme: i.value });
    else if (k === "text") set({ text: +i.value });
    else set({ [k]: i.checked });
  });
  // the window: Escape closes it, Tab stays inside it
  document.addEventListener("keydown", (e) => {
    if (!isOpen()) return;
    if (e.key === "Escape") {
      e.preventDefault();
      closeSettings();
      return;
    }
    if (e.key !== "Tab") return;
    const box = modal().querySelector(".st-box"),
      f = [...box.querySelectorAll("button, input")].filter((el) => !el.disabled && el.offsetParent !== null && (el.type !== "radio" || el.checked));
    if (!f.length) return;
    const first = f[0],
      last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
  // draw the quick buttons' states once the page exists (and again whenever the device theme changes)
  document.addEventListener("DOMContentLoaded", paintQuick);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", paintQuick);
})();
