/* ジオラマの土台 1/2: 道具と部品。scene.js から使う。1単位=1m、x=東、z=南、y=上 */
const $=i=>document.getElementById(i),lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(rnd()*a.length)];
const [X0,X1,Z0,Z1]=DATA.bounds,BASE=DATA.base??-20;
/* 主役の軸に合わせた座標: u=軸に沿う向き、v=その右手(南寄り)。斜めの道や高架でも箱をまっすぐ置ける */
const AX=DATA.axis||{x:0,z:0,deg:0},TH=AX.deg*Math.PI/180,CT=Math.cos(TH),ST=Math.sin(TH);
const uv2w=(u,v)=>[AX.x+u*CT-v*ST,AX.z+u*ST+v*CT],w2uv=(x,z)=>[(x-AX.x)*CT+(z-AX.z)*ST,-(x-AX.x)*ST+(z-AX.z)*CT];
const FACE={n:Math.PI,s:0,w:-Math.PI/2,e:Math.PI/2};
const table=(T,x)=>{if(x<=T[0][0])return T[0][1];for(let i=1;i<T.length;i++)if(x<=T[i][0])return lerp(T[i-1][1],T[i][1],(x-T[i-1][0])/(T[i][0]-T[i-1][0]));return T[T.length-1][1]};

let R;try{R=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,preserveDrawingBuffer:!!window.__T})}catch(e){$('load').textContent='このブラウザでは3D(WebGL)を表示できません。SafariやChromeで開いてください';throw e}
R.setPixelRatio(Math.min(devicePixelRatio||1,2));R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.shadowMap.autoUpdate=false;
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(45,1,.15,1500);
const SPAN=Math.max(X1-X0,Z1-Z0),MID=new THREE.Vector3((X0+X1)/2,0,(Z0+Z1)/2);
const hemi=new THREE.HemisphereLight(0xffffff,0xd2c6b4,2.15),sun=new THREE.DirectionalLight(0xfff0d6,2.5);
sun.position.set(MID.x-SPAN*.37,SPAN*.54,MID.z+SPAN*.43);sun.target.position.copy(MID);sun.castShadow=true;sun.shadow.mapSize.set(3072,3072);
Object.assign(sun.shadow.camera,{left:-SPAN*.62,right:SPAN*.62,top:SPAN*.62,bottom:-SPAN*.62,near:1,far:SPAN*2});sun.shadow.bias=-.0006;sun.shadow.normalBias=Math.min(.25,SPAN/900);scene.add(hemi,sun,sun.target);

