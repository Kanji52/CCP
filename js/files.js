"use strict";
/* files.js — v2.5.0 (update 3): files people upload to Resources (25 MB at most; no videos yet).
   Kept in this browser for now (IndexedDB "ccp-files"). Only safe kinds of file are taken: documents, PDFs, images
   (not SVG) and audio — never web pages or scripts, which could run inside CCP when opened.
   TODO(backend): POST /api/resources/:id/file (stored on the server, served from another domain as a download). */
const ccpFiles = (function () {
  const DB_NAME = "ccp-files",
    STORE = "files",
    MAX = 25 * 1024 * 1024;
  // what can be uploaded: extension → [what it is, can it be opened here (image / pdf / audio)]
  const KINDS = {
    pdf: ["PDF", "pdf"], doc: ["Word document"], docx: ["Word document"], ppt: ["PowerPoint"], pptx: ["PowerPoint"], xls: ["Excel sheet"], xlsx: ["Excel sheet"],
    odt: ["Document"], odp: ["Presentation"], ods: ["Spreadsheet"], rtf: ["Document"], txt: ["Text file"], md: ["Text file"], csv: ["CSV file"], zip: ["ZIP file"],
    png: ["Image", "image"], jpg: ["Image", "image"], jpeg: ["Image", "image"], gif: ["Image", "image"], webp: ["Image", "image"],
    mp3: ["Audio", "audio"], m4a: ["Audio", "audio"], wav: ["Audio", "audio"], ogg: ["Audio", "audio"],
  };
  const VIDEO = /^(mp4|mov|m4v|avi|mkv|webm|wmv|flv|3gp|mpeg|mpg)$/;
  const ext = (name) => (String(name).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1] || "";
  const ACCEPT = Object.keys(KINDS).map((e) => "." + e).join(",");
  const size = (n) => (n >= 1024 * 1024 ? (n / 1024 / 1024).toFixed(1).replace(/\.0$/, "") + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " bytes");
  // can this file be uploaded? "" = yes, otherwise why not
  function check(file) {
    if (!file) return "Choose a file.";
    const e = ext(file.name);
    if (/^video\//.test(file.type || "") || VIDEO.test(e)) return "Videos can’t be uploaded yet. For now: documents, PDFs, images and audio.";
    if (!KINDS[e]) return `“.${e || "?"}” files can’t be uploaded. You can upload documents, PDFs, images and audio.`;
    if (file.size > MAX) return `That file is ${size(file.size)}: the most is 25 MB.`;
    if (!file.size) return "That file is empty.";
    return "";
  }
  let dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      if (!window.indexedDB) return rej(new Error("no IndexedDB"));
      const q = indexedDB.open(DB_NAME, 1);
      q.onupgradeneeded = () => q.result.objectStoreNames.contains(STORE) || q.result.createObjectStore(STORE, { keyPath: "id" });
      q.onsuccess = () => res(q.result);
      q.onerror = () => rej(q.error);
    }).catch((e) => {
      dbP = null;
      throw e;
    });
    return dbP;
  }
  const tx = (mode, fn) =>
    db().then((d) => new Promise((res, rej) => {
      const t = d.transaction(STORE, mode),
        r = fn(t.objectStore(STORE));
      t.oncomplete = () => res(r && r.result);
      t.onerror = t.onabort = () => rej(t.error);
    }));
  // keep a file: returns what the resource remembers about it
  async function put(file) {
    const why = check(file);
    if (why) throw new Error(why);
    const meta = { id: "f" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), name: String(file.name).slice(0, 160), size: file.size, type: file.type || "", ext: ext(file.name) };
    await tx("readwrite", (s) => s.put({ ...meta, blob: file, at: Date.now() }));
    return meta;
  }
  const get = (id) => tx("readonly", (s) => s.get(id)).then((r) => (r ? r.blob : null)).catch(() => null);
  const del = (id) => tx("readwrite", (s) => s.delete(id)).catch(() => {});
  const what = (meta) => (KINDS[(meta && meta.ext) || ""] || ["File"])[0];
  const opens = (meta) => (KINDS[(meta && meta.ext) || ""] || [])[1] || ""; // "image" | "pdf" | "audio" | ""
  return { MAX, ACCEPT, check, put, get, del, size, what, opens, ext };
})();
