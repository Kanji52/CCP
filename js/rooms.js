"use strict";
/* ---- STUDY ROOMS ---- */
function renderRooms(v){
  if(window.roomsEnsure) roomsEnsure(); // v2.5.0 update 3: the rooms you made are kept until they close (js/room-life.js)
  if(state.params.room){ return renderRoomView(v, ROOMS.find(r=>r.id===state.params.room)); }
  if(window.ccpRec) ccpRec.leave(); // v2.4.0: back to the list = left the room (js/recorder.js)
  if(!ROOMS.length){ return renderRoomsStart(v); }   // no rooms yet: explain Study Rooms + how to create one
  v.innerHTML=`
    <div class="section-head" style="margin-top:0">
      <div><h2>Study Rooms</h2><div class="muted" style="font-size:calc(13.5px * var(--ts, 1))">Study alongside classmates — shared chat, a whiteboard, and a timer everyone sees.</div></div>
      <button class="btn btn-primary" onclick="openCreateRoom()">${svg('plus',17)}New room</button>
    </div>
    <div class="rooms-grid">
      ${ROOMS.map(r=>`<div class="card room-card" onclick="go('rooms',{room:${r.id}})">
        <div class="between">${r.live?'<span class="chip live"><span class="live-dot"></span>Live now</span>':'<span class="chip">Quiet</span>'}<span class="row room-chips">${r.private?`<span class="chip chip-1to1">${srIcon('lock',13)}Private · 1-to-1</span>`:''}<span class="chip course">${r.course}</span></span></div>
        <h3 style="font-size:calc(16.5px * var(--ts, 1))">${r.name}</h3>
        <div class="room-ava">${r.members.slice(0,4).map(m=>`<span class="pm-av" style="background:${m==='You'?'var(--accent)':pcolor(m)}">${initials(m)}</span>`).join('')}</div>
        <div class="muted" style="font-size:calc(13px * var(--ts, 1))">${r.members.length} member${r.members.length!==1?'s':''} · ${r.live?'studying now':'tap to open'}</div>
      </div>`).join('')}
    </div>`;
}

/* ---- empty state (no rooms yet): getting-started panel + clearly-labelled example room ---- */
const SR_ICON={
  users:'<circle cx="9" cy="8" r="3.3"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0"/><path d="M16 5.2a3 3 0 0 1 0 5.9"/><path d="M18.5 20a6.2 6.2 0 0 0-3-5.3"/>',
  pencil:'<path d="M15.5 5.5l3 3M4 20l3.6-.7L19 7.9a1.8 1.8 0 0 0-2.5-2.5L5.7 16.4z"/>',
  chart:'<path d="M5 20V11M12 20V4M19 20v-6"/>',
  monitor:'<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
  play:'<path d="M7 5l12 7-12 7z"/>',
  reset:'<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4.5h4.5"/>',
  expand:'<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
  chat:'<path d="M4.5 5h15a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 1-1.5 1.5H9l-4.5 4V6.5A1.5 1.5 0 0 1 6 5"/>',
  send:'<path d="m4.5 12 15-6.5L14 20l-2.4-6.4z"/>',
  lock:'<rect x="5" y="10.5" width="14" height="10" rx="2.2"/><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3"/>'
};
const srIcon=(n,w=20)=>`<svg viewBox="0 0 24 24" width="${w}" height="${w}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SR_ICON[n]}</svg>`;

