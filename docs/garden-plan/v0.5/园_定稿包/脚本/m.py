import json,math,random,cairosvg,collections
random.seed(1)
OUT='out/院落细化/Y1_'
# 单位 m; x东 y北; 原点=院门中心; z=标高(±0=园地面)
cols=[('Z1',x,y) for x in(-4.7,-1.7,1.7,4.7) for y in(16,17,21)]+[('Z3',x,y) for x in(4,7,10) for y in(27,31)]
gal=[(1.9,.4),(1.9,5),(4.4,5),(4.4,11),(2.6,11),(2.6,15.7)]
from shapely.geometry import LineString,Point
line=LineString(gal); deck=line.buffer(.75,cap_style='flat',join_style='mitre')
ring=list(line.buffer(.66,cap_style='flat',join_style='mitre').exterior.coords)
for (a,b),(c,d) in zip(ring,ring[1:]):
    n=max(1,math.ceil(math.dist((a,b),(c,d))/2.4))
    for k in range(n+1):
        p=('Z2',round(a+(c-a)*k/n,2),round(b+(d-b)*k/n,2))
        if all(math.dist(p[1:],q[1:])>.5 for q in cols): cols.append(p)
ctype={'Z1':('正房柱',.24,2.9),'Z2':('廊柱',.18,2.5),'Z3':('退步柱',.2,2.6)}
# 墙: (x1,y1,x2,y2,厚,高)
walls=[(-12,.2,12,.2,.4,2.8),(-12,31.8,20,31.8,.4,2.8),(-11.8,0,-11.8,32,.4,2.8),(19.8,0,19.8,32,.4,2.8),(11.8,0,11.8,32,.4,2.8),(12,.2,20,.2,.4,2.8),
 (-4.7,17,4.7,17,.24,2.9),(-4.7,21,4.7,21,.24,2.9),(-4.7,17,-4.7,21,.24,2.9),(4.7,17,4.7,21,.24,2.9),(-1.7,17,-1.7,21,.1,2.9),(1.7,17,1.7,21,.1,2.9),
 (4,27,10,27,.24,2.6),(4,31,10,31,.24,2.6),(4,27,4,31,.24,2.6),(7,27,7,31,.24,2.6),(10,27,10,31,.24,2.6)]+[(14,y,18,y,.2,2.5) for y in(3,6.4,9.8,13.2,16.6,20)]+[(14,3,14,20,.24,2.5),(18,3,18,20,.24,2.5)]
# 门窗: (号,名,中心x,中心y,宽,高,底标高,沿x?)
op=[('M1','院门 双扇板门',0,.2,1.6,2.4,0,1),('M2','明间隔扇门 四扇',0,17,2.8,2.5,.45,1),('C1','月洞窗 直径1.5',-3.2,17,1.5,1.5,1.3,1),('C2','碧纱支摘窗',3.2,17,1.8,1.4,1.35,1),
 ('M3','碧纱橱门',-1.7,18.6,.9,2.3,.45,0),('M3','碧纱橱门',1.7,18.6,.9,2.3,.45,0),('M4','后门',3.2,21,1.0,2.3,.45,1),('C3','后窗',-3.2,21,1.5,1.2,1.4,1),('C3','后窗',0,21,1.5,1.2,1.4,1),
 ('M5','退步单扇门',5.5,27,.9,2.2,.3,1),('M5','退步单扇门',8.5,27,.9,2.2,.3,1),('M6','跨院门',11.8,13.7,1.2,2.3,0,0)]+[('M7','下房单扇门',14,y,.9,2.2,.15,0) for y in(4.7,8.1,11.5,14.9,18.3)]
# 地面: (名,x0,y0,x1,y1,z,色)
floor=[('正房台基',-5.2,15.7,5.2,21.6,.45,'#d8d3c5'),('退步台基',3.7,26.5,10.3,31.4,.30,'#d8d3c5'),('下房台基',13.5,2.8,18.4,20.2,.15,'#d8d3c5'),
 ('后院青砖',-3.5,21.6,11.6,26.5,0,'#e6dfcf'),('东侧通道',5.6,15,11.6,21.6,0,'#e6dfcf'),('跨院青砖',12,.4,13.5,31.6,0,'#e6dfcf')]
