"use strict";
/* api.js — front-end ↔ backend bridge for CCP auth.
   Endpoints follow claude/auth-integration-contract.md: login / activate / register / logout / me.

   When CCP.useApi is FALSE the app keeps using the localStorage simulation in auth.js, so it still
   runs offline for demos. Flip to the real backend in either of two ways:
     • set CCP.useApi = true below, or
     • add ?api=1 to the page URL (handy for testing without editing code).
   Point CCP.base at the server. In API mode, email verification is skipped (per Feras).

   Owner: Khalid (front-end half).  Backend + database: Feras. */
const CCP = {
  useApi: false,
  base: 'http://localhost:8080/api',
  tokenKey: 'ccp.token'
};
try{ if(location.search.indexOf('api=1') >= 0) CCP.useApi = true; }catch(_){}

function ccpToken(){ try{ return localStorage.getItem(CCP.tokenKey) || ''; }catch(_){ return ''; } }
function ccpSetToken(t){ try{ if(t) localStorage.setItem(CCP.tokenKey, t); else localStorage.removeItem(CCP.tokenKey); }catch(_){} }

/* shape a backend user object into exactly what the app's UI expects */
function normalizeUser(u){
  u = u || {};
  return { name:u.name||'', academicId:u.academicId||'', gender:u.gender||'m',
           email:u.email||'', color:u.color||'#4f46e5', role:u.role||'student' };
}

/* one place for every request: JSON in/out, Bearer token, and a soft "network_error"
   instead of throwing so the UI can show a friendly message. */
async function ccpFetch(path, opts){
  opts = opts || {};
  const headers = Object.assign({ 'Content-Type':'application/json' }, opts.headers || {});
  const tok = ccpToken(); if(tok) headers['Authorization'] = 'Bearer ' + tok;
  let res;
  try{ res = await fetch(CCP.base + path, Object.assign({}, opts, { headers })); }
  catch(e){ return { ok:false, http:0, status:'network_error', error:(e && e.message) || 'network' }; }
  let body = {};
  try{ body = await res.json(); }catch(_){ body = {}; }
  return { ok:res.ok, http:res.status, status:body.status, user:body.user, token:body.token, body:body };
}

const api = {
  login(academicId, password){ return ccpFetch('/auth/login',   { method:'POST', body:JSON.stringify({ academicId, password }) }); },
  activate(academicId, password){ return ccpFetch('/auth/activate',{ method:'POST', body:JSON.stringify({ academicId, password }) }); },
  register(data){ return ccpFetch('/auth/register', { method:'POST', body:JSON.stringify(data) }); },
  logout(){ return ccpFetch('/auth/logout', { method:'POST' }); },
  me(){ return ccpFetch('/auth/me', { method:'GET' }); }
};
