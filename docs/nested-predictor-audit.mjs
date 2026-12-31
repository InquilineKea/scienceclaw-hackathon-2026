// Directional predictive-transfer audit (Node 18+; no dependencies / new nonlinear simulations).
// Run from either docs/ or collagen-network-atlas/: node nested-predictor-audit.mjs > nested-predictor-audit.json
import {readFileSync,existsSync} from "node:fs";
const model=existsSync(new URL("./model.js",import.meta.url))?new URL("./model.js",import.meta.url):new URL("../collagen-network-atlas/model.js",import.meta.url);
const root={};Function("globalThis","module",readFileSync(model,"utf8"))(root,undefined);
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),"utf8"));

// Static features, train-only ridge, grouped outer/inner cross validation.
function createPredictorAudit(M, archived, rewires) {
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
const rows=[],byGraph=new Map();
function add(g,family,seed,condition,runs){
 const G=addedAdj(g),gm=M.graphMetrics(G,false),S=hessian(G),gid=[family,seed,condition].join(':'),base=[family,seed].join(':');
 byGraph.set(gid,{family,seed,condition,graphId:gid,baseId:base,degreeVariance:gm.degreeVariance,lambda2:gm.lambda2});
 for(const r of runs){const m=r.metrics??r;if(!m.valid||!m.stiffnessValid)continue;const z=feats(G,r.angle,gm,S),curve=r.curve;
 const workAt=(q)=>curve?curve.find(p=>Math.abs(p.q-q)<1e-10)?.work??null:null;
 rows.push({family,seed,condition,angle:r.angle,graphId:gid,baseId:base,x:z.x,tangent:z.tangent,probe:m.stiffness,relaxFraction:z.relaxFraction,peak:m.strength,work:m.work,censored:m.censored,failureStrain:m.failureStrain,criterion:m.criterion,workAt085:workAt(.085),workAt1275:workAt(.1275),workAt17:workAt(.17)});
 }
}
for(const family of [...new Set(archived.rows.map(r=>r.family))])for(const seed of archived.seeds){
 let source=archived.rows.filter(r=>r.family===family&&r.seed===seed),g=M.build(family,seed,archived.params);
 // Preserve historical metrics for old cases, full exact curve from duplicated rerun only when available; target historic endpoint remains historic.
 if(family==='aligned')source=source.map(r=>({...r,curve:rewires.runs.find(s=>s.condition==='original'&&s.seed===seed&&s.angle===r.angle)?.curve}));
 add(g,family,seed,'original',source)
}
for(const g of rewires.graphs.filter(g=>g.condition!=='original')){
 const runs=rewires.runs.filter(r=>r.seed===g.seed&&r.condition===g.condition);if(runs.length)add(g,'aligned',g.seed,g.condition,runs)
}
if(rows.some(r=>r.x.some(x=>!Number.isFinite(x))))throw Error('Non-finite features');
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
const scenarios=[
 {id:'archive-252',data:rows.filter(r=>r.condition==='original'),targets:['peak','resolvedWork','cap'],split:['family','seed']},
 {id:'archive+distinct-rewires-300',data:rows,targets:['peak','resolvedWork','cap'],split:['family','seed']},
 {id:'aligned-rewire-curves-84',data:rows.filter(r=>r.family==='aligned'&&r.workAt17!==null),targets:['workAt085','workAt1275','workAt17'],split:['seed']}
];
const results=[],predictions=[];
for(const sc of scenarios)for(const target of sc.targets){
 const binary=target==='cap';const observations=sc.data.filter(r=>target==='resolvedWork'?!r.censored&&r.work>0:binary||r[target]>0).map(r=>({...r,y:binary?+r.censored:log(target==='resolvedWork'?r.work:r[target])}));
 for(const split of sc.split)for(const model of models){
  const folds=[];let pooled=[];
  for(const group of [...new Set(observations.map(r=>r[split]))]){
   const train=observations.filter(r=>r[split]!==group),test=observations.filter(r=>r[split]===group);if(!train.length||!test.length)continue;
   const tuned=tune(train,split,model.count,binary),fit0=fit(train,model.count,tuned.lambda),yhat=test.map(r=>binary?Math.max(0,Math.min(1,fit0.pred(r))):fit0.pred(r));
   const met=assess(test,yhat);folds.push({heldGroup:group,trainRows:train.length,...met,...tuned});
   test.forEach((r,i)=>{pooled.push({...r,p:yhat[i]});predictions.push({scenario:sc.id,target,split,model:model.name,heldGroup:group,graphId:r.graphId,angle:r.angle,actual:r.y,prediction:yhat[i]})})
  }
  results.push({scenario:sc.id,target,split,model:model.name,...assess(pooled,pooled.map(r=>r.p)),macroFoldRMSE:Math.sqrt(avg(folds.map(f=>f.RMSE**2))),folds});
 }
}
const out={schema:'nested-transfer-v1',notes:{source:'252 historic directional metrics; 48 distinct modified reruns; original aligned reruns provide same-protocol curves only, not duplicate labels.',target:'log observed peak reaction over recorded curve, not ultimate failure strength; log stop-work conditional on resolved stop, excluding caps; cap indicator, clipped linear ridge; common work at exact q=0.085, .1275, .17; all archived valid graphs reached these q if full curves available.',weight:'equal weight per family-seed base graph, divide by available row count (variants/angles). Inner held-group average fold MSE; pooled metrics also base-balanced. No independence claim beyond three base coordinate seeds. All geometry features static; no measured initial tangent or endpoint feature.',ridge:'Train-only centering/scaling; lambda grid mean weighted squared loss plus lambda ||beta||^2; choose same grouping inner folds; intercept unpenalized. Classifier is linear ridge with clipped probabilities, not calibrated logistic.',mechanics:'Rest Hessian exact axial toe and hinge angular terms; fixed perimeter free interior, affine load overlap eigen-projection; no dynamic modes here. Nondimensional.',scope:'Exploratory within same toy law: leave-family-out (whole aligned+modified family together) and leave-one-base-seed-out (seed across all families). No new law, size, specimen holdout; common-strain tests aligned only.'},columns,models,lambdaGrid,graphs:[...byGraph.values()],rows,results,predictions};
return out;
}

