// Runs on Moodle at document_start. Optional themes for the LMS, chosen in the LMS Guardian panel.
// Pure display change: nothing on the page is edited or sent anywhere.
(function () {
  const ID = "lmsg-theme-style", KEY = "lmsg-theme";

  // Dark and Dim flip the page's own colours; pictures, video and embeds are flipped back.
  const INVERT = { dark: 0.93, dim: 0.85 };

  // Colour themes recolour Moodle directly. bg page, pn panels/nav, p2 inputs/hover, tx text, mu muted text,
  // ln borders, ac links, hd headings, bt text on buttons, ok/bad status colours.
  const PALETTES = {
    // Cyberpunk uses three neon colours: yellow (titles, main buttons), cyan (links, icons) and pink (a3: section titles, borders, active tabs, focus, hover).
    cyberpunk: { bg: "#050509", pn: "#0e0e16", p2: "#1a1a26", tx: "#e9f7fa", mu: "#8a93a6", ln: "#4a1638", ac: "#00f0ff", hd: "#fcee0a", a3: "#ff2e97", bt: "#050509", btbg: "#fcee0a", ok: "#00ff9f", bad: "#ff3b3b",
      font: '"Rajdhani","Bahnschrift","Segoe UI Semibold","Segoe UI",system-ui,sans-serif', caps: true, cut: true, glow: "#fcee0a" },
    synthwave: { bg: "#160a2b", pn: "#221145", p2: "#2e1a5e", tx: "#f6ecff", mu: "#b69ee0", ln: "#4b2b8c", ac: "#36f9f6", hd: "#ff7edb", bt: "#160a2b", btbg: "#ff4fd8", ok: "#72f1b8", bad: "#ff6b8b", glow: "#ff4fd8", caps: false },
    matrix: { bg: "#000000", pn: "#02130a", p2: "#04240f", tx: "#a8f5b4", mu: "#4fa862", ln: "#0b5a22", ac: "#00ff41", hd: "#39ff6e", bt: "#000000", btbg: "#00ff41", ok: "#00ff41", bad: "#ff5555",
      font: 'ui-monospace,"Cascadia Mono",Consolas,"Courier New",monospace', glow: "#00ff41", caps: false },
    midnight: { bg: "#0a101d", pn: "#111a2d", p2: "#192741", tx: "#e5ecf7", mu: "#8ea2c2", ln: "#243652", ac: "#5ca9ff", hd: "#ffffff", bt: "#06101f", btbg: "#5ca9ff", ok: "#5fd68f", bad: "#ff8a80", caps: false },
    dracula: { bg: "#282a36", pn: "#21222c", p2: "#343746", tx: "#f8f8f2", mu: "#9aa3c9", ln: "#44475a", ac: "#8be9fd", hd: "#bd93f9", bt: "#282a36", btbg: "#bd93f9", ok: "#50fa7b", bad: "#ff5555", caps: false },
    nord: { bg: "#2e3440", pn: "#3b4252", p2: "#434c5e", tx: "#eceff4", mu: "#a3adc2", ln: "#4c566a", ac: "#88c0d0", hd: "#eceff4", bt: "#2e3440", btbg: "#88c0d0", ok: "#a3be8c", bad: "#bf616a", caps: false },
    solarized: { bg: "#002b36", pn: "#073642", p2: "#0d4452", tx: "#93a1a1", mu: "#839496", ln: "#1c4a57", ac: "#2aa198", hd: "#eee8d5", bt: "#fdf6e3", btbg: "#268bd2", ok: "#859900", bad: "#dc322f", caps: false },
    gruvbox: { bg: "#282828", pn: "#32302f", p2: "#3c3836", tx: "#ebdbb2", mu: "#a89984", ln: "#504945", ac: "#83a598", hd: "#fabd2f", bt: "#282828", btbg: "#fabd2f", ok: "#b8bb26", bad: "#fb4934", caps: false },
    monokai: { bg: "#272822", pn: "#1e1f1c", p2: "#3e3d32", tx: "#f8f8f2", mu: "#a59f85", ln: "#49483e", ac: "#66d9ef", hd: "#a6e22e", bt: "#272822", btbg: "#a6e22e", ok: "#a6e22e", bad: "#f92672", caps: false },
    onedark: { bg: "#282c34", pn: "#21252b", p2: "#2c313a", tx: "#abb2bf", mu: "#8a919e", ln: "#3e4451", ac: "#61afef", hd: "#e5c07b", bt: "#282c34", btbg: "#61afef", ok: "#98c379", bad: "#e06c75", caps: false },
    tokyonight: { bg: "#1a1b26", pn: "#16161e", p2: "#24283b", tx: "#c0caf5", mu: "#8d96bf", ln: "#2f334d", ac: "#7aa2f7", hd: "#bb9af7", bt: "#1a1b26", btbg: "#7aa2f7", ok: "#9ece6a", bad: "#f7768e", caps: false },
    catppuccin: { bg: "#1e1e2e", pn: "#181825", p2: "#313244", tx: "#cdd6f4", mu: "#a6adc8", ln: "#45475a", ac: "#89b4fa", hd: "#f5c2e7", bt: "#1e1e2e", btbg: "#cba6f7", ok: "#a6e3a1", bad: "#f38ba8", caps: false },
    rosepine: { bg: "#191724", pn: "#1f1d2e", p2: "#26233a", tx: "#e0def4", mu: "#908caa", ln: "#403d52", ac: "#9ccfd8", hd: "#ebbcba", bt: "#191724", btbg: "#c4a7e7", ok: "#8fd6a8", bad: "#eb6f92", caps: false },
    github: { bg: "#0d1117", pn: "#161b22", p2: "#21262d", tx: "#c9d1d9", mu: "#8b949e", ln: "#30363d", ac: "#58a6ff", hd: "#f0f6fc", bt: "#ffffff", btbg: "#238636", ok: "#3fb950", bad: "#f85149", caps: false },
  };

  const NAMES = { off: "Off", dark: "Dark", dim: "Dim (softer)", cyberpunk: "Cyberpunk", synthwave: "Synthwave", matrix: "Matrix", midnight: "Midnight", dracula: "Dracula", nord: "Nord", solarized: "Solarized Dark", gruvbox: "Gruvbox", monokai: "Monokai", onedark: "One Dark", tokyonight: "Tokyo Night", catppuccin: "Catppuccin Mocha", rosepine: "Rosé Pine", github: "GitHub Dark", auto: "Auto (follow my device)" };

  function invertCss(a) {
    return `html{filter:invert(${a}) hue-rotate(180deg)!important;background:#fff!important}
img,picture,video,canvas,iframe,embed,object,svg image,.userpicture,.icon.navicon,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important}
#lmsg-bell,#lmsg-frame,#lmsg-host,#lmsg-pickbar{filter:invert(1) hue-rotate(180deg)!important}
img.icon,.icon img{filter:none!important}
::selection{background:#f2b705;color:#000}`;
  }

  function paletteCss(p) {
    const glow = p.glow ? `text-shadow:0 0 8px ${p.glow}66!important;` : "";
    const caps = p.caps ? "text-transform:uppercase!important;letter-spacing:.06em!important;" : "";
    const cut = p.cut ? `clip-path:polygon(0 0,calc(100% - 10px) 0,100% 10px,100% 100%,10px 100%,0 calc(100% - 10px))!important;` : "";
    const font = p.font ? `font-family:${p.font}!important;` : "";
    const bgs = `.drawer,.drawer-left,.drawer-right,.courseindex,.block,.card,.card-body,.card-header,.card-footer,.activity-item,.modal-content,.dropdown-menu,.popover,.popover-body,.list-group-item,.jumbotron,.alert,.box,.generalbox,.que .content,.que .info,.moodle-dialogue-base .moodle-dialogue-wrap,.bg-white,.bg-light,.bg-secondary,.footer-popover,.tox,.tox-tinymce`;
    return `html{color-scheme:dark}
*{color-scheme:dark;scrollbar-color:${p.ac} ${p.bg}}
html,body,#page,#page-wrapper,#page-content,#region-main,#region-main-box,.main-inner,.drawers,.pagelayout-login #page{background:${p.bg}!important;color:${p.tx}!important;${font}}
#page-header,.secondary-navigation,.tertiary-navigation,.moremenu,.nav-tabs,.breadcrumb,.course-section,.course-content,.section-item,.activity-header,.activity-information,.description,.page-context-header,.page-header-headings,.drawer-toggles{background:transparent!important;border-color:${p.ln}!important}
.primary-navigation,.navbar,.fixed-top,#page-footer{background:${p.pn}!important;border-color:${p.ln}!important}
${bgs}{background-color:${p.pn}!important;color:${p.tx}!important;border-color:${p.ln}!important}
.courseindex .courseindex-item:hover,.list-group-item-action:hover,.dropdown-item:hover,.table-hover tbody tr:hover{background-color:${p.p2}!important}
.table,.generaltable,.table th,.table td,.generaltable th,.generaltable td{background-color:transparent!important;color:${p.tx}!important;border-color:${p.ln}!important}
.generaltable th,.generaltable td.cell.c0,.table-striped tbody tr:nth-of-type(odd){background-color:${p.p2}!important}
.submissionstatussubmitted,td.submissionstatussubmitted,.alert-success{background-color:${p.ok}22!important;color:${p.tx}!important}
.submissionstatusnotsubmitted,.alert-danger,.alert-warning{background-color:${p.bad}22!important;color:${p.tx}!important}
.text-muted,.small,.text-secondary,.dimmed_text,.muted,.activity-dates,.text-black-50{color:${p.mu}!important}
a:not(.btn):not(.dropdown-item),.btn-link{color:${p.ac}!important}
h1,h2,h3,h4,h5,h6,.h1,.h2,.h3,.h4,.h5,.h6,.sectionname,.sectionname a,.page-header-headings h1{color:${p.hd}!important;${glow}${caps}}
.btn-primary,.btn-success,.btn-info,.btn-primary:hover{background:${p.btbg}!important;color:${p.bt}!important;border-color:${p.btbg}!important;font-weight:700!important;${cut}${caps}}
.btn-secondary,.btn-outline-secondary,.btn-light,.btn-outline-primary,.btn-default{background:${p.p2}!important;color:${p.tx}!important;border-color:${p.ln}!important;${cut}}
.btn-danger{background:${p.bad}!important;color:#fff!important;border-color:${p.bad}!important;${cut}}
.form-control,input:not([type=checkbox]):not([type=radio]):not([type=submit]),select,textarea,.custom-select,.input-group-text{background-color:${p.p2}!important;color:${p.tx}!important;border-color:${p.ln}!important}
.form-control:focus,input:focus,select:focus,textarea:focus{border-color:${p.ac}!important;box-shadow:0 0 0 .15rem ${p.ac}44!important;outline:0}
::placeholder{color:${p.mu}!important}
.nav-tabs .nav-link{color:${p.ac}!important;border-color:transparent!important;background:transparent!important}
.nav-tabs .nav-link.active,.nav-tabs .nav-item.show .nav-link{color:${p.hd}!important;border-bottom:2px solid ${p.ac}!important}
.page-link{background:${p.pn}!important;color:${p.ac}!important;border-color:${p.ln}!important}
.badge-primary,.badge-info{background:${p.ac}!important;color:${p.bt}!important}
.drawer-toggler .btn,.btn-footer-popover{background:${p.btbg}!important;color:${p.bt}!important;border-color:${p.btbg}!important}
hr,.border,.border-bottom,.border-top{border-color:${p.ln}!important}
.card,.activity-item,.block{${p.cut ? `border-left:3px solid ${p.hd}!important;` : ""}}
.activity-item,.card{${p.glow ? `box-shadow:0 0 12px ${p.glow}1f!important;` : ""}}
.icon,.fa,.navbar-toggler,.navbar .btn,.navbar .nav-link,.usermenu .dropdown-toggle,#user-menu-toggle,.btn-icon,.fa-bars{color:${p.ac}!important}
.navbar-toggler-icon{filter:invert(1) brightness(3)!important}
.btn,.form-control,.custom-select,.nav-link,a,.dropdown-item{transition:none!important}
.drawer-toggler .btn .icon,.drawer-toggler .btn .fa,.btn-footer-popover .icon,.btn-primary .icon,.btn-primary .fa{color:${p.bt}!important}
.userinitials{background:${p.p2}!important;color:${p.hd}!important}
img.icon,.icon img{filter:invert(1) brightness(1.6)!important}
.activityiconcontainer .icon{color:inherit}
::selection{background:${p.hd};color:${p.bg}}
.tox-edit-area__iframe{filter:invert(.92) hue-rotate(180deg)!important}
#lmsg-zip{background:${p.btbg}!important;color:${p.bt}!important;border-color:${p.btbg}!important;${cut}}
.lmsg-dl,#lmsg-pickbtn{background:transparent!important;border-color:${p.ac}!important;color:${p.ac}!important}.lmsg-dl:hover,#lmsg-pickbtn:hover{background:${p.ac}!important;color:${p.bg}!important}
.lmsg-pick{background:transparent!important;border-color:${p.ac}!important}.lmsg-pick[aria-checked=true]{background:${p.ac}!important}.lmsg-pick[aria-checked=true]:after{border-color:${p.bg}!important}
html.lmsg-picking .lmsg-sec-on{outline-color:${p.ac}!important}
#lmsg-pickbar{background:${p.pn}!important;color:${p.tx}!important;border:1px solid ${p.ac}!important;${cut}}#lmsg-pickbar button{background:transparent!important;color:${p.tx}!important;border-color:${p.ln}!important}#lmsg-pickbar button.go{background:${p.btbg}!important;color:${p.bt}!important;border-color:${p.btbg}!important}#lmsg-pickbar button[disabled]{opacity:.45}
body,button,input,select,textarea{${font}}${p.a3 ? thirdCss(p) : ""}`;
  }

  // Extra rules for palettes with a third colour (Cyberpunk's pink). Other palettes do not get these.
  function thirdCss(p) {
    const a = p.a3;
    return `
*{scrollbar-color:${a} ${p.bg}}
h3,h4,h5,h6,.h3,.h4,.h5,.sectionname,.sectionname a,.course-section-header h3,.course-section-header h3 a,.block .card-title,.card-title{color:${a}!important;text-shadow:0 0 8px ${a}66!important}
.course-section,li.section.main{border-left:2px solid ${a}!important;padding-left:8px!important}
.course-section-header{border-bottom:1px solid ${a}55!important}
.card,.activity-item,.block{border-left:3px solid ${a}!important}
.activity-item:hover,.card:hover,.courseindex .courseindex-item:hover{box-shadow:0 0 0 1px ${a}88,0 0 14px ${a}40!important}
.sectionname a:not(.btn):not(.dropdown-item),.course-section-header h3 a:not(.btn):not(.dropdown-item),.courseindex .courseindex-section-title a:not(.btn):not(.dropdown-item),.courseindex .courseindex-item.pageitem{color:${a}!important}
.lmsg-dl,#lmsg-pickbtn{border-color:${a}!important;color:${a}!important}.lmsg-dl:hover,#lmsg-pickbtn:hover{background:${a}!important;color:${p.bg}!important}
.lmsg-pick{border-color:${a}!important}.lmsg-pick[aria-checked=true]{background:${a}!important}html.lmsg-picking .lmsg-sec-on{outline-color:${a}!important}#lmsg-pickbar{border-color:${a}!important;box-shadow:0 0 16px ${a}55!important}
.nav-tabs .nav-link.active,.nav-tabs .nav-item.show .nav-link,.secondary-navigation .nav-link.active,.moremenu .nav-link.active{color:${a}!important;border-bottom:2px solid ${a}!important;text-shadow:0 0 6px ${a}88!important}
.primary-navigation .nav-link.active,.navbar .nav-link.active{border-bottom:2px solid ${a}!important}
.navbar,.primary-navigation,.fixed-top{border-bottom:1px solid ${a}!important;box-shadow:0 1px 12px ${a}33!important}
.form-control:focus,input:focus,select:focus,textarea:focus{border-color:${a}!important;box-shadow:0 0 0 .15rem ${a}55!important}
.btn-secondary,.btn-outline-secondary,.btn-light,.btn-outline-primary,.btn-default{border-color:${a}!important}
.btn-secondary:hover,.btn-outline-secondary:hover,.btn-light:hover,.btn-outline-primary:hover,.btn-default:hover{background:${a}!important;color:${p.bg}!important}
.badge,.badge-secondary,.badge-pill,.badge-light{background:${a}!important;color:${p.bg}!important}
a:not(.btn):not(.dropdown-item):hover{color:${a}!important}
.progress-bar,.completion-dropdown .btn,.btn-outline-success{border-color:${a}!important}
.dropdown-menu,.modal-content,.popover{border:1px solid ${a}!important}
.breadcrumb-item+.breadcrumb-item::before{color:${a}!important}
hr{border-color:${a}66!important}
::selection{background:${a};color:${p.bg}}`;
  }

  // ---- catch-all for light backgrounds the CSS above does not know about ----
  const lum = (r, g, b) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  function parseRgb(str) {
    const m = /rgba?\(([^)]+)\)/.exec(str || "");
    if (!m) return null;
    const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(parseFloat);
    return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
  }
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  // A light, opaque background becomes a dark one of the same family (pale green stays greenish, white becomes the panel colour).
  function darkenBg(str, p) {
    const c = parseRgb(str);
    if (!c || !(c.a >= 0.5) || lum(c.r, c.g, c.b) < 0.55) return null;
    const pn = hexRgb(p.pn), p2 = hexRgb(p.p2), bg = hexRgb(p.bg);
    const sat = Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b);
    if (sat > 120) return null; // vivid colours (the accent buttons, status badges) are left as they are
    let out;
    if (sat > 15) out = [0, 1, 2].map((i) => Math.round(pn[i] * 0.72 + [c.r, c.g, c.b][i] * 0.28));
    else out = lum(c.r, c.g, c.b) > 0.93 ? bg : p2;
    return `rgb(${out[0]},${out[1]},${out[2]})`;
  }
  // Dark text is only a problem on a dark background; bright backgrounds (the accent buttons) keep their dark text.
  function needsLightText(color, bgBehind) {
    const t = parseRgb(color), b = parseRgb(bgBehind);
    if (!t || t.a < 0.4 || lum(t.r, t.g, t.b) >= 0.45) return false;
    if (Math.max(t.r, t.g, t.b) - Math.min(t.r, t.g, t.b) > 120) return false; // vivid text (Cyberpunk pink, red warnings) is a chosen colour: keep it
    return !b || lum(b.r, b.g, b.b) < 0.35;
  }

  function themeCss(mode) {
    if (INVERT[mode]) return invertCss(INVERT[mode]);
    if (PALETTES[mode]) return paletteCss(PALETTES[mode]);
    return "";
  }

  function resolve(choice) {
    if (choice === "auto") {
      return typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "off";
    }
    return INVERT[choice] || PALETTES[choice] ? choice : "off";
  }

  if (typeof module !== "undefined") module.exports = { themeCss, resolve, INVERT, PALETTES, NAMES, darkenBg, needsLightText, parseRgb };
  if (typeof document === "undefined" || typeof chrome === "undefined" || !chrome.storage) return;
  if (window.top !== window) return;

  let choice = "off";
  const touched = new Set();
  let observer = null, timer = null, pending = new Set();
  const SKIP = /^(SCRIPT|STYLE|IMG|SVG|PATH|VIDEO|CANVAS|IFRAME|HEAD|META|LINK|BR|HR|NOSCRIPT)$/i;

  function fixTree(root, p) {
    const els = [root, ...root.querySelectorAll("*")].filter((e) => e.nodeType === 1 && !SKIP.test(e.tagName) && !e.closest("#lmsg-bell,#lmsg-frame,#lmsg-host"));
    for (const e of els) { // pass 1: light backgrounds
      const fix = darkenBg(getComputedStyle(e).backgroundColor, p);
      if (fix) { e.style.setProperty("background-color", fix, "important"); touched.add(e); }
    }
    for (const e of els) { // pass 2: dark text on what is now a dark page
      const cs = getComputedStyle(e);
      if (!needsLightText(cs.color, behind(e))) continue;
      e.style.setProperty("color", p.tx, "important"); touched.add(e);
    }
  }
  function behind(e) { // first opaque background at or above the element
    for (let n = e; n && n.nodeType === 1; n = n.parentElement) {
      const c = parseRgb(getComputedStyle(n).backgroundColor);
      if (c && c.a >= 0.5) return getComputedStyle(n).backgroundColor;
    }
    return null;
  }
  function clearFixes() {
    for (const e of touched) { e.style.removeProperty("background-color"); e.style.removeProperty("color"); }
    touched.clear();
  }
  function watch(p) {
    if (observer) return;
    observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "childList") m.addedNodes.forEach((n) => n.nodeType === 1 && pending.add(n));
        else if (m.target.nodeType === 1) pending.add(m.target);
      }
      clearTimeout(timer);
      timer = setTimeout(() => { const list = [...pending]; pending = new Set(); list.forEach((n) => n.isConnected && fixTree(n, p)); }, 120);
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  }
  function stopWatching() { if (observer) { observer.disconnect(); observer = null; } clearTimeout(timer); pending = new Set(); }

  function apply() {
    let el = document.getElementById(ID);
    const mode = resolve(choice), css = themeCss(mode);
    stopWatching(); clearFixes();
    if (!css) { if (el) el.remove(); return; }
    if (!el) { el = document.createElement("style"); el.id = ID; (document.head || document.documentElement).appendChild(el); }
    if (el.textContent !== css) el.textContent = css;
    const p = PALETTES[mode];
    if (!p) return; // Dark and Dim flip every colour already
    const start = () => { if (resolve(choice) !== mode) return; fixTree(document.documentElement, p); watch(p); }; // skip if the theme changed meanwhile
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
  }
  try { choice = localStorage.getItem(KEY) || "off"; } catch (_) {} // instant, so there is no white flash on load
  apply();
  chrome.storage.local.get("lmsTheme", (v) => {
    choice = v.lmsTheme || "off";
    try { localStorage.setItem(KEY, choice); } catch (_) {}
    apply();
  });
  chrome.storage.onChanged.addListener((c) => {
    if (!c.lmsTheme) return;
    choice = c.lmsTheme.newValue || "off";
    try { localStorage.setItem(KEY, choice); } catch (_) {}
    apply();
  });
  if (typeof matchMedia === "function") matchMedia("(prefers-color-scheme: dark)").addEventListener("change", apply);
})();
