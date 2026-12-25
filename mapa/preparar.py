import pyarrow.parquet as pq, math, json, hashlib, collections, random
from shapely import wkb, STRtree
from shapely.geometry import Polygon, MultiPolygon, LineString, Point, box
from shapely.ops import unary_union, transform, substring
from shapely.prepared import prep
LON0,LAT0=-3.7050,40.4198
KX=111320*math.cos(math.radians(LAT0)); KY=110950
P=lambda x,y,z=None:((x-LON0)*KX,-(y-LAT0)*KY)
def g(b): return transform(P,wkb.loads(b))
W,N=P(-3.7150,40.4262); E1,S1=P(-3.6848,40.4138)
# el centro entero y un brazo hacia el sur: Paseo del Prado, Atocha, Delicias, Legazpi, Mendez Alvaro y el parque del Planetario
SUR=Polygon([(560,600),(620,1150),(600,2000),(640,2560),(560,2860),(425,3035),(560,3330),(1085,3330),(1195,3660),(1335,3660),(1600,3420),(1600,3660),(1975,3660),(2100,3395),(2100,2600),(1960,2410),(1800,2190),(1715,2085),(1640,1960),(1640,1560),(1500,1330),(1500,600)])
AREA=unary_union([box(W,N,E1,S1),SUR]); W,N,E,S=AREA.bounds; DENTRO=AREA.buffer(-9,join_style=2); print('area',[round(v) for v in AREA.bounds])
nm=lambda x:(x.get('names') or {}).get('primary')
H=lambda s:int(hashlib.md5(s.encode()).hexdigest()[:8],16)
def polys(q):
    if q.is_empty: return []
    if q.geom_type=='Polygon': return [q]
    return [p for p in getattr(q,'geoms',[]) for p in polys(p)]
def load(t,cols): return pq.read_table(f'data/{t}.parquet').select(cols).to_pylist()
# ---------- roads
DR={'trunk':15,'primary':14,'secondary':13,'tertiary':11,'residential':6.5,'living_street':5,'unclassified':6,'service':4.5,'unknown':4.5}
PE={'pedestrian':7,'footway':2.6,'path':2.5,'steps':3,'cycleway':2.5}
roads=[];peds=[]
def flag(r,f): return any(f in (z['values'] or []) for z in (r['road_flags'] or []))
allseg=load('segment',['id','names','subtype','class','subclass','connectors','road_flags','level_rules','access_restrictions','geometry'])
bl=load('building',['id','names','height','min_height','num_floors','is_underground','facade_color','roof_shape','roof_height','roof_color','has_parts','class','geometry'])
bp=load('building_part',['id','building_id','names','height','min_height','min_floor','num_floors','is_underground','facade_color','roof_shape','roof_height','roof_color','geometry'])
for b in bl+bp: b['g']=g(b['geometry']).buffer(0)
bl=[b for b in bl if not b['is_underground'] and b['g'].intersects(AREA)]
solid=[b['g'] for b in bl if b['class'] not in('roof','kiosk') and b['g'].area>15]
bt=STRtree(solid)
for r in allseg:
    if r['subtype']!='road': continue
    r['g']=g(r['geometry'])
    if not r['g'].intersects(AREA): continue
    lv=min([z['value'] for z in (r['level_rules'] or [])]+[0])
    c=r['class']; r['tun']=nm(r)=='Avenida del Planetario' and flag(r,'is_tunnel') # el tunel bajo el parque: solo cuenta para ir de una boca a la otra
    if r['tun']: roads.append(r); continue
    if lv<0: continue
    if c in DR and not flag(r,'is_tunnel'): roads.append(r)
    elif c in PE and not flag(r,'is_indoor'): peds.append(r)
def heading(r):
    f=b=True
    for a in r['access_restrictions'] or []:
        w=a.get('when') or {}
        if a['access_type']=='denied' and not a.get('between') and not any(w.get(k) for k in('mode','using','recognized','vehicle','during')):
            if w.get('heading')=='backward': b=False
            elif w.get('heading')=='forward': f=False
    return f,b
def clear(ln):
    ds=[]
    for i in range(1,8):
        p=ln.interpolate(i/8,normalized=True); j=bt.nearest(p); ds.append(solid[j].distance(p))
    ds.sort(); return ds[2]
cnt=collections.Counter()
for r in roads:
    for c in {c['connector_id'] for c in r['connectors']}: cnt[c]+=1
nodes={};edges=[];rb=[]
def nid(cid,p):
    if cid not in nodes: nodes[cid]=(len(nodes),round(p.x,1),round(p.y,1))
    return nodes[cid][0]
