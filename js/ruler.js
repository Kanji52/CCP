"use strict";
/* ruler.js — the scroll ruler on the logged-out homepage (desktop only).
   Inspired by the scroll ruler on getartcraft.com (ported to plain JS from a React clone of that page).

   What it draws, inside #landing (position:fixed, z 38–39: under the nav 40, modals 60/70, toast 80, loader 95):
   - a 60px rail on the right edge with one tick per 1% of the page at 1:1 page scale. The tick column slides
     so the tick for the current scroll position sits under a needle with a rolling % readout;
   - hovering the rail zooms it out to a whole-page map (the visible part is bracketed); click or drag to scroll;
   - section headings travel on a path: queued at the bottom right, they ride up the rail beside their section,
     flip round the top corner into the "current" slot, then shrink into a pile at the top right.

   API (called from auth.js):
     CCPRuler.mount(sections, { container, navSelector })  sections = [{ id, label }] in page order; ids not found are skipped
     CCPRuler.unmount()                                     removes all DOM, listeners, observers, timers and the rAF loop
   mount() always unmounts first, so calling it again (logout → login → logout) never stacks two rulers.
   It only runs with a fine pointer + hover on a 1440px+ screen (never on phone/tablet user agents) and re-checks
   itself when that changes. prefers-reduced-motion → "static" mode: no flights or easing, instant jumps.
   The whole layer is aria-hidden: the page's top menu is the keyboard / screen-reader route. */