steps=[('正阶 3级',-1.7,14.8,1.7,15.7),('廊端 2级',1.9,15.1,3.3,15.7),('后阶 3级',2.5,21.6,3.9,22.5),('退步阶 2级',5,25.9,9,26.5)]
path=[(0,.4),(-.8,4),(-.3,8),(-1,12),(0,14.8)]
water=[(-9,32),(-9,29),(-5.8,22),(-5.8,13),(-11.8,9)]
rail=[(-2,2),(-2.6,5),(-2.1,9),(-2.8,13.5)]
def seg(p,a,b):
    ax,ay=a;bx,by=b;dx,dy=bx-ax,by-ay;t=max(0,min(1,((p[0]-ax)*dx+(p[1]-ay)*dy)/(dx*dx+dy*dy)));return math.dist(p,(ax+t*dx,ay+t*dy))
bamboo=[]
for x0,x1 in((-11.3,-3.2),(5.7,11.3)):
    y=1.0
    while y<14.5:
        x=x0
        while x<x1:
            p=(round(x+random.uniform(-.25,.25),2),round(y+random.uniform(-.25,.25),2))
            if not(-6.6<p[0]<-5 and 13.3<p[1]<14.7) and min(seg(p,a,b) for a,b in zip(water,water[1:]))>.45 and not(5<p[1]<11 and p[0]<6 and p[0]>0): bamboo.append(p)
            x+=.75
        y+=.75
trees=[('梨树',-8.5,25,2.0),('梨树',-9.8,22,1.5),('芭蕉',-2.2,28.5,1.3),('芭蕉',.6,29.6,1.1)]
bridges=[('石板小桥',-6.4,23.2,1.6,.9),('石板小桥',-5.8,14.0,1.2,.9)]
data=dict(说明='x东 y北 z标高, 米; three.js 取 (x, z, -y)',视高=1.6,columns=[dict(type=t,x=x,y=y,d=ctype[t][1],h=ctype[t][2]) for t,x,y in cols],walls=walls,
 openings=[dict(id=i,name=n,x=x,y=y,w=w,h=h,sill=z,axis='x' if a else 'y') for i,n,x,y,w,h,z,a in op],floors=floor,gallery=dict(z=.15,outline=[[round(a,2),round(b,2)] for a,b in deck.exterior.coords]),steps=steps,path=path,water=dict(width=.32,depth=.25,line=water),rail=rail,bamboo=bamboo,trees=trees,bridges=bridges)
json.dump(data,open(OUT+'潇湘馆_数据.json','w'),ensure_ascii=False,separators=(',',':'))
S=34; X=lambda x:60+(x+12)*S; Y=lambda y:110+(32-y)*S
def R(x0,y0,x1,y1,f='none',s='#333',w=1,d=''): return f'<rect x="{X(x0):.1f}" y="{Y(y1):.1f}" width="{(x1-x0)*S:.1f}" height="{(y1-y0)*S:.1f}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-dasharray="{d}"/>'
def P(p,s,w,d='',f='none'): return f'<path d="M{" L".join(f"{X(a):.1f},{Y(b):.1f}" for a,b in p)}" fill="{f}" stroke="{s}" stroke-width="{w}" stroke-dasharray="{d}"/>'
def T(x,y,t,z=13,c='#222',a='middle'): return f'<text x="{X(x):.1f}" y="{Y(y):.1f}" font-size="{z}" fill="{c}" text-anchor="{a}">{t}</text>'
def Cir(x,y,r,f,s='#333'): return f'<circle cx="{X(x):.1f}" cy="{Y(y):.1f}" r="{r*S:.1f}" fill="{f}" stroke="{s}" stroke-width=".8"/>'
def dim(a,b,at,vert=False):
    p=lambda v:(at,v) if vert else (v,at)
    o=P([p(a),p(b)],'#a33',1)
    for v in(a,b):
        x,y=p(v); o+=P([(x-.12,y-.12),(x+.12,y+.12)],'#a33',1.5)
    x,y=p((a+b)/2); return o+T(x-(.15 if vert else 0),y+(0 if vert else .15),f'{b-a:.2f}',11,'#a33','end' if vert else 'middle')