names=[];ni={}
def nidx(s):
    if not s: return -1
    if s not in ni: ni[s]=len(names);names.append(s)
    return ni[s]
CL=['trunk','primary','secondary','tertiary','residential','living_street','unclassified','service','unknown']
for r in roads:
    f,b=heading(r); L=r['g'].length; ln=r['g']; base=DR[r['class']]
    if nm(r)=='Gran Vía': base=13.5
    if not(f and b) and r['class'] in('trunk','primary','secondary') : base=11.5
    if not(f and b) and r['class']=='tertiary' and nm(r)!='Gran Vía': base=8
    w=max(3.6,min(base,2*clear(ln)*.66)); r['w']=w
    if not r['tun']: rb.append(ln.buffer(w/2,quad_segs=4))
    cs=sorted([c for c in r['connectors'] if cnt[c['connector_id']]>1 or c['at'] in(0,1)],key=lambda c:c['at'])
    for a,z in zip(cs,cs[1:]):
        if (z['at']-a['at'])*L<.3: continue
        s=substring(ln,a['at'],z['at'],normalized=True).simplify(.25)
        n1=nid(a['connector_id'],Point(s.coords[0]));n2=nid(z['connector_id'],Point(s.coords[-1]))
        edges.append(dict(a=n1,b=n2,w=round(w,1),o=0 if f and b else(1 if f else -1),c=CL.index(r['class']),n=nidx(nm(r)),p=s,t=r['tun']))
pe=[];pb=[]
for r in peds:
    ln=r['g'];c=r['class'];w=PE[c]
    if c=='pedestrian': w=max(2.5,min(11,2*clear(ln)*.8))
    if c=='footway' and r.get('subclass') in('sidewalk','crosswalk'): 
        pe.append((ln.simplify(.4),w,-1)); continue
    pb.append(ln.buffer(w/2,quad_segs=3))
    pe.append((ln.simplify(.4),w,nidx(nm(r)) if c=='pedestrian' else -1))
road=unary_union(rb)
cut=unary_union([r['g'].buffer(min(r['w']/2,3.2),cap_style=2) for r in roads if not r['tun']]+[r['g'].buffer(1.8,cap_style=2) for r in peds if r['class'] in('pedestrian','footway')and flag(r,'is_tunnel')or r['class']=='pedestrian'])
print('edges',len(edges),'nodes',len(nodes),'ped',len(pe))
# ---------- buildings
gv=unary_union([r['g'] for r in roads if nm(r)=='Gran Vía']); big=unary_union([r['g'] for r in roads if not r['tun'] and r['class'] in('trunk','primary','secondary','tertiary')])
PAL=['#e8d9b8','#dcc59a','#e9cfa9','#d9b48f','#e6c3a3','#cfa98a','#efe6d2','#d8d0c0','#c9b79c','#e2b99a','#c98f72','#b9b3a6','#f0e2c4','#d6a582']
GP=['#e6ddca','#d9ceb8','#cfc4b0','#efe7d8','#c9bca6','#ddd0ba']
def hexc(s,d):
    if s and s.startswith('#') and len(s) in(4,7): return s if len(s)==7 else '#'+''.join(c*2 for c in s[1:])
    return d
byb=collections.defaultdict(list)
for p in bp:
    if not p['is_underground']: byb[p['building_id']].append(p)
out=[]
import colorsys
def soft(c):
    r,g_,b=[int(c[i:i+2],16)/255 for i in(1,3,5)];h_,l,s_=colorsys.rgb_to_hls(r,g_,b)
    s_=min(s_,.42);l=min(.9,max(.34,l)); return '#%02x%02x%02x'%tuple(round(v*255) for v in colorsys.hls_to_rgb(h_,l,s_))
STY=0
def emit(q,h,m,col,rs,rh,rc,name,solidf):
    q=q.intersection(AREA)
    if rs is None or rs=='flat': 
        if m<3: q=q.difference(cut) if q.intersects(cut) else q
    for p in polys(q.simplify(.35)):
        p=p.buffer(0)
        for p in polys(p):
            if p.area<4: continue
            ex=lambda r:[round(v*10) for xy in list(r.coords)[:-1] for v in xy]
            o=dict(k='b',s=STY,p=[ex(p.exterior)]+[ex(i) for i in p.interiors if Polygon(i).area>6],h=round(h,1),c=soft(col))
            if m: o['m']=round(m,1)
            if rs in('dome','pyramidal','cone','onion','round','hipped') and rh and not p.interiors: o['r']={'pyramidal':1,'cone':1,'hipped':3}.get(rs,2);o['rh']=round(rh,1)
            if rc: o['rc']=soft(rc)
            if name: o['n']=name
            if not solidf: o['x']=1
            out.append(o)
