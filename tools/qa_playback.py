# -*- coding: utf-8 -*-
"""验证播放时页面不再每帧重建图层/清单（鼠标小手频闪的根因）。"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "pylib"))
from playwright.sync_api import sync_playwright

CHROME = r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
URL = "http://127.0.0.1:8000/?year=3000"


def main():
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True, args=["--disable-gpu"])
        pg = b.new_page(viewport={"width": 1600, "height": 950})
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(URL, wait_until="networkidle")
        pg.wait_for_function("document.getElementById('boot').classList.contains('hide')")
        pg.wait_for_timeout(500)

        # 标记当前 chip / path 节点，并监视 #info 的 childList 变动
        pg.evaluate("""() => {
            window.__chip = document.querySelector('#info .chip');
            window.__path = document.querySelector('.leaflet-pCulture-pane path');
            window.__siteLi = document.querySelector('#info .site-list li');
            window.__label = document.querySelector('.culture-label');
            window.__mut = 0;
            new MutationObserver(m => { window.__mut += m.filter(x => x.type === 'childList').length; })
              .observe(document.getElementById('info'), {childList: true, subtree: true});
        }""")
        y0 = pg.inner_text("#roYear")
        pg.click("#btnPlay")
        chip = pg.locator("#info .chip").first
        box = chip.bounding_box()
        pg.mouse.move(box["x"] + 10, box["y"] + 8)   # 把鼠标停在 chip 上（手型光标）
        pg.wait_for_timeout(1200)
        y1 = pg.inner_text("#roYear")
        still = pg.inner_text("#btnPlay")
        pg.keyboard.press("Space")
        pg.wait_for_timeout(250)
        y2 = pg.inner_text("#roYear")
        res = pg.evaluate("""() => ({
            chipSame: window.__chip === document.querySelector('#info .chip') && document.contains(window.__chip),
            pathSame: window.__path === document.querySelector('.leaflet-pCulture-pane path') && document.contains(window.__path),
            infoChildMutations: window.__mut,
            siteLiSame: window.__siteLi === document.querySelector("#info .site-list li") && document.contains(window.__siteLi),
            labelSame: window.__label === document.querySelector(".culture-label") && document.contains(window.__label)
        })""")
        print("year:", y0, "->", y1, "-> paused", y2, "| button during play:", still)
        print("DOM stability during 1.2s playback:", res)
        print("RESULT:", res)
        assert y1 != y0, "playback did not advance year"
        assert res["chipSame"], "chip DOM was replaced during playback"
        assert res["pathSame"], "culture path DOM was replaced during playback"
        # 文本节点随年份变化会记入 childList，但按钮/列表/图形节点本身不应被替换
        assert res["siteLiSame"], "site list item DOM was replaced during playback"
        assert res["labelSame"], "culture label DOM was replaced during playback"
        print("ERRORS:", errs if errs else "none")
        b.close()


if __name__ == "__main__":
    main()
