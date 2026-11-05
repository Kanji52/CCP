"use strict";
/* legal-content.js — v2.5.0 (update 3): the Privacy Policy and Terms of Use as data, so the CCP team can edit them
   in Admin → Site content → Privacy Policy / Terms of Use (js/admin-content.js). Both the legal pages
   (privacy.html / terms.html) and the admin editor's preview render from here, so they always match.
   The text below is exactly what the pages said before; an admin's changes are kept in this browser ("ccp.site":
   legalPrivacy / legalTerms) until the backend saves them. Writing in a body: one line is a paragraph, a line that
   starts with "- " is a bullet, **bold** is bold, [words](link) is a link, and {{keep}} becomes how long recordings
   are kept right now. Sections are numbered automatically, and the "On this page" list follows the headings.
   TODO(backend): GET/PUT /api/site/legalPrivacy and /api/site/legalTerms. */
const CCP_LEGAL = {
  privacy: {
    page: "privacy",
    title: "Privacy Policy",
    updated: "2026-11-03",
    lead: "This page explains what CCP keeps about you, why, who can see it and for how long. By logging in or creating an account, you agree to this policy and to our [Terms of Use](terms.html).",
    summaryHead: "In short",
    summary: [
      "Your academic ID and college email are used to confirm you’re a YIC student.",
      "Classmates see your display name and what you share with them.",
      "Study rooms are recorded, your voice too while your microphone is on. Recordings are deleted after {{keep}}, unless one is needed for a report.",
      "The CCP team can see what happens on CCP, private study sets and resources too, to keep it safe and to help you.",
      "CCP counts visits (which pages, for how long, on what kind of device) to make CCP better. Your IP address and exact location aren’t kept.",
      "CCP has no ads and doesn’t sell your data.",
    ],
    tocHead: "On this page",
    sections: [
      { id: "keep", h: "What CCP keeps", body:
`- **From your college record:** your name, academic ID, college email and gender (it decides your email’s ending, y4m or y4f).
- **What you choose:** your display name, your profile colour and your password. Your password is never shown to anyone, the CCP team included.
- **What you do on CCP:** your study sets and cards, quiz answers and scores, messages, drawings and your voice (while your microphone is on) in study rooms, help points, partner listings and requests, resources you share or keep for yourself (links and files you upload, public or private), ratings you give, reports you send, and the coupons you use and the CCP Pro price you keep.
- **When you visit CCP**, logged in or not: the pages you open and for how long. See [Visits to CCP](#visits).
- **On your device only:** settings like the theme and text size are saved in your browser, not on your account. “Remember me” keeps you logged in on that device.` },
      { id: "why", h: "Why", body:
`To run CCP’s features, to confirm you’re a YIC student, to keep CCP safe and fair (the [community rules](terms.html#rules)), and to make CCP better.` },
      { id: "see", h: "Who can see what", body:
`- **Classmates:** your display name, and what you share with them: messages in study rooms you’re in (and your voice, while your microphone is on), public study sets and public resources, your partner listing and help points. A private resource is only for you.
- **A tutor, or a classmate** you study with 1-to-1 (Find a partner → Connect), sees and hears your session. If they taught you, you can rate it.
- **The CCP team (admins):** what they need to keep CCP safe and to help you. See [How the CCP team keeps CCP safe](#safe).
- **Nobody else.** CCP has no ads and doesn’t sell your data.` },
      { id: "recordings", h: "Study room recordings", body:
`- **What’s recorded:** who joined and left, the chat, your voice while your microphone is on, pictures of the whiteboard, the focus timer and help points.
- **Your microphone:** it’s off when you join a room, and only you can turn it on. You can turn it off at any time.
- **Who can see or listen to recordings:** only the CCP team.
- **How long:** recordings are deleted automatically after {{keep}}. One is kept longer only while a report about it is open, or when the team keeps it for a specific case. This page always shows the current time.` },
      { id: "safe", h: "How the CCP team keeps CCP safe", body:
`- The team can look at study rooms (live and recorded, and listen to the voice in recordings), live quizzes, study sets and resources (private ones too) and partner requests, without being shown in the room or the players list, to check that the community rules are kept and that tutors do their job.
- To help you with a problem, or to check an account after a report (suspended and blocked accounts too), an admin can see CCP the way you see it. They can only look: nothing is done or sent in your name, and each time is written in a history the team can check.
- When you report something, the team sees your report and your name. The student you report isn’t told who reported them.` },
      { id: "sanad", h: "Sanad and the Ask us form", body:
`- Questions you ask Sanad, the homepage helper, that it can’t answer are saved without your name, so the team can teach it.
- When you use Ask us, the team sees your email and your question, and replies by email.` },
      { id: "visits", h: "Visits to CCP", body:
`- **What’s counted**, for everyone who visits (logged in or not): the pages you open and how long each one is on your screen, when you came, the kind of device (phone, tablet or computer), the browser and system, the screen size, the language and time zone of your device, and the site or app that sent you (for example a link in WhatsApp, or Google).
- **Telling visits apart:** a random code saved in your browser tells a first visit from a return visit. When you’re logged in, the visit is linked to your account.
- **What isn’t kept:** your IP address and your exact location. There are no ads and no trackers from other companies.
- **Who sees it:** only the CCP team, to make CCP better, for example to find pages that are hard to use.
- **How long:** 12 months.` },
      { id: "long", h: "How long things are kept", body:
`- Your account and what you made stay while you use CCP. You can ask us to delete your account and your data with the Ask us form.
- Files you upload to Resources stay until you delete them.
- Study room recordings: see [Study room recordings](#recordings).
- Visits: 12 months. See [Visits to CCP](#visits).` },
      { id: "choices", h: "Your choices", body:
`- Change your display name and colour in your profile.
- Keep your microphone off in study rooms: you can still use the chat and the whiteboard.
- Make a resource private, or delete it, at any time.
- Ask us for a copy of your data, or to correct or delete it, with the Ask us form.` },
      { id: "changes", h: "Changes and questions", body:
`When this policy changes, the date at the top changes too. Questions? Use the Ask us form at the bottom of the [homepage](index.html); the CCP team replies by email.` },
    ],
  },
  terms: {
    page: "terms",
    title: "Terms of Use",
    updated: "2026-11-03",
    lead: "These are the rules for using CCP, the Colleague Collaboration Platform: a study platform for Yanbu Industrial College students, made by YIC students. By logging in or creating an account, you agree to these terms and to our [Privacy Policy](privacy.html).",
    summaryHead: "In short",
    summary: [
      "CCP is for YIC students. Use your own account and keep your password to yourself.",
      "Be kind, share your own work, and never cheat.",
      "Study rooms are recorded (your voice too, while your microphone is on), and the CCP team can check what happens on CCP to keep it safe.",
      "Breaking the rules can get your posts removed, or your account suspended for a time or blocked.",
    ],
    tocHead: "On this page",
    sections: [
      { id: "who", h: "Who can use CCP", body:
`- CCP is for students of Yanbu Industrial College. You join with your academic ID, and we confirm it with a 6-digit code sent to your college email.
- Use only your own account and don’t share your password. You are responsible for what happens on your account.
- Your real name comes from your college record. Your display name (username) is what classmates see.` },
      { id: "rules", h: "Community rules", body:
`- Share your own notes and study sets, or ones you have permission to share.
- Help each other and be kind: no insults, harassment or threats (in the chat or on the microphone), and don’t push people out of study rooms.
- Don’t record classmates or share what they say in a study room without their permission.
- No cheating: don’t share exam answers, real exam questions or assignment solutions to copy. Tutors explain; they don’t hand out answers.
- No spam or advertising, and no harmful or misleading links.
- Use a display name that isn’t offensive or misleading.
- If you see something that breaks these rules, tell the CCP team with the Ask us form on the homepage.` },
      { id: "recorded", h: "Study rooms are recorded", body:
`- Study rooms are recorded (the chat, your voice while your microphone is on, pictures of the whiteboard and who joined), and the CCP team may review them and listen to them, for example after a report.
- To keep CCP safe, the CCP team can also look at live quizzes, study sets and resources (private ones too) and partner requests.
- The [Privacy Policy](privacy.html#recordings) says what is kept, who can see it and for how long.` },
      { id: "tutors", h: "Tutors", body:
`- Tutors are students with the tutor badge who help other students 1-to-1. They should start on time, explain instead of giving answers, and treat students with respect.
- Students can rate a session. The CCP team checks ratings and sessions, and can remove the tutor badge.
- Find a partner → Connect opens a private 1-to-1 room. When one of you teaches, the same rules apply, and the student who was taught can rate the session.` },
      { id: "broken", h: "If the rules are broken", body:
`- The CCP team can hide or delete what breaks the rules, send a warning, remove a tutor badge, suspend an account for a time (1 day to 1 month), or block it. A suspended or blocked account can’t log in; a suspension ends by itself.
- The team may send you a message saying why. You see it when you try to log in, and it goes to your college email.
- Serious cases, like cheating in an exam, may be passed to the college.` },
      { id: "yours", h: "What you share", body:
`- What you make on CCP stays yours. When you share it (in a study room, or as a public study set or resource), you let other CCP students see and use it on CCP.
- A resource can be public (every CCP student can see it) or private (only for you). You can change that, or delete it, at any time.
- Files you upload can be up to 25 MB: documents, PDFs, pictures and audio. Videos, web pages and programs can’t be uploaded.
- Don’t share anything you don’t have the right to share.` },
      { id: "prices", h: "Prices", body:
`CCP’s Free plan stays free. CCP Pro’s price is shown in the Pricing section of the homepage.
- Coupons lower CCP Pro’s price. Each coupon says how much it takes off and when it can be used, and some are only for certain students. A coupon can be used once by each student, unless it says otherwise.
- A coupon can’t be swapped for money, and the CCP team can pause or end a coupon at any time. A price you already kept stays.
- Payment isn’t open yet. When you keep a price, you pay that price once payment opens, and we email you before that.` },
      { id: "changes", h: "Changes to these terms", body:
`We may update these terms. The date at the top shows when they last changed. Using CCP after a change means you accept it.` },
      { id: "questions", h: "Questions", body:
`Use the Ask us form at the bottom of the [homepage](index.html). The CCP team replies by email.` },
    ],
  },
};