for b in bl:
    q=b['g'];hs=H(b['id']);n=nm(b); d=gv.distance(q); db=big.distance(q)
    onG=d<22
    fl=b['num_floors']
    if not fl:
        if q.area<30: fl=1
        elif q.area<80: fl=2+hs%3
        elif onG: fl=8+hs%3
        elif db<20: fl=6+hs%3
        else: fl=4+hs%3
    h=b['height'] or fl*3.3+1.2
    col=hexc(b['facade_color'],(GP if onG else PAL)[hs%(6 if onG else 14)])
    STY=2 if onG else 3 if (h>45 or hs%11==0) else 1 if hs%3==0 else 0
    ps=byb.get(b['id'],[])
    x=b['class'] in('roof',)
    if ps:
        cov=unary_union([p['g'] for p in ps])
        for p in ps:
            hp=p['height'] or (p['num_floors']*3.3+1 if p['num_floors'] else h)
            m=p['min_height'] or ((p['min_floor'] or 0)*3.3)
            if hp<=m: continue
            rs=p['roof_shape'];rh=p['roof_height'] or (min(hp-m,(p['g'].area**.5)*.6) if rs in('dome','pyramidal','cone','onion') else 3 if rs=='hipped' else 0)
            emit(p['g'],hp,m,hexc(p['facade_color'],col),rs,min(rh,hp-m),hexc(p['roof_color'],None),n,m<2.5)
        rem=q.difference(cov.buffer(.3))
        if rem.area>.12*q.area: emit(rem.buffer(-.4).buffer(.4),min(h,max((p['height'] or 99) for p in ps)),0,col,None,0,None,n,True)
    else:
        rs=b['roof_shape'];emit(q,h,4 if x else 0,col,rs,b['roof_height'] or(3 if rs=='hipped' else 0),hexc(b['roof_color'],None),n,not x)
base=[(Polygon(list(zip(o['p'][0][::2],o['p'][0][1::2]))).buffer(0),o['h']*10) for o in out if o.get('m',0)==0]
from shapely import points as mkp
import numpy as np
tb=STRtree([a for a,_ in base]); hb=np.array([h for _,h in base]); Q=[];own=[]
for i,o in enumerate(out):
    for ri,r in enumerate(o['p']):
        c=list(zip(r[::2],r[1::2])); ar=sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(c,c[1:]+c[:1]))
        if (ar>0)!=(ri==0): c=c[::-1]; r[:]=[v for xy in c for v in xy]
        for a,b in zip(c,c[1:]+c[:1]):
            dx,dy=b[0]-a[0],b[1]-a[1];l=math.hypot(dx,dy) or 1
            for f in(.1,.5,.9): Q.append((a[0]+dx*f+dy/l*4,a[1]+dy*f-dx/l*4))
