import json,glob,math,cairosvg
from shapely.geometry import box,Polygon,Point,LineString
from shapely.ops import unary_union as U
D='out/院落细化/'
# 材质: 名, 底色, 纹理, 可走
M={'path':('卵石甬路','#cdbf9f','peb',1),'brick':('青砖墁地','#c9c6bd','brk',1),'apron':('散水(青砖立砌)','#b4b0a6','brk',1),'flower':('花街铺地(卵石拼花)','#d9c49a','hua',1),
'soil':('素土夯实','#dcc49c','soil',1),'moss':('苔地','#9fb377','dot',0),'grass':('沿阶草地被','#a9c98a','grs',0),'herb':('异草藤萝地被','#8fbfa0','grs',0),
'bed':('花台/花圃(砖石边高0.3)','#e3b9b0','dot',0),'veg':('菜畦','#c6d37a','row',0),'gravel':('碎石山脚带','#cfcabc','peb',0),'meadow':('野花草地','#c9d99a','dot',0),'xiang':('香草丛(蘅芜杜若,高0.5)','#5f9f86','grs',0)}
PAT={'peb':'<circle cx="3" cy="3" r="1.8" fill="none" stroke="#00000040"/><circle cx="8" cy="8" r="1.4" fill="none" stroke="#00000040"/>','brk':'<path d="M0 0H12M0 6H12M3 0V6M9 6V12" stroke="#00000030" fill="none"/>',
'hua':'<path d="M6 0L12 6L6 12L0 6Z" stroke="#7a5a2a80" fill="none"/>','soil':'<circle cx="4" cy="5" r=".7" fill="#00000030"/>','dot':'<circle cx="3" cy="3" r="1.2" fill="#2f5a2050"/><circle cx="9" cy="8" r="1" fill="#2f5a2050"/>',
'grs':'<path d="M2 8L3 3M3 8L5 4M8 11L9 6M9 11L11 7" stroke="#2f5a2070"/>','row':'<path d="M0 3H12M0 9H12" stroke="#5a6b1a70" stroke-width="2"/>'}
def cfg(code):
    R=lambda t,*r,n='':(t,box(*r),n)
    ring=lambda x0,y0,x1,y1,w:box(x0,y0,x1,y1).difference(box(x0+w,y0+w,x1-w,y1-w))
    C={}
    C['Y1']=dict(base='moss',why='原文：土地下苍苔布满，中间石子漫的路（第40回）',lines=[('path',[(0,.4),(-.8,4),(-.3,8),(-1,12),(0,14.8)],1.1),('brick',[(6,24.5),(8,18),(11.2,13.7),(13,13.7)],1.2),('brick',[(3.2,22.5),(6,24.5),(5.5,26.2)],1.2),('brick',[(12.8,.6),(12.8,31)],1.2)],
      zones=[R('soil',12,.4,19.8,31.6),('grass',ring(-11.8,.2,11.8,31.8,.8),'墙根书带草'),R('flower',5.5,22.5,10.5,25.8,n='石桌坐处')],
      obj=[('石桌石凳',8.6,23.6,.9),('水缸',10.6,29.5,.45),('晾衣竿',18.8,24,.3),('柴垛',19,28,.7),('太湖石',-2.8,23.4,.6)])
    C['Y2']=dict(base='grass',why='原文：石子甬路（第41回）；西府海棠、芭蕉、松鹤（第17回）',lines=[('path',[(0,.4),(0,7)],1.8),('path',[(-8.8,24),(-8.6,30),(-8.6,36),(-1,44)],1.0),('path',[(8.8,24),(8.6,30),(8.6,36),(1,44)],1.0),('path',[(-13,16),(13,16)],1.4),('path',[(0,13),(0,21.5)],1.8),('brick',[(20,12),(21.5,12),(22,8),(22,30)],1.2)],
      zones=[R('brick',-7,18,7,21.5,n='阶前砖地'),R('soil',17,.4,28.8,33.8),R('bed',-16.4,26,-13.6,42,n='西墙花台'),R('bed',13.6,26,16.4,42,n='东墙花台'),R('moss',-12.8,25,-9.2,36,n='桃荫苔地'),R('moss',9.2,25,12.8,36,n='石榴苔地'),R('bed',5,2.4,12,4.5),R('bed',-12,2.4,-5,4.5),R('bed',5,6,12,12.5,n='海棠花台'),R('moss',-13,14.8,-6,21,n='松鹤苔地'),R('meadow',-21,-9,29,0,n='门外柳下草地'),R('gravel',-17,45.2,17,46,n='溪岸'),R('gravel',-17,48,17,48.8),('path',box(-2,-9,2,0),'门外路'),R('flower',-4,33.8,4,37,n='后院花街')],
      obj=[('鱼缸',-4,20.3,.55),('鱼缸',4,20.3,.55),('碧桃',-11,28,1.4),('碧桃',-11,33,1.4),('石榴',11,28,1.3),('石榴',11,33,1.3),('太湖石',-13.5,43.2,.6),('太湖石',12,43.2,.7),('石凳',11,14,.4),('水缸',19,30,.5),('水缸',19,32,.5),('茶炉',21.4,3,.4)])
    C['Y3']=dict(base='herb',why='原文：一株花木也无，只见异草，萦砌盘阶；大山石四面群绕石块（第17回）',lines=[],
      zones=[('gravel',Polygon([(-6,8),(-2,6.5),(5,7),(6,11),(2,13),(-5,12.5)]).buffer(1.2),'绕山石块'),R('brick',-6,17,6,23.5,n='卷棚前砖地'),R('soil',22.7,.2,33,26.8),R('xiang',-14,24,-10,34),R('xiang',-13,1.5,-12.8,20),R('xiang',14,2,20,9),R('xiang',13,25,20,34),R('xiang',-8,40,-4,46),R('xiang',3,41,8,47),R('xiang',14,12,20,16),R('gravel',-8,37.5,8,40,n='清厦后石子滩'),R('gravel',-18,-2,-15.7,51,n='临水石岸'),('gravel',Polygon([(10,50),(11,43),(16,39),(23,41),(23,51),(18,51)]).buffer(1.5),'支脉碎石')],
      obj=[('水缸',24,23,.5),('水缸',24,2,.5),('置石',-13.5,37,1.0),('置石',-10,29,.8),('置石',11,28,1.1),('置石',14,35,.9),('置石',17,6,1.0),('置石',-13.5,9,.7),('藤架',-10,44,1.6),('藤架',6,39,1.3),('置石',19,22,.8)])
    C['Y4']=dict(base='meadow',why='原文：黄泥墙、杏花、分畦菜花、土井（第17回）；田庄做法不用砖石墁地',lines=[('soil',[(17,-4),(19.8,-5.8)],1.2)],
      zones=[R('soil',-6,11.2,6,13.2,n='堂前晒场'),R('veg',-15,17.5,-7,22,n='后院菜畦'),R('veg',2.5,22,9,28.5),R('veg',-6,22,-2,28.5),R('soil',9.5,14.5,16,27),R('veg',-15,-6.3,-4,-1,n='篱内菜畦'),R('veg',4,-6.3,14,-1)],
      obj=[('石磨',5.6,12.2,.6),('柴垛',-14.6,28.5,.9),('水缸',8.5,16,.45),('鸡食槽',-9,23.8,.35),('酒幌竿',3.5,-3,.2),('石碣',-4,-9.5,.5),('辘轳架',21,-7,.5)])
    C['Y5']=dict(base='grass',why='原文只写梧桐、芭蕉与晓翠堂摆饭；铺地、花台、陈设均为设计补充',lines=[('brick',[(0,.3),(0,15.5)],2.0),('brick',[(0,23),(0,26)],1.6),('path',[(0,26),(0,34)],1.4),('path',[(-6,34.5),(-12,32),(-12.5,23),(-7,19),(-4,15)],1.0),('path',[(6,34.5),(12,32),(12.5,24),(7,19),(4,15)],1.0),('brick',[(16,4),(16,25)],1.2)],
      zones=[R('brick',-8,7.5,3,15.5,n='院心方砖(阔朗)'),R('brick',3,13,8,15.5),R('moss',-14.4,25,14.4,33,n='梧桐下苔地'),R('bed',-6.5,28,-2,32,n='玉簪花圃'),R('bed',2,28,6.5,32,n='桂下花圃'),R('brick',-14.6,3.8,-3.8,5.5,n='临水平台'),R('gravel',-15,3.8,-3.8,4.2),R('soil',15.2,.2,23.8,25.8),R('flower',-6,32,6,37.5,n='梧桐下花街坐处'),
             R('bed',-14.2,15,-9,22,n='西花台 秋菊'),R('bed',9,17,14.2,22,n='东花台 秋海棠'),R('bed',-13,37.8,13,39.4,n='北墙花台'),R('moss',3,3,13,13,n='蕉下苔地'),R('moss',-14.2,24,-8,30,n='芭蕉丛'),R('bed',2,.6,13,2.4,n='南墙花台')],
      obj=[('太湖石',5,11,.9),('鱼缸',-3,14.85,.55),('鱼缸',3,14.85,.55),('石桌石凳',3.2,34.8,1.0),('盆景架',-5.9,21,.45),('盆景架',5.9,21,.45),('芭蕉',-10.2,26.6,1.2),('芭蕉',-14,29.8,.9),('芭蕉',10,27,1.1),('芭蕉',5.5,6,1.2),('芭蕉',10,9,1.3),('水缸',21.8,23.5,.5),('石榴',-9.6,23.6,1.1),('石榴',10.6,17.6,1.0),('桂花',11,36,1.4),('桂花',-11,36,1.4),('太湖石',-12.9,13.8,.8),('太湖石',12.6,19.5,.8),('石笋',-13.9,38.6,.5),('秋菊盆花',-2.6,23.8,.35),('秋菊盆花',2.6,23.8,.35)])
    return C[code]