function renderRoomsStart(v){
  const tools=['pen','eraser','line','rect','circle'].map((t,i)=>`<span class="sr-tool${i===0?' on':''}">${wbToolIcon(t)}</span>`).join('');
  const cells=[4,7,1,9,3].map(n=>`<b>${n}</b>`).join('');
  const chat=[['AL','Alex','#8b6cf0','Can someone explain why the first index is 0 and not 1?',true],
              ['JA','Jamie','#6f7bf0','It’s a design choice — 0-based indexing makes the math for offsets simpler.',false],
              ['TA','Taylor','#e8869a','Right! And it means the last index is always <code>length - 1</code>.',false],
              ['AL','Alex','#8b6cf0','That makes sense. Thanks!',true]]
    .map(([i,n,c,t,hl])=>`<div class="sr-msg"><span class="sr-av" style="background:${c}" title="${n}">${i}</span><span class="sr-bub${hl?' hl':''}">${t}</span></div>`).join('');
  v.innerHTML=`
  <div class="sr-wrap">
    <section class="sr-start" aria-labelledby="sr-h">
      <h2 id="sr-h" class="sr-headline">Your next study session starts here</h2>
      <p class="sr-lead">Create a focused study room for your course, with a whiteboard, a focus timer, and chat in one place. It’s your space to learn, practice, and make progress.</p>
      <button class="btn btn-accent sr-cta" onclick="openCreateRoom()">${svg('plus',20)}Create room</button>
      <ul class="sr-feats">
        <li><span class="sr-fi">${srIcon('users',24)}</span><div><strong>Stay focused</strong><span>A focus timer with breaks keeps your session on track.</span></div></li>
        <li><span class="sr-fi">${srIcon('pencil',24)}</span><div><strong>Work together</strong><span>Use the whiteboard and chat to share ideas and help each other.</span></div></li>
        <li><span class="sr-fi">${srIcon('chart',24)}</span><div><strong>Make progress</strong><span>Give classmates a help point when they explain something well.</span></div></li>
      </ul>
      <svg class="sr-wave" viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40C60 10 120 20 190 38s140 20 210-14V70H0z" fill="currentColor" opacity=".12"/><path d="M0 55C70 36 140 46 210 56s130 4 190-10V70H0z" fill="currentColor" opacity=".12"/></svg>
    </section>

    <section class="sr-example card" aria-labelledby="sr-eh">
      <span class="sr-chip">Example room</span>
      <h3 id="sr-eh" class="sr-ex-title">Computer Science: Arrays</h3>
      <p class="sr-ex-sub">A preview of what a study room looks like — whiteboard, chat, and a focus timer. This is a sample, not a real room.</p>

      <div class="sr-room" role="img" aria-label="Example study room: a whiteboard about arrays, a 25 minute focus timer, and a chat">
        <div class="sr-bar">
          <span class="sr-bar-ico">${srIcon('monitor',26)}</span>
          <div class="sr-bar-t"><strong>Computer Science: Arrays</strong><span>Whiteboard</span></div>
          <div class="sr-timer">
            <span class="sr-ring"></span>
            <div><b>25:00</b><span>Focus session</span></div>
            <span class="sr-tbtn">${srIcon('play',18)}</span><span class="sr-tbtn">${srIcon('reset',18)}</span><span class="sr-tbtn">${srIcon('expand',18)}</span>
          </div>
        </div>
        <div class="sr-board">
          <div class="sr-tools">${tools}</div>
          <div class="sr-canvas">
            <div class="sr-col">
              <div class="sr-hand sr-big">Arrays</div>
              <ul class="sr-list">
                <li>A fixed-size collection of elements of the same type.</li>
                <li>Access elements using an index (usually 0-based).</li>
                <li>Common operations: read, update, iterate, search.</li>
              </ul>
              <div class="sr-hand sr-sm">Example (indexing):</div>
              <pre class="sr-code">int[] nums = {4, 7, 1, 9, 3};
System.out.println(nums[0]); // 4
System.out.println(nums[3]); // 9</pre>
            </div>
            <div class="sr-col">
              <div class="sr-arr">
                <div class="sr-idx"><span>indices:</span><i>0</i><i>1</i><i>2</i><i>3</i><i>4</i></div>
                <div class="sr-cells">${cells}</div>
                <div class="sr-ptr"><span>↑<br>nums[0]<br>= 4</span><span>↑<br>nums[3]<br>= 9</span></div>
              </div>
              <div class="sr-hand sr-sm">Common operations</div>
              <ul class="sr-ops">
                <li>Access: <code>nums[i]</code></li>
                <li>Update: <code>nums[i] = value</code></li>
                <li>Find length: <code>nums.length</code></li>
                <li>Iterate: <code>for (int i = 0; i &lt; nums.length; i++) { … }</code></li>
              </ul>
            </div>
          </div>
        </div>
        <div class="sr-chat">
          <div class="sr-chat-h">${srIcon('chat',18)}<strong>Chat</strong></div>
          <div class="sr-msgs">${chat}</div>
          <div class="sr-in"><span>Type a message…</span><span class="sr-send">${srIcon('send',20)}</span></div>
        </div>
      </div>
    </section>
  </div>`;
}
function renderRoomView(v,r){
  if(!r){ go('rooms'); return; }
  if(window.ccpVoice) ccpVoice.room(r);
  if(window.roomEnter) roomEnter(r);
  // v2.5.0: the mic (js/voice.js); a private 1-to-1 room from Find a Partner gets its badge and "End session"
  v.innerHTML=`
    <button class="back-link" onclick="go('rooms')">${svg('back',16)} All rooms</button>
    <div class="between room-head"><div class="row room-title"><h2 style="font-size:calc(22px * var(--ts, 1))">${roomEsc(r.name)}</h2>${r.live?'<span class="chip live"><span class="live-dot"></span>Live</span>':''}${r.private?`<span class="chip chip-1to1">${srIcon('lock',13)}Private · 1-to-1</span>`:''}</div>
      <div class="row room-head-r">${window.ccpVoice?ccpVoice.html(r):''}<span class="chip course">${r.course}</span>${window.roomHeadExtras?roomHeadExtras(r):''}${r.private?`<button class="btn btn-ghost btn-sm" onclick="endOneToOne(${r.id})">End session</button>`:''}</div></div>
    <div class="room-view">
      <div class="card room-main">
        <div class="room-tabs">
          <button class="room-tab active" data-rt="chat" onclick="roomTab('chat')">${svg('rooms',16)} Chat</button>
          <button class="room-tab" data-rt="board" onclick="roomTab('board')">${svg('pen',16)} Whiteboard</button>
        </div>
        <div id="rt-chat" class="rt-panel">
          <div class="chat-log" id="chatlog">${r.log.length?r.log.map(m=>msgHTML(m)).join(''):`<div class="chat-empty">No messages yet — say hi to kick off the session.</div>`}</div>
          <div class="chat-in"><input id="chatbox" placeholder="Message the room…" onkeydown="if(event.key==='Enter')sendMsg(${r.id})"><button onclick="sendMsg(${r.id})">${svg('send',18)}</button></div>
        </div>
        <div id="rt-board" class="rt-panel" hidden>
          <div class="wb-toolbar">
            <div class="wb-group wb-tools">${wbToolsHTML()}</div>
            <div class="wb-group wb-colors">${wbColorsHTML()}</div>
            <label class="wb-group wb-size" title="Pen size">${wbToolIcon('size')}<input type="range" id="wb-size" min="1" max="24" value="${wb.size}" oninput="setWbSize(this.value)"><span id="wb-size-val" class="mono">${wb.size}</span></label>
            <div class="wb-group wb-actions">
              <button class="wb-ico" title="Undo" onclick="undoWb()">${wbToolIcon('undo')}</button>
              <button class="wb-ico" title="Clear board" onclick="clearBoard()">${wbToolIcon('trash')}</button>
              <button class="btn btn-ghost btn-sm" id="wb-full-btn" onclick="toggleWbFull()">Expand</button>
            </div>
          </div>
          <div class="wb-stage"><canvas id="whiteboard"></canvas></div>
          <div class="wb-resize" title="Drag to resize" onpointerdown="startWbResize(event)"><span></span></div>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:16px">
        <div class="card pomo">
          <div class="between"><div class="eyebrow" id="pmode">Focus time</div><span class="chip" id="pround">Round 1</span></div>
          <div class="pomo-ring" id="pring" style="--pdeg:360deg"><div><div class="pomo-time" id="ptime">25:00</div><div class="muted pomo-phase" id="pphase">focus</div></div></div>
          <div class="pomo-controls">
            <button class="btn btn-primary btn-sm" id="pbtn" onclick="togglePomo()">Start</button>
            <button class="btn btn-ghost btn-sm" onclick="skipPhase()">Skip</button>
            <button class="btn btn-ghost btn-sm" onclick="resetPomo()">Reset</button>
          </div>
          <div class="pomo-cap">focus / break (min)</div>
          <div class="pomo-presets">${pomoPresetsHTML()}</div>
          <div class="pomo-custom">
            <span class="pm-cs-label">Custom</span>
            <input type="number" id="pc-focus" min="1" max="180" value="${pomo.focusMin}" aria-label="Focus minutes">
            <span>/</span>
            <input type="number" id="pc-break" min="1" max="60" value="${pomo.breakMin}" aria-label="Break minutes">
            <button class="pm-cs-set" onclick="applyCustom()">Set</button>
          </div>
        </div>
        <div class="card pad">
          <div class="eyebrow" style="margin-bottom:8px">Members · help points</div>
          <div class="presence" id="presence">${presenceHTML(r)}</div>
        </div>
      </div>
    </div>`;
  const log=$('#chatlog'); if(log)log.scrollTop=log.scrollHeight;
  pomo.run=false; const pb=$('#pbtn'); if(pb)pb.textContent='Start'; paintPomo();
  if(window.ccpRec) ccpRec.enter(r); // v2.4.0: rooms are recorded (the community rules and the FAQ say so)
  startRoomSync(r);
}
let roomSyncHandle=null;
let roomWsUnsubs=[];
function stopRoomWs(){
  while(roomWsUnsubs.length){ try{ roomWsUnsubs.pop()(); }catch(_){} }
}
function startRoomSync(r){
  if(roomSyncHandle){ clearInterval(roomSyncHandle); roomSyncHandle=null; }
  stopRoomWs();
  if(!r||!window.ccpApi||!ccpApi.isLive()) return;
  const uid=(typeof authUser==='object'&&authUser&&authUser.id)||null;
  const myName=(typeof authUser==='object'&&authUser&&authUser.name)||'You';

  // Announce presence immediately upon entering room
  const micOn=!!(window.ccpVoice&&ccpVoice.state().on&&ccpVoice.state().room===r.id);
  ccpApi.updateRoomPresence(r.id,micOn,false);

  // 1. Live STOMP subscription for instant room chat messages
  roomWsUnsubs.push(ccpApi.subscribe('/topic/room/'+r.id, m=>{
    if(!m||typeof m!=='object') return;
    if(uid&&m.userId===uid) return; // already appended optimistically on sendMsg
    const text=m.message||m.body||'';
    if(!text) return;
    if(m.id&&r.log.some(x=>x.id===m.id)) return;
    const sent=m.sentAt?String(m.sentAt):'';
    const ts=sent.includes('T')?sent.split('T')[1].slice(0,5):(sent.slice(11,16)||nowHM());
    const sender=ccpApi.userById[m.userId]||('Student #'+m.userId);
    const msg={id:m.id,n:sender,t:text,me:false,ts};
    r.log.push(msg);
    if(!r.members.includes(sender)){
      r.members.push(sender);
      const pr=$('#presence'); if(pr) pr.innerHTML=presenceHTML(r);
    }
    const log=$('#chatlog');
    if(log){
      const empty=log.querySelector('.chat-empty'); if(empty) empty.remove();
      log.insertAdjacentHTML('beforeend',msgHTML(msg));
      log.scrollTop=log.scrollHeight;
    }
  }));

  // 2. Live STOMP subscription for instant whiteboard strokes & clear
  roomWsUnsubs.push(ccpApi.subscribe('/topic/room/'+r.id+'/whiteboard', w=>{
    if(!w||typeof w!=='object') return;
    if(uid&&w.userId===uid) return; // ignore our own stroke echo
    applyRemoteWbEvent(w);
  }));

  // 3. Live STOMP subscription for presence, kick & WebRTC/PCM voice signaling
  roomWsUnsubs.push(ccpApi.subscribe('/topic/room/'+r.id+'/signal', sig=>{
    if(!sig||typeof sig!=='object') return;
    if(sig.type==='kick'&&sig.payload){
      const kp=sig.payload;
      if(kp.targetName===myName){
        handleKickedFromRoom(r, kp.roomName||r.name);
        return;
      }
      if(kp.targetName){
        r.members=r.members.filter(x=>x!==kp.targetName);
        const map=ccpApi.roomLiveState[String(r.id)];
        if(map) Object.keys(map).forEach(k=>{ if(map[k]&&map[k].name===kp.targetName) delete map[k]; });
        const pr=$('#presence'); if(pr) pr.innerHTML=presenceHTML(r);
      }
      return;
    }
    if(sig.type==='presence'&&sig.payload){
      const p=sig.payload;
      const map=ccpApi.roomLiveState[String(r.id)]||(ccpApi.roomLiveState[String(r.id)]={});
      if(p.leaving){
        delete map[p.peerKey||('u'+(p.uid||p.name))];
        if(p.name) r.members=r.members.filter(x=>x=== 'You' || x!==p.name);
      } else {
        map[p.peerKey||('u'+(p.uid||p.name))]={uid:p.uid,name:p.name,mic:!!p.mic,ts:Date.now()};
        if(p.name&&p.name!==myName&&!r.members.includes(p.name)) r.members.push(p.name);
      }
      const pr=$('#presence'); if(pr) pr.innerHTML=presenceHTML(r);
    }
    if(window.ccpVoice&&typeof ccpVoice.onSignal==='function'){
      ccpVoice.onSignal(r,sig);
    }
  }));

  // 4. Periodic sync (every 2s) for presence heartbeat + kick check + message catch-up
  const enteredAt=Date.now();
  roomSyncHandle=setInterval(async()=>{
    if(state.section!=='rooms'||state.params.room!==r.id){
      clearInterval(roomSyncHandle); roomSyncHandle=null;
      stopRoomWs();
      ccpApi.updateRoomPresence(r.id,false,true);
      return;
    }
    const curMic=!!(window.ccpVoice&&ccpVoice.state().on&&ccpVoice.state().room===r.id);
    ccpApi.updateRoomPresence(r.id,curMic,false);

    const [mr,sr,kr]=await Promise.all([
      ccpApi.req('/rooms/'+encodeURIComponent(r.id)+'/messages'),
      ccpApi.req('/site/roomPresence_'+encodeURIComponent(r.id)),
      ccpApi.req('/site/roomKick_'+encodeURIComponent(r.id))
    ]);
    if(kr&&kr.ok&&kr.data&&kr.data.targetName===myName&&(kr.data.ts||0)>=enteredAt-2000){
      handleKickedFromRoom(r, kr.data.roomName||r.name);
      return;
    }
    if(sr.ok&&sr.data&&typeof sr.data==='object'){
      ccpApi.roomLiveState[String(r.id)]=sr.data;
      const now=Date.now();
      const nextMembers=['You'];
      Object.values(sr.data).forEach(p=>{
        if(p&&p.name&&p.name!==myName&&p.uid!==uid&&(now-(p.ts||0)<25000)&&!nextMembers.includes(p.name)){
          nextMembers.push(p.name);
        }
      });
      r.members=nextMembers;
      const pr=$('#presence'); if(pr) pr.innerHTML=presenceHTML(r);
    }
    if(!mr.ok||!Array.isArray(mr.data)) return;
    if(mr.data.length<=r.log.length) return;
    r.log=mr.data.map(m=>{
      const mine=!!(uid&&m.userId===uid);
      const sent=m.sentAt?String(m.sentAt):'';
      const ts=sent.includes('T')?sent.split('T')[1].slice(0,5):sent.slice(11,16);
      const nm=mine?'You':(ccpApi.userById[m.userId]||('Student #'+m.userId));
      return {id:m.id,n:nm,t:m.message||m.body||'',me:mine,ts:ts||''};
    });
    const log=$('#chatlog');
    if(log){ log.innerHTML=r.log.map(m=>msgHTML(m)).join(''); log.scrollTop=log.scrollHeight; }
    const pr=$('#presence'); if(pr) pr.innerHTML=presenceHTML(r);
  },2000);
}
const curRoom=()=>ROOMS.find(x=>x.id===state.params.room);
function presenceHTML(r){
  const isHost=typeof roomIsHost==='function'?roomIsHost(r):(typeof roomMine==='function'?roomMine(r):(r&&r.createdBy==='You'));
  const hostTag=m=>((m==='You'&&isHost)||(m!=='You'&&r&&r.createdBy===m))?' <span class="chip" style="font-size:10.5px;padding:2px 7px;margin-left:4px">Host</span>':'';
  const role=m=>r.tutor&&m===r.tutor?' <span class="goal-tag goal-teach">Teaching</span>':r.learner&&m===r.learner?' <span class="goal-tag goal-learn">Learning</span>':'';
  return r.members.map(m=>`<div class="pres-row">
    <span class="pres-dot"></span>
    <span class="pm-av${m==='You'?' vc-av':''}"${m==='You'?' id="vc-av"':''} style="width:28px;height:28px;font-size:calc(11px * var(--ts, 1));background:${m==='You'?'var(--accent)':pcolor(m)}">${initials(m)}</span>
    <span style="flex:1;font-weight:600">${m}${m==='You'?' (you)':''}${hostTag(m)}${role(m)}</span>
    ${window.ccpVoice?ccpVoice.pres(r,m):''}
    ${helpPoints[m]?`<span class="hp-badge">★ ${helpPoints[m]}</span>`:''}
    ${m!=='You'?`<button class="hp-btn${hpGiven.has(m)?' given':''}" title="${hpGiven.has(m)?'Take back your help point':'Give one help point'}" onclick="toggleHelpPoint('${roomEsc(m)}')">${hpGiven.has(m)?'✓ Given':'★ +1'}</button>`:''}
    ${isHost&&m!=='You'&&!r.private?`<button type="button" class="hp-btn kick-btn" style="color:var(--bad);border-color:rgba(220,74,79,.35)" title="Kick ${roomEsc(m)} from this room" onclick="kickRoomMember(${r.id},'${roomEsc(m)}')">Kick</button>`:''}
  </div>`).join('');
}
function kickRoomMember(roomId, memberName){
  const r=ROOMS.find(x=>x.id===roomId);
  if(!r||!memberName||memberName==='You') return;
  const isHost=typeof roomIsHost==='function'?roomIsHost(r):(typeof roomMine==='function'?roomMine(r):(r.createdBy==='You'));
  if(!isHost) return;
  r.members=r.members.filter(x=>x!==memberName);
  if(window.ccpApi&&ccpApi.isLive()){
    ccpApi.kickFromRoom(r.id, memberName, r.name);
  }
  const pr=$('#presence'); if(pr) pr.innerHTML=presenceHTML(r);
  toast('Kicked '+memberName+' from the room');
}
function handleKickedFromRoom(r, roomName){
  if(window.ccpVoice) window.ccpVoice.off('left');
  stopRoomWs();
  if(roomSyncHandle){ clearInterval(roomSyncHandle); roomSyncHandle=null; }
  if(typeof roomIn!=='undefined'&&r&&roomIn===r.id) roomIn=null;
  go('rooms');
  toast('You were removed from “'+(roomName||'the study room')+'” by the host','error');
}
/* help points: you can give each other member one point, and take it back (revoke). hpGiven = who YOU'VE given to.
   Persistence + a full reputation/ranking system come with the backend (see roadmap). */
