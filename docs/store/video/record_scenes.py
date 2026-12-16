"""Record the real extension, in real time, for the product video.

Drives the real content.js on the pill harness (server and AI provider faked)
and records each scene with Chrome's screencast at 1920x1080, then turns the
frames into constant-30fps MP4s for the Remotion edit:
    pip install playwright
    python docs/store/video/record_scenes.py
Writes docs/store/video/remotion/public/scenes/{rewrite,context,reuse}.mp4,
and events.json: when each click, keystroke and pop-up happened in each
scene, so the edit can put a sound on it.
Needs ffmpeg (on PATH, or `pip install imageio-ffmpeg`).
"""
import asyncio
import base64
import json
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from check_card_styles import serve  # noqa: E402
from ff import ffmpeg  # noqa: E402

OUT = Path(__file__).resolve().parent / "remotion" / "public" / "scenes"
TOKEN = "eyJhbGciOiJub25lIn0.eyJleHAiOjQxMDI0NDQ4MDAsInN1YiI6InUxIn0.x"
DRAFT = "hw do i sort a list of dicts by a key in python, some dont have the key"
CHAT = (
    '<p><b data-message-author-role="user">i have a list of user records from an api, each is a dict</b></p>'
    "<p>Got it. Each record is a Python dictionary, so you can filter, group or sort them with plain list operations. "
    "What would you like to do with them?</p>"
    '<p><b data-message-author-role="user">first i want them in order of signup date</b></p>'
    "<p>Use sorted() with a key function that reads the signup date. Records missing the field need a rule: "
    "put them first, put them last, or leave them out.</p>"
)
REWRITE = ("Show me how to sort a list of dictionaries in Python by a specific key, handling cases where some "
           "dictionaries might not have that key. Provide a robust solution that avoids KeyError, explain the choice "
           "between a default value and filtering, and include a short code example.")
RETRIED = ("Show me how to sort a list of dictionaries in Python by a specific key, handling cases where some "
           "dictionaries might not have that key. Explain the choice between a default value and filtering, and "
           "include a short code example.")
CONTEXT = {
    "selected_prompts": [],
    "auto_matched_prompts": [
        {"id": "p1", "title": "Code review template", "content": "Review this diff like a senior engineer: correctness first.", "score": 0.62},
        {"id": "p4", "title": "Bug report triage", "content": "List the likely root causes ranked by probability.", "score": 0.41},
    ],
    "passive_patterns": [{"original": "sort dicts python", "refined": "Show me how to sort a list of dicts by key in Python.", "score": 0.33}],
}
# A visible pointer: headless Chrome draws none, and a viewer needs to see what is clicked.
CURSOR = """(() => {
  const c = document.createElement('div'); c.id = 'rec-cursor';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.4L9 20z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  Object.assign(c.style, { position: 'fixed', left: '-40px', top: '-40px', zIndex: 2147483647, pointerEvents: 'none',
    transition: 'transform .12s ease', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.5))' });
  document.documentElement.appendChild(c);
  addEventListener('mousemove', e => { c.style.left = e.clientX - 4 + 'px'; c.style.top = e.clientY - 2 + 'px'; }, true);
  addEventListener('mousedown', () => { c.style.transform = 'scale(.82)'; }, true);
  addEventListener('mouseup', () => { c.style.transform = ''; }, true);
})()"""


class Recorder:
    def __init__(self, page):
        self.page, self.frames, self.cdp = page, [], None
        self.marks, self.events = [], {}

    def mark(self, kind):
        self.marks.append((time.time(), kind))

    async def start(self):
        self.frames, self.marks = [], []
        self.cdp = await self.page.context.new_cdp_session(self.page)

        def on_frame(ev):
            self.frames.append((ev["metadata"]["timestamp"], ev["data"]))
            asyncio.ensure_future(self.cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]}))
        self.cdp.on("Page.screencastFrame", on_frame)
        await self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "maxWidth": 1920, "maxHeight": 1080})

    async def stop(self, name):
        await self.page.wait_for_timeout(200)
        end = time.time()  # the screencast sends frames only on change: hold the last one until now
        await self.cdp.send("Page.stopScreencast")
        await self.cdp.detach()
        tmp = Path(tempfile.mkdtemp())
        lines = []
        for i, (ts, data) in enumerate(self.frames):
            f = tmp / f"{i:05d}.jpg"
            f.write_bytes(base64.b64decode(data))
            nxt = self.frames[i + 1][0] if i + 1 < len(self.frames) else end
            lines += [f"file '{f.as_posix()}'", f"duration {max(nxt - ts, 0.001):.4f}"]
        lines.append(f"file '{(tmp / f'{len(self.frames) - 1:05d}.jpg').as_posix()}'")
        (tmp / "list.txt").write_text("\n".join(lines))
        OUT.mkdir(parents=True, exist_ok=True)
        subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"),
                        "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264",
                        "-crf", "16", "-preset", "slow", str(OUT / f"{name}.mp4")], check=True)
        shutil.rmtree(tmp)
        t0 = self.frames[0][0]
        self.events[name] = [{"t": round(t - t0, 3), "kind": k} for t, k in self.marks if t >= t0]
        (OUT / "events.json").write_text(json.dumps(self.events, indent=1))
        span = end - t0
        print(f"{name}.mp4: {len(self.frames)} frames over {span:.1f}s")


