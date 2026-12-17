#!/usr/bin/env python3
"""Packs the Expo web export into ONE self-contained HTML file for a shareable preview:
scripts inlined, fonts and images as data: URIs, Arabic/RTL, starts at "/" whatever path serves it.
Usage:
  EXPO_OFFLINE=1 EXPO_PUBLIC_SUPABASE_URL= EXPO_PUBLIC_SUPABASE_ANON_KEY= npx expo export --platform web --output-dir <dist>
  python3 scripts/build_preview.py <dist> <out.html>
Local data only (no server): the preview keeps data in the browser, or in memory where storage is blocked."""
import base64, mimetypes, re, sys
from pathlib import Path

dist, out = Path(sys.argv[1]), Path(sys.argv[2])
html = (dist / 'index.html').read_text('utf-8')
srcs = re.findall(r'<script src="([^"]+)" defer></script>', html)
mimetypes.add_type('font/ttf', '.ttf')

def data_uri(rel: str) -> str:
    p = dist / rel.lstrip('/')
    mime = mimetypes.guess_type(p.name)[0] or 'application/octet-stream'
    return f'data:{mime};base64,' + base64.b64encode(p.read_bytes()).decode()

used = 0
def inline_assets(js: str) -> str:
    global used
    def rep(m):
        global used
        path = m.group(1)
        if (dist / path.lstrip('/')).is_file():
            used += 1
            return '"' + data_uri(path) + '"'
        return m.group(0)
    return re.sub(r'"(/assets/[^"?#]+)"', rep, js)

scripts = []
for s in srcs:
    js = inline_assets((dist / s.lstrip('/')).read_text('utf-8'))
    if '</script' in js.lower():
        js = re.sub(r'</(script)', r'<\\/\1', js, flags=re.I)
    scripts.append(f'<script>{js}</script>')

boot = """<script>
// The preview is served from some deep path; the router expects "/". Rewrite once, before the app reads it.
try { if (location.pathname !== '/') history.replaceState(null, '', '/'); } catch (e) { window.__previewPathError = String(e); }
document.documentElement.lang = 'ar'; document.documentElement.dir = 'rtl';
</script>"""
head_extra = ('<meta name="claude:search" content="معاينة تجريبية لتطبيق مواظبة لتذكير مواعيد الأدوية وتسجيل الجرعات. '
              'تضيف أدويتك ومواعيدها، وتسجّل الجرعة أُخذت أو تخطّيتها أو أجّلتها، وترى نسبة الالتزام. '
              'واجهة عربية من اليمين لليسار بلون عنابي، تشبه تطبيقات تذكير الأدوية.">')
html = re.sub(r'<html lang="en">', '<html lang="ar" dir="rtl">', html)
html = html.replace('<link rel="icon" href="/favicon.ico"/>', '')
html = html.replace('</title>', '</title>\n    ' + head_extra, 1)
html = re.sub(r'(<script src="[^"]+" defer></script>)+', '', html)
html = html.replace('<div id="root"></div>', '<div id="root"></div>\n' + boot + '\n' + '\n'.join(scripts))
if not html.lstrip().lower().startswith('<!doctype html>'):
    html = '<!DOCTYPE html>\n' + html
out.write_text(html, 'utf-8')
print(f'{out}: {out.stat().st_size/1e6:.1f} MB, {len(srcs)} scripts, {used} assets inlined')
