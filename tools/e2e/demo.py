"""Walks through the whole site in demo mode (no account, no network) in one language, reports script errors and the sentences still in English.
python3 build.py, serve docs/ on port 8090 (python3 -m http.server 8090 -d docs), then: python3 tools/e2e/demo.py de"""
import json,re,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
lang=sys.argv[1] if len(sys.argv)>1 else 'es'
DEMO='window.FLYLEGAL_CONFIG={supabaseUrl:"",supabaseAnonKey:"",google:false,premium:false,ads:false,cookieAnalytics:false};'
U='http://127.0.0.1:8090/'+('' if lang=='en' else lang+'/')
col=set(); errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome'); c=b.new_context(viewport={'width':1300,'height':900},service_workers='block',reduced_motion='reduce')
    c.route('**/assets/config.js*',lambda r:r.fulfill(content_type='text/javascript',body=DEMO))
    c.add_init_script('window.FL_COLLECT=new Set()')
    g=c.new_page(); g.on('pageerror',lambda e:errs.append((g.url,str(e)[:300]))); g.on('console',lambda m:errs.append((g.url,m.text[:200])) if m.type in('error','warning') else None)
    def take():
        for x in g.evaluate('[...(window.FL_COLLECT||[])]'): col.add(x)
    def go(u,t=900): g.goto(U+u); g.wait_for_timeout(t); take()
    def modal(sel):
        n=g.locator(sel).count()
        for i in range(min(n,4)):
            x=g.locator(sel).nth(i)
            if not x.is_visible(): continue
            x.click(); g.wait_for_timeout(500); take()
            if g.locator('.fl-modal-x').count(): g.locator('.fl-modal-x').click(); g.wait_for_timeout(200)
    go('index.html',2500); g.fill('[name=q]','bali'); take(); g.fill('[name=q]','zzzz'); take(); g.fill('[name=q]','')
    g.mouse.click(1000,420); g.wait_for_timeout(500); take()
    go('planner.html',1500); g.check('[name=stop]'); g.wait_for_timeout(200); take()
    for r in ('eu','as'): g.click(f'[data-reg={r}]'); take()
    go('trip.html',900); go('trip.html?c=FR,JP,KE,US,AR',1500); g.select_option('[name=drone]','m:dji-mavic-3-pro'); g.wait_for_timeout(300); take()
    names={i['iso2']:i['slug'] for i in json.load(open(Path(__file__).resolve().parents[2]/'data'/'countries.json'))['countries']}
    for iso in ['FR','GB','US','CA','JP','TH','AU','MA','AE','AR','KE','IN','VN','MX','ID','BR','TR','CM','PE','NA','CO','PH','AM','EG','IS','CH','VA','TZ','NZ','BA']:
        go(f'countries/{names[iso]}.html',500)
        if g.locator('.nogo-way > summary').count(): g.locator('.nogo-way > summary').click(); g.wait_for_timeout(200); take()
        for d in ('m:dji-mavic-3-pro','x'):
            g.select_option('[data-checker] [name=drone]',d); g.wait_for_timeout(120); take()
            if d=='x': g.select_option('[data-checker] [name=w]','899'); g.wait_for_timeout(120); take()
        if iso in('FR','GB','JP','KE','CO','TH','CA'): 
            g.select_option('[data-checker] [name=drone]','m:dji-mavic-3-pro'); modal('[data-det]'); modal('[data-gd-bat]'); modal('[data-gd-sheet]')
    modal('[data-rule-report]')
    g.locator('#community').scroll_into_view_if_needed(); g.wait_for_timeout(500); take(); g.click('[data-tab=question]'); g.wait_for_timeout(300); take(); g.click('#community [data-open]'); g.wait_for_timeout(400); take()
    # account in demo mode
    go('account.html'); g.click('[data-tab=up]'); g.fill('[name=name]','Test'); g.fill('[name=email]','canidrone@gmail.com'); g.fill('[name=pw]','motdepasse1'); g.click('[type=submit]'); g.wait_for_timeout(900); take()
    g.select_option('[data-form=drone] [name=model]','dji-air-3s'); g.click('[data-form=drone] [type=submit]'); g.wait_for_timeout(400)
    g.select_option('[data-form=cert] [name=type]','EU A1/A3'); g.fill('[data-form=cert] [name=expires]','2027-01-20'); g.click('[data-form=cert] [type=submit]'); g.wait_for_timeout(400); take()
    g.click('[data-act=delete]'); take()
    go('countries/france.html'); g.locator('#community').scroll_into_view_if_needed(); g.wait_for_timeout(400); g.click('#community [data-open]'); g.wait_for_timeout(400); take()
    f=g.locator('form.sc-form'); f.locator('[name=trip_month]').fill('2026-05'); f.locator('[name=body]').fill('Aduana sin problema'); f.locator('[name=customs]').select_option('smooth'); f.locator('[type=submit]').click(); g.wait_for_timeout(700); take()
    if g.locator('[name=nick]').count(): g.fill('[name=nick]','Ana FPV'); g.click('.fl-modal [type=submit]'); g.wait_for_timeout(900); take()
    print('posts',g.locator('.sc-post').count())
    if g.locator('[data-replies]').count(): g.locator('[data-replies]').first.click(); g.wait_for_timeout(300); take()
    if g.locator('[data-del]').count(): g.locator('[data-del]').first.click(); g.wait_for_timeout(300); take(); g.click('.fl-modal [data-yes]'); g.wait_for_timeout(500); print('posts after delete',g.locator('.sc-post').count())
    go('admin.html',900)
    b.close()
print('script errors:',errs)
EN=re.compile(r"\b(the|your|you|with|and|of|to|for|not|yes|this|from|here|before|choose|too|many|over|under)\b",re.I)
if lang not in('en','fr'):
    print('still in English (names of sources and quoted buttons are normal):')
    for x in sorted(col):
        if len(EN.findall(x))>=2: print('  ',x[:200])
sys.exit(bool(errs))
