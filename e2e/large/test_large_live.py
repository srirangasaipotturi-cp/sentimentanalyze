# Live check: run with `python3 e2e/large/test_large_live.py` while the dev server runs on :8080. Uses real AI calls.
# Builds a ~38 MB / 60 s clip (above the 25 MB speech-service cap) from the speech test's audio,
# uploads it, and checks speech is still transcribed from the audio track the browser extracts.
import asyncio, pathlib, subprocess
from playwright.async_api import async_playwright, expect

CLIP = pathlib.Path("/tmp/large-video-clip.mp4")
SRC = pathlib.Path(__file__).with_name("..").joinpath("speech", "review.mp4")


def build():
    subprocess.run(
        ["ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", "testsrc2=size=1280x720:rate=30",
         "-stream_loop", "-1", "-i", str(SRC), "-map", "0:v", "-map", "1:a",
         "-c:v", "libx264", "-b:v", "5000k", "-preset", "ultrafast", "-pix_fmt", "yuv420p",
         "-c:a", "aac", "-b:a", "128k", "-t", "60", str(CLIP)],
        check=True,
    )


async def main():
    build()
    size = CLIP.stat().st_size
    assert size > 25 * 1024 * 1024, f"clip must exceed the 25 MB speech cap, got {size} bytes"
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1280, "height": 1800})
        await pg.goto("http://localhost:8080/video")
        await pg.wait_for_timeout(1500)
        await expect(pg.get_by_text("MP4, MOV or AVI · up to 500 MB")).to_be_visible()
        btn = pg.get_by_role("button", name="Analyze video")

        # A file above the cap is refused with a message, and nothing is analyzed.
        over = pathlib.Path("/tmp/over-cap-video.mp4")
        subprocess.run(["truncate", "-s", "501M", str(over)], check=True)
        await pg.locator("input[type=file]").set_input_files(str(over))
        await expect(pg.get_by_text("Videos must be 500 MB or smaller.")).to_be_visible(timeout=10000)
        await expect(btn).to_be_disabled()

        await pg.locator("input[type=file]").set_input_files(str(CLIP))
        try:
            # The page can still be hydrating when the file is chosen, which drops the change event.
            await expect(btn).to_be_enabled(timeout=10000)
        except AssertionError:
            await pg.locator("input[type=file]").set_input_files(str(CLIP))
            await expect(btn).to_be_enabled(timeout=10000)
        await btn.click()
        card = pg.locator(".glass").filter(has=pg.get_by_role("heading", name="Speech", exact=True))
        await expect(card).to_be_visible(timeout=240000)
        await expect(card.locator("blockquote")).to_contain_text("camera", ignore_case=True)
        await expect(card.get_by_text("Positive", exact=True).first).to_be_visible()
        print("clip size MB:", round(size / 1024 / 1024, 1))
        print(await card.inner_text())
        await b.close()


asyncio.run(main())
