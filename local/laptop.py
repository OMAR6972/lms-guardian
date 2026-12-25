"""Run LMS Guardian on a Windows laptop.  python local/laptop.py setup   (once), then Task Scheduler calls `run`.

Secrets are typed by the owner and stored outside the repo, encrypted with Windows DPAPI (only this Windows user can read them).
"""
import getpass
import os
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
STORE = Path(os.environ.get("LOCALAPPDATA") or Path.home()) / "LMSGuardian"
DATA = ["config.enc", "state.enc", "feeds"]
TASK = "LMSGuardian"
NOWINDOW = getattr(subprocess, "CREATE_NO_WINDOW", 0)


def dpapi(data, unprotect=False):
    import ctypes
    from ctypes import wintypes

    class Blob(ctypes.Structure):
        _fields_ = [("n", wintypes.DWORD), ("p", ctypes.POINTER(ctypes.c_char))]

    buf = ctypes.create_string_buffer(data, len(data))
    src = Blob(len(data), ctypes.cast(buf, ctypes.POINTER(ctypes.c_char)))
    out = Blob()
    fn = ctypes.windll.crypt32.CryptUnprotectData if unprotect else ctypes.windll.crypt32.CryptProtectData
    if not fn(ctypes.byref(src), None, None, None, None, 0, ctypes.byref(out)):
        raise OSError("Windows could not encrypt/decrypt the saved secrets")
    try:
        return ctypes.string_at(out.p, out.n)
    finally:
        ctypes.windll.kernel32.LocalFree(out.p)


def save_secret(name, value):
    STORE.mkdir(parents=True, exist_ok=True)
    (STORE / name).write_bytes(dpapi(value.encode()))


def load_secret(name):
    return dpapi((STORE / name).read_bytes(), unprotect=True).decode()


def owner_chat(key, root=ROOT):
    """The Telegram chat id is already in the bot's encrypted data, so it is not asked for."""
    from lms import vault
    cfg, _ = vault.load(str(root / "config.enc"), key)
    st, _ = vault.load(str(root / "state.enc"), key)
    owner = next(p["id"] for p in cfg["people"] if p.get("owner"))
    return str(st["chats"][owner])


def git(*args, root=ROOT):
    env = {**os.environ, "GIT_TERMINAL_PROMPT": "0"}
    return subprocess.run(["git", "-c", "user.name=OMAR6972", "-c", "user.email=OMAR6972@users.noreply.github.com", *args],
                          cwd=root, env=env, capture_output=True, text=True, timeout=180, creationflags=NOWINDOW)


def sync_down(root=ROOT):
    """Take the newest panel changes. Returns False (and changes nothing) when that is not possible."""
    r = git("pull", "--rebase", "-X", "theirs", root=root)
    if r.returncode:
        git("rebase", "--abort", root=root)
    return r.returncode == 0


def sync_up(root=ROOT):
    have = [p for p in DATA if (root / p).exists()]
    if git("status", "--porcelain", *have, root=root).stdout.strip():
        git("add", "-A", *have, root=root)
        git("commit", "-m", "chore: bot memory", root=root)
    # push whatever is waiting, including a commit an earlier run could not push
    for _ in range(3):
        if git("push", root=root).returncode == 0:
            return True
        if not sync_down(root):
            break
    return False


def run():
    env = {**os.environ,
           "DATA_KEY": load_secret("data_key"),
           "TELEGRAM_BOT_TOKEN": load_secret("bot_token"),
           "TELEGRAM_CHAT_ID": load_secret("chat_id"),
           # only used if the token the bot already saved gets rejected
           "LMS_TOKEN": load_secret("lms_token") if (STORE / "lms_token").exists() else "none",
           "PYTHONIOENCODING": "utf-8"}
    for k in ("LMS_USER", "LMS_PASS", "SIS_USER", "SIS_PASS"):
        env.pop(k, None)
    lines = []
    if not sync_down():
        lines.append("could not pull from GitHub; using the local copy")
    r = subprocess.run([sys.executable, "-m", "lms"], cwd=ROOT, env=env, capture_output=True, text=True,
                       encoding="utf-8", errors="replace", timeout=480, creationflags=NOWINDOW)
    lines += (r.stdout + r.stderr).strip().splitlines()
    if not sync_up():
        lines.append("could not push to GitHub")
    log = STORE / "bot.log"
    if log.exists() and log.stat().st_size > 500_000:
        log.unlink()
    with log.open("a", encoding="utf-8") as f:
        f.write("".join(f"{time.strftime('%d %b %H:%M')}  {x}\n" for x in lines))
    print("\n".join(lines))


def setup():
    print("Nothing you type here is shown on screen. Paste with a right click, then press Enter.\n")
    while True:
        key = getpass.getpass("DATA_KEY: ").strip()
        try:
            chat = owner_chat(key)
            break
        except Exception as e:  # noqa: BLE001
            print(f"That key did not open the bot's data ({type(e).__name__}). Try again.")
    save_secret("data_key", key)
    save_secret("chat_id", chat)
    save_secret("bot_token", getpass.getpass("Telegram bot token (BotFather > /mybots > your bot > API Token): ").strip())
    print("\nSigning in to GitHub if asked...")
    if git("push", "--dry-run").returncode:
        env = {**os.environ, "GIT_TERMINAL_PROMPT": "1"}
        if subprocess.run(["git", "push", "--dry-run"], cwd=ROOT, env=env).returncode:
            sys.exit("GitHub sign-in failed, so nothing was scheduled. Run setup again.")
    print("First run...\n")
    run()
    pyw = Path(sys.executable).with_name("pythonw.exe")
    command = f'"{pyw}" "{Path(__file__).resolve()}" run'
    if subprocess.run(["schtasks", "/Create", "/F", "/SC", "MINUTE", "/MO", "3", "/TN", TASK, "/TR", command]).returncode:
        sys.exit("Could not create the scheduled task.")
    print(f"\nDone. It now checks every 3 minutes. Log: {STORE / 'bot.log'}")
    print(f"To stop it:  schtasks /Delete /TN {TASK} /F")


if __name__ == "__main__":
    {"setup": setup, "run": run}[sys.argv[1] if len(sys.argv) > 1 else "run"]()
