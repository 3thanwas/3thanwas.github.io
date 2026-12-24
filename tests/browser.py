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
    assert p.locator('.hitName').all_inner_texts()==['Witch Hunter Lawman','Witch Hunter Archer','Psionic Witch Hunter']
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
    assert p.locator('.previewBar').is_visible()
    click('adoptBuild')
    p.reload()
    p.locator('#mast').wait_for()
    click('builds')
    assert p.locator('[data-act="build:gnome"] .flag').all_inner_texts()==['Default']
    assert p.locator('[data-act="build:gnome-mh-wh-occ"] .flag').all_inner_texts()==['Selected']
    assert not errors, errors
    p.close()
    print('Mod setup, topics, keyboard search, Back and saved labels passed at',width,'px',flush=True)

def party_flow(browser, width):
    p=browser.new_page(viewport={'width':width,'height':740},is_mobile=width<600,reduced_motion='reduce')
    errors=[]
    def watch(page):
        page.set_default_timeout(5000)
        page.on('pageerror',lambda e: errors.append(str(e)))
    def saved():
        return p.evaluate("JSON.parse(localStorage.getItem('bg3-field-guide:party-v17'))")
    def click(action):
        scope=p.locator('dialog') if p.locator('dialog').is_visible() else p
        scope.locator(f'[data-act="{action}"]:visible').first.click()
    def close():
        click('close')
        p.locator('dialog').wait_for(state='hidden')
    def level(n):
        p.locator('#view [data-choose=level]').select_option(str(n))
    watch(p)
    p.context.grant_permissions(['clipboard-write','clipboard-read'])
    open_app(p)
    level(7)
    start=saved()
    click('lineup')
    click('toggleMember:wyll')
    assert p.locator('[data-act=saveParty]').is_disabled()
    click('toggleMember:laezel')
    close()
    assert saved()==start
    click('lineup')
    click('toggleMember:laezel')
    click('toggleMember:wyll')
    click('saveParty')
    assert 'wyll' in saved()['active'] and 'laezel' not in saved()['active']
    p.reload()
    p.locator('#mast').wait_for()
    click('search')
    p.locator('#searchScope').select_option('active')
    assert p.locator('.hitName').count()==6
    assert 'Mutant Marksman' in p.locator('.hitName').all_inner_texts()
    assert 'Psi Warrior' not in p.locator('.hitName').all_inner_texts()
    close()
    click('checklist')
    p.locator('[data-task=gnome]').check()
    assert '1 of 6' in p.locator('#taskCount').inner_text()
    click('char:gnome')
    p.get_by_role('heading',name='Original Battle Smith',exact=True).wait_for()
    p.go_back()
    p.locator('[data-task=gnome]').wait_for()
    assert p.locator('[data-task=gnome]').is_checked()
    close()
    level(8)
    assert p.locator('.countDone').inner_text()=='0/6'
    level(7)
    assert p.locator('.countDone').inner_text()=='1/6'
    p.locator('.member[data-act="char:gnome"]').click()
    click('builds')
    click('build:gnome-mh-hr')
    assert saved()['build']['gnome']=='gnome'
    click('adoptBuild')
    click('tab:feats')
    p.locator('#pick-0').select_option(index=1)
    pick=p.locator('#pick-0').input_value()
    if width<941:
        click('party')
    click('home')
    assert p.locator('.countDone').inner_text()=='0/6'
    click('checklist')
    p.locator('[data-task=wyll]').check()
    close()
    click('share')
    click('copyLevel')
    p.locator('#copyFeedback').get_by_text('Level link copied').wait_for()
    assert p.evaluate('navigator.clipboard.readText()')==base+'#party/7'
    click('copyParty')
    p.locator('#copyFeedback').get_by_text('Party link copied').wait_for()
    link=p.evaluate('navigator.clipboard.readText()')
    assert link.startswith(base+'#party/7?lineup=') and pick in link
    p.close()

    p=browser.new_page(viewport={'width':width,'height':740},is_mobile=width<600,reduced_motion='reduce')
    watch(p)
    open_app(p)
    level(3)
    click('checklist')
    p.locator('[data-task=astarion]').check()
    close()
    before=saved()
    p.goto(link[:-2])
    p.locator('dialog').get_by_text('Party unavailable').wait_for()
    assert saved()==before
    close()
    p.goto(link)
    p.locator('.partyReview').wait_for()
    assert saved()==before
    assert 'Joining' in p.locator('.partyReview').inner_text()
    p.reload()
    p.locator('.partyReview').wait_for()
    assert saved()==before
    close()
    assert saved()==before
    p.goto(link)
    p.locator('.partyReview').wait_for()
    click('useParty')
    assert saved()['n']==7 and 'wyll' in saved()['active']
    assert saved()['done']==before['done']
    assert saved()['build']['gnome']=='gnome-mh-hr'
    assert saved()['picks']['gnome-mh-hr/default'][0]==pick
    click('undoParty')
    assert saved()==before
    assert not errors,errors
    p.close()
    print('Lineup, progress, sharing, validation, explicit adoption and Undo passed at',width,'px',flush=True)

