// Standalone LMS Slop, SIS side: a LMS Slop button on the SIS with your saved grades and the GPA calculator.
// While you are logged in to the SIS it reads your own profile page (final grades) and your subjects list,
// the same pages you can open yourself, and keeps them in this browser for the GPA calculator. Nothing is sent anywhere.
(function () {
  "use strict";
  const SLIME = '<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><defs><linearGradient id="lsg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff2e97"/><stop offset="1" stop-color="#7b2ff7"/></linearGradient></defs><circle cx="32" cy="32" r="30" fill="url(#lsg)"/><rect x="15" y="14" width="9" height="34" rx="3" fill="#fff"/><rect x="15" y="40" width="21" height="8" rx="3" fill="#fff"/><path d="M47 10 33 33h8l-5 21 17-26h-9l7-18z" fill="#fcee0a"/></svg>';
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