Q=mkp(np.array(Q)); pi,bi=tb.query(Q,predicate='within'); mh=np.zeros(len(Q)); np.maximum.at(mh,pi,hb[bi]); mh=mh.reshape(-1,3).min(1)
k=0;hid=0
for o in out:
    n=sum(len(r)//2 for r in o['p']);v=[]
    for x in mh[k:k+n]:
        v.append(-1 if x>=o['h']*10-3 else int(x) if x>o.get('m',0)*10 else 0); hid+=v[-1]==-1
    k+=n
    if any(v): o['q']=v
print('hidden walls',hid)
print('buildings',len(out),'walls',sum(len(r)//2 for o in out for r in o['p']))
for w in['Torre de Madrid','Edificio España','Edificio Carrión','Edificio Metrópolis','Telefónica','Puerta de Alcalá','Palacio de Cibeles','Palacio Real de Madrid','Real Casa de Correos']:
    z=[o for o in out if o.get('n')==w]; print(w,len(z),[ (o['h'],o.get('m',0),o['p'][0][0]/10,o['p'][0][1]/10,o.get('r')) for o in z][:3], max([o['h'] for o in z],default=None))
print([ (o['h'],o.get('n')) for o in sorted(out,key=lambda o:-o['h'])[:14]])
allb=unary_union([Polygon(list(zip(o['p'][0][::2],o['p'][0][1::2]))).buffer(0) for o in out if o.get('m',0)<2.5]) 
allb=transform(lambda x,y:(x/10,y/10),allb)
# ---------- ground
lu=load('land_use',['subtype','class','names','geometry']);wt=load('water',['subtype','class','names','level','geometry']);inf=load('infrastructure',['subtype','class','names','geometry']);la=load('land',['subtype','class','geometry'])
A=lambda q:q.geom_type in('Polygon','MultiPolygon')
grass=unary_union([q.buffer(0) for z in lu if z['subtype'] in('horticulture','managed','park') for q in[g(z['geometry'])] if A(q) and q.intersects(AREA)])
plaza=unary_union([q.buffer(0) for z in lu if z['subtype']=='pedestrian' for q in[g(z['geometry'])] if A(q) and q.intersects(AREA)]+pb)
water=unary_union([q.buffer(0) for z in wt if (z['level'] or 0)>=0 and z['subtype']!='river' for q in[g(z['geometry'])] if A(q) and q.intersects(AREA)]+[q.buffer(0) for z in inf if z['class']=='fountain' for q in[g(z['geometry'])] if A(q)])
road=road.intersection(AREA).difference(allb.buffer(.5)); kerb=road.buffer(.35)
plaza=plaza.intersection(AREA); grass=grass.intersection(AREA).difference(plaza); water=water.intersection(AREA)
T=240
def tiles(q,k,tol):
    res=[]
    x=W
    while x<E:
        y=N
        while y<S:
            for p in polys(q.intersection(box(x,y,min(x+T,E),min(y+T,S))).simplify(tol)):
                if p.area<1.5: continue
                ex=lambda r:[round(v*10) for xy in list(r.coords)[:-1] for v in xy]
                res.append(dict(k='g',l=k,t=[round((x-W)/T),round((y-N)/T)],p=[ex(p.exterior)]+[ex(i) for i in p.interiors if Polygon(i).area>1]))
            y+=T
        x+=T
    return res
gr=tiles(grass,'grass',.4)+tiles(plaza,'plaza',.3)+tiles(kerb,'kerb',.12)+tiles(road,'road',.12)+tiles(water,'water',.2)
print('ground',collections.Counter(o['l'] for o in gr))
# ---------- props
et=STRtree([e['p'] if not e['t'] else Point(-9e3,-9e3) for e in edges]); rp=prep(road)
def pts(rows,cl):
    r=[]
    for z in rows:
        if z['class']==cl:
            q=g(z['geometry']).centroid
            if AREA.contains(q): r.append(q)
    return r
cr=[]
for q in pts(inf,'crossing'):
    j=et.nearest(q);e=edges[j]
    if e['p'].distance(q)>3 or e['w']<4: continue
    s=e['p'].project(q);a=e['p'].interpolate(max(0,s-1));b=e['p'].interpolate(s+1);c=e['p'].interpolate(s)
    if any((c.x-x)**2+(c.y-y)**2<49 for x,y,_,_ in cr): continue
    cr.append((round(c.x,1),round(c.y,1),round(math.atan2(b.y-a.y,b.x-a.x),2),e['w']))
bpz=prep(allb.buffer(.6)); okp=lambda q:not rp.contains(q) and not bpz.contains(q)
flat=lambda L:[round(v,1) for q in L for v in(q.x,q.y)]
tr=[q for q in pts(la,'tree') if okp(q)]; lamp=[q for q in pts(inf,'street_lamp') if okp(q)]
sig=[q for q in pts(inf,'traffic_signals')]
bench=[q for q in pts(inf,'bench') if okp(q)];bus=[q for q in pts(inf,'bus_stop') if okp(q)]
# extra lamps where the map has none on main streets
lt=[(q.x,q.y) for q in lamp]
for e in edges:
    if e['c']<=4 and e['p'].length>20 and not e['t']:
        s=8
        while s<e['p'].length-6:
            a=e['p'].interpolate(s-.5);b=e['p'].interpolate(s+.5);dx,dy=b.x-a.x,b.y-a.y;l=math.hypot(dx,dy) or 1
            side=1 if int(s/26)%2 else -1;o=e['w']/2+1
            q=Point(a.x-dy/l*o*side,a.y+dx/l*o*side)
            if AREA.contains(q) and okp(q) and all((q.x-x)**2+(q.y-y)**2>400 for x,y in lt): lamp.append(q);lt.append((q.x,q.y))
            s+=26
nl=sorted(nodes.values()); nt=STRtree([Point(x,y) for _,x,y in nl]); sn=set()
deg=collections.Counter(v for e in edges for v in(e['a'],e['b']))
for q in sig:
    c=[int(j) for j in nt.query(q.buffer(16)) if deg[int(j)]>=3 and Point(nl[j][1:]).distance(q)<16]
    if c: sn.add(min(c,key=lambda j:Point(nl[j][1:]).distance(q)))
print('trees',len(tr),'lamps',len(lamp),'cross',len(cr),'signal nodes',len(sn),'bench',len(bench),'bus',len(bus))
rec=[dict(k='meta',b=[round(v,1) for v in(W,N,E,S)],lim=[round(v*10) for xy in list(AREA.buffer(-7.5,join_style=2).exterior.coords)[:-1] for v in xy],names=names,origin=[LON0,LAT0],src='© OpenStreetMap contributors, Overture Maps Foundation (ODbL)')]
rec.append(dict(k='nodes',p=[v for _,x,y in nl for v in(x,y)],s=sorted(sn)))
fl=lambda s:[round(v*10) for xy in s.coords for v in xy]
for e in edges: rec.append(dict(k='e',a=e['a'],b=e['b'],w=e['w'],o=e['o'],c=e['c'],n=e['n'],p=fl(e['p']),**({} if DENTRO.contains(e['p']) else {'u':1}),**({'t':1} if e['t'] else {}))) # u: se sale del mapa
for ln,w,n in pe:
    if ln.length>12 and AREA.contains(ln): rec.append(dict(k='w',w=round(w,1),n=n,p=fl(ln)))
# via del tren al aire, pistas de deporte y zonas de juego
ab5=allb.buffer(.5); lineas=lambda q:[] if q.is_empty else [q] if q.geom_type=='LineString' else [p for p in getattr(q,'geoms',[]) if p.geom_type=='LineString']
ZV=box(1000,2000,1720,S)
for r in allseg:
    if r['subtype']!='rail' or r['class']=='subway' or flag(r,'is_tunnel') or min([z['value'] for z in (r['level_rules'] or [])]+[0])<0: continue
    ln=g(r['geometry'])
    if ln.intersects(ZV):
        for q in lineas(ln.intersection(ZV).intersection(AREA).difference(ab5)):
            if q.length>14: rec.append(dict(k='v',p=fl(q.simplify(.2))))
for z in lu:
    if z['class'] in('pitch','playground') and A(q:=g(z['geometry'])) and AREA.contains(q) and q.centroid.y>1900:
        for p in polys(q.difference(ab5).simplify(.4)):
            if p.area>60: rec.append(dict(k='f',f=z['class'],p=fl(p.exterior)))
for z in la:
    if z['class']=='wood' and A(q:=g(z['geometry'])) and q.intersects(AREA) and q.centroid.y>1900:
        for p in polys(q.intersection(AREA).simplify(1)):
            if p.area>200: rec.append(dict(k='f',f='wood',p=fl(p.exterior)))
rec+=gr+out
rec.append(dict(k='props',tree=flat(tr),lamp=flat(lamp),bench=flat(bench),bus=flat(bus),cross=[v for c in cr for v in c]))
open('../map.json','w').write('[\n'+',\n'.join(json.dumps(r,separators=(',',':'),ensure_ascii=False) for r in rec)+'\n]\n')
import os;print(os.path.getsize('../map.json')//1024,'KB')
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
fig,ax=plt.subplots(figsize=(20,11));ax.set_facecolor('#ddd')
C={'grass':'#8b6','plaza':'#dcb','kerb':'#fff','road':'#555','water':'#48c'}
for o in gr: ax.fill([v/10 for v in o['p'][0][::2]],[-v/10 for v in o['p'][0][1::2]],color=C[o['l']],lw=0) if not(len(o['p'])>1) else ax.add_patch(__import__('matplotlib.patches',fromlist=['PathPatch']).PathPatch(__import__('matplotlib.path',fromlist=['Path']).Path.make_compound_path(*[__import__('matplotlib.path',fromlist=['Path']).Path([(x/10,-y/10) for x,y in zip(r[::2],r[1::2])]+[(0,0)],closed=True) for r in o['p']]),color=C[o['l']],lw=0))
for o in out: ax.fill([v/10 for v in o['p'][0][::2]],[-v/10 for v in o['p'][0][1::2]],color=o['c'],ec='#765',lw=.3)
for e in edges:
    if e['n']>=0 and names[e['n']]=='Gran Vía': ax.plot(*zip(*[(x,-y) for x,y in e['p'].coords]),'r',lw=1)
ax.set_xlim(W,E);ax.set_ylim(-S,-N);ax.set_aspect('equal');fig.tight_layout();fig.savefig('plan.png',dpi=80)
