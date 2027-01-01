# leave one law AND one architecture out. usage: unseen.py n
import sys;from lawscore import *
n=int(sys.argv[1]);L=[l for l in ['base']+ALL if os.path.exists(f'out/{l}_n{n}.done')];D={l:get(l,n) for l in L};al=pd.concat(D.values(),ignore_index=True)
S=dict(orient=P0,delta=P1,stiff=PK,both=['q2','q4','delta','K'],Konly=['K'],donly=['delta'])
fam=al.family.values;law=al.law.values;y=al.y.values;P={k:np.empty(len(al)) for k in S}
def suff(F):  # per law-architecture normal equations so each refit is cheap
    X=np.c_[np.ones(len(al)),al[F].values.astype(float)];return X
arch=np.unique(fam);ai=np.searchsorted(arch,fam);li=np.array([L.index(z) for z in law])
for k,F in S.items():
    X=suff(F);p=X.shape[1];G=np.zeros((len(L),len(arch),p,p));g=np.zeros((len(L),len(arch),p))
    np.add.at(G,(li,ai),X[:,:,None]*X[:,None,:]);np.add.at(g,(li,ai),X*y[:,None])
    for a in range(len(L)):
        for b in range(len(arch)):
            m=(li==a)&(ai==b)
            if not m.any(): continue
            GG=np.delete(np.delete(G,a,0),b,1).sum((0,1));gg=np.delete(np.delete(g,a,0),b,1).sum((0,1));N=GG[0,0];mu=GG[0]/N;sd=np.sqrt(np.maximum((np.diag(GG)-N*mu**2)/(N-1),1e-30));sd[0]=1
            Z=np.eye(p);Z[0,1:]=-mu[1:]/sd[1:];Z[range(1,p),range(1,p)]=1/sd[1:];A=Z.T@GG@Z;c=np.linalg.solve(A+np.diag([0]+[1]*(p-1)),Z.T@gg);P[k][m]=X[m]@Z@c
R={}
for l in L:
    m=law==l;q={}
    for k in S:
        e=P[k][m];yy=y[m];off=np.empty(len(yy));f=fam[m]
        for v in np.unique(f): off[f==v]=(yy[f!=v]-e[f!=v]).mean()
        q[k]=(float(r2(e,yy)),float(r2(e+off,yy)))
    R[l]=q;print(f'{l:11s} raw  '+'  '.join(f'{k} {v[0]:+.2f}' for k,v in q.items())+'  | +1 const  '+'  '.join(f'{k} {v[1]:+.2f}' for k,v in q.items()))
print('pooled over laws raw',{k:round(float(r2(P[k],y)),3) for k in S});json.dump(R,open(f'out/unseen_n{n}.json','w'))
