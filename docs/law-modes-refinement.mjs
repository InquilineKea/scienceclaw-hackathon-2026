// Supplemental 240-step refinement. Node script beside original model.js and directional.js.
import {readFileSync} from "node:fs";
const root={};for(const file of ["model.js","directional.js"])Function("globalThis","module",readFileSync(new URL(file,import.meta.url),"utf8"))(root,undefined);
// Independent interventions at frozen embedded graph. See archived model.js and directional.js.
function makeCampaign(M,D) {
const families=['aligned','modular'],seeds=[17,29,43],angles=[0,45,90],conditions=['baseline','bend_low','recruit_late','bend_low_recruit_late','threshold_permute','no_damage'];
const options={steps:240,cap:.85,probe:.002,tol:2e-9,maxIter:4800,frames:false};
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function variant(base,c){
 const net={...base,p:{...base.p},edges:base.edges.map(e=>({...e})),hinges:base.hinges.map(h=>({...h}))};
 if(c==='bend_low'||c==='bend_low_recruit_late'){net.p.bend=5;for(const h of net.hinges)h.K*=.25;}
 if(c==='recruit_late'||c==='bend_low_recruit_late')net.p.crimp=.08;
 if(c==='threshold_permute'){const ts=net.edges.map(e=>e.threshold),r=M.rng(base.seed+47381);for(let i=ts.length-1;i>0;--i){const j=Math.floor(r()*(i+1));[ts[i],ts[j]]=[ts[j],ts[i]];}net.edges.forEach((e,i)=>e.threshold=ts[i]);}
 if(c==='no_damage')net.edges.forEach(e=>e.threshold=1e6);
 const immutable=base.edges.every((e,i)=>{const q=net.edges[i];return q.i===e.i&&q.j===e.j&&q.A===e.A&&q.L===e.L&&q.sac===e.sac})&&base.hinges.every((h,i)=>{const k=net.hinges[i];return h.i===k.i&&h.j===k.j&&h.k===k.k&&h.ei===k.ei&&h.ek===k.ek&&h.angle===k.angle})&&base.X.every((x,i)=>x===net.X[i]);
 if(!immutable)throw Error('frozen graph violated');
 if(c==='threshold_permute'&&JSON.stringify(base.edges.map(e=>e.threshold).sort((a,b)=>a-b))!==JSON.stringify(net.edges.map(e=>e.threshold).sort((a,b)=>a-b)))throw Error('threshold multiset changed');
 return net;
}
function modal(net){
 const n=net.X.length,X=net.X,H=Array.from({length:n},()=>Array(n).fill(0));
 const add=(inds,vals,k)=>{for(let i=0;i<inds.length;i++)for(let j=0;j<inds.length;j++)H[inds[i]][inds[j]]+=k*vals[i]*vals[j]};
 for(const e of net.edges){const dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;add([2*e.i,2*e.i+1,2*e.j,2*e.j+1],[-dx,-dy,dx,dy],.08*e.A/e.L);}
 for(const h of net.hinges){const ux=X[2*h.i]-X[2*h.j],uy=X[2*h.i+1]-X[2*h.j+1],vx=X[2*h.k]-X[2*h.j],vy=X[2*h.k+1]-X[2*h.j+1],u2=ux*ux+uy*uy,v2=vx*vx+vy*vy,a=uy/u2,b=-ux/u2,c=-vy/v2,e=vx/v2;add([2*h.i,2*h.i+1,2*h.j,2*h.j+1,2*h.k,2*h.k+1],[a,b,-a-c,-b-e,c,e],h.K);}
 const free=D.boundary(net,0,0).free,F=free.map(i=>free.map(j=>H[i][j])),ev=M.eigen(F,true);
 const valid=ev.values.every(v=>v>0);
 const d=angles.map(angle=>{const [nx,ny]=D.direction(angle),u=Array(n);for(let j=0;j<net.N;j++){let q=(X[2*j]-.5)*nx+(X[2*j+1]-.5)*ny;u[2*j]=nx*q;u[2*j+1]=ny*q}
 const Hu=H.map(row=>dot(row,u)),f=free.map(i=>Hu[i]),born=dot(u,Hu),relaxTerms=ev.vectors.map((v,i)=>valid?dot(v,f)**2/ev.values[i]:null),relax=valid?relaxTerms.reduce((s,v)=>s+v,0):null,axial=net.edges.reduce((s,e)=>s+.08*e.A*e.L*((nx*(X[2*e.j]-X[2*e.i])+ny*(X[2*e.j+1]-X[2*e.i+1]))/e.L)**4,0);
 const softestQuartileFraction=relax>0?relaxTerms.slice(0,Math.ceil(free.length/4)).reduce((s,v)=>s+v,0)/relax:null;
 return {angle,affineAxial:axial,born,hingeBorn:born-axial,relax,tangent:valid?born-relax:null,relaxFraction:valid?relax/born:null,softestQuartileFraction,modeRelaxation:relaxTerms};});
 return {freeDofs:free.length,values:ev.values,positive:valid,angles:d};
}
function runGraph(family,seed){
 const base=M.build(family,seed),designs=[],runs=[];
 for(const condition of conditions){
 const net=variant(base,condition),m=modal(net);
 const changedThresholds=net.edges.filter((e,i)=>e.threshold!==base.edges[i].threshold).length;
 designs.push({condition,p:net.p,thresholds:net.edges.map(e=>e.threshold),changedThresholds,hingeK:net.hinges.map(h=>h.K),modal:m});
 for(const angle of angles){const r=D.simulate(net,angle,options),common={};for(const q of [.085,.17,.255]){const found=r.curve.find(x=>Math.abs(x.q-q)<1e-12);common[String(q)]=found&&found.converged?{q:found.q,work:found.work,force:found.force,damage:found.damage}:null;}
 const a=m.angles.find(x=>x.angle===angle),relativeTangentError=r.metrics.stiffnessValid&&a.tangent>0?Math.abs(a.tangent/r.metrics.stiffness-1):null;
 runs.push({family,seed,condition,angle,metrics:r.metrics,common,relativeTangentError,curve:r.curve});}
 }
 return {family,seed,base:{N:base.N,X:base.X,p:base.p,edges:base.edges,hinges:base.hinges,adj:base.adj,volume:base.edges.reduce((s,e)=>s+e.A*e.L,0)},designs,runs};
}
return {families,seeds,angles,conditions,options,runGraph,variant};
}
const M=root.CollagenAtlas,D=root.AtlasDirectional,C=makeCampaign(M,D),spec={"schema":"law-modes-refinement-v1","date":"2026-12-31","note":"Post hoc selected sensitivity checks on the two contrasting examples. Not a uniform refinement across the campaign. Frozen graph and law, only 120→240 ramp increments. Common strain q=.17, identical probe.","cases":[{"family":"aligned","seed":43,"angle":90,"conditions":["baseline","bend_low","recruit_late","bend_low_recruit_late"]},{"family":"modular","seed":17,"angle":45,"conditions":["baseline","threshold_permute"]}]},runs=[];for(const item of spec.cases){const b=M.build(item.family,item.seed);for(const condition of item.conditions){const r=D.simulate(C.variant(b,condition),item.angle,C.options);runs.push({family:item.family,seed:item.seed,angle:item.angle,condition,metrics:r.metrics,curve:r.curve})}}
const old=JSON.parse(readFileSync(new URL("data/law-modes-control-results.json",import.meta.url),"utf8"));
const paired120vs240=runs.map(r=>{const g=old.graphs.find(x=>x.family===r.family&&x.seed===r.seed),a=g.runs.find(x=>x.condition===r.condition&&x.angle===r.angle),at=(x,q)=>x.curve.find(z=>Math.abs(z.q-q)<1e-12)?.work??null;return {family:r.family,seed:r.seed,angle:r.angle,condition:r.condition,criteria:[a.metrics.criterion,r.metrics.criterion],stopQ:[a.metrics.failureStrain,r.metrics.failureStrain],work:[a.metrics.work,r.metrics.work],relativeWorkDiff:r.metrics.work/a.metrics.work-1,workCommon17:[at(a,.17),at(r,.17)],relativeCommonWorkDiff:at(r,.17)/at(a,.17)-1,stiffness:[a.metrics.stiffness,r.metrics.stiffness]}});console.log(JSON.stringify({...spec,runs,paired120vs240}));
