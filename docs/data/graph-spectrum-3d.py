#!/usr/bin/env python3
"""Exact 64 archived 3D graph spectra and new matched-budget dimensionless axial mechanical spectra.
No inference of preferential-attachment growth from static degree. No collagen calibration.
Usage OPENBLAS_NUM_THREADS=1 python graph-spectrum-3d.py ../13-protein-network-3d.zip
"""
import sys,hashlib,zipfile,json,re,time,math,itertools,concurrent.futures as cf
import numpy as np
from scipy.sparse import coo_matrix,diags,eye
from scipy.sparse.linalg import splu,eigsh,LinearOperator
from scipy.sparse.csgraph import connected_components, shortest_path
from scipy.linalg import eigvalsh
EXPECTED='fd0ee2be845f8ebc4081fcf90991973693c2a6b82feea0f6c1572a9be701dab6'
FREQ=np.r_[0,np.geomspace(.025,9.0,32)]
def sha(p):
 h=hashlib.sha256()
 with open(p,'rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
def one(job):
 g,member=job;X=np.array(g['x0'],dtype=float);box=max(np.ptp(X,axis=0));X=(X-X.min(0))/box;e=np.array(g['edges'],dtype=int);N=len(X);E=len(e)
 # Simple undirected topology; exact saved edge list, no endpoint/bond weights.
 A=coo_matrix((np.ones(2*E),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(N,N)).tocsr()
 deg=np.asarray(A.sum(1)).ravel();assert deg.sum()==2*E
 neigh=[set(A.indices[A.indptr[i]:A.indptr[i+1]]) for i in range(N)]
 tri=np.array([sum(len(neigh[i]&neigh[j]) for j in neigh[i])/2 for i in range(N)]);den=deg*(deg-1)/2;clust=np.divide(tri,den,out=np.zeros_like(tri),where=den>0)
 comp=connected_components(A,directed=False,return_labels=False);Dinv=diags(1/np.sqrt(deg));NL=(eye(N)-Dinv@A@Dinv).toarray();eig=np.maximum(eigvalsh(NL,check_finite=False),0)
 # Distance distribution and topology locality.
 d=shortest_path(A,directed=False,unweighted=True);off=d[np.triu_indices(N,k=1)];finite=off[np.isfinite(off)]
 orddeg=np.sort(deg);gini=float((2*np.dot(np.arange(1,N+1),orddeg)/(N*orddeg.sum()))-(N+1)/N)
 eldeg=np.r_[deg[e[:,0]],deg[e[:,1]]];erdeg=np.r_[deg[e[:,1]],deg[e[:,0]]];assort=float(np.corrcoef(eldeg,erdeg)[0,1]) if np.std(eldeg)>0 else None
 vr=eig[1:];P=vr/vr.sum();entropy=float(-np.sum(P[P>0]*np.log(P[P>0]))/np.log(N-1));idx=np.arange(1,N+1);fit=(idx>=math.ceil(.05*N))&(idx<=math.floor(.5*N))&(eig>0);slope=float(np.polyfit(np.log(idx[fit]),np.log(eig[fit]),1)[0])
 frac=(X-X.min(0))/np.ptp(X,axis=0);bd=np.min(np.minimum(frac,1-frac),axis=1);fixed=np.argsort(bd,kind='stable')[:math.ceil(.30*N)]
 # Graph normalized Laplacian and physical K have independent spectra.
 delta=X[e[:,1]]-X[e[:,0]];L=np.linalg.norm(delta,axis=1);n=delta/L[:,None];F=n.T@n/E;assert np.max(abs(F-np.asarray(g['metrics']['fabric_tensor'])))<1e-10
 cols=np.column_stack([3*e[:,0,None]+np.arange(3),3*e[:,1,None]+np.arange(3)]).ravel();B=coo_matrix((np.column_stack([-n,n]).ravel(),(np.repeat(np.arange(E),6),cols)),shape=(E,3*N)).tocsr();free=np.setdiff1d(np.arange(3*N),(3*fixed[:,None]+np.arange(3)).ravel())
 C=B[:,free];K=(C.T@diags(1/(L*L.sum()))@C).tocsc();M=eye(len(free),format='csc')/N;D=.05*M+.01*K
 result=dict(id=g['id'],member=member,hash=g['collagen_hash'],n=N,E=E,seed=g['seed'],aligned=g['aligned'],clustered=g['clustered'],componentCount=int(comp),degreeHistogram={str(int(x)):int(sum(deg==x)) for x in np.unique(deg)},degreeMean=float(deg.mean()),degreeCV=float(deg.std()/deg.mean()),maxDegree=int(max(deg)),degreeGini=gini,degreeCentralization=float(np.sum(max(deg)-deg)/((N-1)*(N-2))),assortativity=assort,clustering=float(clust.mean()),transitivity=float(tri.sum()/den.sum()),cycleRank=E-N+int(comp),lambda2=float(eig[1]),largestLambda=float(eig[-1]),spectralEntropy=entropy,lowEndLogRankSlope=slope,avgShortestPath=float(finite.mean()),diameter=int(finite.max()),pathConnectivityFraction=len(finite)/len(off),graphSpectrum=np.round(eig,8).tolist(),fabricGap=float(np.linalg.eigvalsh(F)[-1]-np.linalg.eigvalsh(F)[0]),fixedNodes=fixed.tolist(),mechanicalStatus='failed',coords=np.round(X,6).tolist(),edges=e.tolist(),localDegree=deg.astype(int).tolist(),localClustering=np.round(clust,4).tolist())
 try:
  lu=splu(K);v0=np.ones(len(free));vec=LinearOperator(K.shape,matvec=lu.solve,dtype=float)
  val,V=eigsh(K,k=16,M=M,sigma=0,which='LM',OPinv=vec,v0=v0,tol=1e-8);val.sort();maxVal=float(eigsh(K,k=1,M=M,which='LA',v0=v0,return_eigenvectors=False,tol=1e-7)[0])
  if val[0]/maxVal <1e-9:raise RuntimeError('rank gate')
  freeNodes=np.setdiff1d(np.arange(N),fixed);ports=[]
  for tar in [[.25,.5,.5],[.75,.5,.5],[.5,.25,.5],[.5,.75,.5]]:
   q=freeNodes[np.argsort(np.linalg.norm(frac[freeNodes]-tar,axis=1))];ports.append(next(int(i) for i in q if i not in ports))
  P=np.zeros((len(free),8));lookup={int(v):i for i,v in enumerate(free)}
  for i,node in enumerate(ports):
   for j,a in enumerate([0,2]):P[lookup[3*node+a],2*i+j]=1.
  resp=[];errors=[]
  for w in FREQ:
   H=(K-w*w*M+1j*w*D).tocsc();u=splu(H).solve(P.astype(complex));errors.append(float(np.max(np.linalg.norm(H@u-P,axis=0))))
   resp.append(P.T@u)
  if max(errors)>1e-6:raise RuntimeError('dynamic residual')
  resp=np.array(resp);mag=np.linalg.norm(resp,axis=(1,2));cross=np.linalg.norm(resp[:,~np.eye(8,dtype=bool)],axis=1);j=int(np.argmax(mag[1:])+1)
  result.update(mechanicalStatus='accepted',massTotal=1,materialBudget=1,mechanicalOmega=np.sqrt(val).tolist(),omegaMin=float(np.sqrt(val[0])),omega16=float(np.sqrt(val[-1])),omegaRatio=float(np.sqrt(val[-1]/val[0])),portNodes=ports,frequency=FREQ.tolist(),responseNorm=mag.tolist(),offDiagonalNorm=cross.tolist(),sampledPeakFrequency=float(FREQ[j]),sampledPeakToStatic=float(mag[j]/mag[0]),maxResponseResidual=max(errors))
 except Exception as exc:result['mechanicalReason']=str(exc)[:160]
 return result
def main():
 src=sys.argv[1];assert sha(src)==EXPECTED
 with zipfile.ZipFile(src) as z:jobs=[(json.loads(z.read(n)),n) for n in z.namelist() if re.search(r'/n\d+_s\d+_cluster[01]_align[01]\.json$',n)]
 assert len(jobs)==64;start=time.time();rows=[]
 with cf.ProcessPoolExecutor(max_workers=4) as pool:
  for f in cf.as_completed([pool.submit(one,j) for j in jobs]):
   r=f.result();rows.append(r);print(r['id'],round(r['lambda2'],4),round(r['clustering'],3),r['mechanicalStatus'],r.get('omegaMin'),flush=True)
 rows.sort(key=lambda r:r['id']);out={'archiveSha256':EXPECTED,'model':'Unweighted normalized graph Laplacian; separate mechanical model: EA=1/total contour length; M=I/N, D=.05M+.01K, shell30, four collocated 2-axis spatial ports; 33 common frequencies. Dimensionless, no biological calibration.','frequency':FREQ.tolist(),'rows':rows,'runtimeSeconds':time.time()-start}
 open('graph-spectrum-3d-full.json','w').write(json.dumps(out,separators=(',',':')))
 print('total',len(rows),'accepted',sum(r['mechanicalStatus']=='accepted' for r in rows),'seconds',out['runtimeSeconds'])
if __name__=='__main__':main()
