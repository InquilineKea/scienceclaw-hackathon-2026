import json,glob,collections,numpy as np
a=[x for f in glob.glob('recovered-graph-cases-*') for x in json.load(open(f)) if x['archive']=='08-elastin-interface-network' and (x['meta'].get('outcome') or {}).get('accepted')];r={x['id']:x for f in glob.glob('recovered-graph-metrics-*') for x in json.load(open(f))}
key=lambda x: tuple(x['meta']['case'][k] for k in ['seed','crosslinks_c','crosslinks_e','fragmentation','grip','law','count','stiffness','collagen_state'])+(x['meta']['reference_fiber_hash'],)
g=collections.defaultdict(dict)
for x in a:
 p=x['meta']['case']['placement'];g[key(x)].setdefault(p,[]).append(x)
pairs=[(v['clustered'][0],v['distributed'][0]) for v in g.values() if len(v.get('clustered',[]))==len(v.get('distributed',[]))==1]
out=[]
for x,y in pairs:
 xx,yy=r[x['graph']],r[y['graph']];p=x['meta']['outcome'];q=y['meta']['outcome'];out.append({'seed':x['meta']['case']['seed'],'clustered':x['graph'],'distributed':y['graph'],'deltaClustering':xx['clustering']-yy['clustering'],'deltaLambda2':xx['lambda2']-yy['lambda2'],'deltaRecoil':p['recoil_fraction_T']-q['recoil_fraction_T'],'deltaPeak':p['peak_force_observed']-q['peak_force_observed']})
open('recovered-graph-paired.json','w').write(json.dumps(out,separators=(',',':')))
