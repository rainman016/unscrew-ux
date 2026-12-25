"""RUX 可点击原型生成器（M3）

读取：
  - 内容/**/*.md            已发布的知识页（Markdown 是唯一维护源）
  - 内容/知识内容清单.md     46 个主题、分区、关联
  - 内容/页名表.json         正式页名
  - 设计系统/ 下的样式、脚本、home.html、lab.html、站点配置.json（仓库地址与统计设置）
输出：
  - 原型/                    所有页面，样式和脚本已内联，可直接双击打开

只用 Python 标准库。这是原型工具，不代表正式网站的技术栈。
用法：python 生成原型.py
"""
import html
import json
import pathlib
import re
import sys

sys.stdout.reconfigure(encoding='utf-8')
RUX = pathlib.Path(__file__).resolve().parent
ROOT = RUX.parent
OUT = ROOT / '原型'
(OUT / 'library').mkdir(parents=True, exist_ok=True)

ASSET = {n: (RUX / n).read_text(encoding='utf-8') for n in ['tokens.css', 'rux.css', 'site.css', 'demos.js', 'site.js', 'journey.js', 'track.js', 'home-interactions.js', 'backdrop-home.js', 'backdrop-pages.js', 'backdrop-resources.js', 'cursor.js', 'atlas.js', 'library.js', 'backdrop-library.js', 'glance.js', 'guide.js', 'unscrew.js', '示例/lab.js', 'fx.css', 'fx.html', 'fx.js', 'fx-copy.html']}
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
         '<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&family=Geist+Mono:wght@400;500;700'
         '&family=Noto+Sans+SC:wght@400;500;700&family=Noto+Serif+SC:wght@600;700&display=swap" rel="stylesheet">')
SITE_CONFIG = json.loads((RUX / '站点配置.json').read_text(encoding='utf-8'))
# 统计脚本：每页 <head> 一次；只在正式域名发送，不带网址参数和锚点。
STATS = ('<script defer src="{umami_src}" data-website-id="{umami_website_id}" data-domains="{umami_domain}"'
         ' data-exclude-search="true" data-exclude-hash="true"></script>').format(
             **{k: html.escape(v, quote=True) for k, v in SITE_CONFIG.items()})
FOOTER = ('<footer class="footer"><span>Unscrew UX · 开源界面设计知识库 · 代码 MIT · 内容 CC BY 4.0</span>'
          f'<span>预览版 · <a href="{html.escape(SITE_CONFIG["repo_url"], quote=True)}#隐私说明" target="_blank" rel="noopener">统计说明</a></span>'
          '<span class="footer-privacy">本站用 Umami 匿名统计访问和点击，不使用 Cookie，不记录姓名、账号等身份信息。</span></footer>')
AREAS = {
    '00': ('知识地图', '概念关系与学习顺序'), '01': ('视觉设计基础', '层级、排版、色彩、网格、间距与 Gestalt'),
    '02': ('交互设计基础', 'Fitts、Hick、可供性、反馈、状态与动效'), '03': ('UX 与可用性', '十大原则、认知负荷、一致性与可访问性'),
    '04': ('信息架构与流程', '分类命名、导航、用户流程'), '05': ('设计模式与规范', '设计系统、组件、表单与反馈模式'),
    '06': ('研究与验证', '访谈、可用性测试、证据判断'), '07': ('索引与书单', '规范、论文、书籍索引'),
}

# ---------------------------------------------------------------- 读取清单与页名
def read_names():
    return json.loads((ROOT / '内容' / '页名表.json').read_text(encoding='utf-8'))

def read_inventory(names):
    text = (ROOT / '内容' / '知识内容清单.md').read_text(encoding='utf-8')
    topics = {}
    for line in text.splitlines():
        m = re.match(r'\|\s*(\d\d-\d\d)\s*\|\s*([^|]+)\|(.*)$', line)
        if not m:
            continue
        pid, raw, rest = m.group(1), m.group(2).strip(), [c.strip() for c in m.group(3).split('|')]
        zh = names.get(pid, raw)
        en = raw.replace(zh, '').strip() if raw.startswith(zh) else ''
        if re.search(r'[\u4e00-\u9fff]', en):
            en = ''
        q = rest[0] if pid[:2] != '07' else rest[0]
        rel = re.findall(r'\d\d-\d\d', rest[2]) if len(rest) > 2 and pid[:2] != '07' else []
        topics[pid] = {'id': pid, 'title': zh, 'en': en, 'area': pid[:2], 'q': q, 'rel': rel, 'status': 'wip'}
    for pid, zh in names.items():
        topics.setdefault(pid, {'id': pid, 'title': zh, 'en': '', 'area': pid[:2], 'q': '', 'rel': [], 'status': 'wip'})
    return dict(sorted(topics.items()))

# ---------------------------------------------------------------- Markdown 转换（只覆盖本项目用到的语法）
SOURCE_ID_RE = re.compile(r'S\d+')

def math(s):
    s = s.replace('\\log_2', 'log₂').replace('\\cdot', '·').replace('\\quad', '  ')
    s = re.sub(r'\\text\{([^}]*)\}', r'\1', s)
    s = s.replace('^3', '³').replace('^2', '²')
    return s.replace('\\', '')

def inline(s, ctx):
    codes = []
    s = re.sub(r'`([^`]+)`', lambda m: codes.append(m.group(1)) or f'\x00{len(codes) - 1}\x00', s)
    maths = []
    s = re.sub(r'\$([^$]+)\$', lambda m: maths.append(math(m.group(1))) or f'\x01{len(maths) - 1}\x01', s)
    s = html.escape(s, quote=False)
    def wiki(m):
        pid, name = m.group(1), m.group(2).strip()
        t = ctx['topics'].get(pid)
        if t and t['status'] == 'pub':
            return f'<a href="{ctx["base"]}library/{pid}.html">{pid} {name}</a>'
        return f'<a class="pending" href="{ctx["base"]}area-{pid[:2]}.html#p-{pid}">{pid} {name}</a>'
    s = re.sub(r'\[\[(\d\d-\d\d)\s*([^\]]*)\]\]', wiki, s)
    s = re.sub(r'\[([^\]]+)\]\((https?://[^)\s]+)\)', r'<a href="\2" target="_blank" rel="noopener">\1</a>', s)
    s = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', s)
    s = re.sub(r'(?<![*\w])\*([^*\n]+)\*(?![*\w])', r'<em>\1</em>', s)
    def tag(m):
        kind, refs = m.group(1), m.group(2)
        ids = list(dict.fromkeys(SOURCE_ID_RE.findall(refs or '')))
        if not ids:
            return f'<span class="tag inf" title="本站推断，没有直接来源">{kind}</span>'
        ctx['cited'].update(ids)
        return f'<button class="tag" type="button" data-cite="{" ".join(ids)}" aria-expanded="false" aria-controls="source-card" aria-haspopup="dialog">{kind}·{"、".join(ids)}</button>'
    s = re.sub(r'【(研究|规范|启发式|经验|推断)(?:｜([^】]*))?】', tag, s)
    s = re.sub(r'\x00(\d+)\x00', lambda m: f'<code>{html.escape(codes[int(m.group(1))])}</code>', s)
    s = re.sub(r'\x01(\d+)\x01', lambda m: f'<span class="math">{html.escape(maths[int(m.group(1))])}</span>', s)
    return s

def blocks(md, ctx):
    lines, out, i = md.split('\n'), [], 0
    para = []
    def flush():
        if para:
            out.append('<p>' + inline(' '.join(x.strip() for x in para), ctx) + '</p>')
            para.clear()
    while i < len(lines):
        ln = lines[i]
        st = ln.strip()
        if not st or st == '---':
            flush(); i += 1; continue
        if st.startswith('$$'):
            flush(); body = []
            i += 1
            while i < len(lines) and not lines[i].strip().startswith('$$'):
                body.append(lines[i].strip()); i += 1
            out.append(f'<div class="formula">{html.escape(math(" ".join(body)))}</div>'); i += 1; continue
        if st.startswith('### '):
            flush(); ctx['h3n'] += 1; hid = f'{ctx["sid"]}-{ctx["h3n"]}'
            title = st[4:].strip()
            ctx['toc'][-1]['sub'].append((hid, re.sub(r'（.*?）', '', title)))
            out.append(f'<h3 id="{hid}">{inline(title, ctx)}</h3>'); i += 1; continue
        if st.startswith('>'):
            flush(); q = []
            while i < len(lines) and lines[i].strip().startswith('>'):
                q.append(lines[i].strip()[1:].strip()); i += 1
            txt = ' '.join(q)
            m = re.match(r'\*\*核心结论\*\*[:：]?\s*(.*)', txt)
            out.append(f'<div class="conclusion"><b>核心结论</b>{inline(m.group(1), ctx)}</div>' if m else f'<blockquote>{inline(txt, ctx)}</blockquote>')
            continue
        if st.startswith('|'):
            flush(); rows = []
            while i < len(lines) and lines[i].strip().startswith('|'):
                rows.append([c.strip() for c in lines[i].strip().strip('|').split('|')]); i += 1
            head, body = rows[0], [r for r in rows[1:] if not re.match(r'^:?-{2,}:?$', r[0].replace(' ', ''))]
            t = '<table><thead><tr>' + ''.join(f'<th>{inline(c, ctx)}</th>' for c in head) + '</tr></thead><tbody>'
            t += ''.join('<tr>' + ''.join(f'<td>{inline(c, ctx)}</td>' for c in r) + '</tr>' for r in body) + '</tbody></table>'
            label = html.escape('表格：' + html.unescape(re.sub(r'<[^>]+>', '', inline(head[0], ctx))), quote=True)
            out.append(f'<div class="table-scroll" role="region" tabindex="0" aria-label="{label}">{t}</div>'); continue
        m = re.match(r'^(\d+\.|[-*])\s+(.*)', st)
        if m and not ln.startswith('   '):
            flush(); ordered = m.group(1)[0].isdigit(); items = []
            while i < len(lines):
                l2 = lines[i]; s2 = l2.strip()
                m2 = re.match(r'^(\d+\.|[-*])\s+(.*)', s2)
                if m2 and not l2.startswith('   '):
                    items.append([m2.group(2)]); i += 1
                elif s2 and l2.startswith('   ') and items:
                    items[-1].append(s2); i += 1
                elif not s2 and i + 1 < len(lines) and lines[i + 1].startswith('   ') and items:
                    items[-1].append(''); i += 1
                else:
                    break
            lis = []
            for it in items:
                parts, cur = [], []
                for x in it:
                    if x == '':
                        parts.append(' '.join(cur)); cur = []
                    else:
                        cur.append(x)
                parts.append(' '.join(cur))
                parts = [p for p in parts if p]
                lis.append('<li>' + inline(parts[0], ctx) + ''.join(f'<p>{inline(p, ctx)}</p>' for p in parts[1:]) + '</li>')
            out.append(('<ol>' if ordered else '<ul>') + ''.join(lis) + ('</ol>' if ordered else '</ul>'))
            continue
        para.append(ln); i += 1
    flush()
    return '\n'.join(out)

