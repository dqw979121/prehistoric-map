# -*- coding: utf-8 -*-
"""答题闯关冒烟测试：答 5 题（可能对可能错），确认反馈、下一题、成绩页、返回都正常。"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "pylib"))
from playwright.sync_api import sync_playwright

CHROME = r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
URL = "http://127.0.0.1:8000/"


def main():
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True, args=["--disable-gpu"])
        pg = b.new_page(viewport={"width": 1600, "height": 950})
        pg.on("pageerror", lambda e: errors.append(str(e)))
        pg.on("console", lambda m: errors.append("console:" + m.text) if m.type == "error" else None)
        pg.goto(URL + "?year=3000", wait_until="networkidle")
        pg.wait_for_function("document.getElementById('boot').classList.contains('hide')")
        pg.wait_for_timeout(500)
        pg.click("#btnQuiz")
        pg.wait_for_timeout(300)
        for i in range(5):
            stem = pg.inner_text(".q-stem")
            n = pg.locator(".qopt").count()
            print("Q%d: %s | options=%d" % (i + 1, stem, n))
            if i == 0:
                pg.screenshot(path=str(ROOT / "build" / "shots" / "quiz_question.png"))
            pg.locator(".qopt").first.click()
            pg.wait_for_timeout(200)
            fb = pg.inner_text(".q-feedback")
            print("   feedback:", fb.split("\n")[0], "| disabled:", pg.locator(".qopt").first.is_disabled())
            if i == 0:
                pg.screenshot(path=str(ROOT / "build" / "shots" / "quiz_answered.png"))
            pg.locator("[data-quiz-next]").click()
            pg.wait_for_timeout(200)
        res = pg.inner_text("#info")
        print("result:", res.replace("\n", " / ")[:160])
        pg.screenshot(path=str(ROOT / "build" / "shots" / "quiz_result.png"))
        pg.locator("[data-quiz-exit]").last.click()
        pg.wait_for_timeout(200)
        print("after exit header:", pg.inner_text("#info .info-h"))
        b.close()
    print("ERRORS:", errors if errors else "none")


if __name__ == "__main__":
    main()