/* ---- ジオメトリをまとめる袋。色つきの面をいくつ足しても、描画は1回で済む ---- */
class Bag{
 constructor(){this.p=[];this.n=[];this.c=[];this.t=[];this.col=new THREE.Color()}
 color(c){this.col.set(c);return this}
 tri(a,b,c,ua=[0,0],ub=ua,uc=ua){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)||1;this.p.push(...a,...b,...c);for(let i=0;i<3;i++){this.n.push(x/l,y/l,z/l);this.c.push(this.col.r,this.col.g,this.col.b)}this.t.push(...ua,...ub,...uc);return this}
 quad(a,b,c,d,u){u=u||[[0,0],[0,0],[0,0],[0,0]];this.tri(a,b,c,u[0],u[1],u[2]);return this.tri(a,c,d,u[0],u[2],u[3])}
 /* box(u0,u1,y0,y1,v0,v1): 軸の座標で箱を置く。第7引数に (a,b)=>[a,b] を渡すと世界座標 */
 box(a0,a1,y0,y1,b0,b1,f=uv2w){const q=[f(a0,b0),f(a1,b0),f(a1,b1),f(a0,b1)],L=q.map(p=>[p[0],y0,p[1]]),H=q.map(p=>[p[0],y1,p[1]]);this.quad(H[3],H[2],H[1],H[0]);this.quad(L[0],L[1],L[2],L[3]);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(L[j],L[i],H[i],H[j])}return this}
 /* beam([x,y,z],[x,y,z],幅,高さ): 斜めの材。世界座標 */
 beam(a,b,w,h){const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz)||1,nx=-dz/l*w/2,nz=dx/l*w/2,c=(p,s,y)=>[p[0]+nx*s,p[1]+y,p[2]+nz*s],A=[c(a,-1,0),c(b,-1,0),c(b,1,0),c(a,1,0)],B=[c(a,-1,h),c(b,-1,h),c(b,1,h),c(a,1,h)];this.quad(B[3],B[2],B[1],B[0]);this.quad(A[0],A[1],A[2],A[3]);for(let i=0;i<4;i++){const j=(i+1)%4;this.quad(A[j],A[i],B[i],B[j])}return this}
 cap(poly,y,down){for(const f of THREE.ShapeUtils.triangulateShape(poly.map(p=>new THREE.Vector2(p[0],p[1])),[])){const t=f.map(i=>[poly[i][0],y,poly[i][1]]),cr=(t[1][0]-t[0][0])*(t[2][2]-t[0][2])-(t[1][2]-t[0][2])*(t[2][0]-t[0][0]);if((cr>0)!==!!down)t.reverse();this.tri(...t)}return this}
 walls(poly,y0,y1,k=0,ph=0){const cw=area(poly)>0;for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]),ua=ph+(k?Math.max(1,Math.round(l/3))/8:0),v1=ph+(y1-y0)/3.3/8,q=[[a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y1,b[1]],[a[0],y1,a[1]]],u=[[ph,ph],[ua,ph],[ua,v1],[ph,v1]];cw?this.quad(q[1],q[0],q[3],q[2],[u[1],u[0],u[3],u[2]]):this.quad(...q,u)}return this}
 mesh(m,shadow=true){const G=new THREE.BufferGeometry();for(const[k,a,s]of[['position',this.p,3],['normal',this.n,3],['color',this.c,3],['uv',this.t,2]])G.setAttribute(k,new THREE.Float32BufferAttribute(a,s));const o=new THREE.Mesh(G,m);o.castShadow=o.receiveShadow=shadow;return o}
}
const area=p=>{let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1]}return s/2};
const inside=(p,x,z)=>{let r=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])r=!r}return r};
const pairs=a=>{const o=[];for(let i=0;i<a.length;i+=2)o.push([a[i],a[i+1]]);return o};
const rect=(u0,v0,u1,v1)=>[[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(q=>uv2w(...q));

/* ---- 素材。袋は4種類に分ける: K=外側の固体、I=店内(夜に電球色で明るい)、GL=ガラス、LT=光る面 ---- */
const lam=(o={})=>new THREE.MeshLambertMaterial({vertexColors:true,...o});
const solid=lam(),inner=lam({emissive:0x3a332b}),glass=new THREE.MeshLambertMaterial({color:0xa9d3da,transparent:true,opacity:.38,depthWrite:false,side:2,emissive:0x1b2c30}),lit=new THREE.MeshBasicMaterial({vertexColors:true}),leafM=lam({side:2});
const K=new Bag(),I=new Bag(),GL=new Bag(),LT=new Bag(),LF=new Bag();
const cv=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t};
const JF="'Hiragino Sans','Noto Sans CJK JP','Noto Sans JP',sans-serif";
/* 平らな絵を面に貼る。face は絵が向く方角 n/s/e/w (軸の座標での向き) */
const put=(tex,w,h,u,y,v,face,o={})=>{const[x,z]=uv2w(u,v),m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),o.light===false?new THREE.MeshLambertMaterial({map:tex,transparent:true}):new THREE.MeshBasicMaterial({map:tex,transparent:true}));m.position.set(x,y,z);m.rotation.y=-TH+FACE[face];m.renderOrder=6;scene.add(m);return m};
/* 文字だけの看板。rows=[[文字,大きさpx,中心のypx,色],…] */
const sign=(rows,bg,w,h,u,y,v,face,rim)=>put(cv(512,Math.round(512*h/w),(c,W,H)=>{if(bg){c.fillStyle=bg;c.fillRect(0,0,W,H)}if(rim){c.strokeStyle=rim;c.lineWidth=H*.06;c.strokeRect(H*.05,H*.05,W-H*.1,H-H*.1)}c.textAlign='center';c.textBaseline='middle';for(const[t,s,yy,f]of rows){c.font=`800 ${s}px ${JF}`;c.fillStyle=f||'#fff';c.fillText(t,W/2,yy,W*.9)}}),w,h,u,y,v,face);
/* 灯り: いくつ登録してもよい。実際に計算するのはカメラに近い4つだけなのでスマホでも軽い */
const LAMPS=[],POOL=Array.from({length:4},()=>{const l=new THREE.PointLight(0xffffff,0,15,1.6);scene.add(l);return l});
const lamp=(u,y,v,o={})=>{const l=new THREE.PointLight(o.color||0xffd29a,o.power||10,o.dist||12,1.6),[x,z]=uv2w(u,v);l.position.set(x,y,z);l.night=!!o.night;LAMPS.push(l)};

