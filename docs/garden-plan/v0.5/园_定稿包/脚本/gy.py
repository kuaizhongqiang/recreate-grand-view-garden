import json,math,random,collections,cairosvg
from shapely.geometry import LineString,Point,Polygon,box
random.seed(2)
BAY={1:[3.6],2:[3,3],3:[3,3.4,3],5:[3,3,3.4,3,3]}
class Yard:
    def __init__(s,code,name,lot):
        s.code,s.name,s.lot=code,name,lot; s.cols=[];s.walls=[];s.ops=[];s.plats=[];s.steps=[];s.gals=[];s.water=[];s.rocks=[];s.beds=[];s.trees=[];s.bridges=[];s.routes=[];s.labels=[];s.dims=[];s.src=[];s.todo=[]
    def col(s,t,x,y,d=.24,h=2.9):
        if all(math.dist((x,y),(c['x'],c['y']))>.5 for c in s.cols): s.cols.append(dict(type=t,x=round(x,2),y=round(y,2),d=d,h=h))
    def wall(s,x1,y1,x2,y2,t=.4,h=2.8,kind='墙'): s.walls.append(dict(a=(x1,y1),b=(x2,y2),t=t,h=h,kind=kind))
    def ring(s,x0,y0,x1,y1,**k):
        for a,b,c,d in((x0,y0,x1,y0),(x0,y1,x1,y1),(x0,y0,x0,y1),(x1,y0,x1,y1)): s.wall(a,b,c,d,**k)
    def op(s,i,n,x,y,w,h,sill=0,axis='x'): s.ops.append(dict(id=i,name=n,x=round(x,2),y=round(y,2),w=round(w,2),h=h,sill=sill,axis=axis))
    def step(s,xc,y_edge,w,plat,dirn):  # dirn -1: 向南下, +1: 向北下
        n=round(plat/.15); y2=y_edge+dirn*.3*n; s.steps.append((xc-w/2,min(y_edge,y2),xc+w/2,max(y_edge,y2),n))
    def house(s,n,cx,y0,bays,depth,plat=.45,porch=1.0,h=2.9,walls=True,split=True,back=True,ringw=0,steps=True,label=True):
        W=BAY[bays]; xs=[cx-sum(W)/2]
        for w in W: xs.append(xs[-1]+w)
        x0,x1,y1=xs[0],xs[-1],y0+depth; fy=y0+porch
        e=max(.5,ringw+.4); s.plats.append((x0-e,y0-(.5 if not ringw else e),x1+e,y1+(.6 if not ringw else e),plat,n))
        t='Z1' if h>=2.9 else 'Z3'
        for x in xs:
            for y in sorted({y0,fy,y1}): s.col(t,x,y,.24 if h>=2.9 else .2,h)
        if ringw:
            for x in [x0-ringw,x1+ringw]:
                for k in range(4): s.col('Z2',x,y0+(depth+ringw)*k/3,.18,2.5)
            for x in xs: s.col('Z2',x,y1+ringw,.18,2.5)
        if walls:
            s.wall(x0,fy,x1,fy,.24,h); s.wall(x0,y1,x1,y1,.24,h); s.wall(x0,fy,x0,y1,.24,h); s.wall(x1,fy,x1,y1,.24,h)
            m=len(W)//2
            for k,w in enumerate(W):
                c=(xs[k]+xs[k+1])/2
                if k==m: s.op('M2','隔扇门',c,fy,w-.6,2.5,plat)
                else: s.op('C2','槛窗',c,fy,1.8,1.4,plat+.9)
                if back and k==m: s.op('M4','后门',c,y1,1.2,2.3,plat)
                else: s.op('C3','后窗',c,y1,1.5,1.2,plat+.95)
            if split:
                for x in xs[1:-1]:
                    s.wall(x,fy,x,y1,.1,h); s.op('M3','隔断门',x,(fy+y1)/2,1.0,2.3,plat,'y')
        if steps:
            s.step(cx,s.plats[-1][1],3.4 if bays>=3 else 2,plat,-1)
            if back and walls: s.step(cx,s.plats[-1][3],1.8,plat,1)
        for a,b in zip(xs,xs[1:]): s.dims.append((a,b,y1+1.1,False))
        s.dims.append((y0,fy,x0-1.2,True)) if porch else None; s.dims.append((fy,y1,x0-1.2,True))
        if label: s.labels.append((cx,(fy+y1)/2,n))
    def side(s,x0,y0,names,plat=.15):
        y1=y0+3.4*len(names); s.plats.append((x0-.5,y0-.3,x0+4.3,y1+.3,plat,'下房台基'))
        s.wall(x0,y0,x0,y1,.24,2.5); s.wall(x0+4,y0,x0+4,y1,.24,2.5)
        for k in range(len(names)+1): s.wall(x0,y0+3.4*k,x0+4,y0+3.4*k,.2,2.5)
        for k,n in enumerate(names): s.op('M7','下房单扇门',x0,y0+3.4*k+1.7,.9,2.2,plat,'y'); s.labels.append((x0+2,y0+3.4*k+1.7,n))
        s.dims.append((y0,y1,x0+5.2,True))
    def gallery(s,pts):
        L=LineString(pts); s.gals.append(L.buffer(.75,cap_style='flat',join_style='mitre'))
        pts2=list(L.buffer(.66,cap_style='flat',join_style='mitre').exterior.coords)
        for (ax,ay),(bx,by) in zip(pts,pts[1:]):
            d=math.dist((ax,ay),(bx,by)); n=max(1,math.ceil(d/2.4)); vx,vy=-(by-ay)/d,(bx-ax)/d
            for k in range(n+1):
                for m in(1,-1):
                    q=(ax+(bx-ax)*k/n+vx*.66*m,ay+(by-ay)*k/n+vy*.66*m)
                    if L.distance(Point(q))>.62: pts2.append(q)
        for q in pts2:
            if all(math.dist(q,(c['x'],c['y']))>.85 for c in s.cols): s.col('Z2',q[0],q[1],.18,2.5)
    def stream(s,pts,w,n='水'): s.water.append(LineString(pts).buffer(w/2,cap_style='flat'))
    def pool(s,*r): s.water.append(box(*r))
    def rock(s,pts,n,h=2): s.rocks.append((Polygon(pts),n,h))
    def bed(s,r,n,step=None):
        s.beds.append((box(*r),n))
    def tree(s,n,x,y,r): s.trees.append((n,x,y,r))
    def check(s):
        bad=[]
        water=[w for w in s.water]
        br=[box(x-w/2,y-d/2,x+w/2,y+d/2) for n,x,y,w,d in s.bridges]
        for i,rt in enumerate(s.routes):
            L=LineString(rt)
            for w in s.walls:
                I=L.intersection(LineString([w['a'],w['b']]))
                if I.is_empty: continue
                for p in getattr(I,'geoms',[I]):
                    c=p.centroid
                    if not any(math.dist((c.x,c.y),(o['x'],o['y']))<=o['w']/2-.25 and o['id'][0]=='M' for o in s.ops): bad.append(('穿墙',i,round(c.x,1),round(c.y,1)))
            for c in s.cols:
                if L.distance(Point(c['x'],c['y']))<.3+c['d']/2: bad.append(('撞柱',i,c['x'],c['y']))
            for wt in water:
                for b in br: wt=wt.difference(b)
                if L.intersects(wt): bad.append(('入水',i,[round(v,1) for v in L.intersection(wt).bounds]))
            for p,n,h in s.rocks:
                if L.distance(p)<.3: bad.append(('撞石',i,n))
            for p,n in s.beds:
                if L.intersects(p): bad.append(('踩花木',i,n,[round(v,1) for v in L.intersection(p).bounds]))
            for n,x,y,r in s.trees:
                if L.distance(Point(x,y))<.5: bad.append(('撞树',i,n,x,y))
        for x0,y0,x1,y1,z,n in s.plats:
            for wt in water:
                if box(x0,y0,x1,y1).intersection(wt).area>.3: bad.append(('水压台基',n))
        for i,rt in enumerate(s.routes):
            L=LineString(rt)
            for x0,y0,x1,y1,z,n in s.plats:
                if z<.2: continue
                I=L.intersection(box(x0,y0,x1,y1).exterior)
                for p in getattr(I,'geoms',[I]):
                    if p.is_empty: continue
                    c=p.centroid
                    if any(box(*t[:4]).buffer(.05).contains(c) for t in s.steps): continue
                    if any(q[0]<c.x<q[2] and q[1]<c.y<q[3] and abs(q[4]-z)<.16 for q in s.plats if q[5]!=n): continue
                    bad.append(('缺踏步',i,n,round(c.x,1),round(c.y,1)))
        return bad
    def emit(s,notes):
        x0,y0,x1,y1=s.lot; k=min(1080/(x1-x0),1080/(y1-y0))
        X=lambda x:50+(x-x0)*k; Y=lambda y:100+(y1-y)*k
        R=lambda a,b,c,d,f,st='#8f8674',w=1:f'<rect x="{X(a):.1f}" y="{Y(d):.1f}" width="{(c-a)*k:.1f}" height="{(d-b)*k:.1f}" fill="{f}" stroke="{st}" stroke-width="{w}"/>'
        P=lambda p,st,w,d='',f='none':f'<path d="M{" L".join(f"{X(a):.1f},{Y(b):.1f}" for a,b in p)}" fill="{f}" stroke="{st}" stroke-width="{w}" stroke-dasharray="{d}"/>'
        G=lambda g,f,st='none':''.join(P(list(q.exterior.coords),st,1,f=f) for q in getattr(g,'geoms',[g]))
        T=lambda x,y,t,z=12,c='#222',a='middle':f'<text x="{X(x):.1f}" y="{Y(y):.1f}" font-size="{z}" fill="{c}" text-anchor="{a}">{t}</text>'
        C=lambda x,y,r,f,st='#333':f'<circle cx="{X(x):.1f}" cy="{Y(y):.1f}" r="{r*k:.1f}" fill="{f}" stroke="{st}" stroke-width=".8"/>'
        base=R(*s.lot,'#f6f2e8','none')
        for a,b,c,d,z,n in s.plats: base+=R(a,b,c,d,'#d8d3c5')
        for g in s.gals: base+=G(g,'#ead3ad')
        for a,b,c,d,n in s.steps:
            base+=R(a,b,c,d,'#cbc5b4')+''.join(P([(a,b+(d-b)*i/n),(c,b+(d-b)*i/n)],'#555',.8) for i in range(1,n)) if (c-a)>=(d-b)*.8 else R(a,b,c,d,'#cbc5b4')+''.join(P([(a+(c-a)*i/n,b),(a+(c-a)*i/n,d)],'#555',.8) for i in range(1,n))
        for w in s.water: base+=G(w,'#8cc3dc')
        for n,x,y,w,d in s.bridges: base+=R(x-w/2,y-d/2,x+w/2,y+d/2,'#b9b2a0')
        for w in s.walls:
            hedge=w['kind']!='墙'
            base+=P([w['a'],w['b']],'#6f9a52' if hedge else '#4d4d4d',max(w['t']*k,2.5),'7 3' if hedge else '')
        for o in s.ops:
            dx,dy=(o['w']/2,.16) if o['axis']=='x' else (.16,o['w']/2)
            base+=R(o['x']-dx,o['y']-dy,o['x']+dx,o['y']+dy,'#fff','#1f6f8b' if o['id'][0]=='C' else '#a5472a',1.5)
        cols=''.join(C(c['x'],c['y'],c['d']/2+.03,'#7d3b28') for c in s.cols)
        # 图1
        a=base+cols+''.join(T(o['x'],o['y']-.75 if o['axis']=='x' else o['y']-.15,o['id'],10,'#1f4f6f') for o in s.ops if o['id']!='M7')
        for u,v,at,vert in s.dims+[(x0,x1,y0+.4,False),(y0,y1,x0+.8,True)]:
            p=(lambda t:(at,t)) if vert else (lambda t:(t,at))
            a+=P([p(u),p(v)],'#a33',1)+''.join(P([(p(t)[0]-.15,p(t)[1]-.15),(p(t)[0]+.15,p(t)[1]+.15)],'#a33',1.5) for t in(u,v))
            q=p((u+v)/2); a+=T(q[0]-(.2 if vert else 0),q[1]+(0 if vert else .2),f'{v-u:.2f}',10,'#a33','end' if vert else 'middle')
        a+=''.join(T(x,y,n) for x,y,n in s.labels)
        # 图2
        b=base
        for p,n in s.beds:
            q=p.bounds; b+=G(p,'#cfe8c4','#6f9a52')+T((q[0]+q[2])/2,(q[1]+q[3])/2,n)
        for p,n,h in s.rocks: b+=G(p,'#b7b2a6','#6e6a60')+T(p.centroid.x,p.centroid.y,f'{n} 高{h}')
        for n,x,y,r in s.trees: b+=C(x,y,r,'#cfe6bd" fill-opacity=".7','#47753a')+C(x,y,.18,'#6b4a2f')+(T(x,y-.9,n,11) if n else '')
        b+=cols+''.join(P(r,'#d2432f',2.2,'9 6') for r in s.routes)
        for pa in s.plats:
            if pa[4]>.15: b+=T(pa[0]+.9,pa[1]+.35,f'+{pa[4]:.2f}',11)
        b+=''.join(T(x,y,n) for x,y,n in s.labels)
        cnt=collections.Counter(c['type'] for c in s.cols); oc=collections.Counter(o['id'] for o in s.ops); nm={o['id']:o['name'] for o in s.ops}
        kind={'Z1':'正房柱 φ0.24 高2.9','Z2':'廊柱 φ0.18 高2.5','Z3':'小房柱 φ0.20'}
        s1=['【柱】']+[f'{t} {kind[t]} × {cnt[t]}' for t in sorted(cnt)]+['','【门窗】']+[f'{i} {nm[i]} × {oc[i]}' for i in sorted(oc)]+['门窗居开间中，具体宽高见 JSON','','【开间】明间3.4，次梢间3.0','','【原文与文稿要求】']+s.src
        s2=['【标高】图中 +号为台基高','园地面 ±0；游廊、下房 +0.15','踏步每级 高0.15 宽0.30','','【第一人称】视高1.6，角色半径0.3','红虚线：已做穿墙、撞柱、','入水检查的漫游路线','绿色花木区、山石、水面不可进入','','【本院设计补充与待定】']+s.todo
        for suf,title,body,side in(('01_定位平面','定位（柱、墙、门窗、尺寸）',a,s1),('02_场地与通行','场地、标高与通行',b,s2)):
            o=f'<rect width="1520" height="1220" fill="#fff"/>{body}<text x="40" y="44" font-size="24">{s.name} 细化平面 {suf[:2]} · {title}</text><text x="40" y="68" font-size="13" fill="#555">单位 m · 上为院后 · 院内局部坐标，落到总平面时按朝向旋转 · 尺寸位置多为设计补充</text>'
            o+=''.join(f'<text x="1180" y="{110+i*22}" font-size="{15 if l.startswith("【") else 13}">{l}</text>' for i,l in enumerate(side))
            o+=f'<path d="M50,1200 h{5*k:.0f}" stroke="#222" stroke-width="3"/><text x="{50+2.5*k:.0f}" y="1193" font-size="12" text-anchor="middle">5 m</text>'
            sv=f'<svg xmlns="http://www.w3.org/2000/svg" width="1520" height="1220" viewBox="0 0 1520 1220" font-family="Noto Sans CJK SC,Microsoft YaHei,PingFang SC,sans-serif">{o}</svg>'
            open(f'out/院落细化/{s.code}_{s.name}_{suf}.svg','w').write(sv); cairosvg.svg2png(bytestring=sv.encode(),write_to=f'{s.code}_{suf[:2]}.png')
        geo=lambda g:[[round(a,2),round(b,2)] for a,b in g.exterior.coords]
        json.dump(dict(说明='院内局部坐标 x右 y向后 z标高(米); three.js 取 (x,z,-y); 墙体需按 openings 挖洞',eye=1.6,lot=s.lot,columns=s.cols,walls=s.walls,openings=s.ops,
          platforms=[dict(rect=p[:4],z=p[4],name=p[5]) for p in s.plats],steps=[dict(rect=p[:4],count=p[4]) for p in s.steps],gallery=[geo(g) for g in s.gals],
          water=[geo(q) for w in s.water for q in getattr(w,'geoms',[w])],rocks=[dict(name=n,h=h,outline=geo(p)) for p,n,h in s.rocks],plant_areas=[dict(name=n,rect=p.bounds) for p,n in s.beds],trees=s.trees,bridges=s.bridges,routes=s.routes),
          open(f'out/院落细化/{s.code}_{s.name}_数据.json','w'),ensure_ascii=False,separators=(',',':'))