let hpGiven=new Set();
function toggleHelpPoint(name){
  if(name==='You')return;
  if(hpGiven.has(name)){ hpGiven.delete(name); helpPoints[name]=Math.max(0,(helpPoints[name]||0)-1); toast('Took back your help point for '+name); }
  else { hpGiven.add(name); helpPoints[name]=(helpPoints[name]||0)+1; toast('You gave '+name+' a help point ★'); }
  const r=ROOMS.find(x=>x.id===state.params.room);
  if(window.ccpRec) ccpRec.hp(r,name,hpGiven.has(name));
  if(window.ccpApi&&ccpApi.isLive()&&r) ccpApi.toggleHelpPoint(name,r.id,hpGiven.has(name));
  if(r&&$('#presence')) $('#presence').innerHTML=presenceHTML(r);
}
function roomTab(t){
  document.querySelectorAll('.room-tab').forEach(b=>b.classList.toggle('active',b.dataset.rt===t));
  $('#rt-chat').hidden = t!=='chat';
  $('#rt-board').hidden = t!=='board';
  if(t==='board') initWhiteboard();
}
const roomEsc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); // v2.4.0: messages are shown as text
function msgHTML(m){ const ts=m.ts?`<span class="msg-time">${roomEsc(m.ts)}</span>`:''; return `<div class="msg ${m.me?'me':'them'}">${m.me?'':`<div class="name">${roomEsc(m.n)}</div>`}<span class="msg-body">${roomEsc(m.t)}</span>${ts}</div>`; }
function nowHM(){ const d=new Date(); return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0'); }
function sendMsg(id){
  const box=$('#chatbox'); const t=box.value.trim(); if(!t)return;
  const r=ROOMS.find(x=>x.id===id); const msg={n:'You',t,me:true,ts:nowHM()}; r.log.push(msg); box.value='';
  const log=$('#chatlog'); const empty=log.querySelector('.chat-empty'); if(empty)empty.remove();
  log.insertAdjacentHTML('beforeend',msgHTML(msg)); log.scrollTop=log.scrollHeight;
  if(window.ccpRec) ccpRec.msg(r,t);
  if(r.createdBy==='You'&&window.roomsSave) roomsSave(); // v2.5.0 update 3: your room keeps its chat until it closes
  if(window.ccpApi&&ccpApi.isLive()) ccpApi.sendRoomMessage(id,t);
  // TODO: real replies from other members arrive from the backend (WebSockets).
}
/* --- whiteboard: pen / eraser / line / rect / circle, colours, pen size, undo, resize + fullscreen.
   Drawing is local for now; tool settings are saved per-device (localStorage). Real-time sync comes with the backend (CS361). --- */
const WB_COLORS=['#1f2430','#4f46e5','#0f9d94','#159a5b','#e0982a','#dc4a4f','#e0448a'];
let wb={tool:'pen',color:'#4f46e5',size:4};
let wbCanvas,wbCtx,wbDrawing=false,wbStart=null,wbLast=null,wbBase=null,wbUndo=[];
loadWbPrefs();
function loadWbPrefs(){ try{ const s=JSON.parse(localStorage.getItem('ccp.wb')||'{}'); if(s.tool)wb.tool=s.tool; if(s.color)wb.color=s.color; if(s.size)wb.size=Math.min(24,Math.max(1,+s.size||4)); }catch(_){} }
function saveWbPrefs(){ try{ localStorage.setItem('ccp.wb',JSON.stringify(wb)); }catch(_){} }
function wbToolIcon(n){
  const P={
    pen:'<path d="M4 20l4-1L20 7l-3-3L5 16l-1 4z"/>',
    eraser:'<path d="M7 18l-4-4a2 2 0 0 1 0-3l7-7a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3l-7 7H7z"/><path d="M8.5 10.5l5 5"/>',
    line:'<path d="M5 19L19 5"/>',
    rect:'<rect x="4" y="6" width="16" height="12" rx="1.5"/>',
    circle:'<circle cx="12" cy="12" r="8"/>',
    undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    trash:'<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/>',
    size:'<path d="M4 7h16"/><path d="M4 12h11"/><path d="M4 17h7"/>'
  };
  return `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n]||''}</svg>`;
}
function wbToolsHTML(){
  return [['pen','Pen'],['eraser','Eraser'],['line','Line'],['rect','Rectangle'],['circle','Circle']]
    .map(([t,lab])=>`<button class="wb-tool${wb.tool===t?' active':''}" data-tool="${t}" title="${lab}" onclick="setWbTool('${t}',this)">${wbToolIcon(t)}</button>`).join('');
}
function wbColorsHTML(){
  return WB_COLORS.map(c=>`<button class="wb-sw${wb.color.toLowerCase()===c.toLowerCase()?' active':''}" data-c="${c}" title="${c}" style="background:${c}" onclick="setWbColor('${c}',this)"></button>`).join('')
    +`<label class="wb-sw wb-sw-custom" title="Custom colour"><input type="color" id="wb-color" value="${wb.color}" oninput="setWbColor(this.value)"></label>`;
}
function setWbTool(t){ wb.tool=t; document.querySelectorAll('.wb-tool').forEach(b=>b.classList.toggle('active',b.dataset.tool===t)); saveWbPrefs(); }
function setWbColor(c){
  wb.color=c;
  const picker=$('#wb-color'); if(picker&&picker.value.toLowerCase()!==c.toLowerCase())picker.value=c;
  document.querySelectorAll('.wb-sw[data-c]').forEach(b=>b.classList.toggle('active',b.dataset.c.toLowerCase()===c.toLowerCase()));
  if(wb.tool==='eraser'){ wb.tool='pen'; document.querySelectorAll('.wb-tool').forEach(b=>b.classList.toggle('active',b.dataset.tool==='pen')); }
  saveWbPrefs();
}
function setWbSize(v){ wb.size=Math.min(24,Math.max(1,+v||1)); const s=$('#wb-size-val'); if(s)s.textContent=wb.size; saveWbPrefs(); }
function initWhiteboard(){
  const c=$('#whiteboard'); if(!c) return;
  if(c!==wbCanvas){ wbUndo=[]; }
  wbCanvas=c; wbCtx=c.getContext('2d');
  fitWb();
  c.onpointerdown=wbDown; c.onpointermove=wbMove; c.onpointerup=wbUp; c.onpointercancel=wbUp;
}
function applyWbCtx(){ if(!wbCtx)return; wbCtx.lineCap='round'; wbCtx.lineJoin='round'; wbCtx.lineWidth=wb.size; wbCtx.strokeStyle=wb.color; wbCtx.fillStyle=wb.color; }
function fitWb(){
  if(!wbCanvas) return;
  const stage=wbCanvas.parentElement; const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h) return;
  let data=null; try{ if(wbCanvas.width&&wbCanvas.height) data=wbCanvas.toDataURL(); }catch(_){}
  wbCanvas.width=w; wbCanvas.height=h; applyWbCtx();
  if(data){ const img=new Image(); img.onload=()=>{ try{ wbCtx.drawImage(img,0,0,w,h); }catch(_){} }; img.src=data; }
}
function wbPos(e){ const b=wbCanvas.getBoundingClientRect(); return {x:(e.clientX-b.left)*(wbCanvas.width/b.width),y:(e.clientY-b.top)*(wbCanvas.height/b.height)}; }
function sendWbEvent(type,a,b){
  const r=curRoom();
  if(!r||!window.ccpApi||!ccpApi.isLive()) return;
  const uid=(typeof authUser==='object'&&authUser&&authUser.id)||1;
  ccpApi.sendWs('/app/room/'+r.id+'/draw',{
    type,
    startX:a?a.x:0,
    startY:a?a.y:0,
    endX:b?b.x:0,
    endY:b?b.y:0,
    color:wb.tool==='eraser'?'__ERASE__':wb.color,
    strokeWidth:wb.size,
    userId:uid
  });
}
function applyRemoteWbEvent(w){
  if(!wbCtx||!wbCanvas) initWhiteboard();
  if(!wbCtx||!wbCanvas) return;
  const t=String(w.type||'DRAW').toUpperCase();
  if(t==='CLEAR'){
    wbCtx.clearRect(0,0,wbCanvas.width,wbCanvas.height);
    return;
  }
  wbCtx.save();
  wbCtx.lineCap='round'; wbCtx.lineJoin='round';
  wbCtx.lineWidth=w.strokeWidth||4;
  if(w.color==='__ERASE__'||t==='ERASE'){
    wbCtx.globalCompositeOperation='destination-out';
    wbCtx.strokeStyle='#000';
  } else {
    wbCtx.globalCompositeOperation='source-over';
    wbCtx.strokeStyle=w.color||'#4f46e5';
  }
  wbCtx.beginPath();
  if(t==='RECT'){
    wbCtx.strokeRect(Math.min(w.startX,w.endX),Math.min(w.startY,w.endY),Math.abs(w.endX-w.startX),Math.abs(w.endY-w.startY));
  } else if(t==='CIRCLE'){
    wbCtx.arc(w.startX,w.startY,Math.hypot(w.endX-w.startX,w.endY-w.startY),0,Math.PI*2);
    wbCtx.stroke();
  } else {
    wbCtx.moveTo(w.startX,w.startY);
    wbCtx.lineTo(w.endX,w.endY);
    wbCtx.stroke();
  }
  wbCtx.restore();
}
function wbDown(e){
  if(!wbCtx)return; wbDrawing=true; wbStart=wbPos(e); wbLast=wbStart; pushUndo(); applyWbCtx();
  wbCtx.globalCompositeOperation = wb.tool==='eraser'?'destination-out':'source-over';
  if(wb.tool==='pen'||wb.tool==='eraser'){ wbBase=null; wbCtx.beginPath(); wbCtx.moveTo(wbStart.x,wbStart.y); wbCtx.lineTo(wbStart.x+0.01,wbStart.y+0.01); wbCtx.stroke(); sendWbEvent(wb.tool==='eraser'?'ERASE':'DRAW',wbStart,{x:wbStart.x+0.01,y:wbStart.y+0.01}); }
  else { try{ wbBase=wbCtx.getImageData(0,0,wbCanvas.width,wbCanvas.height); }catch(_){ wbBase=null; } }
  try{ wbCanvas.setPointerCapture(e.pointerId); }catch(_){}
}
function wbMove(e){
  if(!wbDrawing||!wbCtx)return; const p=wbPos(e);
  if(wb.tool==='pen'||wb.tool==='eraser'){ wbCtx.lineTo(p.x,p.y); wbCtx.stroke(); sendWbEvent(wb.tool==='eraser'?'ERASE':'DRAW',wbLast||wbStart,p); wbLast=p; }
  else if(wbBase){ wbCtx.putImageData(wbBase,0,0); wbDrawShape(wbStart,p); }
}
function wbUp(e){
  if(!wbDrawing)return; wbDrawing=false;
  const endP=wbPos(e);
  if(wbBase&&(wb.tool==='line'||wb.tool==='rect'||wb.tool==='circle')){
    try{ wbCtx.putImageData(wbBase,0,0); wbDrawShape(wbStart,endP); }catch(_){}
    sendWbEvent(wb.tool.toUpperCase(),wbStart,endP);
  }
  if(wbCtx)wbCtx.globalCompositeOperation='source-over';
  wbStart=null; wbLast=null; wbBase=null;
  if(window.ccpRec) ccpRec.board(curRoom(),wbCanvas); // a picture of the board a moment after drawing stops
}
function wbDrawShape(a,b){
  if(!a||!b||!wbCtx)return; applyWbCtx(); wbCtx.globalCompositeOperation='source-over'; wbCtx.beginPath();
  if(wb.tool==='line'){ wbCtx.moveTo(a.x,a.y); wbCtx.lineTo(b.x,b.y); wbCtx.stroke(); }
  else if(wb.tool==='rect'){ wbCtx.strokeRect(Math.min(a.x,b.x),Math.min(a.y,b.y),Math.abs(b.x-a.x),Math.abs(b.y-a.y)); }
  else if(wb.tool==='circle'){ wbCtx.arc(a.x,a.y,Math.hypot(b.x-a.x,b.y-a.y),0,Math.PI*2); wbCtx.stroke(); }
}
function pushUndo(){ if(!wbCanvas)return; try{ wbUndo.push(wbCanvas.toDataURL()); if(wbUndo.length>20)wbUndo.shift(); }catch(_){} }
function undoWb(){ if(!wbUndo.length||!wbCtx){ toast('Nothing to undo'); return; } const d=wbUndo.pop(); const img=new Image(); img.onload=()=>{ wbCtx.clearRect(0,0,wbCanvas.width,wbCanvas.height); wbCtx.drawImage(img,0,0,wbCanvas.width,wbCanvas.height); if(window.ccpRec) ccpRec.board(curRoom(),wbCanvas); }; img.src=d; }
function clearBoard(){ if(!wbCtx||!wbCanvas)return; pushUndo(); wbCtx.clearRect(0,0,wbCanvas.width,wbCanvas.height); sendWbEvent('CLEAR',{x:0,y:0},{x:0,y:0}); if(window.ccpRec) ccpRec.clear(curRoom()); }
function toggleWbFull(){ const b=$('#rt-board'); if(!b)return; const full=b.classList.toggle('wb-full'); const btn=$('#wb-full-btn'); if(btn)btn.textContent=full?'Exit':'Expand'; requestAnimationFrame(()=>requestAnimationFrame(fitWb)); }
function startWbResize(e){
  e.preventDefault(); const main=document.querySelector('.room-main'); if(!main)return;
  const startY=e.clientY, startH=main.getBoundingClientRect().height;
  function mv(ev){ main.style.height=Math.max(360,startH+(ev.clientY-startY))+'px'; }
  function up(){ document.removeEventListener('pointermove',mv); document.removeEventListener('pointerup',up); fitWb(); }
  document.addEventListener('pointermove',mv); document.addEventListener('pointerup',up);
}
document.addEventListener('keydown',e=>{ if(e.key==='Escape'){ const b=$('#rt-board'); if(b&&b.classList.contains('wb-full'))toggleWbFull(); } });
/* --- create a room --- */
let nextRoomId=1000;
function openCreateRoom(){
  $('#modal').innerHTML=`
    <div class="modal-head"><h3>New study room</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <div class="field" style="margin-bottom:14px"><label>Room name</label><input id="nr-name" placeholder="e.g. CS360 — Parser project"></div>
      <div class="field" style="margin-bottom:14px"><label>Course</label><select id="nr-course">${COURSES.map(c=>`<option value="${c.split(' ')[0]}">${c}</option>`).join('')}</select></div>
      ${window.roomHoursHTML?roomHoursHTML('nr-hours'):''}
      <p class="rl-note">It also closes when nobody has been in it for 5 minutes.</p>
    </div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" onclick="saveRoom()">Create room</button>
    </div>`;
  $('#modal-root').classList.add('open');
}
function saveRoom(){
  const name=$('#nr-name').value.trim()||'Study room';
  const fields={name,course:$('#nr-course').value};
  const newRoom=window.roomNew?roomNew(fields,($('#nr-hours')||{}).value):{id:nextRoomId++,live:true,members:['You'],log:[],...fields};
  ROOMS.unshift(newRoom);
  if(window.roomsSave) roomsSave();
  if(window.ccpApi&&ccpApi.isLive()) ccpApi.createRoom(newRoom);
  closeModal(); go('rooms'); toast('Study room created');
}
/* ------------------------------------------------------------------ v2.7.0
   Edit a study room after it has been opened.

   A room's name and course were fixed the moment it was created: a room opened under the wrong
   course, or with a typo in its name, stayed that way until it closed. PUT /api/rooms/{id} is
   new in v2.7.0 and is owner-or-admin on the server, so an admin can fix anyone's room from
   Admin -> Watch -> Study rooms as well.
   ------------------------------------------------------------------ */