def parse_md(path):
    text = path.read_text(encoding='utf-8')
    fm_txt, body = text.split('---', 2)[1:]
    fm = {}
    for ln in fm_txt.strip().splitlines():
        k, _, v = ln.partition(':'); v = v.strip()
        if v.startswith('['):
            v = [x.strip().strip('"\'') for x in v.strip('[]').split(',') if x.strip()]
        else:
            v = v.strip('"\'')
        fm[k.strip()] = v
    sections, cur = [], None
    for ln in body.split('\n'):
        if ln.startswith('## '):
            cur = {'title': ln[3:].strip(), 'md': []}; sections.append(cur)
        elif ln.startswith('# '):
            continue
        elif cur is None:
            sections.append({'title': '__lead__', 'md': [ln]}); cur = sections[-1]
        else:
            cur['md'].append(ln)
    for s in sections:
        s['md'] = '\n'.join(s['md'])
    return fm, sections

def parse_learning_path(sections):
    """00-03 是路径安排的唯一来源；结构缺失时阻止生成过期路径。"""
    body = '\n'.join(f'## {s["title"]}\n{s["md"]}' for s in sections)
    section = re.search(r'^#{2,3} [^\n]*七天计划[^\n]*\n(.*?)(?=^#{1,3} (?!第\s*\d+\s*天｜)|\Z)', body, re.M | re.S)
    if not section:
        raise ValueError('00-03 缺少「七天计划」')
    days = list(re.finditer(r'^### 第\s*(\d+)\s*天｜([^\n]+)\n(.*?)(?=^### |\Z)', section.group(1), re.M | re.S))
    if [int(d.group(1)) for d in days] != list(range(1, 8)):
        raise ValueError('00-03「七天计划」必须按顺序包含第 1—7 天')

    def readings(line):
        return [{'id': m.group(1), 'title': m.group(2).strip(), 'reread': bool(m.group(3))}
                for m in re.finditer(r'\[\[(\d\d-\d\d)\s+([^\]\n]+)\]\](（复读）)?', line)]

    plan = []
    for day in days:
        number, title, text = day.groups()
        lead = re.match(r'\*\*([^*\n]+)\*\*', text.strip())
        required = re.search(r'^\*\*必读（\d+\s*页）\*\*[：:]\s*(.+)$', text, re.M)
        required = readings(required.group(1)) if required else []
        extension = re.search(r'^\*\*延伸(?:（编写中）)?\*\*[：:]\s*(.+)$', text, re.M)
        question = re.search(r'^\*\*读完自查\*\*[：:]\s*(.+)$', text, re.M)
        if not required:
            raise ValueError(f'00-03 第 {number} 天缺少必读页')
        if not lead or not question:
            raise ValueError(f'00-03 第 {number} 天缺少首段加粗导语或读完自查')
        plan.append({'day': f'第 {number} 天', 'title': title.strip(), 'lead': lead.group(1),
                     'required': required, 'extension': readings(extension.group(1)) if extension else [],
                     'question': question.group(1).strip()})
    intro = re.search(r'\*\*(七天是[^*\n]+)\*\*', body)
    if not intro:
        raise ValueError('00-03 缺少七天阅读单元说明')
    return plan, intro.group(1)


def parse_sources(md, ctx):
    srcs = []
    for ln in md.splitlines():
        m = re.match(r'-\s*\[(S\d+)\]\s*(.*)', ln.strip())
        if not m:
            continue
        sid, rest = m.group(1), m.group(2)
        kind = re.search(r'类型：(研究|规范|启发式|经验)', rest)
        url = re.search(r'\((https?://[^)\s]+)\)', rest) or re.search(r'(https?://\S+)', rest)
        main = re.split(r'\s*｜', rest)[0]
        metadata = rest
        check = re.search(r'核验：([^｜|]*)', metadata)
        check_text = re.sub(r'\*\*|<[^>]+>', '', check.group(1)).strip() if check else ''
        date = re.search(r'\d{4}-\d{2}-\d{2}', check_text)
        status_text = re.split(r'\d{4}-\d{2}-\d{2}|[；，。]', check_text, maxsplit=1)[0].strip()
        if not check:
            verification = '核验状态未注明'
        elif status_text.startswith(('待核验', '未核验')):
            verification = '待核验'
        elif status_text.startswith('已'):
            verification = '已核验'
        else:
            status = re.match(r'(?:书目信息)?已核验|部分核验', status_text)
            verification = status.group() if status else status_text or '待核验'
        restricted = bool(re.search(r'付费|订阅|需登录|机构访问|访问受限|HTTP 403', metadata))
        srcs.append({'id': sid, 'html': inline(main, ctx), 'type': kind.group(1) if kind else '其他',
                     'url': url.group(1) if url else '', 'plain': re.sub(r'<[^>]+>', '', inline(main, ctx)),
                     'verification': verification,
                     'verified_date': date.group() if date else '', 'restricted': restricted})
    return srcs


def source_entry(x):
    bibliography = re.split(r'。?核验：', x['html'], maxsplit=1)[0].rstrip('。 ')
    bibliography = re.sub(r'<a\b[^>]*>(.*?)</a>', r'\1', bibliography, flags=re.S)
    date = f' · <time class="source-date" datetime="{x["verified_date"]}">{x["verified_date"]}</time>' if x['verified_date'] else ''
    access = '<p class="source-access">访问受限：原文可能需要订阅或机构权限</p>' if x['restricted'] else ''
    original = f'<a href="{html.escape(x["url"], quote=True)}" target="_blank" rel="noopener">打开原文 ↗</a>' if x['url'] else ''
    return (f'<div class="source-entry"><div class="source-heading"><b class="source-id">{x["id"]}</b>'
            f'<div class="source-bibliography">{bibliography}</div></div>'
            f'<p class="source-type">证据类型：{html.escape(x["type"])}</p>'
            f'<p class="source-check">{html.escape(x["verification"])}{date}</p>{access}'
            f'<div class="source-links">{original}<a href="../resources.html#{slug(x)}">在参考资料页查看</a></div></div>')


# ---------------------------------------------------------------- 页面外壳
def nav(base, current, help_key=False):
    items = [('index.html', '首页'), ('library.html', '知识库'), ('lab.html', '动手试')]
    links = ''.join(f'<a href="{base}{u}"{" aria-current=\"page\"" if current == t else ""}>{t}</a>' for u, t in items)
    return (f'<header class="topnav"><a class="logo" href="{base}index.html" aria-label="Unscrew UX"><i aria-hidden="true"></i><span class="logo-wordmark">Unscrew UX</span></a>'
            f'<nav class="pillnav" aria-label="主导航">{links}</nav>'
            f'<div class="top-tools">{HELP_KEY if help_key else ""}<button class="search-key" type="button"><kbd>/</kbd>搜索知识</button></div></header>')

CURSOR_HTML = '''<div class="cross h" id="crossH" aria-hidden="true"></div>
<div class="cross v" id="crossV" aria-hidden="true"></div>
<div class="cur" id="curRing" aria-hidden="true"><div class="cur-ring" id="ring"><i class="cursor-ticks"></i><i class="cursor-knob knob"></i></div><span class="cursor-value" id="cursorValue"></span></div>
<div class="cur" id="curDot" aria-hidden="true"><div class="cur-dot"></div></div>
<div class="cur" id="curTip" aria-hidden="true"><div class="cur-tip" id="tip">点击 · 接近</div></div>'''

HELP_KEY = '<button class="help-key" type="button" aria-label="显示本页提示" aria-pressed="false">?</button>'
TABS = [('library', '总览'), ('atlas', '星图'), ('path', '学习路径'), ('resources', '参考资料')]


def tabs(current):
    links = ''.join(f'<a href="{key}.html" data-tab="{key}"{' aria-current="page"' if key == current else ''}>{text}</a>' for key, text in TABS)
    return f'<nav class="kn-tabs" aria-label="知识库的四种看法" tabindex="-1">{links}<i class="kn-mark" aria-hidden="true"></i></nav>'


# UX44 Lab 与资源页的背景层：节点放在 body 开头，脚本装在 site.js 之后，只装这两页
BACKDROP_NODES = {
    'resources': '<div class="ux44-res" id="ux44-res" aria-hidden="true" hidden><div class="ux44-tint"></div><div class="ux44-clip"><div class="ux44-rail"></div><canvas class="ux44-drop"></canvas></div></div>\n',
}

