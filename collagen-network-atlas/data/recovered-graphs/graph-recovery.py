import json,zipfile,hashlib,io,collections,math
import numpy as np,networkx as nx
from pathlib import Path
def sha(b):return hashlib.sha256(b).hexdigest()
names=['08-elastin-interface-network','core-network-supplement','fiber-rigidity-gcp-public-supplement','10-organoid-contact','14-calibration-and-network-controls']
zs={n:zipfile.ZipFile(n+'.zip') for n in names}; archives={n:sha(Path(n+'.zip').read_bytes()) for n in names}
graphs={};cases=[]; skipped=[]
def add(f,path,pos,edges,group,label,meta=None,periodic=None,types=None):
 pos=np.array(pos,float); E=np.array(edges,int).reshape(-1,2);n=len(pos)
 if E.size and (E.min()<0 or E.max()>=n or np.any(E[:,0]==E[:,1])):raise ValueError((f,path,n,E.min(),E.max()))
 ee=np.array(sorted(set(tuple(sorted(x)) for x in E.tolist())),dtype='<i8').reshape(-1,2); key=sha(np.array(pos,dtype='<f8').tobytes()+ee.tobytes()); info={'archive':f,'member':path,'graph':key,'group':group,'label':label,'meta':meta or {}};cases.append(info)
 if key in graphs:return
 G=nx.Graph();G.add_nodes_from(range(n));G.add_edges_from(ee.tolist());d=np.array([v for _,v in G.degree()]);ncomp=nx.number_connected_components(G);tri=sum(nx.triangles(G).values())//3; c=max(map(len,nx.connected_components(G)));A=nx.to_numpy_array(G);D=np.where(d>0,1/np.sqrt(np.maximum(d,1)),0);L=np.diag((d>0).astype(float))-D[:,None]*A*D[None,:];lam=np.maximum(0,np.linalg.eigvalsh(L));assert abs(np.sum(lam)-np.count_nonzero(d))<1e-6
 assort=nx.degree_assortativity_coefficient(G) if len(ee) and np.std(d)>1e-9 else None
 # Degree concentration of top 10%; descriptive, not growth mechanism.
 row={'id':key,'group':group,'label':label,'N':n,'E':len(ee),'componentCount':ncomp,'largestFraction':c/n,'meanDegree':float(d.mean()),'degreeCV':float(d.std()/d.mean()) if d.mean() else 0,'maxDegree':int(d.max()),'isolates':int((d==0).sum()),'triangles':tri,'clustering':nx.average_clustering(G),'transitivity':nx.transitivity(G),'cycles':len(ee)-n+ncomp,'topDegreeShare':float(np.sort(d)[-math.ceil(n*.1):].sum()/d.sum()) if d.sum() else 0,'assortativity':float(assort) if assort is not None and np.isfinite(assort) else None,'bridges':len(list(nx.bridges(G))),'lambda2':float(lam[1]) if n>1 else 0,'spectrum':lam.round(6).tolist(),'degreeHist':np.bincount(d).tolist(),'archive':f,'member':path,'edgeDuplicates':len(E)-len(ee)}
 graphs[key]=(row,{'id':key,'x':pos.round(5).tolist(),'e':E.tolist(),'type':types,'periodic':periodic})
for f in names[:2]:
 z=zs[f]; summaries=collections.defaultdict(list)
 for p in z.namelist():
  if p.endswith('/summary.json') or p.endswith('-summary.json'):
   j=json.loads(z.read(p)); 
   if isinstance(j,dict) and 'reference_fiber_hash' in j and 'id' in j:summaries[(j['id'],j['reference_fiber_hash'])].append((p,j))
 for p in z.namelist():
  if not (p.endswith('/topology.json') or p.endswith('-topology.json')):continue
  j=json.loads(z.read(p));
  if not all(k in j for k in ['case','x0','bonds','reference_fiber_hash']):continue
  ca=j['case'];m=summaries.get((ca.get('id'),j['reference_fiber_hash']),[]);m=[(a,b) for a,b in m if all(b.get(k)==ca[k] for k in ['seed','grip','law','count','placement','stiffness','fragmentation','collagen_state'] if k in ca)]
  outcome={'summaryMember':m[0][0],**{k:m[0][1].get(k) for k in ['accepted','recoil_fraction_T','peak_force_observed','work_to_last_strain','load_loss_right_censored']}} if len(m)==1 else None
  bonds=j['bonds'];add(f,p,j['x0'],[[b['i'],b['j']] for b in bonds],'Two-phase interface',str(ca.get('id')),{'case':{k:ca.get(k) for k in ['seed','crosslinks_c','crosslinks_e','fragmentation','grip','law','placement','count','stiffness','collagen_state']},'reference_fiber_hash':j['reference_fiber_hash'],'outcome':outcome},types=[str(b.get('kind')) for b in bonds])
