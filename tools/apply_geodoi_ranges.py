# -*- coding: utf-8 -*-
"""用 GEODATA《新石器时代中国北方人类活动数据集》（2025，DOI:10.3974/geodb.2025.05.01.V1）
的 0.5° 遗址密度网格，替换 9 个北方主要文化的示意椭圆范围为“密度网格范围”。

输入：build/reference/geodoi/file9996.bin（原始 nc/HDF5，仅研究用，不参与发布）
输出：更新 data/culture_phases.geojson 中映射文化的 features；更新 data/cultures.json 的 range_source/notes/refs；data/meta.json。
说明：这是对数据集密度网格的二次加工（阈值 + 圆滑），不是精确边界；稀疏文化放宽阈值以保留其全部分布单元。
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "tools" / "pylib"))
import h5py
import numpy as np
from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

SRC = ROOT / "build" / "reference" / "geodoi" / "file9996.bin"
DATA = ROOT / "data"

MAPPING = {
    "xinglongwa": "xinglongwa",
    "zhaobaogou": "zhaobaogou",
    "hongshan": "hongshan",
    "xiaoheyan": "xiaoheyan",
    "peiligang": "peiligang",
    "yangshao": "yangshao",
    "majiayao": "majiayao",
    "beixin": "beixin",
    "dawenkou": "dawenkou",
}
GEOD_SPARSE = {"beixin", "xinglongwa", "zhaobaogou"}
REF = {
    "source": "全球变化科学研究数据出版系统（GEODATA）",
    "title": "新石器时代中国北方人类活动数据集（2025，DOI:10.3974/geodb.2025.05.01.V1）",
    "url": "http://geodoi.ac.cn/WebCn/doi.aspx?Id=3779",
    "snippet": "刘欣睿、张学珍、郑景云。据《中国文物地图集》提取中国北方 13185 处新石器时代遗址及其文化归属，给出 12 个文化的 0.5° 遗址密度网格等指标。",
}


def main():
    if not SRC.exists():
        print("missing source bin", SRC)
        sys.exit(1)
    f = h5py.File(SRC, "r")
    codes = [x.decode() for x in f["culture"][()]]
    dens = f["density"][()]
    lat = f["lat"][()]
    lon = f["lon"][()]
    cultures = json.loads((DATA / "cultures.json").read_text(encoding="utf-8"))
    geo = json.loads((DATA / "culture_phases.geojson").read_text(encoding="utf-8"))
    cmap = {c["id"]: c for c in cultures}

    replaced = {}
    for ci, code in enumerate(codes):
        cid = MAPPING.get(code)
        if not cid:
            continue
        a = dens[ci]
        thr = 0.0 if (cid in GEOD_SPARSE or cid == "dawenkou") else 0.1
        cells = []
        for j in range(a.shape[0]):
            for k in range(a.shape[1]):
                v = a[j, k]
                if np.isfinite(v) and v > thr:
                    cells.append(box(lon[k] - 0.25, lat[j] - 0.25, lon[k] + 0.25, lat[j] + 0.25))
        if not cells:
            # 稀疏文化放宽到 >0
            for j in range(a.shape[0]):
                for k in range(a.shape[1]):
                    v = a[j, k]
                    if np.isfinite(v) and v > 0:
                        cells.append(box(lon[k] - 0.25, lat[j] - 0.25, lon[k] + 0.25, lat[j] + 0.25))
        # 先外扩再内收，使方格边角圆滑、相邻单元连成片；净外扩约 0.13°，圆角半径约 0.13°
        u = unary_union(cells).buffer(0.45, join_style=1, quad_segs=12).buffer(-0.32, join_style=1, quad_segs=12).simplify(0.04, preserve_topology=True)
        parts = list(u.geoms) if u.geom_type == "MultiPolygon" else [u]
        parts = [p for p in parts if p.geom_type == "Polygon" and not p.is_empty and p.area >= 0.2]
        parts.sort(key=lambda p: -p.area)
        replaced[cid] = parts
        print(code, "->", cid, "cells", len(cells), "parts", len(parts), "area", round(u.area, 2), "latthr", thr)

    new_features = [ft for ft in geo["features"] if ft["properties"].get("culture_id") not in replaced]
    for cid, parts in replaced.items():
        c = cmap[cid]
        for p in parts:
            new_features.append({
                "type": "Feature",
                "properties": {"culture_id": cid, "name": c["name"], "start_bce": c["start_bce"], "end_bce": c["end_bce"], "color": c["color"], "region": c["region"], "range_source": "geodoi_density"},
                "geometry": {"type": "Polygon", "coordinates": [[[round(x, 3), round(y, 3)] for x, y in p.exterior.coords]]},
            })
    geo["features"] = new_features
    geo["generated_note"] = "9 个北方文化：由 GEODATA 2025 新石器时代中国北方人类活动数据集的 0.5° 密度网格提取的范围；其余文化：一期示意性椭圆并集。均为示意，不是测绘边界。"
    (DATA / "culture_phases.geojson").write_text(json.dumps(geo, ensure_ascii=False), encoding="utf-8")

    for c in cultures:
        if c["id"] in replaced:
            c["range_source"] = "geodoi_density"
            c["range_note"] = "据 GEODATA《新石器时代中国北方人类活动数据集》（2025）0.5° 遗址密度网格提取（density>%.2f%s），外扩内收做平滑；是数据驱动的示意范围，不是精确边界。" % (0.0 if (c["id"] in GEOD_SPARSE or c["id"] == "dawenkou") else 0.1, "；该文化低密度边缘一并纳入以覆盖整个半岛" if c["id"] == "dawenkou" else ("；该文化样本稀疏，放宽为 density>0" if c["id"] in GEOD_SPARSE else ""))
            c["confidence"] = "中（年代约数；范围为密度网格提取，待校）"
            c["sources"] = list(dict.fromkeys(list(c.get("sources", [])) + ["GEODATA 2025《新石器时代中国北方人类活动数据集》0.5°遗址密度网格（二次提取范围）"]))
            refs = c.get("refs", [])
            if not any("geodoi.ac.cn" in r.get("url", "") for r in refs):
                refs.append(REF)
            c["refs"] = refs
        else:
            c.setdefault("range_source", "schematic_ellipse")
            c.setdefault("range_note", "一期示意性多边形：区域椭圆并集，近似覆盖范围，不是精确边界。")
            c.setdefault("confidence", "中（示意范围，待逐条校核）")
    (DATA / "cultures.json").write_text(json.dumps(cultures, ensure_ascii=False, indent=1), encoding="utf-8")
    meta = json.loads((DATA / "meta.json").read_text(encoding="utf-8")) if (DATA / "meta.json").exists() else {}
    meta["stats"] = {"cultures": len(cultures), "sites": len(json.loads((DATA / "sites.json").read_text(encoding="utf-8"))), "features": len(new_features)}
    meta["range_sources"] = {"geodoi_density": sorted(replaced.keys()), "schematic_ellipse": [c["id"] for c in cultures if c["id"] not in replaced]}
    (DATA / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")
    print("features", len(new_features))


if __name__ == "__main__":
    main()