def sheet(name,title,body,side):
    o=f'<rect width="1600" height="1260" fill="#fff"/><text x="40" y="44" font-size="24">{title}</text><text x="40" y="68" font-size="13" fill="#555">单位 m · 上北 · 原点在院门中心 · 尺寸与位置除注明“原文”外均为设计补充</text>'+body
    for i,l in enumerate(side):
        o+=f'<text x="1180" y="{120+i*23}" font-size="{16 if l.startswith("【") else 13}">{l}</text>'
    o+=f'<path d="M60,1235 h{5*S}" stroke="#222" stroke-width="3"/><text x="{60+2.5*S}" y="1228" font-size="12" text-anchor="middle">5 m</text>'
    s=f'<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1260" viewBox="0 0 1600 1260" font-family="Noto Sans CJK SC,Microsoft YaHei,PingFang SC,sans-serif">{o}</svg>'
    open(OUT+name,'w').write(s); cairosvg.svg2png(bytestring=s.encode(),write_to=name[:-4]+'.png')
def base():
    o=R(-12,0,20,32,'#f6f2e8','none')
    for n,a,b,c,d,z,f in floor: o+=R(a,b,c,d,f,'#8f8674')
    o+=P(list(deck.exterior.coords),'none',0,f='#ead3ad')
    for n,a,b,c,d in steps:
        o+=R(a,b,c,d,'#cbc5b4')
        for k in range(1,int(n[-2])): yy=b+(d-b)*k/int(n[-2]); o+=P([(a,yy),(c,yy)],'#555',.8)
    o+=P(path,'#cfc6b0',1.1*S)+P(water,'#6fb4d6',.32*S)
    for n,x,y,w,d in bridges: o+=R(x-w/2,y-d/2,x+w/2,y+d/2,'#b9b2a0')
    for x1,y1,x2,y2,t,h in walls: o+=P([(x1,y1),(x2,y2)],'#4d4d4d',max(t*S,3))
    return o
def openings(label=True):
    o=''
    for i,n,x,y,w,h,z,a in op:
        dx,dy=(w/2,.14) if a else (.22 if x in(11.8,) else .14,w/2)
        o+=R(x-dx,y-dy,x+dx,y+dy,'#fff','#1f6f8b' if i[0]=='C' else '#a5472a',1.5)
        if label: o+=T(x+(0 if a else -.55),y-(.55 if a else .1),i,11,'#1f4f6f')
    return o
