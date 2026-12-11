// Standalone LMS Guardian, Moodle side: one floating button -> panel with Deadlines, Grades (Moodle marks), GPA calculator, Settings.
// Everything stays in this browser. No bot, no token, no account of ours. Read-only: it only reads pages you can already see.
(function () {
  "use strict";
  if (window.top !== window || typeof chrome === "undefined" || !chrome.storage) return;
  const st = {
    get: (k) => new Promise((r) => chrome.storage.local.get(k, (v) => r(v || {}))),
    set: (o) => new Promise((r) => chrome.storage.local.set(o, () => r())),
  };
  const THEMES = [["off", "Off (normal)"], ["dark", "Dark"], ["dim", "Dim (softer)"], ["cyberpunk", "Cyberpunk"], ["synthwave", "Synthwave"], ["matrix", "Matrix"], ["midnight", "Midnight"], ["auto", "Auto (follow my device)"]];
  const CSS = `:host{all:initial}
*{box-sizing:border-box}
.panel{pointer-events:auto;position:fixed;right:18px;bottom:148px;z-index:2147483646;width:min(430px,calc(100vw - 36px));height:min(640px,calc(100vh - 176px));background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.35);display:flex;flex-direction:column;overflow:hidden;font:14px system-ui,sans-serif;
--bg:#fff;--panel:#fff;--panel2:#eef5fc;--fg:#10243a;--mute:#5b7491;--line:#d5e3f3;--acc:#2f80d6;--acc-fg:#fff;--bad:#b3261e}
.panel.dark{--bg:#0d1824;--panel:#14263a;--panel2:#1b3149;--fg:#eaf3fc;--mute:#97aec6;--line:#25405c;--acc:#6db4f5;--acc-fg:#06223e;--bad:#ff9a92}
.panel[hidden]{display:none}
.hd{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--line)}
.hd b{flex:1}.hd button{border:0;background:none;color:var(--fg);font-size:18px;cursor:pointer}
.tabs{display:flex;gap:4px;padding:6px 8px;border-bottom:1px solid var(--line)}
.tabs button{flex:1;border:0;background:none;color:var(--fg);padding:6px 4px;border-radius:8px;font:inherit;cursor:pointer}
.tabs button[aria-pressed=true]{background:var(--acc);color:var(--acc-fg);font-weight:700}
.body{flex:1;overflow:auto;padding:10px 12px}
.card{border:1px solid var(--line);background:var(--panel2);border-radius:10px;padding:8px 10px;margin-bottom:8px}
.card a{color:var(--acc)}.mute{color:var(--mute);font-size:.84rem}
.late{color:var(--bad);font-weight:700}
select{font:inherit;color:var(--fg);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:5px}
label{display:block;margin:10px 0 4px;font-weight:600}
.feats{display:grid;gap:6px}
.tabs button.gear{flex:0 0 40px}
.subs{max-height:240px;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px 8px}
.flt{display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-bottom:6px}.flt select{flex:1 1 150px;min-width:0}
.bar{display:flex;justify-content:space-between;align-items:center;gap:8px;margin:2px 0 8px}
button#rf{font:inherit;font-size:.82rem;color:var(--fg);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:3px 8px;cursor:pointer}button#rf:disabled{opacity:.5;cursor:default}
.card.done{opacity:.6}.soon{color:#c77700;font-weight:600}.panel.dark .soon{color:#ffbf5a}
.gh{display:flex;justify-content:space-between;gap:8px;align-items:baseline;margin-bottom:4px}.gt{font-weight:700;color:var(--acc);white-space:nowrap}
.gr{display:flex;justify-content:space-between;gap:10px;padding:3px 0;border-top:1px dashed var(--line);font-size:.92rem}.gr span:last-child{white-space:nowrap;font-weight:600}
label.feat{display:flex;gap:8px;align-items:flex-start;margin:0;font-weight:400}
label.feat input{margin-top:3px}
.panel.cp{--bg:#050509;--panel:#0e0e16;--panel2:#1a1a26;--fg:#e9f7fa;--mute:#8a93a6;--line:#4a1638;--acc:#fcee0a;--acc-fg:#050509;--bad:#ff3b3b;border-color:#ff2e97;box-shadow:0 0 22px #ff2e9744}
.panel.cp .card{border-left:3px solid #ff2e97}.panel.cp .card a{color:#00f0ff}.panel.cp .hd b{color:#fcee0a;text-shadow:0 0 8px #fcee0a66}
.panel.cp label{color:#ff2e97}.panel.cp label.feat{color:var(--fg)}.panel.cp select:focus{outline:1px solid #ff2e97}`;
  const host = document.createElement("div"); host.id = "lmsg-host";
  // Covers the screen without catching clicks, so the Dark/Dim themes' colour flip can be undone on it (a zero-size box would not be)
  host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483646";
  const sh = host.attachShadow({ mode: "open" });
  const style = document.createElement("style"); style.textContent = CSS;
  const panel = document.createElement("div"); panel.className = "panel"; panel.hidden = true;
  panel.innerHTML = `<div class="hd"><b>🛡️ LMS Guardian</b><button data-x title="Close">✕</button></div>
<div class="tabs"><button data-t="due" aria-pressed="true">Deadlines</button><button data-t="grades" aria-pressed="false">Grades</button><button data-t="gpa" aria-pressed="false">GPA</button><button data-t="set" aria-pressed="false" title="Settings" class="gear">⚙</button></div><div class="body"></div>`;
  sh.append(style, panel);
  const body = panel.querySelector(".body");
  let tab = "due";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const safe = (u) => (/^https:\/\/lms\.eng\.asu\.edu\.eg\//.test(u || "") ? u : "");

  function sesskey() {
    const a = document.querySelector('a[href*="logout.php?sesskey="]');
    if (a) { const m = /sesskey=([A-Za-z0-9]+)/.exec(a.href); if (m) return m[1]; }
    for (const s of document.scripts) { const m = /"sesskey":"([A-Za-z0-9]+)"/.exec(s.textContent || ""); if (m) return m[1]; }
    return null;
  }
  const T = () => window.LMSG_TOOLS;
  const now = () => Date.now() / 1000;
  const txt = (el) => { if (!el) return ""; const c = el.cloneNode(true); c.querySelectorAll(".accesshide,.sr-only,.visually-hidden,.action-menu,.dropdown,script,style").forEach((x) => x.remove()); return c.textContent.replace(/\s+/g, " ").trim(); };
  const html = (s) => new DOMParser().parseFromString(s, "text/html");
  async function get(u, ms) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 25000);
    try { const r = await fetch(u, { credentials: "same-origin", signal: ac.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.text(); } finally { clearTimeout(t); }
  }
  // Runs fn over items, n at a time.
  async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const x = items[i++]; try { await fn(x); } catch (e) { /* skip */ } } })); }

  // ---------- Page readers (pure: a parsed page in, plain data out) ----------
  // "Sunday, 14 December 2025, 11:59 PM" -> unix seconds (or null)
  function moodleDate(s) {
    if (!s) return null;
    const c = String(s).replace(/^[^,\d]*,\s*/, "").replace(/,/g, " ").replace(/\s+/g, " ").trim();
    const t = Date.parse(c); return isNaN(t) ? null : Math.round(t / 1000);
  }
  // Courses from your profile page: [{id, name}]
  function readCourses(doc) {
    const m = new Map();
    doc.querySelectorAll('a[href*="course="], a[href*="/course/view.php?id="]').forEach((a) => {
      const h = a.getAttribute("href") || "", r = /[?&]course=(\d+)/.exec(h) || /course\/view\.php\?id=(\d+)/.exec(h), n = txt(a);
      if (r && n && r[1] !== "1" && !m.has(r[1])) m.set(r[1], n);
    });
    return [...m].map(([id, name]) => ({ id, name }));
  }
  // Assignments and quizzes on a course page: [{cmid, kind, name, url, due}]
  function readCourseActs(doc, base) {
    const out = [];
    doc.querySelectorAll("li.activity.modtype_assign, li.activity.modtype_quiz").forEach((li) => {
      const a = li.querySelector("a.aalink, .activityname a, .activityinstance a, a[href*='/mod/']"); if (!a) return;
      const url = new URL(a.getAttribute("href"), base).href, kind = li.classList.contains("modtype_quiz") ? "quiz" : "assign";
      let due = null;
      li.querySelectorAll('[data-region="activity-dates"] div, .activity-dates div').forEach((d) => {
        const m = /^(due|closes|closed|close)\s*:?\s*(.+)$/i.exec(txt(d)); if (m && due == null) due = moodleDate(m[2]);
      });
      const nameEl = li.querySelector(".instancename, .activityname") || a;
      out.push({ cmid: T().cmidOf(url), kind, name: txt(nameEl).replace(/\s+(Assignment|Quiz)$/i, ""), url, due });
    });
    return out;
  }
  // "1 day 4 hours remaining" -> +seconds, "Assignment is overdue by: 2 days 3 hours" -> -seconds, else null
  function remainingSecs(s) {
    if (!s) return null; const neg = /overdue|late/i.test(s); if (!neg && !/remaining/i.test(s)) return null;
    const U = { week: 604800, day: 86400, hour: 3600, min: 60, sec: 1 }; let n = 0, hit = false;
    String(s).replace(/(\d+)\s*(week|day|hour|min|sec)/gi, (_, v, u) => { n += +v * U[u.toLowerCase()]; hit = true; });
    return hit ? (neg ? -n : n) : null;
  }
  // An assignment page -> {done, due}
  function readAssign(doc) {
    const info = T().assignInfo(doc.documentElement.outerHTML); let due = info && info.due ? moodleDate(info.due) : null;
    if (due == null && info) { const r = remainingSecs(info.left); if (r != null) due = Math.round(now() + r); }
    if (due == null) doc.querySelectorAll('[data-region="activity-dates"] div').forEach((d) => { const m = /^due\s*:?\s*(.+)$/i.exec(txt(d)); if (m) due = moodleDate(m[1]); });
    return { done: info ? info.done : null, due };
  }
  // A quiz page -> {done, due}
  function readQuiz(doc) {
    let due = null;
    doc.querySelectorAll('[data-region="activity-dates"] div').forEach((d) => { const m = /^(closes|closed|close)\s*:?\s*(.+)$/i.exec(txt(d)); if (m && due == null) due = moodleDate(m[2]); });
    if (due == null) { const m = /This quiz (?:will close|closed) on ([^.]+(?:\.\d+)?[^.]*)\./i.exec(txt(doc.body)); if (m) due = moodleDate(m[1]); }
    const sum = doc.querySelector("table.quizattemptsummary, .quizattemptsummary");
    return { done: sum ? /finished|submitted/i.test(txt(sum)) : false, due };
  }
  // Grades overview -> [{id, name, total}]
  function readOverview(doc) {
    const out = [], seen = new Set();
    doc.querySelectorAll("table tr").forEach((tr) => {
      const a = tr.querySelector("a[href]"), cells = tr.querySelectorAll("td"); if (!a || cells.length < 2) return;
      const m = /[?&]id=(\d+)/.exec(a.getAttribute("href")); if (!m || seen.has(m[1])) return; seen.add(m[1]);
      out.push({ id: m[1], name: txt(a), total: txt(cells[cells.length - 1]) });
    });
    return out;
  }
  // One subject's grade report -> [{name, grade, max, pct, total}]
  function readUserReport(doc) {
    const out = [];
    doc.querySelectorAll("table.user-grade tr, table.generaltable tr").forEach((tr) => {
      const n = tr.querySelector(".column-itemname"), g = tr.querySelector("td.column-grade"); if (!n || !g) return;
      const name = txt(n), grade = txt(g), rg = txt(tr.querySelector("td.column-range")), pct = txt(tr.querySelector("td.column-percentage"));
      const mx = /[-–]\s*([\d.]+)\s*$/.exec(rg);
      if (name) out.push({ name: name.replace(/^Course total$/i, "Course total"), grade: grade || "-", max: mx ? mx[1] : "", pct: pct && pct !== "-" ? pct : "", total: /course total|category total/i.test(name) });
    });
    return out;
  }
  window.LMSG_SA_READ = { remainingSecs, moodleDate, readCourses, readCourseActs, readAssign, readQuiz, readOverview, readUserReport };

  // ---------- Deadlines: kept in memory and in this browser, refreshed in the background ----------
  const D = { items: [], at: 0, loading: null, note: "", err: "" };
  const DUE_TTL = 15 * 60, PAST = 45 * 86400;
  let flt = { course: "", kind: "", done: false, late: false };
  // Subjects to follow: all = every subject on your profile, picked = ids you follow (default: your 7 most recently opened)
  const SUB = { all: [], picked: null, at: 0, loading: null };
  const ready = st.get(["saDue2", "saDueFlt", "saGrades2", "saSubs"]).then((v) => {
    if (v.saSubs) { SUB.all = v.saSubs.all || []; SUB.picked = v.saSubs.picked || null; SUB.at = v.saSubs.at || 0; }
    if (v.saDue2) { D.items = v.saDue2.items || []; D.at = v.saDue2.at || 0; }
    if (v.saDueFlt) flt = { ...flt, ...v.saDueFlt };
    if (v.saGrades2) { G.list = v.saGrades2.list || []; G.at = v.saGrades2.at || 0; }
  });
  async function ajax(method, args, ms) {
    const key = sesskey(); if (!key) throw new Error("no sesskey");
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms || 10000);
    try {
      const r = await fetch(`/lib/ajax/service.php?sesskey=${key}&info=${method}`, { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, signal: ac.signal, body: JSON.stringify([{ index: 0, methodname: method, args }]) });
      const j = await r.json(); if (!j[0] || j[0].error) throw new Error("no data"); return j[0].data;
    } finally { clearTimeout(t); }
  }
  const pickedSet = () => new Set((SUB.picked || []).map(String));
  function saveSubs() { return st.set({ saSubs: { all: SUB.all, picked: SUB.picked, at: SUB.at } }); }
  // Every subject (profile with "View more" opened), refreshed daily. The first time, picks your 7 most recently opened ones.
  function loadSubs(force) {
    if (SUB.loading) return SUB.loading;
    if (!force && SUB.all.length && SUB.picked && now() - SUB.at < 86400) return Promise.resolve();
    SUB.loading = (async () => {
      const all = readCourses(html(await get("/user/profile.php?showallcourses=1")));
      if (!all.length) throw new Error("Couldn't find your subjects on your profile page.");
      all.sort((a, b) => b.id - a.id); SUB.all = all; SUB.at = now();
      if (!SUB.picked) {
        let recent = [];
        try { const d = await ajax("core_course_get_recent_courses", { limit: 7 }, 10000); recent = (Array.isArray(d) ? d : []).map((c) => String(c.id)); } catch (e) { /* data service not answering */ }
        recent = recent.filter((id) => all.some((c) => c.id === id));
        // Top up with your newest subjects when Moodle remembers fewer than 7
        for (const c of all) { if (recent.length >= 7) break; if (!recent.includes(c.id)) recent.push(c.id); }
        SUB.picked = recent.slice(0, 7);
      }
      await saveSubs();
    })().finally(() => { SUB.loading = null; });
    return SUB.loading;
  }
  async function actionEvents() {
    const key = sesskey(); if (!key) throw new Error("no sesskey");
    const method = "core_calendar_get_action_events_by_timesort";
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 12000);
    try {
      const r = await fetch(`/lib/ajax/service.php?sesskey=${key}&info=${method}`, {
        method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, signal: ac.signal,
        body: JSON.stringify([{ index: 0, methodname: method, args: { timesortfrom: Math.floor(now() - PAST), limitnum: 100, limittononsuspendedevents: true } }]),
      });
      const j = await r.json(); if (!j[0] || j[0].error) throw new Error("no data");
      return (j[0].data.events || []).filter((e) => e.timesort).map((e) => ({
        cmid: String(e.instance || e.id), kind: e.modulename === "quiz" ? "quiz" : e.modulename || "assign", name: e.name.replace(/\s+(is due|closes|opens)$/i, ""),
        course: e.course ? e.course.fullname || e.course.shortname : "", cid: e.course ? String(e.course.id) : "", url: e.url || (e.action && e.action.url) || "", due: e.timesort, done: false,
      }));
    } finally { clearTimeout(t); }
  }
  // Reads your courses' pages. Only opens an assignment or quiz when its date is recent or unknown.
  async function scrapeDue(onItem) {
    const pk = pickedSet(), courses = SUB.all.filter((c) => pk.has(c.id));
    if (!courses.length) throw new Error("No subjects picked. Choose them in ⚙ Settings.");
    const todo = [];
    await pool(courses, 4, async (c) => {
      for (const it of readCourseActs(html(await get("/course/view.php?id=" + c.id)), location.href)) {
        it.course = c.name; it.cid = c.id;
        if (it.due != null && it.due < now() - PAST) continue; // long gone: skip without opening it
        todo.push(it);
      }
    });
    await pool(todo, 6, async (it) => {
      const r = (it.kind === "quiz" ? readQuiz : readAssign)(html(await get(it.url)));
      if (r.due != null) it.due = r.due;
      it.done = r.done;
      if (it.due != null && it.due >= now() - PAST) onItem(it);
    });
  }
  function saveDue() { return st.set({ saDue2: { items: D.items, at: D.at } }); }
  function loadDue() {
    if (D.loading) return D.loading;
    D.err = ""; D.note = "Updating…";
    D.loading = (async () => {
      await loadSubs();
      const fresh = []; let viaAjax = false;
      try {
        const dead = (await st.get("saAjaxDead2")).saAjaxDead2 || 0;
        if (Date.now() > dead) { fresh.push(...await actionEvents()); viaAjax = true; }
      } catch (e) { st.set({ saAjaxDead2: Date.now() + 30 * 60 * 1000 }); }
      if (!viaAjax) {
        let n = 0;
        await scrapeDue((it) => {
          fresh.push(it); n++;
          // Show new finds as they arrive, merged over the last saved list
          const k = new Set(fresh.map((x) => x.url)); D.items = fresh.concat(D.items.filter((x) => !k.has(x.url)));
          D.note = `Updating… (${n} found so far)`; paintIfDue();
        });
      }
      D.items = fresh; D.at = now(); D.note = ""; await saveDue();
    })().catch((e) => { D.err = e.message || "Couldn't reach the LMS."; D.note = ""; }).finally(() => { D.loading = null; paintIfDue(); });
    paintIfDue();
    return D.loading;
  }
  const paintIfDue = () => { if (!panel.hidden && tab === "due") paintDue(); };
  const ICON = { assign: "📝", quiz: "❓" };
  function paintDue() {
    const pk = pickedSet(), mine = D.items.filter((x) => !x.cid || pk.has(String(x.cid)));
    const t0 = now(), courses = [...new Set(mine.map((x) => x.course).filter(Boolean))].sort();
    const shown = mine.filter((x) => x.due != null && (flt.late || x.due >= t0) && (flt.done || !x.done) && (!flt.course || x.course === flt.course) && (!flt.kind || x.kind === flt.kind)).sort((a, b) => a.due - b.due);
    const old = body.querySelector("#dlist"), scroll = old ? body.scrollTop : 0;
    body.innerHTML = `<div class="flt"><select id="fc"><option value="">All subjects</option>${courses.map((c) => `<option${c === flt.course ? " selected" : ""}>${esc(c)}</option>`).join("")}</select>
<select id="fk"><option value="">Assignments + quizzes</option><option value="assign"${flt.kind === "assign" ? " selected" : ""}>Assignments</option><option value="quiz"${flt.kind === "quiz" ? " selected" : ""}>Quizzes</option></select>
<label class="feat"><input type="checkbox" id="fd"${flt.done ? " checked" : ""}><span>Show submitted</span></label><label class="feat"><input type="checkbox" id="fl"${flt.late ? " checked" : ""}><span>Show overdue</span></label></div>
<div class="mute bar"><span>${D.loading ? esc(D.note || "Updating…") : D.err ? '<span class="late">' + esc(D.err) + "</span>" : D.at ? "Updated " + ago(D.at) : ""}</span><button id="rf"${D.loading ? " disabled" : ""}>↻ Refresh</button></div>
<div id="dlist">${shown.length ? shown.map((e) => {
      const tl = T().timeLeft(e.due, t0), u = safe(e.url);
      return `<div class="card${e.done ? " done" : ""}"><b>${ICON[e.kind] || "📌"} ${esc(e.name)}</b><div class="mute">${esc(e.course || "")}</div><div class="${tl.late ? "late" : tl.urgent ? "soon" : ""}">${e.done ? "✓ Submitted · " : ""}Due ${esc(new Date(e.due * 1000).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }))} · ${esc(tl.txt)}</div>${u ? `<a href="${esc(u)}">Open</a>` : ""}</div>`;
    }).join("") : D.loading && !D.items.length ? '<div class="mute">Reading your subjects… the first time takes a little while, after that it opens instantly.</div>' : '<div class="card">Nothing coming up. 🎉</div>'}</div>`;
    body.scrollTop = scroll;
    const setF = (k, v) => { flt[k] = v; st.set({ saDueFlt: flt }); paintDue(); };
    body.querySelector("#fc").onchange = (e) => setF("course", e.target.value);
    body.querySelector("#fk").onchange = (e) => setF("kind", e.target.value);
    body.querySelector("#fd").onchange = (e) => setF("done", e.target.checked);
    body.querySelector("#fl").onchange = (e) => setF("late", e.target.checked);
    body.querySelector("#rf").onclick = () => loadDue();
  }
  function ago(t) { const s = now() - t; return s < 90 ? "just now" : s < 3600 ? Math.round(s / 60) + " min ago" : s < 86400 ? Math.round(s / 3600) + " h ago" : new Date(t * 1000).toLocaleDateString(); }
  async function showDue() {
    await ready;
    if (!D.loading && now() - D.at > DUE_TTL) loadDue(); else paintDue();
  }

  // ---------- Grades (Moodle's own marks, per subject) ----------
  const G = { list: [], at: 0, loading: null, note: "", err: "", all: false };
  function loadGrades() {
    if (G.loading) return G.loading;
    G.err = ""; G.note = "Updating…";
    G.loading = (async () => {
      await loadSubs();
      const pk = pickedSet(), names = new Map(SUB.all.map((c) => [c.id, c.name]));
      let subs = [];
      try { subs = readOverview(html(await get("/grade/report/overview/index.php"))); } catch (e) { /* use the subject list */ }
      const tot = new Map(subs.map((s) => [s.id, s.total]));
      subs = [...pk].map((id) => ({ id, name: names.get(id) || id, total: tot.get(id) || "" }));
      if (!subs.length) throw new Error("No subjects picked. Choose them in ⚙ Settings.");
      const prev = new Map(G.list.map((s) => [s.id, s]));
      const list = subs.map((s) => ({ ...s, items: (prev.get(s.id) || {}).items || null }));
      G.list = list; let n = 0;
      await pool(list, 4, async (s) => {
        s.items = readUserReport(html(await get("/grade/report/user/index.php?id=" + s.id))); s.err = false;
        n++; G.note = `Updating… (${n}/${list.length} subjects)`; paintIfGrades();
      });
      list.forEach((s) => { if (s.items == null) { s.items = []; s.err = true; } });
      G.at = now(); G.note = ""; await st.set({ saGrades2: { list: G.list, at: G.at } });
    })().catch((e) => { G.err = e.message || "Couldn't reach the LMS."; G.note = ""; }).finally(() => { G.loading = null; paintIfGrades(); });
    paintIfGrades();
    return G.loading;
  }
  const paintIfGrades = () => { if (!panel.hidden && tab === "grades") paintGrades(); };
  function paintGrades() {
    const scroll = body.querySelector("#glist") ? body.scrollTop : 0;
    const marked = (i) => i.grade && i.grade !== "-" && !/^\s*$/.test(i.grade);
    body.innerHTML = `<div class="flt"><label class="feat"><input type="checkbox" id="ga"${G.all ? " checked" : ""}><span>Show items with no mark yet</span></label></div>
<div class="mute bar"><span>${G.loading ? esc(G.note || "Updating…") : G.err ? '<span class="late">' + esc(G.err) + "</span>" : G.at ? "Updated " + ago(G.at) : ""}</span><button id="rf"${G.loading ? " disabled" : ""}>↻ Refresh</button></div>
<div id="glist">${G.list.length ? G.list.filter((s) => pickedSet().has(String(s.id))).map((s) => {
      const items = (s.items || []).filter((i) => !i.total && (G.all || marked(i))), tot = (s.items || []).find((i) => /^course total$/i.test(i.name));
      const head = tot && marked(tot) ? tot.grade + (tot.max ? " / " + tot.max : "") : s.total && s.total !== "-" ? s.total : "";
      return `<div class="card"><div class="gh"><b>${esc(s.name)}</b>${head ? `<span class="gt">${esc(head)}</span>` : ""}</div>${s.items == null ? '<div class="mute">Loading…</div>' : items.length ? items.map((i) => `<div class="gr${marked(i) ? "" : " mute"}"><span>${esc(i.name)}</span><span>${esc(i.grade)}${i.max && marked(i) ? " / " + esc(i.max) : ""}</span></div>`).join("") : (s.err ? '<div class="mute">Couldn\'t read this subject\'s grades.</div>' : '<div class="mute">No marks yet.</div>')}<a href="/grade/report/user/index.php?id=${encodeURIComponent(s.id)}">Open on Moodle</a></div>`;
    }).join("") : G.loading ? '<div class="mute">Reading your marks…</div>' : '<div class="card">No subjects found.</div>'}</div>`;
    body.scrollTop = scroll;
    body.querySelector("#ga").onchange = (e) => { G.all = e.target.checked; paintGrades(); };
    body.querySelector("#rf").onclick = () => loadGrades();
  }
  async function showGrades() {
    await ready;
    if (!G.loading && now() - G.at > DUE_TTL) loadGrades(); else paintGrades();
  }
  async function showSet() {
    const v = await st.get(["lmsTheme", "lmsLayout", "lmsFeatures"]), tools = T(), lay = tools.layoutOf(v.lmsLayout), f = { ...(v.lmsFeatures || {}) };
    body.innerHTML = `<label>Subjects for Deadlines and Grades</label><div id="subs" class="feats subs"><div class="mute">Loading your subjects…</div></div>
<label>Moodle theme</label><select id="th">${THEMES.map(([k, n]) => `<option value="${k}"${k === (v.lmsTheme || "off") ? " selected" : ""}>${n}</option>`).join("")}</select>
<label>Moodle layout</label><select id="ly">${tools.LAYOUTS.map(([k, n]) => `<option value="${k}"${k === lay ? " selected" : ""}>${n}</option>`).join("")}</select>
<label>Features (turn on or off)</label><div class="feats">${tools.FEATURES.map(([k, n]) => `<label class="feat"><input type="checkbox" data-k="${k}"${f[k] === false ? "" : " checked"}><span>${esc(n)}</span></label>`).join("")}</div>
<div class="card mute" style="margin-top:14px">This add-on reads pages you can already see and saves your choices in this browser only. It never sends anything anywhere and never changes or submits anything on Moodle or the SIS.</div>`;
    body.querySelector("#th").onchange = (e) => { st.set({ lmsTheme: e.target.value }); paintTheme(e.target.value); };
    body.querySelector("#ly").onchange = (e) => st.set({ lmsLayout: e.target.value });
    body.querySelectorAll(".feats input[data-k]").forEach((i) => i.onchange = () => { f[i.dataset.k] = i.checked; st.set({ lmsFeatures: f }); });
    const box = body.querySelector("#subs");
    try { await ready; await loadSubs(); } catch (e) { box.innerHTML = `<div class="late">${esc(e.message || "Couldn't load your subjects.")}</div>`; return; }
    if (tab !== "set" || !body.contains(box)) return;
    const pk = pickedSet(), list = SUB.all.slice().sort((x, y) => (pk.has(y.id) - pk.has(x.id)) || (y.id - x.id));
    box.innerHTML = `<div class="mute">Picked ${pk.size} of ${SUB.all.length}. Deadlines and Grades only show these.</div>` + list.map((c) => `<label class="feat"><input type="checkbox" data-s="${esc(c.id)}"${pk.has(c.id) ? " checked" : ""}><span>${esc(c.name)}</span></label>`).join("");
    box.querySelectorAll("input[data-s]").forEach((i) => i.onchange = async () => {
      const set = pickedSet(); i.checked ? set.add(i.dataset.s) : set.delete(i.dataset.s);
      SUB.picked = [...set]; D.at = 0; G.at = 0; await saveSubs(); await st.set({ saDue2: { items: D.items, at: 0 }, saGrades2: { list: G.list, at: 0 } });
      box.querySelector(".mute").textContent = `Picked ${set.size} of ${SUB.all.length}. Deadlines and Grades only show these.`;
    });
  }
  async function showGpa() {
    body.innerHTML = "";
    const box = document.createElement("div"); body.append(box);
    window.LMSG_GPA_UI.mount(box, {
      load: async () => (await st.get("gpaRows")).gpaRows || [],
      save: (rows) => st.set({ gpaRows: rows }),
      sis: async () => {
        const v = await st.get(["sisFinals", "sisCourses", "sisProfile", "sisAt"]);
        if (!v.sisFinals || !Object.keys(v.sisFinals).length)
          return { hint: v.sisProfile ? "No grades saved yet. Open your SIS profile page (while logged in) once, then come back and press the button." : "To fill this from your SIS: log in to the SIS (eng.asu.edu.eg) and open your profile page once. It is saved here automatically." };
        return { finals: v.sisFinals, courses: v.sisCourses, hint: `SIS grades saved ${new Date(v.sisAt).toLocaleDateString()} (${Object.keys(v.sisFinals).length} subjects). Open your SIS profile again to refresh. This term's subjects come in empty so you can try grades.` };
      },
    });
  }
  function paintTheme(choice) {
    const dark = choice === "auto" ? matchMedia("(prefers-color-scheme: dark)").matches : choice && choice !== "off";
    panel.classList.toggle("dark", !!dark);
    panel.classList.toggle("cp", choice === "cyberpunk");
  }
  function render() {
    panel.querySelectorAll(".tabs button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.t === tab));
    ({ due: showDue, grades: showGrades, gpa: showGpa, set: showSet }[tab] || showDue)();
  }
  panel.querySelectorAll(".tabs button").forEach((b) => b.onclick = () => { tab = b.dataset.t; render(); });
  panel.querySelector("[data-x]").onclick = () => { panel.hidden = true; };
  addEventListener("keydown", (e) => { if (e.key === "Escape") panel.hidden = true; });

  const bell = document.createElement("button");
  bell.id = "lmsg-bell"; bell.textContent = "🛡️"; bell.setAttribute("aria-label", "LMS Guardian");
  bell.style.cssText = "position:fixed;right:18px;bottom:84px;z-index:2147483646;width:54px;height:54px;border-radius:50%;border:0;background:#2f80d6;color:#fff;font:700 22px system-ui;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.3)";
  bell.onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) render(); };
  document.body.append(host, bell);
  st.get("lmsTheme").then((v) => paintTheme(v.lmsTheme || "off"));
})();