def page(title, body, base, current='', data=None, demos=False, body_class='', extra_js=(), backdrop=''):
    data = data or {}
    cursor = 'data-demo=' in body or 'data-cursor-demo' in body
    backdrop_js = ''.join('\n<script>' + ASSET[f'backdrop-{name}.js'] + '</script>' for name in ('pages', backdrop)) if backdrop else ''
    js = ''.join(f'window.{k}={json.dumps(v, ensure_ascii=False)};' for k, v in data.items())
    return f'''<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
{FONTS}
{STATS}
<style>{ASSET["tokens.css"]}\n{ASSET["rux.css"]}\n{ASSET["site.css"]}</style>
<script>{ASSET["journey.js"]}</script>
</head>
<body{f' class="{html.escape(body_class, quote=True)}"' if body_class else ""}>
{BACKDROP_NODES.get(backdrop, '')}{nav(base, current, 'RUX_GUIDE' in data)}
{body}
{FOOTER}
<script>window.RUX_BASE={json.dumps(base)};{js}</script>
{"<script>" + ASSET["demos.js"] + "</script>" if demos else ""}{''.join('<script>' + ASSET[name] + '</script>' for name in extra_js)}
<script>{ASSET["site.js"]}</script>{"<script>" + ASSET["guide.js"] + "</script>" if "RUX_GUIDE" in data else ""}{backdrop_js}
{"<script>" + ASSET["atlas.js"] + "</script>" if body_class == "is-space" else ""}{"<script>" + ASSET["library.js"] + "</script><script>" + ASSET["backdrop-library.js"] + "</script>" if body_class == "is-library" else ""}{CURSOR_HTML if cursor else ""}
{"<script>" + ASSET["cursor.js"] + "</script>" if cursor else ""}
<script>{ASSET["track.js"]}</script>
</body>
</html>'''

HIER_DEMO = '''<div class="instrument" data-demo="hierarchy" data-cursor-scope="children" id="demo">
  <div class="inner">
    <div class="h-preview" data-h-preview data-cursor-demo>
      <p class="ev-title">设计入门分享会</p><p class="ev-sub">学习如何让页面主次分明</p>
      <p class="ev-group">周六 14:00—15:00<span>活动时间</span></p><p class="ev-group">线上<span>活动地点</span></p>
      <span class="ev-cta">报名参加</span><p class="ev-note">报名后可取消</p>
    </div>
    <div class="knobs control-fields" data-cursor-demo>
      <div class="control-field"><span class="control-label" id="h-size-label">标题字号</span><div class="control-value"><div class="knob" id="h-size" data-knob data-h="size" data-min="15" data-max="40" data-value="28" data-unit="px" aria-label="标题字号" aria-labelledby="h-size-label"></div><output data-knob-out aria-labelledby="h-size-label"></output></div></div>
      <div class="control-field"><span class="control-label" id="h-weight-label">标题字重</span><div class="control-value"><div class="knob" id="h-weight" data-knob data-h="weight" data-min="400" data-max="900" data-step="100" data-value="700" aria-label="标题字重" aria-labelledby="h-weight-label"></div><output data-knob-out aria-labelledby="h-weight-label"></output></div></div>
      <div class="control-field"><span class="control-label" id="h-gap-label">信息组间距</span><div class="control-value"><div class="knob" id="h-gap" data-knob data-h="gap" data-min="0" data-max="36" data-value="16" data-unit="px" aria-label="信息组间距" aria-labelledby="h-gap-label"></div><output data-knob-out aria-labelledby="h-gap-label"></output></div></div>
      <div class="control-field"><span class="control-label" id="h-contrast-label">次要文字淡化</span><div class="control-value"><div class="knob" id="h-contrast" data-knob data-h="contrast" data-min="0" data-max="100" data-value="45" data-unit="%" aria-label="次要文字淡化" aria-labelledby="h-contrast-label"></div><output data-knob-out aria-labelledby="h-contrast-label"></output></div></div>
      <label class="switch">模糊测试 <input type="checkbox" data-h="blur"></label>
      <div class="lcd"><span>次要文字 <b data-h-ratio></b></span><span data-h-status></span></div>
    </div>
  </div>
  <div class="inst-cap"><span>拖动旋钮（上下拖或方向键）。数值只供演示，不是推荐参数。 <button class="btn secondary small" type="button" data-h-reset>重置</button></span></div>
</div>'''

def gestalt_board(extra='', attrs=''):
    regions = ''.join(f'<i class="g-region g-region-{axis}" data-{axis}="{i}" aria-hidden="true"></i>'
                      for axis, count in [('row', 2), ('col', 3)] for i in range(1, count + 1))
    cards = ''.join(f'<div class="g-item" role="listitem" data-row="{i // 3 + 1}" data-col="{i % 3 + 1}"><span class="g-mark" aria-hidden="true"></span><span>文件 {i + 1:02d}</span></div>' for i in range(6))
    return f'<div class="g-board {extra}" role="list" aria-label="六个文件，两行三列" {attrs}>{regions}{cards}</div>'


GESTALT_DEMO = '''<section class="instrument gestalt-demo" id="demo" data-demo="gestalt" data-cursor-scope="children" aria-labelledby="g-title">
<div class="g-panel"><h2 id="g-title">原理演示</h2>
<p class="g-help" id="g-help">先一次只改变一种线索，再试着组合。可以试着用一句话描述你看到的分组。</p>
<div class="g-stage" data-cursor-demo>''' + gestalt_board(attrs='data-g-board data-color="off" data-shape="off" data-region="off"') + '''</div>
<div class="inst-cap">这是自我观察，不是知觉实验：不计分，也没有唯一正确的分组。</div>
<div class="g-controls control-fields" data-cursor-demo>
  <div class="control-field"><span class="control-label" id="g-gap-label">行列间距</span><div class="control-value"><div class="knob" data-knob data-g="gap" data-min="-100" data-max="100" data-value="0" aria-labelledby="g-gap-label" aria-describedby="g-help"></div><output data-knob-out aria-labelledby="g-gap-label">等距 · 0</output></div></div>
  <div class="control-field"><span class="control-label" id="g-color-label">颜色相似</span><div class="control-value"><div class="knob" data-knob data-g="color" data-min="0" data-max="2" data-step="1" data-value="0" data-labels="中性|按行 · 同行同色|按列 · 两侧列同色" aria-labelledby="g-color-label" aria-describedby="g-color-help"></div><output data-knob-out aria-labelledby="g-color-label">中性</output></div></div>
  <div class="control-field"><span class="control-label" id="g-shape-label">形状相似</span><div class="control-value"><div class="knob" data-knob data-g="shape" data-min="0" data-max="2" data-step="1" data-value="0" data-labels="中性|按行|按列" aria-labelledby="g-shape-label" aria-describedby="g-help"></div><output data-knob-out aria-labelledby="g-shape-label">中性</output></div></div>
  <div class="control-field"><span class="control-label" id="g-region-label">背景框</span><div class="control-value"><div class="knob" data-knob data-g="region" data-min="0" data-max="2" data-step="1" data-value="0" data-labels="关|按行|按列" aria-labelledby="g-region-label" aria-describedby="g-help"></div><output data-knob-out aria-labelledby="g-region-label">关</output></div></div>
</div>
<div class="g-actions"><p class="g-help" id="g-color-help">上下拖动、滚轮或方向键调节；PageUp / PageDown、Home / End 也可操作。颜色按行或按列交替使用两色；按列时，同列同色，两侧列也同色。</p><button class="btn secondary small" type="button" data-g-reset>重置</button></div>
<noscript><p class="g-help">交互需要 JavaScript；下方三张静态图可以直接阅读。</p></noscript>
</div></section>
<section class="gestalt-static" aria-labelledby="g-static-title"><h3 id="g-static-title">不操作，也能对照看</h3><div class="g-static-grid">
<figure>''' + gestalt_board('g-static-distance') + '''<figcaption><b>只改距离</b>缩小同行条目间距、拉大行间距；外观相同，没有背景框。</figcaption></figure>
<figure>''' + gestalt_board(attrs='data-shape="row"') + '''<figcaption><b>只改相似外观</b>上排圆形、下排方形；距离等距，颜色相同，没有背景框。</figcaption></figure>
<figure>''' + gestalt_board(attrs='data-region="column"') + '''<figcaption><b>只改共同区域</b>浅底框分别包住每列；条目距离、颜色和形状不变。</figcaption></figure>
</div></section>'''

FITTS_ENTRY = '''<section class="inline-fitts" data-demo="fitts" data-cursor-scope="children" id="demo" aria-label="Fitts 内嵌演示">
<h3>距离、宽度与指向难度</h3><div class="f-stage" data-f-stage data-cursor-demo><button class="f-start" data-f-start type="button" aria-label="起点"></button><button class="f-target" data-f-target type="button" aria-label="目标"></button><span class="f-dim" data-f-hint>先点击起点，再点击目标</span></div>
<div class="readouts"><div class="id"><b>难度指数 ID</b><span data-f-id>—</span></div><div><b>本次用时</b><span data-f-last>—</span></div><div><b>D / W</b><span><span data-f-dval></span>/<span data-f-wval></span></span></div></div>
<div class="inline-fitts-controls control-fields" data-cursor-demo><div class="control-field"><label class="control-label" for="inline-d">距离 D</label><div class="control-value"><input class="tactile" id="inline-d" type="range" data-f="d" min="120" max="500" value="320" aria-label="距离 D"><output data-f-dval></output></div></div><div class="control-field"><span class="control-label" id="inline-w-label">目标宽度</span><div class="control-value"><div class="knob" id="inline-w" data-knob data-f="w" data-min="20" data-max="100" data-value="40" data-unit="px" aria-labelledby="inline-w-label"></div><output data-knob-out data-f-wval></output></div></div><button class="btn secondary small" type="button" data-f-reset>重置</button></div>
<p class="explain" data-f-explain>调节距离或宽度，看看难度怎样变化。</p><ol class="log" data-f-log aria-live="polite"></ol>
<p class="notproved">当前设备、当前任务下的观察值，不是研究数据，也不是能力评分。计时包含停顿和按键动作。</p><a class="nav-link" href="{base}fitts.html" data-open-lab>打开独立演示<span class="arrow fwd" aria-hidden="true">→</span></a></section>'''

# ---------------------------------------------------------------- 生成知识页
# UX34：结构化数据只在这里校验，正文与新区域共享 inline()。
def split_glance_fields(text, maxsplit=-1):
    fields, start, protected = [], 0, False
    for i, char in enumerate(text):
        if char == '【':
            protected = True
        elif char == '】':
            protected = False
        elif char == '｜' and not protected and (maxsplit < 0 or len(fields) < maxsplit):
            fields.append(text[start:i].strip()); start = i + 1
    return fields + [text[start:].strip()]


