#!/usr/bin/env python3
"""Check index.html for broken anchors, missing files, unsafe links and leaked phone numbers.

Usage:
  python3 tools/check_site.py            # check the site (exit 1 on any problem)
  python3 tools/check_site.py --check    # self-test: feed it a broken page and confirm it complains
"""
import os
import re
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OPTIONAL = {"photo.jpg", "resume.pdf"}  # you add these yourself; missing = a TODO, not an error
PHONE = re.compile(r"\(?\b\d{3}\)?[-.\s]\d{3}[-.\s]\d{4}\b")


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids, self.anchors, self.files, self.problems = set(), [], [], []
        self.text, self._a = [], None

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        for key in ("href", "src"):
            v = a.get(key)
            if not v or (tag == "use"):
                continue
            if v.startswith("#"):
                self.anchors.append(v[1:])
            elif v.startswith("http://"):
                self.problems.append(f"not https: {v}")
            elif not v.startswith(("https://", "mailto:", "data:")):
                self.files.append(v.split("#")[0].split("?")[0])
        if tag == "a" and a.get("target") == "_blank" and "noopener" not in (a.get("rel") or ""):
            self.problems.append(f"target=_blank without rel=noopener: {a.get('href')}")
        if tag == "img" and "alt" not in a:
            self.problems.append(f"img without alt: {a.get('src')}")
        if tag in ("a", "button"):
            self._a = {"tag": tag, "label": a.get("aria-label"), "href": a.get("href"), "text": ""}

    def handle_endtag(self, tag):
        if tag in ("a", "button") and self._a:
            if not self._a["label"] and not self._a["text"].strip():
                self.problems.append(f"<{tag}> with no text or aria-label: {self._a['href']}")
            self._a = None

    def handle_data(self, data):
        self.text.append(data)
        if self._a:
            self._a["text"] += data


def check(html, root):
    p = Page()
    p.feed(html)
    problems, todos = list(p.problems), []
    problems += [f"anchor #{a} has no matching id" for a in p.anchors if a not in p.ids]
    for f in sorted(set(p.files)):
        if not os.path.exists(os.path.join(root, f)):
            (todos if f in OPTIONAL else problems).append(f"missing file: {f}")
    problems += [f"looks like a phone number: {m}" for m in PHONE.findall(" ".join(p.text))]
    return problems, todos


def selftest():
    bad = """<a href="#nowhere">x</a><a href="http://x.com" target="_blank">y</a>
             <img src="ghost.png"><a href="#"><svg></svg></a><p>call 913-555-0199</p>"""
    problems, _ = check(bad, ROOT)
    expected = ["#nowhere", "not https", "noopener", "img without alt", "ghost.png", "no text or aria-label", "phone"]
    missed = [e for e in expected if not any(e in p for p in problems)]
    print(f"self-test: caught {len(expected) - len(missed)}/{len(expected)} planted problems -> {'PASS' if not missed else 'FAIL ' + str(missed)}")
    return 1 if missed else 0


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        sys.exit(selftest())
    with open(os.path.join(ROOT, "index.html"), encoding="utf-8") as fh:
        problems, todos = check(fh.read(), ROOT)
    for t in todos:
        print("TODO ", t)
    for pr in problems:
        print("FAIL ", pr)
    print(f"{len(problems)} problem(s), {len(todos)} todo(s)")
    sys.exit(1 if problems else 0)
