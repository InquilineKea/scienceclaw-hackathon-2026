#!/usr/bin/env python3
"""Restart CPU static, central-bar directional mechanics on exact archived graph coordinates.
This is a new linear surrogate, not original adapter/rupture solver. Requires numpy/scipy.
Usage: OPENBLAS_NUM_THREADS=1 python cpu-3d-preflight.py 13-protein-network-3d.zip --output cpu-3d-preflight-results.json
"""
import argparse,hashlib,zipfile,re,json,itertools,math,time,concurrent.futures as cf
import numpy as np, scipy
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import splu,eigsh,LinearOperator
EXPECTED='fd0ee2be845f8ebc4081fcf90991973693c2a6b82feea0f6c1572a9be701dab6'
def sha(path):
 h=hashlib.sha256()
 with open(path,'rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
DIRECTIONS=[v for v in itertools.product([-1,0,1],repeat=3) if v!=(0,0,0) and next(x for x in v if x)!=-1]
U=np.array(DIRECTIONS,dtype=float);U/=np.linalg.norm(U,axis=1)[:,None]
VARIANTS=[('shell15',.15,None),('shell30',.30,None),('xfaces15',.15,0),('zfaces15',.15,2)]
def one(job):
 g,member=job;t=time.time();X=np.asarray(g['x0'],dtype=float);e=np.asarray(g['edges'],dtype=int);N=len(X)
 # Normalize by one common coordinate length for each graph; preserve aspect ratio.
 extent=np.ptp(X,axis=0);box=float(max(extent));X=(X-X.min(axis=0))/box
 delta=X[e[:,1]]-X[e[:,0]];L=np.linalg.norm(delta,axis=1);n=delta/L[:,None];E=len(e)
 F=n.T@n/E;assert np.max(np.abs(F-np.asarray(g['metrics']['fabric_tensor'])))<1e-10
 # B maps nodal displacement to axial extension. EA=1, k=1/length.
 cols=np.column_stack([3*e[:,0,None]+np.arange(3),3*e[:,1,None]+np.arange(3)]).ravel()
 B=coo_matrix((np.column_stack([-n,n]).ravel(),(np.repeat(np.arange(E),6),cols)),shape=(E,3*N)).tocsr()
 k=1/L;d=L[:,None]*(n@U.T)**2;total=L.sum();aff=np.sum(k[:,None]*d*d,axis=0)/total
 # Each tested support fixes the same number of nodes for a given fraction. Selection is deterministic.
 lo=X.min(axis=0);hi=X.max(axis=0);frac=(X-lo)/(hi-lo)
 allrows=[]
 for label,quota,ax in VARIANTS:
  boundary=np.min(np.minimum(frac,1-frac),axis=1) if ax is None else np.minimum(frac[:,ax],1-frac[:,ax])
  fixed=np.argsort(boundary,kind='stable')[:math.ceil(quota*N)]
  free=np.setdiff1d(np.arange(3*N),(3*fixed[:,None]+np.arange(3)).ravel())
  A=B[:,free];H=(A.T@diags(k)@A).tocsc();rhs=-(A.T@(k[:,None]*d))
  record={'variant':label,'fixedNodeCount':int(len(fixed)),'freeDofs':int(len(free)),
          'fixedNodes':fixed.tolist(),'status':'failed','affine':aff.tolist()}
  try:
   lu=splu(H);z=lu.solve(rhs)
   # Spectral positive-definiteness gate; use shift-invert and the same factor, not a guessed ridge.
   maxeig=float(eigsh(H,k=1,which='LA',return_eigenvectors=False,tol=1e-7,v0=np.ones(len(free)))[0])
   inv=LinearOperator(H.shape,matvec=lu.solve,dtype=float)
   mineig=float(eigsh(H,k=1,sigma=0,which='LM',OPinv=inv,return_eigenvectors=False,tol=1e-7,v0=np.ones(len(free)))[0])
   residual=float(np.max(np.linalg.norm(H@z-rhs,axis=0)/np.maximum(1e-12,np.linalg.norm(rhs,axis=0))))
   q=d+A@z;rel=np.sum(k[:,None]*q*q,axis=0)/total
   # Direct check with z^T rhs (rhs=-A^T kd, z solves H z=rhs).
   identity=float(np.max(abs((aff-rel)-np.sum(z*rhs,axis=0)/total)))
   record.update(minEig=mineig,maxEig=maxeig,relativeMinEig=mineig/maxeig,solverResidual=residual,identityResidual=identity)
   if mineig/maxeig<1e-9 or residual>1e-8 or identity>1e-8 or (rel-aff>1e-8).any() or (rel<-1e-10).any():
    record['reason']='rank/residual/energy gate'
   else:
    record.update(status='accepted',relaxed=rel.tolist(),relaxationFraction=((aff-rel)/aff).tolist(),
                  affineRatio=float(max(aff)/min(aff)),relaxedRatio=float(max(rel)/max(min(rel),1e-15)))
  except Exception as exc:record['reason']=type(exc).__name__+': '+str(exc)[:100]
  allrows.append(record)
 return {'id':g['id'],'member':member,'graphHash':g['collagen_hash'],'n':N,'E':E,'seed':g['seed'],
   'aligned':g['aligned'],'clustered':g['clustered'],'boxScale':box,'variants':allrows,'seconds':time.time()-t}
def main():
 a=argparse.ArgumentParser();a.add_argument('archive');a.add_argument('--output',default='cpu-3d-preflight-results.json');a.add_argument('--workers',type=int,default=4);a.add_argument('--seed',type=int);args=a.parse_args()
 actual=sha(args.archive);assert actual==EXPECTED,actual
 with zipfile.ZipFile(args.archive) as z:
  jobs=[(json.loads(z.read(n)),n) for n in z.namelist() if re.search(r'/n\d+_s\d+_cluster[01]_align[01]\.json$',n)]
 assert len(jobs)==64,len(jobs)
 if args.seed is not None:jobs=[(g,n) for g,n in jobs if g['seed']==args.seed]
 start=time.time();rows=[]
 with cf.ProcessPoolExecutor(max_workers=args.workers) as ex:
  for f in cf.as_completed([ex.submit(one,j) for j in jobs]):
   g=f.result();rows.append(g);print(g['id'],[(v['variant'],v['status']) for v in g['variants']],flush=True)
 rows=sorted(rows,key=lambda x:x['id'])
 out={'archiveSha256':actual,'directions':DIRECTIONS,'unitDirections':U.tolist(),'law':'new unstressed axial central-force rest Hessian, EA=1, k=1/length; no adapters, hinges or contact; normalized total contour length; affine Dirichlet supports','gates':{'relativeMinEigenvalue':1e-9,'solverRelativeResidual':1e-8,'energyIdentity':1e-8},'variants':[list(x) for x in VARIANTS],'graphCount':len(rows),'runtimeSeconds':time.time()-start,'numpy':np.__version__,'scipy':scipy.__version__,'graphs':rows}
 with open(args.output,'w') as f:json.dump(out,f,separators=(',',':'))
if __name__=='__main__':main()
