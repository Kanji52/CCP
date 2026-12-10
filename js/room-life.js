"use strict";
/* room-life.js — v2.5.0 (update 3): study rooms open and close.
   - When you make a room (New room, or Find a Partner → Connect), you choose when it closes by itself:
     1, 2, 3 or 4 hours after it opens (4 hours at most).
   - A room with nobody in it closes after 5 minutes.
   - The person who made it can end it ("End room"; in a 1-to-1 room, "End session"), and so can the CCP team
     (Admin → Watch, Admin → Site content → Study rooms now).
   - Anyone still inside is moved out and told why; the room recording notes when and why it closed.
   Rooms you make are kept in this browser until they close ("ccp.rooms"); what the CCP team closed: "ccp.roomsClosed".
   Other students' rooms (the sample rooms) never count as empty here, and have no time limit.
   TODO(backend): the room server keeps the rooms, knows who is in them and closes them (POST /api/rooms/:id/close). */
const ROOM_EMPTY_MS = 5 * 60e3, ROOM_HOURS = [1, 2, 3, 4], ROOM_DEFAULT_H = 2, ROOM_KEY = "ccp.rooms", ROOM_CLOSED_KEY = "ccp.roomsClosed";
const roomViewingAs = () => !!(window.ccpViewAs && window.ccpViewAs.on());
const roomMeId = () => {
  if (typeof authUser === "object" && authUser && authUser.academicId) return authUser.academicId;
  try {
    return (JSON.parse(localStorage.getItem("ccp.user") || "null") || {}).academicId || "";
  } catch (_) {
    return "";
  }
};
const roomRead = (k) => {
  try {
    return JSON.parse(localStorage.getItem(k) || "{}") || {};
  } catch (_) {
    return {};
  }
};
const roomClock = (t) => {
  const d = new Date(t);
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
};
const roomMine = (r) => {
  if (!r) return false;
  if (r.createdBy === "You") return true;
  if (typeof authUser === "object" && authUser) {
    if (authUser.id && r.ownerId && Number(r.ownerId) === Number(authUser.id)) return true;
    if (authUser.academicId && r.owner && String(r.owner) === String(authUser.academicId)) return true;
  }
  return false;
};
const roomIsHost = (r) => {
  if (!r) return false;
  if (roomMine(r)) return true;
  if (typeof authUser === "object" && authUser && String(authUser.role || "").toLowerCase() === "admin") return true;
  return false;
};
let roomLoadedFor = null, // whose rooms are in ROOMS
  roomIn = null; // the room you are in now (its id)

// the rooms you made, kept until they close
function roomsSave() {
  if (roomViewingAs()) return;
  const me = roomMeId();
  if (!me) return;
  const all = roomRead(ROOM_KEY);
  all[me] = ROOMS.filter((r) => roomMine(r) && r.owner === me);
  if (!all[me].length) delete all[me];
  try {
    localStorage.setItem(ROOM_KEY, JSON.stringify(all));
  } catch (_) {}
}
// put them back (after a reload, or when someone else logs in on this device)
function roomsEnsure() {
  if (roomViewingAs()) return;
  const me = roomMeId();
  if (!me || roomLoadedFor === me) return;
  roomLoadedFor = me;
  for (let i = ROOMS.length - 1; i >= 0; i--) if (roomMine(ROOMS[i]) && ROOMS[i].owner !== me) ROOMS.splice(i, 1);
  const mine = (roomRead(ROOM_KEY)[me] || []).filter((r) => !ROOMS.some((x) => x.id === r.id));
  ROOMS.unshift(...mine);
  nextRoomId = Math.max(nextRoomId, ...ROOMS.map((r) => +r.id + 1).filter(Number.isFinite));
}
// a new room you make: when it closes by itself
function roomNew(fields, hours) {
  const h = ROOM_HOURS.includes(+hours) ? +hours : ROOM_DEFAULT_H,
    now = Date.now();
  return { id: nextRoomId++, live: true, members: ["You"], log: [], ...fields, createdBy: "You", owner: roomMeId(), created: now, hours: h, endsAt: now + h * 3600e3, emptySince: null };
}
function roomHoursHTML(id, label = "Closes by itself after") {
  return `<div class="field"><label for="${id}">${label}</label><select id="${id}">${ROOM_HOURS.map((h) => `<option value="${h}"${h === ROOM_DEFAULT_H ? " selected" : ""}>${h} hour${h > 1 ? "s" : ""}${h === 4 ? " (the most)" : ""}</option>`).join("")}</select></div>`;
}
// you went into a room / you are not in it any more
function roomEnter(r) {
  roomIn = r ? r.id : null;
  if (r && roomMine(r) && r.emptySince) {
    r.emptySince = null;
    roomsSave();
  }
}
function roomPresence() {
  if (roomIn == null) return;
  if (typeof state === "object" && state.section === "rooms" && state.params && state.params.room === roomIn) return;
  const r = ROOMS.find((x) => x.id === roomIn);
  roomIn = null;
  if (r && roomMine(r)) {
    r.emptySince = Date.now(); // only you were really in it (the people in it with you are sample people for now)
    roomsSave();
  }
}
addEventListener("pagehide", () => {
  if (roomIn == null) return;
  const r = ROOMS.find((x) => x.id === roomIn);
  if (r && roomMine(r)) {
    r.emptySince = Date.now();
    roomsSave();
  }
});

