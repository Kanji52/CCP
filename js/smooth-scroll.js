"use strict";
/* smooth-scroll.js — smooth mouse-wheel scrolling on the logged-out homepage (v2.2.0).
   A mouse wheel moves the page in hard steps (about 100px per notch), so the scroll ruler's section names
   jump instead of gliding. This turns every wheel step into a short glide: the page eases towards where the
   wheel says it should be, a little more each frame (a "lerp"), so quick flicks build up and the ruler moves smoothly.

   Only the wheel changes. Keyboard, the scrollbar, touch, links, the ruler, the slider and ↑ / ↓ scroll as before.
   It stays out of the way for: touch screens, "reduce motion", sideways scrolling (the hero slider), Ctrl + wheel
   (zoom), and anything that scrolls by itself (the ☰ menu, dialogs, scrollable boxes).

   API (called from auth.js):
     CCPSmooth.mount({ container })   container = the homepage (#landing); only wheel events inside it are smoothed
     CCPSmooth.unmount()              removes every listener and stops any glide (on login) */
(function () {
  /* ---------- tuning ---------- */
  const SPEED = 1; // distance per wheel notch: 1 = the browser's normal distance, 1.2 = 20% further
  const GLIDE = 0.1; // share of the remaining distance covered each frame: smaller = smoother/longer, bigger = snappier
  const LINE_PX = 33; // px per "line" for wheels that report lines instead of pixels (Firefox)
  const POINTER_QUERY = "(pointer: fine) and (hover: hover)";
  const MOTION_QUERY = "(prefers-reduced-motion: no-preference)";
  const SCROLL_KEYS = new Set([" ", "PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);

  let live = null; // undo function of the current mount

  // "instant" so a page-wide scroll-behavior:smooth could never turn each frame into its own smooth scroll
  function setScroll(y) {
    try {
      scrollTo({ top: y, behavior: "instant" });
    } catch (_) {
      scrollTo(0, y);
    }
  }

  function mount(opts) {
    unmount(); // never two at once (logout → login → logout)
    const container = (opts && opts.container) || document.body;
    const html = document.documentElement;
    const st = { target: 0, pos: 0, raf: 0, set: -1, t: 0 };
    const maxY = () => Math.max(0, html.scrollHeight - innerHeight);
    const enabled = () => matchMedia(POINTER_QUERY).matches && matchMedia(MOTION_QUERY).matches && !(window.ccpLessMotion && ccpLessMotion()); // v2.2.0: or "Reduce motion" in Settings

    const stop = () => {
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = 0;
      st.set = -1;
      st.t = 0;
    };
    const frame = (now) => {
      st.raf = 0;
      // something else moved the page (a key, the scrollbar, a link, the ruler, ↑ / ↓): hand over and stop
      if (st.set >= 0 && Math.abs(scrollY - st.set) > 2) return stop();
      const dt = st.t ? Math.min(64, now - st.t) : 16.7;
      st.t = now;
      const k = 1 - Math.pow(1 - GLIDE, dt / 16.7); // the same feel on 60, 120 or 144 Hz screens
      st.target = Math.min(st.target, maxY());
      st.pos += (st.target - st.pos) * k;
      if (Math.abs(st.target - st.pos) < 0.5) st.pos = st.target;
      setScroll(st.pos);
      st.set = scrollY; // the browser may round to whole device pixels
      if (st.pos !== st.target) st.raf = requestAnimationFrame(frame);
      else stop();
    };

    // does something under the pointer (a menu, a dialog, a scrollable box) still have room to scroll itself?
    const scrollsItself = (el, dy) => {
      for (; el && el !== container && el !== document.body && el !== html; el = el.parentElement) {
        const s = getComputedStyle(el);
        if (!/(auto|scroll)/.test(s.overflowY) || el.scrollHeight <= el.clientHeight + 1) continue;
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 1 : el.scrollTop > 0) return true;
      }
      return false;
    };

    const onWheel = (e) => {
      if (!enabled() || e.defaultPrevented || e.ctrlKey || e.shiftKey) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // sideways: the hero slider handles it
      if (!container.contains(e.target) || html.style.overflow === "hidden") return; // ☰ menu open, dialogs
      if (scrollsItself(e.target, e.deltaY)) return;
      const dy = e.deltaY * (e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? innerHeight : 1) * SPEED;
      if (!dy) return;
      e.preventDefault();
      if (!st.raf) st.pos = st.target = scrollY; // start from wherever the page is now
      st.target = Math.max(0, Math.min(maxY(), st.target + dy));
      if (!st.raf) st.raf = requestAnimationFrame(frame);
    };
    const onKey = (e) => {
      if (SCROLL_KEYS.has(e.key)) stop(); // the keyboard scrolls the normal way
    };
    const onPointer = () => stop(); // a click or drag (scrollbar, the ruler's rail, links) takes over

    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("keydown", onKey, true);
    addEventListener("pointerdown", onPointer, true);
    live = () => {
      stop();
      removeEventListener("wheel", onWheel, { passive: false });
      removeEventListener("keydown", onKey, true);
      removeEventListener("pointerdown", onPointer, true);
    };
  }

  function unmount() {
    if (live) live();
    live = null;
  }

  window.CCPSmooth = { mount, unmount };
})();
