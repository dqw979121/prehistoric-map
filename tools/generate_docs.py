# -*- coding: utf-8 -*-
"""由数据生成文化清单与遗址清单（docs/文化清单.md、docs/遗址清单.md）。"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
D = ROOT / "data"
DOCS = ROOT / "docs"
DOCS.mkdir(exist_ok=True)


def main():
    cs = json.loads((D / "cultures.json").read_text(encoding="utf-8"))
    ss = json.loads((D / "sites.json").read_text(encoding="utf-8"))
    lines = ["# 考古学文化清单（一期）", "",
             "共 %d 个。年代为公元前（BCE）约数，按起始年代由早到晚排序；“示意范围”由区域椭圆概括，**不是测绘边界**，待二期按资料图件与文献逐条校正。" % len(cs), "",
             "| # | 文化 | 起（前，约） | 止（前，约） | 分期 | 区域 | 代表遗址数 | 置信度 |",
             "|---:|---|---:|---:|---|---|---:|---|"]
    for i, c in enumerate(sorted(cs, key=lambda x: -x["start_bce"]), 1):
        lines.append("| %d | %s | %d | %d | %s | %s | %d | %s |" % (i, c["name"], c["start_bce"], c["end_bce"], c["period"], c["region"], len(c.get("site_ids", [])), c["confidence"]))
    lines += ["", "## 说明", "", "- 年代取通行考古分期的约数，部分文化的早晚年代表述在各家之间有差异。", "- 与公开文献冲突时以公开文献为准；本期为快速可用的第一版，逐条出处与考订待补。", "- 范围颜色仅为界面区分，无分类学含义。", ""]
    (DOCS / "文化清单.md").write_text("\n".join(lines), encoding="utf-8")

    lines = ["# 重要遗址清单（一期）", "",
             "共 %d 处。坐标为 WGS84 十进制度约位，日期为约数；按年代先后排列。级别“文化命名地”“全国重点文物保护单位”“世界文化遗产”等为公开信息整理。" % len(ss), "",
             "| # | 遗址 | 东经 | 北纬 | 使用年代（前，约） | 省区 | 级别 | 所属文化 |", "|---:|---|---:|---:|---|---|---|---|"]
    for i, s in enumerate(sorted(ss, key=lambda x: -x["start_bce"]), 1):
        lines.append("| %d | %s | %.2f | %.2f | %d–%d | %s | %s | %s |" % (i, s["name"], s["lon"], s["lat"], s["start_bce"], s["end_bce"], s["province"], s["level"], "、".join(s["culture_names"])))
    lines += ["", "## 说明", "", "- 多数遗址默认沿用所属文化的年代区间；少数有更具体年代者单独标注。", "- 坐标为约位，仅供时空示意；后期将按《中国文物地图集》等逐条校核。", "- 一期先收重要遗址（命名地、都邑、全国重点文物保护单位、重大发现等），后续按分层口径继续补充。", ""]
    (DOCS / "遗址清单.md").write_text("\n".join(lines), encoding="utf-8")
    print("docs written", len(cs), len(ss))


if __name__ == "__main__":
    main()