/* ---- 地面と、歩ける床・通れない壁 ---- */
let ground=()=>0;const FLOORS=[],SOLIDS=[],HOLES=[];
/* 歩ける床。y は数字か (u,v)=>高さ。階ごとに重ねて登録できる */
const floor=(u0,u1,v0,v1,y)=>FLOORS.push({u0,u1,v0,v1,y:typeof y=='function'?y:()=>y});
/* 通れない箱。y0,y1 を省くと全部の高さで通れない */
const block=(u0,u1,v0,v1,y0=-1e3,y1=1e3)=>SOLIDS.push({u0,u1,v0,v1,y0,y1});
/* 地面のくり抜き。地下や、地面より低い1階に使う。buildGround より前に呼ぶ */
const hole=(u0,u1,v0,v1)=>HOLES.push({u0,u1,v0,v1});
const inR=(o,u,v,m=0)=>u>o.u0-m&&u<o.u1+m&&v>o.v0-m&&v<o.v1+m;
const groundTexSize=2048;let groundM,skirtM;
const buildGround=(o={})=>{ground=o.height||ground;const W=X1-X0,D=Z1-Z0,w=groundTexSize,h=Math.round(w*D/W),k=w/W,T=([x,z])=>[(x-X0)*k,(z-Z0)*k];
 const strip=(c,pts)=>{c.beginPath();pts.forEach((p,i)=>c[i?'lineTo':'moveTo'](...T(p)));c.closePath()};
 const tex=cv(w,h,c=>{c.fillStyle=o.color||'#d8d2c3';c.fillRect(0,0,w,h);for(let i=0;i<7000;i++){c.fillStyle=i%2?'#0000000a':'#ffffff18';c.fillRect(rnd()*w,rnd()*h,4,4)}
  for(const r of DATA.roads||[]){c.beginPath();for(const q of r)pairs(q).forEach((p,i,a)=>{c[i?'lineTo':'moveTo'](...T(p));if(i==a.length-1)c.closePath()});c.fillStyle='#8b8f90';c.strokeStyle='#f3efe4';c.lineWidth=.5*k;c.fill('evenodd');c.stroke()}
  /* paint(band,poly): band(u0,u1,v0,v1,色) と poly([[x,z]…],色) で舗装や横断歩道を描く */
  o.paint&&o.paint((u0,u1,v0,v1,f)=>{c.fillStyle=f;strip(c,rect(u0,v0,u1,v1));c.fill()},(p,f)=>{c.fillStyle=f;strip(c,p);c.fill()});
  for(const q of HOLES){c.save();strip(c,rect(q.u0,q.v0,q.u1,q.v1));c.clip();c.clearRect(0,0,w,h);c.restore()}});
 groundM=new THREE.MeshLambertMaterial({map:tex,alphaTest:.5});skirtM=lam();const nx=clamp(Math.round(W/3),20,140),nz=clamp(Math.round(D/3),20,140),G=new THREE.PlaneGeometry(W,D,nx,nz);G.rotateX(-Math.PI/2);G.translate(MID.x,0,MID.z);const a=G.attributes.position;for(let i=0;i<a.count;i++)a.setY(i,ground(a.getX(i),a.getZ(i)));G.computeVertexNormals();const m=new THREE.Mesh(G,groundM);m.receiveShadow=true;m.renderOrder=3;scene.add(m);
 const b=new Bag(),side=(x0,z0,x1,z1)=>{for(let i=0;i<40;i++){const A=[lerp(x0,x1,i/40),lerp(z0,z1,i/40)],B=[lerp(x0,x1,(i+1)/40),lerp(z0,z1,(i+1)/40)],ya=ground(...A),yb=ground(...B);for(const[c,p,q]of[['#8c6b4d',0,1.6],['#a98764',1.6,5],['#c2a27c',5,99]]){const t=y=>Math.max(BASE,y);b.color(c).quad([A[0],t(ya-q),A[1]],[B[0],t(yb-q),B[1]],[B[0],t(yb-p),B[1]],[A[0],t(ya-p),A[1]])}}};
 side(X0,Z1,X1,Z1);side(X1,Z1,X1,Z0);side(X1,Z0,X0,Z0);side(X0,Z0,X0,Z1);const s=b.mesh(skirtM,false);s.renderOrder=3;scene.add(s);const e=SPAN*.014,t=new Bag();t.color('#d2bf9f').box(X0-e,X1+e,BASE-e,BASE,Z0-e,Z1+e,(a,b)=>[a,b]);scene.add(t.mesh(solid,false))};

