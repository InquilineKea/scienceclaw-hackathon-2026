import sys;from analysis import *
for t in sys.argv[1:]:
    d=load(t)
    for lab,q in (('all',d),('no aligned',d[d.family!='aligned'].reset_index(drop=True))):
        r=primary(q);y=q.y.values;print(f"{t:10s} {lab:10s} graphs {r['graphs']} R2 {r['r2_base']:+.3f} -> {r['r2_delta']:+.3f} cut {r['cut']:.3f} [{r['lo']:.3f},{r['hi']:.3f}] fam {r['fam_up']}/{r['nfam']} PASS {r['PASS']} | K {r2(lofo(q,['K']),y):+.3f} q2+q4+K {r2(lofo(q,['q2','q4','K']),y):+.3f} delta {r2(lofo(q,['delta']),y):+.3f} | invalid {d.attrs['invalid']} mean delta {q.delta.mean():.2f} zint {q.degint.mean():.2f}")
