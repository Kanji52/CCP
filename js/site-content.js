"use strict";
/* site-content.js — v2.5.0 (update 3): what the CCP team changed in Admin → Site content → "The app", put in place
   before the app draws (js/admin-content.js is where it's changed):
   - Page names: each page's name in the menu and the tab bar, its title and the line under it (NAV in core.js);
   - Home: the dashboard's words and its "Top study rooms this week" (HOME_DATA in home.js).
   Kept in this browser for now ("ccp.site": pages, homeWords, homeRooms). TODO(backend): from GET /api/site. */
HOME_DATA.rooms.forEach((r) => r.tutor == null && (r.tutor = 0)); // 0 = no Tutor ★ badge (the editor needs a number)
const CCP_APP_DEFAULTS = {
  pages: NAV.map((n) => ({ id: n.id, label: n.label, sub: n.sub })),
  homeWords: { ...HOME_DATA.words },
  homeRooms: JSON.parse(JSON.stringify(HOME_DATA.rooms)),
};
function ccpAppSite(key) {
  try {
    const v = JSON.parse(localStorage.getItem("ccp.site") || "{}")[key];
    if (v !== undefined) return v;
  } catch (_) {}
  return JSON.parse(JSON.stringify(CCP_APP_DEFAULTS[key]));
}
// the page names: only the ones that exist, and never an empty name
function ccpApplyPages(list) {
  (Array.isArray(list) ? list : []).forEach((p) => {
    const n = NAV.find((x) => x.id === p.id);
    if (!n) return;
    if (String(p.label || "").trim()) n.label = String(p.label).trim().slice(0, 40);
    n.sub = String(p.sub || "").trim().slice(0, 120);
  });
}
// the words on Home (saved as a list in Admin; HOME_DATA keeps them by name)
function ccpApplyHomeWords(v) {
  const list = Array.isArray(v) ? v : Object.entries(v || {}).map(([id, text]) => ({ id, text }));
  list.forEach((x) => {
    if (x && x.id in HOME_DATA.words && String(x.text || "").trim()) HOME_DATA.words[x.id] = String(x.text).trim().slice(0, 200);
  });
}
function ccpApplyHomeRooms(list) {
  if (Array.isArray(list)) HOME_DATA.rooms.splice(0, HOME_DATA.rooms.length, ...list.map((r) => ({ ...r })));
}
ccpApplyPages(ccpAppSite("pages"));
ccpApplyHomeWords(ccpAppSite("homeWords"));
ccpApplyHomeRooms(ccpAppSite("homeRooms"));
