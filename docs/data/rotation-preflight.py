#!/usr/bin/env python3
"""Exact-archive rotation parity and fixture reselection on four seed-41 graphs.
New axial static surrogate; no time/biological inference. np/scipy required.
Usage: python rotation-preflight.py ../13-protein-network-3d.zip
"""
import sys,json,math,hashlib,zipfile,re,numpy as np,itertools
from scipy.sparse import coo_matrix,diags
from scipy.sparse.linalg import splu,eigsh,LinearOperator
EXPECTED='fd0ee2be845f8ebc4081fcf90991973693c2a6b82feea0f6c1572a9be701dab6'
def hash_file(path):
 h=hashlib.sha256()
 with open(path,'rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
directions=np.array([v for v in itertools.product([-1.,0.,1.],repeat=3) if any(v) and next(x for x in v if x)!=-1])
directions/=np.linalg.norm(directions,axis=1)[:,None]
def mask(X):
 frac=(X-X.min(0))/np.ptp(X,axis=0);d=np.min(np.minimum(frac,1-frac),axis=1)
 return np.argsort(d,kind='stable')[:math.ceil(.15*len(X))]
def energy(X,e,fixed,U):
 n0=len(X);delta=X[e[:,1]]-X[e[:,0]];L=np.linalg.norm(delta,axis=1);n=delta/L[:,None];E=len(e)
 cols=np.column_stack([3*e[:,0,None]+np.arange(3),3*e[:,1,None]+np.arange(3)]).ravel();B=coo_matrix((np.column_stack([-n,n]).ravel(),(np.repeat(np.arange(E),6),cols)),shape=(E,3*n0)).tocsr()
 k=1/L;d=L[:,None]*(n@U.T)**2;free=np.setdiff1d(np.arange(3*n0),(3*fixed[:,None]+np.arange(3)).ravel());A=B[:,free]
 H=(A.T@diags(k)@A).tocsc();lu=splu(H);rhs=-(A.T@(k[:,None]*d));u=lu.solve(rhs)
 mi=float(eigsh(H,k=1,sigma=0,which='LM',OPinv=LinearOperator(H.shape,matvec=lu.solve,dtype=float),return_eigenvectors=False,v0=np.ones(len(free)))[0])
 ma=float(eigsh(H,k=1,which='LA',return_eigenvectors=False,v0=np.ones(len(free)))[0])
 residual=float(np.max(np.linalg.norm(H@u-rhs,axis=0)/np.maximum(1e-12,np.linalg.norm(rhs,axis=0))))
 rel=np.sum(k[:,None]*(d+A@u)**2,axis=0)/L.sum();aff=np.sum(k[:,None]*d*d,axis=0)/L.sum()
 identity=float(np.max(abs(aff-rel-np.sum(u*rhs,axis=0)/L.sum())))
 if mi/ma<1e-9 or residual>1e-8 or identity>1e-8: raise RuntimeError(f'gate failure {mi/ma} {residual} {identity}')
 return rel
def rotation(deg):
 a=np.ones(3)/math.sqrt(3);q=math.radians(deg);x,y,z=a;C=np.array([[0,-z,y],[z,0,-x],[-y,x,0]]);return np.eye(3)*math.cos(q)+(1-math.cos(q))*np.outer(a,a)+math.sin(q)*C
def shape_err(a,b):return float(np.sqrt(np.mean((a/a.mean()-b/b.mean())**2)))
def main():
 src=sys.argv[1];assert hash_file(src)==EXPECTED;rows=[]
 with zipfile.ZipFile(src) as f:
  names=[n for n in f.namelist() if re.search(r'/n1024_s41_cluster[01]_align[01]\.json$',n)]
  assert len(names)==4
  for name in names:
   g=json.loads(f.read(name));X=np.array(g['x0'],dtype=float);X=(X-X.mean(0))/max(np.ptp(X,axis=0));e=np.array(g['edges']);fixed=mask(X);base=energy(X,e,fixed,directions)
   for angle in [0,15,30,45,60,90]:
    R=rotation(angle);Y=X@R.T # preserve initial scalar scale; do NOT renormalize rotated bounding box
    gauge=energy(Y,e,fixed,directions@R.T);material=energy(Y,e,fixed,directions);equiv=energy(X,e,fixed,directions@R);fixture=mask(Y);fixture_ener=energy(Y,e,fixture,directions)
    diff=lambda a,b:float(np.max(np.abs(a-b))/max(np.max(abs(b)),1e-12))
    out=dict(id=g['id'],hash=g['collagen_hash'],angle=angle,rotation=R.tolist(),gaugeMaxRelativeError=diff(gauge,base),relativeLoadEquivalenceError=diff(material,equiv),fixtureSupportJaccard=len(set(fixed)&set(fixture))/len(set(fixed)|set(fixture)),materialVsBaseShapeRMSE=shape_err(material,base),reselectVsFixedShapeRMSE=shape_err(fixture_ener,material),base=base.tolist(),materialFixedNodes=material.tolist(),worldReselectedNodes=fixture_ener.tolist(),fixedNodeIds=fixed.tolist(),reselectedNodeIds=fixture.tolist())
    rows.append(out);print(g['id'],angle,out['gaugeMaxRelativeError'],out['fixtureSupportJaccard'],out['reselectVsFixedShapeRMSE'])
 out={'archiveSha256':EXPECTED,'directionVectors':directions.tolist(),'rotationAxis':[1/math.sqrt(3)]*3,'supportQuota':.15,'gates':'same as cpu-3d-preflight','rows':rows}
 open('rotation-preflight-results.json','w').write(json.dumps(out,separators=(',',':')))
 print('Cases',len(rows),'gauge max',max(r['gaugeMaxRelativeError'] for r in rows),'relative load equivalence max',max(r['relativeLoadEquivalenceError'] for r in rows))
if __name__=='__main__':main()