/* ---- まわりの街並み。DATA.buildings の外形から自動で建てる ---- */
const facade=on=>cv(512,512,c=>{const s=seed;seed=99;c.fillStyle=on?'#000':'#fff';c.fillRect(0,0,512,512);for(let i=0;i<8;i++)for(let j=0;j<8;j++){const o=rnd()<.42,w=pick([30,38,24]),x=i*64+(64-w)/2,y=j*64+16,l=pick(['#ffd58a','#ffe9bd','#ffc06a','#cfe6ff']);if(on){if(o){c.fillStyle=l;c.fillRect(x,y,w,30)}}else{c.fillStyle='#e9e6df';c.fillRect(x-3,y-3,w+6,36);c.fillStyle='#5f7a85';c.fillRect(x,y,w,30);c.fillStyle='#86a3ad';c.fillRect(x,y,w,9)}}seed=s});
const fTex=facade(0),eTex=facade(1);for(const t of[fTex,eTex])t.wrapS=t.wrapT=THREE.RepeatWrapping;
const wallM=lam({map:fTex,emissiveMap:eTex,emissive:0}),roofM=lam(),TOWN=[];
/* town({heights:{番号:高さm}, skip:[番号]}) skip は写真から作り直す建物 */
const town=(o={})=>{const W=new Bag(),Q=new Bag(),pal=o.palette||['#f3ead8','#e8d3bd','#dfe3df','#f0e2c3','#d8c6b4','#f5efe6','#cfd9d8','#e6bfa4','#d9b39a','#efe7dc'],wxz=(a,b)=>[a,b];
 (DATA.buildings||[]).map(pairs).forEach((p,i)=>{if((o.skip||[]).includes(i))return;seed=1000+i*37;rnd();const A=Math.abs(area(p)),cx=p.reduce((s,q)=>s+q[0],0)/p.length,cz=p.reduce((s,q)=>s+q[1],0)/p.length,f=A<60?2+Math.floor(rnd()*2):A<160?2+Math.floor(rnd()*4):3+Math.floor(rnd()*4),h=(o.heights||{})[i]??f*3.3,gs=p.map(q=>ground(clamp(q[0],X0,X1),clamp(q[1],Z0,Z1))),lo=Math.min(...gs)-.3,top=Math.max(...gs)+h;TOWN.push(p);
  W.color(pick(pal)).walls(p,lo,top,1,Math.floor(rnd()*8)/8);Q.color(pick(['#b9b4a8','#a7aaa6','#c6bfae','#9fa79d'])).cap(p,top-.01);Q.color('#e8e2d5');for(let k=0;k<p.length;k++){const a=p[k],b=p[(k+1)%p.length];Q.beam([a[0],top-.1,a[1]],[b[0],top-.1,b[1]],.35,.65)}
  for(let k=0;k<2&&A>35;k++){const x=cx+(rnd()-.5)*Math.sqrt(A)*.4,z=cz+(rnd()-.5)*Math.sqrt(A)*.4,s=.7+rnd()*1.1;if(inside(p,x,z))Q.color(pick(['#d6d4cc','#8f9a9b','#cfc4ad'])).box(x-s,x+s,top,top+.8+rnd()*1.7,z-s*.7,z+s*.7,wxz)}});
 scene.add(W.mesh(wallM),Q.mesh(roofM))};

