"use strict";
/* sanad-match.js — v2.5.0 (update 3): Sanad understands questions asked in other words.
   When no answer matches the words of a question (sanadPick in auth.js), this tries again, more loosely:
   - word forms: "deleting", "deleted", "deletes" → delete; Arabic: أ إ آ → ا, ة → ه, ى → ي, no ال or tashkeel;
   - words that mean the same: remove / erase / close → delete; profile → account; fee / cost → price; …;
   - small typos (5 letters or more): "acount", "pasword", "subscribtion";
   - the FAQ's own questions ("is there a phone app?" finds “Does it work on my phone?”).
   The answers the CCP team teaches (Admin → Site content → Sanad’s answers) get the same help: "delete account"
   also answers "how can I get rid of my profile?". Exact matches still come first, so known answers don't change.
   This is matching, not real AI: a real AI model needs the backend (an API key can't be kept safely in a website).
   TODO(backend): POST /api/sanad/ask → an AI model that reads CCP's FAQ, pages and the team's answers. */
const ccpSanadMatch = (function () {
  // words that say nothing about the topic (left out before matching)
  const STOP = new Set(
    ("a an the is are am was were be been do does did done i you we they he she it me my mine your yours our us them this that these those there here " +
      "to of for in on at by with from as and or but if so not no yes can could would should will shall may might must " +
      "how what when where which who whom why please pls plz hi hey ok okay also just only really very much many more some any all " +
      "get got have has had make made need want like know tell let help use using used one way thing things ccp " +
      "في من على الى عن هل كيف ما ماذا متى وين اين ليش لماذا انا انت هو هي احنا نحن لو ممكن ابي ابغى ابغي اريد وش ايش شلون يا مع او و ثم كل بعض هذا هذه ذلك").split(/\s+/),
  );
  // a few phrases become one word first
  const PHRASES = [
    [/\bsign(ed|ing)? ?up\b/g, "register"], [/\b(log|sign)(ged|ging)? ?(in|on)\b/g, "login"], [/\b(log|sign)(ged|ging)? ?out\b/g, "logout"],
    [/\bget rid of\b/g, "delete"], [/\bhow much\b/g, "price"], [/\bset ?up\b/g, "setup"], [/\bpromo ?code\b/g, "coupon"], [/\bdiscount code\b/g, "coupon"],
    [/\bdark mode\b/g, "theme"], [/\btext size\b/g, "textsize"], [/\bpast papers?\b/g, "pastpaper"], [/\bstudy sets?\b/g, "studyset"], [/\bflash ?cards?\b/g, "studyset"],
    [/\bstudy rooms?\b/g, "room"], [/\blive quiz(zes)?\b/g, "quiz"], [/\bstudy (partner|buddy|mate)s?\b/g, "partner"], [/\bcan ?not\b|\bcan't\b|\bcant\b/g, "cannot"],
    [/كلمه (المرور|السر)/g, "password"], [/تسجيل الدخول/g, "login"], [/حساب جديد/g, "register"], [/كود خصم/g, "coupon"],
  ];
  // words that mean the same (the first one is used)
  const SYN = [
    ["delete", "remove", "erase", "deactivate", "terminate", "wipe", "close", "cancel", "حذف", "احذف", "امسح", "مسح", "الغاء", "الغي", "اقفل"],
    ["account", "profile", "acc", "حساب"],
    ["price", "cost", "fee", "charge", "pricing", "expensive", "cheap", "سعر", "اسعار", "تكلفه", "بكم", "فلوس"],
    ["subscribe", "subscription", "pay", "payment", "buy", "purchase", "upgrade", "premium", "pro", "اشتراك", "اشترك", "ادفع", "دفع"],
    ["free", "مجاني", "مجانا", "ببلاش"],
    ["coupon", "voucher", "promo", "كوبون"],
    ["tutor", "teacher", "instructor", "mentor", "معلم", "مدرس", "استاذ"],
    ["phone", "mobile", "iphone", "android", "ios", "smartphone", "tablet", "ipad", "جوال", "موبايل", "تلفون"],
    ["password", "passcode", "باسورد"],
    ["forgot", "forget", "lost", "reset", "recover", "نسيت"],
    ["register", "join", "enroll", "enrol", "signup", "تسجيل", "سجل", "انضم"],
    ["login", "signin", "دخول"],
    ["room", "غرفه"],
    ["mic", "microphone", "voice", "audio", "مايك", "صوت"],
    ["quiz", "kahoot", "مسابقه"],
    ["partner", "buddy", "classmate", "زميل", "شريك"],
    ["resource", "file", "material", "pdf", "upload", "document", "slide", "ملف", "ملخص", "ملاحظات"],
    ["course", "subject", "module", "class", "ماده", "مواد"],
    ["change", "edit", "update", "modify", "rename", "switch", "غير", "تغيير", "عدل"],
    ["username", "nickname", "displayname"],
    ["contact", "email", "تواصل"],
    ["privacy", "data", "track", "tracking", "cookie", "خصوصيه", "بيانات"],
    ["safe", "secure", "security", "خطر", "امان"],
    ["rule", "allowed", "policy", "قوانين", "قواعد"],
    ["report", "bully", "harass", "harassment", "abuse", "ابلاغ", "بلاغ"],
    ["record", "recording", "recorded", "تصوير"],
    ["website", "site", "platform", "app", "application", "الموقع", "المنصه", "التطبيق"],
  ];
  const AR = /[؀-ۿ]/;
  function arabic(w) {
    w = w.replace(/[ً-ْٰـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
    if (w.length > 4 && w.startsWith("ال")) w = w.slice(2);
    if (w.length > 4 && /^(وال|بال|كال|فال|لل)/.test(w)) w = w.replace(/^(وال|بال|كال|فال|لل)/, "");
    if (w.length > 4) w = w.replace(/(ها|نا|كم|هم|ي|ك|ه)$/, "");
    return w;
  }
  function stem(w) {
    if (AR.test(w)) return arabic(w);
    w = w.replace(/'s$/, "").replace(/'/g, "");
    if (w.length > 4) {
      if (/(ss|sh|ch|x)es$/.test(w)) w = w.slice(0, -2);
      else if (/ies$/.test(w)) w = w.slice(0, -3) + "y";
      else if (/ing$/.test(w) && w.length > 5) w = w.slice(0, -3);
      else if (/ed$/.test(w) && w.length > 5) w = w.slice(0, -2);
      else if (/s$/.test(w) && !/ss$/.test(w)) w = w.slice(0, -1);
    }
    if (w.length > 4 && /e$/.test(w)) w = w.slice(0, -1);
    return w;
  }
  const CANON = new Map();
  SYN.forEach((g) => g.forEach((w) => CANON.set(stem(AR.test(w) ? w : w.toLowerCase()), stem(g[0]))));
  // a question (or a keyword) → the words that matter, in one form
  function words(s) {
    let t = " " + String(s || "").toLowerCase().replace(/[’`]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ") + " ";
    t = arabicText(t);
    PHRASES.forEach(([re, to]) => (t = t.replace(re, to)));
    const out = [];
    t.split(" ").forEach((w) => {
      if (!w || STOP.has(w) || STOP.has(arabic(w))) return;
      const s2 = stem(w),
        c = CANON.get(s2) || s2;
      if (c && !STOP.has(c) && !out.includes(c)) out.push(c);
    });
    return out;
  }
  const arabicText = (t) => t.replace(/[ً-ْٰـ]/g, "").replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
  // small typos: one letter off (two for long words), same first letter, 5 letters or more, not Arabic
  function near(a, b) {
    if (a === b) return true;
    if (AR.test(a) || AR.test(b) || a[0] !== b[0] || Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 2) return false;
    const max = Math.max(a.length, b.length) >= 9 ? 2 : 1,
      d = [];
    for (let i = 0; i <= a.length; i++) d[i] = [i];
    for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++) {
        const c = a[i - 1] === b[j - 1] ? 0 : 1;
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    return d[a.length][b.length] <= max;
  }
  const has = (Q, w) => Q.some((q) => near(q, w));
  // words that alone don't say what someone wants (a match needs more than one of these)
  const WEAK = new Set(["change", "website", "course", "room", "account", "safe", "name", "contact", "use"]);
  // the best answer for a question, or null. kb = sanadKb(): topics { k: [keywords], w, all, admin, text, … }
  function pick(q, kb, faq) {
    const Q = words(q);
    if (!Q.length) return null;
    let best = null,
      top = 0;
    const consider = (topic, score) => {
      if (score > top) {
        top = score;
        best = topic;
      }
    };
    (kb || []).forEach((topic) =>
      (topic.k || []).forEach((k) => {
        const P = words(k);
        if (!P.length || !P.every((p) => has(Q, p))) return; // every word of the keyword (in other words, if need be)
        if (P.length === 1 && WEAK.has(P[0])) return;
        consider(topic, (topic.w || 2) * P.length + (topic.admin !== undefined ? 0.5 : 0));
      }),
    );
    // the FAQ's questions: most of their words are in the question
    (faq || []).forEach((f) => {
      const F = words(f.q),
        n = F.filter((p) => has(Q, p)).length;
      if (n && n / F.length >= 0.5 && (n >= 2 || (F.length <= 2 && !WEAK.has(F.find((p) => has(Q, p))))))
        consider({ k: [f.q], text: String(f.a || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]), faq: f.q, acts: [{ href: "#faq", label: "See the FAQ" }] }, 2 * n - 0.5);
    });
    return best;
  }
  return { words, pick, near, stem };
})();
