/* =====================================================================================================
   CCP Live Quiz relay (v2.6.0) — lets the phones in one Live Quiz game talk to each other.

   It runs on the same Cloudflare site as CCP (see wrangler.jsonc), so a phone that opened the join
   link can reach it with no extra address and no account. One room per game code:

     wss://<the CCP site>/lq-relay/<CODE>

   What a room does
   - Keeps a small key → value store for the game (the lobby, the questions, the clock, the scores,
     each player's answers). A device sends {t:"put", k, v, r}; the room saves it and passes it on to
     every device in the room. A device that connects (or reconnects) first gets everything: {t:"snap"}.
   - Every value carries a revision r (a time). An older revision never replaces a newer one, so two
     messages arriving in the wrong order can't undo each other.
   - Ownership: the first device to write a key owns it, and a key ending in ":<id>" belongs to the
     device that said hello with that id. Nobody can overwrite another player's answers or the host's
     game. (Good enough for a class game. It is not an account system.)
   - Clock: {t:"ping"} gets {t:"pong", now} back, so every device can line its clock up with this one
     and see the same question at the same moment.
   - A room forgets everything 6 hours after its last change.

   Nothing here is shown to players directly. The front end is js/livequiz-net.js.
   ===================================================================================================== */

const MAX_MESSAGE = 64 * 1024; // bytes; a game's biggest value (the questions) is far below this
const MAX_KEY = 96;
const FORGET_AFTER_MS = 6 * 60 * 60 * 1000;
const CODE_RE = /^[A-Za-z0-9]{3,12}$/;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/lq-relay/health") {
      return new Response(JSON.stringify({ ok: true, relay: "ccp-live-quiz", now: Date.now() }), {
        headers: { "content-type": "application/json", "cache-control": "no-store" },
      });
    }
    const m = url.pathname.match(/^\/lq-relay\/([^/]+)$/);
    if (m) {
      const code = decodeURIComponent(m[1]).toUpperCase();
      if (!CODE_RE.test(code)) return new Response("Bad game code", { status: 400 });
      if ((request.headers.get("Upgrade") || "").toLowerCase() !== "websocket") {
        return new Response("This address only accepts a WebSocket.", { status: 426 });
      }
      const room = env.LIVE_QUIZ.get(env.LIVE_QUIZ.idFromName(code));
      return room.fetch(request);
    }
    // v2.6.0: Feras's server, through the site's own address. Set BACKEND_URL (Cloudflare → this Worker →
    // Settings → Variables) to the server's public https address, e.g. a Cloudflare Tunnel; every phone then
    // reaches it at https://<the CCP site>/api/... and /ws-chat/... with nothing to set up on the phone.
    if (url.pathname === "/api" || url.pathname.startsWith("/api/") || url.pathname.startsWith("/ws-chat")) {
      return toBackend(request, url, env);
    }
    // Everything else is the normal CCP site.
    return env.ASSETS.fetch(request);
  },
};

