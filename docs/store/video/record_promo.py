"""Record the real extension for the promo videos (store film, vertical, square).

Like record_scenes.py, but at 2x for sharp zooms, in two window shapes, and
with a map of each scene so the edit can follow the action without guessing:
    python docs/store/video/record_promo.py
Writes docs/store/video/remotion/public/rec/*.mp4 and meta.json. For every
scene meta.json holds its length, the time of each click, keystroke and pop-up
(for sounds), named cues ("card", "ready", ...) and the on-screen boxes of the
composer, the pill and the card (for the camera). Needs ffmpeg (on PATH, or `pip install imageio-ffmpeg`).

  wide (1280x720):    rewrite, styles, context, reuse   -> the 16:9 store film
  compact (800x640):  m-rewrite, m-slash                -> vertical and square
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

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(HERE))
from check_card_styles import serve  # noqa: E402
from ff import ffmpeg  # noqa: E402
from record_scenes import CHAT, CONTEXT, DRAFT, RETRIED, REWRITE, TOKEN  # noqa: E402

OUT = HERE / "remotion" / "public" / "rec"
DSF = 2
# The compact window: the mock chat page without its sidebar, the message box
# wider, the user's messages as bubbles. Only the test page is restyled; the
# extension's own interface is untouched.
COMPACT_CSS = """
.side{display:none}
.msgs{left:0;bottom:100px;padding:26px 30px}
.msgs p{max-width:none;font-size:15px}
.msgs p:has(> b[data-message-author-role]){text-align:right}
.msgs b[data-message-author-role]{display:inline-block;background:#2b2b30;padding:9px 15px;border-radius:18px;font-weight:500}
form{left:24px;transform:none;width:calc(100% - 170px);bottom:22px}
"""
M_CHAT = ('<p><b data-message-author-role="user">my ceiling has been leaking since monday</b></p>'
          "<p>Sorry to hear that. Tell your landlord in writing, so there is a record. Want help with the message?</p>")
# The landlord pair is the harness's own sample history entry (harness-shim.js).
M_DRAFT = "write email to landlord about leak"
M_REWRITE = "Draft a polite but firm email to my landlord reporting a ceiling leak, asking for a repair date this week."
# A visible pointer with a ring on each click: headless Chrome draws none.
CURSOR = """(() => {
  const st = document.createElement('style');
  st.textContent = '@keyframes rec-ring{from{transform:translate(-50%,-50%) scale(.3);opacity:.9}to{transform:translate(-50%,-50%) scale(1);opacity:0}}';
  document.head.appendChild(st);
  const c = document.createElement('div'); c.id = 'rec-cursor';
  c.innerHTML = '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 9.5-6.6 1.4L9 20z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>';
  Object.assign(c.style, { position: 'fixed', left: '-40px', top: '-40px', zIndex: 2147483647, pointerEvents: 'none',
    transition: 'transform .12s ease', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,.5))' });
  document.documentElement.appendChild(c);
  addEventListener('mousemove', e => { c.style.left = e.clientX - 4 + 'px'; c.style.top = e.clientY - 2 + 'px'; }, true);
  addEventListener('mousedown', e => {
    c.style.transform = 'scale(.82)';
    const r = document.createElement('div');
    Object.assign(r.style, { position: 'fixed', left: e.clientX + 'px', top: e.clientY + 'px', width: '54px', height: '54px',
      borderRadius: '50%', border: '2px solid #50C8A8', zIndex: 2147483646, pointerEvents: 'none', animation: 'rec-ring .5s ease-out forwards' });
    document.documentElement.appendChild(r); setTimeout(() => r.remove(), 520);
  }, true);
  addEventListener('mouseup', () => { c.style.transform = ''; }, true);
})()"""
META = {}


class Recorder:
    def __init__(self, page, css_w, css_h):
        self.page, self.css = page, (css_w, css_h)
        self.frames, self.marks, self.cues, self.boxes, self.cdp = [], [], {}, {}, None

    def mark(self, kind):
        self.marks.append((time.time(), kind))

    def cue(self, name):
        self.cues[name] = time.time()

    async def box(self, name, sel):
        b = await self.page.locator(sel).first.bounding_box()
        self.boxes[name] = {k: round(v, 1) for k, v in zip("xywh", (b["x"], b["y"], b["width"], b["height"]))}

    async def start(self):
        self.frames, self.marks, self.cues, self.boxes = [], [], {}, {}
        self.cdp = await self.page.context.new_cdp_session(self.page)

        def on_frame(ev):
            self.frames.append((ev["metadata"]["timestamp"], ev["data"]))
            asyncio.ensure_future(self.cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]}))
        self.cdp.on("Page.screencastFrame", on_frame)
        await self.cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 90,
                                                     "maxWidth": self.css[0] * DSF, "maxHeight": self.css[1] * DSF})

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
        w, h = self.css[0] * DSF, self.css[1] * DSF
        # A short GOP: the edit seeks to single frames, and long GOPs make that slow.
        subprocess.run([ffmpeg(), "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(tmp / "list.txt"),
                        "-vf", f"fps=30,scale={w}:{h}:flags=lanczos,format=yuv420p", "-c:v", "libx264",
                        "-crf", "14", "-preset", "slow", "-g", "10", str(OUT / f"{name}.mp4")], check=True)
        shutil.rmtree(tmp)
        t0 = self.frames[0][0]
        META[name] = {
            "dur": round(end - t0, 3), "cssW": self.css[0], "cssH": self.css[1],
            "events": [{"t": round(t - t0, 3), "kind": k} for t, k in self.marks if t >= t0],
            "cues": {k: round(max(t - t0, 0), 3) for k, t in self.cues.items()},
            "boxes": self.boxes,
        }
        (OUT / "meta.json").write_text(json.dumps(META, indent=1))
        print(f"{name}.mp4: {len(self.frames)} frames over {end - t0:.1f}s, cues {sorted(self.cues)}")


async def glide(pg, x, y, ms=600):
    await pg.mouse.move(x, y, steps=max(8, ms // 16))


async def type_keys(rec, text, delay):
    for ch in text:
        rec.mark("key")
        await rec.page.keyboard.type(ch)
        await rec.page.wait_for_timeout(delay)


async def click_el(rec, sel, ms=600):
    pg = rec.page
    box = await pg.locator(sel).first.bounding_box()
    await glide(pg, box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, ms)
    await pg.wait_for_timeout(180)
    rec.mark("click")
    await pg.mouse.down()
    await pg.wait_for_timeout(90)
    await pg.mouse.up()


async def fresh(pg, url, chat, rewrite, delay=55, css=""):
    await pg.goto(url)
    await pg.evaluate("sessionStorage.clear()")
    await pg.evaluate("localStorage.setItem('pm', JSON.stringify(%s))" % json.dumps({
        "pm_data_consent_v1": True, "token": TOKEN, "user_id": "u1", "email": "u@example.com",
        "pm_tips": {"meet": 1, "card": 1, "save": 1, "slash": 1, "select": 1}, "pm_stats": {"rewrites": 3}}))
    await pg.reload()
    await pg.wait_for_selector("#pm-trigger")
    await pg.wait_for_timeout(900)
    await pg.evaluate("closeCard(); document.getElementById('ctl')?.remove(); document.getElementById('pm-tip')?.remove()")
    if css:
        await pg.add_style_tag(content=css)
    await pg.evaluate("(html) => { document.querySelector('.msgs').innerHTML = html; }", chat)
    await pg.evaluate("([a, d]) => { FAKE.text.deep = a; FAKE.delay = d; }", [rewrite, delay])
    await pg.evaluate(CURSOR)
    await pg.evaluate("window.dispatchEvent(new Event('resize'))")
    vp = pg.viewport_size
    await pg.mouse.move(vp["width"] * 0.8, vp["height"] * 0.5)
    await pg.wait_for_timeout(400)


async def open_card(pg, draft, rewrite, ctx=None):
    """A finished rewrite on the card, without recording how it got there."""
    await pg.evaluate("""([d, r, ctx]) => {
      H.type(d); H.stream();
      finalizeStreamingModal(Object.assign({ enhanced: r, original: d, log_id: "log_1", mode: "deep", latency: 1.1 },
        ctx ? { context_used: { selected: 0, auto_matched: 2 }, context_details: ctx } : {}));
    }""", [draft, rewrite, ctx])
    await pg.wait_for_timeout(700)


async def scene_rewrite(rec, name, draft, key_delay):
    """A rough draft, one click, the rewrite streams in, Replace draft."""
    pg = rec.page
    await rec.start()
    await pg.wait_for_timeout(450)
    await rec.box("composer", "form")
    await rec.box("pill", "#pm-trigger")
    await click_el(rec, "#composer", 450)
    rec.cue("type")
    await type_keys(rec, draft, key_delay)
    rec.cue("typed")
    await pg.wait_for_timeout(450)
    await rec.box("pill", "#pm-trigger")
    await click_el(rec, "#pm-trigger", 650)
    rec.cue("improve")
    await pg.wait_for_selector("#pm-card")
    rec.mark("whoosh")
    rec.cue("card")
    await pg.wait_for_function("typeof cardState !== 'undefined' && cardState === 'ready'", timeout=15000)
    rec.cue("ready")
    await pg.wait_for_timeout(300)
    await rec.box("card", "#pm-card")
    await pg.wait_for_timeout(1400)
    await click_el(rec, "#pm-card button:has-text('Replace draft')", 650)
    rec.cue("replace")
    await pg.wait_for_timeout(1700)
    await rec.box("composer2", "form")
    await rec.stop(name)


async def main():
    httpd = serve()
    url = f"http://127.0.0.1:{httpd.server_port}/extension/tests/pill-harness.html"
    async with async_playwright() as p:
        b = await p.chromium.launch(channel="chrome", headless=True)

        # ---- wide: the store film ----
        pg = await b.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=DSF)
        rec = Recorder(pg, 1280, 720)

        await fresh(pg, url, CHAT, REWRITE)
        await scene_rewrite(rec, "rewrite", DRAFT, 24)

        # Other styles: Shorter, then Open-ended; every version stays on the card.
        await fresh(pg, url, CHAT, REWRITE)
        await open_card(pg, DRAFT, REWRITE)
        await rec.start()
        await pg.wait_for_timeout(350)
        await rec.box("card", "#pm-card")
        await click_el(rec, "#pm-card [data-pm-style='quick']", 550)
        rec.cue("shorter")
        await pg.wait_for_timeout(250)
        await pg.wait_for_function("cardState === 'ready'", timeout=15000)
        rec.cue("short-ready")
        await pg.wait_for_timeout(1100)
        await click_el(rec, "#pm-card [data-pm-style='creative']", 500)
        rec.cue("open")
        await pg.wait_for_timeout(250)
        await pg.wait_for_function("cardState === 'ready'", timeout=15000)
        rec.cue("open-ready")
        await pg.wait_for_timeout(300)
        await rec.box("card2", "#pm-card")
        await pg.wait_for_timeout(1300)
        await rec.stop("styles")

        # What shaped it: leave two saved prompts out and retry.
        await fresh(pg, url, CHAT, REWRITE)
        await open_card(pg, DRAFT, REWRITE, CONTEXT)
        await pg.evaluate("(r) => { FAKE.text.deep = r; }", RETRIED)
        await rec.start()
        await pg.wait_for_timeout(250)
        await click_el(rec, "#pm-card-used-toggle", 500)
        rec.cue("list")
        await pg.wait_for_timeout(500)
        await rec.box("card", "#pm-card")
        await click_el(rec, "#pm-card-used-list [data-pm-drop='p4']", 450)
        await pg.wait_for_timeout(250)
        await click_el(rec, "#pm-card-used-list [data-pm-drop='p:0']", 350)
        await pg.wait_for_timeout(450)
        await click_el(rec, "#pm-card-retry-ctx", 500)
        rec.mark("whoosh")
        rec.cue("retry")
        await pg.wait_for_timeout(300)
        await pg.wait_for_function("cardState === 'ready'", timeout=15000)
        rec.cue("ready")
        await pg.wait_for_timeout(300)
        await rec.box("card2", "#pm-card")
        await pg.wait_for_timeout(1200)
        await rec.stop("context")

        # Save part of an answer, then bring a saved prompt back with //.
        await fresh(pg, url, CHAT, REWRITE)
        para = pg.locator("xpath=(//p[b[@data-message-author-role='user']])[2]/following-sibling::p[1]")
        pb = await para.bounding_box()
        await rec.start()
        await pg.wait_for_timeout(350)
        rec.boxes["para"] = {k: round(v, 1) for k, v in zip("xywh", (pb["x"], pb["y"], pb["width"], pb["height"]))}
        await rec.box("composer", "form")
        await glide(pg, pb["x"] + 2, pb["y"] + 5, 450)
        await pg.mouse.down()
        await pg.mouse.move(pb["x"] + pb["width"] - 6, pb["y"] + pb["height"] - 5, steps=40)
        await pg.mouse.up()
        rec.cue("selected")
        await pg.wait_for_timeout(650)
        await click_el(rec, "#pm-select-save", 550)
        rec.cue("save")
        await pg.wait_for_timeout(150)
        rec.mark("pop")
        await pg.wait_for_timeout(1000)
        await click_el(rec, "#composer", 550)
        rec.cue("type")
        await type_keys(rec, "Before I merge, can you ", 40)
        await type_keys(rec, "//rev", 110)
        await pg.wait_for_selector("#pm-caret .pm-caret-row", timeout=5000)
        rec.mark("pop")
        rec.cue("menu")
        await rec.box("menu", "#pm-caret")
        await pg.wait_for_timeout(950)
        rec.mark("click")
        rec.cue("insert")
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(1700)
        await rec.stop("reuse")
        await pg.close()

        # ---- compact: vertical and square ----
        pg = await b.new_page(viewport={"width": 800, "height": 640}, device_scale_factor=DSF)
        rec = Recorder(pg, 800, 640)

        await fresh(pg, url, M_CHAT, M_REWRITE, delay=75, css=COMPACT_CSS)
        await scene_rewrite(rec, "m-rewrite", M_DRAFT, 45)

        # // lists the saved prompts where you type; a few letters pick one.
        await fresh(pg, url, M_CHAT, M_REWRITE, css=COMPACT_CSS)
        await rec.start()
        await pg.wait_for_timeout(350)
        await rec.box("composer", "form")
        await click_el(rec, "#composer", 450)
        rec.cue("type")
        await type_keys(rec, "//", 140)
        await pg.wait_for_selector("#pm-caret .pm-caret-row", timeout=5000)
        rec.mark("pop")
        rec.cue("menu")
        await pg.wait_for_timeout(300)
        await rec.box("menu", "#pm-caret")
        await pg.wait_for_timeout(900)
        await type_keys(rec, "exp", 150)
        await pg.wait_for_timeout(700)
        rec.mark("click")
        rec.cue("insert")
        await pg.keyboard.press("Enter")
        await pg.wait_for_timeout(1600)
        await rec.stop("m-slash")
        await b.close()


if __name__ == "__main__":
    asyncio.run(main())