def session_flow(browser, width):
    p = browser.new_page(viewport={'width':width,'height':844},is_mobile=width<600,reduced_motion='reduce')
    p.set_default_timeout(3600)
    errors = []
    p.on('pageerror',lambda err: errors.append(str(err)))

    def saved():
        return p.evaluate("JSON.parse(localStorage.getItem('bg3-field-guide:party-v17'))")
    def tap(action):
        root = p.locator('dialog') if p.locator('dialog').is_visible() else p
        root.locator(f'[data-act="{action}"]:visible').first.click()
    def close():
        tap('close')
        p.locator('dialog').wait_for(state='hidden')
    def level(n):
        p.locator('#view [data-choose=level]').select_option(str(n))
    def home():
        if width<941: tap('party')
        tap('home')
    def check(n):
        assert saved()['n']==11, (p.url, saved()['n'])
        assert p.locator('#view [data-choose=level]').input_value()==str(n)
        assert p.locator('.previewBar').is_visible()
    def lookup(q):
        tap('search')
        p.locator('#query').fill(q)

    open_app(p)
    level(11)
    if width==390:
        assert p.locator('.member').nth(5).evaluate('e=>e.getBoundingClientRect().bottom <= innerHeight')
    p.locator('.member[data-act="char:gnome"]').click()
    p.locator('#roadmap summary').click()
    tap('previewLevel:13')
    check(13)
    tap('exitLook')
    assert p.locator('#roadmap[open]').count()==1
    p.locator('#roadmap summary').click()
    tap('timeline')
    tap('lv:13')
    check(13)
    p.go_back()
    p.locator('.previewBar').wait_for(state='hidden')
    assert saved()['n']==11
    if width>940:
        tap('lv:13')
        check(13)
        assert p.locator('.savedRow').inner_text().lower().endswith('party')
        tap('exitLook')
    tap('tab:feats')
    tap('levelopen:17')
    check(17)
    tap('exitLook')
    assert p.url.endswith('#feats')
    tap('tab:levels')
    tap('plus')
    check(12)
    level(13)
    check(13)
    tap('adoptLevel')
    assert saved()['n']==13
    tap('undoParty')
    p.reload()
    p.locator('#mast').wait_for()
    assert saved()['n']==11 and p.locator('.take').inner_text()=='Artificer 7'
    tap('builds')
    tap('compareWith:gnome-loaded-dice')
    assert p.locator('#alt').input_value()=='gnome-loaded-dice'
    tap('close')
    p.locator('dialog[data-type=builds]').wait_for()
    assert p.locator('[data-act="compareWith:gnome-loaded-dice"]:focus').count()
    tap('build:gnome-loaded-dice')
    assert saved()['build']['gnome']=='gnome'
    tap('tab:combat')
    assert p.locator('.nowSteps h3').first.inner_text()=='Liar’s Dice'
    tap('exitLook')
    assert 'original-battle-smith' in p.url and p.url.endswith('#levels')
    lookup('crit')
    assert 'Crit calculator' in p.locator('.hitName').first.inner_text()
    p.locator('#calculatorBuild').select_option('gnome-loaded-dice')
    p.locator('.hit').first.click()
    p.locator('#storm[open]').wait_for()
    assert 'loaded-dice' in p.url
    p.go_back()
    assert p.locator('#calculatorBuild').input_value()=='gnome-loaded-dice'
    p.locator('#query').fill('Ashlyn 16')
    p.keyboard.press('Enter')
    check(16)
    assert p.locator('.take').inner_text()=='Monk 8'
    tap('exitLook')
    assert 'original-battle-smith' in p.url
    home()
    p.locator('.member[data-act="char:ashlyn"]').click()
    assert '/builds/ashlyn/storm-titan/' in p.url
    tap('compare')
    assert p.locator('.divergence button').first.inner_text().endswith('Level 4')
    tap('diff:4')
    assert 'Savage Attacker' in p.locator('dialog').inner_text() and 'Rage' in p.locator('dialog').inner_text()
    p.locator('#alt').select_option('ashlyn-kensei-first')
    assert 'Three-hit Flurry' in p.locator('dialog').text_content()
    close()
    home()
    level(13)
    tap('checklist')
    tap('char:astarion')
    tap('plus')
    assert p.locator('.taskActions').count()==0
    tap('exitLook')
    for _ in range(5): tap('doneNext')
    assert p.locator('h1').inner_text()=='Tempest Cleric'
    tap('backTasks')
    assert p.locator('#taskCount').inner_text()=='5 complete · 1 needs a path'
    tap('char:shadowheart')
    tap('builds')
    tap('build:shadowheart-stars')
    tap('adoptBuild')
    tap('doneNext')
    assert p.locator('#taskCount').inner_text()=='All six complete'
    close()
    level(11)
    open_app(p,'builds/astarion/dreadblade/?level=10&plan=default#levels')
    check(10)
    tap('changes')
    assert not p.locator('input[value=adoptLevel]').is_checked()
    tap('commitPreview')
    check(10)
    assert saved()['build']['astarion']=='astarion-mh-965'
    tap('exitLook')
    assert saved()['n']==11
    tap('undoParty')
    assert saved()['build']['astarion']=='astarion'
    assert not errors,errors
    p.close()
    print('Session previews, history, adoption, search and checklist passed at',width,'px',flush=True)

