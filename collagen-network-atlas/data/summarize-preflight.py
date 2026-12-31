import json,numpy as np
p='cpu-3d-preflight-results.json';j=json.load(open(p))
rows=[];deltas=[];transfer=[]
for vn,_,_ in j['variants']:
 for al in [False,True]:
  for cl in [False,True]:
   vv=[next(v for v in r['variants'] if v['variant']==vn) for r in j['graphs'] if r['aligned']==al and r['clustered']==cl];a=[v for v in vv if v['status']=='accepted']
   rows.append(dict(variant=vn,aligned=al,clustered=cl,n=len(vv),accepted=len(a),affineRatio=float(np.median([v['affineRatio'] for v in a])),relaxedRatio=float(np.median([v['relaxedRatio'] for v in a])),relaxation=float(np.median([np.median(v['relaxationFraction']) for v in a]))))
   if vn!='shell15':
    p=[]
    for r in j['graphs']:
     if r['aligned']!=al or r['clustered']!=cl:continue
     x,y=(next(v for v in r['variants'] if v['variant']==k) for k in ('shell15',vn))
     if x['status']!='accepted' or y['status']!='accepted':continue
     A=np.array(x['relaxed']);B=np.array(y['relaxed']);p.append((B.mean()/A.mean(),np.sqrt(np.mean((B/B.mean()-A/A.mean())**2))))
    deltas.append(dict(variant=vn,aligned=al,clustered=cl,n=len(p),amplitudeRatio=float(np.median([q[0] for q in p])),shapeRMSE=float(np.median([q[1] for q in p]))))
  p=[]
  for a in j['graphs']:
   if a['clustered'] or a['aligned']!=al:continue
   b=next(x for x in j['graphs'] if x['clustered'] and x['seed']==a['seed'] and x['n']==a['n'] and x['aligned']==al)
   A=next(x for x in a['variants'] if x['variant']==vn);B=next(x for x in b['variants'] if x['variant']==vn)
   if A['status']!='accepted' or B['status']!='accepted':continue
   x=np.array(A['relaxed']);y=np.array(B['relaxed']);z=np.array(B['affine']);x/=x.mean();y/=y.mean();z/=z.mean()
   em=np.sqrt(np.mean((x-y)**2));base=np.sqrt(np.mean((1-y)**2));aff=np.sqrt(np.mean((z-y)**2))
   p.append(dict(seed=a['seed'],n=a['n'],source=a['id'],target=b['id'],sourceError=float(em),constantError=float(base),targetAffineError=float(aff),gain=float(1-em/base),gainVsTargetAffine=float(1-em/aff)))
  transfer.append(dict(variant=vn,aligned=al,n=len(p),wins=sum(q['gain']>0 for q in p),medianGain=float(np.median([q['gain'] for q in p])),winsVsTargetAffine=sum(q['gainVsTargetAffine']>0 for q in p),medianGainVsTargetAffine=float(np.median([q['gainVsTargetAffine'] for q in p])),pairs=p))
accept=[v for r in j['graphs'] for v in r['variants'] if v['status']=='accepted']; fail=[dict(graph=r['id'],variant=v['variant'],relativeMinEig=v.get('relativeMinEig'),solverResidual=v.get('solverResidual'),reason=v.get('reason')) for r in j['graphs'] for v in r['variants'] if v['status']!='accepted']
out=dict(rows=rows,supportDeltas=deltas,transfer=transfer,failures=fail,accepted=len(accept),total=256,maxResidual=max(v['solverResidual'] for v in accept),maxEnergyIdentity=max(v['identityResidual'] for v in accept),runtimeSeconds=j['runtimeSeconds'])
open('cpu-3d-preflight-summary.json','w').write(json.dumps(out,separators=(',',':')))
for p in transfer:print(p['variant'],p['aligned'],p['wins'],p['n'],round(100*p['medianGain'],1),'vs target affine',p['winsVsTargetAffine'],round(100*p['medianGainVsTargetAffine'],1))
