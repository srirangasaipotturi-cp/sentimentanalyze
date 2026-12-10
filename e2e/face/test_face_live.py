# Live check: run with `python3 e2e/face/test_face_live.py` while the dev server runs on :8080. Uses real AI calls.
import asyncio, pathlib, re
from playwright.async_api import async_playwright, expect
CLIP = str(pathlib.Path(__file__).with_name("smile.mp4"))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(viewport={"width":1280,"height":1800})
        await pg.goto("http://localhost:8080/video")
        await pg.locator("input[type=file]").set_input_files(CLIP)
        await pg.get_by_role("button",name="Analyze video").click()
        card=pg.locator(".glass").filter(has=pg.get_by_role("heading",name="Facial expressions",exact=True))
        await expect(card).to_be_visible(timeout=150000)
        await expect(card.get_by_text(re.compile(r"Faces found in [1-9]\d* of 8 frames"))).to_be_visible()
        await expect(card.locator(".recharts-bar-rectangle path").first).to_be_visible()
        caps=pg.locator("figcaption")
        await expect(caps).to_have_count(8)
        texts=await caps.all_inner_texts()
        happy=[t for t in texts if re.search(r"happy \d+%", t)]
        assert len(happy)>=6, texts
        scores=[int(re.search(r"happy (\d+)%",t).group(1)) for t in happy]
        assert min(scores)>=50, scores
        overall=pg.locator(".glass").filter(has=pg.get_by_role("heading",name="Overall",exact=True))
        await expect(overall.get_by_text("Positive",exact=True).first).to_be_visible()
        await expect(overall.get_by_text("Visual branch used")).to_be_visible()
        print(texts); print(await card.inner_text())
        await b.close()
asyncio.run(main())
