// Standalone LMS Slop, SIS side: a LMS Slop button on the SIS with your saved grades and the GPA calculator.
// While you are logged in to the SIS it reads your own profile page (final grades) and your subjects list,
// the same pages you can open yourself, and keeps them in this browser for the GPA calculator. Nothing is sent anywhere.
(function () {
  "use strict";
  const SLIME = '<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#1f2226"/><path d="M20 11 L29 11 L29 33 L25 35.5 L27.5 38.5 L20 41.5Z" fill="#f4f3ee"/><path d="M23 47 L32 42.5 L47 45 L45.5 52.5 L24 50.5Z" fill="#f4f3ee"/></svg>';
  if (window.top !== window || typeof chrome === "undefined" || !chrome.storage || !window.LMSG_SIS) return;
  const S = window.LMSG_SIS;
  const st = {
    get: (k) => new Promise((r) => chrome.storage.local.get(k, (v) => r(v || {}))),
    set: (o) => new Promise((r) => chrome.storage.local.set(o, () => r())),
  };
  const loggedOut = S.looksLoggedOut(location.href, document.documentElement.outerHTML);
  const AUTO = 6 * 3600 * 1000; // read again by itself at most every 6 hours
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  async function get(path) {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), 30000);
    try {
      const r = await fetch(path, { credentials: "same-origin", signal: ac.signal });
      const html = await r.text();
      if (S.looksLoggedOut(r.url, html)) { const e = new Error("You're logged out of the SIS. Log in, then press the button again."); e.loggedOut = true; throw e; }
      if (S.blockedByFees && S.blockedByFees(r.url, html)) { const e = new Error("The SIS hides grade pages until the tuition fees are paid, so they can't be read right now."); e.fees = true; throw e; }
      if (!r.ok) throw new Error("The SIS answered " + r.status + ". Try again in a minute.");
      return html;
    } finally { clearTimeout(t); }
  }
  // Reads your final grades (profile page) and this year's subjects. An empty read never wipes grades saved before.
  let running = null;
  function readSis() {
    if (running) return running;
    running = (async () => {
      await st.set({ sisTried: Date.now() });
      const old = await st.get(["sisFinals", "sisProfile"]), save = {};
      const here = document.documentElement.outerHTML;
      let profile = S.profileUrl(here) || old.sisProfile || "";
      if (!profile) profile = S.profileUrl(await get("/dashboard"));
      if (!profile) throw new Error("Couldn't find your profile page on the SIS.");
      save.sisProfile = profile;
      const finals = S.parseFinals(/\/users\/\d+\/profile/.test(location.pathname) ? here : await get(new URL(profile).pathname));
      try {
        const list = S.parseMyCourses(await get("/dashboard/my_courses"));
        if (list.length) { const c = {}; list.forEach((x) => { c[x.code] = { name: x.name, term: x.term }; }); save.sisCourses = c; }
      } catch (e) { if (e.loggedOut || e.fees) throw e; }
      if (Object.keys(finals).length) { save.sisFinals = finals; save.sisAt = Date.now(); }
      await st.set(save);
      if (!Object.keys(finals).length && !(old.sisFinals && Object.keys(old.sisFinals).length)) throw new Error("Your profile page had no grades to read.");
      return Object.keys(finals).length || Object.keys(old.sisFinals || {}).length;
    })().finally(() => { running = null; });
    return running;
  }

  // ---------- the LMS Slop button and panel ----------
  const host = document.createElement("div"); host.id = "lmsg-host";
  host.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483646";
  const sh = host.attachShadow({ mode: "open" });
  sh.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box}
