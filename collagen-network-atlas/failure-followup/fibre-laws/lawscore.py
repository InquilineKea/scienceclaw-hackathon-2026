import sys,os,json;from analysis import *
A=['early','late','broad','energy','bundle','plastic','oneatatime','linear','threephase','wlc','nobuckle'];Bx=['hooke','bend10','bend01','weld','ropes'];C=['real','burla'];ALL=A+Bx+C
FE={'hooke':'hooke','bend10':'bend10','bend01':'bend01','weld':'weld','burla':'burla','bend100':'bend100'}
PK=['q2','q4','K']
def get(l,n):
    s=pd.read_csv(f'out/{l}_n{n}.csv');f=pd.read_csv(f'out/feat_{FE.get(l,"base")}_n{n}.csv');d=s.merge(f,on=['id','angle'])
    if l=='toevar': d['relaxed']*=d.toeFactor
    if l=='ropes': d['relaxed']=d.stiffness;d['delta']=1-d.stiffness/(.0048*d.q4)
    d['y']=np.log(d.work+1e-12);d['K']=np.log(d.relaxed);tot=len(d);inv=(d.valid==0).mean();cen=(d.censored==1).mean();d=d[(d.valid==1)&(d.stiffnessValid==1)&(d.censored==0)].reset_index(drop=True);d['law']=l;d.attrs=dict(inv=inv,cen=cen);return d
def frozen(tr,te,F,offset):
    p=np.empty(len(te));X=te[F].values.astype(float);y=te.y.values;fa=te.family.values
    for v in np.unique(fa):
        q=tr[tr.family!=v];m=fa==v;b=ridge(q[F].values.astype(float),q.y.values,X);p[m]=b[m]+(offset and (y[~m]-b[~m]).mean())
    return p
def boot(te,ps,B=2000,seed=0):
    """architecture, then network, bootstrap of R2 for each prediction; returns draws"""
    y=te.y.values;t=pd.DataFrame({f'e{i}':(p-y)**2 for i,p in enumerate(ps)}|dict(f=te.family,g=te.id,n=1,s=y,ss=y*y)).groupby(['f','g']).sum();G=[t.loc[f].values for f in t.index.levels[0]];rng=np.random.default_rng(seed);k=len(ps);o=[]
    for _ in range(B):
        s=0
        for a in rng.integers(0,len(G),len(G)): q=G[a];s=s+q[rng.integers(0,len(q),len(q))].sum(0)
        tss=s[k+2]-s[k+1]**2/s[k];o.append(1-s[:k]/tss)
    return np.array(o)
def score(l,n,base):
    d=get(l,n);y=d.y.values;R=lambda p:float(r2(p,y));ref={k:lofo(d,v) for k,v in dict(orient=P0,delta=P1,stiff=PK,Konly=['K'],donly=['delta']).items()};fz={k:frozen(base,d,v,True) for k,v in dict(orient=P0,delta=P1,stiff=PK).items()};fr={k:frozen(base,d,v,False) for k,v in dict(delta=P1,stiff=PK).items()}
    o=boot(d,[ref['orient'],ref['delta'],fz['delta'],ref['stiff']]);q=lambda v:[float(z) for z in np.percentile(v,[2.5,97.5])]
    out=dict(law=l,n=n*n,rows=len(d),nets=int(d.id.nunique()),inv=float(d.attrs['inv']),cen=float(d.attrs['cen']),sdy=float(y.std()),mdelta=float(d.delta.mean()),**{'refit_'+k:R(p) for k,p in ref.items()},**{'frozen_'+k:R(p) for k,p in fz.items()},**{'raw_'+k:R(p) for k,p in fr.items()},gain_ci=q(o[:,1]-o[:,0]),refit_ci=q(o[:,1]),frozen_ci=q(o[:,2]),dvsK_ci=q(o[:,1]-o[:,3]),shift=float((y-fr['delta']).mean()))
    out['ok']=bool(out['refit_delta']>=.30 and out['refit_delta']-out['refit_orient']>=.15 and out['gain_ci'][0]>0 and out['frozen_delta']>=.30);return out
if __name__=='__main__':
    n=int(sys.argv[1]);laws=sys.argv[2:] or ALL;base=get('base',n)
    for l in laws:
        if not os.path.exists(f'out/{l}_n{n}.done'): continue
        r=score(l,n,base);json.dump(r,open(f'out/score_{l}_n{n}.json','w'))
        print(f"{l:11s} {r['n']} refit: orient {r['refit_orient']:+.2f} +delta {r['refit_delta']:+.2f} +stiff {r['refit_stiff']:+.2f} (K only {r['refit_Konly']:+.2f}, delta only {r['refit_donly']:+.2f}) gain CI [{r['gain_ci'][0]:.2f},{r['gain_ci'][1]:.2f}] | frozen+const delta {r['frozen_delta']:+.2f} [{r['frozen_ci'][0]:.2f},{r['frozen_ci'][1]:.2f}] stiff {r['frozen_stiff']:+.2f} | raw delta {r['raw_delta']:+.2f} stiff {r['raw_stiff']:+.2f} | sd {r['sdy']:.2f} md {r['mdelta']:.2f} inv {r['inv']:.3f} cen {r['cen']:.2f} {'OK' if r['ok'] else 'FAIL'}")
