/* Reproduce ScienceClaw topology-fourth-moment controls using unchanged model.js and directional.js.
 * Run: node topology-moment-controls.js > topology-moment-controls.json
 * No mechanics outcomes used to select rewires. Fixed admission gates across phases.
 */
const M=require('./model.js'), D=require('./directional.js');
const stage1=(()=>{// Fixed, predeclared search plan; no mechanical outcomes enter the search.
// Central horizontal row cut; 3 isotropic seeds, target +/-4 edges and 3 modular seeds +4 edges.
// Admission: exact target cut, connected + unchanged degree and edge counts,
// max rel difference in sampled directional fourth moment <= .03, rel total length <= .02,
// at least 8 changed links; candidates within 1.15x original longest edge.
// Four independent restarts of 220k proposals; all restarts recorded.
function plan(M){
 const config={seeds:[17,29,43],families:{isotropic:[-4,4],modular:[4]},angles:Array.from({length:12},(_,i)=>i*15),steps:220000,restarts:4,maxRelativeMoment:.03,maxRelativeLength:.02,minChanged:8,maxLengthRatio:1.15};
 let results=[];
 for(let [family,deltas] of Object.entries(config.families))for(let seed of config.seeds){let base=M.build(family,seed);for(let delta of deltas)results.push(search(M,base,delta,config))}
 return {config,results}
}
function search(M,base,delta,cfg){
 const N=base.N,n=base.p.n,cut=Math.floor(n/2)-1,edgeKey=(a,b)=>Math.min(a,b)*N+Math.max(a,b),orig=base.edges.map(e=>[e.i,e.j]),oldKeys=new Set(orig.map(e=>edgeKey(...e))),maxL=Math.max(...base.edges.map(e=>e.L)),p=base.p;
 const dirs=cfg.angles.map(a=>[Math.cos(a*Math.PI/180),Math.sin(a*Math.PI/180)]),props=Array(N*N);
 for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){let dx=base.X[2*j]-base.X[2*i],dy=base.X[2*j+1]-base.X[2*i+1],L=Math.hypot(dx,dy),cross=+(Math.floor(i/n)<=cut&&Math.floor(j/n)>cut);props[edgeKey(i,j)]={L,cross,nums:dirs.map(([x,y])=>L*((dx*x+dy*y)/L)**4)}}
 function aggregate(es){let length=0,count=0,nums=dirs.map(()=>0);for(let e of es){let f=props[edgeKey(...e)];length+=f.L;count+=f.cross;for(let k=0;k<nums.length;k++)nums[k]+=f.nums[k]}return{length,count,nums}}
 const old=aggregate(orig),target=old.count+delta;
 function metrics(s){const rel=s.nums.map((v,k)=>(v/s.length)/(old.nums[k]/old.length)-1);return{cut:s.count,relMoments:rel,maxRelMoment:Math.max(...rel.map(Math.abs)),relativeLength:s.length/old.length-1,length:s.length,moments:s.nums.map(v=>v/s.length)}}
 function cost(s){let v=metrics(s);return 5*(v.cut-target)**2+3000*v.relMoments.reduce((s,x)=>s+x*x,0)/dirs.length+1200*v.relativeLength**2}
 function connected(es){let adj=Array.from({length:N},()=>[]);for(let [u,v]of es){adj[u].push(v);adj[v].push(u)}let vis=new Set([0]),q=[0];for(let k=0;k<q.length;k++)for(let i of adj[q[k]])if(!vis.has(i)){vis.add(i);q.push(i)}return q.length===N}
 function changed(es){return es.filter(e=>!oldKeys.has(edgeKey(...e))).length}
 function admit(s,es){return s.cut===target&&s.maxRelMoment<=cfg.maxRelativeMoment&&Math.abs(s.relativeLength)<=cfg.maxRelativeLength&&changed(es)>=cfg.minChanged&&connected(es)}
 let attempts=[],bestValid=null,bestAll=null; 
 for(let rep=0;rep<cfg.restarts;rep++){let r=M.rng(base.seed+10000*(rep+1)+1000*(delta>0?1:2)+(base.family==='modular'?913:371));let es=orig.map(e=>e.slice()),keys=new Set(oldKeys),stats=aggregate(es),score=cost(stats),accepted=0,invalid=0,disconnected=0,metropolisRejected=0,local=null,localAll=null;
 for(let it=0;it<cfg.steps;it++){let i=Math.floor(r()*es.length),j=Math.floor(r()*es.length);if(i===j){invalid++;continue}let [a,b]=es[i],[c,d]=es[j];if(new Set([a,b,c,d]).size!==4){invalid++;continue}let nw=(r()<.5?[[a,c],[b,d]]:[[a,d],[b,c]]).map(e=>e.sort((a,b)=>a-b)),ka=edgeKey(...nw[0]),kb=edgeKey(...nw[1]);if(ka===kb||keys.has(ka)||keys.has(kb)||props[ka].L>maxL*cfg.maxLengthRatio||props[kb].L>maxL*cfg.maxLengthRatio){invalid++;continue}
 let oa=es[i],ob=es[j],p1=props[edgeKey(...oa)],p2=props[edgeKey(...ob)],p3=props[ka],p4=props[kb],ns={length:stats.length-p1.L-p2.L+p3.L+p4.L,count:stats.count-p1.cross-p2.cross+p3.cross+p4.cross,nums:stats.nums.map((v,k)=>v-p1.nums[k]-p2.nums[k]+p3.nums[k]+p4.nums[k])},sc=cost(ns),temp=14*(1-it/cfg.steps)**2+.0005;
 if(sc>score&&r()>=Math.exp((score-sc)/temp)){metropolisRejected++;continue}
 es[i]=nw[0];es[j]=nw[1];if(!connected(es)){es[i]=oa;es[j]=ob;disconnected++;continue}
 keys.delete(edgeKey(...oa));keys.delete(edgeKey(...ob));keys.add(ka);keys.add(kb);stats=ns;score=sc;accepted++;
 // Reaggregate to remove roundoff before recording, and check all candidates that could pass.
 const sm=metrics(stats);
 if(!localAll||score<localAll.score){const st=aggregate(es);localAll={score:cost(st),metrics:metrics(st),changed:changed(es),pairs:es.map(e=>e.slice())}}
 if(sm.cut===target&&sm.maxRelMoment<=cfg.maxRelativeMoment&&Math.abs(sm.relativeLength)<=cfg.maxRelativeLength){const st=aggregate(es),mt=metrics(st),sc2=cost(st);if((!local||sc2<local.score)&&admit(mt,es))local={score:sc2,metrics:mt,changed:changed(es),pairs:es.map(e=>e.slice())}}
 }
 attempts.push({restart:rep,accepted,invalid,disconnected,metropolisRejected,valid:!!local,best:local?{score:local.score,metrics:local.metrics,changed:local.changed}:null,bestAny:localAll?{score:localAll.score,metrics:localAll.metrics,changed:localAll.changed}:null})
 if(local&&(!bestValid||local.score<bestValid.score))bestValid={...local,restart:rep};
 if(localAll&&(!bestAll||localAll.score<bestAll.score))bestAll={...localAll,restart:rep};
 }
 const originalMetrics=metrics(old),variant=bestValid;
 let net=null;if(variant){let pairs=variant.pairs,st=aggregate(pairs),edges=pairs.map(([i,j],k)=>({...base.edges[k],i,j,L:props[edgeKey(i,j)].L,A:p.phi/st.length,cross:(base.X[2*i]<.5)!==(base.X[2*j]<.5)})),adj=Array.from({length:N},()=>[]);edges.forEach((e,k)=>{adj[e.i].push([e.j,k]);adj[e.j].push([e.i,k])});let hinges=[];adj.forEach((nb,j)=>{let h=null;for(let a=0;a<nb.length;a++)for(let b=a+1;b<nb.length;b++){const [i,ei]=nb[a],[k,ek]=nb[b],ux=base.X[2*i]-base.X[2*j],uy=base.X[2*i+1]-base.X[2*j+1],vx=base.X[2*k]-base.X[2*j],vy=base.X[2*k+1]-base.X[2*j+1],angle=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);if(!h||Math.abs(angle)>Math.abs(h.angle))h={i,j,k,ei,ek,angle}}if(h&&Math.abs(h.angle)>Math.PI*.60){let a=edges[h.ei],b=edges[h.ek];hinges.push({...h,K:p.bend*Math.sqrt(a.A*b.A)*p.diameter**2/(16*((a.L+b.L)/2))})}});net={...base,edges,adj,hinges};variant.checks={degreesMatch:adj.every((a,i)=>a.length===base.adj[i].length),coordinatesMatch:net.X.every((v,i)=>v===base.X[i]),volume:edges.reduce((s,e)=>s+e.A*e.L,0),thresholdsMatch:edges.every((e,i)=>e.threshold===base.edges[i].threshold),connected:connected(pairs),edgeCount:edges.length,hinges:hinges.length,baseHinges:base.hinges.length};}
 return{family:base.family,seed:base.seed,delta,target,originalMetrics,attempts,variant,base,net,bestRejected:!variant?bestAll:null}
}; return {plan,search}})();
const stage2=(()=>{// Fixed, predeclared search plan; no mechanical outcomes enter the search.
// Central horizontal row cut; 3 isotropic seeds, target +/-4 edges and 3 modular seeds +4 edges.
// Admission: exact target cut, connected + unchanged degree and edge counts,
// max rel difference in sampled directional fourth moment <= .03, rel total length <= .02,
// at least 8 changed links; candidates within 1.15x original longest edge.
// Four independent restarts of 220k proposals; all restarts recorded.
function plan(M){
 const config={seeds:[17,29,43],families:{isotropic:[-4,4],modular:[4]},angles:Array.from({length:12},(_,i)=>i*15),steps:300000,restarts:3,maxRelativeMoment:.03,maxRelativeLength:.02,minChanged:8,maxLengthRatio:1.15};
 let results=[];
 for(let [family,deltas] of Object.entries(config.families))for(let seed of config.seeds){let base=M.build(family,seed);for(let delta of deltas)results.push(search(M,base,delta,config))}
 return {config,results}
}
function search(M,base,delta,cfg){
 const N=base.N,n=base.p.n,cut=Math.floor(n/2)-1,edgeKey=(a,b)=>Math.min(a,b)*N+Math.max(a,b),orig=base.edges.map(e=>[e.i,e.j]),oldKeys=new Set(orig.map(e=>edgeKey(...e))),maxL=Math.max(...base.edges.map(e=>e.L)),p=base.p;
 const dirs=cfg.angles.map(a=>[Math.cos(a*Math.PI/180),Math.sin(a*Math.PI/180)]),props=Array(N*N);
 for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){let dx=base.X[2*j]-base.X[2*i],dy=base.X[2*j+1]-base.X[2*i+1],L=Math.hypot(dx,dy),cross=+(Math.floor(i/n)<=cut&&Math.floor(j/n)>cut);props[edgeKey(i,j)]={L,cross,nums:dirs.map(([x,y])=>L*((dx*x+dy*y)/L)**4)}}
 function aggregate(es){let length=0,count=0,nums=dirs.map(()=>0);for(let e of es){let f=props[edgeKey(...e)];length+=f.L;count+=f.cross;for(let k=0;k<nums.length;k++)nums[k]+=f.nums[k]}return{length,count,nums}}
 const old=aggregate(orig),target=old.count+delta;
 function metrics(s){const rel=s.nums.map((v,k)=>(v/s.length)/(old.nums[k]/old.length)-1);return{cut:s.count,relMoments:rel,maxRelMoment:Math.max(...rel.map(Math.abs)),relativeLength:s.length/old.length-1,length:s.length,moments:s.nums.map(v=>v/s.length)}}
 function cost(s){let v=metrics(s);return 40*(v.cut-target)**2+3000*v.relMoments.reduce((s,x)=>s+x*x,0)/dirs.length+10000*v.relativeLength**2+200000*Math.max(0,v.maxRelMoment-cfg.maxRelativeMoment)**2+200000*Math.max(0,Math.abs(v.relativeLength)-cfg.maxRelativeLength)**2}
 function connected(es){let adj=Array.from({length:N},()=>[]);for(let [u,v]of es){adj[u].push(v);adj[v].push(u)}let vis=new Set([0]),q=[0];for(let k=0;k<q.length;k++)for(let i of adj[q[k]])if(!vis.has(i)){vis.add(i);q.push(i)}return q.length===N}
 function changed(es){return es.filter(e=>!oldKeys.has(edgeKey(...e))).length}
 function admit(s,es){return s.cut===target&&s.maxRelMoment<=cfg.maxRelativeMoment&&Math.abs(s.relativeLength)<=cfg.maxRelativeLength&&changed(es)>=cfg.minChanged&&connected(es)}
 let attempts=[],bestValid=null,bestAll=null; 
 for(let rep=0;rep<cfg.restarts;rep++){let r=M.rng(base.seed+177331+10000*(rep+1)+1000*(delta>0?1:2)+(base.family==='modular'?913:371));let es=(cfg.startPairs&&rep===0?cfg.startPairs:orig).map(e=>e.slice()),keys=new Set(es.map(e=>edgeKey(...e))),stats=aggregate(es),score=cost(stats),accepted=0,invalid=0,disconnected=0,metropolisRejected=0,local=null,localAll=null;
 for(let it=0;it<cfg.steps;it++){let i=Math.floor(r()*es.length),j=Math.floor(r()*es.length);if(i===j){invalid++;continue}let [a,b]=es[i],[c,d]=es[j];if(new Set([a,b,c,d]).size!==4){invalid++;continue}let nw=(r()<.5?[[a,c],[b,d]]:[[a,d],[b,c]]).map(e=>e.sort((a,b)=>a-b)),ka=edgeKey(...nw[0]),kb=edgeKey(...nw[1]);if(ka===kb||keys.has(ka)||keys.has(kb)||props[ka].L>maxL*cfg.maxLengthRatio||props[kb].L>maxL*cfg.maxLengthRatio){invalid++;continue}
 let oa=es[i],ob=es[j],p1=props[edgeKey(...oa)],p2=props[edgeKey(...ob)],p3=props[ka],p4=props[kb],ns={length:stats.length-p1.L-p2.L+p3.L+p4.L,count:stats.count-p1.cross-p2.cross+p3.cross+p4.cross,nums:stats.nums.map((v,k)=>v-p1.nums[k]-p2.nums[k]+p3.nums[k]+p4.nums[k])},sc=cost(ns),temp=14*(1-it/cfg.steps)**2+.0005;
 if(sc>score&&r()>=Math.exp((score-sc)/temp)){metropolisRejected++;continue}
 es[i]=nw[0];es[j]=nw[1];if(!connected(es)){es[i]=oa;es[j]=ob;disconnected++;continue}
 keys.delete(edgeKey(...oa));keys.delete(edgeKey(...ob));keys.add(ka);keys.add(kb);stats=ns;score=sc;accepted++;
 // Reaggregate to remove roundoff before recording, and check all candidates that could pass.
 const sm=metrics(stats);
 if(!localAll||score<localAll.score){const st=aggregate(es);localAll={score:cost(st),metrics:metrics(st),changed:changed(es),pairs:es.map(e=>e.slice())}}
 if(sm.cut===target&&sm.maxRelMoment<=cfg.maxRelativeMoment&&Math.abs(sm.relativeLength)<=cfg.maxRelativeLength){const st=aggregate(es),mt=metrics(st),sc2=cost(st);if((!local||sc2<local.score)&&admit(mt,es))local={score:sc2,metrics:mt,changed:changed(es),pairs:es.map(e=>e.slice())}}
 }
 attempts.push({restart:rep,accepted,invalid,disconnected,metropolisRejected,valid:!!local,best:local?{score:local.score,metrics:local.metrics,changed:local.changed}:null,bestAny:localAll?{score:localAll.score,metrics:localAll.metrics,changed:localAll.changed}:null})
 if(local&&(!bestValid||local.score<bestValid.score))bestValid={...local,restart:rep};
 if(localAll&&(!bestAll||localAll.score<bestAll.score))bestAll={...localAll,restart:rep};
 }
 const originalMetrics=metrics(old),variant=bestValid;
 let net=null;if(variant){let pairs=variant.pairs,st=aggregate(pairs),edges=pairs.map(([i,j],k)=>({...base.edges[k],i,j,L:props[edgeKey(i,j)].L,A:p.phi/st.length,cross:(base.X[2*i]<.5)!==(base.X[2*j]<.5)})),adj=Array.from({length:N},()=>[]);edges.forEach((e,k)=>{adj[e.i].push([e.j,k]);adj[e.j].push([e.i,k])});let hinges=[];adj.forEach((nb,j)=>{let h=null;for(let a=0;a<nb.length;a++)for(let b=a+1;b<nb.length;b++){const [i,ei]=nb[a],[k,ek]=nb[b],ux=base.X[2*i]-base.X[2*j],uy=base.X[2*i+1]-base.X[2*j+1],vx=base.X[2*k]-base.X[2*j],vy=base.X[2*k+1]-base.X[2*j+1],angle=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);if(!h||Math.abs(angle)>Math.abs(h.angle))h={i,j,k,ei,ek,angle}}if(h&&Math.abs(h.angle)>Math.PI*.60){let a=edges[h.ei],b=edges[h.ek];hinges.push({...h,K:p.bend*Math.sqrt(a.A*b.A)*p.diameter**2/(16*((a.L+b.L)/2))})}});net={...base,edges,adj,hinges};variant.checks={degreesMatch:adj.every((a,i)=>a.length===base.adj[i].length),coordinatesMatch:net.X.every((v,i)=>v===base.X[i]),volume:edges.reduce((s,e)=>s+e.A*e.L,0),thresholdsMatch:edges.every((e,i)=>e.threshold===base.edges[i].threshold),connected:connected(pairs),edgeCount:edges.length,hinges:hinges.length,baseHinges:base.hinges.length};}
 return{family:base.family,seed:base.seed,delta,target,originalMetrics,attempts,variant,base,net,bestRejected:!variant?bestAll:null}
};return {plan,search}})();
function modalAudit(M,D,graphs,runs){
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 return graphs.map(g=>{const net=g.net,X=net.X,n=2*net.N, H=Array.from({length:n},()=>Array(n).fill(0)),HA=H.map(r=>r.slice());const add=(inds,vals,k,ax)=>{for(let i=0;i<inds.length;i++)for(let j=0;j<inds.length;j++){const v=k*vals[i]*vals[j];H[inds[i]][inds[j]]+=v;if(ax)HA[inds[i]][inds[j]]+=v}};
 for(const e of net.edges){const dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;add([2*e.i,2*e.i+1,2*e.j,2*e.j+1],[-dx,-dy,dx,dy],.08*e.A/e.L,true)}
 for(const h of net.hinges){const ux=X[2*h.i]-X[2*h.j],uy=X[2*h.i+1]-X[2*h.j+1],vx=X[2*h.k]-X[2*h.j],vy=X[2*h.k+1]-X[2*h.j+1],u2=ux*ux+uy*uy,v2=vx*vx+vy*vy,a=uy/u2,b=-ux/u2,c=-vy/v2,d=vx/v2;add([2*h.i,2*h.i+1,2*h.j,2*h.j+1,2*h.k,2*h.k+1],[a,b,-a-c,-b-d,c,d],h.K,false)}
 const free=D.boundary(net,0,0).free,F=free.map(i=>free.map(j=>H[i][j])),ev=M.eigen(F,true),metrics=M.graphMetrics(net,false),modes={values:ev.values,vectors:ev.vectors,freeDOFs:free};
 const angles=[0,45,90].map(angle=>{let t=angle*Math.PI/180,nx=Math.cos(t),ny=Math.sin(t),u=Array(n);for(let i=0;i<net.N;i++){let q=(X[2*i]-.5)*nx+(X[2*i+1]-.5)*ny;u[2*i]=q*nx;u[2*i+1]=q*ny}let hu=H.map(row=>dot(row,u)),f=free.map(i=>hu[i]),born=dot(u,hu),axialBorn=dot(u,HA.map(row=>dot(row,u))),overlaps=ev.vectors.map(v=>dot(v,f)),contrib=overlaps.map((f,i)=>f*f/ev.values[i]),relax=contrib.reduce((a,b)=>a+b,0),tangent=born-relax,observed=runs.find(r=>r.seed===g.seed&&r.condition===g.condition&&r.angle===angle&&r.ruptureEnabled).metrics.stiffness;
 return {angle,born,axialBorn,hingeBorn:born-axialBorn,relax,relaxFraction:relax/born,tangent,observed,relativeError:Math.abs(tangent/observed-1),softQuartileContribution:contrib.slice(0,8).reduce((a,b)=>a+b,0)/relax,overlaps,modeContributions:contrib}});
 return {family:g.family,seed:g.seed,condition:g.condition,metrics,modes,angles}
 })
}
const p1=stage1.plan(M);
const cfg={...p1.config,steps:300000,restarts:3};
const results=[];
for(const old of p1.results){const r=stage2.search(M,M.build(old.family,old.seed),old.delta,{...cfg,startPairs:old.bestRejected?.pairs});results.push({...r,stage:2})}
for(const family of ["isotropic","modular"])for(const seed of cfg.seeds)for(const delta of family==="modular"?[2]:[-2,2]){const r=stage2.search(M,M.build(family,seed),delta,{...cfg,steps:160000,restarts:2});results.push({...r,stage:3})}
const plans=results.filter(x=>x.variant),graphs=[],runs=[];
for(const x of plans){if(!x.variant.checks.connected||!x.variant.checks.degreesMatch||!x.variant.checks.coordinatesMatch||!x.variant.checks.thresholdsMatch||Math.abs(x.variant.checks.volume-x.base.p.phi)>1e-10)throw Error('Failed graph invariant');if(!graphs.some(g=>g.seed===x.seed&&g.family===x.family&&g.condition==="original"))graphs.push({family:x.family,seed:x.seed,condition:"original",net:x.base});graphs.push({family:x.family,seed:x.seed,condition:'central+'+x.delta,net:x.net})}
for(const g of graphs){for(const angle of [0,45,90]){const sim=D.simulate(g.net,angle,{steps:240,cap:.85,probe:.002,tol:2e-9,maxIter:4800,frames:false});runs.push({family:g.family,seed:g.seed,condition:g.condition,ruptureEnabled:true,angle,metrics:sim.metrics,curve:sim.curve})}
const net={...g.net,edges:g.net.edges.map(e=>({...e,threshold:1e6}))},sim=D.simulate(net,90,{steps:240,cap:.85,probe:.002,tol:2e-9,maxIter:4800,frames:false});runs.push({family:g.family,seed:g.seed,condition:g.condition,ruptureEnabled:false,angle:90,metrics:sim.metrics,curve:sim.curve})}
const modal=modalAudit(M,D,graphs,runs),pairs=[],nd=[];
for(const x of plans){for(const angle of [0,45,90]){const a=runs.find(r=>r.seed===x.seed&&r.condition==="original"&&r.ruptureEnabled&&r.angle===angle),b=runs.find(r=>r.seed===x.seed&&r.condition==='central+'+x.delta&&r.ruptureEnabled&&r.angle===angle),q=.85*28/240,a0=a.curve.find(z=>Math.abs(z.q-q)<1e-10),b0=b.curve.find(z=>Math.abs(z.q-q)<1e-10);pairs.push({seed:x.seed,delta:x.delta,angle,affineRatio:1+x.variant.metrics.relMoments[angle/15],stiffnessRatio:b.metrics.stiffness/a.metrics.stiffness,peakRatio:b.metrics.strength/a.metrics.strength,workRatio:a.metrics.censored||b.metrics.censored?null:b.metrics.work/a.metrics.work,strain:[a.metrics.failureStrain,b.metrics.failureStrain],crit:[a.metrics.criterion,b.metrics.criterion],damage:[a.metrics.finalDamage,b.metrics.finalDamage],commonQ:q,commonWorkRatio:a0&&b0?b0.work/a0.work:null})}
const a=runs.find(r=>r.seed===x.seed&&r.condition==="original"&&!r.ruptureEnabled),b=runs.find(r=>r.seed===x.seed&&r.condition==='central+'+x.delta&&!r.ruptureEnabled);nd.push({seed:x.seed,delta:x.delta,workToCapRatio:b.metrics.work/a.metrics.work,peakRatio:b.metrics.strength/a.metrics.strength,cap:[a.metrics.censored,b.metrics.censored],damages:[a.metrics.finalDamage,b.metrics.finalDamage]})}
const review=[...p1.results.map(x=>({...x,stage:1})),...results].map(({base,net,...x})=>x);
const configs={"stage1":{"seeds":[17,29,43],"families":{"isotropic":[-4,4],"modular":[4]},"angles":[0,15,30,45,60,75,90,105,120,135,150,165],"steps":220000,"restarts":4,"maxRelativeMoment":0.03,"maxRelativeLength":0.02,"minChanged":8,"maxLengthRatio":1.15,"cost":"5*(cut-target)^2 +3000*mean(relativeMoment^2)+1200*relativeLength^2"},"stage2":{"seeds":[17,29,43],"families":{"isotropic":[-4,4],"modular":[4]},"angles":[0,15,30,45,60,75,90,105,120,135,150,165],"steps":300000,"restarts":3,"maxRelativeMoment":0.03,"maxRelativeLength":0.02,"minChanged":8,"maxLengthRatio":1.15,"cost":"40*(cut-target)^2 +3000*mean(relativeMoment^2)+10000*relativeLength^2 +200000*positivePart(maxRelMoment-.03)^2 +200000*positivePart(abs(lengthChange)-.02)^2","restart0":"start best rejected stage1 graph where available"},"stage3":{"seeds":[17,29,43],"families":{"isotropic":[-2,2],"modular":[2]},"angles":[0,15,30,45,60,75,90,105,120,135,150,165],"steps":160000,"restarts":2,"maxRelativeMoment":0.03,"maxRelativeLength":0.02,"minChanged":8,"maxLengthRatio":1.15,"restart0":"original graph","cost":"same as stage2"}};
const dataset={schema:"scienceclaw-topology-moment-controls-v1",date:"2026-12-31",model:"Original model.js and directional.js, nondimensional, fixed perimeter",sourceVersion:"8583b6ab3d183eb2a0a0e9402fbcee211e39bef3",configs,search:review,graphs,runs,modal,pairs,noRupturePairs:nd,summary:{searchRequests:review.length,restarts:review.flatMap(x=>x.attempts).length,admittedRestarts:review.flatMap(x=>x.attempts).filter(x=>x.valid).length,admittedContrasts:review.filter(x=>x.variant).length,distinctGraphs:graphs.length,validRuns:runs.filter(x=>x.metrics.valid).length,totalRuns:runs.length,states:runs.reduce((a,b)=>a+b.curve.length,0),modeProbeMaxRelativeError:Math.max(...modal.flatMap(x=>x.angles.map(y=>y.relativeError))),maxResidual:Math.max(...runs.map(x=>x.metrics.maxResidual))}};
console.log(JSON.stringify(dataset));