.panel{pointer-events:auto;position:fixed;right:18px;bottom:148px;width:min(430px,calc(100vw - 36px));max-height:min(640px,calc(100vh - 176px));background:#fff;color:#10243a;border:1px solid #d5e3f3;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.35);display:flex;flex-direction:column;overflow:hidden;font:14px system-ui,sans-serif}
.panel[hidden]{display:none}.hd{display:flex;align-items:center;padding:8px 10px;border-bottom:1px solid #d5e3f3}.hd b{flex:1}.hd button{border:0;background:none;font-size:18px;cursor:pointer;color:inherit}
.body{overflow:auto;padding:10px 12px}.card{border:1px solid #d5e3f3;background:#eef5fc;border-radius:10px;padding:8px 10px;margin-bottom:8px}
.mute{color:#5b7491;font-size:.84rem}.bad{color:#b3261e;font-weight:600}.ok{color:#1d7a3a;font-weight:600}
button.go{font:inherit;font-weight:600;border:0;border-radius:8px;padding:7px 12px;background:#2f80d6;color:#fff;cursor:pointer;margin-top:6px}button.go:disabled{opacity:.6;cursor:default}
.bell{pointer-events:auto;position:fixed;right:18px;bottom:84px;width:54px;height:54px;border:0;padding:0;background:none;cursor:pointer;filter:drop-shadow(0 3px 6px rgba(0,0,0,.4))}.hd b.lg:before{content:"";display:inline-block;width:20px;height:20px;vertical-align:-4px;margin-right:6px;background:url(data:image/png;base64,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) center/contain no-repeat}</style>
<div class="panel" hidden><div class="hd"><b class="lg">LMS Slop · SIS</b><button data-x title="Close">✕</button></div><div class="body"><div class="card" id="stat"></div><div id="gpa"></div></div></div>
<button class="bell" title="LMS Slop" aria-label="LMS Slop">${SLIME}</button>`;
  const panel = sh.querySelector(".panel"), stat = sh.querySelector("#stat"), gbox = sh.querySelector("#gpa");
  let msg = "", bad = false, gpaUi = false;
  async function paintStat() {
    const v = await st.get(["sisFinals", "sisAt"]), n = v.sisFinals ? Object.keys(v.sisFinals).length : 0;
    stat.innerHTML = `<b>Your SIS grades</b><div class="${n ? "ok" : "mute"}">${n ? `${n} subjects saved${v.sisAt ? " · " + esc(new Date(v.sisAt).toLocaleString()) : ""}` : "Nothing saved yet."}</div>
${msg ? `<div class="${bad ? "bad" : "mute"}" style="margin-top:4px">${esc(msg)}</div>` : ""}
<button class="go" id="read"${running ? " disabled" : ""}>${running ? "Reading your grades…" : "⟳ Read my grades now"}</button>
<div class="mute" style="margin-top:6px">They fill the GPA calculator here and in the LMS Slop panel on the LMS.</div>`;
    stat.querySelector("#read").onclick = () => run(true);
  }
  async function run(manual) {
    if (loggedOut) { msg = "Log in to the SIS first."; bad = true; return paintStat(); }
    msg = ""; bad = false; const p = readSis(); paintStat();
    try { const n = await p; msg = manual ? `Done: ${n} subjects.` : ""; if (manual) toast(`🎓 LMS Slop saved your ${n} grades.`); }
    catch (e) { msg = e.message || "Couldn't read the SIS."; bad = true; }
    paintStat(); if (gpaUi) mountGpa();
  }
  function mountGpa() {
    if (!window.LMSG_GPA_UI) return; gpaUi = true; gbox.innerHTML = "";
    const box = document.createElement("div"); gbox.append(box);
    window.LMSG_GPA_UI.mount(box, {
      load: async () => (await st.get("gpaRows")).gpaRows || [],
      save: (rows) => st.set({ gpaRows: rows }),
      sis: async () => {
        const v = await st.get(["sisFinals", "sisCourses", "sisAt"]);
        if (!v.sisFinals || !Object.keys(v.sisFinals).length) return { hint: "Press “Read my grades now” above first." };
        return { finals: v.sisFinals, courses: v.sisCourses, hint: `SIS grades saved ${new Date(v.sisAt).toLocaleDateString()} (${Object.keys(v.sisFinals).length} subjects). This term's subjects come in empty so you can try grades.` };
      },
    });
  }
  function toast(text) {
    const t = document.createElement("div"); t.textContent = text;
    t.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:2147483646;background:#10243a;color:#fff;padding:9px 13px;border-radius:10px;font:13px system-ui;box-shadow:0 3px 12px rgba(0,0,0,.35)";
    document.body.append(t); setTimeout(() => t.remove(), 4500);
  }
  sh.querySelector(".bell").onclick = () => { panel.hidden = !panel.hidden; if (!panel.hidden) { paintStat(); if (!gpaUi) mountGpa(); } };
  sh.querySelector("[data-x]").onclick = () => { panel.hidden = true; };
  document.body.append(host);

  // Read by itself once in a while when you're logged in (quietly, the button above does it on demand).
  if (!loggedOut) st.get(["sisTried"]).then((v) => { if (Date.now() - (v.sisTried || 0) > AUTO) run(false).then(async () => { const n = Object.keys((await st.get("sisFinals")).sisFinals || {}).length; if (n && !bad) toast(`🎓 LMS Slop saved your ${n} grades for the GPA calculator.`); }); });
})();
