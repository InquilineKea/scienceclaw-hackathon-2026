# peak-load version of lawscore. usage: strength.py n [laws] | strength.py new
import lawscore as S;from lawscore import *
def getS(l,n): d=get(l,n);d['ywork']=d.y;d['y']=np.log(d.strength);return d
def getnew(l):
    s=pd.read_csv(f'out/new_{l}.csv');f=pd.read_csv(f"out/newfeat_{'burla' if l=='burla' else 'base'}.csv");d=s.merge(f,on=['id','angle']);d['K']=np.log(d.relaxed);d['ywork']=np.log(d.work+1e-12);d['y']=np.log(d.strength);d=d[(d.valid==1)&(d.stiffnessValid==1)&(d.censored==0)].reset_index(drop=True);return d
def line(l,d,base,tag):
    y=d.y.values;p={k:lofo(d,v) for k,v in dict(orient=P0,delta=P1,stiff=PK,d=['delta'],K=['K']).items()};f={k:frozen(base,d,v,True) for k,v in dict(delta=P1,stiff=PK).items()};o=boot(d,[p['orient'],p['delta'],f['delta']],1500);q=lambda v:tuple(np.percentile(v,[2.5,97.5]).round(2))
    R={k:float(r2(v,y)) for k,v in p.items()};F={k:float(r2(v,y)) for k,v in f.items()};ok=R['delta']>=.6 and R['delta']-R['orient']>=.15 and np.percentile(o[:,1]-o[:,0],2.5)>0 and F['delta']>=.6
    print(f"{l:11s} {tag} PEAK LOAD refit orient {R['orient']:+.2f} +delta {R['delta']:+.2f} {q(o[:,1])} +stiff {R['stiff']:+.2f} (delta only {R['d']:+.2f} K only {R['K']:+.2f}) | frozen+const delta {F['delta']:+.2f} {q(o[:,2])} stiff {F['stiff']:+.2f} {'OK' if ok else 'FAIL'}")
    return dict(law=l,tag=tag,refit=R,frozen=F,refit_ci=[float(z) for z in q(o[:,1])],frozen_ci=[float(z) for z in q(o[:,2])],ok=bool(ok))
if __name__=='__main__':
    if sys.argv[1]=='new':
        b=getnew('base');tr={l:getS(l,14) for l in ('base','real','burla','bundle')}
        for l in ('base','real','burla','bundle'):
            if not os.path.exists(f'out/new_{l}.csv'): continue
            d=getnew(l);r=line(l,d,b,'new arch 61-120');t=tr[l];a={}
            for nm,F in (('orient',P0),('delta',P1),('stiff',PK)): a[nm]=float(r2(ridge(t[F].values.astype(float),t.y.values,d[F].values.astype(float)),d.y.values));a[nm+'_work']=float(r2(ridge(t[F].values.astype(float),t.ywork.values,d[F].values.astype(float)),d.ywork.values))
            b0=tr['base'];a['delta_oldlaw_const']=float(r2((lambda p:p-(p-d.y.values).mean())(ridge(b0[P1].values.astype(float),b0.y.values,d[P1].values.astype(float))),d.y.values))
            r['old_to_new']=a;print('      fitted on 1-60, same law:',{k:round(v,2) for k,v in a.items()});json.dump(r,open(f'out/strengthnew_{l}.json','w'))
    else:
        n=int(sys.argv[1]);base=getS('base',n)
        for l in sys.argv[2:] or ['base']+ALL+['toevar']:
            if os.path.exists(f'out/{l}_n{n}.done'): json.dump(line(l,getS(l,n),base,str(n*n)),open(f'out/strength_{l}_n{n}.json','w'))
