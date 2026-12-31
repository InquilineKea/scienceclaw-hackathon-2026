// Cross-arm paired common-strain work prediction audit; no new simulation run.
// Usage: node cross-arm-predictor-audit.mjs geometry-controls.json topology-controls.json law-controls.json > audit.json
// Supply the relative or absolute file paths of the 3 archived experimental JSON artifacts.
import {readFileSync,existsSync} from "node:fs";
const model=existsSync(new URL("./model.js",import.meta.url))?new URL("./model.js",import.meta.url):new URL("../collagen-network-atlas/model.js",import.meta.url);
const root={};Function("globalThis","module",readFileSync(model,"utf8"))(root,undefined);
const args=process.argv.slice(2);if(args.length!==3)throw Error("Provide geometry, topology and mechanical-law JSON files, in that order.");
function crossArmAudit(M, geo, topo, law){
const eps=1e-15, log=x=>Math.log(Math.max(eps,x)), sum=a=>a.reduce((s,v)=>s+v,0), avg=a=>sum(a)/a.length, dot=(a,b)=>sum(a.map((v,i)=>v*b[i])), sd=a=>Math.sqrt(avg(a.map(x=>(x-avg(a))**2))), cv=a=>sd(a)/Math.abs(avg(a));
const columns=[
  {name:'orientation',features:['log_volume','direction_moment2','log_direction_moment4']},
  {name:'geometry',features:['log_mean_length','length_cv','length_orientation_cov','hinges_per_node','mean_bend_deficit']},
  {name:'topology',features:['degree_variance','log_lambda2','clustering','max_betweenness','edge_connectivity']},
  {name:'mechanical',features:['log_born','log_relaxed_tangent','nonaffine_fraction','soft_quartile_fraction','log_free_eigmin','modal_participation']}
];
const models=[{name:'mean',count:0},...columns.map((x,i)=>({name:columns.slice(0,i+1).map(x=>x.name).join('+'),count:columns.slice(0,i+1).reduce((s,b)=>s+b.features.length,0)}))];
const names=columns.flatMap(x=>x.features);
function addedAdj(g){if(g.adj)return g;let adj=Array.from({length:g.N},()=>[]);g.edges.forEach((e,k)=>{adj[e.i].push([e.j,k]);adj[e.j].push([e.i,k]);});return {...g,adj}}
function hessian(g){
 const X=g.X,n=X.length,H=Array.from({length:n},()=>Array(n).fill(0)), add=(ids,v,k)=>{for(let i=0;i<ids.length;i++)for(let j=0;j<ids.length;j++)H[ids[i]][ids[j]]+=k*v[i]*v[j]};
 for(const e of g.edges){let dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;add([2*e.i,2*e.i+1,2*e.j,2*e.j+1],[-dx,-dy,dx,dy],.08*e.A/e.L)}
 for(const h of g.hinges){let ux=X[2*h.i]-X[2*h.j],uy=X[2*h.i+1]-X[2*h.j+1],vx=X[2*h.k]-X[2*h.j],vy=X[2*h.k+1]-X[2*h.j+1],u2=ux*ux+uy*uy,v2=vx*vx+vy*vy;let a=uy/u2,b=-ux/u2,c=-vy/v2,e=vx/v2;add([2*h.i,2*h.i+1,2*h.j,2*h.j+1,2*h.k,2*h.k+1],[a,b,-a-c,-b-e,c,e],h.K)}
 const f=[];for(let j=0;j<g.N;j++){const x=X[2*j],y=X[2*j+1];if(x!==0&&x!==1&&y!==0&&y!==1)f.push(2*j,2*j+1)}
 const es=M.eigen(f.map(i=>f.map(j=>H[i][j])),true),floor=es.values.at(-1)*1e-10;
 return {H,f,es,floor}
}
function feats(g,angle,gm,S){
 const t=angle*Math.PI/180,nx=Math.cos(t),ny=Math.sin(t),L=g.edges.map(e=>e.L),vol=g.edges.map(e=>e.A*e.L),V=sum(vol),proj=g.edges.map(e=>((g.X[2*e.j]-g.X[2*e.i])*nx+(g.X[2*e.j+1]-g.X[2*e.i+1])*ny)**2/e.L**2),m2=dot(vol,proj)/V,m4=dot(vol,proj.map(x=>x*x))/V,cov=dot(vol,L.map((l,i)=>(l/avg(L)-1)*(proj[i]-m2)))/V;
 const u=Array(g.X.length);for(let j=0;j<g.N;j++){let q=(g.X[2*j]-.5)*nx+(g.X[2*j+1]-.5)*ny;u[2*j]=q*nx;u[2*j+1]=q*ny}
 const Hu=S.H.map(row=>dot(row,u)),born=dot(u,Hu),f=S.f.map(i=>Hu[i]),gains=S.es.values.map((l,i)=>l>S.floor?dot(f,S.es.vectors[i])**2/l:0),relax=sum(gains),K=born-relax,soft=sum(gains.slice(0,Math.floor(gains.length/4)))/Math.max(eps,relax),part=relax**2/Math.max(eps*eps,sum(gains.map(x=>x*x)))/gains.length;
 return {x:[log(V),m2,log(m4),log(avg(L)),cv(L),cov,g.hinges.length/g.N,avg(g.hinges.map(h=>Math.PI-Math.abs(h.angle))),gm.degreeVariance,log(gm.lambda2),gm.clustering,gm.maxBetweenness,gm.edgeConnectivity,log(born),log(K),relax/born,soft,log(S.es.values[0]),part],tangent:K,born,relaxFraction:relax/born}
}

const lambdaGrid=[.0001,.001,.01,.1,1,10,100];
function wts(rs){const counts={};for(const r of rs)counts[r.baseId]=(counts[r.baseId]??0)+1;const base=Object.keys(counts).length;return rs.map(r=>1/(counts[r.baseId]*base))}
function solve(A,b){const z=A.map((r,i)=>[...r,b[i]]),n=b.length;for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(z[i][k])>Math.abs(z[p][k]))p=i;[z[k],z[p]]=[z[p],z[k]];if(Math.abs(z[k][k])<1e-20)throw Error('singular ridge');for(let i=k+1;i<n;i++){let q=z[i][k]/z[k][k];for(let j=k;j<=n;j++)z[i][j]-=q*z[k][j]}}let x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=z[i][n];for(let j=i+1;j<n;j++)s-=z[i][j]*x[j];x[i]=s/z[i][i]}return x}
function fit(rs,k,lambda){const w=wts(rs),meanY=dot(w,rs.map(r=>r.y));if(!k)return {pred:()=>meanY,meanY};
 const mu=Array.from({length:k},(_,j)=>dot(w,rs.map(r=>r.x[j]))),sig=mu.map((m,j)=>Math.sqrt(dot(w,rs.map(r=>(r.x[j]-m)**2)))),zx=r=>mu.map((m,j)=>sig[j]>1e-12?(r.x[j]-m)/sig[j]:0),A=Array.from({length:k},(_,i)=>Array.from({length:k},(_,j)=>i===j?lambda:0)),b=Array(k).fill(0);
 rs.forEach((r,i)=>{const x=zx(r);for(let j=0;j<k;j++){b[j]+=w[i]*x[j]*(r.y-meanY);for(let l=0;l<k;l++)A[j][l]+=w[i]*x[j]*x[l]}});
 const beta=solve(A,b);return {pred:r=>meanY+dot(beta,zx(r)),meanY,beta,mu,sig}
}
function assess(rs,p){const w=wts(rs),mu=dot(w,rs.map(r=>r.y)),sse=dot(w,rs.map((r,i)=>(r.y-p[i])**2)),s0=dot(w,rs.map(r=>(r.y-mu)**2));return {n:rs.length,groups:new Set(rs.map(r=>r.baseId)).size,RMSE:Math.sqrt(sse),R2:s0>1e-12?1-sse/s0:null,MAE:dot(w,rs.map((r,i)=>Math.abs(r.y-p[i]))),bias:dot(w,rs.map((r,i)=>p[i]-r.y))}}
function scoreFold(rs,pr,binary){return assess(rs,binary?pr.map(x=>Math.max(0,Math.min(1,x))):pr).RMSE**2}
function tune(train,key,k,binary){if(!k)return {lambda:0,innerMSE:null};const gr=[...new Set(train.map(r=>r[key]))];let best={lambda:lambdaGrid[0],innerMSE:Infinity};for(const lambda of lambdaGrid){let ms=[];for(const g of gr){const tr=train.filter(r=>r[key]!==g),te=train.filter(r=>r[key]===g);if(!tr.length)continue;const f=fit(tr,k,lambda);ms.push(scoreFold(te,te.map(f.pred),binary))}const mse=avg(ms);if(mse<best.innerMSE)best={lambda,innerMSE:mse}}return best}

