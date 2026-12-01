"""Render docs/store/src/og.html to website/public/og.png (1200x630).

Run from the repository root with a Python that has Playwright:
    backend/venv/Scripts/python.exe docs/store/src/render_og.py
"""
import asyncio
from pathlib import Path

from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "docs" / "store" / "src" / "og.html"
OUTPUT = ROOT / "website" / "public" / "og.png"


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        page = await browser.new_page(viewport={"width": 1200, "height": 630})
        await page.goto(SOURCE.as_uri(), wait_until="networkidle")
        await page.evaluate("document.fonts.ready")
        await page.screenshot(path=str(OUTPUT))
        await browser.close()
    print(f"Wrote {OUTPUT}")


asyncio.run(main())
