# -*- coding: utf-8 -*-
"""给 data/cultures.json、data/sites.json 补“中文维基百科对照引文”（refs）。
批量查询 API（每次 50 个标题），不改动原有年代/范围数据；缓存到 build/wiki_cache.json。
"""
import json
import re
import sys
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
CACHE_FILE = ROOT / "build" / "wiki_cache.json"
UA = {"User-Agent": "prehistoric-map/0.1 (educational local atlas; one-off citation lookup)"}
API = "https://zh.wikipedia.org/w/api.php"

SPECIAL_CULTURES = {
    "仙人洞—吊桶环遗存": ["仙人洞遗址", "吊桶环遗址"],
    "老官台文化（含大地湾一期）": ["老官台文化", "大地湾一期"],
    "金沙文化（十二桥文化）": ["十二桥文化", "金沙遗址"],
    "小河文化（小河墓地）": ["小河墓地", "小河文化"],
    "甑皮岩遗存": ["甑皮岩遗址"],
    "殷墟文化（晚商）": ["殷墟"],
    "二里岗文化（早商）": ["二里岗文化"],
    "王湾三期文化（中原龙山）": ["王湾三期文化"],
}
SPECIAL_SITES = {
    "良渚古城遗址（莫角山）": ["良渚古城遗址", "良渚遗址"],
    "殷墟遗址": ["殷墟"],
    "洹北商城遗址": ["洹北商城"],
    "郑州商城遗址": ["郑州商城"],
    "偃师商城遗址": ["偃师商城"],
    "三星堆遗址": ["三星堆遗址", "三星堆"],
    "甑皮岩遗址": ["甑皮岩遗址"],
}


def qget(params):
    params = dict(params, format="json", formatversion="2")
    url = API + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers=UA)
    last = None
    for attempt in range(5):
        try:
            return json.load(urllib.request.urlopen(req, timeout=40))
        except Exception as e:
            last = e
            code = getattr(e, "code", None)
            time.sleep(8 if code == 429 else 3)
    raise last


def batch_fetch(titles, cache):
    """titles: list of requested titles; fills cache[title] = {found,title,url,snippet}."""
    todo = [t for t in dict.fromkeys(titles) if t not in cache]
    for i in range(0, len(todo), 45):
        chunk = todo[i:i + 45]
        d = qget({"action": "query", "redirects": "1", "prop": "extracts|info", "inprop": "url",
                  "exintro": "1", "explaintext": "1", "titles": "|".join(chunk)})
        qs = d.get("query", {})
        norm = {x["from"]: x["to"] for x in qs.get("normalized", [])}
        redir = {x["from"]: x["to"] for x in qs.get("redirects", [])}
        pages = {p["title"]: p for p in qs.get("pages", []) if "title" in p}
        for t in chunk:
            t2 = norm.get(t, t); t3 = redir.get(t2, t2)
            p = pages.get(t3)
            if p and not p.get("missing"):
                cache[t] = {"found": True, "title": p.get("title"), "url": p.get("fullurl"),
                            "snippet": (p.get("extract") or "").replace("\n", " ")[:180]}
            else:
                cache[t] = {"found": False}
        CACHE_FILE.write_text(json.dumps(cache, ensure_ascii=False, indent=1), encoding="utf-8")
        print("batch", i // 45 + 1, "cached", len(cache), flush=True)
        time.sleep(2.0)


def clean_name(name):
    return re.sub(r"（[^）]*）", "", name).strip()


def candidates(name, kind):
    if kind == "culture":
        if name in SPECIAL_CULTURES:
            return SPECIAL_CULTURES[name]
        base = clean_name(name)
        cs = [base]
        if base.endswith("文化"):
            stem = base[:-2]
            cs += [stem + "遗址", stem + "遺址", stem + "遺址", stem + "文化"]
        if base.endswith("遗存"):
            stem = base[:-2]
            cs += [stem + "遗址", stem + "遺址", stem + "遺址"]
        if base == "先周文化":
            cs += ["先周", "周原"]
        if base == "圆山文化":
            cs += ["圓山文化", "圆山遗址", "圓山遺址"]
        if base == "夏家店下层文化":
            cs += ["夏家店文化", "夏家店下層文化"]
        if base == "四坝文化":
            cs += ["四坝滩文化", "四壩文化"]
        return list(dict.fromkeys(cs))
    if name in SPECIAL_SITES:
        return SPECIAL_SITES[name]
    n = clean_name(name)
    cs = [n]
    if n.endswith("遗址"):
        cs.append(n[:-2])
    elif n.endswith("墓地"):
        cs.append(n[:-2])
    return cs


def main():
    cache = json.loads(CACHE_FILE.read_text(encoding="utf-8")) if CACHE_FILE.exists() else {}
    cultures = json.loads((DATA / "cultures.json").read_text(encoding="utf-8"))
    sites = json.loads((DATA / "sites.json").read_text(encoding="utf-8"))
    cand_map = {}
    all_titles = []
    for c in cultures:
        cs = candidates(c["name"], "culture"); cand_map[("c", c["name"])] = cs; all_titles += cs
    for s in sites:
        cs = candidates(s["name"], "site"); cand_map[("s", s["name"])] = cs; all_titles += cs
    batch_fetch(all_titles, cache)

    report = []
    for c in cultures:
        refs = []
        for t in cand_map[("c", c["name"])]:
            r = cache.get(t, {})
            if r.get("found"):
                refs.append({"source": "中文维基百科", "title": r["title"], "url": r["url"], "snippet": r.get("snippet", "")})
                break
        c["refs"] = refs
        report.append((c["name"], refs[0]["title"] if refs else "", "、".join(cand_map[("c", c["name"])])))
    for s in sites:
        refs = []
        for t in cand_map[("s", s["name"])]:
            r = cache.get(t, {})
            if r.get("found"):
                refs.append({"source": "中文维基百科", "title": r["title"], "url": r["url"], "snippet": r.get("snippet", "")})
                break
        s["refs"] = refs
        report.append((s["name"], refs[0]["title"] if refs else "", "、".join(cand_map[("s", s["name"])])))
    (DATA / "cultures.json").write_text(json.dumps(cultures, ensure_ascii=False, indent=1), encoding="utf-8")
    (DATA / "sites.json").write_text(json.dumps(sites, ensure_ascii=False, indent=1), encoding="utf-8")
    miss = [r for r in report if not r[1]]
    lines = ["# 维基百科对照引文报告", "", "由 `tools/enrich_sources.py` 批量查询中文维基百科 API 得到；只作对照线索，不替代学术考订。", "",
             "已匹配 %d 条，未匹配 %d 条。" % (len(report) - len(miss), len(miss)), "", "## 已匹配", ""]
    for name, title, tried in report:
        if title:
            lines.append("- %s → %s" % (name, title))
    lines += ["", "## 未匹配（待手工补）", ""]
    for name, title, tried in miss:
        lines.append("- %s（试查：%s）" % (name, tried))
    (ROOT / "docs" / "引文对照.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("done; matched", len(report) - len(miss), "/", len(report))
    print("missing cultures:", "、".join(r[0] for r in [x for x in report[:len(cultures)] if not x[1]]))


if __name__ == "__main__":
    main()
