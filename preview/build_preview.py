"""Builds preview/spendwise-preview.html from the REAL project files.

The page inlines templates/index.html, static/css/style.css and static/js/script.js unchanged,
and adds preview/mock-api.js so the buttons work without Flask or MongoDB.
Run:  python preview/build_preview.py
"""
import re
from pathlib import Path

root = Path(__file__).resolve().parent.parent
html = (root / "templates/index.html").read_text(encoding="utf-8")
css = (root / "static/css/style.css").read_text(encoding="utf-8")
js = (root / "static/js/script.js").read_text(encoding="utf-8")
mock = (root / "preview/mock-api.js").read_text(encoding="utf-8")

html = re.sub(r'<link rel="stylesheet" href="\{\{ url_for\(\'static\', filename=\'css/style.css\'\) \}\}">', lambda m: f"<style>\n{css}\n</style>", html)
html = re.sub(r'<script src="\{\{ url_for\(\'static\', filename=\'js/script.js\'\) \}\}"></script>',
              lambda m: f"<script>\n{mock}\n</script>\n<script>\n{js}\n</script>", html)
assert "url_for" not in html, "template placeholder left behind"
out = root / "preview/spendwise-preview.html"
out.write_text(html, encoding="utf-8")
print("Wrote", out, f"({out.stat().st_size // 1024} KB)")