async function toBackend(request, url, env) {
  const base = String((env && env.BACKEND_URL) || "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) {
    // no server configured: answer at once, so the site falls back to working on its own (offline mode)
    return new Response(JSON.stringify({ status: "no_backend", message: "No server is connected to this site right now." }), {
      status: 503,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
  const target = base + url.pathname + url.search;
  try {
    if (request.method === "POST" && (url.pathname === "/api/auth/activate" || url.pathname === "/api/auth/register")) {
      return await guardAuth(request, url, base, target);
    }
    // the same method, headers and body; a WebSocket upgrade (/ws-chat) passes straight through
    return await fetch(new Request(target, request));
  } catch (e) {
    return new Response(JSON.stringify({ status: "backend_unreachable", message: "The server did not answer." }), {
      status: 502,
      headers: { "content-type": "application/json", "cache-control": "no-store" },
    });
  }
}

// v2.6.0: two sign-up calls that Feras's server (10 November copy) trusts too much, which matters once it is public:
// - /api/auth/activate sets a new password for ANY account, so anyone could take over someone else's account.
//   It is passed on only when the server itself says the account was never activated (its login answers
//   "activation_required"), which is the only case the site's first-login screen uses it for.
// - /api/auth/register keeps the role the sign-up sends, so anyone could sign up as an admin. Every new account
//   is now a student, as the site's sign-up form already asks.
const SIGNUP_FIELDS_DROPPED = ["id", "role", "isActivated", "accountStatus", "suspendedUntil", "isTutor", "createdAt"];

async function guardAuth(request, url, base, target) {
  let body = null;
  try {
    body = JSON.parse(await request.text());
  } catch (_) {}
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return jsonReply(400, { status: "bad_request", error: "Expected a JSON object." });
  }
  if (url.pathname === "/api/auth/activate") {
    const probe = await fetch(base + "/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ academicId: String(body.academicId || ""), password: "" }),
    });
    let said = null;
    try {
      said = (await probe.json()).status;
    } catch (_) {}
    if (said !== "activation_required") {
      if (probe.status === 404) return jsonReply(404, { status: "not_found", error: "User not found" });
      return jsonReply(409, { status: "already_activated", error: "This account already has a password. Log in instead." });
    }
  } else {
    SIGNUP_FIELDS_DROPPED.forEach((k) => delete body[k]);
    body.role = "student";
  }
  const headers = new Headers(request.headers);
  headers.delete("content-length");
  headers.set("content-type", "application/json");
  return fetch(new Request(target, { method: "POST", headers, body: JSON.stringify(body) }));
}

function jsonReply(status, obj) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export class LiveQuizRoom {
  constructor(ctx, env) {
    this.ctx = ctx;
    this.env = env;
  }

  async fetch(request) {
    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    // Hibernation API: the room can sleep between messages without dropping the connections.
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ id: null });
    server.send(JSON.stringify({ t: "snap", d: await this.snapshot(), now: Date.now() }));
    return new Response(null, { status: 101, webSocket: client });
  }

  async snapshot() {
    const out = {};
    const rows = await this.ctx.storage.list({ prefix: "k:" });
    for (const [key, row] of rows) out[key.slice(2)] = { v: row.v, r: row.r };
    return out;
  }

  async webSocketMessage(ws, message) {
    if (typeof message !== "string" || message.length > MAX_MESSAGE) return;
    let m;
    try {
      m = JSON.parse(message);
    } catch (_) {
      return;
    }
    if (!m || typeof m !== "object") return;

    if (m.t === "ping") {
      ws.send(JSON.stringify({ t: "pong", c: m.c, now: Date.now() }));
      return;
    }

    if (m.t === "hello") {
      const id = typeof m.id === "string" && /^[A-Za-z0-9_-]{4,40}$/.test(m.id) ? m.id : null;
      ws.serializeAttachment({ id });
      return;
    }

    if (m.t === "put") {
      const me = (ws.deserializeAttachment() || {}).id;
      const k = m.k;
      if (!me || typeof k !== "string" || !k || k.length > MAX_KEY) return;
      // a key that names a player can only be written by that player
      const colon = k.lastIndexOf(":");
      if (colon > 0 && /^(j|p)$/.test(k.slice(0, colon)) && k.slice(colon + 1) !== me) {
        ws.send(JSON.stringify({ t: "err", k, why: "not yours" }));
        return;
      }
      const r = Number(m.r) || Date.now();
      const prev = await this.ctx.storage.get("k:" + k);
      if (prev) {
        if (prev.o && prev.o !== me) {
          ws.send(JSON.stringify({ t: "err", k, why: "owned" }));
          return;
        }
        if (typeof prev.r === "number" && r < prev.r) return; // older than what we have
      }
      await this.ctx.storage.put("k:" + k, { v: m.v, r, o: (prev && prev.o) || me });
      await this.ctx.storage.setAlarm(Date.now() + FORGET_AFTER_MS);
      const out = JSON.stringify({ t: "put", k, v: m.v, r });
      for (const s of this.ctx.getWebSockets()) {
        try {
          s.send(out);
        } catch (_) {
          /* a phone that just left */
        }
      }
    }
  }

  async webSocketClose(ws, code, reason) {
    try {
      ws.close(code, reason);
    } catch (_) {}
  }

  async webSocketError(ws) {
    try {
      ws.close(1011, "error");
    } catch (_) {}
  }

  // 6 hours after the last change: forget the game.
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}
