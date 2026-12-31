#!/usr/bin/env python3
"""Degree-preserving progressive rewiring of 4 exact 512-node seed-41 archived networks.
New axial, unit nodal mass and proportional damping surrogate; dimensionless. No original biological dynamics.
Usage: OPENBLAS_NUM_THREADS=1 python connectivity-rewire-preflight.py ../13-protein-network-3d.zip
"""
import json,sys,math,zipfile,hashlib,re,time,itertools,concurrent.futures as cf,numpy as np
from scipy.spatial import cKDTree
from scipy.sparse import coo_matrix,diags,eye
from scipy.sparse.linalg import splu,eigsh,LinearOperator
from scipy.sparse.csgraph import connected_components
EXPECTED='fd0ee2be845f8ebc4081fcf90991973693c2a6b82feea0f6c1572a9be701dab6'
DOSES=[0,.02,.05,.10,.20,.40]
def sha(p):
 h=hashlib.sha256()
 with open(p,'rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
def key(a,b):return (min(a,b),max(a,b))
def metrics(X,es):
 e=np.array(sorted(es));d=X[e[:,1]]-X[e[:,0]];L=np.linalg.norm(d,axis=1);n=d/L[:,None];return L,n.T@n/len(e)
def makeK(X,es,fixed):
 e=np.array(sorted(es));d=X[e[:,1]]-X[e[:,0]];L=np.linalg.norm(d,axis=1);n=d/L[:,None];E=len(e);N=len(X)
 cols=np.column_stack([3*e[:,0,None]+np.arange(3),3*e[:,1,None]+np.arange(3)]).ravel();B=coo_matrix((np.column_stack([-n,n]).ravel(),(np.repeat(np.arange(E),6),cols)),shape=(E,3*N)).tocsr()
 free=np.setdiff1d(np.arange(3*N),(3*fixed[:,None]+np.arange(3)).ravel());A=B[:,free]
 # Equal EA. Normalize total contour length budget by rescaling all energies to reference later, not changing individual rest lengths.
 H=(A.T@diags(1/L)@A).tocsc();return H,free,L.sum()
def spectrum(H,k=13):
 lu=splu(H);v0=np.ones(H.shape[0]);val,V=eigsh(H,k=k,sigma=0,which='LM',OPinv=LinearOperator(H.shape,matvec=lu.solve,dtype=float),v0=v0,tol=1e-9)
 i=np.argsort(val);val=val[i];V=V[:,i];maxeig=float(eigsh(H,k=1,which='LA',return_eigenvectors=False,v0=v0,tol=1e-7)[0])
 if val[0]/maxeig<1e-9:raise RuntimeError('rank gate')
 res=float(np.max(np.linalg.norm(H@V-V*val,axis=0)/np.maximum(np.abs(val),1e-12)))
 if res>1e-6:raise RuntimeError('mode residual '+str(res))
 return val,V,maxeig,res
def transfer(H,B,ws):
 I=eye(H.shape[0],format='csc');D=.05*I+.01*H
 G=[]
 for w in ws:
  z=splu((H-w*w*I+1j*w*D).tocsc()).solve(B.astype(complex))
  G.append(B.T@z)
 return np.array(G)
def basis_transfer(H,B,ws,V):
 K=V.T@(H@V);I=np.eye(K.shape[0]);D=.05*I+.01*K;P=V.T@B
 return np.array([P.T@np.linalg.solve(K-w*w*I+1j*w*D,P) for w in ws])
def err(A,B):return float(np.linalg.norm(A-B)/max(np.linalg.norm(B),1e-30))
def complex_json(a):return np.stack((a.real,a.imag),axis=-1).tolist()
def run(job):
 g,member=job;seed=20261231; rng=np.random.default_rng(seed);X=np.asarray(g['x0']);X=(X-X.min(0))/max(np.ptp(X,axis=0));N=len(X);original={key(*e) for e in g['edges']};es=set(original);E=len(es)
 deg=[set() for i in range(N)]
 for a,b in es:deg[a].add(b);deg[b].add(a)
 degree0=np.array([len(x) for x in deg]);L0,F0=metrics(X,es);total0=L0.sum();Fsum=F0*E;total=total0
 nbr=cKDTree(X).query(X,k=16)[1][:,1:]
 frac=(X-X.min(0))/np.ptp(X,axis=0);fixed=np.argsort(np.min(np.minimum(frac,1-frac),axis=1),kind='stable')[:math.ceil(.30*N)]
 sourceK,free,baseL=makeK(X,es,fixed);val,V,_,_=spectrum(sourceK);V=V[:,:12]
 # Four distinct spatial ports, each force in x and z; no port changes after rewire.
 freeNodes=np.setdiff1d(np.arange(N),fixed);ports=[]
 for t in [[.25,.5,.5],[.75,.5,.5],[.5,.25,.5],[.5,.75,.5]]:
  idx=freeNodes[np.argsort(np.linalg.norm(frac[freeNodes]-t,axis=1))]
  ports.append(next(int(i) for i in idx if i not in ports))
 B=np.zeros((len(free),2*len(ports)));lookup={int(v):i for i,v in enumerate(free)}
 for i,node in enumerate(ports):
  for j,axis in enumerate([0,2]):B[lookup[3*node+axis],i*2+j]=1
 ws=np.unique(np.round(np.concatenate([np.sqrt(val[:8])*f for f in [.85,1,1.15]]),9));src=transfer(sourceK,B,ws);static=transfer(sourceK,B,[0])[0]
 def pair(a,b):
  d=X[b]-X[a];l=np.linalg.norm(d);n=d/l;return l,np.outer(n,n)
 def remove(a,b):es.remove(key(a,b));deg[a].remove(b);deg[b].remove(a)
 def insert(a,b):es.add(key(a,b));deg[a].add(b);deg[b].add(a)
 changed=0;attempts=0;accepted=0;history=[];rows=[]
 for target in DOSES:
  while changed/E<target and attempts<200000:
   attempts+=1;a=int(rng.integers(N));c=int(rng.choice(nbr[a]));b=int(rng.choice(sorted(deg[a])));d=int(rng.choice(sorted(deg[c])))
   if len({a,b,c,d})<4 or key(a,d) in es or key(c,b) in es:continue
   l1,f1=pair(a,b);l2,f2=pair(c,d);l3,f3=pair(a,d);l4,f4=pair(c,b)
   if not (.8<=l3/l2<=1.25 and .8<=l4/l1<=1.25):continue
   newL=total-l1-l2+l3+l4;newF=Fsum-f1-f2+f3+f4
   if abs(newL/total0-1)>.01 or np.linalg.norm(newF/E-F0)> .02:continue
   changed-=sum(k not in original for k in [key(a,b),key(c,d)]);changed+=sum(k not in original for k in [key(a,d),key(c,b)])
   remove(a,b);remove(c,d);insert(a,d);insert(c,b);Fsum=newF;total=newL;accepted+=1;history.append([a,b,c,d])
  assert changed==len(es-original)
  assert E==len(es) and np.array_equal(degree0,[len(x) for x in deg])
  L,F=metrics(X,es);elist=np.array(sorted(es))
  comp=connected_components(coo_matrix((np.ones(2*E),(np.concatenate([elist[:,0],elist[:,1]]),np.concatenate([elist[:,1],elist[:,0]]))),shape=(N,N)).tocsr(),directed=False,return_labels=False)
  row=dict(target=target,rewiredFraction=changed/E,acceptedSwaps=accepted,attempts=attempts,componentCount=int(comp),lengthBudgetRatio=float(L.sum()/total0),fabricFrobeniusDifference=float(np.linalg.norm(F-F0)),lengthQuantileRelativeDiff=(np.quantile(L,[.1,.5,.9])/np.quantile(L0,[.1,.5,.9])-1).tolist(),edgeList=elist.tolist(),status='failed',gateReached=changed/E>=target)
  if comp!=1 or not row['gateReached']:row['reason']='connectivity/rewiring dose';rows.append(row);continue
  try:
   K,fr,l=makeK(X,es,fixed);assert np.array_equal(free,fr);K=K*(total0/l) # total EA contour budget matched
   v,Q,_,res=spectrum(K);Q=Q[:,:12];sing=np.linalg.svd(V.T@Q,compute_uv=False);t=transfer(K,B,ws);fixedPred=basis_transfer(K,B,ws,V);targetPred=basis_transfer(K,B,ws,Q)
   mask=~np.eye(B.shape[1],dtype=bool);staticArray=np.broadcast_to(static,t.shape)
   row.update(status='accepted',eigenvalues=v.tolist(),eigenResidual=res,subspaceRetention=float(np.mean(sing**2)),maxPrincipalAngleDeg=float(np.degrees(np.arccos(np.clip(min(sing),0,1)))),boundaryEigGap=float((v[12]-v[11])/v[11]),directSourceResponseError=err(src,t),sourceStaticResponseError=err(staticArray,t),offDiagonalResponseError=err(src[:,mask],t[:,mask]),frozenSourceBasisError=err(fixedPred,t),targetLowBasisError=err(targetPred,t),sourceModeAmplitudeError=float(np.linalg.norm(abs(src)-abs(t))/np.linalg.norm(abs(t))),targetResponse=complex_json(t),frozenBasisResponse=complex_json(fixedPred),targetLowBasisResponse=complex_json(targetPred))
  except Exception as exc:row['reason']=str(exc)
  rows.append(row)
 return dict(id=g['id'],archiveMember=member,graphHash=g['collagen_hash'],seed=g['seed'],rewiringSeed=seed,n=N,E=E,aligned=g['aligned'],clustered=g['clustered'],fixedNodes=fixed.tolist(),ports=ports,portAxes=['x','z'],sourceEigenvalues=val.tolist(),frequency=ws.tolist(),sourceResponse=complex_json(src),sourceStatic=complex_json(static),swaps=history,rows=rows)
def main():
 p=sys.argv[1];assert sha(p)==EXPECTED
 with zipfile.ZipFile(p) as z:jobs=[(json.loads(z.read(n)),n) for n in z.namelist() if re.search(r'/n512_s41_cluster[01]_align[01]\.json$',n)]
 assert len(jobs)==4
 start=time.time();result=[]
 with cf.ProcessPoolExecutor(max_workers=4) as pool:
  for f in cf.as_completed([pool.submit(run,j) for j in jobs]):
   x=f.result();result.append(x);print(x['id'],[(r['target'],r['rewiredFraction'],r['status'],r.get('directSourceResponseError'),r.get('subspaceRetention')) for r in x['rows']],flush=True)
 out={'archiveSha256':EXPECTED,'model':'Central bars equal EA normalized total contour budget, unit nodal mass, proportional damping D=.05I+.01K, 4 local collocated ports of x,z unit forces/sensors; frozen source frequencies around first 8 supported eigenfrequencies. Synthetic dimensionless model, not biological dynamics.','degreePreserving':True,'lengthBudgetTolerance':.01,'fabricFrobeniusTolerance':.02,'localCandidateNeighbors':15,'perEdgeLengthRatioBounds':[.8,1.25],'support':'fixed shell30 source IDs','rank':12,'targetDoses':DOSES,'graphs':sorted(result,key=lambda x:x['id']),'runtimeSeconds':time.time()-start}
 open('connectivity-rewire-preflight-results.json','w').write(json.dumps(out,separators=(',',':')))
 print('completed seconds',out['runtimeSeconds'])
if __name__=='__main__':main()