const staticNames=names, lawNames=['delta_log_bend','delta_crimp','delta_log_mean_threshold_enabled','delta_damage_disabled','delta_direction_weighted_threshold_enabled','delta_threshold_assignment_changed'];
// Features are within-pair differences; all rows represent intervention relative to same graph-family seed baseline and matched solver resolution.
const models2=[...models,{name:'orientation+geometry+topology+mechanical+law',count:names.length+lawNames.length}];
const rows=[],excluded=[],baseCache=new WeakMap();
function vector(g,ang){
 let cached=baseCache.get(g);if(!cached){const G=addedAdj(g);cached={G,gm:M.graphMetrics(G,false),S:hessian(G),angles:new Map()};baseCache.set(g,cached)}let f=cached.angles.get(ang);if(!f){f=feats(cached.G,ang,cached.gm,cached.S);cached.angles.set(ang,f)}return f;
}
function threshold(g,ang){
 const n=[Math.cos(ang*Math.PI/180),Math.sin(ang*Math.PI/180)],vals=g.edges.map(e=>e.threshold),disabled=vals.every(v=>v>1);
 let t=disabled?0:avg(vals),weights=g.edges.map(e=>e.A*e.L*((g.X[2*e.j]-g.X[2*e.i])*n[0]/e.L+(g.X[2*e.j+1]-g.X[2*e.i+1])*n[1]/e.L)**4);
 return {disabled:+disabled,mean:disabled?0:log(t),wmean:disabled?0:dot(weights,vals)/sum(weights)};
}
function pair(source,family,seed,condition,angle,baseline,variant,baseRun,varRun){
 let fg=vector(baseline,angle),fv=vector(variant,angle),t0=threshold(baseline,angle),t1=threshold(variant,angle),changed=baseline.edges.length===variant.edges.length&&baseline.edges.every((e,i)=>e.i===variant.edges[i].i&&e.j===variant.edges[i].j)?baseline.edges.filter((e,i)=>e.threshold!==variant.edges[i].threshold).length/baseline.edges.length:0;
 const x=fv.x.map((v,i)=>v-fg.x[i]).concat([log(variant.p.bend)-log(baseline.p.bend),variant.p.crimp-baseline.p.crimp,t1.disabled?0:t1.mean-t0.mean,t1.disabled-t0.disabled,t1.disabled?0:t1.wmean-t0.wmean,changed]);
 const out={source,family,seed,condition,angle,baseId:family+':'+seed,graphId:[source,family,seed,condition].join(':'),steps:varRun.metrics.steps,x,orientationLogRatio:fv.x[2]-fg.x[2],tangentLogRatio:log(fv.tangent/fg.tangent),baseTangent:fg.tangent,varTangent:fv.tangent,observedSecantRatio:varRun.metrics.stiffness/baseRun.metrics.stiffness};
 for(const [target,q] of [['work085',.085],['work17',.17]]){
  const b=baseRun.curve.find(v=>Math.abs(v.q-q)<1e-10&&v.converged),v=varRun.curve.find(v=>Math.abs(v.q-q)<1e-10&&v.converged);
  out[target]=b&&v&&b.work>0&&v.work>0?log(v.work/b.work):null;
  if(out[target]===null)excluded.push({source,family,seed,condition,angle,target,reason:'missing/nonpositive converged exact common strain'});
 }
 rows.push(out)
}
for(const g of geo.graphs.filter(g=>g.amplitude!==0)){
 const base=geo.graphs.find(h=>h.family===g.family&&h.seed===g.seed&&h.amplitude===0);
 for(const r of geo.runs.filter(r=>r.family===g.family&&r.seed===g.seed&&r.condition===g.condition)){
  const br=geo.runs.find(t=>t.family===g.family&&t.seed===g.seed&&t.amplitude===0&&t.angle===r.angle);
  pair('geometry',g.family,g.seed,g.condition,r.angle,base,g,br,r)
 }
}
for(const g of topo.graphs.filter(g=>g.condition!=='original')){
 const base=topo.graphs.find(h=>h.family===g.family&&h.seed===g.seed&&h.condition==='original').net;
 for(const r of topo.runs.filter(r=>r.family===g.family&&r.seed===g.seed&&r.condition===g.condition&&r.ruptureEnabled)){
  const br=topo.runs.find(t=>t.family===g.family&&t.seed===g.seed&&t.condition==='original'&&t.angle===r.angle&&t.ruptureEnabled);
  pair('topology',g.family,g.seed,g.condition,r.angle,base,g.net,br,r)
 }
}
for(const g of law.graphs)for(const d of g.designs.filter(d=>d.condition!=='baseline')){
 const base=g.base,v={...base,p:d.p,edges:base.edges.map((e,i)=>({...e,threshold:d.thresholds[i]})),hinges:base.hinges.map((h,i)=>({...h,K:d.hingeK[i]}))};
 for(const r of g.runs.filter(r=>r.condition===d.condition)){
  const br=g.runs.find(t=>t.condition==='baseline'&&t.angle===r.angle);
  pair('law',g.family,g.seed,d.condition,r.angle,base,v,br,r)
 }
}
if(rows.some(r=>r.x.some(x=>!Number.isFinite(x))))throw Error('Nonfinite feature');
const results=[],predictions=[];
for(const target of ['work085','work17']){
 const rs=rows.filter(r=>r[target]!==null).map(r=>({...r,y:r[target]}));
 for(const split of ['source','condition','seed']){
  const groups=[...new Set(rs.map(r=>r[split]))];
  for(const model of [{name:'zero-change-null',direct:()=>0},{name:'affine-orientation-unit-slope',direct:r=>r.orientationLogRatio},{name:'rest-tangent-unit-slope',direct:r=>r.tangentLogRatio},...models2]){
   const folds=[],pool=[];
   for(const group of groups){
    const train=rs.filter(r=>r[split]!==group),test=rs.filter(r=>r[split]===group);if(!train.length||!test.length)continue;
    const tuned=model.direct?{lambda:null,innerMSE:null}:tune(train,split,model.count,false),fit0=model.direct?{pred:model.direct}:fit(train,model.count,tuned.lambda),p=test.map(fit0.pred);
    folds.push({heldGroup:group,...assess(test,p),...tuned});
    test.forEach((r,i)=>{pool.push({...r,p:p[i]});predictions.push([target,split,model.name,group,r.graphId,r.angle,r.y,p[i]])})
   }
   results.push({target,split,model:model.name,...assess(pool,pool.map(r=>r.p)),macroFoldRMSE:Math.sqrt(avg(folds.map(f=>f.RMSE**2))),folds});
  }
 }
}
const directBySource=[];
for(const target of ['work085','work17'])for(const source of [...new Set(rows.map(r=>r.source))]){
 const rs=rows.filter(r=>r.source===source&&r[target]!==null).map(r=>({...r,y:r[target]}));
 directBySource.push({target,source,n:rs.length,zero:assess(rs,rs.map(()=>0)),orientation:assess(rs,rs.map(r=>r.orientationLogRatio)),restTangent:assess(rs,rs.map(r=>r.tangentLogRatio))})
}
return {schema:'cross-arm-paired-ratio-v1',design:{target:'log ratio of variant work to matched baseline work at the same exact applied strain q=.085 or .17, not ultimate work. Each baseline is matched within source and protocol; baseline itself is not another observation. No topology no-rupture duplicates in this primary dataset; separate law no_damage contrast is retained. Do not infer independent n=141; only 3 base coordinate seeds and 6 family-seed blocks.',protocol:'Geometry/topology 240 steps vs mechanics-law 120 steps. Paired ratio lowers but does not remove protocol-specific integration differences. Source holdout is partly protocol holdout, confounded with intervention type. Condition held-out within sources and seed held-out across all sources. Only two families, so no unseen-family claim. Ridge features are DELTAS from corresponding baseline. Same 19 static features and six explicit law/threshold features. Hold source/condition/seed out; tune within train on same grouping, train-only scaling, inverse family-seed row-count weights.',nulls:'Zero-change prediction, affine axial orientation change, analytical relaxed tangent change, each with fixed unit slope. In log-ratio space, these predict the work ratio if the corresponding linear stiffness ratio remains valid at finite strain. All observed work outcomes are labels only.',limits:'A withheld arm with an unseen law feature has zero train variance, so the model cannot infer that coefficient; it is a deliberately hard extrapolation test. No cross compound topology+geometry+constitutive experiment here.'},featureColumns:[...staticNames,...lawNames],models:models2,rows,excluded,results,directBySource,predictionColumns:['target','split','model','heldGroup','graphId','angle','actual','prediction'],predictions};
}

const [geo,topo,law]=args.map(p=>JSON.parse(readFileSync(p,"utf8")));
console.log(JSON.stringify(crossArmAudit(root.CollagenAtlas,geo,topo,law)));
