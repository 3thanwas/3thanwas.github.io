"""Optional preview image build. Uses only local fonts and the guide's own SVG."""
from pathlib import Path
from html import escape
from playwright.sync_api import sync_playwright
import os,sys,json
source=json.load(sys.stdin)
root=Path.cwd()
css=(root/'tools/card.css').read_text()
prefix=f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
<base href="{root.as_uri()}/">
<link rel="stylesheet" href="assets/defaults.css">
<link rel="stylesheet" href="assets/guide.css">
<style>{css}</style></head>'''
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    p=browser.new_page(viewport={'width':1200,'height':630},device_scale_factor=1)
    p.goto((root/'tools/shell.html').as_uri())
    for item in source['pages']:
        name=escape(item['name'])
        heading=escape(item['label'])
        parts=escape(item['subtitle']).split(' / ')
        subtitle=''.join('<span>'+v+'</span>' for v in parts)
        p.set_content(prefix+f'''<body style="--accent:{item['accent']}">
        {source['art']}<div class="haze"></div><div class="border"></div>
        <main><div class="eyebrow">{item['icon']}Baldur’s Gate 3 <i></i> Field guide</div>
        <div class="body"><div class="who">{heading}</div><h1 class="{'long' if len(name)>16 else ''}">{name}</h1>
        <div class="spec">{subtitle}</div></div></main></body></html>''')
        p.evaluate('document.fonts.ready')
        assert p.evaluate('document.fonts.check("500 70px Source") && document.fonts.check("500 26px Inter")')
        assert p.locator('.spec').evaluate('e=>e.getBoundingClientRect().bottom < 574'),name
        p.screenshot(path=item['card'],type='jpeg',quality=90)
    browser.close()
print('Rendered',len(source['pages']),'preview cards.')
