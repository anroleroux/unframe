#!/usr/bin/env python3
"""Serve a build the way GitHub Pages does: under its base path, with
404.html for paths that have no file.  serve.py DIR [BASE] [PORT]"""
import http.server, os, sys

root = os.path.abspath(sys.argv[1])
base = sys.argv[2] if len(sys.argv) > 2 else "/"
port = int(sys.argv[3]) if len(sys.argv) > 3 else 8000


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kw):
        super().__init__(*args, directory=root, **kw)

    def translate_path(self, path):
        if path.startswith(base):
            path = "/" + path[len(base):]
        return super().translate_path(path)

    def send_error(self, code, *args, **kw):
        page = os.path.join(root, "404.html")
        if code != 404 or not os.path.exists(page):
            return super().send_error(code, *args, **kw)
        body = open(page, "rb").read()
        self.send_response(404)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)


print(f"http://localhost:{port}{base}")
http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
