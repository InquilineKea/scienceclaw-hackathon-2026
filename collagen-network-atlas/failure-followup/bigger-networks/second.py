import sys;from analysis import *
sizes=[t for t in sys.argv[1:]];D={t:load(t) for t in sizes};site=load('orig36');rng=np.random.default_rng(0)
def cross(tr,te,feats,hold):
    X=te[feats].values.astype(float);p=np.empty(len(te))
    if not hold: return ridge(tr[feats].values.astype(float),tr.y.values,X)
    for v in te.family.unique(): m=(te.family==v).values;q=tr[tr.family!=v];p[m]=ridge(q[feats].values.astype(float),q.y.values,X[m])
    return p
for t,d in D.items():
    y=d.y.values;d['gmean']=d.groupby('id').delta.transform('mean');d['cellmean']=d.groupby(['family','angle']).delta.transform('mean')
    print('=====',t,'rows',len(d),'graphs',d.id.nunique(),'sd y %.3f'%y.std())
    B={**SETS,'density/length':['degint','lcv','lmaxrel'],'orient+density/length':['q2','q4','degint','lcv','lmaxrel'],'orient+density/length+delta':['q2','q4','degint','lcv','lmaxrel','delta'],'delta only':['delta'],'orient+graph mean delta':['q2','q4','gmean'],'orient+cell mean delta (leaks nothing, delta is at rest)':['q2','q4','cellmean']}
    for k,v in B.items(): p=lofo(d,v);print(f'  {k:56s} family {r2(p,y):+.3f} rmse {rmse(p,y):.3f} seed {r2(lofo(d,v,"seed"),y):+.3f}')
    base=rmse(lofo(d,P0),y)
    for nm,key in [('perm angles within graph',['id']),('swap seeds in family+angle',['family','angle'])]:
        o=[]
        for _ in range(100): d['sh']=d.groupby(key).delta.transform(lambda s:rng.permutation(s.values));p=lofo(d,['q2','q4','sh']);o.append((r2(p,y),1-rmse(p,y)/base))
        o=np.array(o);print(f'  control {nm:30s} R2 median {np.median(o[:,0]):+.3f} max {o[:,0].max():+.3f} | rmse cut median {np.median(o[:,1]):+.3f}')
    r=d.copy()
    for c in ['y','delta','q2','q4']: r[c]=r[c]-r.groupby(['family','angle'])[c].transform('mean')
    from numpy.linalg import lstsq
    Q=r[['q2','q4']].values;res=lambda v:v-Q@lstsq(Q,v,rcond=None)[0];a,b=res(r.y.values),res(r.delta.values)
    pf={f:round(np.corrcoef(a[(d.family==f).values],b[(d.family==f).values])[0,1],2) for f in d.family.unique()}
    print('  same family, same angle: corr(log work, delta | q2,q4) %.3f'%np.corrcoef(a,b)[0,1],pf,'| share of y variance between family-angle cells %.2f'%(1-r.y.var()/d.y.var()))
    na=d[d.family!='aligned'].reset_index(drop=True);x=primary(na);print('  aligned removed: R2 %.3f -> %.3f cut %.3f [%.3f,%.3f] fam %d/6'%(x['r2_base'],x['r2_delta'],x['cut'],x['lo'],x['hi'],x['fam_up']))
    c=load(t,keep_cens=True);x=primary(c);print('  censored kept at cap: R2 %.3f -> %.3f cut %.3f [%.3f,%.3f] fam %d/7'%(x['r2_base'],x['r2_delta'],x['cut'],x['lo'],x['hi'],x['fam_up']))
    for lab,tr in [('site 247 rows',site),('fresh 36',D.get('main_n6'))]:
        if tr is None or (lab=='fresh 36' and t=='main_n6'): continue
        for hold in (False,True):
            p0,p1=cross(tr,d,P0,hold),cross(tr,d,P1,hold);c=cut_ci(d,p0,p1,2000);s0,s1=[p-(p-y).mean() for p in (p0,p1)];cs=cut_ci(d,s0,s1,2000)
            print('  train %-13s %-15s raw R2 %+.3f -> %+.3f cut %.3f [%.3f,%.3f] fam %d | offset %+.3f/%+.3f removed: R2 %+.3f -> %+.3f cut %.3f [%.3f,%.3f]'%(lab,'family held out' if hold else 'all families',r2(p0,y),r2(p1,y),c['cut'],c['lo'],c['hi'],c['fam_up'],(p0-y).mean(),(p1-y).mean(),r2(s0,y),r2(s1,y),cs['cut'],cs['lo'],cs['hi']))
