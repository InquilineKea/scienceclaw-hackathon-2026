import json,numpy as np,scipy.stats as stats,math,pathlib,collections
from PIL import Image,ImageDraw,ImageFont
ROOT=pathlib.Path(__file__).parent
j=json.load(open(ROOT/'graph-spectrum-3d-full.json'));pre=json.load(open((ROOT/'cpu-3d-preflight-results.json') if (ROOT/'cpu-3d-preflight-results.json').exists() else ROOT.parent/'cpu-3d-preflight-results.json'))
pred={r['id']:next(v for v in r['variants'] if v['variant']=='shell30') for r in pre['graphs']}
rows=j['rows'];summary=[]
for r in rows:
 pv=pred[r['id']];x={k:v for k,v in r.items() if k not in ['coords','edges','localDegree','localClustering','graphSpectrum','fixedNodes']}
 # Keep enough exact sampled full curves to compare; archive full eigenvalues separately.
 x['graphSpectrumSampled']=np.quantile(r['graphSpectrum'],np.linspace(0,1,129)).tolist()
 x['rankGateRatio']=pv.get('relativeMinEig');x['supportedStaticMean']=float(np.mean(pv['relaxed']));x['supportedStaticRange']=[min(pv['relaxed']),max(pv['relaxed'])];x['supportedStaticRatio']=pv['relaxedRatio'];x['rawHessianMinEigenvalue']=pv['minEig'];x['rawHessianMaxEigenvalue']=pv['maxEig'];summary.append(x)
for n in [512,1024]:
 for seed in [11,23,37,41,53,67,79,97]:
  g=[{k:r[k] for k in ['id','coords','edges','localDegree','localClustering']} for r in rows if r['n']==n and r['seed']==seed]
  (ROOT/f'graph-geometry-{n}-{seed}.json').write_text(json.dumps(g,separators=(',',':')))
full=[{k:r[k] for k in ['id','hash','n','graphSpectrum','fixedNodes']} for r in rows]
(ROOT/'graph-spectrum-3d-eigenvalues.json').write_text(json.dumps(full,separators=(',',':')))
# Create contact sheets with a common camera and graph scale, real x,e; degree plotted as nodes. 
font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',13);bold=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15)
for N in [512,1024]:
 w,h=330,220;sheet=Image.new('RGB',(w*4,h*8),'#f5f8ef');dd=ImageDraw.Draw(sheet)
 for i,seed in enumerate([11,23,37,41,53,67,79,97]):
  for k,(cl,al) in enumerate([(False,False),(False,True),(True,False),(True,True)]):
   r=next(r for r in rows if (r['n'],r['seed'],r['clustered'],r['aligned'])==(N,seed,cl,al));xx=np.array(r['coords'])-.5
   a,b=math.radians(31),math.radians(22);u=np.cos(a)*xx[:,0]-np.sin(a)*xx[:,1];q=np.sin(a)*xx[:,0]+np.cos(a)*xx[:,1];v=np.cos(b)*xx[:,2]-np.sin(b)*q
   pts=np.c_[w/2+u*123,h/2+5-v*123];ox,oy=k*w,i*h;im=Image.new('RGB',(w,h),'#f9fbf6');d=ImageDraw.Draw(im,'RGBA')
   for p,q in r['edges']:d.line([tuple(pts[p]),tuple(pts[q])],fill=(34,98,82,66),width=1)
   for p,degree in zip(pts,r['localDegree']):
    if degree>=12:d.ellipse([p[0]-1.9,p[1]-1.9,p[0]+1.9,p[1]+1.9],fill=(184,80,45,220))
   d.text((9,8),f'Seed {seed} · '+('clustered' if cl else 'uniform')+' / '+('aligned' if al else 'unaligned'),fill='#183e35',font=bold)
   d.text((9,h-24),f'C={r["clustering"]:.3f}   λ₂={r["lambda2"]:.3f}   ω₁={r["omegaMin"]:.3f}',fill='#335d50',font=font)
   sheet.paste(im,(ox,oy));dd.rectangle((ox,oy,ox+w-1,oy+h-1),outline='#c2d5c9',width=1)
 sheet.save(ROOT/f'3d-graph-contact-sheet-{N}.jpg',quality=89,optimize=True)
