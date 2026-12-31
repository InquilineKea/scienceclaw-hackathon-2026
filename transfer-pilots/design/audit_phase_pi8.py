#!/usr/bin/env python3
"""ScienceClaw material search transfer pilot. Python 3 + numpy/openpyxl.
Downloads the documented original user-authored public H100 workbook, checks checksum,
and runs a new CPU target-task benchmark using its governing model (not a reproduction
of the original source run). Usage: python design_transfer.py > results.json
"""
import urllib.request, io, hashlib, json, math, time
import numpy as np
import openpyxl
URL='https://humanavianaisymbiosis.wordpress.com/wp-content/uploads/2026/10/programmable-materials-h100-results.xlsx'
SHA='cbc66cfe02ba5972c06ce6cb0abb7cfaab15459836b257d7fb5b6f7897521238'
N=16
T=12.0
PARAMS=['barrier','sensitivity','coupling','architecture_contrast','processing_bias','amplitude','spatial_contrast','pulse_fraction']
BOUNDS=np.array([(0.4,2.),(.5,1.5),(.02,.6),(0.,.6),(-.15,.15),(.4,3.),(.1,1.),(.2,.8)])
BASE=np.array([1.,1.,.2,.2,0.,1.5,.7,.5])
THETA=2*np.pi*(np.arange(N)+.5)/N
C=np.cos(THETA)
BARRIER_C=2*C*C-1
STEPS=1200
BUDGET=128
SEEDS=[101,202,303,404,505]
METHODS=['source_warm','target_cold','random_lhs','sequential']
CHECKPOINTS=[16,32,64,96,128]
TASKS=[
 ('rotated_contiguous',np.cos(THETA+np.pi/4),'ring', 'same ring; target/field phase rotated pi/4 relative to fixed architecture'),
 ('two_islands',np.cos(2*THETA+np.pi/8),'ring','same ring; two spatially separated positive islands'),
 ('three_islands',np.cos(3*THETA+np.pi/7),'ring','same ring; three positive islands, shorter spatial scale'),
 ('three_islands_chorded',np.cos(3*THETA+np.pi/7),'ring_plus_opposite','same three-island task; add opposite-node chords, scale every edge 2/3 to preserve degree-weighted coupling budget')
]
TASKS=[TASKS[1]]
def evaluate(P,wave,topology,steps=STEPS):
 P=np.asarray(P,dtype=float); m=len(P); dt=T/steps
 x=np.full((m,N),-1.0); dose=np.zeros(m); dissip=np.zeros(m); work=np.zeros(m)
 k=P[:,0,None]*(1+P[:,3,None]*BARRIER_C)
 a=P[:,1,None]; J=P[:,2,None]; b=P[:,4,None]
 first=P[:,5,None]*(.2+P[:,6,None]*wave)
 reset=-P[:,5,None]*np.ones((1,N)); pulse=P[:,7,None]/2
 target=np.where(wave>0,1.,-1.)
 for s in range(steps):
  u=s/steps
  f=first*(u<pulse) if s<steps//2 else reset*(u<.5+pulse)
  neighbor=2*x-np.roll(x,1,axis=1)-np.roll(x,-1,axis=1)
  if topology=='ring_plus_opposite': neighbor=(neighbor+x-np.roll(x,N//2,axis=1))*(2/3)
  G=k*x*(x*x-1)+J*neighbor-a*f-b
  new=x-dt*G
  dose+=np.mean(f*f,axis=1)*dt/T
  dissip+=np.mean(G*G,axis=1)*dt
  work+=np.mean(a*f*(new-x),axis=1)
  x=new
  if s+1==steps//2: shap=np.mean((x-target)**2,axis=1)/4
 reseterr=np.mean((x+1)**2,axis=1)/4
 err=(shap+reseterr)/2
 proxy=P[:,1]**2+.5*P[:,2]+.25*P[:,3]**2
 result=np.column_stack([err,shap,reseterr,dose,proxy,dissip,work])
 if not np.all(np.isfinite(result)): raise ValueError('invalid trajectory or metric')
 return result
METRICS=['error','shape_error','reset_error','dose','material_proxy','dissipation','drive_work']
def score(v):return v[:,0]+.025*v[:,3]+.03*v[:,4]
def lhs(rng,n,active=range(8),base=BASE):
 r=np.tile(base,(n,1))
 for j in active:
  lo,hi=BOUNDS[j]; x=(np.arange(n)+rng.random(n))/n; rng.shuffle(x)
  r[:,j]=lo+(hi-lo)*x
 return r
def mutate(rng,ps,vals,n=32):
 # same scalar-score elite policy for source-warm and cold. No target knowledge beyond evaluated target score.
 elite=ps[np.argsort(score(vals),kind='stable')[:8]]
 v=np.empty((n,8))
 for i in range(n):
  if i%4==0: v[i]=lhs(rng,1)[0]
  else:
   x=elite[rng.integers(len(elite))]+rng.normal(0,.12,8)*(BOUNDS[:,1]-BOUNDS[:,0])
   v[i]=np.clip(x,BOUNDS[:,0],BOUNDS[:,1])
 return v
def pareto_front(v):
 # use three original objective components only; duplicates retained in count.
 a=v[:,[0,3,4]]
 return np.array([not np.any(np.all(a<=row,axis=1)&np.any(a<row,axis=1)) for row in a])
def objdict(p,v):return {**dict(zip(METRICS,map(float,v))), 'score':float(v[0]+.025*v[3]+.03*v[4]),'params':dict(zip(PARAMS,map(float,p)))}
def read_archive():
 raw=urllib.request.urlopen(URL,timeout=45).read()
 h=hashlib.sha256(raw).hexdigest()
 if h!=SHA:raise ValueError('Workbook checksum differs from verified archive: '+h)
 wb=openpyxl.load_workbook(io.BytesIO(raw),read_only=True,data_only=True)
 itr=wb['Candidates'].values; header=next(itr); groups={}; count=0
 for row in itr:
  if not row or row[0] is None:continue
  r=dict(zip(header,row)); count+=1
  p=np.array([r[k] for k in PARAMS],float)
  vals=np.array([r[k] for k in METRICS],float); key=(r['method'],r['seed']); sc=score(vals[None,:])[0]
  if key not in groups or sc<groups[key][0]: groups[key]=(float(sc),r['id'],p,vals)
 champs=sorted(groups.values(),key=lambda q:(q[0],q[1]))
 assert count==20480 and len(champs)==20
 return count,champs,len(raw)
def run_search(task,seed,method,source):
 name,wave,topo,_=task;rng=np.random.default_rng(seed)
 if method=='sequential':
  ps=lhs(rng,64,range(5),BASE);vals=evaluate(ps,wave,topo)
  best=ps[np.argmin(score(vals))].copy()
  more=lhs(rng,64,[5,6,7],best)
  ps=np.vstack([ps,more]);vals=np.vstack([vals,evaluate(more,wave,topo)])
 elif method=='random_lhs':
  ps=lhs(rng,128); vals=evaluate(ps,wave,topo)
 else:
  ps=lhs(rng,32)
  if method=='source_warm': ps=np.vstack([source,ps[:12]])
  vals=evaluate(ps,wave,topo)
  for _ in range(3):
   more=mutate(rng,ps,vals)
   ps=np.vstack([ps,more]); vals=np.vstack([vals,evaluate(more,wave,topo)])
 assert len(ps)==BUDGET
 sc=score(vals); ix=int(np.argmin(sc)); checkpoints=[]
 for budget in CHECKPOINTS:
  j=int(np.argmin(sc[:budget])); feasible=vals[:budget,0]<=.1
  checkpoints.append({'budget':budget,'score':float(sc[j]),'error':float(vals[j,0]),'dose':float(vals[j,3]),'material_proxy':float(vals[j,4]),'any_feasible_error_le_0p1':bool(feasible.any())})
 best=objdict(ps[ix],vals[ix]); fine=evaluate(ps[ix:ix+1],wave,topo,STEPS*2)[0]
 # same perturbation draws for matched seed across all methods/tasks; no reselection.
 rr=np.random.default_rng(100000+seed); pert=np.tile(ps[ix],(8,1))
 for j in [0,1,2,5]: pert[:,j]*=1+rr.uniform(-.05,.05,8)
 pert[:,4]+=rr.uniform(-.025,.025,8)
 vr=evaluate(pert,wave,topo)
 front=pareto_front(vals)
 return {'task':name,'seed':seed,'method':method,'budget':len(ps),'best':best,'curve':checkpoints,
          'candidate_error_pass_fraction':float(np.mean(vals[:,0]<=.1)),
          'pareto_count':int(front.sum()),'pareto_minima':vals[front][:,[0,3,4]].min(axis=0).tolist(),'pareto_maxima':vals[front][:,[0,3,4]].max(axis=0).tolist(),
          'refined_error_abs_delta':float(abs(fine[0]-vals[ix,0])),'refined_score':float(score(fine[None,:])[0]),
          'perturbed_mean_error':float(np.mean(vr[:,0])),'perturbed_max_error':float(np.max(vr[:,0])),
          'perturbed_pass_count':int(np.sum(vr[:,0]<=.1))}
def summarize(rows):
 out=[]
 for task,*_ in TASKS:
  q=[r for r in rows if r['task']==task]; means={}
  for m in METHODS:
   a=[r for r in q if r['method']==m];mean=lambda vs:float(np.mean(vs))
   means[m]={'nominal_score':mean([r['best']['score'] for r in a]),'error':mean([r['best']['error'] for r in a]),
            'dose':mean([r['best']['dose'] for r in a]),'material_proxy':mean([r['best']['material_proxy'] for r in a]),
            'robustness_passes':sum(r['perturbed_pass_count'] for r in a),'robustness_total':8*len(a),
            'refinement_max_abs_error_delta':max(r['refined_error_abs_delta'] for r in a),
            'mean_curve':[{'budget':b,'score':mean([r['curve'][i]['score'] for r in a]),'feasible_seeds':sum(r['curve'][i]['any_feasible_error_le_0p1'] for r in a)} for i,b in enumerate(CHECKPOINTS)]}
  w={r['seed']:r for r in q if r['method']=='source_warm'}; cold={r['seed']:r for r in q if r['method']=='target_cold'}
  gaps=[w[s]['best']['score']-cold[s]['best']['score'] for s in SEEDS]
  curve_gaps=[{'budget':b,'mean_warm_minus_cold':float(np.mean([w[s]['curve'][j]['score']-cold[s]['curve'][j]['score'] for s in SEEDS])),'warm_wins':sum(w[s]['curve'][j]['score']<cold[s]['curve'][j]['score'] for s in SEEDS)} for j,b in enumerate(CHECKPOINTS)]
  out.append({'task':task,'methods':means,'paired_warm_minus_cold':gaps,'mean_warm_minus_cold':float(np.mean(gaps)),
              'warm_wins':sum(x<0 for x in gaps),'negative_transfer_seeds':sum(x>0 for x in gaps),'curve_gaps':curve_gaps})
 return out
def main():
 started=time.time(); n,champs,bytes_=read_archive(); p=np.stack([q[2] for q in champs]); stored=np.stack([q[3] for q in champs]); recon=evaluate(p,C,'ring')
 parity=float(np.max(np.abs(stored-recon)))
 if parity>1e-8:raise ValueError('source replay failed: '+str(parity))
 rows=[]
 for task in TASKS:
  for seed in SEEDS:
   for method in METHODS: rows.append(run_search(task,seed,method,p))
 sol0=[{'task':name,**objdict(p[0],evaluate(p[:1],wave,topo)[0])} for name,wave,topo,_ in TASKS]
 result={'evidence':'new synthetic CPU benchmark of warm-start on held-out tasks using original archived candidates; no physical material validation',
  'archive_url':URL,'workbook_sha256':SHA,'workbook_bytes':bytes_,'source_candidate_count':n,
  'source_champions':[{'id':q[1],'source_score':q[0],'params':dict(zip(PARAMS,map(float,q[2])))} for q in champs],'source_replay_max_abs_error_all_7_metrics':parity,
  'tasks':[{'name':name,'wave':wave.tolist(),'target':np.where(wave>0,1,-1).tolist(),'topology':topo,'description':desc} for name,wave,topo,desc in TASKS],
  'methods':{'source_warm':'20 archived source-only champions + 12 shared target LHS; identical adaptive mutation policy thereafter','target_cold':'32 target LHS + same adaptive mutation policy','random_lhs':'128 target LHS','sequential':'64 material/architecture/process LHS while stimulus fixed; 64 stimulus LHS holding selected material fixed'},
  'seeds':SEEDS,'budget_per_task_method_seed':128,'target_screening_evaluations':len(rows)*128,
  'post_selection_refinement_evaluations':len(rows),'post_selection_perturbation_evaluations':len(rows)*8,
  'score_rule':'error + .025*dose + .03*material_proxy','illustrative_feasible_rule':'combined shape/reset error <= .1 (not an engineering spec)',
  'first_source_champion_diagnostic_target_evaluations':len(sol0),'source_only_diagnostic':sol0,
  'summary':summarize(rows),'runs':rows,'elapsed_seconds_including_download':time.time()-started}
 print(json.dumps(result,separators=(',',':'),allow_nan=False))
if __name__=='__main__': main()
