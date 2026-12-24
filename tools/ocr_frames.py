# -*- coding: utf-8 -*-
"""批量 OCR 帧图。用法: python ocr_frames.py <帧目录> <输出json> [开始序号 结束序号]"""
import json
import sys
import time
from pathlib import Path

from rapidocr_onnxruntime import RapidOCR


def main():
    d = Path(sys.argv[1]); out = Path(sys.argv[2])
    files = sorted(d.glob("f_*.jpg"))
    if len(sys.argv) > 4:
        files = files[int(sys.argv[3]):int(sys.argv[4])]
    engine = RapidOCR()
    res_all = []
    if out.exists():
        res_all = json.loads(out.read_text(encoding="utf-8"))
        done = {r["file"] for r in res_all}
    else:
        done = set()
    t0 = time.time()
    for i, f in enumerate(files):
        if f.name in done:
            continue
        r, elapse = engine(str(f))
        items = []
        if r:
            for box, text, score in r:
                xs = [p[0] for p in box]; ys = [p[1] for p in box]
                items.append({"text": text, "score": round(float(score), 3),
                              "bbox": [round(min(xs), 1), round(min(ys), 1), round(max(xs), 1), round(max(ys), 1)]})
        res_all.append({"file": f.name, "t": float(f.stem[2:]), "items": items})
        if (i + 1) % 5 == 0:
            out.write_text(json.dumps(res_all, ensure_ascii=False, indent=1), encoding="utf-8")
            print(i + 1, "/", len(files), "%.1fs" % (time.time() - t0), flush=True)
    out.write_text(json.dumps(res_all, ensure_ascii=False, indent=1), encoding="utf-8")
    print("done", len(res_all), "->", out)


if __name__ == "__main__":
    main()
