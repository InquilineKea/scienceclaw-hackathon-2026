# alternate stop rules, recomputed from saved curves (seeds 1001-1020)
import sys;from analysis import *
def works(fn):
    out={}
    for line in open(fn):
        i,a,c=line.rstrip('\n').split(',',2);q,F,D=np.array([p.split(':') for p in c.split()],float).T;W=np.r_[0,np.cumsum((F[1:]+F[:-1])/2*np.diff(q))];pk=np.maximum.accumulate(F);r={}
        hit=lambda m:(int(np.argmax(m)) if m.any() else None)
        rules={'site rule':(D>=.2)|((pk>1e-5)&(q>.08)&(F<.5*pk)),'half-peak only':(pk>1e-5)&(q>.08)&(F<.5*pk),'30% drop':(pk>1e-5)&(q>.08)&(F<.7*pk),'70% drop':(pk>1e-5)&(q>.08)&(F<.3*pk),'first 5% of volume':D>=.05}
        for k,m in rules.items(): h=hit(m);r[k]=W[h] if h is not None else np.nan
        end=(F[-1]<.5*pk[-1]);r['work to peak']=W[int(np.argmax(F))] if end else np.nan;out[i,float(a)]=r
    return pd.DataFrame(out).T
for n in sys.argv[1:]:
    w=works(f'stop_n{n}.curves');s=pd.read_csv(f'main_n{n}.csv').merge(pd.read_csv(f'main_n{n}.feat.csv'),on=['id','angle']);s=s[s.seed<=1020]
    idx=pd.MultiIndex.from_arrays([s.id,s.angle.astype(float)])
    for k in w: 
        d=s.copy();d['y']=np.log(w[k].reindex(idx).values+1e-12);d['K']=np.log(d.relaxed);d['B']=np.log(d.born);d=d[d.y.notna()].reset_index(drop=True);y=d.y.values;p0,p1=lofo(d,P0),lofo(d,P1);c=cut_ci(d,p0,p1,2000);print(f'n={n} {k:20s} rows {len(d)} R2 {r2(p0,y):+.3f} -> {r2(p1,y):+.3f} cut {c["cut"]:.3f} [{c["lo"]:.3f},{c["hi"]:.3f}] fam {c["fam_up"]}/7 | K alone {r2(lofo(d,["K"]),y):+.3f}')
