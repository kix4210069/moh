"""Static checks: every local href/src resolves, every #anchor exists, list <button> kinds."""
import os, re, sys, glob, collections
from urllib.parse import unquote

ROOT = sys.argv[1]
broken, anchors, buttons = [], [], collections.Counter()
ids_cache = {}


def ids(path):
    if path not in ids_cache:
        h = open(path, encoding="utf-8").read()
        ids_cache[path] = set(re.findall(r'\bid="([^"]+)"', h)) | set(re.findall(r'\bname="([^"]+)"', h))
    return ids_cache[path]


for f in glob.glob(os.path.join(ROOT, "**", "*.html"), recursive=True):
    h = open(f, encoding="utf-8").read()
    for b in re.findall(r"<button\b[^>]*>", h):
        k = re.sub(r'(id|aria-controls|aria-label|style)="[^"]*"', "", b)
        buttons[re.sub(r"\s+", " ", k)] += 1
    for attr, v in re.findall(r'\b(href|src)="([^"]*)"', h):
        if re.match(r"^(https?:|mailto:|tel:|data:|javascript:|//)", v) or v == "":
            continue
        path, _, frag = v.partition("#")
        target = f if path == "" else os.path.normpath(os.path.join(os.path.dirname(f), unquote(path)))
        if path and not os.path.exists(target):
            broken.append((os.path.relpath(f, ROOT), v))
            continue
        if frag and target.endswith(".html") and frag not in ids(target):
            if path == "" and v == "#":
                continue
            anchors.append((os.path.relpath(f, ROOT), v))

print("broken:", len(broken))
for b in sorted(set(broken))[:40]:
    print("  ", b)
print("missing anchors:", len(anchors))
for a in sorted(set(anchors))[:40]:
    print("  ", a)
print("button kinds:")
for k, v in buttons.most_common():
    print("  ", v, k)
