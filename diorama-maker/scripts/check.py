"""歩けるかを調べる。(1)自動ツアーが壁や段差に引っかからない (2)各見どころが壁の中でない (3)でたらめに歩いても落ちない・はまらない
使い方: python3 check.py <index.html>   問題があれば終了コード1"""
import sys,json
from playwright.sync_api import sync_playwright
from _page import open_page
JS=r"""()=>{const Q=__T,o={tour:[],views:[],walk:[]},f=(x,z)=>Q.w2uv(x,z).map(v=>v.toFixed(1)).join(',');
if(Q.TOUR){document.getElementById('tour').click();let py=null,n=0;while(document.getElementById('tour').ariaPressed=='true'&&n++<20000){Q.step(.05);const c=Q.cam.position,y=Q.tr.y;if(document.getElementById('tour').ariaPressed!='true')break;if(Q.blocked(c.x,c.z,y))o.tour.push('通れない '+f(c.x,c.z)+' 高さ'+y.toFixed(1));if(py!=null&&Math.abs(y-py)>.5)o.tour.push('段差 '+f(c.x,c.z)+' '+(y-py).toFixed(2));py=y}}
for(const v of Q.VIEWS)for(const q of [v,v.tall?{...v,...v.tall}:v]){const[x,z]=Q.uv2w(q.at[0],q.at[1]),y=Q.walkY(x,z,q.at[2]??1e3);if(y<-900)o.views.push(v.name+' 床がない');else if(q.at[2]!=null&&Math.abs(y-q.at[2])>.9)o.views.push(v.name+' 床の高さが違う '+y.toFixed(1));else if(Q.blocked(x,z,y))o.views.push(v.name+' 壁の中')}
let s=1;const R=()=>(s=(s*16807)%2147483647)/2147483647;Q.VIEWS.forEach((v,k)=>{for(let r=0;r<3;r++){s=k*77+r*13+5;Q.goView(v);const W=Q.W;let last=[W.x,W.z],still=0;for(let i=0;i<3000;i++){if(i%20==0){W.yaw+=(R()-.5)*2.4;Q.J[1]=-1}const y=W.y;Q.step(1/30);if(!isFinite(W.x+W.y+W.z)||W.y<-900){o.walk.push(v.name+' から落ちた '+f(...last));break}if(Math.abs(W.y-y)>1.3){o.walk.push(v.name+' から段差で落下 '+f(W.x,W.z)+' '+(W.y-y).toFixed(1));break}if(Math.hypot(W.x-last[0],W.z-last[1])<1e-4){if(++still>400){o.walk.push(v.name+' から動けない '+f(W.x,W.z));break}}else still=0;last=[W.x,W.z]}Q.J[1]=0}});
for(const k in o)o[k]=[...new Set(o[k])].slice(0,12);return o}"""
err=[]
with sync_playwright() as p:
    b,pg=open_page(p,sys.argv[1],err)
    if not pg.evaluate('typeof __T=="object"'): print('ページが動いていません:',*err,sep='\n');sys.exit(1)
    r=pg.evaluate(JS);info=pg.evaluate("(()=>{__T.setMode('orbit');__T.snap();return __T.R.info.render})()");b.close()
r['エラー']=err;print(json.dumps(r,ensure_ascii=False,indent=1));print('描画回数',info['calls'],' 三角形',info['triangles']);sys.exit(1 if any(r.values()) else 0)
