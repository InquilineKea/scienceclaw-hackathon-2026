from analysis import *
rng=np.random.default_rng(0)
for n in (10,14,20):
    d=load(f'arch_n{n}');y=d.y.values
    fab=d.groupby('family').q2.agg(lambda v:v.max()-v.min());lowfam=fab[fab<.25].index;q=d[d.family.isin(lowfam)].reset_index(drop=True);r=primary(q)
    print(n*n,'weakly aligned half only:',q.family.nunique(),'arch, R2 %.3f -> %.3f cut %.3f [%.3f,%.3f]'%(r['r2_base'],r['r2_delta'],r['cut'],r['lo'],r['hi']),'q2+q4+K %.3f'%r2(lofo(q,['q2','q4','K']),q.y.values),'| flat (censor kept) %.3f'%r2(lofo(load(f"arch_n{n}",keep_cens=True),P1),load(f"arch_n{n}",keep_cens=True).y.values))
    o=[]
    for _ in range(30): d['sh']=d.groupby(['family','angle']).delta.transform(lambda s:rng.permutation(s.values));o.append(r2(lofo(d,['q2','q4','sh']),y))
    w=[]
    for _ in range(30): d['sh']=d.groupby('id').delta.transform(lambda s:rng.permutation(s.values));w.append(r2(lofo(d,['q2','q4','sh']),y))
    print('   delta swapped between sister networks R2 %.3f; shuffled over angles %.3f; real %.3f'%(np.median(o),np.median(w),r2(lofo(d,P1),y)))