(function () {
  /* ---------- tuning (getartcraft's own defaults, with smaller type for CCP's narrower right gutter) ---------- */
  const RAIL_W = 60; // rail width
  const EDGE_PAD = 12; // gap between the rail's usable span and the nav / bottom edge
  const TICKS = 101; // 0..100 %
  const LABEL_EVERY = 5; // a % label on every 5th tick
  const HEADING_PX = 22; // current heading (horizontal)
  const RIDING_PX = 15; // heading riding up the rail (vertical)
  const QUEUE_PX = 12; // queued (bottom) and past (top pile) headings
  const TOP_PAD = 24; // nav bottom → first line of the top pile
  const QUEUE_SLOT = 16; // line pitch of the top pile and bottom queue
  const CURRENT_GAP = 20; // pile → current heading
  const QUEUE_PAD = 32; // viewport bottom → last queued heading
  const GUTTER_GAP = 20; // free space kept between the current heading and the page content
  const POOL_PAD = 40; // the frosted pools reach this far past the widest heading
  const ACTIVE_SLACK = 4; // a section counts as reached 4px before its landing line (scroll-padding + scroll-margin)
  const FLIP_ZONE = 200; // px of scrolling over which the next heading flips into the current slot
  const FLIP_EASE = 0.09; // v2.2.0: s, how softly the headings follow the scroll (0 = locked to it, bigger = floatier)
  const DETACH_ZONE = 240; // px of scrolling over which a queued heading moves onto the rail
  const STAGGER = 0.16; // per-letter delay inside a flight
  const ARC = 18; // how far a flight bows toward the page
  const JUMP_DUR = 1.25; // s, longest rail/heading jump (short hops are quicker)
  const SNAP_DELAY = 400; // ms of rest before a half-finished flip is settled
  const SNAP_DUR = 0.7; // s
  const DETACH_DUR = 0.7; // s, a queued heading's move onto the rail (time-based, so it never rests half-way)
  const INTRO_AT = 0.5, INTRO_DUR = 1, INTRO_STAGGER = 0.01; // ticks grow in after mounting
  const VEL_RADIUS = 180, VEL_MAX = 0.6; // ticks near the needle stretch with scroll speed
  const ZOOM_IN_DELAY = 150, ZOOM_OUT_DELAY = 150, ZOOM_LERP = 10, DRAG_LERP = 0.18;
  const YIELD_PAD = 24; // % labels fade where a riding heading passes
  const NEEDLE_FADE_PCT = 3; // the needle fades in over the first 3%
  const MAP_TONE = 0.6; // heading ink in the zoomed map (0 = --muted, 1 = --text)

  const RULER_QUERY = "(pointer: fine) and (hover: hover) and (min-width: 1440px)"; // v2.2.0: 1440 (was 1280) so the hero keeps its layout on 1280–1439px laptops
  const MOTION_QUERY = "(prefers-reduced-motion: no-preference)";
  const MOBILE_UA = /Android|iPhone|iPad|iPod|Mobile/i;
  const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);

  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
  const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
  const easeOutCubic = (t) => 1 - (1 - t) ** 3;
  // v2.2.0: one letter's pose part-way along a staggered flight from pose a to pose b (the same curve the
  // render loop draws), so a flight can start from wherever an earlier one has got to
  function flight(a, b, t, e, n, animated) {
    const d = !animated ? (t >= 0.5 ? 1 : 0) : easeInOutCubic(clamp01(t * (1 + (n - 1) * STAGGER) - (n - 1 - e) * STAGGER));
    const gx = (a.x + b.x) / 2 - (animated ? ARC : 0), gy = (a.y + b.y) / 2, k = 1 - d;
    return {
      x: k * k * a.x + 2 * k * d * gx + d * d * b.x,
      y: k * k * a.y + 2 * k * d * gy + d * d * b.y,
      rot: a.rot + (b.rot - a.rot) * d,
      scale: a.scale + (b.scale - a.scale) * d,
      tone: a.tone + (b.tone - a.tone) * d,
    };
  }
  // heading ink: 0 = var(--muted) (queued/past), 1 = var(--text) (current); both pass 4.5:1 on --bg in either theme
  const ink = (tone) =>
    tone >= 0.995 ? "var(--text)" : tone <= 0.005 ? "var(--muted)" : `color-mix(in srgb, var(--text) ${(100 * tone).toFixed(1)}%, var(--muted))`;

  function readMode() {
    if (MOBILE_UA.test(navigator.userAgent) || !matchMedia(RULER_QUERY).matches) return null;
    return matchMedia(MOTION_QUERY).matches && !(window.ccpLessMotion && ccpLessMotion()) ? "full" : "static"; // v2.2.0: or "Reduce motion" in Settings
  }
  // "instant" so a site-wide scroll-behavior:smooth can't turn every tween frame into its own smooth scroll
  function setScroll(y) {
    try { scrollTo({ top: y, behavior: "instant" }); } catch (_) { scrollTo(0, y); }
  }
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  let live = null; // { cleanups: [] } of the current mount, null when unmounted

  function unmount() {
    if (!live) return;
    const fns = live.cleanups;
    live = null;
    for (let i = fns.length - 1; i >= 0; i--) { try { fns[i](); } catch (_) {} }
  }

  function mount(sections, opts) {
    unmount();
    opts = opts || {};
    const container = opts.container || document.getElementById("landing") || document.body;
    if (!container.isConnected) return;
    const me = { cleanups: [] };
    live = me;
    const on = (target, type, fn, o) => {
      target.addEventListener(type, fn, o);
      me.cleanups.push(() => target.removeEventListener(type, fn, o));
    };
    // Re-check on screen / pointer / motion changes: mount again with the new mode (or go dormant).
    const mode = readMode();
    [RULER_QUERY, MOTION_QUERY].forEach((q) =>
      on(matchMedia(q), "change", () => { if (live === me && readMode() !== mode) mount(sections, opts); })
    );
    on(window, "ccp:settings", () => { if (live === me && readMode() !== mode) mount(sections, opts); }); // v2.2.0
    if (mode) start(me, on, container, sections || [], opts.navSelector || ".lp-nav", mode === "full");
  }

  function start(me, on, container, sectionsIn, navSelector, animated) {
    const html = document.documentElement;
    let nav = null;
    try { nav = container.querySelector(navSelector) || document.querySelector(navSelector); } catch (_) {}
    const secs = sectionsIn.filter((x) => x && x.id && document.getElementById(x.id)).map((x) => ({ id: x.id, label: String(x.label || x.id) }));

    /* ---------- DOM (built once; the frame loop only writes transform / opacity / colour) ---------- */
    const root = el("div", "ccp-ruler" + (animated ? "" : " is-static"));
    root.setAttribute("aria-hidden", "true");
    const pools = el("div", "ccp-ruler-pools", root);
    const topPool = el("div", "ccp-ruler-pool is-top", pools);
    const botPool = el("div", "ccp-ruler-pool is-bottom", pools);
    const rail = el("div", "ccp-ruler-rail", root);
    el("div", "ccp-ruler-frost", rail);
    const ticksBox = el("div", "ccp-ruler-ticks", rail);
    const rows = [], lines = [], labels = [];
    for (let i = 0; i < TICKS; i++) {
      const major = i % LABEL_EVERY === 0;
      const row = el("div", "ccp-ruler-row" + (major ? " is-major" : ""), ticksBox);
      rows.push(row);
      lines.push(el("span", "ccp-ruler-line", row));
      labels.push(major ? el("span", "ccp-ruler-label", row, String(i)) : null);
    }
    const bracket = el("div", "ccp-ruler-bracket", rail);
    const needle = el("div", "ccp-ruler-needle", rail);
    el("span", "ccp-ruler-needle-line", needle);
    const readout = el("span", "ccp-ruler-readout", needle);
    const digitBox = el("span", "ccp-ruler-digits", readout);
    const digitCols = [0, 1, 2].map(() => {
      const col = el("span", "ccp-ruler-digit-col", digitBox);
      for (let d = 0; d < 10; d++) el("span", null, col, String(d));
      return col;
    });
    el("span", "ccp-ruler-pct", readout, "%");
    const ghost = el("div", "ccp-ruler-ghost", root);
    const heads = el("div", "ccp-ruler-heads", root);
    const measurer = el("div", "ccp-ruler-measure", root); // untransformed copies of the letters, for widths
    heads.style.fontSize = measurer.style.fontSize = HEADING_PX + "px";
    const links = [], letters = [], probes = [];
    secs.forEach((sec, i) => {
      const a = el("a", "ccp-ruler-link", heads);
      a.href = "#" + sec.id;
      a.tabIndex = -1;
      a.addEventListener("click", (e) => {
        if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // let "open in new tab" work
        e.preventDefault();
        e.stopPropagation();
        jumpTo(i);
      });
      a.addEventListener("mousedown", (e) => e.preventDefault()); // keep focus out of this aria-hidden layer
      a.addEventListener("pointerenter", () => {
        s.hoverHeading = i;
        if (s.zoomIntent) clearTimeout(s.zoomTimer); // the map stays open while a map heading is hovered
        wake();
      });
      a.addEventListener("pointerleave", () => {
        if (s.hoverHeading === i) s.hoverHeading = -1;
        if (s.zoomIntent) setZoom(false, ZOOM_OUT_DELAY);
        wake();
      });
      links.push(a);
      letters.push([...sec.label].map((ch) => el("span", "ccp-ruler-letter", heads, ch)));
      const row = el("div", null, measurer);
      probes.push([...sec.label].map((ch) => el("span", "ccp-ruler-letter", row, ch)));
    });
    container.appendChild(root);
    me.cleanups.push(() => root.remove()); // works even if renderLanding() already detached it

    /* ---------- state ---------- */
    const s = {
      zoom: 0, zoomIntent: false, zoomTimer: 0, hovering: false, ghostY: 0,
      dragging: false, dragMoved: 0, dragTarget: null, dragPos: 0, tween: null,
      jumping: false, snapping: false, armed: true, snapSince: null, lastY: -1, velocity: 0,
      hoverHeading: -1, hover: secs.map(() => 0), flash: secs.map(() => 0), prevPct: -1, prevDigits: [-1, -1, -1], readoutAbove: false, navB: -1,
      det: { i: -1, v: 0, goal: 0 },
    };
    me.cleanups.push(() => clearTimeout(s.zoomTimer));
    function setZoom(v, delay) {
      clearTimeout(s.zoomTimer);
      s.zoomTimer = setTimeout(() => { s.zoomIntent = v; wake(); }, delay);
    }

    /* ---------- geometry (measured on mount / resize / font load, not every frame) ---------- */
    const g = { docH: 1, vh: 1, vw: 1, navH: 0, maxScroll: 1, widest: 0, tops: [], ends: [] };
    // Bottom edge of the sticky nav right now. A strip above the nav (the promo bar) pushes it down at the
    // top of the page, so this is read once per frame (before any writes) instead of being cached.
    const navBottom = () => (nav ? Math.max(0, nav.getBoundingClientRect().bottom) : 0);
    const words = secs.map(() => ({ adv: [], cum: [], width: 0 }));
    let needMeasure = true, measured = false;

    // Where a section "lands": its top just under the sticky nav, honouring the page's scroll-padding-top
    // (landing.css) plus the section's own scroll-margin-top, the same offset an in-page #link uses.
    function landing(i) {
      const sec = document.getElementById(secs[i].id);
      if (!sec) return { top: 0, at: 0 };
      const top = sec.getBoundingClientRect().top + scrollY;
      const smt = (parseFloat(getComputedStyle(html).scrollPaddingTop) || 0) + (parseFloat(getComputedStyle(sec).scrollMarginTop) || 0);
      return { top, at: i === 0 ? 0 : top - (smt > 0 ? smt : g.navH) };
    }
    // Pad the page's .lp-wrap columns (not the nav's) on both sides, so their content ends left of the current
    // heading and stays centred under the menu. The nav's column is never padded, so it gives the normal padding.
    function applyGutter() {
      let right = 0;
      container.querySelectorAll(".lp-wrap").forEach((w) => {
        if ((nav && nav.contains(w)) || w.closest(".lp-promo")) return; // same exclusions as ruler.css
        const r = w.getBoundingClientRect();
        // v2.2.0: the hero slides sit side by side in a sideways scroller, so measure each one as if it were on screen
        const slide = w.closest(".lp-slide"),
          shift = slide ? slide.getBoundingClientRect().left : 0;
        if (r.width && r.right - shift > right) right = r.right - shift;
      });
      const navWrap = nav && nav.querySelector(".lp-wrap");
      const basePad = navWrap ? parseFloat(getComputedStyle(navWrap).paddingRight) || 0 : 0;
      const pad = Math.ceil(right - (g.vw - RAIL_W - g.widest - GUTTER_GAP));
      if (right && pad > basePad) {
        html.style.setProperty("--ruler-pad", pad + "px");
        html.setAttribute("data-ruler-gutter", "");
      } else {
        html.removeAttribute("data-ruler-gutter");
        html.style.removeProperty("--ruler-pad");
      }
    }
    function measure() {
      needMeasure = false;
      words.forEach((w, i) => {
        let acc = 0;
        probes[i].forEach((p, e) => { const adv = p.getBoundingClientRect().width; w.adv[e] = adv; w.cum[e] = acc; acc += adv; });
        w.width = acc;
      });
      g.widest = words.reduce((m, w) => Math.max(m, w.width), 0);
      g.vw = html.clientWidth;
      g.vh = innerHeight;
      applyGutter(); // before reading tops: the gutter can make the page taller
      g.navH = nav ? nav.getBoundingClientRect().height : 0;
      g.docH = Math.max(1, html.scrollHeight);
      const realMax = Math.max(0, g.docH - g.vh);
      g.maxScroll = Math.max(1, realMax);
      secs.forEach((_, i) => {
        const l = landing(i);
        g.tops[i] = l.top;
        // the scroll position at which section i becomes current (reachable even for a short last section)
        g.ends[i] = Math.min(l.at - ACTIVE_SLACK, realMax - 1);
      });
      s.navB = -1; // redraw the nav-dependent parts
      topPool.style.width = botPool.style.width = g.widest + RAIL_W + POOL_PAD + "px";
      botPool.style.height = QUEUE_PAD + QUEUE_SLOT * Math.max(0, secs.length - 1) + RIDING_PX + POOL_PAD + "px";
      measured = g.vw > 0 && words.every((w) => w.width > 0);
      if (measured) root.classList.add("is-ready");
    }

    /* ---------- scrolling: one small rAF tween (no Lenis), cancelled by the visitor's own wheel/touch/keys ---------- */
    function scrollToY(target, dur, ease, done) {
      target = Math.max(0, Math.min(Math.max(0, g.docH - g.vh), target));
      s.tween = null;
      s.dragTarget = null;
      if (!animated || !dur) { setScroll(target); if (done) done(); }
      else s.tween = { from: scrollY, to: target, t0: performance.now(), dur: dur * 1000, ease, done };
      wake();
    }
    const hopDur = (target) => JUMP_DUR * (0.4 + 0.6 * Math.min(1, Math.abs(target - scrollY) / (2.5 * innerHeight)));
    function jumpTo(i) {
      const target = landing(i).at; // fresh read: images may have loaded since the last measure
      s.flash[i] = performance.now() + 350;
      s.jumping = true;
      s.armed = false;
      scrollToY(target, hopDur(target), easeOutExpo, () => { s.jumping = false; });
    }
    const progressAt = (clientY) => {
      const base = navBottom() + EDGE_PAD, span = Math.max(1, innerHeight - base - EDGE_PAD);
      return clamp01((clientY - base) / span) * Math.max(0, html.scrollHeight - innerHeight);
    };

    /* ---------- rail input: hover = zoom to map, click = jump there, drag = scrub ---------- */
    rail.addEventListener("pointerenter", (e) => { s.hovering = true; s.ghostY = e.clientY; setZoom(true, ZOOM_IN_DELAY); wake(); });
    rail.addEventListener("pointerleave", () => { s.hovering = false; setZoom(false, ZOOM_OUT_DELAY); wake(); });
    rail.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no text selection while scrubbing
      s.dragging = true;
      s.dragMoved = 0;
      s.ghostY = e.clientY;
      try { rail.setPointerCapture(e.pointerId); } catch (_) {}
    });
    rail.addEventListener("pointermove", (e) => {
      if (s.dragging) {
        s.dragMoved += Math.abs(e.clientY - s.ghostY);
        if (s.dragMoved > 4) {
          if (s.dragTarget === null) s.dragPos = scrollY;
          s.tween = null;
          s.dragTarget = progressAt(e.clientY);
          s.armed = true;
        }
      }
      s.ghostY = e.clientY;
      wake();
    });
    const endDrag = (e) => {
      s.dragging = false;
      try { if (rail.hasPointerCapture(e.pointerId)) rail.releasePointerCapture(e.pointerId); } catch (_) {}
      wake();
    };
    rail.addEventListener("pointerup", endDrag);
    rail.addEventListener("pointercancel", endDrag);
    rail.addEventListener("click", (e) => {
      if (s.dragMoved > 4) return; // that was a drag
      const target = progressAt(e.clientY);
      s.armed = false; // an exact spot was chosen: don't snap away from it
      scrollToY(target, hopDur(target), easeOutExpo);
    });

    /* ---------- page listeners (all removed by unmount) ---------- */
    const userScroll = () => {
      s.armed = true;
      if (s.tween || s.dragTarget !== null) { s.tween = null; s.dragTarget = null; s.jumping = s.snapping = false; }
      wake();
    };
    // Anything else the visitor does (a click, a menu link, Tab focus) takes over from a running snap or jump,
    // and a pending snap is dropped. Capture phase: a heading or rail click cancels first, then starts its own jump.
    const yieldTween = () => {
      s.armed = false;
      s.snapSince = null;
      if (s.tween) { s.tween = null; s.jumping = s.snapping = false; }
    };
    on(container, "pointerdown", yieldTween, true);
    on(container, "click", yieldTween, true);
    on(document, "focusin", yieldTween);
    // only input aimed at the landing counts (not the register modal, which sits outside #landing)
    on(window, "wheel", (e) => { if (container.contains(e.target)) userScroll(); }, { passive: true });
    on(window, "touchmove", (e) => { if (container.contains(e.target)) userScroll(); }, { passive: true });
    on(window, "keydown", (e) => {
      const t = e.target;
      if (!SCROLL_KEYS.has(e.key) || !t || t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if (t === document.body || t === html || container.contains(t)) userScroll();
    });
    on(window, "scroll", () => wake(), { passive: true });
    on(window, "resize", () => { needMeasure = true; wake(); });
    on(document, "visibilitychange", () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else wake();
    });
    if (typeof ResizeObserver === "function") {
      // measuring is deferred to the next frame so a gutter change never re-enters the observer
      const ro = new ResizeObserver(() => { needMeasure = true; wake(); });
      [document.body, container, nav].forEach((t) => t && ro.observe(t));
      me.cleanups.push(() => ro.disconnect());
    }
    if (document.fonts) {
      const refit = () => { if (live === me) { needMeasure = true; wake(); } };
      document.fonts.ready.then(refit).catch(() => {});
      on(document.fonts, "loadingdone", refit);
    }

    // <html> flags: data-ruler="on" hides the native scrollbar (kept in "static" mode); the gutter flags come from applyGutter()
    html.dataset.ruler = animated ? "on" : "static";
    me.cleanups.push(() => {
      delete html.dataset.ruler;
      html.removeAttribute("data-ruler-gutter");
      html.style.removeProperty("--ruler-pad");
    });

    /* ---------- the frame loop: runs while something moves, sleeps when idle, pauses while the tab is hidden ---------- */
    let raf = 0, last = 0, fresh = true;
    const mountTime = performance.now();
    function wake() {
      if (raf || document.hidden || live !== me) return;
      fresh = true;
      raf = requestAnimationFrame(frame);
    }
    me.cleanups.push(() => { cancelAnimationFrame(raf); raf = 0; });

    function frame(now) {
      raf = 0;
      if (live !== me) return;
      const dt = fresh ? 1 / 60 : Math.min(0.1, Math.max(0, (now - last) / 1000));
      fresh = false;
      last = now;
      if (needMeasure) measure();
      if (!measured) return; // e.g. the landing is hidden; the resize observer wakes us again
      let busy = false;

      // programmatic scrolling first, so this frame draws the position it sets
      if (s.tween && s.tween.last != null && Math.abs(scrollY - s.tween.last) > 2) {
        s.tween = null; // something else scrolled the page meanwhile (find-in-page, a link, the browser): let it win
        s.jumping = s.snapping = false;
      }
      if (s.tween) {
        const tw = s.tween, t = clamp01((now - tw.t0) / tw.dur);
        tw.last = tw.from + (tw.to - tw.from) * tw.ease(t);
        setScroll(tw.last);
        if (t >= 1) { s.tween = null; if (tw.done) tw.done(); }
        busy = true;
      } else if (s.dragTarget !== null) {
        s.dragPos += (s.dragTarget - s.dragPos) * (animated ? 1 - (1 - DRAG_LERP) ** (dt * 60) : 1);
        if (Math.abs(s.dragTarget - s.dragPos) < 0.5) s.dragPos = s.dragTarget;
        setScroll(s.dragPos);
        if (s.dragPos !== s.dragTarget) busy = true;
        else if (!s.dragging) s.dragTarget = null;
      }

      const { docH, vh, vw, maxScroll, tops, ends } = g;
      const y = scrollY;
      const navH = navBottom();
      if (navH !== s.navB) {
        s.navB = navH;
        rail.style.clipPath = `inset(${navH}px 0 0 0)`; // ticks never slide under the translucent nav
        topPool.style.top = navH + "px"; // under the nav, never over the promo strip above it
        topPool.style.height = TOP_PAD + QUEUE_SLOT * Math.max(0, secs.length - 1) + CURRENT_GAP + HEADING_PX + POOL_PAD + "px";
      }
      const p = clamp01(y / maxScroll);
      const base = navH + EDGE_PAD;
      const span = Math.max(1, vh - base - EDGE_PAD);
      // offset of the 1:1 tick column: the tick for the current position sits under the needle
      const colY = base + p * span - p * docH;

      // v2.2.0: a big leap this frame (a menu link, the up/down buttons, a far rail click) lets headings settle at once
      const leapt = s.jumping || (s.lastY >= 0 && Math.abs(y - s.lastY) > vh * 0.6);
      if (y !== s.lastY) {
        const v = s.lastY < 0 ? 0 : (y - s.lastY) / Math.max(dt, 1e-3);
        s.velocity += (v - s.velocity) * 0.25;
        s.lastY = y;
        busy = true;
      } else s.velocity *= Math.exp(-dt / 0.1);
      if (animated && Math.abs(s.velocity) > 5) busy = true;

      const zoomTarget = s.zoomIntent || s.dragging ? 1 : 0;
      s.zoom += (zoomTarget - s.zoom) * (animated ? 1 - Math.exp(-ZOOM_LERP * dt) : 1);
      if (Math.abs(s.zoom - zoomTarget) < 0.001) s.zoom = zoomTarget;
      else busy = true;
      const z = s.zoom;

      /* ---- headings ---- */
      const count = secs.length, lastIdx = count - 1;
      // v2.2.0 (smoother): the headings follow a softened copy of the scroll position, so a fast flick, the keyboard
      // or a scrollbar drag makes them glide instead of jump. A big leap (a menu link, the up/down buttons) shows at once.
      if (s.ys == null || leapt || !animated) s.ys = y;
      else {
        s.ys += (y - s.ys) * (1 - Math.exp(-dt / FLIP_EASE));
        if (Math.abs(y - s.ys) < 0.5) s.ys = y;
        else busy = true;
      }
      const flip = ends.map((end, i) => (i === 0 ? 1 : clamp01((s.ys - end + FLIP_ZONE) / FLIP_ZONE)));
      let current = 0;
      for (let i = 1; i < count; i++) if (flip[i] >= 1) current = i;
      const next = current + 1;
      const nextFlip = next <= lastIdx ? flip[next] : 0;
      const railLeft = vw - RAIL_W, railX = vw - RAIL_W / 2;
      const qs = QUEUE_PX / HEADING_PX, rs = RIDING_PX / HEADING_PX;
      const pileY = (k) => navH + TOP_PAD + QUEUE_SLOT * k;
      const activeY = (k) => pileY(k) + CURRENT_GAP;
      const slotY = (i) => vh - QUEUE_PAD - QUEUE_SLOT * (lastIdx - i);
      const tickPerScroll = (docH - span) / maxScroll;
      let ridingSpan = null;
      let bottomPoolOpacity = next <= lastIdx ? 1 : 0;

      for (let i = 0; i < count; i++) {
        const w = words[i], L = letters[i], n = L.length;
        // poses: horizontal right-aligned to the rail, or vertical on the rail (reading upwards)
        const horiz = (e, yy, scale, tone) => ({ x: railLeft - scale * (w.width - w.cum[e] - w.adv[e] / 2), y: yy, rot: 0, scale, tone });
        const vert = (e, top) => ({ x: railX, y: top + rs * (w.width - w.cum[e] - w.adv[e] / 2), rot: -90, scale: rs, tone: 0 });
        // each letter moves from pose `from` to pose `to`; `t` is the progress of that move
        let from, to, t = 1, staggered = false;
        const tickTop = colY + tops[i];
        if (i < current) {
          from = to = (e) => horiz(e, pileY(i), qs, 0);
        } else if (i === current) {
          from = (e) => horiz(e, activeY(current), 1, 1);
          to = (e) => horiz(e, pileY(current), qs, 0);
          t = nextFlip;
        } else if (i === next) {
          // v2.2.0 (smoother): one continuous path out of the bottom queue, onto the rail and round the corner into
          // the current slot. The queue -> rail move keeps running even if the flip has already begun, and the flip
          // starts from wherever the letters are, so they never jump from the queue straight onto the rail.
          const besideTop = slotY(i) - rs * w.width;
          const detachSpan = DETACH_ZONE * tickPerScroll;
          const raw = nextFlip > 0 || tickTop <= besideTop ? 1 : clamp01((besideTop + detachSpan - tickTop) / detachSpan);
          // the scroll only decides the direction (with a little hysteresis); the move itself runs on time
          const d = s.det;
          if (d.i !== i) {
            // scrolled down onto a new "next" heading: it is still in the queue, so it glides out from there.
            // Otherwise (first frame, scrolling back up, a big jump, static mode) it starts settled, as before.
            const fromQueue = animated && d.i >= 0 && i > d.i && !leapt;
            d.i = i;
            d.goal = raw >= 0.5 ? 1 : 0;
            d.v = fromQueue ? 0 : d.goal;
          } else if (raw >= 0.6) d.goal = 1;
          else if (raw <= 0.4) d.goal = 0;
          if (!animated) d.v = d.goal;
          else if (d.v !== d.goal) {
            const step = dt / DETACH_DUR;
            d.v = d.goal > d.v ? Math.min(d.goal, d.v + step) : Math.max(d.goal, d.v - step);
            busy = true;
          }
          const detach = d.v;
          const top = Math.min(tickTop, besideTop); // on the rail it waits beside its slot until its tick arrives, then rides up
          const ride = (e) => vert(e, top);
          // where the letters are now: in the queue, part-way out of it (a staggered flight), or on the rail
          const out = detach >= 1 ? ride : (e) => flight(horiz(e, slotY(i), qs, 0), ride(e), detach, e, n, animated);
          if (nextFlip > 0) {
            // flip: from there to the current slot, round the top corner
            from = out;
            to = (e) => horiz(e, activeY(current + 1), 1, 1);
            t = nextFlip;
            staggered = true;
            ridingSpan = [top, top + rs * w.width];
          } else {
            from = to = out;
            if (detach >= 1) ridingSpan = [top, top + rs * w.width];
            if (i === lastIdx) bottomPoolOpacity = 1 - detach;
          }
        } else {
          from = to = (e) => horiz(e, slotY(i), qs, 0);
        }

        const mapY = base + (tops[i] / docH) * span;
        const hoverTarget = s.hoverHeading === i ? 1 : 0;
        s.hover[i] += (hoverTarget - s.hover[i]) * (animated ? 1 - Math.exp(-dt / 0.08) : 1);
        if (Math.abs(hoverTarget - s.hover[i]) < 0.002) s.hover[i] = hoverTarget;
        else busy = true;
        const q = s.hover[i];
        const flash = clamp01((s.flash[i] - now) / 350);
        if (flash > 0) busy = true;

        // letters start one after another (the last letter leads); static mode swaps poses halfway instead
        const staggerSpan = 1 + (n - 1) * STAGGER;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let e = 0; e < n; e++) {
          const a = from(e), m = to(e);
          const d = !animated ? (t >= 0.5 ? 1 : 0) : staggered ? easeInOutCubic(clamp01(t * staggerSpan - (n - 1 - e) * STAGGER)) : t;
          // quadratic path; staggered flights bow toward the page by ARC px mid-flight
          const gx = (a.x + m.x) / 2 - (staggered && animated ? ARC : 0), gy = (a.y + m.y) / 2, b = 1 - d;
          let x = b * b * a.x + 2 * b * d * gx + d * d * m.x;
          let yy = b * b * a.y + 2 * b * d * gy + d * d * m.y;
          let rot = a.rot + (m.rot - a.rot) * d;
          let scale = a.scale + (m.scale - a.scale) * d;
          let tone = a.tone + (m.tone - a.tone) * d;
          if (z > 0) {
            const mp = horiz(e, mapY, qs, MAP_TONE);
            x += (mp.x - x) * z;
            yy += (mp.y - yy) * z;
            rot *= 1 - z;
            scale += (mp.scale - scale) * z;
            tone += (mp.tone - tone) * z;
          }
          const letter = L[e];
          letter.style.transform = `translate3d(${x}px, ${yy}px, 0) translate(-50%, -50%) rotate(${rot}deg) scale(${scale})`;
          const c = ink(tone + (1 - tone) * q); // hovering a heading brings it to full ink
          letter.style.color = flash > 0.01 ? `color-mix(in srgb, var(--primary-600) ${(70 * flash).toFixed(0)}%, ${c})` : c;
          // hit-box half extents (+2px slack), swapped once a letter is more upright than flat
          const along = (w.adv[e] * scale) / 2 + 2, across = (HEADING_PX * scale) / 2 + 2, up = Math.abs(rot) > 45;
          const ex = up ? across : along, ey = up ? along : across;
          if (x - ex < minX) minX = x - ex;
          if (x + ex > maxX) maxX = x + ex;
          if (yy - ey < minY) minY = yy - ey;
          if (yy + ey > maxY) maxY = yy + ey;
        }
        if (Number.isFinite(minX)) {
          const ls = links[i].style;
          ls.left = minX - 2 + "px";
          ls.top = minY - 2 + "px";
          ls.width = maxX - minX + 4 + "px";
          ls.height = maxY - minY + 4 + "px";
        }
      }
      botPool.style.opacity = String(bottomPoolOpacity);

      /* ---- ticks ---- */
      const needleY = base + p * span;
      const needleAlpha = clamp01(p / (NEEDLE_FADE_PCT / 100));
      const introT = (now - mountTime) / 1000 - INTRO_AT;
      if (animated && introT < INTRO_DUR + TICKS * INTRO_STAGGER) busy = true;
      const needleDoc = p * docH, speed = Math.min(1, Math.abs(s.velocity) / 3000);
      for (let i = 0; i < TICKS; i++) {
        const docY = (i / 100) * docH;
        const y1 = colY + docY, yz = base + (i / 100) * span, ty = y1 + (yz - y1) * z;
        rows[i].style.transform = `translate3d(0, ${ty}px, 0)`;
        const dist = Math.abs(docY - needleDoc), near = dist < VEL_RADIUS ? 1 - dist / VEL_RADIUS : 0;
        const stretch = animated ? 1 + VEL_MAX * speed * near * (1 - z) : 1;
        const intro = animated ? easeOutCubic(clamp01((introT - i * INTRO_STAGGER) / INTRO_DUR)) : 1;
        lines[i].style.transform = `scaleX(${intro * stretch})`;
        const lb = labels[i];
        if (lb) {
          let yieldBy = 1; // fade where the riding heading passes over the label
          if (ridingSpan) yieldBy = clamp01(Math.max(0, ridingSpan[0] - ty, ty - ridingSpan[1]) / YIELD_PAD);
          const underNeedle = needleAlpha * (1 - clamp01((Math.abs(ty - needleY) - 9) / 9)); // the readout shows it
          lb.style.opacity = String((yieldBy + (1 - yieldBy) * z) * intro * (1 - underNeedle));
        }
      }

      /* ---- needle + rolling % readout ---- */
      needle.style.transform = `translate3d(0, ${needleY}px, 0)`;
      needle.style.opacity = String(needleAlpha);
      const above = needleY > base + span - 30; // near the bottom the readout moves above the needle
      if (above !== s.readoutAbove) {
        s.readoutAbove = above;
        readout.classList.toggle("is-above", above);
      }
      const pct = Math.round(100 * p);
      if (pct !== s.prevPct) {
        s.prevPct = pct;
        const digits = String(pct).padStart(3, "0");
        for (let k = 0; k < 3; k++) {
          const dg = digits.charCodeAt(k) - 48;
          if (dg !== s.prevDigits[k]) { s.prevDigits[k] = dg; digitCols[k].style.transform = `translateY(${-dg}em)`; }
        }
      }

      /* ---- zoomed map: bracket the visible span; ghost line = where a click would land ---- */
      bracket.style.height = (vh / docH) * span + "px";
      bracket.style.transform = `translate3d(0, ${base + (y / docH) * span}px, 0)`;
      bracket.style.opacity = String(z);
      ghost.style.transform = `translate3d(0, ${Math.min(base + span, Math.max(base, s.ghostY))}px, 0)`;
      ghost.style.opacity = s.hovering ? "1" : "0";

      /* ---- snap: settle a half-finished flip once the visitor's own scrolling rests (full mode only) ---- */
      if (s.dragging) s.armed = true;
      const halfDone = nextFlip > 0.04 && nextFlip < 0.96;
      if (s.snapping) {
        if (!halfDone) s.snapping = false;
      } else if (animated && halfDone && s.armed && !s.jumping && !s.dragging && s.dragTarget === null && Math.abs(s.velocity) < 30 && z < 0.3) {
        if (s.snapSince === null) s.snapSince = now;
        else if (now - s.snapSince > SNAP_DELAY) {
          const end = ends[next];
          const target = nextFlip >= 0.5 ? end + ACTIVE_SLACK : end - FLIP_ZONE - ACTIVE_SLACK;
          s.snapping = true;
          s.armed = false;
          s.snapSince = null;
          scrollToY(target, SNAP_DUR, easeInOutCubic, () => { s.snapping = false; });
        }
        busy = true; // keep ticking until the snap fires
      } else s.snapSince = null;

      if (busy) raf = requestAnimationFrame(frame);
    }

    wake();
  }

  window.CCPRuler = { mount, unmount };
})();