function openEditRoom(id){
  const r=ROOMS.find(x=>x.id===id);
  if(!r){ toast('Study room not found','error'); return; }
  if(window.roomIsHost&&!roomIsHost(r)){ toast('Only the person who opened this room can change it','error'); return; }
  $('#modal').innerHTML=`
    <div class="modal-head"><h3>Edit study room</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">\u2715</button></div>
    <div class="modal-body">
      <div class="field" style="margin-bottom:14px"><label>Room name</label><input id="er-name" value="${roomEsc(r.name)}" placeholder="e.g. CS360 \u2014 Parser project"></div>
      <div class="field" style="margin-bottom:14px"><label>Course</label><select id="er-course">${COURSES.map(c=>{const code=c.split(' ')[0];return `<option value="${code}"${code===r.course?' selected':''}>${c}</option>`;}).join('')}</select></div>
      <p class="rl-note">When it closes by itself is set when the room is opened and cannot be changed here.</p>
    </div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="er-save" onclick="saveRoomEdits(${r.id})">Save changes</button>
    </div>`;
  $('#modal-root').classList.add('open');
}
async function saveRoomEdits(id){
  const r=ROOMS.find(x=>x.id===id);
  if(!r){ toast('Study room not found','error'); return; }
  const name=$('#er-name').value.trim();
  const course=$('#er-course').value;
  if(!name){ toast('A room needs a name','error'); $('#er-name').focus(); return; }

  const btn=document.getElementById('er-save');
  if(btn){ btn.disabled=true; btn.textContent='Saving\u2026'; }

  if(window.ccpApi&&ccpApi.isLive()){
    let res=null;
    try{ res=await ccpApi.updateRoom(r.id,{ name, courseId:ccpApi.courseId(course) }); }catch(_){ res=null; }
    if(!res||!res.ok){
      const code=res&&res.status;
      toast(code===403?'That room belongs to someone else, so nothing was saved.'
        :code===401?'Your sign-in has expired. Sign in again and try once more.'
        :code===404?'The server has no record of this room. Reload the page.'
        :'The server did not save that'+(code?' (error '+code+')':'')+'. Nothing was changed.','error');
      if(btn){ btn.disabled=false; btn.textContent='Save changes'; }
      return;
    }
  }
  r.name=name; r.course=course;
  if(window.roomsSave) roomsSave();
  closeModal();
  go('rooms',{room:r.id});
  toast('Study room saved');
}