// close a room: everyone leaves, it goes from Study Rooms, and the recording says why
const ROOM_WHY = {
  time: (r) => `It reached its ${r.hours || ""}-hour limit.`.replace(" -hour", " time"),
  empty: () => "Nobody was in it for 5 minutes.",
  creator: () => "The person who made it ended it.",
  admin: () => "The CCP team ended it.",
};
function roomClose(r, why, info = {}) {
  if (!r) return;
  const inIt = typeof state === "object" && state.section === "rooms" && state.params && state.params.room === r.id;
  if (inIt && window.ccpVoice) window.ccpVoice.off("closed");
  if (window.ccpRec && !info.noRec) window.ccpRec.closed(r, why, info.by);
  const i = ROOMS.indexOf(r);
  if (i >= 0) ROOMS.splice(i, 1);
  if (roomIn === r.id) roomIn = null;
  roomsSave();
  if (window.ccpApi && ccpApi.isLive()) ccpApi.closeRoom(r.id);
  if (inIt) {
    go("rooms");
    if (!info.quiet) roomClosedMsg(r, why, info);
  } else if (typeof state === "object" && state.section === "rooms" && !state.params.room && typeof render === "function") render();
}
function roomClosedMsg(r, why, info) {
  $("#modal").innerHTML = `
    <div class="modal-head"><h3>“${roomEsc(r.name)}” has closed</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body"><p>${(ROOM_WHY[why] || ROOM_WHY.creator)(r)}</p>${info.msg ? `<p class="rl-msg"><b>Message from the CCP team</b>${roomEsc(info.msg)}</p>` : ""}</div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end"><button class="btn btn-primary" onclick="closeModal()">OK</button></div>`;
  $("#modal-root").classList.add("open");
}
// check the time limits, the empty rooms and what the CCP team closed
function roomsSweep() {
  if (roomViewingAs() || typeof ROOMS === "undefined") return;
  roomsEnsure();
  const now = Date.now(),
    closed = roomRead(ROOM_CLOSED_KEY);
  // v2.5.0 update 3: the CCP team renamed a room you made, or changed when it closes (Admin → Site content → Study rooms now)
  let renamed = false;
  (roomRead(ROOM_KEY)[roomMeId()] || []).forEach((d) => {
    const r = ROOMS.find((x) => x.id === d.id && roomMine(x));
    if (!r || !d.edited || (r.edited && r.edited.at >= d.edited.at)) return;
    renamed = renamed || r.name !== d.name;
    Object.assign(r, { name: d.name, hours: d.hours, endsAt: d.endsAt, edited: d.edited });
  });
  if (renamed && typeof state === "object" && state.section === "rooms" && !state.params.room) render();
  [...ROOMS].forEach((r) => {
    const c = closed[r.id];
    if (c && roomMine(r) && c.at >= (r.created || 0)) return roomClose(r, "admin", { noRec: true, msg: c.msg || "" });
    if (!roomMine(r)) return;
    if (r.endsAt && now >= r.endsAt) return roomClose(r, "time");
    if (r.emptySince && roomIn !== r.id && now - r.emptySince >= ROOM_EMPTY_MS) return roomClose(r, "empty");
  });
}
setInterval(roomsSweep, 15e3);
addEventListener("storage", (e) => (e.key === ROOM_CLOSED_KEY || e.key === ROOM_KEY) && setTimeout(roomsSweep, 0));

// the room header: when it closes, Leave room for everyone, and End room for the host
function roomHeadExtras(r) {
  const until = r.endsAt ? `<span class="chip rl-until" title="This room closes by itself ${r.hours} hour${r.hours > 1 ? "s" : ""} after it opened">Closes at ${roomClock(r.endsAt)}</span>` : "";
  const leave = !r.private ? `<button class="btn btn-ghost btn-sm" id="rl-leave-btn" onclick="leaveRoom(${r.id})">Leave room</button>` : "";
  const end = roomIsHost(r) && !r.private ? `<button class="btn btn-ghost btn-sm" style="color:var(--bad)" onclick="endRoom(${r.id})">End room</button>` : "";
  // v2.7.0: the host (or an admin) can rename a room or move it to another course.
  const edit = roomIsHost(r) && !r.private ? `<button class="btn btn-ghost btn-sm" onclick="openEditRoom(${r.id})">\u270E Edit</button>` : "";
  return until + edit + leave + end;
}
function leaveRoom(id) {
  const r = ROOMS.find((x) => x.id === id);
  if (window.ccpVoice) window.ccpVoice.off("left");
  if (typeof stopRoomWs === "function") stopRoomWs();
  if (typeof roomSyncHandle !== "undefined" && roomSyncHandle) {
    clearInterval(roomSyncHandle);
    roomSyncHandle = null;
  }
  if (roomIn === id) roomIn = null;
  if (r && window.ccpApi && ccpApi.isLive()) {
    ccpApi.updateRoomPresence(r.id, false, true);
  }
  if (r && roomMine(r)) {
    r.emptySince = Date.now();
    roomsSave();
  }
  go("rooms");
  toast("You left the room");
}
function endRoom(id) {
  const r = ROOMS.find((x) => x.id === id);
  if (!r || !roomIsHost(r)) return;
  $("#modal").innerHTML = `
    <div class="modal-head"><h3>End “${roomEsc(r.name)}”?</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body"><p>The room closes for everyone: anyone in it leaves, and it goes from Study Rooms.</p></div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end"><button class="btn btn-ghost" onclick="closeModal()">Cancel</button><button class="btn btn-primary" id="rl-end-yes" onclick="endRoomNow(${r.id})">End room</button></div>`;
  $("#modal-root").classList.add("open");
  document.getElementById("rl-end-yes")?.focus({ preventScroll: true });
}
function endRoomNow(id) {
  const r = ROOMS.find((x) => x.id === id);
  closeModal();
  if (!r) return;
  roomClose(r, "creator", { quiet: true });
  toast("Room ended");
}
