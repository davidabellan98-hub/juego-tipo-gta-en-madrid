import pyarrow.fs as fs, pyarrow.parquet as pq, pyarrow as pa, pyarrow.compute as pc, os, sys, time
from concurrent.futures import ThreadPoolExecutor
os.makedirs('data',exist_ok=True)
kw=dict(anonymous=True,region='us-west-2')
if os.environ.get('SSL_CERT_FILE'): kw['tls_ca_file_path']=os.environ['SSL_CERT_FILE']
if os.environ.get('HTTPS_PROXY'): kw['proxy_options']=os.environ['HTTPS_PROXY']
S=fs.S3FileSystem(**kw)
R='overturemaps-us-west-2/release/2026-12-16.0/'
B=(-3.7160,40.4125,-3.6840,40.4270) # W S E N
def hit(rg):
    st={}
    for i in range(rg.num_columns):
        c=rg.column(i)
        if c.path_in_schema.startswith('bbox.') and c.statistics: st[c.path_in_schema[5:]]=c.statistics
    try: return st['xmin'].min<=B[2] and st['xmax'].max>=B[0] and st['ymin'].min<=B[3] and st['ymax'].max>=B[1]
    except KeyError: return True
def one(p):
    for k in range(4):
        try:
            f=pq.ParquetFile(S.open_input_file(p)); break
        except Exception as e:
            err=e; time.sleep(1+k)
    else: raise err
    g=[i for i in range(f.num_row_groups) if hit(f.metadata.row_group(i))]
    if not g: return None
    t=f.read_row_groups(g); b=t['bbox'].combine_chunks()
    m=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),B[2]),pc.greater_equal(b.field('xmax'),B[0])),pc.and_(pc.less_equal(b.field('ymin'),B[3]),pc.greater_equal(b.field('ymax'),B[1])))
    return t.filter(m)
import re
for th,ty in [('addresses','address'),('places','place')]:
    d=R+f'theme={th}/type={ty}/'
    ps=[x.path for x in S.get_file_info(fs.FileSelector(d)) if x.path.endswith('.parquet')]
    with ThreadPoolExecutor(24) as ex: r=[t for t in ex.map(one,ps) if t is not None and len(t)]
    t=pa.concat_tables(r); pq.write_table(t,f'data/{ty}.parquet'); print(ty,len(t),t.schema.names)
from shapely import wkb
for x in pq.read_table('data/address.parquet').to_pylist():
    if re.search('recoletos',x['street'] or '',re.I) and x['number'] in('12','14','16','18'): print(x['street'],x['number'],wkb.loads(x['geometry']))
for x in pq.read_table('data/place.parquet').to_pylist():
    n=(x['names'] or {}).get('primary') or ''
    a=str(x['addresses'])
    if re.search('gunilla',n+str(x['websites']),re.I) or re.search(r'recoletos,? *(n.? *)?16',a,re.I): print(n,a[:160],wkb.loads(x['geometry']),x['websites'],x.get('categories') and x['categories']['primary'])
