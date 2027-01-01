"""Rest-state descriptors. No failure information enters here. usage: feats.py nets.txt out.csv [--dim 2]"""
import sys,numpy as np,csv
from multiprocessing import Pool
import os; os.environ.setdefault('OPENBLAS_NUM_THREADS','1')
def read(fn):
    f=open(fn)
    while True:
        h=f.readline().split()
        if not h: return
        _,id_,fam,seed,n,N,ne,nh,phi,*r=h;N,ne,nh=int(N),int(ne),int(nh)
        X=np.array([f.readline().split() for _ in range(N)],float);E=np.array([f.readline().split() for _ in range(ne)],float);H=np.array([f.readline().split() for _ in range(nh)],float).reshape(nh,7)
        yield id_,fam,int(seed),int(n),X,E,H
def work(a):
    id_,fam,seed,n,X,E,Hg=a;N=len(X);D=3*N;i,j=E[:,0].astype(int),E[:,1].astype(int);L,A=E[:,2],E[:,3];d=X[j]-X[i];u=d/L[:,None]
    H=np.zeros((D,D));k=.08*A/L
    V=np.zeros((len(E),D));r=np.arange(len(E))
    
    for q in range(3): V[r,3*i+q]=-u[:,q];V[r,3*j+q]=u[:,q]
    H=V.T@(V*k[:,None])
    a,b,c=(Hg[:,q].astype(int) for q in range(3));U=X[a]-X[b];W=X[c]-X[b];u2=(U**2).sum(1);v2=(W**2).sum(1)
    uv=(U*W).sum(1);cr=np.linalg.norm(np.cross(U,W),axis=1);ai=-(W-(uv/u2)[:,None]*U)/cr[:,None];ak=-(U-(uv/v2)[:,None]*W)/cr[:,None];r=np.arange(len(Hg));Vh=np.zeros((len(Hg),D))
    for q in range(3): Vh[r,3*a+q]+=ai[:,q];Vh[r,3*c+q]+=ak[:,q];Vh[r,3*b+q]-=ai[:,q]+ak[:,q]
    H+=Vh.T@(Vh*Hg[:,6][:,None])
    per=((X==0)|(X==1)).any(1);fr=np.where(~np.repeat(per,3))[0]
    lam,Q=np.linalg.eigh(H[np.ix_(fr,fr)]);floor=lam[-1]*1e-10
    deg=np.bincount(np.r_[i,j],minlength=N);Lap=np.diag(deg).astype(float);Lap[i,j]-=1;Lap[j,i]-=1
    w=A/L;w=w/w.mean();WL=np.zeros((N,N));np.add.at(WL,(i,i),w);np.add.at(WL,(j,j),w);WL[i,j]-=w;WL[j,i]-=w
    l2=np.linalg.eigvalsh(Lap)[1];wl2=np.linalg.eigvalsh(WL)[1]
    out=[]
    for ang in range(13):
        nn=np.array([[1,0,0],[0,1,0],[0,0,1],[1,1,0],[1,-1,0],[1,0,1],[1,0,-1],[0,1,1],[0,1,-1],[1,1,1],[1,1,-1],[1,-1,1],[-1,1,1]][ang],float);nn/=np.linalg.norm(nn);ua=(((X-.5)@nn)[:,None]*nn).ravel();v=H@ua;born=ua@v;f=v[fr];g=np.where(lam>floor,(Q.T@f)**2/np.where(lam>floor,lam,1),0);na=g.sum();p=g/na;pp=p[p>0];c2=(u@nn)**2
        out.append(dict(id=id_,angle=ang,born=born,relaxed=born-na,delta=na/born,q2=(L*c2).sum()/L.sum(),q4=(L*c2**2).sum()/L.sum(),entropy=-(pp*np.log(pp)).sum()/np.log(len(p)),soft=p[:int(np.ceil(len(p)/4))].sum(),lambdaEff=(p*np.log(np.maximum(lam,floor))).sum(),lam2=l2,wlam2=wl2,
            lcv=L.std()/L.mean(),lmaxrel=L.max()/L.mean(),lmean=L.mean()*(n-1),degint=deg[~per].mean(),degbnd=deg[per].mean(),bshare=per.mean(),degcv=deg[~per].std()/deg[~per].mean(),nfloppy=int((lam<=floor).sum()),nE=len(E)))
    return out
if __name__=='__main__':
    with Pool(4) as P, open(sys.argv[2],'w',newline='') as fo:
        w=None
        for o in P.imap(work,read(sys.argv[1]),chunksize=1):
            if w is None: w=csv.DictWriter(fo,o[0].keys());w.writeheader()
            w.writerows(o)
