# site-sized redraws from fresh 36-node seeds
from analysis import *
d=load('main_n6');rng=np.random.default_rng(1);fam=sorted(d.family.unique());ix={(f,s):g.index.values for (f,s),g in d.groupby(['family','seed'])}
W=[];O=[]
for b in range(2000):
    i=np.concatenate([ix[f,s] for f in fam for s in rng.choice(np.arange(1001,1041),3,replace=False)]);q=d.loc[i].reset_index(drop=True);y=q.y.values
    O.append([r2(lofo(q,v),y) for v in SETS.values()])
O=np.array(O);n=list(SETS);k0,k1=n.index('orientation'),n.index('orientationDelta')
print('base',np.percentile(O[:,k0],[5,50,95]).round(3),'delta',np.percentile(O[:,k1],[5,50,95]).round(3),'gain',np.percentile(O[:,k1]-O[:,k0],[5,50,95]).round(3),'gain>0',(O[:,k1]>O[:,k0]).mean())
print('first of nine share',dict(zip(n,np.bincount(O.argmax(1),minlength=9)/2000)))
print('site values percentile: base',(O[:,k0]<.328).mean(),'delta',(O[:,k1]<.570).mean(),'gain',((O[:,k1]-O[:,k0])<.242).mean())
