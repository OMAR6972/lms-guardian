// Standalone SlopLMS, SIS side: a slime button on the SIS with your saved grades and the GPA calculator.
// While you are logged in to the SIS it reads your own profile page (final grades) and your subjects list,
// the same pages you can open yourself, and keeps them in this browser for the GPA calculator. Nothing is sent anywhere.
(function () {
  "use strict";
  const SLIME = '<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="#1a1026" stroke="#ff2e97" stroke-width="3"/><path d="M14 38c0-9 7-18 18-18s18 9 18 18c0 4-1 6-3 8v4c0 2-4 2-4 0v-2c0 3-5 3-5 0v-3c-2 1-4 1-6 1s-4 0-6-1v3c0 3-5 3-5 0v-2c0 2-4 2-4 0v-4c-2-2-3-4-3-8z" fill="#8be04e"/><ellipse cx="24" cy="32" rx="5" ry="5.5" fill="#fff"/><ellipse cx="40" cy="32" rx="5" ry="5.5" fill="#fff"/><circle cx="25" cy="33" r="2.4" fill="#141420"/><circle cx="41" cy="33" r="2.4" fill="#141420"/><path d="M25 41q7 6 14 0" stroke="#141420" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="22" cy="24" rx="4" ry="2.4" fill="#fff" opacity=".45"/></svg>';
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

  // ---------- the slime button and panel ----------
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
<div class="panel" hidden><div class="hd"><b class="lg">SlopLMS · SIS</b><button data-x title="Close">✕</button></div><div class="body"><div class="card" id="stat"></div><div id="gpa"></div></div></div>
<button class="bell" title="SlopLMS" aria-label="SlopLMS">${SLIME}</button>`;
  const panel = sh.querySelector(".panel"), stat = sh.querySelector("#stat"), gbox = sh.querySelector("#gpa");
  let msg = "", bad = false, gpaUi = false;
  async function paintStat() {
    const v = await st.get(["sisFinals", "sisAt"]), n = v.sisFinals ? Object.keys(v.sisFinals).length : 0;
    stat.innerHTML = `<b>Your SIS grades</b><div class="${n ? "ok" : "mute"}">${n ? `${n} subjects saved${v.sisAt ? " · " + esc(new Date(v.sisAt).toLocaleString()) : ""}` : "Nothing saved yet."}</div>
${msg ? `<div class="${bad ? "bad" : "mute"}" style="margin-top:4px">${esc(msg)}</div>` : ""}
<button class="go" id="read"${running ? " disabled" : ""}>${running ? "Reading your grades…" : "⟳ Read my grades now"}</button>
<div class="mute" style="margin-top:6px">They fill the GPA calculator here and in the SlopLMS panel on the LMS.</div>`;
    stat.querySelector("#read").onclick = () => run(true);
  }
  async function run(manual) {
    if (loggedOut) { msg = "Log in to the SIS first."; bad = true; return paintStat(); }
    msg = ""; bad = false; const p = readSis(); paintStat();
    try { const n = await p; msg = manual ? `Done: ${n} subjects.` : ""; if (manual) toast(`🎓 SlopLMS saved your ${n} grades.`); }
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
  if (!loggedOut) st.get(["sisTried"]).then((v) => { if (Date.now() - (v.sisTried || 0) > AUTO) run(false).then(async () => { const n = Object.keys((await st.get("sisFinals")).sisFinals || {}).length; if (n && !bad) toast(`🎓 SlopLMS saved your ${n} grades for the GPA calculator.`); }); });
})();
