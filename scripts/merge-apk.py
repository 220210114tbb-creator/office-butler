#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把 classes.dex 合并进 aapt2 生成的 APK。

为什么不直接用 zipfile 追加模式：追加会复用原 central directory 的偏移量，
部分工具（apksigner）会报 "header mismatch"。这里改为**重建**整个 zip：
  · resources.arsc 保持 STORED（Android 11+ 要求未压缩）
  · 其余条目照常 DEFLATE 压缩
  · 最后追加 classes.dex
之后再用 zipalign -p 4 对齐，即可正常安装。
"""
import shutil
import sys
import zipfile

STORE_NAMES = {"resources.arsc"}


def main():
    if len(sys.argv) != 4:
        print("usage: merge-apk.py <base.apk> <classes.dex> <out.apk>")
        return 1
    base, dex, out = sys.argv[1], sys.argv[2], sys.argv[3]

    with zipfile.ZipFile(base) as src:
        items = [(i.filename, src.read(i.filename)) for i in src.infolist()]

    with zipfile.ZipFile(out, "w") as dst:
        for name, data in items:
            if name in STORE_NAMES:
                dst.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_STORED)
            else:
                dst.writestr(name, data, compress_type=zipfile.ZIP_DEFLATED)
        with open(dex, "rb") as f:
            dst.writestr("classes.dex", f.read(), compress_type=zipfile.ZIP_DEFLATED)

    with zipfile.ZipFile(out) as z:
        info = z.getinfo("resources.arsc")
        print("  resources.arsc compress_type =", info.compress_type,
              "(0=STORED 正确) | entries =", len(z.namelist()))
        print("  含 assets/www:", any(n.startswith("assets/www/") for n in z.namelist()))
        print("  含 classes.dex:", "classes.dex" in z.namelist())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
