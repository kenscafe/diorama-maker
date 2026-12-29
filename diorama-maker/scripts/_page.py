import os,glob,shutil,subprocess,pathlib
from playwright.sync_api import sync_playwright
def three():
    """three.js r159 を一度だけ npm から取る。テスト中の画面はCDNに届かないことがあるため"""
    c=pathlib.Path.home()/'.cache/diorama';f=c/'node_modules/three/build/three.min.js'
    if not f.exists():
        c.mkdir(parents=True,exist_ok=True);subprocess.run(['npm','i','--silent','--prefix',str(c),'three@0.159.0'],check=True)
    return f.read_text('utf-8')
def chrome():
    for n in('google-chrome','chromium','chromium-browser','chrome'):
        if shutil.which(n): return shutil.which(n)
    return None   # Playwright 同梱のものを使う
def open_page(p,html,errors):
    b=p.chromium.launch(executable_path=chrome(),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox'])
    pg=b.new_page(viewport={'width':390,'height':844});J=three()
    pg.on('pageerror',lambda e:errors.append(str(e)+' '+(e.stack or '')[:300]))
    pg.on('console',lambda m:errors.append(m.text[:300]) if m.type=='error' and 'ERR_FAILED' not in m.text else None)
    pg.add_init_script('window.__T=1')
    pg.route('**/*',lambda r:r.fulfill(body=J,content_type='text/javascript') if 'three.min' in r.request.url else (r.continue_() if r.request.url.startswith('file') else r.abort()))
    pg.goto(pathlib.Path(html).resolve().as_uri());return b,pg
