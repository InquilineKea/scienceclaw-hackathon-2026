"""Paired diversity audit. Inputs: source.json exact operator data, audit.zip exact previous analysis.
Save https://inquilinekea.github.io/scienceclaw-hackathon-2026/data/operator-dominance-audit.json as source.json and https://inquilinekea.github.io/scienceclaw-hackathon-2026/transfer-audit-results.zip as audit.zip. Run python paired-modal-diversity.py > paired-modal-diversity.json. Outputs paired metrics, common log-eigenvalue bin sensitivity and source/target correspondence.
"""
import json,zipfile,hashlib,numpy as np
from pathlib import Path
raw=Path('source.json').read_bytes();sha=hashlib.sha1(f"blob {len(raw)}\0".encode()+raw).hexdigest()
assert sha=='25ac66690e47bf024fa9b33e7660997260dbcaaa'
assert hashlib.sha256(Path('audit.zip').read_bytes()).hexdigest()=='9f8da88d73268fb5dd2d578f562f07ff1a54d99ef5b8e44b2105322660ee0b0f'
d=json.loads(raw)['cases']; w=json.loads(zipfile.ZipFile('audit.zip').read('spectral-distribution-transfer.json'))
def H(p):return -(p*np.log2(np.maximum(p,1e-300))).sum(-1)
def stat(p):
 h=H(p.mean(0));co=H(p).mean();return np.array([h,co,h-co])
def spec(c):
 eig=np.asarray(c['lam']);return np.array([np.log2(eig[g]).mean() for g in c['groups']]),np.asarray([r['weights'] for r in c['dirs']])
def binned(p,l,width,offset):
 idx=np.floor(l/width+offset).astype(int);return np.column_stack([p[:,idx==i].sum(1) for i in sorted(set(idx))])
rows=[]
for ti,t in enumerate(d):
 if t['arm']=='fixed graph geometry' and t['condition']!='amp0':
  si=next(i for i,c in enumerate(d) if c['arm']==t['arm'] and c['family']==t['family'] and c['seed']==t['seed'] and c['condition']=='amp0')
 elif t['arm']=='orientation-matched topology' and t['condition']!='original':
  si=next(i for i,c in enumerate(d) if c['arm']==t['arm'] and c['family']==t['family'] and c['seed']==t['seed'] and c['condition']=='original')
 else:continue
 s=d[si]; l,p=spec(s); L,P=spec(t); a,b=stat(p),stat(P)
 x=next(r for r in w if not r['relative'] and all(r[k]==t[k] for k in ['arm','family','seed','condition']))
 normalized=(b/np.log2(P.shape[1])-a/np.log2(p.shape[1])).tolist()
 bins=[]
 # Same absolute bin boundaries for each pair; empty mode bins contribute 0 to entropy.
 for width in [.1,.25,.5,1.0]:
  for offset in [0,.25,.5,.75]:
   y=stat(binned(P,L,width,offset))-stat(binned(p,l,width,offset))
   bins.append(dict(width=width,offset=offset,delta=y.tolist()))
 rows.append(dict(arm=t['arm'],family=t['family'],seed=t['seed'],condition=t['condition'],sourceIndex=si,targetIndex=ti,sourceGroups=p.shape[1],targetGroups=P.shape[1],src=a.tolist(),target=b.tolist(),delta=(b-a).tolist(),normalizedDelta=normalized,w1Gain=x['gainAgainstSourceMedian'],w1Direction=x['direction'],w1Baseline=x['sourceMedian'],bins=bins))
out=dict(inputGitBlob=sha,priorAuditSha256='9f8da88d73268fb5dd2d578f562f07ff1a54d99ef5b8e44b2105322660ee0b0f',paired=rows)
print(json.dumps(out,indent=2))
