"""画面を撮って1枚に並べる。全景・夜・地下・すべての見どころを、縦(スマホ)と横で確認する。
使い方: python3 shot.py <index.html> <出力.jpg> [--wide] [--only 名前,名前] [--at u,v,階の高さ,見るu,見るv[,夜]]"""
import sys,io
from PIL import Image
from playwright.sync_api import sync_playwright
from _page import open_page
a=sys.argv[1:];wide='--wide' in a;only=a[a.index('--only')+1].split(',') if '--only' in a else None;at=[a[i+1] for i,x in enumerate(a) if x=='--at'];err=[];im=[]
with sync_playwright() as p:
    b,pg=open_page(p,a[0],err)
    if not pg.evaluate('typeof __T=="object"'): print('ページが動いていません:',*err,sep='\n');sys.exit(1)
    if wide: pg.set_viewport_size({'width':1000,'height':620})
    jobs=[]
    if at:
        for s in at:
            q=s.split(',');jobs.append((s,f"__T.setNight({'true' if len(q)>5 else 'false'});__T.goView({{at:[{q[0]},{q[1]},{q[2]}],look:[{q[3]},{q[4]}]}});__T.step(.01);__T.step(.01);__T.draw()"))
    else:
        jobs=[('全景',"__T.setMode('orbit');__T.snap()"),('夜',"__T.setNight(true);__T.snap()")]
        if not pg.evaluate("document.getElementById('under').hidden"): jobs.append(('地下',"__T.setNight(false);__T.setUnder(true);__T.snap()"))
        for i,n in enumerate(pg.evaluate('__T.VIEWS.map(v=>v.name)')): jobs.append((n,f"__T.setNight({'true' if i%2 else 'false'});__T.goView(__T.VIEWS[{i}]);__T.step(.01);__T.step(.01);__T.draw()"))
        if only: jobs=[j for j in jobs if j[0] in only]
    for n,js in jobs:
        pg.evaluate('()=>{'+js+'}');im.append(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=88,timeout=90000))));print('撮影',n)
    b.close()
c=min(len(im),2 if wide else 4);w,h=im[0].size;s=Image.new('RGB',(w*c,h*-(-len(im)//c)))
for i,x in enumerate(im): s.paste(x,(i%c*w,i//c*h))
s.save(a[1],quality=88);print(a[1],s.size,'エラー:',err or 'なし')
