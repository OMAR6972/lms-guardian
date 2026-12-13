// Runs on the course pages of Moodle. Read-only: compact layout, phone fixes, "not submitted + time left" badges, download-subject zip.
(function () {
  "use strict";
  const pad = (n) => String(n).padStart(2, "0");
  // time left -> "2d 5h left" / "3h 20m left" / "overdue 1d 2h"
  function timeLeft(due, now) {
    let s = Math.round(due - now), late = s < 0; s = Math.abs(s);
    const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
    const txt = d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${Math.max(m, 1)}m`;
    return { late, txt: late ? `overdue ${txt}` : `${txt} left`, urgent: !late && s < 86400 };
  }
  function cmidOf(url) { const m = /[?&]id=(\d+)/.exec(url || ""); return m ? m[1] : null; }
  function safeName(s) { return String(s || "file").replace(/[\\/:*?"<>|\u0000-\u001f]+/g, "_").replace(/\s+/g, " ").trim().slice(0, 120) || "file"; }
  function nameFromDisposition(h) {
    if (!h) return null;
    let m = /filename\*=UTF-8''([^;]+)/i.exec(h); if (m) { try { return decodeURIComponent(m[1]); } catch (e) {} }
    m = /filename="?([^";]+)"?/i.exec(h); return m ? m[1] : null;
  }
  // An assignment's own page (HTML text) -> {done, left, due} read from the "Submission status" table, or null if there is none.
  function rowVal(doc, label) {
    for (const th of doc.querySelectorAll("th")) {
      if (th.textContent.trim().toLowerCase() === label) { const td = th.nextElementSibling; if (td) return td.textContent.replace(/\s+/g, " ").trim(); }
    }
    return null;
  }
  function assignInfo(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const st = rowVal(doc, "submission status"); if (st == null) return null;
    const done = /submitted for grading|^submitted/i.test(st) && !/not submitted|no attempt|draft/i.test(st);
    return { done, left: rowVal(doc, "time remaining"), due: rowVal(doc, "due date") };
  }
  // {late, txt} for a not-submitted assignment, or null when there is nothing to show
  function assignText(info) {
    if (!info || info.done || (!info.left && !info.due)) return null;
    const late = /overdue|late/i.test(info.left || "");
    const left = info.left ? info.left.replace(/\s*remaining\s*$/i, "") : ""; // Moodle says "3 days 7 hours remaining"
    return { late, txt: info.left ? (late ? info.left.replace(/^assignment is /i, "").replace(/by:\s*/i, "by ") : left + " left") : "due " + info.due };
  }
  // Folder files keep their sub-folders: ".../mod_folder/content/0/Week 1/Lab/x.pdf" -> "Week 1/Lab/"
  function folderSubPath(u) {
    try { const m = /\/mod_folder\/content\/\d+\/(.+)\/[^/]+$/.exec(new URL(u).pathname); return m ? m[1].split("/").map((x) => safeName(decodeURIComponent(x))).join("/") + "/" : ""; } catch (e) { return ""; }
  }
  // Where a file goes inside the zip. mode: "all" (whole subject), "section" (one section), "folder" (one folder).
  // Moodle folders keep their own name and inner layout and sit at the top of a subject zip (not inside their section);
  // loose files go in a folder per section; an assignment's attached files go in a folder named after the assignment.
  function zipPath(mode, it, f) {
    const file = (f.sub || "") + safeName(f.name);
    if (mode === "folder") return file;
    if (it.kind === "folder") return it.name + "/" + file;
    const inSec = it.kind === "assign" ? it.name + "/" + file : file;
    return mode === "all" ? it.sec + "/" + inSec : inSec;
  }
  function nameFromUrl(u) { try { const p = new URL(u).pathname.split("/").filter(Boolean); return decodeURIComponent(p[p.length - 1] || "file"); } catch (e) { return "file"; } }
  // Features people can switch off in Settings (all on unless switched off). Saved as chrome.storage "lmsFeatures": {key: false}.
  const FEATURES = [
    ["zipAll", "“Download all files” button on a subject"],
    ["zipSection", "Download button on each section (e.g. only Tutorials)"],
    ["zipPick", "“Pick sections” button (tick several sections, download them as one zip)"],
    ["zipFolder", "Download button on each folder"],
    ["badges", "“Not submitted · time left” badges on assignments"],
    ["strip", "“Still not submitted” bar at the top of a subject"],
    ["phone", "Phone layout fixes"],
  ];
  // Layout levels, least to most compact. Default (nothing saved yet) is "compact".
  const LAYOUTS = [["normal", "Normal (Moodle's own)"], ["cozy", "Less compact"], ["compact", "Compact"], ["tight", "Extra compact"]];
  const DEFAULT_LAYOUT = "compact";
  const layoutOf = (v) => (LAYOUTS.some(([k]) => k === v) ? v : DEFAULT_LAYOUT);
  const offList = (f) => FEATURES.map(([k]) => k).filter((k) => f && f[k] === false);
  if (typeof module !== "undefined") { module.exports = { timeLeft, cmidOf, safeName, nameFromDisposition, nameFromUrl, folderSubPath, zipPath, assignText, FEATURES, LAYOUTS, DEFAULT_LAYOUT, layoutOf, offList }; }
  if (typeof window !== "undefined") window.LMSG_TOOLS = { timeLeft, cmidOf, safeName, assignInfo, assignText, FEATURES, LAYOUTS, DEFAULT_LAYOUT, layoutOf };
  if (typeof document === "undefined" || typeof chrome === "undefined" || !chrome.storage) return;
  if (window.top !== window) return;

  // ---------- Layout (compact + phone) ----------
  const PH = "html:not([data-lmsg-off~=phone])";
  const C = "html:is([data-lmsg-layout=compact],[data-lmsg-layout=tight])", T = "html[data-lmsg-layout=tight]", Z = "html[data-lmsg-layout=cozy]";
  const CSS = `
  @media (max-width:767px){
    ${PH} body.limitedwidth #page.drawers .main-inner, ${PH} #page-content{padding-left:8px!important;padding-right:8px!important}
    ${PH} .generaltable{display:block;overflow-x:auto;-webkit-overflow-scrolling:touch}
    ${PH} .generaltable th,${PH} .generaltable td{white-space:normal!important;word-break:break-word}
    ${PH} .drawer-toggler .btn,${PH} .drawer-toggler button{width:38px!important;height:38px!important;padding:6px!important;opacity:.9}
    ${PH} .btn-footer-popover{transform:scale(.8);transform-origin:bottom right;bottom:8px!important;right:8px!important}
    ${PH} form[action*="removesubmission"] .btn,${PH} .singlebutton form .btn{margin-top:14px!important}
    ${PH} #lmsg-bell{bottom:72px!important}
  }
  /* Less compact: a little tighter than Moodle */
  ${Z} li.activity{padding-top:4px!important;padding-bottom:4px!important}
  ${Z} li.activity .activity-item{padding:.5rem .75rem!important}
  ${Z} li.activity .activityiconcontainer{width:36px!important;height:36px!important}
  ${Z} .course-section{margin-bottom:.9rem!important}
  ${Z} .course-section-header,${Z} .section-item{padding-top:.5rem!important;padding-bottom:.5rem!important}
  /* Compact (default) and Extra compact */
  ${C} li.activity{padding-top:2px!important;padding-bottom:2px!important;margin-top:0!important;margin-bottom:0!important}
  ${C} li.activity .activity-item{padding:.25rem .5rem!important}
  ${C} li.activity .activityiconcontainer{width:28px!important;height:28px!important;margin-right:.5rem!important;padding:3px!important}
  ${C} li.activity .activity-header,${C} li.activity .activity-description,${C} li.activity .description{margin-top:0!important;margin-bottom:0!important;padding-top:0!important;padding-bottom:0!important}
  ${C} .course-section{margin-bottom:.4rem!important;padding-bottom:0!important}
  ${C} .course-section-header,${C} .section-item{padding-top:.25rem!important;padding-bottom:.25rem!important}
  ${C} .section .content,${C} ul.section{margin-top:0!important;margin-bottom:0!important}
  ${C} #page-header{margin-bottom:.4rem!important}
  ${C} .page-header-headings h1{font-size:1.4rem!important}
  /* Extra compact only */
  ${T} li.activity{padding-top:0!important;padding-bottom:0!important}
  ${T} li.activity .activity-item{padding:.1rem .4rem!important;border-radius:4px!important}
  ${T} li.activity .activityiconcontainer{width:20px!important;height:20px!important;min-width:20px!important;margin-right:.35rem!important;padding:2px!important;border-radius:4px!important}
  ${T} li.activity .activityiconcontainer img,${T} li.activity .activityiconcontainer .icon{width:14px!important;height:14px!important}
  ${T} li.activity .activityname,${T} li.activity .instancename,${T} li.activity .aalink{font-size:.9rem!important;line-height:1.25!important}
  ${T} li.activity .activity-description,${T} li.activity .description,${T} li.activity .contentafterlink{font-size:.8rem!important;line-height:1.25!important;display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden!important}
  ${T} li.activity .activity-information,${T} li.activity .activity-dates,${T} li.activity .completion-info,${T} li.activity [data-region=activity-information]{font-size:.75rem!important;margin:0!important;padding:0!important}
  ${T} li.activity .badge,${T} li.activity .btn.btn-sm,${T} li.activity .completion-dropdown .btn{padding:0 .35rem!important;font-size:.72rem!important;line-height:1.3!important}
  ${T} .course-section{margin-bottom:.15rem!important}
  ${T} .course-section-header,${T} .section-item{padding-top:.1rem!important;padding-bottom:.1rem!important}
  ${T} .sectionname,${T} .course-section-header h3{font-size:1.02rem!important;margin:0!important}
  ${T} .summarytext,${T} .section-summary{font-size:.82rem!important;margin:0!important}
  ${T} #page-header{margin-bottom:.15rem!important;padding-top:.25rem!important}
  ${T} .page-header-headings h1{font-size:1.15rem!important}
  ${T} #region-main,${T} #page.drawers .main-inner{padding-top:.4rem!important;padding-bottom:.4rem!important}
  ${T} .secondary-navigation{margin-bottom:.2rem!important}
  ${T} .secondary-navigation .nav-link{padding-top:.3rem!important;padding-bottom:.3rem!important}
  /* switched-off features */
  html[data-lmsg-off~=zipAll] #lmsg-zip,html[data-lmsg-off~=zipSection] .lmsg-dl-sec,html[data-lmsg-off~=zipPick] #lmsg-pickbtn,html[data-lmsg-off~=zipPick] #lmsg-pickbar,html[data-lmsg-off~=zipPick] .lmsg-pick,html[data-lmsg-off~=zipFolder] .lmsg-dl-fold,
  html[data-lmsg-off~=badges] .lmsg-badge,html[data-lmsg-off~=strip] #lmsg-strip{display:none!important}
  .lmsg-badge{display:inline-block;margin:2px 0 2px 8px;padding:1px 8px;border-radius:10px;font:600 12px/18px system-ui,sans-serif;background:#fff3cd;color:#664d03;border:1px solid #e6c65c;white-space:nowrap}
  .lmsg-badge.urgent{background:#ffe0e0;color:#8a1c1c;border-color:#e08a8a}
  .lmsg-badge.late{background:#8a1c1c;color:#fff;border-color:#8a1c1c}
  #lmsg-strip{margin:8px 0;padding:8px 12px;border-radius:8px;background:#fff8e1;border:1px solid #e6c65c;color:#4a3b00;font:14px system-ui,sans-serif}
  #lmsg-strip b{font-weight:700}#lmsg-strip a{color:inherit;text-decoration:underline}
  #lmsg-zip{margin:6px 0;padding:6px 12px;border-radius:6px;border:1px solid #2f80d6;background:#2f80d6;color:#fff;font:600 14px system-ui,sans-serif;cursor:pointer}
  .lmsg-dl{text-shadow:none;letter-spacing:normal;text-transform:none;margin:2px 0 2px 8px;padding:1px 9px;border-radius:6px;border:1px solid #2f80d6;background:transparent;color:#2f80d6;font:600 12px/20px system-ui,sans-serif;cursor:pointer;white-space:nowrap;vertical-align:middle}
  .lmsg-dl:hover{background:#2f80d6;color:#fff}
  #lmsg-pickbtn{margin:6px 0 6px 8px;padding:6px 12px;border-radius:6px;border:1px solid #2f80d6;background:transparent;color:#2f80d6;font:600 14px system-ui,sans-serif;cursor:pointer}
  #lmsg-pickbtn:hover{background:#2f80d6;color:#fff}
  .lmsg-pick{display:none;position:relative;z-index:50;width:24px;height:24px;min-width:24px;padding:0;margin:0 10px 0 0;vertical-align:middle;border:2px solid #2f80d6;border-radius:6px;background:rgba(255,255,255,.15);cursor:pointer;flex:none}
  .lmsg-pick[aria-checked=true]{background:#2f80d6}
  .lmsg-pick[aria-checked=true]:after{content:"";position:absolute;left:6px;top:1px;width:6px;height:12px;border:solid #fff;border-width:0 3px 3px 0;transform:rotate(45deg)}
  html.lmsg-picking .lmsg-pick{display:inline-block}
  html.lmsg-picking .lmsg-sec-on{outline:2px solid #2f80d6;outline-offset:2px;border-radius:6px}
  #lmsg-pickbar{display:none;position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483000;gap:8px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 24px);padding:10px 14px;border-radius:12px;background:#1f2226;color:#f4f3ee;box-shadow:0 6px 24px rgba(0,0,0,.35);font:600 14px system-ui,sans-serif}
  html.lmsg-picking #lmsg-pickbar{display:flex}
  #lmsg-pickbar button{padding:6px 12px;border-radius:8px;border:1px solid #f4f3ee;background:transparent;color:#f4f3ee;font:600 13px system-ui,sans-serif;cursor:pointer}
  #lmsg-pickbar button.go{background:#f4f3ee;color:#1f2226}
  #lmsg-pickbar button[disabled]{opacity:.5;cursor:not-allowed}
  #lmsg-zip[disabled],.lmsg-dl[disabled]{opacity:.7;cursor:progress}`;
  const st = document.createElement("style"); st.id = "lmsg-tools-css"; st.textContent = CSS;
  (document.head || document.documentElement).appendChild(st);
  const setLayout = (v) => { const l = layoutOf(v); if (l !== "normal") document.documentElement.dataset.lmsgLayout = l; else delete document.documentElement.dataset.lmsgLayout; };
  let feats = {};
  const on = (k) => feats[k] !== false;
  const setFeatures = (f) => {
    feats = f || {};
    const off = offList(feats);
    if (off.length) document.documentElement.dataset.lmsgOff = off.join(" "); else delete document.documentElement.dataset.lmsgOff;
    if (typeof startBadges === "function" && (on("badges") || on("strip"))) startBadges(); // switched back on: load them now
  };
  let startBadges = null;
  chrome.storage.local.get(["lmsLayout", "lmsFeatures"], (v) => { setLayout(v.lmsLayout); setFeatures(v.lmsFeatures); ready(); });
  chrome.storage.onChanged.addListener((c) => { if (c.lmsLayout) setLayout(c.lmsLayout.newValue); if (c.lmsFeatures) setFeatures(c.lmsFeatures.newValue); });
  setLayout(undefined); // compact straight away, before the saved choice is read
  function ready() {

  // ---------- Course page only ----------
  const cm = /\bcourse-(\d+)\b/.exec(document.body.className) || /[?&]id=(\d+)/.exec(location.search);
  if (!/\/course\/view\.php/.test(location.pathname) || !cm) return;
  const courseId = Number(cm[1]);

  function sesskey() {
    const a = document.querySelector('a[href*="logout.php?sesskey="]');
    if (a) { const m = /sesskey=([A-Za-z0-9]+)/.exec(a.href); if (m) return m[1]; }
    for (const s of document.scripts) { const m = /"sesskey":"([A-Za-z0-9]+)"/.exec(s.textContent || ""); if (m) return m[1]; }
    return null;
  }
  async function loadEvents() {
    const key = sesskey(); if (!key) throw new Error("no sesskey");
    const method = "core_calendar_get_action_events_by_course";
    let last;
    for (let i = 0; i < 3; i++) { // the LMS is sometimes slow: wait up to 15 s, try 3 times
      const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 15000);
      try {
        const now = Math.floor(Date.now() / 1000);
        const r = await fetch(`/lib/ajax/service.php?sesskey=${key}&info=${method}`, {
          method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, signal: ac.signal,
          body: JSON.stringify([{ index: 0, methodname: method, args: { courseid: courseId, timesortfrom: now - 60 * 86400, limitnum: 100 } }]),
        });
        const j = await r.json();
        if (!j[0] || j[0].error) throw new Error("Moodle refused the deadlines request");
        return j[0].data.events || [];
      } catch (e) { last = e; await new Promise((ok) => setTimeout(ok, 2000 * (i + 1))); } finally { clearTimeout(timer); }
    }
    throw last;
  }
  function strip(node) {
    let el = document.getElementById("lmsg-strip");
    if (!el) { el = document.createElement("div"); el.id = "lmsg-strip"; (document.querySelector("#region-main, [role=main]") || document.body).prepend(el); }
    el.replaceChildren(...[].concat(node));
    return el;
  }
  // Backup method: open each assignment's own page (read-only GET) and read "Submission status" and "Time remaining".
  async function pageFallback() {
    const cards = [...document.querySelectorAll("li.activity.modtype_assign")];
    if (!cards.length) return true; // nothing to check on this page
    const todo = []; let ok = 0, i = 0;
    const work = async () => {
      while (i < cards.length) {
        const li = cards[i++], a = li.querySelector("a.aalink, a[href*='/mod/assign/']"); if (!a) continue;
        try {
          const r = await fetch(a.href, { credentials: "same-origin" }); if (!r.ok) continue;
          const info = assignInfo(await r.text()); if (!info) continue;
          ok++;
          const t = assignText(info); if (!t) continue;
          const late = t.late, txt = t.txt;
          if (!li.querySelector(".lmsg-badge")) {
            const b = document.createElement("span"); b.className = "lmsg-badge" + (late ? " late" : "");
            b.textContent = "Not submitted · " + txt;
            const anchor = li.querySelector(".activityname, .instancename, a.aalink") || li;
            (anchor.parentNode || li).insertBefore(b, anchor.nextSibling);
          }
          todo.push({ name: (a.textContent || "").trim(), url: a.href, txt, late });
        } catch (e) { /* skip this one */ }
      }
    };
    await Promise.all([work(), work(), work()]);
    if (!ok) return false; // could not read any page: show the "couldn't load" message
    if (todo.length) {
      const parts = ["⏰ Still not submitted: "];
      todo.slice(0, 5).forEach((x, k) => { if (k) parts.push(" · "); const el = document.createElement("a"); el.href = x.url; el.textContent = x.name; parts.push(el, ` — ${x.txt}`); });
      strip(parts);
    }
    return true;
  }
  async function badges() {
    let ev;
    try { ev = await loadEvents(); } catch (e) {
      // The LMS data endpoint is down or slow: read each assignment page instead (same pages you can open yourself).
      try { if (await pageFallback()) return; } catch (e2) { /* fall through to the message */ }
      const b = document.createElement("button"); b.textContent = "Try again"; b.style.cssText = "margin-left:8px;cursor:pointer";
      b.onclick = () => { strip("Loading deadlines…"); badges(); };
      strip(["⏰ Couldn't load your deadlines: the LMS didn't answer (it may be slow or busy right now).", b]); return;
    }
    const now = Date.now() / 1000, todo = [];
    for (const e of ev) {
      if (e.modulename !== "assign" && e.modulename !== "quiz") continue;
      const id = cmidOf(e.url || (e.action && e.action.url));
      const due = e.timesort; if (!id || !due) continue;
      const t = timeLeft(due, now);
      const li = document.getElementById("module-" + id) || document.querySelector(`li.activity[data-id="${id}"]`);
      if (li && !li.querySelector(".lmsg-badge")) {
        const b = document.createElement("span");
        b.className = "lmsg-badge" + (t.late ? " late" : t.urgent ? " urgent" : "");
        b.textContent = `Not submitted · ${t.txt}`;
        const anchor = li.querySelector(".activityname, .instancename, a.aalink") || li;
        (anchor.parentNode || li).insertBefore(b, anchor.nextSibling);
      }
      todo.push({ name: e.name, url: e.url, due, t });
    }
    if (!todo.length) { const old = document.getElementById("lmsg-strip"); if (old) old.remove(); return; }
    todo.sort((a, b) => a.due - b.due);
    const parts = ["⏰ Still not submitted: "];
    todo.slice(0, 5).forEach((x, i) => { if (i) parts.push(" · "); const a = document.createElement("a"); a.href = x.url; a.textContent = x.name; parts.push(a, ` — ${x.t.txt}`); });
    strip(parts);
  }

  // ---------- Download whole subject ----------
  async function fetchFile(url) {
    const r = await fetch(url, { credentials: "same-origin" }); if (!r.ok) throw new Error(r.status);
    const ct = r.headers.get("content-type") || "";
    if (/text\/html/.test(ct)) { // resource page that embeds the file
      const doc = new DOMParser().parseFromString(await r.text(), "text/html");
      const el = doc.querySelector('a[href*="pluginfile.php"], object[data*="pluginfile.php"], iframe[src*="pluginfile.php"], embed[src*="pluginfile.php"]');
      const u = el && (el.getAttribute("href") || el.getAttribute("data") || el.getAttribute("src"));
      if (!u) return [];
      const abs = new URL(u, r.url).href;
      return [await oneFile(abs)];
    }
    return [{ name: nameFromDisposition(r.headers.get("content-disposition")) || nameFromUrl(r.url), blob: await r.blob() }];
  }
  async function oneFile(u) {
    const r = await fetch(u, { credentials: "same-origin" }); if (!r.ok) throw new Error(r.status);
    return { name: nameFromDisposition(r.headers.get("content-disposition")) || nameFromUrl(r.url), blob: await r.blob() };
  }
  async function folderFiles(url) {
    const r = await fetch(url, { credentials: "same-origin" }); if (!r.ok) return [];
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    const links = [...new Set([...doc.querySelectorAll('a[href*="pluginfile.php"]')].map((a) => new URL(a.getAttribute("href"), r.url).href))];
    const out = []; for (const l of links) { try { const f = await oneFile(l); f.sub = folderSubPath(l); out.push(f); } catch (e) {} } return out;
  }
  // Files the teacher attached to an assignment (its description and "additional files"), not your own submission or feedback.
  async function assignFiles(url) {
    const r = await fetch(url, { credentials: "same-origin" }); if (!r.ok) return [];
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    const links = [...new Set([...doc.querySelectorAll('a[href*="pluginfile.php"], img[src*="pluginfile.php"]')]
      .map((a) => new URL(a.getAttribute("href") || a.getAttribute("src"), r.url).href)
      .filter((u) => /\/mod_assign\/(introattachment|intro)\//.test(u)))];
    const out = []; for (const l of links) { try { out.push(await oneFile(l)); } catch (e) {} } return out;
  }
  // Files under `root` (the whole page, one section, or one folder's card) -> [{url, folder, sec}]
  function collect(root) {
    const list = root.matches && root.matches("li.activity") ? [root] : [...root.querySelectorAll("li.activity.modtype_resource, li.activity.modtype_folder, li.activity.modtype_assign")];
    return list.map((li) => {
      const a = li.querySelector("a.aalink, a[href*='/mod/']"); if (!a) return null;
      const kind = li.classList.contains("modtype_folder") ? "folder" : li.classList.contains("modtype_assign") ? "assign" : "resource";
      return { url: a.href, kind, name: activityName(li, a), sec: sectionName(li.closest("li.section, .course-section")) };
    }).filter(Boolean);
  }
  function activityName(li, a) { // the visible name, without Moodle's hidden " Folder" / " Assignment" label
    const el = (li.querySelector(".instancename, .activityname") || a).cloneNode(true);
    el.querySelectorAll(".accesshide, .sr-only, .lmsg-dl, .lmsg-badge").forEach((x) => x.remove());
    return safeName(el.textContent);
  }
  function sectionName(sec) {
    const h = sec && sec.querySelector(".sectionname, .course-section-header h3, h3");
    const txt = h ? [...h.childNodes].filter((n) => !(n.classList && n.classList.contains("lmsg-dl"))).map((n) => n.textContent).join("") : "";
    return safeName((sec && sec.getAttribute("data-sectionname")) || txt || "Section");
  }
  const subject = () => safeName((document.querySelector(".page-header-headings h1, h1") || {}).textContent || "subject");
  // Download `items` into one zip, laid out by zipPath (mode "all", "section" or "folder").
  async function zipItems(btn, items, zipName, label, mode) {
    if (typeof JSZip === "undefined") { btn.textContent = "Zip library missing"; return; }
    if (btn.disabled) return;
    if (!items.length) { btn.textContent = "No files found"; setTimeout(() => { btn.textContent = label; }, 2500); return; }
    const zip = new JSZip(), used = new Set();
    btn.disabled = true; let n = 0, fail = 0, count = 0;
    for (const it of items) {
      btn.textContent = `Downloading ${++n}/${items.length}…`;
      try {
        const files = it.kind === "folder" ? await folderFiles(it.url) : it.kind === "assign" ? await assignFiles(it.url) : await fetchFile(it.url);
        for (const f of files) {
          const want = zipPath(mode, it, f), cut = want.lastIndexOf("/") + 1;
          let p = want, k = 1;
          while (used.has(p)) p = want.slice(0, cut) + (k++) + "_" + want.slice(cut);
          used.add(p); zip.file(p, f.blob); count++;
        }
      } catch (e) { fail++; }
    }
    if (!count) { btn.disabled = false; btn.textContent = fail ? "Couldn't download — try again" : "No files found"; setTimeout(() => { if (!btn.disabled) btn.textContent = label; }, 4000); return; }
    btn.textContent = "Packing zip…";
    const blob = await zip.generateAsync({ type: "blob" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = zipName + ".zip";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    btn.disabled = false; btn.textContent = fail ? `Done (${fail} failed) — download again` : label;
  }
  function makeBtn(cls, label, onclick) {
    const b = document.createElement("button"); b.type = "button"; b.className = cls; b.textContent = label;
    b._act = onclick; b.onclick = (e) => { e.preventDefault(); e.stopPropagation(); onclick(b); };
    return b;
  }
  function addZipButton() {
    if (document.getElementById("lmsg-zip")) return;
    const label = "⬇ Download all files (zip)";
    const b = makeBtn("", label, (btn) => zipItems(btn, collect(document), subject(), label, "all")); b.id = "lmsg-zip";
    const host = document.querySelector("#region-main, [role=main]") || document.body;
    host.insertBefore(b, host.firstChild);
  }
  // One button per section that has files (Lectures, Tutorials, ...), next to the section title.
  function addSectionButtons() {
    document.querySelectorAll("li.section, .course-section").forEach((sec) => {
      if (sec.querySelector(":scope .lmsg-dl-sec") || (sec.parentElement && sec.parentElement.closest("li.section, .course-section"))) return;
      const n = collect(sec).length; if (!n) return;
      const name = sectionName(sec), label = `⬇ Download this section (${n})`;
      const b = makeBtn("lmsg-dl lmsg-dl-sec", label, (btn) => zipItems(btn, collect(sec), subject() + " - " + name, label, "section"));
      b.title = `Download every file in “${name}” as one zip`;
      const title = sec.querySelector(".course-section-header .sectionname, .sectionname, .course-section-header h3, h3");
      if (title) title.appendChild(b); // inside the title, so it sits on the same line
      else sec.insertBefore(b, sec.firstChild);
    });
  }
  // One button on each folder, next to its name.
  function addFolderButtons() {
    document.querySelectorAll("li.activity.modtype_folder").forEach((li) => {
      if (li.querySelector(".lmsg-dl-fold")) return;
      const a = li.querySelector("a.aalink, a[href*='/mod/folder/']"); if (!a) return;
      const name = activityName(li, a), label = "⬇ Download folder";
      const b = makeBtn("lmsg-dl lmsg-dl-fold", label, (btn) => zipItems(btn, collect(li), subject() + " - " + name, label, "folder"));
      const anchor = li.querySelector(".activityname, .instancename, a.aalink") || a;
      (anchor.parentNode || li).insertBefore(b, anchor.nextSibling);
    });
  }
  // Pick several sections (tick boxes), then download them together as one zip (laid out like “Download all files”).
  const topSections = () => [...document.querySelectorAll("li.section, .course-section")].filter((sec) => !(sec.parentElement && sec.parentElement.closest("li.section, .course-section")) && collect(sec).length);
  function pickedSections() { return topSections().filter((sec) => { const c = sec.querySelector(":scope .lmsg-pick"); return c && c.getAttribute("aria-checked") === "true"; }); }
  function stopPicking() { document.documentElement.classList.remove("lmsg-picking"); document.querySelectorAll(".lmsg-sec-on").forEach((x) => x.classList.remove("lmsg-sec-on")); }
  function refreshPickBar() {
    const bar = document.getElementById("lmsg-pickbar"); if (!bar) return;
    const picked = pickedSections(), all = topSections();
    all.forEach((sec) => { const c = sec.querySelector(":scope .lmsg-pick"); sec.classList.toggle("lmsg-sec-on", !!(c && c.getAttribute("aria-checked") === "true")); });
    const files = picked.reduce((n, sec) => n + collect(sec).length, 0);
    const go = bar.querySelector(".go"); if (go.disabled && go.dataset.busy) return;
    bar.querySelector(".cnt").textContent = picked.length ? `${picked.length} section${picked.length > 1 ? "s" : ""} · ${files} item${files > 1 ? "s" : ""}` : "Tick the sections you want";
    go.disabled = !picked.length; go.textContent = "⬇ Download selected"; go.dataset.label = go.textContent;
  }
  // Our buttons sit inside Moodle's section titles, and the whole title row acts as one big "collapse" button (or has layers over it),
  // so a click on them also collapsed the section or got lost. Catch the click by position before the page sees it and run the button ourselves.
  const ownBtnAt = (e) => {
    // clicks on our own bar, panel or button, and on dialogs, are never hijacked (a section button may sit right behind them)
    if (e.target && e.target.closest && e.target.closest("#lmsg-pickbar, #lmsg-host, #lmsg-bell, #lmsg-frame, [role=dialog], .modal")) return null;
    const t = e.target && e.target.closest ? e.target.closest(".lmsg-pick, .lmsg-dl-sec") : null;
    const ok = (b) => b && (!b.classList.contains("lmsg-pick") || document.documentElement.classList.contains("lmsg-picking")) && !b.disabled;
    if (t) return ok(t) ? t : null;
    if (!e.clientX && !e.clientY) return null;
    return [...document.querySelectorAll(".lmsg-pick, .lmsg-dl-sec")].find((b) => { if (!ok(b)) return false; const r = b.getBoundingClientRect(); return r.width && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; }) || null;
  };
  ["pointerdown", "mousedown", "pointerup", "mouseup", "touchstart", "touchend", "dblclick", "click"].forEach((ev) => window.addEventListener(ev, (e) => {
    const b = ownBtnAt(e); if (!b) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (ev === "click" && b._act) b._act(b);
  }, true));
  function startPicking() {
    const all = topSections(); if (!all.length) return;
    all.forEach((sec) => {
      if (sec.querySelector(":scope .lmsg-pick")) return;
      const c = makeBtn("lmsg-pick", "", (b) => { b.setAttribute("aria-checked", b.getAttribute("aria-checked") === "true" ? "false" : "true"); refreshPickBar(); });
      c.title = "Include this section"; c.setAttribute("role", "checkbox"); c.setAttribute("aria-checked", "false");

      const title = sec.querySelector(".course-section-header .sectionname, .sectionname, .course-section-header h3, h3");
      if (title) title.insertBefore(c, title.firstChild); else sec.insertBefore(c, sec.firstChild);
    });
    let bar = document.getElementById("lmsg-pickbar");
    if (!bar) {
      bar = document.createElement("div"); bar.id = "lmsg-pickbar";
      const cnt = document.createElement("span"); cnt.className = "cnt";
      const setAll = (v) => () => { topSections().forEach((sec) => { const c = sec.querySelector(":scope .lmsg-pick"); if (c) c.setAttribute("aria-checked", v ? "true" : "false"); }); refreshPickBar(); };
      const go = makeBtn("go", "⬇ Download selected", async (btn) => {
        const picked = pickedSections(); if (!picked.length) return;
        const items = picked.flatMap((sec) => collect(sec)), names = picked.map((sec) => sectionName(sec));
        const zipName = subject() + " - " + (names.length <= 3 ? names.join(" + ") : names.length + " sections");
        btn.dataset.busy = "1"; const label = btn.textContent;
        await zipItems(btn, items, zipName.slice(0, 120), label, "all");
        delete btn.dataset.busy; refreshPickBar();
      });
      bar.append(cnt, makeBtn("", "Select all", setAll(true)), makeBtn("", "Clear", setAll(false)), go, makeBtn("", "✕ Done", () => stopPicking()));
      document.body.appendChild(bar);
    }
    document.documentElement.classList.add("lmsg-picking"); refreshPickBar();
  }
  function addPickButton() {
    if (document.getElementById("lmsg-pickbtn")) return;
    const z = document.getElementById("lmsg-zip"); if (!z) return;
    const b = makeBtn("", "☑ Pick sections…", () => { if (document.documentElement.classList.contains("lmsg-picking")) stopPicking(); else startPicking(); });
    b.id = "lmsg-pickbtn"; b.title = "Tick several sections and download them together as one zip";
    z.insertAdjacentElement("afterend", b);
  }
  addZipButton();
  addPickButton();
  addSectionButtons();
  addFolderButtons();
  let badgesStarted = false;
  startBadges = () => { if (badgesStarted) return; badgesStarted = true; badges(); };
  if (on("badges") || on("strip")) startBadges();
  } // ready()
})();
