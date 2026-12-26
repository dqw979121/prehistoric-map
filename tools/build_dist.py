# -*- coding: utf-8 -*-
"""生成最小可发布目录 dist\：只含页面运行必需文件与本项目文档。"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"


def main():
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()
    for f in ["index.html", "README.md", "social-card.png"]:
        shutil.copyfile(ROOT / f, DIST / f)
    shutil.copytree(ROOT / "css", DIST / "css")
    shutil.copytree(ROOT / "js", DIST / "js")
    shutil.copytree(ROOT / "data", DIST / "data")
    (DIST / "basemap").mkdir()
    for f in ["leaflet.js", "leaflet.css", "land.geojson", "lakes.geojson", "rivers.geojson", "provinces.geojson"]:
        shutil.copyfile(ROOT / "basemap" / f, DIST / "basemap" / f)
    shutil.copytree(ROOT / "docs", DIST / "docs")
    shutil.copytree(ROOT / "audio" / "bgm", DIST / "audio" / "bgm")
    shutil.copyfile(ROOT / "start-local.bat", DIST / "start-local.bat")
    (DIST / ".nojekyll").write_text("", encoding="utf-8")
    total = sum(p.stat().st_size for p in DIST.rglob("*") if p.is_file())
    print("dist ready:", sum(1 for p in DIST.rglob('*') if p.is_file()), "files,", round(total / 1024 / 1024, 2), "MB")


if __name__ == "__main__":
    main()