def parse_glance(pid, sections):
    special = {}
    def fail(section, item, message):
        raise SystemExit(f'生成失败：{pid} {section}：{message}（{item}）')
    for section in sections:
        if section['title'] in ('速览', '推荐做法'):
            name = section['title']
            if name in special:
                fail(name, name, '章节重复')
            special[name] = section['md']
    if '推荐做法' in special and '速览' not in special:
        fail('推荐做法', '推荐做法', '推荐做法必须与速览同时出现')
    if '速览' not in special:
        return None, None
    sources = set()
    for section in sections:
        if section['title'].startswith('参考依据'):
            sources.update(re.findall(r'^\s*-\s*\[(S\d+)\]', section['md'], re.M))

    def evidence(text, section, item, required=True):
        tags = list(re.finditer(r'【(研究|规范|启发式|经验|推断)(?:｜([^】]*))?】', text))
        if required and not tags:
            fail(section, item, '缺证据标签（补标签，或明写【推断】）')
        for tag in tags:
            refs = re.findall(r'\[(S\d+)\]', tag.group(2) or '')
            if tag.group(1) != '推断' and not refs:
                fail(section, item, f'标签 {tag.group()} 缺 [S#] 来源编号')
            for ref in refs:
                if ref not in sources:
                    fail(section, item, f'引用的 [{ref}] 在参考依据中不存在')

    glance = {'when': '', 'mistakes': [], 'steps': []}
    seen, in_steps = set(), False
    for line in filter(None, (ln.strip() for ln in special['速览'].splitlines())):
        prefix, _, value = line.partition('：')
        if prefix in ('何时用', '常见错', '步骤'):
            if prefix in seen:
                fail('速览', line, f'“{prefix}”重复')
            seen.add(prefix)
            if prefix == '何时用':
                glance['when'] = value.strip()
                evidence(glance['when'], '速览', '何时用', required=False)
            elif prefix == '常见错':
                glance['mistakes'] = [x for x in split_glance_fields(value) if x]
                for num, mistake in enumerate(glance['mistakes'], 1):
                    evidence(mistake, '速览', f'常见错第 {num} 条', required=False)
            else:
                if value.strip():
                    fail('速览', line, '步骤须从下一行开始')
                in_steps = True
            continue
        match = re.fullmatch(r'(\d+)\.\s+(.+)', line)
        if not match or not in_steps:
            fail('速览', line, '无法识别的条目')
        num = len(glance['steps']) + 1
        item = f'第 {num} 步：{line}'
        pair = split_glance_fields(match.group(2), 1)
        if int(match.group(1)) != num or len(pair) != 2 or not all(pair):
            fail('速览', item, '步骤须按顺序写成 N. 动作｜说明')
        evidence(match.group(2), '速览', item)
        glance['steps'].append(pair)
    if not glance['when']:
        fail('速览', '何时用', '缺“何时用”')
    if not 1 <= len(glance['steps']) <= 4:
        fail('速览', '步骤', f'步骤有 {len(glance["steps"])} 条，步骤数不在 1–4（最多 4 条）')
    if len(glance['mistakes']) > 3:
        fail('速览', '常见错', f'常见错有 {len(glance["mistakes"])} 条，最多 3 条')
    if '推荐做法' not in special:
        return glance, None

    lab = {'name': '', 'controls': [], 'initial': {}, 'recommendations': []}
    seen = set()
    def assignment(raw, item):
        key, sep, value = raw.partition('=')
        if not sep or not re.fullmatch(r'[a-z0-9]+', key) or not re.fullmatch(r'[a-z0-9]+', value):
            fail('推荐做法', item, '参数须写成 控件=值（小写字母或数字）')
        return key, value
    for line in filter(None, (ln.strip() for ln in special['推荐做法'].splitlines())):
        prefix, sep, value = line.partition('：')
        if not sep or prefix not in ('示例', '控件', '起点', '推荐'):
            fail('推荐做法', line, '无法识别的条目')
        if prefix in ('示例', '起点'):
            if prefix in seen:
                fail('推荐做法', line, f'“{prefix}”重复')
            seen.add(prefix)
        fields = split_glance_fields(value)
        if prefix == '示例':
            if not re.fullmatch(r'[a-z0-9-]+', value):
                fail('推荐做法', line, '示例组件名不合规')
            lab['name'] = value
        elif prefix == '控件':
            if len(fields) < 2 or not re.fullmatch(r'[a-z0-9]+', fields[0]) or not fields[1]:
                fail('推荐做法', line, '控件名称或标题不合规')
            if not 2 <= len(fields[2:]) <= 4:
                fail('推荐做法', line, '控件选项数须为 2–4 个')
            evidence(fields[1], '推荐做法', f'控件 {fields[0]} 标题', required=False)
            options = []
            for raw in fields[2:]:
                key, eq, label = raw.partition('=')
                if not eq or not re.fullmatch(r'[a-z0-9]+', key) or not label or key in [x['value'] for x in options]:
                    fail('推荐做法', line, f'选项 {raw} 格式不合规或重复')
                evidence(label, '推荐做法', f'控件 {fields[0]} 选项 {key}', required=False)
                options.append({'value': key, 'label': label})
            if fields[0] in [x['key'] for x in lab['controls']]:
                fail('推荐做法', line, '控件重复')
            lab['controls'].append({'key': fields[0], 'label': fields[1], 'options': options})
        elif prefix == '起点':
            for raw in fields:
                key, val = assignment(raw, line)
                if key in lab['initial']:
                    fail('推荐做法', line, '起点与控件不一致：重复控件')
                lab['initial'][key] = val
        else:
            key, val = assignment(fields[0], line)
            if len(fields) < 3 or not fields[2].startswith('依据：') or not fields[2][3:].strip():
                fail('推荐做法', line, '缺依据，不给按钮')
            if len(fields) != 4 or not fields[3].startswith('条件：') or not fields[3][3:].strip():
                fail('推荐做法', line, '缺条件或格式错误，不给按钮')
            if not fields[1]:
                fail('推荐做法', line, '缺推荐标题')
            evidence(fields[1], '推荐做法', f'推荐 {key} 标题', required=False)
            evidence(fields[2][3:], '推荐做法', line)
            evidence(fields[3][3:], '推荐做法', f'推荐 {key} 条件', required=False)
            lab['recommendations'].append({'key': key, 'value': val, 'title': fields[1], 'basis': fields[2][3:], 'condition': fields[3][3:]})
    if not 1 <= len(lab['controls']) <= 4:
        fail('推荐做法', '控件', f'控件数须为 1–4 个，实际 {len(lab["controls"])} 个')
    keys = {c['key'] for c in lab['controls']}
    if keys != set(lab['initial']):
        fail('推荐做法', '起点', f'起点与控件不一致：{sorted(keys ^ set(lab["initial"]))}')
    for control in lab['controls']:
        key, options = control['key'], {x['value'] for x in control['options']}
        if lab['initial'][key] not in options:
            fail('推荐做法', f'起点：{key}={lab["initial"][key]}', '起点与控件不一致：值不在选项内')
        picks = [r for r in lab['recommendations'] if r['key'] == key]
        if len(picks) != 1 or picks[0]['value'] not in options:
            fail('推荐做法', f'推荐：{key}', '推荐与控件不一致：须恰好 1 条，且值在选项内')
    if any(r['key'] not in keys for r in lab['recommendations']):
        fail('推荐做法', '推荐', '推荐与控件不一致：存在未声明的控件')
    if not lab['name'] or not (RUX / '示例' / f'{lab["name"]}.js').is_file():
        fail('推荐做法', f'示例：{lab["name"]}', '示例组件文件缺失')
    return glance, lab


def glance_legend(sections):
    """UX34r：只解释本页正文实际使用的证据等级，不进入目录或搜索索引。"""
    text = '\n'.join(s['title'] + '\n' + s['md'] for s in sections
                     if not s['title'].startswith(('图解需求', '【给审核者】')))
    tags = re.findall(r'【(研究|规范|启发式|经验|推断)(?:｜([^】]*))?】', text)
    levels = {level for level, _ in tags}
    meanings = (
        ('研究', '有实验或实证研究支持'),
        ('规范', '官方标准或平台规范的要求'),
        ('启发式', '业内专家归纳的做法原则，好用但不是精确规律'),
        ('经验', '作者或从业者的个人经验'),
        ('推断', '本站根据已有来源推出来的，没有直接来源'),
    )
    items = [f'<strong>{level}</strong>＝{meaning}' for level, meaning in meanings if level in levels]
    if any(SOURCE_ID_RE.search(refs) for _, refs in tags):
        items.append('S1 这类编号＝本页“参考依据”里的第几条来源，点带编号的标签，可查看对应来源')
    return '<p class="glance-legend">标签怎么读：' + '；'.join(items) + '。</p>'


