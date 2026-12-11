// Runs on Moodle. Floating icon with the unread count; clicking it opens the dashboard in a side panel.
(function () {
  if (window.top !== window) return;
  const b = document.createElement("button");
  b.id = "lmsg-bell";
  b.setAttribute("aria-label", "LMS Guardian updates");
  b.style.cssText = "position:fixed;right:18px;bottom:84px;z-index:2147483646;width:54px;height:54px;border:0;background:none;padding:0;color:#fff;font:700 22px system-ui;cursor:pointer;box-shadow:0 3px 12px rgba(0,0,0,.3)";
  b.innerHTML = '<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true"><rect width="64" height="64" rx="15" fill="#1f2226"/><path d="M20 11 L29 11 L29 37 L46 37 L46 46 L20 46Z" fill="#f4f3ee"/><path d="M27.9774 40.2408 L21.5 12 L25.0226 40.7592 Z" fill="#1f2226"/><path d="M27.6948 40.6111 L28.5 19 L25.3052 40.3889 Z" fill="#1f2226"/><path d="M27.4823 40.6871 L28.5 30 L25.5177 40.3129 Z" fill="#1f2226"/><path d="M26.9272 41.6214 L37 36.5 L26.0728 39.3786 Z" fill="#1f2226"/><path d="M26.4634 41.9996 L47 41 L26.5366 39.0004 Z" fill="#1f2226"/><path d="M25.936 41.6713 L40 47 L27.064 39.3287 Z" fill="#1f2226"/><path d="M25.3197 41.0448 L29.5 47 L27.6803 39.9552 Z" fill="#1f2226"/><path d="M25.9633 39.4267 L19.5 44 L27.0367 41.5733 Z" fill="#1f2226"/><path d="M27.0948 39.5747 L19.5 36 L25.9052 41.4253 Z" fill="#1f2226"/></svg>';
  const badge = document.createElement("span");
  badge.style.cssText = "position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;border-radius:10px;background:#c23b3b;color:#fff;font:700 12px/20px system-ui;padding:0 5px;display:none";
  b.appendChild(badge);
  let frame = null;
  b.onclick = () => {
    if (frame) { frame.remove(); frame = null; return; }
    frame = document.createElement("iframe");
    frame.id = "lmsg-frame";
    frame.src = chrome.runtime.getURL("dashboard.html");
    frame.style.cssText = "position:fixed;right:18px;bottom:148px;z-index:2147483646;width:min(430px,calc(100vw - 36px));height:min(640px,calc(100vh - 176px));border:1px solid #d5e3f3;border-radius:16px;background:#fff;box-shadow:0 8px 30px rgba(0,0,0,.3)";
    document.body.appendChild(frame);
  };
  document.body.appendChild(b);
  const paint = (n) => { badge.style.display = n ? "block" : "none"; badge.textContent = n > 99 ? "99+" : String(n || ""); };
  chrome.storage.local.get("unread", (v) => paint(v.unread));
  chrome.storage.onChanged.addListener((c) => { if (c.unread) paint(c.unread.newValue); });
  chrome.runtime.sendMessage({ type: "refresh" });
})();
