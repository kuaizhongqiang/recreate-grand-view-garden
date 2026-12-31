exec(open('place.py').read().split("best=None")[0])
C=json.load(open('pos.json'))
K=2.0; X=lambda x:40+(x+75)*K; Y=lambda y:100+(515-y)*K
def P(p,st,w=1,f='none',d=''): return f'<path d="M{" L".join(f"{X(a):.1f},{Y(b):.1f}" for a,b in p)}" fill="{f}" stroke="{st}" stroke-width="{w}" stroke-dasharray="{d}"/>'
def R(x0,y0,x1,y1,f,st='#666',w=.8,d=''): return P([(x0,y0),(x1,y0),(x1,y1),(x0,y1),(x0,y0)],st,w,f,d)
def T(x,y,t,z=13,c='#111'): 
    a=f'x="{X(x):.0f}" y="{Y(y):.0f}" font-size="{z}" text-anchor="middle"'
    return f'<text {a} fill="#fff" stroke="#fff" stroke-width="3">{t}</text><text {a} fill="{c}">{t}</text>'
o=['<rect width="1120" height="1280" fill="#fff"/>',P([(-70,-60),(220,-60),(220,-4),(52,-4),(52,250),(-6,250),(-6,464),(262,464),(262,512),(-70,512),(-70,-60)],'#a85a4a',1,'#eccabf'),P([(236,-60),(440,-60),(440,-4),(236,-4),(236,-60)],'#4f6f96',1,'#c6d5e8'),
P([(262,493),(445,493)],'#cfcac0',18),P([(60,0),(420,0),(420,455),(0,455),(0,255),(60,255),(60,0)],'#555',4,'#f6f3e9')]
for x,y,rx,ry,t in s['hills']:
    o.append(f'<ellipse cx="{X(x)}" cy="{Y(y)}" rx="{rx*K}" ry="{ry*K}" fill="#d9d3c4" opacity=".6"/>'); o.append(T(x,y,t,11,'#6e6450'))
ridge=[(330,366),(318,330),(306,280),(302,240),(314,240),(326,285),(348,330),(370,362),(330,366)]
o.append(P(ridge,'none',0,'#d9d3c4')); o.append(T(340,300,'大主山支脉',11,'#6e6450'))
for w in s['water']: o.append(P(w,'#8cc3dc',8))
NM={'Y1':'潇湘馆','Y2':'怡红院','Y3':'蘅芜苑','Y4':'稻香村','Y5':'秋爽斋','Y6':'缀锦楼','Y7':'暖香坞','Y8':'栊翠庵','Y10':'藕香榭','Y11':'芦雪广','JY':'嘉荫堂','TB':'凸碧山庄','Y13':'凹晶溪馆','Y14':'红香圃','Y15':'沁芳亭','Y16':'滴翠亭','Y17':'园门区','Y18':'后门厨房'}
files={f.split('/')[-1].split('_')[0]:f for f in glob.glob('out/院落细化/*.json')}
for k in SIZE:
    J=json.load(open(files['Y12' if k in('JY','TB') else k])); c=core[k]
    dx,dy=C[k][0]-(c[0]+c[2])/2, C[k][1]-(c[1]+c[3])/2
    o.append(R(C[k][0]-SIZE[k][0]/2,C[k][1]-SIZE[k][1]/2,C[k][0]+SIZE[k][0]/2,C[k][1]+SIZE[k][1]/2,'none' if k in WET else '#efe3c6','#a08860',.8,'4 3'))
    inside=lambda x,y: c[0]-.6<=x<=c[2]+.6 and c[1]-.6<=y<=c[3]+.6
    for p in J.get('platforms',[]):
        a,b,e,f=p['rect']
        if inside((a+e)/2,(b+f)/2): o.append(R(a+dx,b+dy,e+dx,f+dy,'#cfa86e','#5a3b1c'))
    for n,a,b,e,f,z,_ in J.get('floors',[]):
        if '台基' in n: o.append(R(a+dx,b+dy,e+dx,f+dy,'#cfa86e','#5a3b1c'))
    for n,x,y,w,d in J.get('bridges',[]):
        if k in WET or k=='Y16': o.append(R(x-w/2+dx,y-d/2+dy,x+w/2+dx,y+d/2+dy,'#b9b2a0'))
    for w in J['walls']:
        a,b,h=(w['a'],w['b'],w.get('kind','墙')) if isinstance(w,dict) else ((w[0],w[1]),(w[2],w[3]),'墙')
        if inside(*a) and inside(*b): o.append(P([(a[0]+dx,a[1]+dy),(b[0]+dx,b[1]+dy)],'#3f7a32' if h!='墙' else '#3a3a3a',1.6))
