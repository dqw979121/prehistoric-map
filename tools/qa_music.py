# -*- coding: utf-8 -*-
"""背景音乐冒烟测试：首次手势启动、开关、音量、随机轮换（模拟 ended）。"""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "pylib"))
from playwright.sync_api import sync_playwright

CHROME = r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe"
URL = "http://127.0.0.1:8000/?year=3000"


def main():
    errs = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=True, args=["--disable-gpu"])
        pg = b.new_page(viewport={"width": 1600, "height": 950})
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: errs.append("console:" + m.text) if m.type == "error" else None)
        pg.goto(URL, wait_until="networkidle")
        pg.wait_for_function("document.getElementById('boot').classList.contains('hide')")
        pg.wait_for_timeout(500)

        def info():
            return pg.evaluate("""() => { const a=document.getElementById('bgm'); const m=document.getElementById('btnMusic');
                return {src:(a.currentSrc||a.src||'').split('/').pop(), paused:a.paused, vol:Math.round(a.volume*100), mtext:m.textContent, on:m.classList.contains('on'), volText:document.getElementById('volText').textContent}; }""")

        print("initial:", info())
        st0 = info(); assert st0["paused"] is True and st0["on"] is False, "music should default to off"
        # 点一次音乐按钮：应当直接开启并开始播放（不依赖自动播放策略）
        pg.click("#btnMusic")
        pg.wait_for_timeout(700)
        st = info(); print("after one music click:", st)
        assert st["paused"] is False and st["on"] is True, "music did not start after one click"
        assert st["src"] in ("moongate.mp3", "a_great_stirring.mp3"), st
        first = st["src"]
        pg.click("#btnPlay")  # stop timeline play
        # 模拟曲终：应切到另一首
        pg.evaluate("document.getElementById('bgm').dispatchEvent(new Event('ended'))")
        pg.wait_for_timeout(400)
        st2 = info(); print("after ended #1:", st2)
        assert st2["src"] != first, "did not switch track on ended"
        assert st2["paused"] is False
        pg.evaluate("document.getElementById('bgm').dispatchEvent(new Event('ended'))")
        pg.wait_for_timeout(400)
        st3 = info(); print("after ended #2:", st3)
        assert st3["src"] == first, "did not alternate back"
        # 音量
        pg.click("#btnVol")
        pg.wait_for_timeout(150)
        print("vol pop hidden:", pg.evaluate("document.getElementById('volPop').hidden"))
        pg.evaluate("""() => { const s=document.getElementById('volSlider'); s.value='20'; s.dispatchEvent(new Event('input', {bubbles:true})); }""")
        pg.wait_for_timeout(150)
        st4 = info(); print("after volume 20:", st4)
        assert st4["vol"] == 20 and st4["volText"] == "20%", st4
        pg.screenshot(path=str(ROOT / "build" / "shots" / "music_controls.png"))
        # 开关
        pg.click("#btnMusic")
        pg.wait_for_timeout(200)
        st5 = info(); print("after music off:", st5)
        assert st5["paused"] is True and st5["on"] is False
        pg.click("#btnMusic")
        pg.wait_for_timeout(300)
        st6 = info(); print("after music on:", st6)
        assert st6["paused"] is False and st6["on"] is True
        b.close()
    print("ERRORS:", errs if errs else "none")


if __name__ == "__main__":
    main()
