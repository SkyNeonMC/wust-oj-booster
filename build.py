#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把源码打包成 Windows 便携版（自带 Python 运行时，解压即用）。

用法：
    python build.py

产物：
    dist/WUST-OJ刷题助手-便携版.zip
"""
import os
import shutil
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
PY_DIR = os.path.dirname(sys.executable)          # 当前 Python 的安装目录
OUT_DIR = os.path.join(HERE, "dist", "WUST-OJ-刷题助手-便携版")
ZIP_PATH = os.path.join(HERE, "dist", "WUST-OJ刷题助手-便携版.zip")

# 运行时里必须带上这些文件/目录
PY_FILES = [
    "pythonw.exe", "python.exe", "python3.dll",
    "vcruntime140.dll", "vcruntime140_1.dll",
]
PY_DIRS = ["DLLs", "Lib"]
CORE_FILES = ["proxy.py", "dark.css", "injector.js", "version.txt", "启动刷题.vbs", "使用说明.txt"]


def detect_python_dll():
    """不同小版本的 Python 主 DLL 名字不同，自动识别 python3xx.dll。"""
    for name in os.listdir(PY_DIR):
        low = name.lower()
        if low.startswith("python3") and low.endswith(".dll") and low != "python3.dll":
            return name
    return None


def main():
    if os.path.exists(OUT_DIR):
        shutil.rmtree(OUT_DIR)
    os.makedirs(OUT_DIR)

    files = list(PY_FILES)
    dll = detect_python_dll()
    if dll:
        files.append(dll)
    else:
        print("[警告] 未找到 Python 主 DLL，打包后可能无法运行")

    for name in files:
        src = os.path.join(PY_DIR, name)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(OUT_DIR, name))
        else:
            print("[警告] 缺少运行时文件:", name)

    for name in PY_DIRS:
        src = os.path.join(PY_DIR, name)
        if os.path.isdir(src):
            shutil.copytree(src, os.path.join(OUT_DIR, name))
            # 剔除标准库自带的编译缓存，减小体积
            for root, dirs, _files in os.walk(os.path.join(OUT_DIR, name)):
                for d in list(dirs):
                    if d == "__pycache__":
                        shutil.rmtree(os.path.join(root, d), ignore_errors=True)
                        dirs.remove(d)
        else:
            print("[警告] 缺少运行时目录:", name)

    for name in CORE_FILES:
        src = os.path.join(HERE, name)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(OUT_DIR, name))
        else:
            print("[警告] 缺少源码文件:", name)

    os.makedirs(os.path.dirname(ZIP_PATH), exist_ok=True)
    if os.path.exists(ZIP_PATH):
        os.remove(ZIP_PATH)
    shutil.make_archive(ZIP_PATH[:-4], "zip", OUT_DIR)
    size_mb = os.path.getsize(ZIP_PATH) / 1024 / 1024
    print("打包完成: %s (%.1f MB)" % (ZIP_PATH, size_mb))


if __name__ == "__main__":
    main()
