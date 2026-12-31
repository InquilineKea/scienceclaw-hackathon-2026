"""Audits actual original 64 3D network graphs and accepted run summaries.
F = arithmetic mean of unit segment dyad; also weighted by length.
Cross-plane edge counts at 20,40,60,80 percent box extents, all three axes.
"""
import json,zipfile,re,numpy as np,hashlib,sys,collections
p=sys.argv[1] if len(sys.argv)>1 else '3d.zip'
h=hashlib.sha256()
with open(p,'rb') as f:
 for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
assert h.hexdigest()=="fd0ee2be845f8ebc4081fcf90991973693c2a6b82feea0f6c1572a9be701dab6"
z=zipfile.ZipFile(p);rows=[]
for name in z.namelist():
 if not re.search(r'/n\d+_s\d+_cluster[01]_align[01]\.json$',name):continue
 g=json.loads(z.read(name));X=np.array(g['x0']);e=np.array(g['edges']).astype(int);D=X[e[:,1]]-X[e[:,0]];L=np.linalg.norm(D,axis=1);a=D/L[:,None];F=a.T@a/len(a);Fl=(a*L[:,None]).T@a/L.sum();ev=np.linalg.eigvalsh(F);evl=np.linalg.eigvalsh(Fl)
 assert np.max(abs(F-np.array(g['metrics']['fabric_tensor'])))<1e-10
 gaps=[];mid=[];count=[]
 for j in range(3):
  lo=X[:,j].min();hi=X[:,j].max()
  cs=[]
  for q in [.2,.4,.5,.6,.8]:
   line=lo+q*(hi-lo)
   cs.append(int(np.sum((X[e[:,0],j]<line)!=(X[e[:,1],j]<line))))
  count.append(cs);mid.append(cs[2])
 rows.append(dict(id=g['id'],n=g['n'],seed=g['seed'],aligned=g['aligned'],clustered=g['clustered'],graphHash=g['collagen_hash'],E=len(e),eig=ev.tolist(),eigLength=evl.tolist(),gap=float(ev[-1]-ev[0]),gapLength=float(evl[-1]-evl[0]),ratio=float(ev[-1]/ev[0]),P2=g['metrics']['axial_orientation_P2'],counts=count,midplane=mid,minCut=min(v for c in count for v in c),normalizedMinCut=min(v for c in count for v in c)/len(e),minMidRatio=min(mid)/max(mid),degree=g['metrics']['mean_degree'],minDegree=g['metrics']['minimum_degree'],components=g['metrics']['components'],occupancyCV=g['metrics']['occupancy_cv']))
# Raw archived run attempts, not independent per-graph results.
summ=[]
for name in z.namelist():
 if name.endswith('/summary.json'):
  v=json.loads(z.read(name))
  if 'version' in v and 'aligned' in v:summ.append(v)
out=dict(graphs=rows,summaryGroups=[])
for aligned in [False,True]:
 for clustered in [False,True]:
  rs=[r for r in rows if r['aligned']==aligned and r['clustered']==clustered]
  s=[r for r in summ if r['aligned']==aligned and r['clustered']==clustered]
  def desc(k):
   v=[r[k] for r in rs]
   return dict(min=min(v),median=float(np.median(v)),max=max(v))
  out['summaryGroups'].append(dict(aligned=aligned,clustered=clustered,graphs=len(rs),sizes=sorted(set(r['n'] for r in rs)),gap=desc('gap'),gapLength=desc('gapLength'),ratio=desc('ratio'),P2=desc('P2'),minCut=desc('minCut'),normalizedMinCut=desc('normalizedMinCut'),minMidRatio=desc('minMidRatio'),cases=len(s),accepted=sum(bool(r['accepted']) for r in s),uniqueGraphEvaluated=len(set(r.get('collagen_hash') for r in s if r.get('accepted') and r.get('collagen_hash')))))
print(json.dumps(out,indent=2))
