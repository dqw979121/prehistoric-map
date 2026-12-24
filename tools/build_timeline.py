# -*- coding: utf-8 -*-
"""从 v1 抽帧 OCR 结果整理“编年注记” -> data/timeline.json"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OCR = ROOT / "build" / "ocr_v1_5s.json"
OUT = ROOT / "data" / "timeline.json"

FIX = {
    "新寨期": "新砦期", "新寨": "新砦", "牛鸡台": "斗鸡台", "手星堆": "三星堆",
    "三星维": "三星堆", "肖家屋音": "肖家屋脊", "好明文化": "好川文化",
    "国坊三期": "围坊三期", "珍床门": "珍珠门", "白靠文化": "白燕文化",
}


def clean(s):
    for a, b in FIX.items():
        s = s.replace(a, b)
    return s


def parse_heading(text):
    nums = re.findall(r"(?:公元前|前)\s*(\d{3,5})\s*年", text)
    if not nums:
        return None
    a = int(nums[0]); b = int(nums[1]) if len(nums) > 1 else a
    return max(a, b), min(a, b)


def main():
    data = json.loads(OCR.read_text(encoding="utf-8"))
    by_t = {r["t"]: r for r in data}
    order = []
    groups = []
    cur = None
    for t in sorted(by_t):
        r = by_t[t]
        if t < 45 or t > 570:
            continue
        head_items = sorted([x for x in r["items"] if x["bbox"][0] < 480 and x["bbox"][1] < 150], key=lambda x: x["bbox"][1])
        head = "".join(x["text"] for x in head_items)
        h = parse_heading(head)
        if not h:
            continue
        a, b = h
        if a < 1046 or a > 10000:
            continue
        key = (a, b)
        if cur is None or key != cur["key"]:
            cur = {"key": key, "frames": []}
            groups.append(cur)
        cur["frames"].append(t)

    slides = []
    for g in groups:
        # 取该组中文字最多的一帧作为代表
        best = None
        for t in g["frames"]:
            r = by_t[t]
            items = [x for x in r["items"] if x["bbox"][0] < 520 and x["bbox"][1] > 160 and x["score"] > 0.4]
            chars = sum(len(x["text"]) for x in items)
            if best is None or chars > best[0]:
                best = (chars, t, items)
        chars, t, items = best
        items.sort(key=lambda x: (x["bbox"][1], x["bbox"][0]))
        paras = []
        curp = []
        last_y = None
        for it in items:
            y = it["bbox"][1]
            if last_y is not None and y - last_y > 14 and curp:
                paras.append("".join(curp)); curp = []
            curp.append(it["text"]); last_y = y
        if curp:
            paras.append("".join(curp))
        paras = [clean(p).strip() for p in paras if p.strip()]
        # 去掉“约公元前xxxx年：”这类重复小标题行
        text = "\n".join(paras)
        slides.append({"t": t, "a": g["key"][0], "b": g["key"][1], "text": text,
                       "frames": g["frames"]})

    # 计算每条注记的生效区间：a 为较早年份；单年条目持续到下一个节点
    for i, s in enumerate(slides):
        if s["a"] == s["b"]:
            if i + 1 < len(slides):
                s["start_bce"] = s["a"]
                s["end_bce"] = max(slides[i + 1]["a"], s["b"])
                if s["end_bce"] > s["a"]:
                    s["end_bce"] = s["a"]  # 单年节点：仅该年触发
            else:
                s["start_bce"] = s["end_bce"] = s["a"]
            s["kind"] = "year"
        else:
            s["start_bce"] = s["a"]; s["end_bce"] = s["b"]; s["kind"] = "range"
        s["start_bce"] = min(s["start_bce"], 10000)
        s["end_bce"] = max(s["end_bce"], 1046)
    # 单年节点在区间图中只覆盖该年；为了让连续拖动也有注记，给每个单年节点向后延伸到下一个节点前一年
    for i, s in enumerate(slides):
        if s["kind"] == "year":
            nxt = slides[i + 1]["a"] if i + 1 < len(slides) else s["a"]
            # 向下取时间推进方向：从 a 到 nxt（nxt 更小）
            s["start_bce"] = s["a"]
            s["end_bce"] = max(1046, nxt + 0)
    # 写出（按时间正序）
    slides.sort(key=lambda x: -x["start_bce"])
    out = {"source": "史图馆《中国历代疆域变化 第十五版 上古三代合集》画面文字，OCR 整理，待校", "items": slides}
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print("slides", len(slides))
    for s in slides:
        print(s["t"], s["a"], s["b"], "->", s["start_bce"], s["end_bce"], len(s["text"]), s["text"][:40].replace("\n", " / "))


if __name__ == "__main__":
    main()
