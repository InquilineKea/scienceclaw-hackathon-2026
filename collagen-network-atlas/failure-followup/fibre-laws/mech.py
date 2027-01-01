# why gradual breaking hurts: log work = log peak load + log effective stretch. 100 nodes, 6 angles for all.
from lawscore import *
N=dict(base='original',mix_S='very uneven strength only',plastic='plastic only',threephase='three-phase only',bundle='fray only',mix_B='fray, spread twice as wide',mix_bs='fray+uneven',mix_bp='fray+plastic',mix_bps='all but three-phase',mix_3ps='all but fray',mix_3bs='all but plastic',mix_3bp='all but uneven',real='all four')
for l,n in N.items():
    d=get(l,10);d=d[d.angle%30==0].reset_index(drop=True);w=d.y.values;s=np.log(d.strength.values);t=w-s;R={}
    for k,v in (('work',w),('peak',s),('stretch',t)): d['y']=v;R[k]=r2(lofo(d,P1),v)
    r=pd.DataFrame(dict(w=w,f=d.family,a=d.angle));ce=1-(r.w-r.groupby(['f','a']).w.transform('mean')).var()*1.25/r.w.var()
    b=lambda v:np.polyfit(d.delta,v,1)[0]
    print(f"{n:28s} R2 work {R['work']:+.2f} peak {R['peak']:+.2f} stretch {R['stretch']:+.2f} | sd work {w.std():.2f} peak {s.std():.2f} stretch {t.std():.2f} corr(peak,stretch) {np.corrcoef(s,t)[0,1]:+.2f} | slope on delta: peak {b(s):+.2f} stretch {b(t):+.2f} net {b(w):+.2f} | ceiling (layout+angle means) {ce:.2f}")