/* ---- 建物の部品 (すべて軸の座標) ---- */
/* ガラス窓の列。face='n'|'s' は u に沿う窓、'e'|'w' は v に沿う窓。at は面の位置 */
const windows=(face,a0,a1,y0,y1,at,n=3,frame='#3b3f42',bar=0)=>{const B=(p0,p1,q0,q1,t,bag)=>face=='n'||face=='s'?bag.box(p0,p1,q0,q1,at-t,at+t):bag.box(at-t,at+t,q0,q1,p0,p1);B(a0,a1,y0,y1,.01,GL);K.color(frame);B(a0,a1,y0,y0+.08,.05,K);B(a0,a1,y1-.08,y1,.05,K);for(let i=0;i<=n;i++){const p=lerp(a0,a1-.07,i/n);B(p,p+.07,y0,y1,.05,K)}if(bar)B(a0,a1,y0+bar,y0+bar+.06,.04,K)};
/* 直線階段。dir は上っていく向き。床の登録もするので、そのまま歩ける */
const stairs=(u0,u1,v0,v1,y0,y1,dir,color='#8b6a4a',bag=K)=>{const al=dir=='e'||dir=='w',n=Math.max(3,Math.round(Math.abs(y1-y0)/.17)),L=al?u1-u0:v1-v0,up=dir=='e'||dir=='s';for(let i=0;i<n;i++){const a=i/n*L,b=(i+1)/n*L,y=lerp(y0,y1,(i+1)/n),[p,q]=up?[a,b]:[L-b,L-a];bag.color(color);al?bag.box(u0+p,u0+q,y-.2,y,v0,v1):bag.box(u0,u1,y-.2,y,v0+p,v0+q)}
 floor(u0-(al?.35:0),u1+(al?.35:0),v0-(al?0:.35),v1+(al?0:.35),(u,v)=>{let k=al?(u-u0)/L:(v-v0)/L;if(!up)k=1-k;return lerp(y0,y1,clamp(k,0,1))})};
/* 手すり */
const railing=(face,a0,a1,at,y,h=1.1,c='#4a4340')=>{const B=(p0,p1,q0,q1,t)=>face=='n'||face=='s'?K.box(p0,p1,q0,q1,at-t,at+t):K.box(at-t,at+t,q0,q1,p0,p1);K.color(c);B(a0,a1,y+h-.05,y+h,.03);B(a0,a1,y+.08,y+.12,.02);for(let p=a0;p<=a1;p+=.15)B(p,p+.02,y,y+h,.01)};
/* 葉のかたまり・鉢植え・街路樹・つた */
const leaves=(u,y,v,ru,ry,rv,n=120,cs=['#5d8a3a','#48752f','#7ba04a','#3f6a34'])=>{for(let i=0;i<n;i++){const a=rnd()*6.283,b=Math.acos(2*rnd()-1),r=Math.cbrt(rnd()),[x,z]=uv2w(u+Math.cos(a)*Math.sin(b)*r*ru,v+Math.sin(a)*Math.sin(b)*r*rv),yy=y+Math.cos(b)*r*ry,s=.07+rnd()*.08*Math.max(1,ry),t=rnd()*3.14,dx=Math.cos(t)*s,dz=Math.sin(t)*s,k=(rnd()-.5)*s;LF.color(pick(cs)).quad([x-dx,yy-s*.6,z-dz],[x+dx,yy-s*.6+k,z+dz],[x+dx,yy+s*.6+k,z+dz],[x-dx,yy+s*.6,z-dz])}};
const planter=(u,v,h=.55)=>{const y=ground(...uv2w(u,v));K.color('#6f767a').box(u-.28,u+.28,y,y+h,v-.28,v+.28);leaves(u,y+h+.35,v,.45,.5,.45,90)};
const tree=(u,v,h=4)=>{const y=ground(...uv2w(u,v));K.color('#7a5a3e').box(u-.13,u+.13,y-.2,y+h*.7,v-.13,v+.13);leaves(u,y+h*.85,v,h*.32,h*.3,h*.32,420)};
const streetlight=(u,v,h=4.2)=>{const y=ground(...uv2w(u,v));K.color('#2d2b2a').box(u-.05,u+.05,y,y+h,v-.05,v+.05).box(u-.22,u+.22,y+h,y+h+.1,v-.22,v+.22);LT.color('#ffe6b8').box(u-.15,u+.15,y+h-.12,y+h,v-.15,v+.15);lamp(u,y+h-.3,v,{night:1,power:14,dist:14})};