def render_glance(glance, lab, ctx, legend):
    mistakes = ('<div class="glance-cell"><h3>常见错</h3><ul>' + ''.join(f'<li>{inline(x, ctx)}</li>' for x in glance['mistakes']) + '</ul></div>') if glance['mistakes'] else ''
    steps = [f'<strong>{inline(action, ctx)}：</strong>{inline(note, ctx)}' for action, note in glance['steps']]
    steps_html = f'<p>{steps[0]}</p>' if len(steps) == 1 else '<ol>' + ''.join(f'<li>{x}</li>' for x in steps) + '</ol>'
    out = (f'<section class="glance" id="glance" aria-labelledby="glance-h"><h2 id="glance-h">速览<span>· 先读这一块，要细节再展开下面</span></h2>'
           f'<div class="glance-grid"><div class="glance-cell"><h3>何时用</h3><p>{inline(glance["when"], ctx)}</p></div>{mistakes}</div>'
           f'<div class="glance-steps"><h3>怎么做</h3>{steps_html}</div>{legend}</section>')
    if lab:
        data = {'controls': lab['controls'], 'initial': lab['initial'], 'recommendations': [{k: r[k] for k in ('key', 'value')} for r in lab['recommendations']]}
        payload = json.dumps(data, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')
        # 控件文案同样用 inline；运行时移动现有节点，不克隆证据按钮。
        labels = ''.join(f'<span data-control-label="{c["key"]}">{inline(c["label"], ctx)}</span>' + ''.join(f'<span data-option-label="{c["key"]}:{o["value"]}">{inline(o["label"], ctx)}</span>' for o in c['options']) for c in lab['controls'])
        rows = ''.join(f'<div class="lab-row" data-pick="{r["key"]}"><h3>{inline(r["title"], ctx)}</h3><p class="lab-basis">依据：{inline(r["basis"], ctx)}</p><p class="lab-condition">适用条件：{inline(r["condition"], ctx)}</p></div>' for r in lab['recommendations'])
        out += (f'<section class="lab" id="lab" aria-labelledby="lab-h" data-lab="{lab["name"]}"><h2 id="lab-h">可调示例：调一调，再看推荐做法</h2>'
                f'<script type="application/json" id="lab-data">{payload}</script><div data-lab-labels hidden>{labels}</div>'
                f'<div class="lab-grid" hidden><div class="lab-side"></div><div class="lab-host"></div></div>'
                f'<p class="lab-disclaimer">本站构造的示例，非真实服务</p><div class="lab-reasons"><h3>这套推荐是基于什么</h3>{rows}</div></section>')
    return out


def build_article(fm, sections, topics, all_sources, reasons):
    pid = fm['id']
    ctx = {'topics': topics, 'base': '../', 'cited': set(), 'toc': [], 'sid': '', 'h3n': 0}
    glance, lab = parse_glance(pid, sections)
    legend = glance_legend(sections) if glance else ''
    sections = [s for s in sections if s['title'] not in ('速览', '推荐做法')]
    fold_open, fold_done = False, False
    fold_count, fold_index = 0, None
    parts, sources = [], []
    n = 0
    for s in sections:
        t = s['title']
        if t == '__lead__':
            ctx['toc'].append({'sub': []}); parts.append(blocks(s['md'], ctx)); ctx['toc'].pop()
            if glance:
                parts.append(render_glance(glance, lab, ctx, legend))
            continue
        if t.startswith('图解需求') or t.startswith('【给审核者】'):
            continue
        if glance:
            outside = t.startswith(('关联知识', '参考依据', '待验证'))
            if fold_open and outside:
                parts.append('</div>'); fold_open = False; fold_done = True
            elif not fold_open and not fold_done and not outside:
                fold_index = len(parts)
                parts.append(f'<button class="fold" type="button" data-fold-toggle aria-expanded="false" aria-controls="body-fold"><span data-fold-label>完整正文 · {fold_count} 节</span><small data-fold-hint>点开读定义、机制、适用条件与误用</small></button>'
                             '<div class="body-fold" id="body-fold" data-fold-body hidden="until-found">')
                fold_open = True
        if t.startswith('参考依据'):
            sources = parse_sources(s['md'], ctx)
            items = ''.join(f'<li id="src-{x["id"]}">{source_entry(x)}</li>' for x in sources)
            n += 1; ctx['toc'].append({'id': f's{n}', 'title': '参考依据', 'sub': []})
            notes = '\n'.join(ln for ln in s['md'].splitlines()
                              if not re.match(r'(?:-\s*\[S\d+\]|\[S\d+\]:)', ln.strip()))
            ctx['sid'] = f's{n}'; ctx['h3n'] = 0
            explanation = blocks(notes, ctx)
            if sources:
                parts.append(f'<h2 class="references-heading"><button id="s{n}" class="references-toggle" type="button" data-references-toggle aria-expanded="false" aria-controls="references-list">参考依据 · {len(sources)} 条来源</button></h2>'
                             f'<div class="references-list" id="references-list" hidden>{explanation}<ul class="sources-list">{items}</ul></div>')
            else:
                parts.append(f'<h2 id="s{n}"><span class="sec">{n:02d}</span>参考依据</h2>{explanation}')
            continue
        clean = re.sub(r'（仅 demo.*?）', '', t)
        if t.startswith('原理演示') or t.startswith('待验证'):
            label = '演示说明：学习问题、操作、边界与静态替代' if t.startswith('原理演示') else '待验证事项与更新记录'
            parts.append(f'<details><summary>{label}</summary>{blocks(s["md"], ctx)}</details>'); continue
        n += 1; ctx['sid'] = f's{n}'; ctx['h3n'] = 0
        if fold_open:
            fold_count += 1
        ctx['toc'].append({'id': f's{n}', 'title': clean, 'sub': []})
        if t.startswith('关联知识'):
            items = []
            for ln in s['md'].splitlines():
                links = list(re.finditer(r'\[\[(\d\d-\d\d)\s*([^\]]*)\]\]', ln))
                if not links:
                    continue
                label = re.sub(r'^[-*]\s*', '', ln[:links[0].start()].strip()).rstrip('：:').strip()
                badge = f' <small class="status wip">{html.escape(label)}</small>' if label else ''
                why = ln[links[-1].end():].lstrip(' \t，、：:,')
                for link in links:
                    rid, name = link.groups()
                    reasons[(pid, rid)] = why
                    pub = topics.get(rid, {}).get('status') == 'pub'
                    href = f'{rid}.html' if pub else f'../area-{rid[:2]}.html#p-{rid}'
                    items.append(f'<li><a href="{href}"><b>{rid} {html.escape(name)}{"" if pub or "编写中" in label else " · 编写中"}{badge}</b><span>{inline(why, ctx)}</span></a></li>')
            parts.append(f'<h2 id="s{n}"><span class="sec">{n:02d}</span>关联知识</h2><ul class="related">{"".join(items)}</ul>')
            continue
        parts.append(f'<h2 id="s{n}"><span class="sec">{n:02d}</span>{inline(clean, ctx)}</h2>' + blocks(s['md'], ctx))
        if fm.get('demo') == '有' and pid == '01-01' and t.startswith('定义'):
            parts.append(HIER_DEMO)
        if fm.get('demo') == '有' and pid == '02-01' and t.startswith('作用机制'):
            parts.append(FITTS_ENTRY.format(base='../'))
        if fm.get('demo') == '有' and pid == '01-06' and t.startswith('作用机制'):
            parts.append(GESTALT_DEMO)
            ctx['toc'].append({'id': 'demo', 'title': '原理演示', 'sub': []})
    if fold_open:
        parts.append('</div>')
    if fold_index is not None:
        parts[fold_index] = parts[fold_index].replace('完整正文 · 0 节', f'完整正文 · {fold_count} 节')
    for x in sources:
        all_sources.append((pid, fm['title'], x))
    toc = ''.join(f'<li><a href="#{e["id"]}">{html.escape(e["title"])}</a>' +
                  ('<ol>' + ''.join(f'<li><a href="#{h}" style="padding-left:var(--space-caption-bottom);font-size:var(--fs-cmdk-item-t-small-font-size)">{html.escape(tt)}</a></li>' for h, tt in e['sub']) + '</ol>' if e['sub'] and len(e['sub']) > 3 else '') + '</li>'
                  for e in ctx['toc'] if e.get('id'))
    if glance:
        toc = '<li><a href="#glance">速览</a></li>' + ('<li><a href="#lab">可调示例</a></li>' if lab else '') + toc
    source_templates = ''.join(f'<template id="source-template-{x["id"]}">{source_entry(x)}</template>' for x in sources)
    order = sorted(t for t in topics if topics[t]['status'] == 'pub')
    k = order.index(pid)
    prev_l = pager_link(f'{order[k - 1]}.html', f'{order[k - 1]} {topics[order[k - 1]]["title"]}', '上一篇', True) if k > 0 else pager_link('../path.html', '学习路径', '上一篇', True)
    next_l = pager_link(f'{order[k + 1]}.html', f'{order[k + 1]} {topics[order[k + 1]]["title"]}', '下一篇') if k + 1 < len(order) else pager_link('../path.html', '回到学习路径', '下一篇')
    area = AREAS[pid[:2]][0]
    aliases = '、'.join(fm.get('aliases', []) or [])
    sample = pid == '01-01'
    area_href = f'../area-{pid[:2]}.html'
    back = f'<a class="journey-back nav-link" data-journey-back href="{area_href}"><span class="arrow back" aria-hidden="true">←</span><span data-back-label>返回 {pid[:2]} {area}</span></a>'
    title_attrs = f' data-article-title="{pid}" tabindex="-1"'
    figure = '''<figure class="continuity-figure" id="hierarchy-figure" tabindex="-1" aria-labelledby="hierarchy-caption">
      <div class="fragment-viewport"><div class="fragment-scene" data-fragment-scene aria-hidden="true"></div></div>
      <figcaption id="hierarchy-caption"><strong>从开场带来的同一组信息</strong>标题放大，时间与地点分组，报名入口突出。改变的是视觉主次，示例文案保持一致；这不是实际活动。</figcaption>
    </figure>''' if sample else ''
    header = f'''{back}
    <div class="crumbs"><a href="../library.html">知识库</a> / <a href="{area_href}">{pid[:2]} {area}</a> / {html.escape(fm["title"])}</div>
    <span class="chip brand">{pid}</span>
    <h1{title_attrs}>{html.escape(fm["title"])}</h1>'''
    if glance:
        header = f'''<div class="article-trail">{back}<div class="crumbs"><a href="../library.html">知识库</a> / <a href="{area_href}">{pid[:2]} {area}</a> / {html.escape(fm["title"])}</div></div>
    <div class="article-title"><span class="chip brand">{pid}</span><h1{title_attrs}>{html.escape(fm["title"])}</h1></div>'''
    body = f'''<div class="reader{' has-glance' if glance else ''}">
  <aside class="toc" data-toc aria-label="本页章节"><p>本页章节</p><ol>{toc}</ol></aside>
  <article class="paper">
{header}
    <p class="en">{html.escape(fm.get("title_en", ""))}</p>
    <div class="meta">{f'<span class="chip">别名：{html.escape(aliases)}</span>' if aliases else ''}<span class="chip">更新 {fm.get("updated", "")}</span><span class="chip">{str(len(sources)) + " 个来源" if sources else "无外部来源"}</span><a class="chip" href="../atlas.html?focus={pid}" style="text-decoration:none">在星图中查看</a></div>
{figure}
    {"".join(parts)}
    <nav class="pager" aria-label="翻页">{prev_l}<span class="pager-count">第 {k + 1} 篇 · 共 {len(order)} 篇</span>{next_l}</nav>
  </article>
</div>
<section class="source-card" id="source-card" role="region" aria-label="来源" tabindex="-1" hidden>
  <div class="source-card-header"><strong data-source-label>来源</strong><button class="source-close" type="button" data-source-close aria-label="关闭来源卡">×</button></div>
  <div class="source-card-body" data-source-body></div>
</section>
{source_templates}{'<noscript><style>[data-fold-body]{display:block!important;content-visibility:visible!important}[data-fold-toggle],.lab-disclaimer{display:none!important}</style></noscript>' if glance else ''}'''
    extra_js = ['glance.js'] if glance else []
    if lab:
        component = f'示例/{lab["name"]}.js'
        ASSET[component] = (RUX / component).read_text(encoding='utf-8')
        extra_js += ['示例/lab.js', component]
    return page(f'{fm["title"]} · Unscrew UX', body, '../', '知识库', {'RUX_PAGE': {'id': pid}}, demos=True, extra_js=extra_js), ctx['toc']

def slug(x):
    key = re.sub(r'^https?://(www\.)?', '', x['url']) or x['plain'][:40]
    return 'r-' + re.sub(r'[^a-z0-9]+', '-', key.lower()).strip('-')[:60].strip('-')

def pager_link(href, title, label, back=False):
    direction, arrow = ('back', '←') if back else ('fwd', '→')
    icon = f'<span class="arrow {direction}" aria-hidden="true">{arrow}</span>'
    text = f'<span class="label"><small>{label}</small>{html.escape(title)}</span>'
    return f'<a class="nav-link pager-{direction}" href="{href}">{icon + text if back else text + icon}</a>'


# ---------------------------------------------------------------- 主流程
def main():
    names = read_names()
    topics = read_inventory(names)
    published = []
    for md in sorted((ROOT / '内容').rglob('*.md')):
        if md.name == '知识内容清单.md':
            continue
        fm, secs = parse_md(md)
        if fm.get('id') in topics:
            topics[fm['id']]['status'] = 'pub'
            topics[fm['id']]['title'] = fm.get('title', topics[fm['id']]['title'])
            topics[fm['id']]['en'] = fm.get('title_en', topics[fm['id']]['en'])
            topics[fm['id']]['aliases'] = fm.get('aliases', [])
            published.append((fm, secs))

    path_source = next((secs for fm, secs in published if fm['id'] == '00-03'), None)
    if path_source is None:
        raise SystemExit('学习路径生成失败：内容/ 中未找到 00-03')
    try:
        plan, _ = parse_learning_path(path_source)
    except ValueError as error:
        raise SystemExit(f'学习路径解析失败：{error}') from error

    all_sources, reasons, index, library_cards = [], {}, [], []
    order = list(dict.fromkeys(r['id'] for day in plan for r in day['required'] if topics[r['id']]['status'] == 'pub'))
    guide = lambda name: {'RUX_GUIDE': {'page': name, 'order': order if name == 'library' else []}}
    for fm, secs in published:
        out, toc = build_article(fm, secs, topics, all_sources, reasons)
        (OUT / 'library' / f'{fm["id"]}.html').write_text(out, encoding='utf-8', newline='\n')
        # 与文章共享渲染后的核心结论来源，不另行解析 Markdown。
        conclusion = re.search(r'<div class="conclusion"><b>核心结论</b>(.*?)</div>', out, re.S)
        lead = conclusion.group(1) if conclusion else ''
        lead = re.sub(r'<(?:button|span) class="tag[^"<]*"[^>]*>.*?</(?:button|span)>', '', lead, flags=re.S)
        lead = html.unescape(re.sub(r'<[^>]+>', '', lead)).strip()
        lead = re.sub(r'\s+', ' ', lead)
        if '。' in lead:
            lead = lead.split('。', 1)[0] + '。'
        topic = topics[fm['id']]
        library_cards.append({'id': fm['id'], 'num': fm['id'], 'title': fm['title'],
                              'en': fm.get('title_en', ''), 'code': topic['area'],
                              'area': AREAS[topic['area']][0], 'q': topic['q'], 'lead': lead,
                              'url': f'library/{fm["id"]}.html',
                              'demo': f'library/{fm["id"]}.html#demo' if 'id="demo"' in out else ''})
        # 每一节的正文纯文本，用于全文搜索（例如搜"按钮"能找到 Fitts 定律）
        art = out[out.index('<article'):out.index('<nav class="pager"')]
        anchors = [(m.start(), m.group(1)) for m in re.finditer(r'<h[23] id="(s\d+(?:-\d+)?)"', art)] + [(len(art), None)]
        texts = {}
        for (a, hid), (b, _) in zip(anchors, anchors[1:]):
            chunk = re.sub(r'<details>.*?</details>', ' ', art[a:b], flags=re.S)
            chunk = re.sub(r'<button class="tag".*?</button>|<span class="tag[^"]*"[^>]*>.*?</span>', ' ', chunk, flags=re.S)
            texts[hid] = html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', chunk))).strip()[:1800]
        for e in toc:
            if e.get('id'):
                index.append({'kind': 'section', 'id': fm['id'], 'title': e['title'], 'page': fm['title'], 'url': f'library/{fm["id"]}.html#{e["id"]}', 'status': 'pub', 'text': texts.get(e['id'], '')})
                for h, tt in e['sub']:
                    index.append({'kind': 'section', 'id': fm['id'], 'title': tt, 'page': fm['title'], 'url': f'library/{fm["id"]}.html#{h}', 'status': 'pub', 'text': texts.get(h, '')})
        print('知识页', fm['id'], fm['title'])

    for pid, t in topics.items():
        url = f'library/{pid}.html' if t['status'] == 'pub' else f'area-{pid[:2]}.html#p-{pid}'
        index.insert(0, {'kind': 'page', 'id': pid, 'title': t['title'], 'en': t['en'], 'aliases': t.get('aliases', []), 'desc': t['q'][:40], 'url': url, 'status': t['status']})
    data = {'RUX_INDEX': index}
    # 知识页不内联索引（会让每页大几倍），打开搜索时由 site.js 加载这一份
    (OUT / 'search-index.js').write_text(f'window.RUX_INDEX={json.dumps(index, ensure_ascii=False)};\n', encoding='utf-8', newline='\n')

    # 八个领域页保留原有输出；总览使用已上线知识卡片。
    for code, (name, desc) in AREAS.items():
        items = [t for t in topics.values() if t['area'] == code]
        pubn = sum(t['status'] == 'pub' for t in items)
        rows = []
        for t in items:
            pub = t['status'] == 'pub'
            start = (f'<a class="area-article" id="entry-{t["id"]}" data-journey="article" href="library/{t["id"]}.html">'
                     if pub else '<div class="area-article pending-article">')
            end = '<span class="go">阅读<span class="arrow fwd" aria-hidden="true">→</span></span></a>' if pub else '<span class="status wip">编写中</span></div>'
            rows.append(f'<li id="p-{t["id"]}">{start}<span class="id">{t["id"]}</span><div><h2 data-article-title="{t["id"]}">{html.escape(t["title"])}</h2><p>{html.escape(t["q"])}</p></div>{end}</li>')
        codes = list(AREAS); k = codes.index(code)
        peers = (pager_link(f'area-{codes[k-1]}.html', f'{codes[k-1]} {AREAS[codes[k-1]][0]}', '上一领域', True) if k else '')
        peers += (pager_link(f'area-{codes[k+1]}.html', f'{codes[k+1]} {AREAS[codes[k+1]][0]}', '下一领域') if k+1 < len(codes) else '')
        body = f'''<main class="page area-page"><a class="journey-back nav-link" data-journey-back href="library.html"><span class="arrow back" aria-hidden="true">←</span><span data-back-label>返回知识库总览</span></a>
<section class="area-board glass" data-area-card="{code}" aria-labelledby="area-title">
<h1 class="area-heading" id="area-title"><span class="area-number" data-area-number="{code}">{code}</span><span data-area-title="{code}">{name}</span></h1>
<p class="area-intro">{desc}</p><p class="area-count">{len(items)} 篇知识 · 已发布 {pubn} 篇</p><ol class="area-articles">{"".join(rows)}</ol>
<nav class="pager" aria-label="领域切换">{peers}</nav></section></main>'''
        (OUT / f'area-{code}.html').write_text(page(f'{code} {name} · Unscrew UX', body, '', '知识库', data), encoding='utf-8', newline='\n')
    library_cards.sort(key=lambda c: c['id'])
    knot_at = max((i + 1 for i, c in enumerate(library_cards) if c['code'] == '02'), default=len(library_cards))
    library_cards.insert(knot_at, {'id': 'knot', 'num': '演示', 'title': '扭结演示：转速、距离与发光',
                                  'code': '02', 'area': AREAS['02'][0], 'q': '三个参数怎样改变你先注意到什么？',
                                  'en': 'Knot Playground', 'knot': True,
                                  'lead': '拖动三个滑杆，分别感受运动、接近与强调怎样改变注意力的去向。'})
    library_data = {**data, 'RUX_LIBRARY': {'cards': library_cards,
                    'wip': sum(t['status'] != 'pub' for t in topics.values()),
                    'areas': [[code, name] for code, (name, _) in AREAS.items()]}}
    body = f'''<div id="ux44-water" aria-hidden="true" hidden><canvas></canvas></div><div class="ux44-number" aria-hidden="true"><span class="is-on"></span><span></span></div>
<span class="ux44-domain" aria-hidden="true"></span>
<div class="ux29-head"><div class="kn-head"><div class="kn-row">{tabs('library')}<a class="nav-link kn-first" href="path.html"><span data-first-label>第一次来？从头开始读</span><span class="arrow fwd" aria-hidden="true">→</span></a></div>
<h1 class="sr-only">知识库总览</h1><p class="page-line">每篇一句结论，排在一起就是总览。</p><div class="kn-tipslot"></div></div><div class="ux29-actions">  <div class="seg" role="group" aria-label="布局"><span class="blk" aria-hidden="true"></span>
    <button type="button" data-mode="queue" aria-pressed="true">队列</button><button type="button" data-mode="strip" aria-pressed="false">卡带</button><button type="button" data-mode="grid" aria-pressed="false">网格</button></div>
  <button type="button" class="play" id="play"><span class="lbl">▶ 自动翻看</span><span class="bar" aria-hidden="true"></span></button>
</div></div>
<main class="main" id="main">
  <h2 class="gtitle" id="gtitle" aria-hidden="true"></h2>
  <ul class="stage" id="stage" aria-label="知识卡片"></ul>
  <p class="gnote" id="gnote"></p>
  <aside class="panel" id="panel" aria-label="当前卡片"><div class="body"></div></aside>
  <section class="demo" id="demo" hidden aria-labelledby="demoTitle">
    <div class="slot"></div>
    <div class="dstage" id="dstage">
      <div class="dh"><b>演示</b><span>扭结演示</span></div>
      <svg id="knotSvg" viewBox="0 0 600 450" aria-hidden="true"></svg>
      <button type="button" class="nav-link x late" id="dclose" aria-label="关闭演示">×</button>
      <button type="button" class="nav-link dplay late" id="dplay" hidden>▶ 播放旋转</button>
    </div>
    <div class="dside">
      <div class="g g1"><p class="eb">演示 · 交互设计基础</p><h2 id="demoTitle" tabindex="-1">扭结演示：转速、距离与发光</h2>
        <p class="d">拖动三个滑杆，分别感受运动、接近与强调怎样改变你先注意到什么。</p></div>
      <div class="g g2">
        <div class="ctl"><label for="c-speed">转速</label><input class="tactile" type="range" id="c-speed" min="0" max="1" step=".05" value=".2"><output for="c-speed" id="o-speed"></output></div>
        <div class="ctl"><label for="c-rad">周边分布半径</label><input class="tactile" type="range" id="c-rad" min="1.2" max="2.4" step=".1" value="1.6"><output for="c-rad" id="o-rad"></output></div>
        <div class="ctl"><label for="c-glow">发光强度</label><input class="tactile" type="range" id="c-glow" min="0" max="100" step="5" value="30"><output for="c-glow" id="o-glow"></output></div>
      </div>
      <div class="g g3"><h3>相关知识</h3><div class="minis" id="minis"></div></div>
      <div class="g g4"><pre class="code" id="code" aria-label="参数代码（只读）"></pre></div>
    </div>
  </section>
</main>
<nav class="dock" id="dock" aria-label="领域"><div class="track"><span class="hl" aria-hidden="true"></span></div></nav>
<p class="sr-only" id="sr" aria-live="polite"></p>
<div class="cdot" id="cdot" aria-hidden="true"><span></span></div>
<canvas class="ux44-meter" aria-hidden="true"></canvas>
<div class="ux44-meter ux44-meter-fallback" aria-hidden="true" hidden><i class="ux44-meter-track"><i class="ux44-meter-fill"></i></i></div>
<span class="ux44-count" aria-hidden="true" hidden></span>
'''
    (OUT / 'library.html').write_text(page('知识库 · Unscrew UX', body, '', '知识库', {**library_data, **guide('library')}, body_class='is-library'), encoding='utf-8', newline='\n')

    # 学习路径：主题、清单、复读和自查均来自 00-03 正文。
    def path_reading(reading, required):
        pid = reading['id']
        pub = topics[pid]['status'] == 'pub'
        label = html.escape(f'{pid} {reading["title"]}')
        link = f'<a href="library/{pid}.html">{label}</a>' if pub else f'<span>{label} · 编写中</span>'
        reread = '<span class="reread">复读</span>' if reading['reread'] else ''
        attrs = f' data-id="{pid}" data-status="{topics[pid]["status"]}"' if required else ''
        check = '<span class="check">✓</span>' if required else ''
        return f'<li{attrs} class="{"" if pub else "wip"}">{check}<span class="path-reading">{link}{reread}</span></li>'

    days = ''
    for day in plan:
        required = ''.join(path_reading(r, True) for r in day['required'])
        extension = (f'<div class="path-extension"><h4>延伸</h4><ol>{"".join(path_reading(r, False) for r in day["extension"])}</ol></div>'
                     if day['extension'] else '')
        days += f'''<li class="day glass"><span class="d">{day['day']}</span><div class="day-body"><h3>{html.escape(day['title'])}</h3>
<p class="day-lead">{html.escape(day['lead'])}</p><h4>必读</h4><ol>{required}</ol>{extension}
<div class="path-selfcheck"><h4>读完自查</h4><p>{html.escape(day['question'])}</p></div></div></li>'''
    # 七天之后：路径页没列的已发布篇目按领域列出；不带 data-id，不进“已读”计数
    listed = {r['id'] for day in plan for r in day['required'] + day['extension']}
    rest = [t for t in topics.values() if t['status'] == 'pub' and t['id'] not in listed]
    after = ''
    if rest:
        groups_html = ''.join(
            f'<h4>{AREAS[code][0]}</h4><ol>' + ''.join(path_reading({'id': t['id'], 'title': t['title'], 'reread': False}, False) for t in rest if t['area'] == code) + '</ol>'
            for code in AREAS if any(t['area'] == code for t in rest))
        after = (f'<div class="day glass day-after"><span class="d">之后</span><div class="day-body"><h3>七天之后 · {len(rest)} 篇</h3>'
                 f'<p class="day-lead">不用按顺序读，遇到问题再查。</p>{groups_html}</div></div>')
    body = f'''<main class="page"><div class="kn-above">{tabs('path')}</div><div class="page-head"><span class="eyebrow">LEARNING PATH</span><h1>七天入门路径</h1>
<p>照这个顺序读就行，读过会打勾（只记在你的浏览器里）。</p></div>
<div class="path-progress glass"><span>已读</span><div class="bar"><i data-progress-bar></i></div><b data-progress-label>0 / 0</b><a class="btn primary small" data-continue href="#">开始</a><button class="btn secondary small" type="button" data-reset-progress>清空进度</button></div>
<ol class="days" data-path>{days}</ol>{after}</main>'''
    (OUT / 'path.html').write_text(page('学习路径 · Unscrew UX', body, '', '知识库', {**data, **guide('path')}), encoding='utf-8', newline='\n')

    # UX28 知识星图（graph 的生成逻辑保持不变）
    graph = {'nodes': {}, 'edges': {}}
    for pid, t in topics.items():
        graph['nodes'][pid] = {'title': t['title'], 'area': AREAS[t['area']][0], 'status': t['status'], 'q': t['q'], 'url': f'library/{pid}.html' if t['status'] == 'pub' else f'area-{pid[:2]}.html#p-{pid}'}
        edges = {}
        for r in t['rel']:
            if r in topics:
                edges[r] = reasons.get((pid, r)) or reasons.get((r, pid)) or '内容清单中标记为相关'
        for (a, b), why in reasons.items():
            if a == pid and b in topics:
                edges[b] = why
        graph['edges'][pid] = [{'to': k, 'why': v} for k, v in edges.items()]
    # 文字版静态输出；邻接关系与 atlas.js 相同，保留原始单向原因。
    neighbours = {pid: {} for pid in graph['nodes']}
    for pid, edges in graph['edges'].items():
        for edge in edges:
            other = edge['to']
            if other not in neighbours:
                continue
            neighbours[pid].setdefault(other, edge)
            neighbours[other].setdefault(pid, edge)
    star_sections = []
    for code, (area_name, _) in AREAS.items():
        rows = []
        for pid in sorted(graph['nodes']):
            if not pid.startswith(code + '-'):
                continue
            node = graph['nodes'][pid]
            related = list(neighbours[pid])
            detail = ('' if node['status'] == 'pub' else '编写中 · ') + f'{len(related)} 条连线'
            if related:
                detail += '：' + '、'.join(graph['nodes'][other]['title'] for other in related[:4]) + (' 等' if len(related) > 4 else '')
            rows.append(f'<li><button type="button" data-k="{pid}">{html.escape(node["title"])}<small>{html.escape(detail)}</small></button></li>')
        star_sections.append(f'<section><h3><span>{code}</span>{html.escape(area_name)}</h3><ul>{"".join(rows)}</ul></section>')
    body = f'''<main>
<header class="ux28-top"><div>{tabs('atlas')}<h1 class="sr-only">知识星图</h1><p class="page-line">每篇写下和谁有关、为什么，连起来就是星图。</p></div></header>
<div class="ux28-sky" id="sky" tabindex="0" role="group" aria-roledescription="星系图" aria-label="知识星图：{len(AREAS)} 个星团，{len(graph['nodes'])} 颗星" aria-describedby="skyHelp">
<canvas aria-hidden="true"></canvas><div class="ux28-dot" id="dot" aria-hidden="true"></div>
<div class="ux28-hud" aria-hidden="true">视野 <b id="hudName">全星系</b><span class="ux28-bar"><i id="hudDot"></i></span></div>
<aside class="ux28-card" id="card"><div class="ux28-body"></div></aside>
<p id="skyHelp" class="ux28-sr-only">方向键在星之间移动，回车点开，锁定后左右键依次切换相关星，再按回车打开这篇，Esc 返回，加号减号拉近拉远。下方文字版列出全部星与连线。</p>
<p id="sr" class="ux28-sr-only" aria-live="polite" aria-atomic="true"></p></div>
<details class="ux28-all" id="all"><summary>文字版：按星团列出全部 {len(graph['nodes'])} 颗星</summary><div class="ux28-list" id="list">{"".join(star_sections)}</div></details>
</main>'''
    (OUT / 'atlas.html').write_text(page('知识星图 · Unscrew UX', body, '', '知识库', {**data, 'RUX_GRAPH': graph, **guide('atlas')}, body_class='is-space'), encoding='utf-8', newline='\n')

    # 资源页
    groups = {}
    for pid, title, x in all_sources:
        key = slug(x)
        g = groups.setdefault(x['type'] if x['type'] in ('研究', '规范', '启发式', '经验') else '其他', {})
        e = g.setdefault(key, {'x': x, 'used': []})
        e['used'].append((pid, title, x['id']))
    desc = {'研究': '原始研究与研究综述', '规范': '官方标准与平台规范', '启发式': '专业机构总结的经验法则', '经验': '从业者的个人经验', '其他': ''}
    secs, chips = '', []
    anchors = {'研究': 'res-research', '规范': 'res-standard', '启发式': 'res-heuristic', '经验': 'res-experience', '其他': 'res-other'}
    for gname in ['研究', '规范', '启发式', '经验', '其他']:
        if gname not in groups:
            continue
        items = ''.join(f'<div class="res-item glass" id="{k}">{e["x"]["html"]}<div class="used">被引用于：' +
                        ''.join(f'<a href="library/{p}.html#src-{sid}">{p} {t}（{sid}）</a>' for p, t, sid in e['used']) + '</div></div>'
                        for k, e in groups[gname].items())
        secs += f'<section class="res-group" id="{anchors[gname]}"><h2>{gname}</h2><p>{desc[gname]} · {len(groups[gname])} 条</p>{items}</section>'
        chips.append(f'<a class="jump-chip" href="#{anchors[gname]}">{gname}<b>{len(groups[gname])}</b></a>')
    jump = f'<div class="jump-row"><span>跳到：</span>{"".join(chips)}</div>' if len(chips) > 1 else ''
    body = f'''<main class="page"><div class="kn-above">{tabs('resources')}</div><div class="page-head"><span class="eyebrow">RESOURCES</span><h1>参考资料</h1>
<p>每篇记下依据，汇总到这里。</p>{jump}</div>{secs}</main>'''
    (OUT / 'resources.html').write_text(page('参考资料 · Unscrew UX', body, '', '知识库', {**data, **guide('resources')}, backdrop='resources'), encoding='utf-8', newline='\n')

    # 首页与 Lab：读取设计稿源文件，改写链接并内联
    def adapt(src, base_links):
        s = (RUX / src).read_text(encoding='utf-8')
        s = re.sub(r'<link rel="preconnect".*?rel="stylesheet">', FONTS, s, count=1, flags=re.S)
        s = s.replace('<link rel="stylesheet" href="tokens.css">', f'<style>{ASSET["tokens.css"]}\n{ASSET["rux.css"]}\n{ASSET["site.css"]}</style>')
        s = s.replace('<link rel="stylesheet" href="rux.css">', '')
        s = s.replace('<script src="demos.js" defer></script>', '')
        s = s.replace('<script src="journey.js"></script>', '')
        s = s.replace('<script src="home-interactions.js"></script>', '<script>' + ASSET['home-interactions.js'] + '</script>')
        s = s.replace('<script src="cursor.js"></script>', '<script>' + ASSET['cursor.js'] + '</script>')
        # UX44 首页背景要读旋钮和卡片的现状，装在 demos.js、site.js 之后（只有首页有这个标签）
        backdrop = '<script src="backdrop-home.js"></script>'
        tail = '<script>' + ASSET['backdrop-home.js'] + '</script>' if backdrop in s else ''
        s = s.replace(backdrop + '\n', '')
        if '<script src="unscrew.js"></script>' in s:
            tail += '<script>' + ASSET['unscrew.js'] + '</script>'
            s = s.replace('<script src="unscrew.js"></script>\n', '')
        s = s.replace('</head>', STATS + '<script>' + ASSET['journey.js'] + '</script></head>')
        s = re.sub(r'<footer class="footer">.*?</footer>', lambda _: FOOTER, s, count=1, flags=re.S)
        s = re.sub(r'<header class="topnav".*?</header>', nav('', '动手试' if src == 'lab.html' else '首页').replace('<header class="topnav">', '<header class="topnav" id="topnav">'), s, count=1, flags=re.S)
        for a, b in base_links:
            s = s.replace(a, b)
        if src != 'home.html' and 'data-demo=' in s:
            s = s.replace('</body>', CURSOR_HTML+'<script>'+ASSET['cursor.js']+'</script></body>')
        s = s.replace('</body>', f'<script>window.RUX_BASE="";window.RUX_INDEX={json.dumps(index, ensure_ascii=False)};</script>' +
                      ('<script>' + ASSET['demos.js'] + '</script>' if src == 'home.html' or 'data-demo=' in s else '') + f'<script>{ASSET["site.js"]}</script>' + tail + '<script>' + ASSET['track.js'] + '</script>\n</body>')
        return s

    nav_fix = [('href="home.html"', 'href="index.html"'), ('<a href="article.html">知识库</a><a href="#">地图</a>', '<a href="library.html">知识库</a><a href="atlas.html">地图</a>'),
               ('<a href="lab.html" aria-current="page">Lab</a><a href="#">资源</a>', '<a href="lab.html" aria-current="page">Lab</a><a href="resources.html">资源</a>'),
               ('<a href="lab.html">Lab</a><a href="#">资源</a>', '<a href="lab.html">Lab</a><a href="resources.html">资源</a>')]
    home = adapt('home.html', nav_fix + [
        ('href="article.html#s1"', 'href="library/01-01.html#demo"'),
        ("link: 'article.html'", "link: 'library/01-01.html'"), ("link: '#'", "link: 'library/01-06.html#demo'"),
        ('<a class="black-pill" href="#">', '<a class="black-pill" href="#" data-open-search>'),
        ('<a class="tile" href="article.html"><i>库</i>', '<a class="tile" href="library.html"><i>库</i>'),
        ('<a class="tile" href="#"><i>图</i>', '<a class="tile" href="atlas.html"><i>图</i>'),
        ('<a class="tile" href="#"><i>&lt;/&gt;</i>开源', '<a class="tile" href="resources.html"><i>&lt;/&gt;</i>资源'),
        ('<a class="sticker" href="article.html">从 01-01 视觉层级开始', '<a class="sticker" href="path.html">开始七天入门路径'),
        ('<a class="cap-link" id="capLink" href="article.html">', '<a class="cap-link" id="capLink" href="library/01-01.html">'),
        ('href="article.html"', 'href="library/01-01.html"'),
    ])
    home = re.sub(r'<li><a href="[^"]*"><span class="num">(\d\d)', r'<li><a href="area-\1.html"><span class="num">\1', home)
    wall = []
    for code, (name, desc) in AREAS.items():
        items = [t for t in topics.values() if t['area'] == code]
        preview = []
        preview_items = [topics[pid] for pid in ['01-01', '01-02', '01-06']] if code == '01' else items[:3]
        for t in preview_items:
            pub = t['status'] == 'pub'
            href = f'library/{t["id"]}.html' + ('#demo' if t['id'] == '01-06' else '') if pub else f'area-{code}.html#p-{t["id"]}'
            preview.append(f'<li><a id="preview-{t["id"]}" href="{href}"><span class="preview-id">{t["id"]}</span><span class="preview-title" data-article-title="{t["id"]}" title="{html.escape(t["title"], quote=True)}">{html.escape(t["title"])}</span></a></li>')
        wall.append(f'''<li class="wall-card" data-wall-card><i class="journey-pin" data-area-pin="{code}" aria-hidden="true"><span class="pin-head"></span></i><div class="wall-assembly"><div class="wall-turn"><button type="button" class="wall-face journey-card" id="area-card-{code}" data-area-card="{code}" data-wall-front aria-expanded="false" aria-controls="wall-back-{code}" aria-label="翻看{name}知识预览"><span class="num"><span data-area-number="{code}">{code}</span></span><span class="name" data-area-title="{code}">{name}</span><span class="desc">{desc}</span><span class="wall-turn-hint">转过来看</span></button><div class="wall-back" id="wall-back-{code}" data-wall-back inert><span class="wall-watermark" data-area-number="{code}" aria-hidden="true">{code}</span><div class="wall-back-heading"><b data-area-title="{code}">{name}</b><button type="button" class="wall-close" aria-label="收起{name}">↶</button></div><ol aria-label="{name}知识预览">{"".join(preview)}</ol><div class="wall-back-footer"><a id="enter-area-{code}" href="area-{code}.html">进入领域 →</a></div></div></div></div></li>''')
    home = re.sub(r'<ul class="keys">.*?</ul>', '<ul class="keys wall">'+''.join(wall)+'</ul>', home, count=1, flags=re.S)
    (OUT / 'index.html').write_text(home, encoding='utf-8', newline='\n')
    lab = adapt('lab.html', nav_fix + [
        ('<a class="btn secondary small" href="#">← 回到原文：02-01 Fitts 定律</a>', '<a class="nav-link" href="library/02-01.html" data-back><span class="arrow back" aria-hidden="true">←</span><span data-back-label>回到原文：02-01 Fitts 定律</span></a>'),
        ('href="article.html"', 'href="library.html"'),
    ])
    (OUT / 'fitts.html').write_text(lab, encoding='utf-8', newline='\n')

    body = '<style>' + ASSET['fx.css'] + '</style>\n<main class="page fx-page">' + ASSET['fx.html'] + '</main><script type="application/json" id="fx-copy">' + json.dumps(ASSET['fx-copy.html'], ensure_ascii=False).replace('</', '<\\/') + '</script>'
    (OUT / 'lab.html').write_text(page('动手试 · Unscrew UX', body, '', '动手试', data, extra_js=['fx.js']), encoding='utf-8', newline='\n')

    leftovers = []
    for f in OUT.rglob('*.html'):
        s = f.read_text(encoding='utf-8')
        if re.search(r'href="(article|home)\.html|href="tokens\.css"|src="demos\.js"', s):
            leftovers.append(f.name)
    print('已生成', len(list(OUT.rglob('*.html'))), '个页面 →', OUT)
    print('残留旧链接：', leftovers or '无')

main()
