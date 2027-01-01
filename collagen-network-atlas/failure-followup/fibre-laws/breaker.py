from lawscore import *
f=pd.read_csv('out/newfeat_base.csv')
def new(l): d=pd.read_csv(f'out/new_{l}.csv').merge(f,on=['id','angle']);d['y']=np.log(d.work+1e-12);d['K']=np.log(d.relaxed);return d[(d.valid==1)&(d.stiffnessValid==1)&(d.censored==0)].reset_index(drop=True),(d.valid==0).mean(),(d.censored==1).mean()
for nm,l in (('original law','base'),('very uneven','mix_S')):
    for t in ('1-60','61-120'):
        if t=='1-60': d=get(l,14);i,c=d.attrs['inv'],d.attrs['cen']
        else: d,i,c=new(l)
        w=d.y.values;s=np.log(d.strength.values);o=[]
        for v in (w,s,w-s): d['y']=v;p=lofo(d,P1);b=boot(d,[p],800)[:,0];o.append('%.2f [%.2f, %.2f]'%(r2(p,v),*np.percentile(b,[2.5,97.5])))
        k=lambda v:np.polyfit(d.delta,v,1)[0];d['y']=w
        print(nm,'layouts',t,'196 nodes | work',o[0],'| peak',o[1],'| stretch',o[2],'| slopes peak %+.2f stretch %+.2f net %+.2f'%(k(s),k(w-s),k(w)),'stiff work %.2f'%r2(lofo(d,PK),w),'inv %.3f cen %.2f'%(i,c),'K-work corr %.2f'%np.corrcoef(d.K,w)[0,1])