def delayed_start(browser):
    p = browser.new_page(viewport={'width':390,'height':844},is_mobile=True)
    pending=[]
    p.route('**/assets/guide.json*', lambda r: pending.append(r))
    p.goto(base+'builds/astarion/dreadblade/?level=10&plan=default#levels',wait_until='domcontentloaded')
    p.locator('#reader h1').wait_for()
    p.evaluate('document.fonts.ready')
    p.evaluate('window.scrollTo(0,1200)')
    y=p.evaluate('scrollY')
    for request in pending: request.continue_()
    p.locator('.openPlanner').wait_for(timeout=4000)
    assert p.evaluate('scrollY')==y
    p.locator('.openPlanner').click()
    p.locator('#mast').wait_for()
    assert p.locator('.take').inner_text()=='Rogue 4'
    p.close()
    print('Delayed reader handoff passed',flush=True)


def run(browser):
    delayed_start(browser)
    for width in (320,390,1440):
        session_flow(browser,width)
    for width in (320,1440):
        party_flow(browser,width)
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
    for path,level,target,take in [
        ('astarion/arcane-duelist',3,4,'Wizard 1'),
        ('ashlyn/kensei-wildheart',4,6,'Monk 5'),
        ('gnome/critical-gambler',14,15,'Monster Hunter 6')
    ]:
        open_app(p,f'builds/{path}/?level={level}&plan=default#levels')
        assert f'Lv. {target}' in p.locator('#roadmap summary').text_content()
        p.locator('#roadmap summary').click()
        assert p.evaluate('document.body.scrollWidth<=innerWidth')
        p.locator(f'#roadmap button[data-act="previewLevel:{target}"]').click()
        assert p.locator('.take').inner_text()==take
        assert p.evaluate("JSON.parse(localStorage.getItem('bg3-field-guide:party-v17')).n")==11
        if target==15:
            assert '18+' in p.locator('#levelFacts').text_content()
            assert '18+' in p.locator('#storm').text_content()
    print('Milestone previews, crit display and saved party level passed')
    for slug in ('banneret-glamour', 'banneret-clockwork', 'banneret-conquest'):
        for preset,cap in [('default',4),('command',5)]:
            open_app(p,f'builds/laezel/{slug}/?level=10&plan={preset}#levels')
            assert p.locator('.take').inner_text()=='Fighter 10'
            assert f'{cap} eligible allies' in p.locator('#gain').text_content()
            assert 'Third attack' in p.locator('#roadmap summary').text_content()
    open_app(p,'builds/laezel/astral-giant/?level=4&plan=fighter-first#levels')
    assert 'STR 18' in p.locator('#gain').text_content()
    open_app(p,'builds/laezel/astral-giant/?level=4&plan=default#levels')
    assert 'Metamagic Adept' in p.locator('#gain').text_content()
    print('Fighter-first milestones, Banneret ally counts and legacy Astral Giant path passed')
    for level, limit in [(5,20), (7,19), (10,19), (11,18), (17,17)]:
        open_app(p,f'builds/gnome/loaded-dice/?level={level}#levels')
        assert f'{limit}+' in p.locator('#levelFacts').text_content()
        assert f'Weapon crit threshold{limit}+' in p.locator('#odds').text_content()
        assert ('4 shots' in p.locator('#odds').text_content()) == (level >= 10)
        if level == 11:
            p.locator('#storm summary').click()
            p.locator('#storm input').check()
            assert '72.8%' in p.locator('#odds').inner_text()
            assert p.evaluate('document.body.scrollWidth<=innerWidth')
    for path,level,first,second in [
        ('laezel/witch-hunter',15,'Arcane Interference','Protective Field'),
        ('shadowheart/storm-thief',8,'Throw, then Call Lightning','Wet'),
        ('ashlyn/storm-titan',10,'Surge adds one main-hand attack','Giant’s Might'),
        ('ashlyn/storm-titan',11,'Surge now adds two main-hand attacks','Stunning Strike'),
        ('ashlyn/storm-titan',18,'Three-hit Flurry','Giant’s Might'),
        ('ashlyn/kensei-first',16,'Three-hit Flurry','Primal Rite'),
        ('laezel/eldritch-knight',11,'Surge against a held target','Quicken Hold Person')
    ]:
        open_app(p,f'builds/{path}/?level={level}#combat')
        routine=p.locator('.nowSteps').inner_text()
        assert first in routine and second in routine, (path, routine)
    open_app(p,'builds/shadowheart/storm-thief/?level=8#levels')
    assert 'Experimental' in p.locator('.planTag').inner_text()
    assert not p.locator('.baselineNote').count()
    for preset,feat in [('alert','Alert'), ('speedy','Speedy')]:
        open_app(p,f'builds/ashlyn/storm-titan/?level=13&plan={preset}#levels')
        assert feat in p.locator('#gain').text_content()
    for preset,feat in [('accuracy','Elven Accuracy'), ('default','War Caster')]:
        open_app(p,f'builds/astarion/dreadblade/?level=10&plan={preset}#levels')
        assert feat in p.locator('#gain').text_content()
    print('Alternate routes, Quickened Hold Person, Dreadblade presets and four-shot odds passed')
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
    assert p.locator('.hit').count()==1 and p.locator('#calculatorBuild option').count()==7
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