def polys(g): return [p for p in getattr(g,'geoms',[g]) if p.geom_type=='Polygon' and p.area>.05]
def run(code,name,lot):
    f=f'{D}{code}_{name}_数据.json'; J=json.load(open(f)); c=cfg(code)
    if code=='Y1':
        plats=[(a,b,cc,d,z,n) for n,a,b,cc,d,z,_ in J['floors'] if '台基' in n]
        steps=[(a,b,cc,d) for n,a,b,cc,d in J['steps']]; gals=[Polygon(J['gallery']['outline'])]
        walls=[((w[0],w[1]),(w[2],w[3]),w[4]) for w in J['walls']]; water=[LineString(J['water']['line']).buffer(.16)]
        rocks=[]; beds=[]; routes=[[(0,-.6),(0,.4),(-.8,4),(-.3,8),(-1,12),(0,14.8),(0,16.4),(0,18.5),(3.2,18.8),(3.2,22.5),(6,24.5),(5.5,27.5)],[(1.9,.6),(1.9,5),(4.4,5),(4.4,11),(2.6,11),(2.6,16.4),(0,16.4)],[(6,24.5),(8,18),(11.2,13.7),(13,13.7)]]
    else:
        plats=[(*p['rect'],p['z'],p['name']) for p in J['platforms']]; steps=[s['rect'] for s in J['steps']]; gals=[Polygon(g) for g in J['gallery']]
        walls=[(w['a'],w['b'],w['t']) for w in J['walls']]; hedges=[(w['a'],w['b']) for w in J['walls'] if w['kind']!='墙']; water=[Polygon(w) for w in J['water']]; rocks=[(r['name'],Polygon(r['outline'])) for r in J['rocks']]
        beds=[(p['name'],box(*p['rect'])) for p in J['plant_areas']]; routes=J['routes']
    br=[box(x-w/2,y-d/2,x+w/2,y+d/2) for n,x,y,w,d in J['bridges']]
    L=box(*lot); built=U([box(*p[:4]) for p in plats]+[box(*s) for s in steps]+gals)
    solid=U([built]+[LineString([a,b]).buffer(t/2,cap_style='flat') for a,b,t in walls]+water+[p for n,p in rocks]+br)
    taken=solid; ground=[]
    def claim(t,g,n=''):
        nonlocal taken
        g=g.intersection(L).difference(taken)
        if polys(g): ground.append((t,U(polys(g)),n)); taken=U([taken,g])
    # 优先级: 散水 > 甬路与漫游路线 > 原有花木区 > 分区 > 底层
    claim('apron',U([box(*p[:4]).buffer(.5,join_style='mitre') for p in plats]),'台基散水0.5')
    for t,pts,w in c['lines']: claim(t,LineString(pts).buffer(w/2,cap_style='square',join_style='mitre'))
    rt='soil' if code=='Y4' else ('brick' if code in('Y3',) else 'path')
    if code!='Y1': claim(rt,U([LineString(r).buffer(.6,join_style='mitre') for r in routes]))
    for n,p in beds:
        claim('moss' if '芭蕉' in n else 'veg' if '菜' in n else 'herb' if code=='Y3' else 'soil' if '栏' in n else 'bed',p,n)
    for t,g,n in c['zones']: claim(t,g,n)
    claim(c['base'],L,'底层')
    area={}
    for t,g,n in ground: area[t]=area.get(t,0)+g.area
    free=L.difference(solid).area; cover=sum(area.values())/free
    # 检查
    walk=U([g for t,g,n in ground if M[t][3]]+[built]+br+[box(o['x']-o['w']/2,o['y']-.4,o['x']+o['w']/2,o['y']+.4) if o['axis']=='x' else box(o['x']-.4,o['y']-o['w']/2,o['x']+.4,o['y']+o['w']/2) for o in J['openings']]).buffer(.05)
    off=sum(LineString(r).intersection(L).difference(walk).length for r in routes)
    bad=[(n,x,y) for n,x,y,r in c['obj'] if any(LineString(q).distance(Point(x,y))<r+.25 for q in routes) or Point(x,y).buffer(r).intersection(U([built]+water)).area>.1]
    onpath=[(n,x,y) for n,x,y,r in c['obj'] if any(LineString(p).distance(Point(x,y))<r+w/2-.05 for t,p,w in c['lines'])]
    print(name,'压甬路',onpath)
    print(name,'覆盖',f'{cover:.3f}','路线离开可走面',round(off,2),'陈设冲突',bad)
    # 写数据
    ring=lambda r:[[round(a,2),round(b,2)] for a,b in r.coords]
    J['ground']=[dict(type=M[t][0],zone=n,walkable=bool(M[t][3]),polygons=[dict(outline=ring(p.exterior),holes=[ring(h) for h in p.interiors]) for p in polys(g)]) for t,g,n in ground]
    J['furniture']=[dict(name=n,x=x,y=y,r=r) for n,x,y,r in c['obj']]
    json.dump(J,open(f,'w'),ensure_ascii=False,separators=(',',':'))
    x0,y0,x1,y1=lot; k=min(1080/(x1-x0),1080/(y1-y0)); X=lambda x:50+(x-x0)*k; Y=lambda y:100+(y1-y)*k
    path=lambda cs:'M'+' L'.join(f'{X(a):.1f},{Y(b):.1f}' for a,b in cs)
    def G(g,fill,st='none'):
        return ''.join(f'<path d="{path(p.exterior.coords)} Z {" ".join(path(h.coords)+" Z" for h in p.interiors)}" fill="{fill}" fill-rule="evenodd" stroke="{st}" stroke-width=".8"/>' for p in polys(g))
    T=lambda x,y,t,z=11,a='middle':f'<text x="{X(x):.1f}" y="{Y(y):.1f}" font-size="{z}" text-anchor="{a}" fill="#111">{t}</text>'
    Ci=lambda x,y,r,fl,st='#333':f'<circle cx="{X(x):.1f}" cy="{Y(y):.1f}" r="{r*k:.1f}" fill="{fl}" stroke="{st}" stroke-width=".8"/>'
    o='<defs>'+''.join(f'<pattern id="{i}" width="12" height="12" patternUnits="userSpaceOnUse">{v}</pattern>' for i,v in PAT.items())+'</defs><rect width="1520" height="1220" fill="#fff"/>'
    for t,g,n in ground: o+=G(g,M[t][1],'#7a7566')+G(g,f'url(#{M[t][2]})')
    for p in plats: o+=G(box(*p[:4]),'#e4dfd2','#777')
    for g in gals: o+=G(g,'#ead3ad')
    for s in steps: o+=G(box(*s),'#c2bcae','#555')
    for w in water: o+=G(w,'#8cc3dc')
    for n,p in rocks: o+=G(p,'#9d988c','#55524a')+T(p.centroid.x,p.centroid.y,n)
    for b in br: o+=G(b,'#b9b2a0','#555')
    if code=='Y15':
        o+=G(box(-2.4,-1.4,2.4,3.4),'#e4dfd2','#7d3b28')+f'<rect x="{X(-2.9):.1f}" y="{Y(3.9):.1f}" width="{5.8*k:.1f}" height="{5.8*k:.1f}" fill="none" stroke="#7d3b28" stroke-width="2" stroke-dasharray="8 4"/>'+T(0,4.5,'沁芳亭(虚线为檐口)')
    hs=[] if code=='Y1' else hedges
    for a,b,t in walls: o+=f'<path d="{path([a,b])}" stroke="{"#3f7a32" if (a,b) in hs else "#4d4d4d"}" stroke-width="{max(t*k,2.5):.1f}" stroke-dasharray="{"6 3" if (a,b) in hs else ""}" fill="none"/>'
    for op in J['openings']:
        dx,dy=(op['w']/2,.16) if op['axis']=='x' else (.16,op['w']/2); o+=G(box(op['x']-dx,op['y']-dy,op['x']+dx,op['y']+dy),'#fff','#a5472a')
    for x,y in J.get('bamboo',[]): o+=Ci(x,y,.1,'#4f8a3c','#2f5a20')
    for n,x,y,r in J['trees']: o+=Ci(x,y,r,'#7fae6c" fill-opacity=".35','#3d6b2a')+Ci(x,y,.18,'#6b4a2f')+(T(x,y-.9,n) if n else '')
    for col in J['columns']: o+=Ci(col['x'],col['y'],col['d']/2+.02,'#7d3b28')
    if 'rail' in J:
        o+=f'<path d="{path(J["rail"])}" fill="none" stroke="#7d3b28" stroke-width="4"/>'+T(-3.6,9.5,'曲栏')+Ci(-3.4,16.35,.2,'#e7c04a')+T(-3.4,15.0,'鹦鹉架')
    for n,x,y,r in c['obj']: o+=Ci(x,y,r,{'青松':'#3f6b4a','玉兰':'#efe6c8','红梅':'#d9566a','芭蕉':'#4f8a3c','垂柳':'#9fc46a','柳':'#9fc46a','松':'#3f6b4a','桃树':'#e79aa8','桂树':'#d9b23c','腊梅':'#e8cf5a','竹丛':'#4f8a3c','枣树':'#7fae6c','置石':'#b7b2a6','太湖石':'#b7b2a6','山石':'#b7b2a6','石榴':'#c9736a','碧桃':'#e79aa8','藤架':'#7fae6c','桂花':'#d9b23c','秋菊盆花':'#e0c24a'}.get(n,'#fff'),'#222')+T(x,y-r-.55,n,10)
    for r in routes: o+=f'<path d="{path(r)}" fill="none" stroke="#d2432f" stroke-width="1.6" stroke-dasharray="7 6"/>'
    seen=set()
    for t,g,n in ground:
        if n and n not in('底层','台基散水0.5') and n not in seen:
            seen.add(n); p=max(polys(g),key=lambda q:q.area).representative_point(); o+=T(p.x,p.y,n)
    o+=f'<text x="40" y="44" font-size="24">{name} 细化平面 02 · 地面、种植与通行（第二版）</text><text x="40" y="68" font-size="13" fill="#555">单位 m · 院内每一块地都指定了材质 · 除注明原文外均为设计补充</text>'
    y=112; o+=f'<text x="1175" y="{y}" font-size="16">地面材质与面积</text>'
    for t,a in sorted([r for r in area.items() if r[1]>=1],key=lambda r:-r[1]):
        y+=30; o+=f'<rect x="1175" y="{y-14}" width="30" height="20" fill="{M[t][1]}" stroke="#555"/><rect x="1175" y="{y-14}" width="30" height="20" fill="url(#{M[t][2]})"/><text x="1214" y="{y+1}" font-size="13">{M[t][0]}  {a:.0f} m²{"" if M[t][3] else "（不可走）"}</text>'
    why=c['why']; y+=44; o+=f'<text x="1175" y="{y}" font-size="15">依据</text>'
    for i in range(0,len(why),23): y+=21; o+=f'<text x="1175" y="{y}" font-size="13">{why[i:i+23]}</text>'
    y+=40
    for l in['白圆：陈设（不可穿过）','红虚线：漫游路线','台基、游廊标高同 01 图']: o+=f'<text x="1175" y="{y}" font-size="13">{l}</text>'; y+=21
    sv=f'<svg xmlns="http://www.w3.org/2000/svg" width="1520" height="1220" viewBox="0 0 1520 1220" font-family="Noto Sans CJK SC,Microsoft YaHei,PingFang SC,sans-serif">{o}</svg>'
    open(f'{D}{code}_{name}_02_场地与通行.svg','w').write(sv); cairosvg.svg2png(bytestring=sv.encode(),write_to=f'{code}.png')
for a in [('Y1','潇湘馆',(-12,0,20,32)),('Y2','怡红院',(-21,-9,29,51)),('Y3','蘅芜苑',(-23,-2,33,51)),('Y4','稻香村',(-18,-14,29,32)),('Y5','秋爽斋',(-17,-2,24,41))]: run(*a)
