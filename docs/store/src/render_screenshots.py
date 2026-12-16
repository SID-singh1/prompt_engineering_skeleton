"""Render the five Chrome Web Store screenshots (1280x800 PNGs).

Captures the real content.js on the pill harness (server faked) at 2x, then
sets each capture on a branded 1280x800 slide with a headline.
    pip install playwright
    python docs/store/src/render_screenshots.py
Writes docs/store/src/raw/*.png (the captures) and docs/store/screenshots/*.png.
"""
import json
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / "scripts"))
from check_card_styles import serve  # noqa: E402

STORE = ROOT / "docs" / "store"
RAW = STORE / "src" / "raw"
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
CONTEXT = {
    "selected_prompts": [],
    "auto_matched_prompts": [
        {"id": "p1", "title": "Code review template", "content": "Review this diff like a senior engineer: correctness first.", "score": 0.62},
        {"id": "p4", "title": "Bug report triage", "content": "List the likely root causes ranked by probability.", "score": 0.41},
    ],
    "passive_patterns": [{"original": "sort dicts python", "refined": "Show me how to sort a list of dicts by key in Python.", "score": 0.33}],
}

# name, raw capture, crop (x, y, w, h in CSS px of the capture), layout, headline, subline
SLIDES = [
    ("1-rewrite", "card", (230, 420, 812, 372), "wide",
     "You mumble. We do the <b>heavy lifting.</b>",
     "Type half a thought and press ⊕ in ChatGPT, Claude, Gemini, Perplexity or Grok. Read the rewrite, then replace your draft."),
    ("2-context", "context", (230, 302, 812, 490), "wide",
     "Stop repeating yourself <b>to AI.</b>",
     "Your saved prompts shape every rewrite, and the card names the ones it used. Leave any out and retry."),
    ("3-slash", "slash", (230, 560, 812, 230), "wide",
     "Your saved prompts, one // away.",
     "Type // in any chat and drop in the prompt you keep retyping."),
    ("4-save", "save", (372, 24, 756, 254), "wide",
     "Save any text as context.",
     "Select part of an answer and keep it to shape later rewrites."),
    ("5-library", "library", (1040, 244, 388, 512), "side",
     "Every prompt, one library.",
     "Search, tag and insert your saved prompts, or tick them as context for the next rewrite. Your History is one tab away."),
]


def capture(base):
    harness = f"{base}/extension/tests/pill-harness.html"
    RAW.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        pg = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=2)

        def fresh():
            pg.goto(harness)
            pg.evaluate("sessionStorage.clear()")
            pg.evaluate("localStorage.setItem('pm', JSON.stringify(%s))" % json.dumps({
                "pm_data_consent_v1": True, "token": TOKEN, "user_id": "u1", "email": "u@example.com",
                "pm_tips": {"meet": 1, "card": 1, "save": 1, "slash": 1}, "pm_stats": {"rewrites": 3}}))
            pg.reload()
            pg.wait_for_selector("#pm-trigger")
            pg.wait_for_timeout(900)
            pg.evaluate("closeCard(); document.getElementById('ctl')?.remove(); document.getElementById('pm-tip')?.remove()")
            pg.evaluate("(html) => { document.querySelector('[data-message-author-role=\"user\"]').closest('p').parentElement.innerHTML = html; }", CHAT)

        def shot(name):
            pg.screenshot(path=str(RAW / f"{name}.png"))

        fresh()
        pg.click("#composer")
        pg.keyboard.type(DRAFT)
        pg.evaluate("""(ctx) => {
          H.type(%s); H.stream();
          finalizeStreamingModal({ enhanced: H.DRAFT, original: %s, log_id: "log_1", mode: "deep", latency: 1.1,
            context_used: { selected: 0, auto_matched: 2 }, context_details: ctx });
        }""" % (json.dumps(DRAFT), json.dumps(DRAFT)), CONTEXT)
        pg.wait_for_timeout(600)
        pg.mouse.move(5, 5)
        shot("card")

        pg.click("#pm-card-used-toggle")
        pg.click("#pm-card-used-list [data-pm-drop='p4']")
        pg.click("#pm-card-used-list [data-pm-drop='p:0']")
        pg.wait_for_timeout(400)
        pg.mouse.move(5, 5)
        shot("context")

        fresh()
        pg.click("#composer")
        pg.keyboard.type("Before I merge, can you ")
        pg.keyboard.type("//rev", delay=60)
        pg.wait_for_selector("#pm-caret .pm-caret-row", timeout=5000)
        pg.wait_for_timeout(300)
        shot("slash")

        fresh()
        para = pg.locator("xpath=(//p[b[@data-message-author-role='user']])[2]/following-sibling::p[1]")
        box = para.bounding_box()
        pg.mouse.move(box["x"] + 2, box["y"] + 4)
        pg.mouse.down()
        pg.mouse.move(box["x"] + box["width"] - 6, box["y"] + box["height"] - 4, steps=8)
        pg.mouse.up()
        pg.wait_for_timeout(400)
        shot("save")

        pg.set_viewport_size({"width": 1440, "height": 900})
        pg.goto(harness)
        pg.wait_for_function("document.getElementById('pm-trigger') && document.getElementById('pm-library')")
        pg.wait_for_timeout(300)
        pg.keyboard.press("Meta+Shift+L")
        pg.wait_for_selector("#pm-library:not([hidden])")
        pg.wait_for_function("!document.querySelector('#pm-library .pm-lib-skeleton')")
        pg.keyboard.press("Enter")                 # tick the first saved prompt as context
        pg.mouse.move(300, 150)
        pg.wait_for_timeout(400)
        shot("library")
        b.close()


