// Standalone LMS Slop, SIS side: a LMS Slop button on the SIS with your saved grades and the GPA calculator.
// While you are logged in to the SIS it reads your own profile page (final grades) and your subjects list,
// the same pages you can open yourself, and keeps them in this browser for the GPA calculator. Nothing is sent anywhere.
(function () {
  "use strict";
  const SLIME = '<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#1f2226"/><path d="M20 11 L29 11 L29 37 L46 37 L46 46 L20 46Z" fill="#f4f3ee"/><path d="M27.9774 40.2408 L21.5 12 L25.0226 40.7592 Z" fill="#1f2226"/><path d="M27.6948 40.6111 L28.5 19 L25.3052 40.3889 Z" fill="#1f2226"/><path d="M27.4823 40.6871 L28.5 30 L25.5177 40.3129 Z" fill="#1f2226"/><path d="M26.9272 41.6214 L37 36.5 L26.0728 39.3786 Z" fill="#1f2226"/><path d="M26.4634 41.9996 L47 41 L26.5366 39.0004 Z" fill="#1f2226"/><path d="M25.936 41.6713 L40 47 L27.064 39.3287 Z" fill="#1f2226"/><path d="M25.3197 41.0448 L29.5 47 L27.6803 39.9552 Z" fill="#1f2226"/><path d="M25.9633 39.4267 L19.5 44 L27.0367 41.5733 Z" fill="#1f2226"/><path d="M27.0948 39.5747 L19.5 36 L25.9052 41.4253 Z" fill="#1f2226"/></svg>';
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
