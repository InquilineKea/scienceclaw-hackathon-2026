#!/usr/bin/env python3
"""Generate compact visualization summary and complete compressed raw files from the rewire CPU run."""
import json,gzip,hashlib,pathlib,numpy as np
p=pathlib.Path('connectivity-rewire-preflight-results.json');j=json.loads(p.read_text());summary=[];meta={k:v for k,v in j.items() if k!='graphs'}
for n,g in enumerate(j['graphs']):
 filename=f'connectivity-rewire-raw-{n}.json.gz'
 # Explicit mtime=0 makes newly generated raw archive hashes deterministic.
 with open(filename,'wb') as f:
  with gzip.GzipFile(fileobj=f,mode='wb',mtime=0) as z:z.write(json.dumps({'metadata':meta,'graph':g},separators=(',',':')).encode())
 raw=pathlib.Path(filename).read_bytes()
 rows=[{k:v for k,v in r.items() if k not in ['edgeList','targetResponse','frozenBasisResponse','targetLowBasisResponse']} for r in g['rows']]
 src=np.array(g['sourceResponse']);src=src[...,0]+1j*src[...,1];spectral=[]
 for r in g['rows']:
  if r['status']!='accepted':continue
  tgt=np.array(r['targetResponse']);tgt=tgt[...,0]+1j*tgt[...,1]
  spectral.append({'dose':r['target'],'sourceNorm':np.linalg.norm(src,axis=(1,2)).tolist(),'targetNorm':np.linalg.norm(tgt,axis=(1,2)).tolist(),'sourceCrossPortMagnitude':abs(src[:,0,2]).tolist(),'targetCrossPortMagnitude':abs(tgt[:,0,2]).tolist(),'sourceCrossPortPhase':np.angle(src[:,0,2]).tolist(),'targetCrossPortPhase':np.angle(tgt[:,0,2]).tolist()})
 summary.append({k:v for k,v in g.items() if k not in ['rows','swaps','sourceResponse','sourceStatic']}|{'rows':rows,'spectral':spectral,'rawAsset':filename,'rawSha256':hashlib.sha256(raw).hexdigest(),'rawBytes':len(raw)})
a=[]
for d in j['targetDoses']:
 x=[next(r for r in g['rows'] if r['target']==d) for g in j['graphs']];v=[r for r in x if r['status']=='accepted']
 row={'dose':d,'accepted':len(v),'actualFractionRange':[min(r['rewiredFraction'] for r in x),max(r['rewiredFraction'] for r in x)]}
 if v:
  for k in ['directSourceResponseError','offDiagonalResponseError','sourceStaticResponseError','subspaceRetention','frozenSourceBasisError','targetLowBasisError','maxPrincipalAngleDeg','fabricFrobeniusDifference','lengthBudgetRatio']:
   row[k]={'median':float(np.median([r[k] for r in v])),'min':min(r[k] for r in v),'max':max(r[k] for r in v)}
 a.append(row)
pathlib.Path('connectivity-rewire-summary.json').write_text(json.dumps(meta|{'graphs':summary,'summary':a},separators=(',',':')))