async def glide(pg, x, y, ms=600):
    await pg.mouse.move(x, y, steps=max(8, ms // 16))


REC = None


async def type_keys(pg, text, delay):
    for ch in text:
        REC.mark("key")
        await pg.keyboard.type(ch)
        await pg.wait_for_timeout(delay)


async def click_el(pg, sel, ms=600):
    box = await pg.locator(sel).first.bounding_box()
    await glide(pg, box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, ms)
    await pg.wait_for_timeout(180)
    REC.mark("click")
    await pg.mouse.down()
    await pg.wait_for_timeout(90)
    await pg.mouse.up()


async def fresh(pg, url):
    await pg.goto(url)
    await pg.evaluate("sessionStorage.clear()")
    await pg.evaluate("localStorage.setItem('pm', JSON.stringify(%s))" % json.dumps({
        "pm_data_consent_v1": True, "token": TOKEN, "user_id": "u1", "email": "u@example.com",
        "pm_tips": {"meet": 1, "card": 1, "save": 1, "slash": 1, "select": 1}, "pm_stats": {"rewrites": 3}}))
    await pg.reload()
    await pg.wait_for_selector("#pm-trigger")
    await pg.wait_for_timeout(900)
    await pg.evaluate("closeCard(); document.getElementById('ctl')?.remove(); document.getElementById('pm-tip')?.remove()")
    await pg.evaluate("(html) => { document.querySelector('[data-message-author-role=\"user\"]').closest('p').parentElement.innerHTML = html; }", CHAT)
    await pg.evaluate("([a, b]) => { FAKE.text.deep = a; FAKE.delay = 55; window.__retried = b; }", [REWRITE, RETRIED])
    await pg.evaluate(CURSOR)
    await pg.mouse.move(1100, 420)


async def main():
    httpd = serve()
    url = f"http://127.0.0.1:{httpd.server_port}/extension/tests/pill-harness.html"
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True)
        pg = await b.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1.5)
        global REC
        rec = REC = Recorder(pg)

        # 1. A rough draft, one click, the rewrite streams in, Replace draft.
        await fresh(pg, url)
        await rec.start()
        await pg.wait_for_timeout(500)
        await click_el(pg, "#composer", 500)
        await type_keys(pg, DRAFT, 26)
        await pg.wait_for_timeout(500)
        await click_el(pg, "#pm-trigger", 700)
        await pg.wait_for_selector("#pm-card")
        rec.mark("whoosh")
        await pg.wait_for_function("typeof cardState !== 'undefined' && cardState === 'ready'", timeout=15000)
        await pg.wait_for_timeout(1700)
        await click_el(pg, "#pm-card button:has-text('Replace draft')", 700)
        await pg.wait_for_timeout(1600)
        await rec.stop("rewrite")

        # 2. What shaped it: leave two saved prompts out and retry.
        await fresh(pg, url)
        await pg.evaluate("""([d, r, ctx]) => {
          H.type(d); H.stream();
          finalizeStreamingModal({ enhanced: r, original: d, log_id: "log_1", mode: "deep", latency: 1.1,
            context_used: { selected: 0, auto_matched: 2 }, context_details: ctx });
          FAKE.text.deep = window.__retried;
        }""", [DRAFT, REWRITE, CONTEXT])
        await pg.wait_for_timeout(700)
        await rec.start()
        await pg.wait_for_timeout(250)
        await click_el(pg, "#pm-card-used-toggle", 500)
        await pg.wait_for_timeout(500)
        await click_el(pg, "#pm-card-used-list [data-pm-drop='p4']", 450)
        await pg.wait_for_timeout(250)
        await click_el(pg, "#pm-card-used-list [data-pm-drop='p:0']", 350)
        await pg.wait_for_timeout(450)
        await click_el(pg, "#pm-card-retry-ctx", 500)
        rec.mark("whoosh")
        await pg.wait_for_timeout(300)
        await pg.wait_for_function("cardState === 'ready'", timeout=15000)
        await pg.wait_for_timeout(1300)
        await rec.stop("context")

        # 3. Save part of an answer, then bring a saved prompt back with //.
        await fresh(pg, url)
        para = pg.locator("xpath=(//p[b[@data-message-author-role='user']])[2]/following-sibling::p[1]")
        box = await para.bounding_box()
        await rec.start()
        await pg.wait_for_timeout(400)
        await glide(pg, box["x"] + 2, box["y"] + 5, 500)
        await pg.mouse.down()
        await pg.mouse.move(box["x"] + box["width"] - 6, box["y"] + box["height"] - 5, steps=45)
        await pg.mouse.up()
        await pg.wait_for_timeout(700)
        await click_el(pg, "#pm-select-save", 600)
        await pg.wait_for_timeout(150)
        rec.mark("pop")
        await pg.wait_for_timeout(1100)
        await click_el(pg, "#composer", 600)
        await type_keys(pg, "Before I merge, can you ", 45)
        await type_keys(pg, "//rev", 120)
        await pg.wait_for_selector("#pm-caret .pm-caret-row", timeout=5000)
        rec.mark("pop")
        await pg.wait_for_timeout(1000)
        rec.mark("click")
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(1800)
        await rec.stop("reuse")
        await b.close()


if __name__ == "__main__":
    asyncio.run(main())
