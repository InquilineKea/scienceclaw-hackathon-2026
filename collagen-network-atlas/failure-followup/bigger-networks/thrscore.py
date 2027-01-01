import sys;from analysis import *
for n in sys.argv[1:]:
    s=pd.read_csv(f'thr_n{n}.csv');s=s[(s.valid==1)&(s.censored==0)];s['y']=np.log(s.work+1e-12);s['geo']=s.id.str.rsplit('_',n=1).str[0]
    w=s.groupby(['geo','angle']).y.agg(['var','mean','size']);thr=(w['var']*(w['size']-1)).sum()/(w['size']-1).sum();m=w.reset_index();m['fam']=m.geo.str.split('_').str[2]
    tot=s.groupby(['family','angle']).y.var().mean();g=m.groupby(['fam','angle'])['mean'].var().mean()-thr/5
    print(f'n={n}: within family+angle variance: threshold luck {thr:.4f}, geometry {g:.4f} (share geometry {g/(g+thr):.2f}); total var y {s.y.var():.4f}')