/* ---- 線路・高架・電車。点は世界座標 [x,z] ---- */
const path=(pts,y)=>{const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(p[0],y,p[1]))),v=c.getPoints(pts.length*8),L=[0];for(let i=1;i<v.length;i++)L.push(L[i-1]+v[i].distanceTo(v[i-1]));return{len:L[L.length-1],at(s){let i=1;while(i<L.length-1&&s>L[i])i++;return v[i-1].clone().lerp(v[i],(s-L[i-1])/(L[i]-L[i-1]))}}};
const inMap=p=>p.x>X0&&p.x<X1&&p.z>Z0&&p.z<Z1;
const track=(p,bag=K)=>{for(let s=0;s<p.len;s+=1){const a=p.at(s),c=p.at(Math.min(s+1.05,p.len)),d=c.clone().sub(a).normalize();if(!inMap(a)||!inMap(c))continue;bag.color('#7d756e');for(const o of[-.53,.53])bag.beam([a.x-d.z*o,a.y-.17,a.z+d.x*o],[c.x-d.z*o,c.y-.17,c.z+d.x*o],.12,.17);bag.color('#8d7f70').beam([a.x-d.z*1,a.y-.26,a.z+d.x*1],[a.x+d.z*1,a.y-.26,a.z-d.x*1],.3,.12)}};
/* 高架: 桁と高欄と橋脚。gap=[[s0,s1],…] は橋脚を置かない区間(交差する道の上) */
const viaduct=(p,w,o={})=>{const H=o.depth||1.2,st=2;for(let s=0;s<p.len-st;s+=st){const a=p.at(s),c=p.at(s+st+.02),d=c.clone().sub(a).normalize();if(!inMap(a)||!inMap(c))continue;const q=(p,o,y)=>[p.x-d.z*o,p.y+y,p.z+d.x*o];K.color('#c9c6bd').beam([a.x,a.y-.3-H,a.z],[c.x,c.y-.3-H,c.z],w,H);const over=(o.gap||[]).some(g=>s>=g[0]&&s<=g[1]);K.color(over?o.steel||'#4f7d86':'#dedbd1');for(const e of[-1,1])K.beam(q(a,e*w/2,over?-1.7:-.3),q(c,e*w/2,over?-1.7:-.3),.22,over?2.7:1.2)}
 for(let s=o.first||5;s<p.len;s+=o.pitch||10){if((o.gap||[]).some(g=>s>g[0]-.5&&s<g[1]+.5))continue;const a=p.at(s);if(!inMap(a))continue;const y=ground(a.x,a.z),[u,v]=w2uv(a.x,a.z);if(a.y-y<2.5)continue;K.color('#bdb9ae').box(u-.5,u+.5,y-1,a.y-.3-H,v-w*.36,v+w*.36);block(u-.5,u+.5,v-w*.36,v+w*.36,y-1,a.y-1)}};