function jointFamilySeedAudit(data){const sum=a=>a.reduce((s,v)=>s+v,0),avg=a=>sum(a)/a.length,dot=(a,b)=>sum(a.map((v,i)=>v*b[i])),log=x=>Math.log(Math.max(1e-15,x));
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

const results=[],predictions=[];
function tuneJoint(train,k){
 if(!k)return {lambda:0,innerMSE:null};const fs=[...new Set(train.map(x=>x.family))],ss=[...new Set(train.map(x=>x.seed))];let best={lambda:lambdaGrid[0],innerMSE:Infinity};
 for(const lambda of lambdaGrid){const scores=[];for(const family of fs)for(const seed of ss){const tr=train.filter(r=>r.family!==family&&r.seed!==seed),te=train.filter(r=>r.family===family&&r.seed===seed);if(!tr.length||!te.length)continue;const fit0=fit(tr,k,lambda);scores.push(scoreFold(te,te.map(fit0.pred),false));}
 const mse=avg(scores);if(mse<best.innerMSE)best={lambda,innerMSE:mse}}
 return best
}
for(const scenario of ['archive-252','archive+distinct-rewires-300'])for(const target of ['peak','resolvedWork']){
 const rs=data.rows.filter(r=>(scenario!=='archive-252'||r.condition==='original')&&(target!=='resolvedWork'||(!r.censored&&r.work>0))).map(r=>({...r,y:log(target==='peak'?r.peak:r.work)})),families=[...new Set(rs.map(r=>r.family))],seeds=[...new Set(rs.map(r=>r.seed))];
 for(const model of data.models){const folds=[],pool=[];for(const family of families)for(const seed of seeds){
  const tr=rs.filter(r=>r.family!==family&&r.seed!==seed),te=rs.filter(r=>r.family===family&&r.seed===seed);if(!tr.length||!te.length)continue;const tuned=tuneJoint(tr,model.count),f=fit(tr,model.count,tuned.lambda),p=te.map(f.pred);folds.push({heldFamily:family,heldSeed:seed,trainRows:tr.length,...tuned,...assess(te,p)});te.forEach((r,i)=>{pool.push({...r,p:p[i]});predictions.push({scenario,target,split:'joint-family-seed',model:model.name,heldFamily:family,heldSeed:seed,graphId:r.graphId,angle:r.angle,actual:r.y,prediction:p[i]})})
 }
 results.push({scenario,target,split:'joint-family-seed',model:model.name,...assess(pool,pool.map(r=>r.p)),macroFoldRMSE:Math.sqrt(avg(folds.map(f=>f.RMSE**2))),folds})
 }
}
return {notes:'Joint outer holds out both family and coordinate seed: training excludes every row sharing either held family or seed, test only their intersection. Inner folds repeat same rule on training. This is a substantially stricter test; only three seed geometries, no law holdout. Conditional work omits caps.',results,predictions}
}
const audit=createPredictorAudit(root.CollagenAtlas,read("./data/directional.json"),read("./data/transverse-rewire-results.json"));
const joint=jointFamilySeedAudit(audit);
const pack=(p)=>[p.scenario,p.target,p.split,p.model,p.heldGroup??null,p.heldFamily??null,p.heldSeed??null,p.graphId,p.angle,p.actual,p.prediction];
const output={...audit,results:[...audit.results,...joint.results],jointNotes:joint.notes,predictionColumns:["scenario","target","split","model","heldGroup","heldFamily","heldSeed","graphId","angle","actual","prediction"],predictions:[...audit.predictions,...joint.predictions].map(pack)};
console.log(JSON.stringify(output));
