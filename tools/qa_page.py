# -*- coding: utf-8 -*-
"""用 Playwright（驱动本机 Chrome）对本地页面做冒烟测试并截图。"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "pylib"))
from playwright.sync_api import sync_playwright

CHROME = r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
URL = "http://127.0.0.1:8000/"
SHOTS = ROOT / "build" / "shots"


def run():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=CHROME, headless=True, args=["--disable-gpu"])
        page = browser.new_page(viewport={"width": 1600, "height": 950})
        page.on("console", lambda m: errors.append("console:" + m.type + ":" + m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append("pageerror:" + str(e)))
        page.goto(URL + "?year=3000", wait_until="networkidle")
        page.wait_for_function("document.getElementById('boot').classList.contains('hide')")
        page.wait_for_timeout(800)
        print("title:", page.title())
        print("year:", page.inner_text("#roYear"), "|", page.inner_text("#roBp"), "|", page.inner_text("#roEra"))
        print("labels:", page.locator(".culture-label").count(), "site dots:", page.locator(".site-dot").count())
        print("info header:", page.inner_text("#info .info-h"))
        page.screenshot(path=str(SHOTS / "qa_overview_3000.png"))

        # 1) 点击文化 chip
        page.locator("#info .chip").first.click()
        page.wait_for_timeout(300)
        print("after chip click:", page.inner_text("#info .info-h"))
        page.screenshot(path=str(SHOTS / "qa_culture_detail.png"))
        # 2) 返回
        page.locator("#info [data-back]").click()
        page.wait_for_timeout(200)
        print("after back:", page.inner_text("#info .info-h"))

        # 3) 点击遗址列表
        page.locator("#info .site-list li").first.click()
        page.wait_for_timeout(700)
        print("after site click:", page.inner_text("#info .info-h"))
        page.screenshot(path=str(SHOTS / "qa_site_detail.png"))
        page.locator("#info [data-back]").click()

        # 4) 拖动时间轴到 ~20% 与底端
        box = page.locator("#track").bounding_box()
        cx = box["x"] + 30
        top = box["y"]
        h = box["height"]
        page.mouse.move(cx, top + h * 0.5)
        page.mouse.down()
        page.mouse.move(cx, top + h * 0.2, steps=8)
        page.mouse.up()
        page.wait_for_timeout(300)
        print("after drag 20%:", page.inner_text("#roYear"))
        page.screenshot(path=str(SHOTS / "qa_after_drag.png"))
        page.mouse.move(cx, top + h * 0.2)
        page.mouse.down()
        page.mouse.move(cx, top + h * 0.995, steps=10)
        page.mouse.up()
        page.wait_for_timeout(400)
        print("after drag bottom:", page.inner_text("#roYear"), "|", page.inner_text("#roEra"), "| info:", page.inner_text("#info .info-h"))
        page.screenshot(path=str(SHOTS / "qa_year_1046.png"))

        # 5) 键盘 & 播放
        page.keyboard.press("ArrowUp")
        page.wait_for_timeout(200)
        print("after ArrowUp:", page.inner_text("#roYear"))
        page.keyboard.press("Space")
        page.wait_for_timeout(900)
        page.keyboard.press("Space")
        print("after play 0.9s:", page.inner_text("#roYear"))

        # 6) 深链：文化详情
        page.goto(URL + "?year=3500&culture=yangshao", wait_until="networkidle")
        page.wait_for_timeout(700)
        print("deep culture:", page.inner_text("#info .info-h"), "| year", page.inner_text("#roYear"))
        page.screenshot(path=str(SHOTS / "qa_culture_yangshao.png"))

        # 7) 数据说明
        page.locator("#btnAbout").click()
        page.wait_for_timeout(200)
        print("about:", page.inner_text("#info .info-h"))
        browser.close()

        # 8) 移动端视口
        browser = p.chromium.launch(executable_path=CHROME, headless=True, args=["--disable-gpu"])
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        mp = ctx.new_page()
        mp.goto(URL + "?year=3000", wait_until="networkidle")
        mp.wait_for_timeout(900)
        mp.screenshot(path=str(SHOTS / "qa_mobile_3000.png"))
        browser.close()

    print("ERRORS:", errors if errors else "none")


if __name__ == "__main__":
    run()
