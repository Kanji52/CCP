/* =================================================================
   Zameel — study & collaboration platform (interactive prototype)
   All data below is illustrative sample data for the demo.
================================================================= */
"use strict";
const $ = (s,r=document)=>r.querySelector(s);
const ICON={
  home:'<path d="M3 10.6 12 3l9 7.6"/><path d="M5 9.4V21h14V9.4"/>',
  sets:'<rect x="3" y="7" width="13.5" height="13.5" rx="2.5"/><path d="M7.5 4H18a2.5 2.5 0 0 1 2.5 2.5V17"/>',
  quiz:'<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8z"/>',
  partner:'<circle cx="9" cy="8" r="3.3"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.2a3 3 0 0 1 0 5.9"/><path d="M18.5 20a6.2 6.2 0 0 0-3-5.3"/>',
  rooms:'<path d="M4.5 5h15a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 4V6.5A1.5 1.5 0 0 1 6 5"/>',
  library:'<path d="M5 4.5h10.5a2 2 0 0 1 2 2V21a1.5 1.5 0 0 0-1.5-1.5H5z"/><path d="M5 4.5V21"/>',
  folder:'<path d=\"M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z\"/>',
  pen:'<path d=\"M15.5 5.5l3 3M4 20l3.6-.7L19 7.9a1.8 1.8 0 0 0-2.5-2.5L5.7 16.4z\"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  send:'<path d="m4.5 12 15-6.5L14 20l-2.4-6.4z"/>',
  search:'<circle cx="11" cy="11" r="7.5"/><path d="m17 17 4 4"/>',
  back:'<path d="m14 6-6 6 6 6"/>',
  check:'<path d="m5 12 4.5 4.5L19 7"/>',
  sun:'<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8"/>',
  moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  flame:'<path d="M12 3s5 3.6 5 9a5 5 0 0 1-10 0c0-1.8 1-3 1-3s.2 2 2 2c1.5 0 1-3.5 2-8z"/>',
  alert:'<path d="M10.3 3.8 2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.8a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5"/><path d="M12 17h.01"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>'
};
const svg=(n,w=20)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`;
const svgFill=n=>`<svg viewBox="0 0 24 24" fill="currentColor">${ICON[n]}</svg>`;

// v2.5.0: `short` is the phone tab-bar label. Before this, the tab bar used label.split(' ')[0],
// which showed "Study" for BOTH Study Sets and Study Rooms — two tabs with the same word.
const NAV=[
  {id:'home',label:'Home',icon:'home',short:'Home',sub:'Study together, learn better.'},
  {id:'sets',label:'Study Sets',icon:'sets',short:'Sets',sub:'Your flashcard & quiz sets.'},
  {id:'quiz',label:'Live Quiz',icon:'quiz',short:'Quiz',sub:'Host or join a live group quiz.'},
  {id:'partner',label:'Find a Partner',icon:'partner',short:'Partner',sub:'Match with a classmate to study.'},
  {id:'rooms',label:'Study Rooms',icon:'rooms',short:'Rooms',sub:'Study together in real time.'},
  {id:'resources',label:'Resources',icon:'folder',short:'Resources',sub:'Study sets and materials shared at your college.'}
  // v2.4.0: 'library' (Shared sets from your college) is now the "Study sets" filter in Resources
];
const SETCOLORS=['#4f46e5','#fb6a4a','#0f9d94','#7c3aed','#e0982a','#e0448a'];

/* ---- sample data ---- */
// Real app data — starts EMPTY. Filled from js/sample-data.js while developing,
// and later replaced by data loaded from the database.
let SETS = [], PARTNERS = [], ROOMS = [], LIBRARY = [], RESOURCES = [];
let nextSetId = 1;
let helpPoints = {};
const COURSES=['CS360 Programming Languages','CS361 Computer Networks','CS378 Web Development','CS379 Interface Design','CS311 Database Systems','MATH206 Numerical Analysis'];

/* ---- helpers ---- */
function initials(n){ return n.split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase(); }
function pcolor(n){ const c=['#4f46e5','#0f9d94','#e0982a','#7c3aed','#e0448a','#fb6a4a','#2563eb']; let h=0; for(const ch of n)h=ch.charCodeAt(0)+((h<<5)-h); return c[Math.abs(h)%c.length]; }
function courseColor(code){ const map={CS360:'#4f46e5',CS361:'#0f9d94',CS379:'#fb6a4a',CS311:'#7c3aed',CS378:'#2563eb'}; return map[code]||'#4f46e5'; }
function goalText(g){ return {learn:'Wants to be taught',teach:'Offers to teach'}[g]; }
function goalShort(g){ return {learn:'Learning',teach:'Teaching'}[g]; }
function shuffle(a){ a=[...a]; for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];} return a; }
function buildOptions(set,card){
  const others=set.cards.filter(c=>c.a!==card.a).map(c=>c.a);
  const distract=shuffle(others).slice(0,3);
  while(distract.length<3) distract.push(['—','N/A','None of these'][distract.length]);
  return shuffle([card.a,...distract]);
}
// toast(msg) shows a success tick (default, unchanged for existing callers).
// toast(msg,'error') shows a warning symbol; toast(msg,'info') shows an info symbol.
function toast(msg,type){
  const t=$('#toast');
  const icon = type==='error' ? 'alert' : (type==='info' ? 'info' : 'check');
  t.innerHTML=svg(icon,18)+'<span>'+msg+'</span>';
  t.classList.remove('toast-error','toast-info');
  if(type==='error') t.classList.add('toast-error');
  else if(type==='info') t.classList.add('toast-info');
  t.classList.add('show'); clearTimeout(window._tt); window._tt=setTimeout(()=>t.classList.remove('show'),2400);
}


/* ================================================================= v2.7.0
   CCP's own confirmation and single-answer windows.

   Until now three places asked with window.confirm / window.prompt, which draws
   the BROWSER's box: it ignores CCP's theme, text size and contrast settings, it
   cannot be styled, its wording is fixed by the browser, and on some phones it
   says "This page says...". These two do the same job inside the page.

   Both return a promise, so a caller awaits the answer:
       if (!(await ccpConfirm({ title: "Delete it?", danger: true }))) return;
       const name = await ccpPrompt({ title: "New title", value: old });

   ccpConfirm resolves true (confirmed) or false. ccpPrompt resolves the trimmed
   text, or null if the person cancelled - the same shape window.prompt had, so
   existing "=== null" checks keep working.

   It builds its own root rather than reusing #modal-root, because the admin page
   is a separate layer and studysets.js's closeModal() would close it underneath.
================================================================= */
function ccpDialog(o) {
  o = o || {};
  const isPrompt = o.kind === "prompt";
  // v2.7.0: a short form in the same window, for the admin's edit screens (ccpForm below).
  const fields = Array.isArray(o.fields) ? o.fields : null;
  return new Promise((resolve) => {
    const prev = document.activeElement;
    const root = document.createElement("div");
    root.className = "ccp-dlg-root";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    const esc = (t) =>
      String(t == null ? "" : t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    root.innerHTML =
      '<div class="ccp-dlg">' +
      '<div class="ccp-dlg-hd"><h3>' + esc(o.title || "Are you sure?") + "</h3></div>" +
      (o.body ? '<div class="ccp-dlg-body"><p>' + esc(o.body).replace(/\n/g, "<br>") + "</p></div>" : "") +
      (isPrompt
        ? '<div class="ccp-dlg-body"><label class="ccp-dlg-lbl" for="ccp-dlg-in">' +
          esc(o.label || "") +
          '</label><input id="ccp-dlg-in" type="text" value="' + esc(o.value || "") + '"></div>'
        : "") +
      (fields
        ? '<div class="ccp-dlg-body ccp-dlg-fields">' +
          fields.map(function (f, i) {
            const id = "ccp-dlg-f" + i;
            if (f.type === "checkbox") {
              return '<label class="ccp-dlg-check" for="' + id + '"><input id="' + id + '" type="checkbox"' +
                (f.value ? " checked" : "") + ' data-k="' + esc(f.key) + '"><span>' + esc(f.label) + "</span></label>" +
                (f.hint ? '<p class="ccp-dlg-hint">' + esc(f.hint) + "</p>" : "");
            }
            if (f.type === "select") {
              return '<label class="ccp-dlg-lbl" for="' + id + '">' + esc(f.label) + "</label>" +
                '<select id="' + id + '" data-k="' + esc(f.key) + '">' +
                (f.options || []).map(function (op) {
                  const v = Array.isArray(op) ? op[0] : op, l = Array.isArray(op) ? op[1] : op;
                  return '<option value="' + esc(v) + '"' + (String(v) === String(f.value) ? " selected" : "") + ">" + esc(l) + "</option>";
                }).join("") + "</select>" +
                (f.hint ? '<p class="ccp-dlg-hint">' + esc(f.hint) + "</p>" : "");
            }
            return '<label class="ccp-dlg-lbl" for="' + id + '">' + esc(f.label) + "</label>" +
              '<input id="' + id + '" type="' + esc(f.type || "text") + '" value="' + esc(f.value == null ? "" : f.value) +
              '" data-k="' + esc(f.key) + '">' +
              (f.hint ? '<p class="ccp-dlg-hint">' + esc(f.hint) + "</p>" : "");
          }).join("") +
          "</div>"
        : "") +
      '<div class="ccp-dlg-foot">' +
      '<button type="button" class="ccp-dlg-btn" data-ccp-dlg="no">' + esc(o.cancelText || "Cancel") + "</button>" +
      '<button type="button" class="ccp-dlg-btn ccp-dlg-go' + (o.danger ? " ccp-dlg-danger" : "") + '" data-ccp-dlg="yes">' +
      esc(o.okText || (isPrompt ? "Save" : "Yes, do it")) +
      "</button></div></div>";
    document.body.appendChild(root);

    let done = false;
    const close = (val) => {
      if (done) return;
      done = true;
      document.removeEventListener("keydown", onKey, true);
      root.remove();
      try { if (prev && typeof prev.focus === "function") prev.focus({ preventScroll: true }); } catch (_) {}
      resolve(val);
    };
    const input = root.querySelector("#ccp-dlg-in");
    const answer = () => {
      if (isPrompt) return input ? input.value.trim() : "";
      if (fields) {
        const out = {};
        root.querySelectorAll("[data-k]").forEach((el) => {
          out[el.getAttribute("data-k")] = el.type === "checkbox" ? el.checked : el.value.trim();
        });
        return out;
      }
      return true;
    };
    const refuse = () => (isPrompt || fields ? null : false);

    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ccp-dlg]");
      if (b) { close(b.getAttribute("data-ccp-dlg") === "yes" ? answer() : refuse()); return; }
      if (e.target === root) close(refuse()); // clicking the backdrop cancels
    });
    function onKey(e) {
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); close(refuse()); }
      else if (e.key === "Enter" && isPrompt && document.activeElement === input) { e.preventDefault(); close(answer()); }
    }
    document.addEventListener("keydown", onKey, true);

    requestAnimationFrame(() => {
      root.classList.add("show");
      const first = input || root.querySelector(".ccp-dlg-fields [data-k]") || root.querySelector('[data-ccp-dlg="yes"]');
      if (first) { try { first.focus({ preventScroll: true }); if (input) input.select(); } catch (_) {} }
    });
  });
}
function ccpConfirm(o) { return ccpDialog({ ...(o || {}), kind: "confirm" }); }
function ccpPrompt(o) { return ccpDialog({ ...(o || {}), kind: "prompt" }); }
/* v2.7.0: a short form in the same window. Resolves an object keyed by each field's `key`,
   or null if the person cancelled. Used by the admin edit screens.
     const v = await ccpForm({ title: "Edit", okText: "Save", fields: [
       { key: "title", label: "Title", value: s.title },
       { key: "courseId", label: "Course", type: "select", value: 3, options: [[3,"CS378 Web Development"]] },
       { key: "isPublic", label: "Public", type: "checkbox", value: true },
     ]});                                                                                   */
function ccpForm(o) { return ccpDialog({ ...(o || {}), kind: "form" }); }
