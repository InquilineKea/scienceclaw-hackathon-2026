import numpy as np,pandas as pd,sys
SETS={'mean':[],'graph':['llam2','lwlam2'],'orientation':['q2','q4'],'born':['B'],'relaxed':['K'],'orientationDelta':['q2','q4','delta'],'orientationEntropy':['q2','q4','entropy'],'orientationK':['q2','q4','K'],'orientationAll':['q2','q4','K','entropy','soft','delta','lambdaEff']}
P0,P1=SETS['orientation'],SETS['orientationDelta']
def load(tag,keep_cens=False,work=None):
    s=pd.read_csv(tag+'.csv');f=pd.read_csv(tag+'.feat.csv');d=s.merge(f,on=['id','angle'],validate='1:1')
    if work is not None: d['work']=work.reindex(pd.MultiIndex.from_frame(d[['id','angle']])).values
    d['y']=np.log(d.work+1e-12);d['K']=np.log(d.relaxed);d['B']=np.log(d.born);d['llam2']=np.log(d.lam2);d['lwlam2']=np.log(d.wlam2)
    ok=(d.valid==1)&(d.stiffnessValid==1)
    if not keep_cens: ok&=d.censored==0
    d.attrs=dict(total=len(d),invalid=int((d.valid==0).sum()),cens=d[d.censored==1].groupby('family').size().to_dict(),dropped=int((~ok).sum()))
    return d[ok].reset_index(drop=True)
def ridge(Xt,yt,X,lam=1.):
    if Xt.shape[1]==0: return np.full(len(X),yt.mean())
    mu,sd=Xt.mean(0),Xt.std(0,ddof=1);sd=np.where(sd==0,1,sd);A=np.c_[np.ones(len(Xt)),(Xt-mu)/sd];b=np.linalg.solve(A.T@A+lam*np.diag([0]+[1]*Xt.shape[1]),A.T@yt);return np.c_[np.ones(len(X)),(X-mu)/sd]@b
def lofo(d,feats,split='family',lam=1.):
    X=d[feats].values.astype(float);y=d.y.values;g=d[split].values;p=np.empty(len(y))
    for v in np.unique(g): te=g==v;p[te]=ridge(X[~te],y[~te],X[te],lam)
    return p
r2=lambda p,y:1-((p-y)**2).sum()/((y-y.mean())**2).sum()
rmse=lambda p,y:np.sqrt(((p-y)**2).mean())
def cut_ci(d,p0,p1,B=10000,seed=0):
    """family-then-graph bootstrap of 1-RMSE1/RMSE0"""
    y=d.y.values;t=pd.DataFrame(dict(f=d.family,g=d.id,a=(p0-y)**2,b=(p1-y)**2,n=1)).groupby(['f','g']).sum()
    G=[t.loc[f].values for f in t.index.levels[0]];rng=np.random.default_rng(seed);o=[]
    for _ in range(B):
        s=np.zeros(3)
        for k in rng.integers(0,len(G),len(G)): q=G[k];s+=q[rng.integers(0,len(q),len(q))].sum(0)
        o.append(1-np.sqrt(s[1]/s[0]))
    fam=t.groupby('f').sum();gi=(t.b<t.a)
    return dict(cut=1-np.sqrt(t.b.sum()/t.a.sum()),lo=np.percentile(o,2.5),hi=np.percentile(o,97.5),fam_up=int((fam.b<fam.a).sum()),nfam=len(fam),graphs_up=int(gi.sum()),ngraph=len(t),fam={k:round(1-np.sqrt(v.b/v.a),3) for k,v in fam.iterrows()})
def primary(d,name=''):
    y=d.y.values;p0,p1=lofo(d,P0),lofo(d,P1);c=cut_ci(d,p0,p1);ok=c['cut']>=.10 and c['lo']>0 and c['fam_up']>=5
    return dict(name=name,rows=len(d),graphs=d.id.nunique(),r2_base=r2(p0,y),r2_delta=r2(p1,y),rmse0=rmse(p0,y),rmse1=rmse(p1,y),**c,PASS=ok)