f=names[2];z=zs[f]
for p in z.namelist():
 if 'network_z' not in p or not p.endswith('.npz'):continue
 d=np.load(io.BytesIO(z.read(p)),allow_pickle=False);add(f,p,d['positions'],d['edges'],'Periodic fiber rigidity',p.split('/')[-2]+'/'+p.split('/')[-1],{'z_target':float(d['z_target']),'seed':int(d['seed'])},periodic=np.any(d['images']!=0,axis=1).astype(int).tolist())
f=names[3];z=zs[f]
for p in ['data/g00001/examples.json','data/g00002/examples.json']:
 for i,j in enumerate(json.loads(z.read(p))):
  row=j.get('metrics',j.get('row',{}));e=np.array(j['edges']);pos=np.asarray(j['pos']).reshape(-1,3);label=f"{p.split('/')[1]} #{i} {row.get('pattern')} dose={row.get('dose')}"
  meta={k:row.get(k) for k in ['seed','pattern','dose','resistanceRatio','forceCV','outerConnectedFraction','accepted']}
  add(f,p+'#'+str(i),pos,e[:,:2],'Cavity candidate scaffold',label+' all edges',meta)
  add(f,p+'#'+str(i),pos,e[e[:,2]>0,:2],'Cavity retained scaffold',label+' positive edge state',meta)
p='data/g00004/example-geometry.json';j=json.loads(z.read(p));add(f,p,np.asarray(j['pos']).reshape(-1,3),j['edge'],'Contact-grounded candidate scaffold','Contact example geometry',{'note':'Only saved scaffold edges; attachment/contact links not inferred.'})
for k in ['shell40','patch40']:
 e=np.array(j['edge']);mask=np.array(j[k]);add(f,p+'#'+k,np.asarray(j['pos']).reshape(-1,3),e[mask>0],'Contact-grounded retained scaffold',k,{'note':'Positive saved edge state only; attachments not inferred.'})
rows=[x[0] for x in graphs.values()];gallery=[]
for group in sorted(set(x['group'] for x in rows)):
 r=[x for x in rows if x['group']==group]
 ordered=[]
 # choose across sorted degree-concentration and clustering; deterministic wide coverage.
 for metric in ['topDegreeShare','clustering','lambda2','cycles']:
  ss=sorted(r,key=lambda x:x[metric]);ordered += [ss[i] for i in sorted(set([0,len(ss)//2,len(ss)-1]))]
 if len(r)<15:ordered+=r
 seen=set()
 for q in ordered:
  if q['id'] not in seen:gallery.append(graphs[q['id']][1]);seen.add(q['id'])
# Metrics sorted eigenvalues compressed for view by quantiles; full exact spectra remain in source table (output split).
for r in rows:
 a=r['spectrum'];r['spectralQuantiles']=[a[int(round((len(a)-1)*i/40))] for i in range(41)];r['spectralHead']=a[:min(16,len(a))]
split=[rows[i:i+100] for i in range(0,len(rows),100)]
casesout=[cases[i:i+100] for i in range(0,len(cases),100)]
for i,a in enumerate(split):Path(f'recovered-graph-metrics-{i}.json').write_text(json.dumps(a,separators=(',',':')))
for i,a in enumerate(casesout):Path(f'recovered-graph-cases-{i}.json').write_text(json.dumps(a,separators=(',',':')))
# gallery 3D large graphs can be bulky; split.
for i,a in enumerate(gallery):Path(f'recovered-graph-gallery-{i}.json').write_text(json.dumps(a,separators=(',',':')))
index={'archives':archives,'metricFiles':[f'recovered-graph-metrics-{i}.json' for i in range(len(split))],'caseFiles':[f'recovered-graph-cases-{i}.json' for i in range(len(casesout))],'galleryFiles':[f'recovered-graph-gallery-{i}.json' for i in range(len(gallery))],'galleryIDs':[g['id'] for g in gallery],'counts':dict(collections.Counter(r['group'] for r in rows)),'records':len(cases),'matchedOutcomes':sum((x['meta'].get('outcome') or {}).get('accepted')==True for x in cases),'notes':'Metrics on simple quotient graph; duplicate edges collapsed. Exact topology identity is SHA256 of coordinates and sorted unique endpoints. No graph spectrum called mechanical eigenfrequency. Isolated diagonal zero.'}
Path('recovered-graph-index.json').write_text(json.dumps(index,separators=(',',':')));print(index['counts'],len(cases),len(gallery),index['matchedOutcomes'])