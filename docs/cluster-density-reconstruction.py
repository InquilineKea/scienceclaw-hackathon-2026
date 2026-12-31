import math,csv,statistics,json
MASK=(1<<64)-1
class MT:
 def __init__(self,s):
  self.a=[s]
  for i in range(1,312): self.a.append((6364136223846793005*(self.a[-1]^(self.a[-1]>>62))+i)&MASK)
  self.i=312
 def rand(self):
  if self.i>=312:
   for i in range(312):
    y=(self.a[i]&((MASK<<31)&MASK))|(self.a[(i+1)%312]&((1<<31)-1))
    self.a[i]=self.a[(i+156)%312]^(y>>1)^(0xB5026F5AA96619E9 if y&1 else 0)
   self.i=0
  y=self.a[self.i]; self.i+=1
  y^=(y>>29)&0x5555555555555555;y^=(y<<17)&0x71D67FFFEDA60000;y^=(y<<37)&0xFFF7EEE000000000;y^=y>>43
  return (y&MASK)/2**64
def run(L,seed,arch):
 n=L*L;r=MT(71231+seed);pri=[r.rand() for _ in range(3*n)];p=r.rand()*2*math.pi
 h=[math.cos(2*math.pi*(i%L)/L+p)*math.cos(2*math.pi*(i//L)/L-p) for i in range(n)]
 order=sorted(range(3*n),key=lambda e:(pri[e]+arch*.3*h[e//3],e));s=set(order[:int(1.8*n)])
 dc=[sum(e%3==d for e in s) for d in range(3)]; directions=[(1,0),(.5,math.sqrt(3)/2),(-.5,math.sqrt(3)/2)]
 xx=sum(c*x*x for c,(x,y) in zip(dc,directions))/len(s);xy=sum(c*x*y for c,(x,y) in zip(dc,directions))/len(s);yy=1-xx
 eigdiff=math.hypot(xx-yy,2*xy);deg=[0]*n
 for e in s:
  i,d=divmod(e,3);x,y=i%L,i//L;dx,dy=[(1,0),(0,1),(-1,1)][d];j=((y+dy)%L)*L+(x+dx)%L;deg[i]+=1;deg[j]+=1
 lo=[i for i in range(n) if h[i]<=-.5];hi=[i for i in range(n) if h[i]>=.5]
 def frac(ids):return sum((3*i+d) in s for i in ids for d in range(3))/(3*len(ids))
 occ=[sum((3*i+d) in s for d in range(3))/3 for i in range(n)];mean=statistics.mean(occ);den=sum((x-mean)**2 for x in occ)
 corr=[]
 for dx,dy in [(1,0),(0,1),(-1,1)]:
  corr.append(sum((occ[i]-mean)*(occ[((i//L+dy)%L)*L+(i%L+dx)%L]-mean) for i in range(n))/den)
 return {'mask':s,'dir':dc,'fabric_gap':eigdiff,'degvar':statistics.pvariance(deg),'lowh':frac(lo),'highh':frac(hi),'corr':corr}
out=[]
for directory,L in [('lbfgs-hold',24),('lbfgs-large',48)]:
 rows=list(csv.DictReader(open('results/'+directory+'/geometry.csv')));field=list(csv.DictReader(open('results/'+directory+'/example-fields.csv')))
 checks=[]
 for a in [0,1]:
  saved={int(x['node'])*3+d for x in field if int(x['architecture'])==a for d in range(3) if x['edge'+str(d)]=='1'}
  r=run(L,0,a);checks.append(len(saved^r['mask']))
 data=[]
 for a in [0,1]:
  rr=[run(L,int(row['seed']),a) for row in rows if int(row['architecture'])==a]
  av=lambda k:statistics.mean(x[k] for x in rr)
  data.append({'architecture':a,'seeds':len(rr),'mean_dir':[statistics.mean(x['dir'][d] for x in rr) for d in range(3)],'fabric_gap_mean':av('fabric_gap'),'fabric_gap_range':[min(x['fabric_gap'] for x in rr),max(x['fabric_gap'] for x in rr)],'degree_variance':av('degvar'),'low_h_retention':av('lowh'),'high_h_retention':av('highh'),'correlation_by_direction':[statistics.mean(x['corr'][d] for x in rr) for d in range(3)],'saved_degvar_maxdiff':max(abs(r['degvar']-float(row['degree_variance'])) for r,row in zip(rr,[x for x in rows if int(x['architecture'])==a]))})
 out.append({'L':L,'seed0_mask_difference':checks,'data':data})
print(json.dumps(out,indent=2))