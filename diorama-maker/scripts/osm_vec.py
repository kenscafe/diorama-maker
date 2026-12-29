"""OpenStreetMap(標準スタイル)の画面写真から、建物の外形と道路を取り出して data.json に書き込む。
使い方: python3 osm_vec.py <地図.png> <data.json> --lat 緯度 --zoom ズーム --center px,py --crop x0,y0,x1,y1 [--dpr 1]
  center … ジオラマの原点(0,0)にする画素。crop … ジオラマに入れる範囲の画素
  --preview p.png で、取り出した線を地図に重ねた絵(建物の番号つき)を保存する。必ず見て確かめる
  --mpp 0.3 … 画像を拡大縮小した場合など、1画素のm を直接わたす
地図の縮尺は 156543.03*cos(緯度)/2^ズーム (m/px) から計算する。要: opencv-python numpy shapely"""
import argparse,json,math,cv2,numpy as np
from shapely.geometry import Polygon,box
from shapely.affinity import translate
a=argparse.ArgumentParser();[a.add_argument(x) for x in('img','data')]
a.add_argument('--lat',type=float);a.add_argument('--zoom',type=float);a.add_argument('--mpp',type=float,help='1画素のm。分かっていれば lat/zoom の代わりに使う');a.add_argument('--center',required=True);a.add_argument('--crop',required=True);a.add_argument('--dpr',type=float,default=1);a.add_argument('--preview')
a.add_argument('--building',default='217,208,201',help='建物の塗り色 R,G,B');a.add_argument('--road',default='255,255,255',help='道の塗り色。複数は ; で区切る');o=a.parse_args()
assert o.mpp or(o.lat is not None and o.zoom is not None),'--mpp か、--lat と --zoom が必要です'
n=lambda s:[float(v) for v in s.split(',')]
S=o.mpp or 156543.03*math.cos(math.radians(o.lat))/2**o.zoom/o.dpr;cx,cy=n(o.center);x0,y0,x1,y1=n(o.crop);W=lambda x,y:(round((x-cx)*S,1),round((y-cy)*S,1))
m=cv2.imread(o.img);assert m is not None,'画像を読めません';U=3;u=cv2.resize(m,None,fx=U,fy=U,interpolation=cv2.INTER_CUBIC).astype(int)
near=lambda c,t:(np.abs(u-np.array(n(c)[::-1])).max(2)<=t).astype(np.uint8);K1=lambda k:np.ones((k,k),np.uint8)
def polys(mask,mn,eps,grow=0):
    for c in cv2.findContours(mask,cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE)[0]:
        q=cv2.approxPolyDP(c,eps*U,True)[:,0]/U
        if len(q)<3: continue
        p=Polygon(q).buffer(0);p=p.buffer(grow,join_style=2) if grow else p
        for g in getattr(p,'geoms',[p]):
            if g.area>mn: yield g
fill=cv2.morphologyEx(near(o.building,7),cv2.MORPH_OPEN,K1(3));N,L,st,_=cv2.connectedComponentsWithStats(fill,connectivity=4);B=[]
for i in range(1,N):
    x,y,w,h,ar=st[i]
    if ar<30*U*U or ar>.5*fill.size: continue
    k=cv2.copyMakeBorder((L[y:y+h,x:x+w]==i).astype(np.uint8),30,30,30,30,cv2.BORDER_CONSTANT);k=cv2.morphologyEx(k,cv2.MORPH_CLOSE,K1(19))  # 文字で欠けた穴を埋める
    B+=[translate(p,(x-30)/U,(y-30)/U) for p in polys(k,28,1.6,.35)]
B.sort(key=lambda p:-p.area);K=[];zone=box(x0,y0,x1,y1)
for p in B:
    for k in K:
        if p.intersects(k): p=p.difference(k.buffer(.2))
    K+=[Polygon(g.exterior) for g in getattr(p,'geoms',[p]) if g.geom_type=='Polygon' and g.area>28]
K=[p for p in K if zone.buffer(6).contains(p) and zone.contains(p.centroid)]
road=np.zeros(fill.shape,np.uint8)
for c in o.road.split(';'): road|=near(c,4)
road=cv2.morphologyEx(cv2.morphologyEx(road,cv2.MORPH_CLOSE,K1(23)),cv2.MORPH_OPEN,K1(13))
for p in K: cv2.fillPoly(road,[(np.array(p.exterior.coords)*U).astype(np.int32)],0)
R=[];cs,H=cv2.findContours(road,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE)
for i,c in enumerate(cs):
    if H[0][i][3]!=-1 or cv2.contourArea(c)<250*U*U: continue
    r=[cv2.approxPolyDP(c,3,True)[:,0]/U];j=H[0][i][2]
    while j!=-1:
        if cv2.contourArea(cs[j])>60*U*U: r.append(cv2.approxPolyDP(cs[j],3,True)[:,0]/U)
        j=H[0][j][0]
    R.append(r)
flat=lambda q:[v for c in q for v in W(*c)]
d=json.load(open(o.data,encoding='utf-8'));d['buildings']=[flat(p.exterior.coords[:-1]) for p in K];d['roads']=[[flat(q) for q in r] for r in R];d['bounds']=[W(x0,0)[0],W(x1,0)[0],W(0,y0)[1],W(0,y1)[1]]
json.dump(d,open(o.data,'w',encoding='utf-8'),ensure_ascii=False,separators=(',',':'))
print(f'1画素={S:.3f}m  範囲 {(x1-x0)*S:.0f}×{(y1-y0)*S:.0f}m  建物{len(K)}  道路{len(R)}')
if o.preview:
    v=m.copy()
    for r in R: cv2.polylines(v,[q.astype(np.int32) for q in r],True,(255,100,0),1)
    for i,p in enumerate(K): cv2.polylines(v,[np.array(p.exterior.coords).astype(np.int32)],True,(0,0,255),1);c=p.representative_point();cv2.putText(v,str(i),(int(c.x)-6,int(c.y)+4),0,.35,(0,0,160),1)
    cv2.imwrite(o.preview,cv2.resize(v[int(y0):int(y1),int(x0):int(x1)],None,fx=1.6,fy=1.6))
