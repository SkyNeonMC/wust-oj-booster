#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
WUST OJ 刷题加速器 —— 本地反向代理

双击桌面快捷方式后：
  1. 在 127.0.0.1:8848 启动一个本地代理
  2. 用 Edge 的“应用窗口”模式打开 WUST OJ
  3. 代理自动向页面注入暗色样式 + 刷题增强脚本

不需要安装任何浏览器插件。关闭“刷题窗口”后，可在托盘/任务管理器结束
wustoj-proxy.exe，或再次双击快捷方式（脚本会检测端口已占用并直接打开窗口）。
"""

import base64
import gzip
import http.client
import http.server
import json
import os
import shutil
import socket
import ssl
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
import zipfile
import zlib

UPSTREAM_HOST = "oj.wust-acm.top"
UPSTREAM = "https://" + UPSTREAM_HOST
LISTEN_HOST = "127.0.0.1"
LISTEN_PORT = 8848

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
START_URL = "/contest/677/problems"

GITHUB_REPO = "SkyNeonMC/wust-oj-booster"
RELEASE_API = "https://api.github.com/repos/%s/releases/latest" % GITHUB_REPO
# 更新时只覆盖这些文件，绝不碰 .edge-profile（登录态）和 Python 运行时
UPDATE_FILES = [
    "proxy.py", "dark.css", "injector.js", "version.txt",
    "启动刷题.vbs", "使用说明.txt",
]

# ---------------------------------------------------------------- 读取注入资源
def _read(name):
    path = os.path.join(BASE_DIR, name)
    try:
        with open(path, "r", encoding="utf-8") as f:
            return f.read()
    except Exception:
        return ""

DARK_CSS = _read("dark.css")
INJECT_JS = _read("injector.js")
VERSION = _read("version.txt").strip() or "3.0.0"

# 逐跳头，不能原样转发
HOP_BY_HOP = {
    "connection", "keep-alive", "proxy-authenticate", "proxy-authorization",
    "te", "trailer", "trailers", "transfer-encoding", "upgrade",
    "content-length", "content-encoding", "host", "accept-encoding",
}

_ssl_ctx = ssl.create_default_context()
_conn = None
_conn_lock = threading.Lock()


def _new_conn():
    return http.client.HTTPSConnection(UPSTREAM_HOST, 443, timeout=30, context=_ssl_ctx)


def _forward(method, path, headers, body):
    """把请求转发到上游 OJ，返回 (status, dict(headers), bytes)。"""
    global _conn
    fwd_headers = {}
    for k, v in headers.items():
        if k.lower() not in HOP_BY_HOP:
            fwd_headers[k] = v
    fwd_headers["Host"] = UPSTREAM_HOST
    # 让上游不要压缩，省去二次解压的麻烦
    fwd_headers["Accept-Encoding"] = "identity"
    fwd_headers.setdefault("User-Agent", "WUSTOJ-Booster/1.0")

    last_exc = None
    for attempt in range(4):
        try:
            with _conn_lock:
                if _conn is None:
                    _conn = _new_conn()
                _conn.request(method, path, body=body, headers=fwd_headers)
                resp = _conn.getresponse()
                status = resp.status
                raw_headers = dict(resp.getheaders())
                data = resp.read()
            return status, raw_headers, data
        except (http.client.HTTPException, OSError) as exc:
            last_exc = exc
            with _conn_lock:
                try:
                    if _conn is not None:
                        _conn.close()
                except Exception:
                    pass
                _conn = None

    raise last_exc


# ---------------------------------------------------------------- 更新管理
def version_tuple(s):
    """v3.0.0 -> (3, 0, 0)，用于比较版本。"""
    s = (s or "").strip().lstrip("vV")
    parts = []
    for p in s.split("."):
        try:
            parts.append(int(p))
        except ValueError:
            parts.append(0)
    while len(parts) < 3:
        parts.append(0)
    return tuple(parts[:3])


def github_latest():
    req = urllib.request.Request(
        RELEASE_API,
        headers={
            "User-Agent": "WUST-OJ-Booster-Updater/%s" % VERSION,
            "Accept": "application/vnd.github+json",
        },
    )
    with urllib.request.urlopen(req, timeout=25) as resp:
        return json.loads(resp.read().decode("utf-8"))


def check_update():
    try:
        d = github_latest()
        latest = (d.get("tag_name") or "").strip()
        zip_url = ""
        for asset in d.get("assets", []):
            if (asset.get("name") or "").lower().endswith(".zip"):
                zip_url = asset.get("browser_download_url", "")
                break
        return {
            "error": False,
            "current": VERSION,
            "latest": latest.lstrip("vV"),
            # 文件始终从默认分支取：tag 指向的快照在 hotfix 后会落后于仓库
            "tag": "main",
            "needUpdate": version_tuple(latest) > version_tuple(VERSION),
            "notes": d.get("body") or "",
            "page": d.get("html_url") or "",
            "zip": zip_url,
            "published": d.get("published_at") or "",
        }
    except Exception as exc:
        return {"error": True, "message": str(exc)}


def download_source_file(name, ref):
    """从 GitHub Contents API 取单个文本文件，避开源站大文件下载超时。"""
    url = "https://api.github.com/repos/%s/contents/%s?ref=%s" % (
        GITHUB_REPO, urllib.parse.quote(name), urllib.parse.quote(ref),
    )
    req = urllib.request.Request(url, headers={
        "User-Agent": "WUST-OJ-Booster-Updater/%s" % VERSION,
        "Accept": "application/vnd.github+json",
    })
    with urllib.request.urlopen(req, timeout=30) as resp:
        d = json.loads(resp.read().decode("utf-8"))
    return base64.b64decode(d["content"])


def apply_update():
    """拉取最新 tagged 的核心文件覆盖本地；不动运行时和 .edge-profile 登录态。"""
    try:
        info = check_update()
        if info.get("error") or not info.get("tag"):
            return {"ok": False, "message": "无法获取版本信息，请检查网络"}
        ref = info["tag"]
        try:
            proxy_src = download_source_file("proxy.py", ref)
        except Exception:
            return {"ok": False, "message": "下载更新失败，请检查网络"}

        # 先校验新代理脚本语法，避免把助手更新坏
        test_dir = os.path.join(BASE_DIR, "_update_check")
        try:
            if os.path.exists(test_dir):
                shutil.rmtree(test_dir, ignore_errors=True)
            os.makedirs(test_dir)
            test_file = os.path.join(test_dir, "proxy_new.py")
            with open(test_file, "wb") as f:
                f.write(proxy_src)
            check = subprocess.run(
                [sys.executable, "-m", "py_compile", test_file],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=40,
            )
            if check.returncode != 0:
                return {"ok": False, "message": "更新包校验失败，已取消"}
        finally:
            shutil.rmtree(test_dir, ignore_errors=True)

        updated = []
        for name in UPDATE_FILES:
            try:
                content = proxy_src if name == "proxy.py" else download_source_file(name, ref)
            except Exception:
                continue  # 个别文件缺失不影响其它文件
            with open(os.path.join(BASE_DIR, name), "wb") as f:
                f.write(content)
            updated.append(name)
        if not updated:
            return {"ok": False, "message": "更新失败，未下载到任何文件"}
        return {"ok": True, "latest": info["latest"], "updated": updated}
    except Exception as exc:
        return {"ok": False, "message": str(exc)}


def schedule_restart():
    """等响应发完再起新进程，让更新后的脚本生效。"""
    def _do():
        time.sleep(1.2)
        try:
            py = sys.executable
            if py.lower().endswith("python.exe"):
                pyw = os.path.join(os.path.dirname(py), "pythonw.exe")
                if os.path.exists(pyw):
                    py = pyw
            flags = getattr(subprocess, "DETACHED_PROCESS", 0x00000008)
            subprocess.Popen(
                [py, os.path.abspath(__file__), "--no-browser"],
                cwd=BASE_DIR,
                creationflags=flags,
                stdin=subprocess.DEVNULL,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
        except Exception:
            pass
        os._exit(0)

    threading.Thread(target=_do, daemon=True).start()


class ProxyHandler(http.server.BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "WUSTOJ-Booster/1.0"

    def log_message(self, fmt, *args):
        # 不往控制台刷日志，pythonw 运行时也没有控制台
        pass

    def _json_response(self, obj, status=200):
        data = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response_only(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store, must-revalidate")
        self.end_headers()
        self.wfile.write(data)

    def _handle_mgmt(self, method, path, body):
        if path == "/__wb/version" and method == "GET":
            self._json_response({"version": VERSION})
        elif path == "/__wb/update/check" and method == "GET":
            self._json_response(check_update())
        elif path == "/__wb/update/apply" and method == "POST":
            self._json_response(apply_update())
        elif path == "/__wb/restart" and method == "POST":
            self._json_response({"ok": True})
            schedule_restart()
        else:
            self._json_response({"error": True, "message": "Not found"}, 404)

    def _handle(self, method):
        try:
            length = int(self.headers.get("Content-Length", "0") or 0)
            body = self.rfile.read(length) if length else None

            path_only = self.path.split("?", 1)[0]
            if path_only.startswith("/__wb/"):
                self._handle_mgmt(method, path_only, body)
                return

            # self.path 形如 /contest/677/problems?x=1
            status, up_headers, data = _forward(method, self.path, self.headers, body)

            ctype = up_headers.get("Content-Type", up_headers.get("content-type", ""))
            is_html = (
                "text/html" in ctype.lower()
                and method.upper() not in ("HEAD",)
                and data
            )

            if is_html:
                text = data.decode("utf-8", errors="ignore")
                pieces = ['<script>window.__WB_VERSION__=%s;</script>' % json.dumps(VERSION)]
                if DARK_CSS:
                    pieces.append("<style id=\"wust-booster-dark\">\n" + DARK_CSS + "\n</style>")
                if INJECT_JS:
                    pieces.append("<script id=\"wust-booster-js\">\n" + INJECT_JS + "\n</script>")
                inject = "".join(pieces)
                if "</head>" in text:
                    text = text.replace("</head>", inject + "</head>", 1)
                else:
                    text = inject + text
                data = text.encode("utf-8")

            self.send_response_only(status)
            for k, v in up_headers.items():
                if k.lower() not in HOP_BY_HOP and k.lower() not in ("server", "date"):
                    self.send_header(k, v)
            self.send_header("Content-Length", str(len(data)))
            self.send_header("Cache-Control", "no-store, must-revalidate")
            self.end_headers()
            if method.upper() != "HEAD":
                self.wfile.write(data)

        except Exception as exc:  # noqa: BLE001
            try:
                msg = ("WUST OJ Booster proxy error: %s" % exc).encode("utf-8")
                self.send_response_only(502)
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                self.send_header("Content-Length", str(len(msg)))
                self.end_headers()
                self.wfile.write(msg)
            except Exception:
                pass

    def do_GET(self):
        self._handle("GET")

    def do_POST(self):
        self._handle("POST")

    def do_PUT(self):
        self._handle("PUT")

    def do_DELETE(self):
        self._handle("DELETE")

    def do_HEAD(self):
        self._handle("HEAD")

    def do_OPTIONS(self):
        self._handle("OPTIONS")


class ThreadingServer(http.server.ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def _port_in_use(host, port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex((host, port)) == 0


def find_free_port():
    """8848 被占用时 automatic 顺延，避免和别的软件冲突。"""
    for port in range(8848, 8878):
        if not _port_in_use(LISTEN_HOST, port):
            return port
    return 0


def open_browser():
    """优先用 Edge 应用窗口打开，体验接近原生桌面程序。"""
    url = "http://%s:%d%s" % (LISTEN_HOST, LISTEN_PORT, START_URL)
    edge = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"
    if os.path.exists(edge):
        args = [
            edge,
            "--app=" + url,
            "--window-size=1440,900",
            "--user-data-dir=" + os.path.join(BASE_DIR, ".edge-profile"),
        ]
        try:
            import subprocess
            subprocess.Popen(args, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return
        except Exception:
            pass
    webbrowser.open(url)


def main():
    global LISTEN_PORT
    no_browser = "--no-browser" in sys.argv

    if _port_in_use(LISTEN_HOST, LISTEN_PORT):
        # 已经在跑，直接再开一个窗口即可
        if not no_browser:
            open_browser()
        return

    free = find_free_port()
    if not free:
        raise RuntimeError("找不到可用端口（8848-8877 均被占用）")
    LISTEN_PORT = free

    server = ThreadingServer((LISTEN_HOST, LISTEN_PORT), ProxyHandler)
    if not no_browser:
        threading.Timer(0.6, open_browser).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