const clip=[new THREE.Plane(new THREE.Vector3(1,0,0),-X0),new THREE.Plane(new THREE.Vector3(-1,0,0),X1),new THREE.Plane(new THREE.Vector3(0,0,1),-Z0),new THREE.Plane(new THREE.Vector3(0,0,-1),Z1)];R.localClippingEnabled=true;
const trM=lam({clippingPlanes:clip,emissive:0x141414}),winM=new THREE.MeshLambertMaterial({color:0x2b3b42,clippingPlanes:clip,emissive:0}),TRAINS=[];
const under=new THREE.Group();scene.add(under); /* 地下の物はここへ入れる。「地下」ボタンで見える */
const train=(p,o={})=>{const n=o.cars||4,L=9.7,f=(a,b)=>[a,b],cars=[];for(let i=0;i<n;i++){const G=new THREE.Group(),b=new Bag(),w=new Bag(),bx=(B,a,c,...r)=>B.box(Math.min(a,c),Math.max(a,c),...r,f);b.color('#d5dadb').box(-L,L,.95,3.55,-1.38,1.38,f);b.color('#c3c9ca').box(-L,L,3.55,3.8,-1.1,1.1,f);b.color('#aab0b1').box(-6,-2.5,3.8,4.1,-.8,.8,f).box(2.5,6,3.8,4.1,-.8,.8,f);b.color('#3a3d3e').box(-L+1,L-1,.35,.95,-1.1,1.1,f);b.color(o.color||'#d9662b').box(-L,L,1.45,1.72,-1.4,1.4,f).box(-L,L,3.2,3.36,-1.4,1.4,f);
  for(let j=0;j<4;j++){const x=-7.2+j*4.8;b.color('#b9c0c1').box(x-.7,x+.7,1.05,3.1,-1.41,1.41,f);w.box(x-.55,x-.08,1.9,2.9,-1.43,1.43,f).box(x+.08,x+.55,1.9,2.9,-1.43,1.43,f);if(j<3)w.box(x+1,x+3.8,1.95,2.9,-1.42,1.42,f)}
  const e=i==0?1:i==n-1?-1:0;if(e){b.color(o.color||'#d9662b');bx(b,e*L,e*(L+.35),.95,3.6,-1.38,1.38);bx(w,e*L,e*(L+.4),2,3.2,-1.15,1.15);b.color('#fff3cf');bx(b,e*L,e*(L+.42),1.25,1.45,-1.1,-.75);bx(b,e*L,e*(L+.42),1.25,1.45,.75,1.1)}
  G.add(b.mesh(trM,false),w.mesh(winM,false));(o.under?under:scene).add(G);cars.push(G)}TRAINS.push({p,cars,n,dir:o.dir||1,speed:o.speed||14,gap:o.gap??8,phase:o.phase||0,under:!!o.under})};
const runTrain=(T,t)=>{const D=T.p.len+T.n*20,cy=D/T.speed+T.gap,k=(t+T.phase)%cy,h=k*T.speed;T.cars.forEach((c,i)=>{const q=h-i*20-10,s=T.dir>0?q:T.p.len-q,v=k*T.speed<D&&s>8&&s<T.p.len-8;c.visible=v;if(!v)return;const a=T.p.at(s-7*T.dir),b=T.p.at(s+7*T.dir);c.position.copy(a).add(b).multiplyScalar(.5);c.rotation.y=Math.atan2(-(b.z-a.z),b.x-a.x)})};

/* ---- 人。people([u,v],[u,v],人数) は往復して歩く。stand(u,v,向き) は立ち止まる人 ---- */
const FOLK=[],people=(a,b,n,o={})=>{for(let i=0;i<n;i++)FOLK.push({a,b,o:rnd()*2,off:(rnd()-.5)*(o.width??1.6),s:.8+rnd()*.7,y:o.y})},stand=(u,v,face,y)=>FOLK.push({a:[u,v],still:FACE[face]??0,y,o:0,s:0,off:0});
/* ---- 名札・説明・見どころ ---- */
const LABELS=[],label=(text,u,y,v,color)=>LABELS.push({text,u,y,v,color}),CAPS=[],caption=(u0,u1,v0,v1,text,y0=-1e3,y1=1e3)=>CAPS.push({u0,u1,v0,v1,text,y0,y1});
/* view('名前',{at:[u,v,床の高さ],look:[u,v],pitch,tall:{at,look,pitch}}) 写真と同じ場所に立つボタン。tall は縦画面用 */
const VIEWS=[],view=(name,o)=>VIEWS.push({name,...o});
let TOUR=null;const tour=(name,pts,speed=3)=>{TOUR={name,pts,speed}};
