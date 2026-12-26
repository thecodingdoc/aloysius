#!/usr/bin/env python3
"""Pack the whole app into one HTML file.   python3 tools/bundle.py aloysius.html"""
import base64
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent.parent
page = (root / "index.html").read_text(encoding="utf-8")
b64 = lambda p: base64.b64encode((root / p).read_bytes()).decode()
css = (root / "css/style.css").read_text(encoding="utf-8")
css = re.sub(r'url\("\.\./(assets/[\w.-]+\.woff2)"\)', lambda m: f'url("data:font/woff2;base64,{b64(m[1])}")', css)
page = page.replace('<link rel="stylesheet" href="css/style.css">', f"<style>\n{css}\n</style>")
page = page.replace('href="assets/icon.svg"', f'href="data:image/svg+xml;base64,{b64("assets/icon.svg")}"')
page = re.sub(r'<script src="(js/[\w-]+\.js)"></script>', lambda m: "<script>\n" + (root / m[1]).read_text(encoding="utf-8").replace("</script", "<\\/script") + "\n</script>", page)
assert not re.search(r'(src|href)="(js|css|assets)/', page)
Path(sys.argv[1]).write_text(page, encoding="utf-8")
print(sys.argv[1], len(page) // 1024, "KB")