# 图1 定位
b=base()+openings()
for x,c in zip((-4.7,-1.7,1.7,4.7),'1234'): b+=P([(x,14.2),(x,23)],'#a33',.6,'8 3 2 3')+Cir(x,23.35,.3,'#fff','#a33')+T(x,23.2,c,12,'#a33')
for y,c in((16,'A'),(17,'B'),(21,'C')): b+=P([(-6.9,y),(5.6,y)],'#a33',.6,'8 3 2 3')+Cir(-7.2,y,.28,'#fff','#a33')+T(-7.2,y-.13,c,12,'#a33')
for t,x,y in cols: b+=Cir(x,y,ctype[t][1]/2+.03,'#7d3b28')
for a,c in((-4.7,-1.7),(-1.7,1.7),(1.7,4.7)): b+=dim(a,c,24.1)
b+=dim(-4.7,4.7,24.9)+dim(16,17,6.1,True)+dim(17,21,6.1,True)+dim(4,7,31.2+1.1-1.0)+dim(7,10,31.3)+dim(-12,20,-.9)+dim(0,32,-12.7,True)+dim(0,16,-8,True)+dim(21,27,-8,True)+dim(-12,-4.7,13)+dim(4.7,11.8,13)+dim(27,31,3,True)+dim(-12,4,31)+dim(.2,5,.4,True)+dim(5,11,6,True)
for t,x,y in(('明间',0,19),('暗间·暖阁(原文)',-3.2,19.8),('暗间',3.2,19.8),('退步',5.5,29),('退步',8.5,29),('游廊',4.4,8),('跨院',12.8,24)): b+=T(x,y,t,12)
for k,y in enumerate((4.7,8.1,11.5,14.9,18.3)): b+=T(16,y,['下房','下房','下房','茶房','杂物'][k],12)
cnt=collections.Counter(t for t,*_ in cols); oc=collections.Counter(o[0] for o in op); info={o[0]:o for o in op}
side=['【柱】(直径 / 高 / 数量)']+[f'{t} {ctype[t][0]}  φ{ctype[t][1]} / {ctype[t][2]} / {cnt[t]}' for t in ctype]+['','【门窗】(宽×高 / 底标高 / 数量)']+[f'{i} {info[i][1]}  {info[i][4]}×{info[i][5]} / +{info[i][6]:.2f} / {oc[i]}' for i in sorted(oc)]+['','【墙厚与高】','院墙 0.40 / 2.80，粉墙瓦顶','正房墙 0.24；碧纱橱隔断 0.10','','【开间与进深】','正房 3.00 + 3.40 + 3.00 = 9.40','前廊 1.00，室内 4.00','游廊柱中距宽 1.32，净宽约 1.14','沿廊柱距不大于 2.4','门窗均按图示居中定位','','【原文要求】','粉垣、匾“潇湘馆”、千百竿翠竹','曲折游廊、石子甬路、一明两暗','月洞窗、碧纱窗、暖阁、曲栏','后院梨花芭蕉、两间退步','引泉沟宽约尺许，绕屋到前院']
sheet('潇湘馆_01_定位平面.svg','潇湘馆 细化平面 01 · 定位（轴线、柱、墙、门窗）',b,side)
# 图2 场地
b=base()+openings(False)+P(rail,'#7d3b28',4)+P(rail,'#fff',1,'2 8')
for x,y in bamboo: b+=Cir(x,y,.1,'#7fae6c','#47753a')
for n,x,y,r in trees: b+=Cir(x,y,r,'#cfe6bd" fill-opacity=".75','#47753a')+Cir(x,y,.18,'#6b4a2f')+T(x,y-.55,n,12)
for t,x,y in cols: b+=Cir(x,y,ctype[t][1]/2+.02,'#7d3b28')
b+=Cir(-3.4,16.35,.2,'#e7c04a')+T(-3.4,15.0,'鹦鹉架',11)
walk=[(0,-.6),(0,.4),(-.8,4),(-.3,8),(-1,12),(0,14.8),(0,16.4),(0,18.5),(3.2,18.8),(3.2,22.5),(6,24.5),(5.5,27.5)]
b+=P(walk,'#d2432f',2.5,'9 6')+P([(1.9,.6),(1.9,5),(4.4,5),(4.4,11),(2.6,11),(2.6,16.4),(0,16.4)],'#d2432f',2.5,'9 6')+P([(6,24.5),(8,18),(11.2,13.7),(13,13.7)],'#d2432f',2.5,'9 6')
for t,x,y in(('+0.45',-3.2,18),('+0.45',0,16.15),('+0.30',9.2,30),('+0.15',17.2,6),('±0.00',8,23.5),('±0.00',1,2.5),('+0.15',4.4,9),('-0.25 水底',-7.8,12),('翠竹',-8.5,7),('翠竹',8.5,7),('曲栏 高0.9',-4,10.5),('石子甬路',-.9,6.5)): b+=T(x,y,t,12,'#111')
side=['【标高】','园地面 ±0.00；室内与正房台基 +0.45','退步 +0.30；游廊、下房 +0.15','踏步 每级高 0.15、宽 0.30','游廊到正房经 2 级上台基','门槛高不超过 0.15','','【第一人称通行】','视高 1.6；可跨高差不超过 0.20','红虚线：主要漫游路线','角色半径建议 0.30','不可进入：水沟、竹丛、树干、墙、柱','过水只走两处石板小桥','','【植物与水】',f'竹 {len(bamboo)} 竿位（用实例化渲染）','梨树 2、芭蕉 2 丛','水沟宽 0.32、深 0.25','后墙进水，西墙出水，留过水洞','','【铺装】','甬路：卵石，宽 1.1，缝生苍苔','后院、通道、跨院：青砖','台基：青石边，方砖面','游廊：方砖']
sheet('潇湘馆_02_场地与通行.svg','潇湘馆 细化平面 02 · 场地、标高与通行',b,side)