for k in SIZE:
    x,y=C[k][0],C[k][1]+SIZE[k][1]/2+2
    if k=='Y17': y=C[k][1]+17
    if k=='Y11': x,y=C[k][0]-28,C[k][1]-2
    if k=='Y8': y=C[k][1]-SIZE[k][1]/2-8
    o.append(T(x,y,NM[k],14))
J=json.load(open(files['Y9'])); dx,dy=hx,hy-35
o.append(R(hx-hw/2,hy-hd/2,hx+hw/2,hy+hd/2,'#efe3c6','#a08860',.8,'4 3'))
for p in J['platforms']:
    a,b,e,f=p['rect']; o.append(R(a+dx,b+dy,e+dx,f+dy,'#d9a45a','#5a3b1c'))
for w in J['walls']: o.append(P([(w['a'][0]+dx,w['a'][1]+dy),(w['b'][0]+dx,w['b'][1]+dy)],'#8a2f22',1.8))
o.append(T(hx,hy+hd/2+2,'省亲正殿区',15))
for k,(x,y) in s['P'].items():
    if k in('蜂腰板桥','蜂腰桥门','花冢','沁芳闸','出水闸','花溆','翠烟桥'):
        o.append(f'<circle cx="{X(x)}" cy="{Y(y)}" r="5" fill="#1f5f7a"/>'); o.append(T(x,y-8,k,11,'#123f55'))
o+=[T(-35,120,'荣国府',22,'#7a2f22'),T(330,-35,'宁国府',22,'#27476e'),T(350,490,'后街',12),R(200,472,256,512,'#d98c78','#7a2f22'),T(228,488,'梨香院',14),T(240,-20,'正门(南)',12,'#a33')]
for x,y,t in((4,410,'西北角门'),(402,290,'东角门'),(398,55,'东南小角门'),(400,462,'进水口'),(440,310,'薛姨妈新居(待定)')): o.append(T(x,y,t,11,'#a33'))
for x,y,t in((350,170,'榆荫堂'),(225,207,'舡坞'),(65,330,'玉皇庙·达摩庵')):
    o+=[R(x-13,y-8,x+13,y+8,'#fff','#7a5a3a',1,'5 4'),T(x,y-2,t,10),T(x,y-16,'(待定)',9,'#666')]
o+=['<text x="40" y="40" font-size="26">大观园总平面 v0.5 定稿（乙案）</text>','<text x="40" y="66" font-size="14" fill="#555">单位 m · 上北 · 虚线框为院落本体占地 · 道路与园林下一轮 · 水系沿用乙案</text>',f'<path d="M{X(330)},1250 h{100*K}" stroke="#222" stroke-width="3"/><text x="{X(380)}" y="1243" text-anchor="middle" font-size="12">100 m</text>']
sv=f'<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="1280" viewBox="0 0 1120 1280" font-family="Noto Sans CJK SC,Microsoft YaHei,PingFang SC,sans-serif">{"".join(o)}</svg>'
open('out/大观园总平面_v0.5_乙案实摆.svg','w').write(sv); cairosvg.svg2png(bytestring=sv.encode(),write_to='v05.png')

pl={}
for k in SIZE:
    c=core[k]; pl[k]=dict(name=NM[k],yard_file='Y12' if k in('JY','TB') else k,center=C[k],size=SIZE[k],local_core=c,offset=[C[k][0]-(c[0]+c[2])/2,C[k][1]-(c[1]+c[3])/2])
pl['Y9']=dict(name='省亲正殿区',yard_file='Y9',center=[hx,hy],size=[64,82],local_core=[-32,-6,32,76],offset=[hx,hy-35])
json.dump(dict(说明='全园坐标: 米, x东 y北, 原点外框西南角。院内 local + offset = 全园坐标; 只装配 local_core 范围内的内容, 范围外的地面水面由全园地形替换',
 boundary=[[60,0],[420,0],[420,455],[0,455],[0,255],[60,255]],placements=pl,water=s['water'],nodes=s['P'],hills=[dict(x=a,y=b,rx=c,ry=d,name=e) for a,b,c,d,e in s['hills']]),
 open('out/总平面_数据.json','w'),ensure_ascii=False,indent=1)
