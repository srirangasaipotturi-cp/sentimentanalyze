# Live check: run with `python3 e2e/speech/test_speech_live.py` while the dev server runs on :8080. Uses real AI calls.
import asyncio
from playwright.async_api import async_playwright, expect
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":1280,"height":1800})
        await pg.goto("http://localhost:8080/video")
        await pg.locator("input[type=file]").set_input_files(str(__import__("pathlib").Path(__file__).with_name("review.mp4")))
        await pg.get_by_role("button",name="Analyze video").click()
        card=pg.locator(".glass").filter(has=pg.get_by_role("heading",name="Speech",exact=True))
        await expect(card).to_be_visible(timeout=150000)
        await expect(card.get_by_text("Positive",exact=True).first).to_be_visible()
        await expect(card.get_by_text("Transcript",exact=True)).to_be_visible()
        await expect(card.locator("blockquote")).to_contain_text("camera", ignore_case=True)
        await expect(card.get_by_text("Negative",exact=True)).to_be_visible()
        await expect(card.locator("span.rounded-md").first).to_be_visible()
        print(await card.inner_text())
        await pg.screenshot(path="/tmp/speech-result.png", full_page=True)
        await b.close()
asyncio.run(main())
