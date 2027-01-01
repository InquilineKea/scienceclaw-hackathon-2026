"""delta, K, Born at rest for a law with rest axial tangent `tan` and bending multiplier `bend`. usage: featlaw.py nets out tan bend"""
import sys,csv,numpy as np
from multiprocessing import Pool
from feats import read
tan,bend=float(sys.argv[3]),float(sys.argv[4])
def work(a):
    id_,fam,seed,n,X,E,Hg=a;N=len(X);D=2*N;i,j=E[:,0].astype(int),E[:,1].astype(int);L,A=E[:,2],E[:,3];u=(X[j]-X[i])/L[:,None];k=tan*A/L;V=np.zeros((len(E),D));r=np.arange(len(E))
    V[r,2*i]=-u[:,0];V[r,2*i+1]=-u[:,1];V[r,2*j]=u[:,0];V[r,2*j+1]=u[:,1];H=V.T@(V*k[:,None])
    a,b,c=(Hg[:,q].astype(int) for q in range(3));U=X[a]-X[b];W=X[c]-X[b];u2=(U**2).sum(1);v2=(W**2).sum(1);ai=np.c_[U[:,1]/u2,-U[:,0]/u2];ak=np.c_[-W[:,1]/v2,W[:,0]/v2];r=np.arange(len(Hg));Vh=np.zeros((len(Hg),D))
    for q in (0,1): Vh[r,2*a+q]+=ai[:,q];Vh[r,2*c+q]+=ak[:,q];Vh[r,2*b+q]-=ai[:,q]+ak[:,q]
    H+=bend*(Vh.T@(Vh*Hg[:,6][:,None]))
    per=((X==0)|(X==1)).any(1);fr=np.where(~np.repeat(per,2))[0];lam,Q=np.linalg.eigh(H[np.ix_(fr,fr)]);fl=lam[-1]*1e-10;out=[]
    for ang in range(0,180,15):
        t=np.deg2rad(ang);nn=np.array([np.cos(t),np.sin(t)]);ua=(((X-.5)@nn)[:,None]*nn).ravel();v=H@ua;born=ua@v;f=v[fr];na=np.where(lam>fl,(Q.T@f)**2/np.where(lam>fl,lam,1),0).sum();c2=(u@nn)**2
        out.append(dict(id=id_,angle=ang,born=born,relaxed=born-na,delta=na/born,q2=(L*c2).sum()/L.sum(),q4=(L*c2**2).sum()/L.sum()))
    return out
if __name__=='__main__':
    with Pool(4) as P,open(sys.argv[2],'w',newline='') as fo:
        w=None
        for o in P.imap(work,read(sys.argv[1]),chunksize=4):
            if w is None: w=csv.DictWriter(fo,o[0].keys());w.writeheader()
            w.writerows(o)