/* ---------- rendering (the legal pages and the admin preview both use this) ---------- */
// how long recordings are kept right now (Admin → Watch). TODO(backend): from GET /api/site (recordingDays)
function ccpKeepLabel() {
  var d = 90;
  try {
    var s = (JSON.parse(localStorage.getItem("ccp.admin") || "{}").settings || {}).rec || {};
    if (Number(s.days) > 0) d = Number(s.days);
  } catch (_) {}
  return { 90: "90 days", 182: "6 months", 365: "1 year", 730: "2 years" }[d] || d + " days";
}
const lgEsc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
// a link is allowed only to a page on CCP or an anchor (never javascript:, never another website here)
function lgUrl(u) {
  u = String(u || "").trim();
  return /^(#[\w-]+|index\.html|privacy\.html|terms\.html|support\.html|contact\.html)(#[\w-]+)?$/.test(u) ? u : "#";
}
// one run of text: escape, then **bold**
const lgFmt = (s) => lgEsc(s).replace(/\*\*([^*]+)\*\*/g, "<b>$1</b>");
// a line: [words](link) first, then bold on the rest
function lgInline(s) {
  let out = "", i = 0, m, re = /\[([^\]]+)\]\(([^)]+)\)/g;
  while ((m = re.exec(s))) {
    out += lgFmt(s.slice(i, m.index)) + `<a href="${lgEsc(lgUrl(m[2]))}">${lgFmt(m[1])}</a>`;
    i = re.lastIndex;
  }
  return out + lgFmt(s.slice(i));
}
// a body: paragraphs, and "- " lines grouped into a list
function lgBody(md) {
  const lines = String(md || "").split("\n");
  let html = "", bullets = [];
  const flush = () => {
    if (bullets.length) html += "<ul>" + bullets.map((b) => `<li>${lgInline(b)}</li>`).join("") + "</ul>";
    bullets = [];
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    if (line.slice(0, 2) === "- ") bullets.push(line.slice(2));
    else {
      flush();
      html += `<p>${lgInline(line)}</p>`;
    }
  }
  flush();
  return html;
}
const LG_MONTH = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function lgDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
  if (!m) return String(iso || "");
  return `${+m[3]} ${LG_MONTH[+m[2] - 1] || ""} ${m[1]}`;
}
// the data for a page: the defaults, with an admin's saved changes on top (ccp.site)
function ccpLegalData(which) {
  const def = CCP_LEGAL[which] || CCP_LEGAL.privacy;
  let over = null;
  try {
    over = JSON.parse(localStorage.getItem("ccp.site") || "{}")[which === "terms" ? "legalTerms" : "legalPrivacy"];
  } catch (_) {}
  if (!over || typeof over !== "object") return def;
  return { ...def, ...over, title: def.title, page: def.page, summaryHead: def.summaryHead, tocHead: def.tocHead };
}
// the whole page (what goes inside <main>, after the header). Used by the legal pages and the admin preview.
function ccpLegalRender(which) {
  return ccpLegalRenderData(ccpLegalData(which));
}
// render from a data object directly (the admin preview renders the draft being edited)
function ccpLegalRenderData(d) {
  const secs = Array.isArray(d.sections) ? d.sections : [],
    sum = (Array.isArray(d.summary) ? d.summary : []).map((x) => `<li>${lgInline(x)}</li>`).join(""),
    toc = secs.map((s) => `<li><a href="#${lgEsc(s.id)}">${lgInline(s.h)}</a></li>`).join(""),
    body = secs.map((s, i) => `<section id="${lgEsc(s.id)}" aria-labelledby="${lgEsc(s.id)}-h"><h2 id="${lgEsc(s.id)}-h">${i + 1}. ${lgInline(s.h)}</h2>${lgBody(s.body)}</section>`).join("");
  const html = `<h1>${lgInline(d.title)}</h1>
  <p class="lg-date">Last updated: <time datetime="${lgEsc(d.updated)}">${lgEsc(lgDate(d.updated))}</time></p>
  <p class="lg-lead">${lgInline(d.lead)}</p>
  <aside class="lg-sum" aria-labelledby="sum-h"><h2 id="sum-h">${lgInline(d.summaryHead)}</h2><ul>${sum}</ul></aside>
  <nav class="lg-toc" aria-labelledby="toc-h"><h2 id="toc-h">${lgInline(d.tocHead)}</h2><ol>${toc}</ol></nav>
  ${body}`;
  // {{keep}} becomes how long recordings are kept now; the span keeps it identifiable (same as before this was data)
  return html.replace(/\{\{keep\}\}/g, `<span class="rec-days">${lgEsc(ccpKeepLabel())}</span>`);
}
// on the legal pages, fill <div id="lg-body" data-legal="…">
if (typeof document !== "undefined") {
  const fill = () => {
    const el = document.getElementById("lg-body");
    if (el && el.dataset.legal) el.innerHTML = ccpLegalRender(el.dataset.legal);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill);
  else fill();
}
