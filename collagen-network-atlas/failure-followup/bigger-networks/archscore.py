import sys;from analysis import *
for n in sys.argv[1:]:
    d=load(f'arch_n{n}');tr=load(f'main_n{n}');site=load('orig36');y=d.y.values;print('== n',n,len(d),'rows',d.attrs['invalid'],'invalid',sum(d.attrs['cens'].values()),'censored; sd y %.3f'%y.std())
    for lab,f in [('train on seven families',lambda v:ridge(tr[v].values.astype(float),tr.y.values,d[v].values.astype(float)) if v else np.full(len(y),tr.y.mean())),('train on site 247 rows',lambda v:ridge(site[v].values.astype(float),site.y.values,d[v].values.astype(float)) if v else np.full(len(y),site.y.mean())),('site rows, offset removed',lambda v:(lambda p:p-(p-y).mean())(ridge(site[v].values.astype(float),site.y.values,d[v].values.astype(float))) if v else np.full(len(y),y.mean())),('leave one architecture out',lambda v:lofo(d,v))]:
        S={**SETS,'K+delta':['K','delta'],'delta only':['delta'],'orient+K+delta':['q2','q4','K','delta']}
        print(' ',lab,{k:float(round(r2(f(v),y),3)) for k,v in S.items()});c=cut_ci(d,f(P0),f(P1),3000);c.pop('fam');print('   cut %.3f [%.3f,%.3f] architectures improved %d/%d'%(c['cut'],c['lo'],c['hi'],c['fam_up'],c['nfam']))
