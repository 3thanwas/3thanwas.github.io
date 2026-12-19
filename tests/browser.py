"""Run on a temporary loopback server with the Playwright Python package and Chromium."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
data = json.loads((ROOT/'assets/guide.json').read_text())
builds = [(c, b) for c in data['characters'] for b in [c, *c.get('variants', [])]]
def route(c, b):
    return f"builds/{c['id']}/{b['slug']}/"

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def open_app(p, path=''):
    p.goto(base+path)
    p.locator('#mast').wait_for(timeout=6000)

def readable(p, count):
    assert p.locator('#reader h1').is_visible()
    assert p.locator('#levels article').count()==count
    assert p.locator('#reader .classes').is_visible()
    assert p.locator('#reader img').evaluate('img=>img.naturalWidth>0')
    assert p.evaluate('document.body.scrollWidth<=innerWidth'),p.url

def discovery(browser, width):
    p=browser.new_page(viewport={'width':width,'height':844},is_mobile=width<600,reduced_motion='reduce')
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror', lambda err: errors.append(str(err)))
    def click(action):
        p.locator(f'[data-act="{action}"]:visible').first.click()
    def close():
        p.keyboard.press('Escape')
        p.locator('dialog').wait_for(state='hidden')
    open_app(p)
    p.locator('#modSetup summary').click()
    assert 'Homebrew Blade Cantrips' in p.locator('.setupText').inner_text()
    p.locator('#modSetup summary').click()
    click('tactics')
    p.locator('#topicJump').select_option('testing')
    assert p.locator('#topic-testing:focus').count()==1
    assert p.evaluate("document.activeElement.getBoundingClientRect().top >= document.querySelector('.topicTools').getBoundingClientRect().bottom")
    click('allTactics')
    assert p.locator('dialog details[open]').count()==p.locator('dialog details').count()>0
    click('allTactics')
    assert p.locator('dialog details[open]').count()==0
    close()
    p.keyboard.press('/')
    p.locator('#query').fill('witch hunter')
    assert p.locator('.hitName').all_inner_texts()==['Witch Hunter Lawman','Witch Hunter Archer']
    for key in ('ArrowDown','ArrowDown','Enter'):
        p.keyboard.press(key)
    gear=p.locator('#matches-0').get_by_text('Gear',exact=True)
    gear.click()
    p.locator('.previewBar').wait_for()
    assert '/builds/gnome/witch-hunter/' in p.url and p.url.endswith('#gear')
    click('builds')
    assert p.locator('.buildTile .isPreview').count()==1
    assert p.locator('[data-act="build:gnome"] .isSaved').count()==1
    close()
    p.go_back()
    gear.wait_for()
    assert p.locator('#query').input_value()=='witch hunter'
    assert gear.evaluate('el=>el===document.activeElement')
    p.locator('#query').fill('who has the flail')
    p.keyboard.press('Enter')
    p.locator('#tactic-4[open] summary:focus').wait_for()
    p.keyboard.press('Escape')
    assert p.locator('#query').input_value()=='who has the flail'
    # Chromium clears a focused search field on the first Escape.
    p.keyboard.press('Escape')
    assert p.locator('#query').input_value()==''
    close()
    p.locator('.member[data-act="char:gnome"]').click()
    click('builds')
    click('build:gnome-mh-wh-occ')
    p.reload()
    p.locator('#mast').wait_for()
    click('builds')
    assert p.locator('[data-act="build:gnome"] .flag').all_inner_texts()==['Default']
    assert p.locator('[data-act="build:gnome-mh-wh-occ"] .flag').all_inner_texts()==['Selected']
    assert not errors, errors
    p.close()
    print('Mod setup, topics, keyboard search, Back and saved labels passed at',width,'px',flush=True)

def run(browser):
    for width in (320,1440):
        discovery(browser,width)
    for width in [320,390,1440]:
        p=browser.new_page(java_script_enabled=False,viewport={'width':width,'height':844},is_mobile=width<600)
        p.goto(base)
        assert p.locator('#roster .readLink').count()==len(builds)
        readable(p,0)
        assert p.locator('.readShortcuts a').count()==8
        p.locator('.readTopics a').last.click()
        assert p.url.endswith('#tactics-testing')
        p.goto(base+'404.html')
        assert p.locator('.readGrid a').count()==8
        p.locator('.readGrid a').first.click()
        readable(p,len(builds[0][1]['levels']))
        for c,b in builds:
            p.goto(base+route(c,b))
            readable(p,len(b['levels']))
            for key in ('feats','gear','combat','notes','spells'):
                assert p.locator('#'+key).is_visible()
        p.locator('.readNav [href="#gear"]').click()
        assert p.url.endswith('#gear')
        p.locator('.readLogo').click()
        p.locator('#roster .readLink').first.click()
        p.locator('#level-1 summary').click()
        assert p.locator('#level-1 details').get_attribute('open') is not None
        p.close()
        print('Reading guide passed at',width,'px',flush=True)
    for failure in ['guide.json*','app.js*','bad render']:
        p=browser.new_page()
        warnings=[]
        p.on('console',lambda msg:warnings.append(msg.text))
        if failure=='bad render':
            p.route('**/assets/app.js*',lambda r:r.fulfill(content_type='text/javascript',body='export function mount(){throw Error("Simulated initialization failure")}'))
        else:
            p.route('**/assets/'+failure,lambda r:r.abort())
        p.goto(base+route(*builds[0]))
        p.wait_for_load_state('networkidle')
        readable(p,len(builds[0][1]['levels']))
        assert any('reading guide is available' in m for m in warnings), (failure,warnings)
        p.close()
    print('Missing data, missing code and startup failure passed',flush=True)
    errors=[]
    p=browser.new_page(viewport={'width':390,'height':844},is_mobile=True)
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.set_default_timeout(4500)
    open_app(p)
    p.locator('#view [data-choose="level"]').select_option('11')
    for c,b in builds:
        open_app(p,route(c,b)+'?level=7&plan=default#combat')
        assert p.locator('h1').inner_text()==b['shortName']
        assert p.locator('.nowSteps .entry').count()>=1
        assert p.locator('.previewBar').is_visible()
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        assert p.evaluate("JSON.parse(localStorage.getItem('bg3-field-guide:party-v17')).n")==11
    open_app(p,'#gnome/gnome-mh-hr/feats/7/default')
    assert '/builds/gnome/critical-gambler/' in p.url
    p.locator('#pick-0').select_option(index=1)
    custom=p.locator('#pick-0').input_value()
    prefix=p.url
    assert 'picks=' in prefix
    p.reload()
    assert p.locator('#pick-0').input_value()==custom
    assert p.locator('.previewBar').is_visible()
    p.locator('[data-act="search"]:visible').first.click()
    p.locator('#query').fill('crit calculator')
    assert p.locator('.hit').count()==6
    p.locator('.hit').first.click()
    p.locator('#storm[open]').wait_for()
    p.go_back()
    assert p.locator('#query').input_value()=='crit calculator'
    assert not errors,errors
    p.close()
    print('Interactive pages, legacy links, feat previews, search and Back passed')

if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=str(ROOT))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        base=f'http://127.0.0.1:{server.server_port}/'
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
            run(browser)
            browser.close()
        server.shutdown()