/* --- v2.5.0: a private 1-to-1 room (Find a Partner → Connect). "End session"; the learner rates it (1-to-1 stars:
   the one place stars rate a person — help points stay the community score). TODO(backend): POST /api/sessions/:id/rating --- */
const RT_WORDS=['','Not helpful','Could be better','OK','Good','Excellent'];
function endOneToOne(id){
  const r=ROOMS.find(x=>x.id===id); if(!r)return;
  if(window.ccpVoice) ccpVoice.off('end');
  if(r.learner==='You'&&r.tutor) return openRateSession(r);
  finishOneToOne(r,'Session ended');
}
function openRateSession(r){
  const first=roomEsc(r.tutor.split(' ')[0]);
  $('#modal').innerHTML=`
    <div class="modal-head"><h3>How was your session with ${first}?</h3><button class="icon-btn" onclick="closeModal()" aria-label="Close">✕</button></div>
    <div class="modal-body">
      <fieldset class="rt-stars" id="rt-stars" onmouseover="rtHover(event)" onmouseleave="rtPaint()"><legend>Your rating</legend>
        <div class="rt-row">${[1,2,3,4,5].map(n=>`<input class="vh" type="radio" name="rt-star" id="rt-s${n}" value="${n}" onchange="rtPaint()"><label for="rt-s${n}" data-n="${n}"><span aria-hidden="true">★</span><span class="vh">${n} star${n>1?'s':''}: ${RT_WORDS[n]}</span></label>`).join('')}<span class="rt-word" id="rt-word" aria-hidden="true"></span></div>
      </fieldset>
      <div class="field" style="margin-top:14px"><label for="rt-text">What went well, or what could be better? <span class="muted">(optional)</span></label><textarea id="rt-text" rows="3" maxlength="500" placeholder="e.g. Explained the grammar step by step"></textarea></div>
      <p class="rt-note">Your stars count toward ${first}’s tutor rating. The CCP team can read what you write.</p>
      <p class="rt-err" id="rt-err" role="alert"></p>
    </div>
    <div class="modal-head" style="border-top:1px solid var(--border);border-bottom:none;justify-content:flex-end">
      <button class="btn btn-ghost" onclick="sendRating(${r.id},true)">Skip</button>
      <button class="btn btn-primary" onclick="sendRating(${r.id},false)">Send rating</button>
    </div>`;
  $('#modal-root').classList.add('open');
  $('#rt-s1').focus({preventScroll:true});
}
function rtPaint(n){
  const v=n||+((document.querySelector('input[name="rt-star"]:checked')||{}).value||0);
  document.querySelectorAll('#rt-stars label').forEach(l=>l.classList.toggle('on',+l.dataset.n<=v));
  const w=$('#rt-word'); if(w)w.textContent=RT_WORDS[v]||'';
  const e=$('#rt-err'); if(e&&v)e.textContent='';
}
function rtHover(e){ const l=e.target.closest('#rt-stars label'); if(l) rtPaint(+l.dataset.n); }
function sendRating(id,skip){
  const r=ROOMS.find(x=>x.id===id); if(!r)return closeModal();
  if(skip) return finishOneToOne(r,'Session ended');
  const v=+((document.querySelector('input[name="rt-star"]:checked')||{}).value||0);
  if(!v){ const e=$('#rt-err'); if(e)e.textContent='Choose 1 to 5 stars, or Skip.'; $('#rt-s1').focus({preventScroll:true}); return; } // (keyboard: straight back to the stars)
  if(window.ccpRec) ccpRec.rate(r,v,(($('#rt-text')||{}).value||'').trim());
  finishOneToOne(r,`Thanks — you gave ${roomEsc(r.tutor.split(' ')[0])} ${v} star${v>1?'s':''}`);
}
function finishOneToOne(r,msg){ closeModal(); if(window.roomClose) roomClose(r,'creator',{quiet:true}); else { r.live=false; go('rooms'); } toast(msg); } // v2.5.0 update 3: ending the session closes the room
/* ---- shared focus timer (Pomodoro: focus -> break -> repeat, with presets + custom durations) ---- */
let pomo={mode:'focus',focusMin:25,breakMin:5,sec:1500,run:false,round:1};
function pomoPresetsHTML(){
  return [[25,5],[50,10],[15,3]].map(([f,b])=>`<button class="pm-preset${pomo.focusMin===f&&pomo.breakMin===b?' active':''}" data-f="${f}" data-b="${b}" onclick="setPomoPreset(${f},${b},this)">${f} / ${b}</button>`).join('');
}
function togglePomo(){
  pomo.run=!pomo.run;
  const b=$('#pbtn'); if(b)b.textContent=pomo.run?'Pause':'Start';
  clearTimer();
  if(pomo.run){ timerHandle=setInterval(tickPomo,1000); }
  if(window.ccpRec) ccpRec.timer(curRoom(), pomo.run?`started the ${pomo.mode==='focus'?pomo.focusMin+'-minute focus':pomo.breakMin+'-minute break'} timer`:'paused the timer');
}
function tickPomo(){
  pomo.sec--;
  if(pomo.sec<=0){ pomo.sec=0; paintPomo(); switchPhase(); return; }
  paintPomo();
}
function switchPhase(){
  if(pomo.mode==='focus'){ pomo.mode='break'; pomo.sec=pomo.breakMin*60; toast('Focus done — take a '+pomo.breakMin+'-min break'); }
  else { pomo.mode='focus'; pomo.round++; pomo.sec=pomo.focusMin*60; toast('Break over — round '+pomo.round+', back to focus'); }
  paintPomo();
}
function skipPhase(){ switchPhase(); }
function resetPomo(){
  clearTimer(); pomo.mode='focus'; pomo.run=false; pomo.round=1; pomo.sec=pomo.focusMin*60;
  const b=$('#pbtn'); if(b)b.textContent='Start'; paintPomo();
}
function setPomoPreset(f,b,el){
  pomo.focusMin=f; pomo.breakMin=b;
  if(el) document.querySelectorAll('.pm-preset').forEach(x=>x.classList.toggle('active',x===el));
  const cf=$('#pc-focus'),cb=$('#pc-break'); if(cf)cf.value=f; if(cb)cb.value=b;
  resetPomo();
}
function applyCustom(){
  const ef=$('#pc-focus'),eb=$('#pc-break');
  let f=parseInt(ef?ef.value:'',10), b=parseInt(eb?eb.value:'',10);
  if(!Number.isFinite(f)||f<1)f=1; if(f>180)f=180;
  if(!Number.isFinite(b)||b<1)b=1; if(b>60)b=60;
  pomo.focusMin=f; pomo.breakMin=b;
  if(ef)ef.value=f; if(eb)eb.value=b;
  document.querySelectorAll('.pm-preset').forEach(x=>x.classList.toggle('active',(+x.dataset.f===f&&+x.dataset.b===b)));
  resetPomo(); toast('Timer set to '+f+' / '+b+' min');
}
function paintPomo(){
  const t=$('#ptime'); if(!t)return;
  const total=(pomo.mode==='focus'?pomo.focusMin:pomo.breakMin)*60;
  t.textContent=String(Math.floor(pomo.sec/60)).padStart(2,'0')+':'+String(pomo.sec%60).padStart(2,'0');
  const ring=$('#pring'); if(ring){ ring.style.setProperty('--pdeg',(total?pomo.sec/total*360:0)+'deg'); ring.style.setProperty('--pcolor',pomo.mode==='focus'?'var(--primary)':'var(--good)'); }
  const md=$('#pmode'); if(md)md.textContent=pomo.mode==='focus'?'Focus time':'Break time';
  const ph=$('#pphase'); if(ph)ph.textContent=pomo.mode==='focus'?'focus':'break';
  const rd=$('#pround'); if(rd)rd.textContent='Round '+pomo.round;
}
