"""检查生成结果的链接、ID、导航一致性；有 Node 时另查内联 JS 语法。只读，标准库。"""
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote
import re
import shutil
import subprocess

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '原型'


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids, self.links, self.nav, self.scripts = [], [], [], []
        self.in_nav = False
        self.script = None
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if a.get('id'):
            self.ids.append(a['id'])
        if tag == 'nav' and a.get('aria-label') == '主导航':
            self.in_nav = True
        if tag == 'a' and 'href' in a:
            self.links.append(a['href'])
            if self.in_nav:
                self.nav.append(a['href'])
        if tag == 'script' and a.get('type', '') not in ('speculationrules', 'application/json'):
            self.script = []

    def handle_data(self, data):
        if self.script is not None:
            self.script.append(data)

    def handle_endtag(self, tag):
        if tag == 'nav':
            self.in_nav = False
        if tag == 'script' and self.script is not None:
            self.scripts.append(''.join(self.script))
            self.script = None


def main():
    pages = {p.resolve(): Page(p.read_text(encoding='utf-8')) for p in OUT.rglob('*.html')}
    errors, count = [], 0
    node = shutil.which('node')
    for path, page in pages.items():
        if len(page.ids) != len(set(page.ids)):
            errors.append(f'{path.name}: 重复 ID')
        if [Path(h).name for h in page.nav] != ['path.html', 'library.html', 'atlas.html', 'lab.html', 'resources.html']:
            errors.append(f'{path.name}: 主导航不一致 {page.nav}')
        for href in page.links:
            if re.match(r'^(https?:|mailto:|javascript:)', href):
                continue
            url, _, frag = href.partition('#')
            target = (path.parent / unquote(url.split('?', 1)[0])).resolve() if url.split('?', 1)[0] else path
            if target not in pages or (frag and unquote(frag) not in pages[target].ids):
                errors.append(f'{path.name}: 无效链接 {href}')
        if node:
            for script in page.scripts:
                result = subprocess.run([node, '--check'], input=script, text=True, encoding='utf-8', capture_output=True)
                count += 1
                if result.returncode:
                    errors.append(f'{path.name}: {result.stderr}')
    for code in range(8):
        if (OUT / f'area-{code:02}.html').resolve() not in pages:
            errors.append(f'缺少领域页 {code:02}')
    if errors:
        raise SystemExit('\n'.join(errors))
    print(f'通过：{len(pages)} 页链接、锚点、ID、五项主导航及八领域页。')
    print(f'通过：{count} 个内联脚本语法。' if node else '未检查脚本语法：本机未找到 Node。')


if __name__ == '__main__':
    main()