ALL=[]
# 怡红院
s=Yard('Y2','怡红院',(-21,-9,29,51)); ALL.append(s)
s.ring(-17,0,17,50); s.op('M1','院门',0,0,1.8,2.5)
for a,b,c,d in((-20,-6,-1,-6),(1,-6,20,-6),(-20,-6,-20,50),(20,-6,20,0)): s.wall(a,b,c,d,.3,1.8,'花障')
s.house('抱厦',0,22,5,3,porch=0,walls=False,steps=False,label=False); s.house('正房',0,25,5,8,porch=0)
s.step(0,21.5,3.4,.45,-1); s.steps+=[(-8.8,22.85,-8.2,24.35,2),(8.2,22.85,8.8,24.35,2)]; s.labels.append((0,23.4,'抱厦“怡红快绿”'))
for m in(-1,1): s.gallery([(m*2.4,1.6),(m*13.8,1.6),(m*13.8,23.6),(m*8.2,23.6)])
s.wall(17,0,17,0); s.walls.pop(); s.op('M6','跨院门',17,12,1.2,2.3,0,'y')
s.side(23,4,['下房']*6+['茶房','杂物']); s.wall(29,0,29,34); s.wall(17,0,29,0); s.wall(17,34,29,34)
s.rock([(-4,9),(-1,8),(3,10),(2,13),(-3,13)],'山石',1.8); s.bed((-11,5,-6,12),'芭蕉'); s.tree('西府海棠',8,9,2.2); s.tree('松',-9.5,17,2.2); s.labels+=[(-7,18,'仙鹤×2')]
for x in(-13,-7,7,13): s.tree('柳',x,-3,1.4)
for x in(-4,4): s.tree('碧桃',x,-8,1.0)
s.bed((-12,37,-1.6,43),'蔷薇架'); s.bed((1.6,37,12,43),'宝相花架')
s.wall(-10,44.5,6,44.5,.3,1.8,'花障'); s.stream([(-17,47),(17,47)],2,'清溪'); s.bridges=[('石板桥',-13,47,1.6,2.6)]; s.op('M8','后园门',-13,50,1.4,2.3)
s.routes=[[(0,-8.6),(0,1),(0,7),(5,9.5),(5,13),(0,16),(0,26),(0,35),(0,42),(0,43.6),(8,44),(8,45.3),(-13,45.3),(-13,50.6)],[(0,16),(0,23.6),(8,23.6),(13.8,23.6),(13.8,12),(20,12),(21.5,12),(22,8)]]
s.src=['外层花障月洞门，粉墙环护（A）','两边游廊，山石、芭蕉、西府海棠','松下仙鹤；小小五间抱厦（A）','后院蔷薇宝相、花障、清溪','下房与茶炉子']
s.todo=['正房间数取五间，与抱厦同宽','芭蕉在左、海棠在右','花障开口位置、后园门偏西','鸟笼挂游廊，数量留到陈设']
# 蘅芜苑
s=Yard('Y3','蘅芜苑',(-23,-2,33,51)); ALL.append(s)
s.ring(-15.5,0,22.5,50); s.op('M1','院门',0,0,1.8,2.5); s.op('M8','临水侧门',-15.5,13.6,1.4,2.3,0,'y')
s.pool(-23,-2,-18,51); s.steps.append((-18,12.1,-16,15.1,3)); s.labels+=[(-20.5,20,'水面'),(-17,11,'云步石梯')]
for m in(-1,1): s.gallery([(m*2.4,1.6),(m*11.5,1.6),(m*11.5,21),(m*5.5,21),(m*5.5,23.6)])
s.house('卷棚',0,24,5,4,porch=0,walls=False,steps=False,label=False); s.house('五间清厦',0,28,5,6.5,porch=.9,ringw=1.2,steps=False,back=True)
s.step(0,s.plats[-2][1],3.4,.45,-1); s.step(0,s.plats[-1][3],1.8,.45,1); s.labels.append((0,26,'卷棚')); s.steps+=[(-6.25,22.9,-4.75,23.5,2),(4.75,22.9,6.25,23.5,2)]
s.rock([(-6,8),(-2,6.5),(5,7),(6,11),(2,13),(-5,12.5)],'插天大山石',6)
s.rock([(10,50),(11,43),(16,39),(23,41),(23,51),(18,51)],'大主山支脉',5)
for r,n in(((-10.3,4,-8.2,12),'异草藤萝'),((7,4,10,16.5),'异草藤萝'),((-14,38,-3,47),'香草')): s.bed(r,n)
s.side(25,4,['下房']*4+['茶房','杂物']); s.op('M6','跨院门',22.5,18.2,1.2,2.3,0,'y'); s.wall(33,0,33,27); s.wall(22.5,0,33,0); s.wall(22.5,27,33,27)
s.routes=[[(0,-1.6),(0,2.5),(-7.5,5),(-6,15),(0,18),(0,31),(0,34.5),(0,37),(0,45)],[(0,18),(8,18.2),(20,18.2),(22.5,18.2),(24,18.2)],[(-17.5,13.6),(-7,13.6),(-5,15.5)]]
s.src=['水磨砖墙，清瓦花堵（A）','迎门大玲珑山石遮住房屋（A）','一株花木也无，只有异草（A）','抄手游廊；五间清厦连卷棚','四面出廊，绿窗油壁（A）','大主山支脉穿墙而过（A）']
s.todo=['清厦进深取6.5','石梯放西侧临水','支脉从东北角穿入','四面出廊宽1.2']
# 稻香村
s=Yard('Y4','稻香村',(-18,-14,29,32)); ALL.append(s)
s.ring(-16,0,16,30,h=2.0); s.op('M1','篱门',0,0,1.6,2.0)
for y in(-12,-7):
    s.wall(-16,y,-.9,y,.3,1.4,'青篱'); s.wall(.9,y,16,y,.3,1.4,'青篱'); s.op('M9','篱门',0,y,1.8,1.4)