# Canonical topology references: generated grammar, not archived materials.
rng=np.random.default_rng(20261231);N=128
def ring(k):return {tuple(sorted((i,(i+d)%N))) for i in range(N) for d in range(1,k//2+1)}
base=ring(8);ba={(i,j) for i in range(5) for j in range(i+1,5)};degree=np.zeros(N);degree[:5]=4
for i in range(5,N):
 chosen=rng.choice(i,size=4,replace=False,p=degree[:i]/degree[:i].sum())
 for z in chosen:ba.add((int(z),i));degree[z]+=1;degree[i]+=1
star={(0,i) for i in range(1,N)};wheel=star|{tuple(sorted((i,(i%127)+1))) for i in range(1,128)}
# Random regular through degree-preserving swaps on ring fixed-edge budget.
reg=set(base)
for _ in range(3000):
 arr=sorted(reg);a,b=arr[int(rng.integers(len(arr)))];c,d=arr[int(rng.integers(len(arr)))];x=tuple(sorted((a,d)));y=tuple(sorted((c,b)))
 if len({a,b,c,d})==4 and x not in reg and y not in reg:reg.remove((a,b));reg.remove((c,d));reg.add(x);reg.add(y)
refs=[]
for name,es in [('Cycle ring',ring(2)),('Ring lattice degree 8',base),('Star / hub-spoke',star),('Wheel / hub plus ring',wheel),('Preferential attachment (m=4)',ba),('Degree-preserving randomized ring',reg)]:
 A=np.zeros((N,N));e=sorted(es)
 for a,b in e:A[a,b]=A[b,a]=1
 d=A.sum(1);NL=np.eye(N)-(A/np.sqrt(d[:,None]*d[None,:]));ev,V=np.linalg.eigh(NL);tri=np.diag(A@A@A)/2;den=d*(d-1)/2;C=np.divide(tri,den,out=np.zeros(N),where=den>0)
 if name.startswith(('Star','Wheel')):coords=np.vstack([[[0,0]],[[math.cos(2*math.pi*i/(N-1)),math.sin(2*math.pi*i/(N-1))] for i in range(N-1)]])
 elif name.startswith(('Cycle','Ring')):coords=np.array([[math.cos(2*math.pi*i/N),math.sin(2*math.pi*i/N)] for i in range(N)])
 else:coords=V[:,1:3];coords/=max(np.max(np.abs(coords)),1e-12)
 refs.append(dict(name=name,n=N,E=len(e),degreeHistogram={str(int(x)):int(sum(d==x)) for x in np.unique(d)},maxDegree=int(max(d)),degreeCV=float(d.std()/d.mean()),clustering=float(C.mean()),transitivity=float(tri.sum()/den.sum()) if den.sum() else 0,lambda2=float(ev[1]),graphSpectrum=np.maximum(ev,0).tolist(),coords=np.round(coords,5).tolist(),edges=e,degree=d.tolist(),layout='circle / hub layout or normalized spectral embedding; not physical geometry'))
groups=[]
for cluster in [False,True]:
 for align in [False,True]:
  a=[r for r in summary if r['aligned']==align and r['clustered']==cluster]
  groups.append(dict(clustered=cluster,aligned=align,n=len(a),**{k:float(np.median([r[k] for r in a])) for k in ['clustering','lambda2','degreeCV','degreeCentralization','avgShortestPath','omegaMin','omegaRatio','sampledPeakToStatic','rankGateRatio','supportedStaticMean','supportedStaticRatio']}))
cor=[]
for key in ['lambda2','clustering','degreeCV','degreeCentralization','avgShortestPath','lowEndLogRankSlope','spectralEntropy','fabricGap']:
 for target in ['omegaMin','sampledPeakToStatic','supportedStaticMean','rankGateRatio']:
  # pooled and within-size/family rank residual descriptives. Group-center ranks, which avoids most between-group confounding.
  xx=[];yy=[]
  for n in [512,1024]:
   for c in [False,True]:
    for a in [False,True]:
     g=[r for r in summary if (r['n'],r['clustered'],r['aligned'])==(n,c,a)]
     xx.extend(stats.rankdata([r[key] for r in g])-4.5);yy.extend(stats.rankdata([r[target] for r in g])-4.5)
  cor.append(dict(metric=key,target=target,pooled=float(stats.spearmanr([r[key] for r in summary],[r[target] for r in summary]).statistic),withinGroupRankCorrelation=float(np.corrcoef(xx,yy)[0,1])))
out={'archiveSha256':j['archiveSha256'],'model':j['model'],'frequency':j['frequency'],'rows':summary,'groups':groups,'correlations':cor,'references':refs,'runtimeSeconds':j['runtimeSeconds'],'mechanicalRankSource':'cpu-3d-preflight-results.json shell30; identical support definition and normalized total EA, mass dynamic model separate'}
(ROOT/'graph-spectrum-3d-summary.json').write_text(json.dumps(out,separators=(',',':')))
print('summary',len(summary),'groups',groups);print('file sizes',[(p.name,p.stat().st_size) for p in ROOT.glob('3d-graph-contact-sheet*')])
