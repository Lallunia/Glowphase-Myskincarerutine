#!/usr/bin/env python3
"""Dev-only helper for review/style-preview.html (never ships).

Serves the project root, but maps "/" and "/style-preview.html" to the preview
file. Because the preview is then served at "/", its relative "../logo.png"
paths resolve against the project root — which is exactly where the assets are.

    python3 review/serve-preview.py [port]      # default 3001
"""
import os, sys, functools, http.server

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PREVIEW = os.path.join(ROOT, "review", "style-preview.html")
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 3001


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?")[0] in ("/", "/style-preview.html"):
            with open(PREVIEW, "rb") as fh:
                body = fh.read()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    handler = functools.partial(Handler, directory=ROOT)
    with http.server.ThreadingHTTPServer(("0.0.0.0", PORT), handler) as httpd:
        print(f"style preview on http://0.0.0.0:{PORT}/  (root {ROOT})", flush=True)
        httpd.serve_forever()
