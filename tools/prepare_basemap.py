# -*- coding: utf-8 -*-
"""把下载的开源底图数据裁切、简化，输出到 basemap/ 供网页本地加载。"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "pylib"))
from shapely.geometry import shape, mapping, box
from shapely.ops import unary_union

SRC = ROOT / "basemap" / "src"
OUT = ROOT / "basemap"
BBOX = box(52, -2, 162, 64)


def clip_geom(g, simplify=None):
    try:
        g2 = g.intersection(BBOX)
    except Exception:
        return None
    if g2.is_empty:
        return None
    if simplify:
        g2 = g2.simplify(simplify, preserve_topology=True)
    return g2


def dump(name, feats, keep_keys):
    out = {"type": "FeatureCollection", "features": []}
    for f in feats:
        p = f["properties"]
        out["features"].append({"type": "Feature", "properties": {k: p.get(k) for k in keep_keys if p.get(k) is not None}, "geometry": f["geometry"]})
    path = OUT / name
    path.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(name, len(out["features"]), path.stat().st_size)


def main():
    # 陆地
    d = json.loads((SRC / "ne_10m_land.geojson").read_text(encoding="utf-8"))
    feats = []
    for f in d["features"]:
        g = clip_geom(shape(f["geometry"]), 0.015)
        if g is None:
            continue
        feats.append({"type": "Feature", "properties": {}, "geometry": mapping(g)})
    dump("land.geojson", feats, [])

    # 河流（取较主要的）
    d = json.loads((SRC / "ne_10m_rivers.geojson").read_text(encoding="utf-8"))
    feats = []
    for f in d["features"]:
        p = f["properties"]
        sr = p.get("scalerank", 9)
        if sr is None or float(sr) > 6:
            continue
        g = clip_geom(shape(f["geometry"]), 0.01)
        if g is None:
            continue
        feats.append({"type": "Feature", "properties": {"name": p.get("name"), "sr": sr}, "geometry": mapping(g)})
    dump("rivers.geojson", feats, ["name", "sr"])

    # 湖泊
    d = json.loads((SRC / "ne_10m_lakes.geojson").read_text(encoding="utf-8"))
    feats = []
    for f in d["features"]:
        p = f["properties"]
        g = clip_geom(shape(f["geometry"]), 0.01)
        if g is None:
            continue
        feats.append({"type": "Feature", "properties": {"name": p.get("name"), "sr": p.get("scalerank")}, "geometry": mapping(g)})
    dump("lakes.geojson", feats, ["name", "sr"])

    # 现代省界
    d = json.loads((SRC / "china_provinces.json").read_text(encoding="utf-8"))
    feats = []
    for f in d["features"]:
        p = f.get("properties", {})
        if not p.get("name"):
            continue
        g = clip_geom(shape(f["geometry"]), 0.02)
        if g is None:
            continue
        feats.append({"type": "Feature", "properties": {"name": p.get("name"), "adcode": p.get("adcode")}, "geometry": mapping(g)})
    dump("provinces.geojson", feats, ["name", "adcode"])


if __name__ == "__main__":
    main()
