import math,random,json,glob,cairosvg
from shapely.geometry import box,LineString,Polygon
exec(open('plan.py').read().split("NA=[")[0])
s=S['乙']; B0=dict(s['C']); water=[list(w) for w in s['water']]
# 院落本体范围(局部坐标, 不含院外水面与隙地)
core={'Y1':(-12,0,20,32),'Y2':(-20,-6,29,50),'Y3':(-16,0,33,50),'Y4':(-16,-12,28,30),'Y5':(-15,0,24,40),'Y6':(-13,0,13,20),'Y7':(-15,-3,19,30),'Y8':(-14,0,14,37),
'Y10':(-19,3,19,36),'Y11':(-16,-3,16,10),'JY':(-12,-4,12,14),'TB':(-12,43,12,59),'Y13':(-14,3,14,18),'Y14':(-12,-10,12,16),'Y15':(-15,-9,15,11),'Y16':(-12,-10,12,12),'Y17':(-16,-13,16,14),'Y18':(-13,0,13,17)}
SIZE={k:(c[2]-c[0],c[3]-c[1]) for k,c in core.items()}
hx,hy,hw,hd=s['hall']
WET={'Y10','Y15','Y16','Y13','Y11','Y6'}; FIX={'Y17','Y15'}
garden=Polygon([(60,0),(420,0),(420,455),(0,455),(0,255),(60,255)])
W=[LineString(w) for w in water]
def rect(k,p): w,d=SIZE[k]; return box(p[0]-w/2,p[1]-d/2,p[0]+w/2,p[1]+d/2)
edges=[(e,a,b) for e,a,b,t in EG if a in SIZE and b in SIZE]
pts=[(e,a,b) for e,a,b,t in EG if (a in SIZE)!=(b in SIZE)]
def cost_k(C,k):
    r=rect(k,C[k]); c=0
    c+=(r.area-r.intersection(garden.buffer(-2,join_style='mitre')).area)*3
    H=box(hx-hw/2,hy-hd/2,hx+hw/2,hy+hd/2)
    for o,q in [(j,rect(j,C[j])) for j in C if j!=k]+[('H',H)]:
        a=r.buffer(1.5,join_style='mitre').intersection(q.buffer(1.5,join_style='mitre')).area
        if a>0: c+=40+a*2
    if k not in WET:
        for L in W: c+=r.buffer(-.5).intersection(L).length*8
    else: c+=max(0,min(r.distance(L) for L in W)-1)*15
    for e,a,b in edges:
        if k in(a,b):
            d=math.dist(C[a],C[b]); base=math.dist(B0[a],B0[b])
            c+=max(0,d-max(base,90))*1.0+max(0,d-150)*2
    for e,a,b in pts:
        yard,pn=(a,b) if a in SIZE else (b,a)
        if yard==k:
            q=pt(s,pn); d=math.dist(C[k],q); c+=max(0,d-max(math.dist(B0[k],q),90))*.5
    if k in('Y5','Y7'):
        c+=abs(C['Y5'][0]+2-C['Y7'][0])*6
        g=(C['Y7'][1]-SIZE['Y7'][1]/2)-(C['Y5'][1]+SIZE['Y5'][1]/2); c+=abs(g-4)*4
    c+=math.dist(C[k],B0[k])*.35
    return c
def total(C): return sum(cost_k(C,k) for k in C)
best=None
for seed in range(3):
    random.seed(seed); C={k:list(B0[k]) for k in SIZE}
    for it in range(14000):
        step=max(1,45*(1-it/14000)); group=['Y5','Y7'] if random.random()<.08 else [random.choice([k for k in SIZE if k not in FIX])]
        old={k:C[k] for k in group}; before=sum(cost_k(C,k) for k in group)
        dx,dy=random.uniform(-step,step),random.uniform(-step,step)
        for k in group: C[k]=[C[k][0]+dx,C[k][1]+dy]
        if sum(cost_k(C,k) for k in group)>before:
            for k in group: C[k]=old[k]
    t=total(C)
    if best is None or t<best[0]: best=(t,{k:(round(v[0]),round(v[1])) for k,v in C.items()})
C=best[1]; json.dump(C,open('pos.json','w'))
H=box(hx-hw/2,hy-hd/2,hx+hw/2,hy+hd/2)
boxes={k:rect(k,C[k]) for k in C}; boxes['正殿']=H
ks=list(boxes)
print('重叠',[(a,b,round(boxes[a].intersection(boxes[b]).area)) for i,a in enumerate(ks) for b in ks[i+1:] if boxes[a].intersection(boxes[b]).area>1])
print('出界',[k for k in C if boxes[k].difference(garden).area>1])
print('压水',{k:round(sum(boxes[k].buffer(-1).intersection(L).length for L in W)) for k in C if k not in WET and sum(boxes[k].buffer(-1).intersection(L).length for L in W)>1})
print('离水',{k:round(min(boxes[k].distance(L) for L in W)) for k in WET if min(boxes[k].distance(L) for L in W)>2})
print('位移',sorted([(round(math.dist(C[k],B0[k])),k) for k in C],reverse=True)[:8])
new=dict(s,C=C)
for e,a,b,t in EG:
    if e.startswith('E') or e.startswith('W'):
        o,n=dist(s,a,b),dist(new,a,b)
        if n>150 or abs(n-o)>=30: print(e,a,b,o,n)