s.house('茆堂',0,14,3,5,plat=.3,porch=1.0,h=2.5); s.house('厢房',-10,14,2,4,plat=.15,porch=0,h=2.3,split=False,back=False,steps=False)
s.side(10.5,15.5,['下房','下房','茶房'])
for o in s.ops:
    if o['id']=='M2': o.update(id='M10',name='板门',w=1.2,h=2.1)
for x in(-13,-10,-7,-4,4,7,10,13):
    for y in(3,6.5,10): s.tree('',x+random.uniform(-.4,.4),y+random.uniform(-.4,.4),1.3)
s.labels+=[(-8.5,12,'杏花'),(8.5,12,'杏花'),(3.5,-3,'酒幌竿'),(-4,-9.5,'石碣'),(19.5,-5,'土井·桔槔')]
s.pool(19,-9,20.6,-7.4); s.bed((18,-2,28,30),'分畦菜田'); s.bed((-14,23,-8,27),'鸡鸭鹅栏')
s.routes=[[(0,-13.6),(0,1),(0,13),(0,17),(0,20),(0,25)],[(0,11),(-8.5,12.5),(-8.5,16)],[(0,-4),(17,-4),(19.8,-5.8)]]
s.src=['黄泥墙头稻茎，两溜青篱（A）','几百株杏花（A）','数楹茆堂，纸窗木榻（A）','土井、桔槔、分畦菜花（A）','鹅鸭鸡；酒幌（B）']
s.todo=['茆堂进深取5','厢房两间保留（文稿待定）','院内杏花画24株，其余在院外','田畦原定约60×40，本图只画','院边一条，待总平面定稿再落位']
# 秋爽斋
s=Yard('Y5','秋爽斋',(-17,-2,24,41)); ALL.append(s)
s.ring(-15,0,15,40); s.op('M1','小门楼院门',0,0,1.8,2.5)
s.house('晓翠堂',-9,6,3,6,porch=0,walls=False,back=False,steps=False); s.step(-9,12.6,3,.45,1)
s.pool(-15,.8,-5,3.8); s.bridges=[('小码头',-9,3.3,2.4,1.8)]; s.labels+=[(2.6,19.5,'卧榻(东)')]; s.labels+=[(-12,2,'水面·小码头')]
s.house('秋爽斋正房',0,16,3,7,porch=1.2,split=False)
s.bed((3,3,13,13),'芭蕉')
for x in(-9,-3,4,10): s.tree('梧桐',x,30+(x%3),2.0)
s.side(17,4,['下房']*4+['茶房','杂物']); s.op('M6','跨院门',15,14,1.2,2.3,0,'y'); s.wall(24,0,24,26); s.wall(15,0,24,0); s.wall(15,26,24,26)
s.routes=[[(0,-1.6),(0,13),(0,17),(0,23),(0,26),(0,34)],[(0,13),(-9,13.5),(-9,6.6)],[(0,14),(13,14),(16,14),(16.2,12)]]
s.src=['三间不隔断，卧榻在东（A）','梧桐、芭蕉（A）','晓翠堂摆饭（A），临水敞厅（C）','院墙院门原文未写（C）']
s.todo=['坐北朝南','晓翠堂放西侧临水','水从西墙引入，留过水洞']
for y in ALL:
    print(y.name,len(y.cols),len(y.ops),y.check()[:12]); y.emit(None)
