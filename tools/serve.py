#!/usr/bin/env python3
"""Local preview server that supports byte ranges, so the song can skip its intro.

Python's built-in `http.server` ignores Range requests, and browsers then refuse to seek
inside audio (the song would hang at 0:00). Real hosts like GitHub Pages, Vercel and
Netlify support ranges, so this is only for previewing on your Mac.

Usage:
  python3 tools/serve.py           # serve the site at http://127.0.0.1:4173
  python3 tools/serve.py --check   # self-test: start on a free port and check range replies
"""
import http.server
import os
import re
import sys
import threading
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PORT = 4173


class RangeHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        if not getattr(self, "_range", None):
            self.send_header("Accept-Ranges", "bytes")  # tell the browser it may seek
        super().end_headers()

    def send_head(self):
        self._range = None
        match = re.fullmatch(r"bytes=(\d*)-(\d*)", self.headers.get("Range", "").strip())
        path = self.translate_path(self.path)
        if not match or not os.path.isfile(path):
            return super().send_head()
        size = os.path.getsize(path)
        first, last = match.groups()
        if first == "":                       # "bytes=-500" means the last 500 bytes
            start, end = max(0, size - int(last or 0)), size - 1
        else:
            start, end = int(first), min(int(last), size - 1) if last else size - 1
        if start >= size or start > end:
            self.send_error(416, "Range Not Satisfiable")
            return None
        f = open(path, "rb")
        f.seek(start)
        self._range = end - start + 1
        self.send_response(206)
        self.send_header("Content-Type", self.guess_type(path))
        self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.send_header("Content-Length", str(self._range))
        self.send_header("Accept-Ranges", "bytes")
        self.end_headers()
        return f

    def copyfile(self, source, outputfile):
        try:
            if not self._range:
                return super().copyfile(source, outputfile)
            left = self._range
            while left > 0:
                chunk = source.read(min(64 * 1024, left))
                if not chunk:
                    break
                outputfile.write(chunk)
                left -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass  # the browser cancelled a request it no longer needed; normal for media


def check():
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), RangeHandler)
    server.RequestHandlerClass.log_message = lambda *a: None
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    song = os.path.join(ROOT, "audio", "stressed-out.mp3")
    data = open(song, "rb").read()
    failures = 0

    def get(path, rng=None):
        req = urllib.request.Request(base + path, headers={"Range": rng} if rng else {})
        with urllib.request.urlopen(req) as r:
            return r.status, r.headers, r.read()

    cases = [
        ("middle range", "bytes=100-199", 206, data[100:200]),
        ("open-ended range", f"bytes={len(data) - 50}-", 206, data[-50:]),
        ("suffix range", "bytes=-10", 206, data[-10:]),
        ("no range", None, 200, data),
    ]
    for name, rng, want_status, want_body in cases:
        status, headers, body = get("/audio/stressed-out.mp3", rng)
        ok = status == want_status and body == want_body and headers.get("Accept-Ranges") == "bytes"
        failures += not ok
        print(f"check {name}: status {status}, {len(body)} bytes -> {'PASS' if ok else 'FAIL'}")
    server.shutdown()
    return 1 if failures else 0


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        sys.exit(check())
    print(f"Serving {ROOT} at http://127.0.0.1:{PORT}  (Ctrl+C to stop)")
    http.server.ThreadingHTTPServer(("127.0.0.1", PORT), RangeHandler).serve_forever()
