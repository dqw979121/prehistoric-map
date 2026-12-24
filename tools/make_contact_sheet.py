# -*- coding: utf-8 -*-
"""把一批帧拼成带秒数标注的联系表，便于快速阅读内容。
用法: python make_contact_sheet.py <帧目录> <输出前缀> [每张格数, 列数, 起止秒]
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]


def main():
    d = Path(sys.argv[1]); prefix = sys.argv[2]
    per = int(sys.argv[3]) if len(sys.argv) > 3 else 20
    cols = int(sys.argv[4]) if len(sys.argv) > 4 else 4
    files = sorted(d.glob("f_*.jpg"))
    if len(sys.argv) > 5:
        a, b = float(sys.argv[5]), float(sys.argv[6])
        files = [f for f in files if a <= float(f.stem[2:]) <= b]
    tw, th = 480, 270
    try:
        font = ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", 20)
    except Exception:
        font = ImageFont.load_default()
    rows = (per + cols - 1) // cols
    for k in range(0, len(files), per):
        chunk = files[k:k + per]
        sheet = Image.new("RGB", (cols * tw, rows * (th + 26)), "black")
        dr = ImageDraw.Draw(sheet)
        for i, f in enumerate(chunk):
            im = Image.open(f).convert("RGB").resize((tw, th), Image.LANCZOS)
            x = (i % cols) * tw; y = (i // cols) * (th + 26)
            sheet.paste(im, (x, y))
            dr.text((x + 4, y + th + 2), f.stem[2:] + " s", fill="yellow", font=font)
        out = Path(str(prefix) + "_%02d.jpg" % (k // per + 1))
        sheet.save(out, quality=88)
        print(out)


if __name__ == "__main__":
    main()