def slide_html(base, raw, crop, layout, head, sub):
    x, y, w, h = crop
    full_w = 1440 if raw == "library" else 1280
    full_h = 900 if raw == "library" else 800
    box_w, box_h = (1120, 540) if layout == "wide" else (520, 640)
    s = min(box_w / w, box_h / h)
    img = (f'<div class="shot" style="width:{w * s:.0f}px;height:{h * s:.0f}px;'
           f'background-image:url({base}/docs/store/src/raw/{raw}.png);'
           f'background-size:{full_w * s:.0f}px {full_h * s:.0f}px;'
           f'background-position:-{x * s:.0f}px -{y * s:.0f}px"></div>')
    text = (f'<div class="brand"><img src="{base}/docs/store/store-icon-128.png"><span>Say<i>Less</i></span></div>'
            f'<h1>{head}</h1><p>{sub}</p>')
    return f"""<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&family=Geist:wght@400;500;600&display=block" rel="stylesheet"><style>
*{{margin:0;box-sizing:border-box}}
body{{width:1280px;height:800px;overflow:hidden;font-family:"Geist","Segoe UI",system-ui,sans-serif;color:#121210;
  background:radial-gradient(circle at 1px 1px,rgba(18,18,16,.1) 1px,transparent 0) 0 0/24px 24px,#f3efe4}}
.brand{{display:flex;align-items:center;gap:10px;font-family:"Bricolage Grotesque",sans-serif;font-size:24px;font-weight:800;letter-spacing:-.045em}}
.brand i{{font-style:normal;font-weight:400}}
.brand img{{width:30px;height:30px;margin:-3px;border-radius:8px;box-shadow:0 0 0 2px #121210,2px 2px 0 2px #121210}}
h1{{font-family:"Bricolage Grotesque",sans-serif;font-size:50px;line-height:1;font-weight:800;letter-spacing:-.045em;margin-top:18px}}
h1 b{{font-weight:800;background:linear-gradient(transparent 52%,#c8ff3d 52%,#c8ff3d 94%,transparent 94%)}}
p{{font-size:21px;line-height:1.4;color:#44433d;margin-top:12px}}
.shot{{border-radius:16px;background-repeat:no-repeat;border:3px solid #121210;box-shadow:8px 8px 0 #121210}}
.wide{{padding:48px 80px 0}} .wide .stage{{position:absolute;left:0;right:0;top:236px;bottom:28px;display:flex;justify-content:center;align-items:center}}
.side{{display:flex;align-items:center;gap:64px;height:800px;padding:0 80px}} .side .copy{{flex:1}} .side h1{{font-size:52px}}
</style><body>{
        f'<div class="wide">{text}<div class="stage">{img}</div></div>' if layout == "wide"
        else f'<div class="side"><div class="copy">{text}</div>{img}</div>'
    }</body>"""


def main():
    httpd = serve()
    base = f"http://127.0.0.1:{httpd.server_port}"
    capture(base)
    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        pg = b.new_page(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
        for name, raw, crop, layout, head, sub in SLIDES:
            pg.set_content(slide_html(base, raw, crop, layout, head, sub))
            pg.wait_for_load_state("networkidle")
            pg.evaluate("document.fonts.ready")
            pg.screenshot(path=str(STORE / "screenshots" / f"0{name}-1280x800.png"))
        b.close()
    print(sorted(x.name for x in (STORE / "screenshots").glob("*.png")))


if __name__ == "__main__":
    main()
