# -*- coding: utf-8 -*-
"""抽帧：把视频按固定间隔抽成 JPEG 帧，文件名带秒数。
用法: python extract_frames.py <视频> <输出目录> <间隔秒>
"""
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FFMPEG = ROOT / "tools" / "bin" / "ffmpeg.exe"


def main():
    src, out_dir, interval = sys.argv[1], Path(sys.argv[2]), float(sys.argv[3])
    out_dir.mkdir(parents=True, exist_ok=True)
    pattern = str(out_dir / "f_%06.2f.jpg").replace("%", "%%") if False else None
    # ffmpeg 的 fps 滤镜按固定步长抽；用 showinfo 不便映射，改为逐个时间点 -ss 精确定位
    # 先取时长
    probe = subprocess.run([str(FFMPEG), "-hide_banner", "-i", src], capture_output=True, text=True, encoding="utf-8", errors="replace")
    dur = 0.0
    for line in probe.stderr.splitlines():
        if "Duration:" in line:
            h, m, s = line.split("Duration:")[1].split(",")[0].strip().split(":")
            dur = int(h) * 3600 + int(m) * 60 + float(s)
    t = 0.0
    n = 0
    while t < dur - 0.05:
        dst = out_dir / ("f_%06.2f.jpg" % t)
        if not dst.exists():
            subprocess.run([str(FFMPEG), "-hide_banner", "-loglevel", "error", "-ss", "%.2f" % t,
                            "-i", src, "-frames:v", "1", "-q:v", "3", "-y", str(dst)], check=True)
        n += 1
        t += interval
    print("done", n, "frames ->", out_dir, "duration", dur)


if __name__ == "__main__":
    main()
