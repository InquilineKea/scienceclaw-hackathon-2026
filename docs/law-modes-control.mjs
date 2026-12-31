// Node.js script, no dependencies. Execute beside archived model.js and directional.js:
// node law-modes-control.mjs > data/law-modes-control-results.json
import {readFileSync} from 'node:fs';
const root={};for(const file of ['model.js','directional.js'])Function('globalThis','module',readFileSync(new URL(file,import.meta.url),'utf8'))(root,undefined);
// Independent interventions at frozen embedded graph. See archived model.js and directional.js.
function makeCampaign(M,D) {
const families=['aligned','modular'],seeds=[17,29,43],angles=[0,45,90],conditions=['baseline','bend_low','recruit_late','bend_low_recruit_late','threshold_permute','no_damage'];
const options={steps:120,cap:.85,probe:.002,tol:2e-9,maxIter:4800,frames:false};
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
return {families,seeds,angles,conditions,options,runGraph};
}
function summarize(graphs){
const rs=graphs.flatMap(g=>g.runs),median=x=>{const s=x.filter(Number.isFinite).sort((a,b)=>a-b);return !s.length?null:(s[(s.length-1)>>1]+s[s.length>>1])/2;};
const ratios=[];
for(const g of graphs)for(const angle of [0,45,90]){
 const ref=g.runs.find(r=>r.angle===angle&&r.condition==='baseline');
 const dm=g.designs.find(d=>d.condition==='baseline').modal.angles.find(a=>a.angle===angle);
 for(const r of g.runs.filter(r=>r.angle===angle&&r.condition!=='baseline')){
 const d=g.designs.find(d=>d.condition===r.condition).modal.angles.find(a=>a.angle===angle),eligible=ref.metrics.valid&&r.metrics.valid;
 const common={};for(const q of ['0.085','0.17','0.255'])common[q]=ref.common[q]&&r.common[q]&&ref.common[q].work>0?r.common[q].work/ref.common[q].work:null;
 ratios.push({family:g.family,seed:g.seed,angle,condition:r.condition,eligible,secant:eligible?r.metrics.stiffness/ref.metrics.stiffness:null,tangent:d.tangent/dm.tangent,born:d.born/dm.born,affineAxial:d.affineAxial/dm.affineAxial,relaxFractionDelta:d.relaxFraction-dm.relaxFraction,softestQuartileDelta:d.softestQuartileFraction-dm.softestQuartileFraction,peak:eligible?r.metrics.strength/ref.metrics.strength:null,workStop:eligible&&!r.metrics.censored&&!ref.metrics.censored?r.metrics.work/ref.metrics.work:null,stopQRatio:eligible&&!r.metrics.censored&&!ref.metrics.censored?r.metrics.failureStrain/ref.metrics.failureStrain:null,common,baselineStop:ref.metrics.criterion,variantStop:r.metrics.criterion});
 }
}
const grouped=[];
for(const family of ['aligned','modular','all'])for(const angle of [0,45,90,'all'])for(const condition of ['bend_low','recruit_late','bend_low_recruit_late','threshold_permute','no_damage']){
const p=ratios.filter(r=>(family==='all'||r.family===family)&&(angle==='all'||r.angle===angle)&&r.condition===condition);
const metric=(k)=>({median:median(p.map(r=>r[k])),n:p.filter(r=>Number.isFinite(r[k])).length});
const common={};for(const q of ['0.085','0.17','0.255'])common[q]={median:median(p.map(r=>r.common[q])),n:p.filter(r=>Number.isFinite(r.common[q])).length};
grouped.push({family,angle,condition,pairCount:p.length,secant:metric('secant'),tangent:metric('tangent'),born:metric('born'),relaxFractionDelta:metric('relaxFractionDelta'),softestQuartileDelta:metric('softestQuartileDelta'),peak:metric('peak'),workStop:metric('workStop'),stopQRatio:metric('stopQRatio'),common,baselineCensor:p.filter(r=>r.baselineStop==='strain cap reached').length,variantCensor:p.filter(r=>r.variantStop==='strain cap reached').length});
}
const interaction=[];for(const g of graphs)for(const angle of [0,45,90]){
 const pick=c=>g.runs.find(r=>r.condition===c&&r.angle===angle),b=pick('baseline'),bl=pick('bend_low'),cl=pick('recruit_late'),both=pick('bend_low_recruit_late'),x={family:g.family,seed:g.seed,angle};
 for(const q of ['0.085','0.17','0.255']) {let w=[b,bl,cl,both].map(r=>r.common[q]?.work);x[q]=w.every(v=>Number.isFinite(v)&&v>0)?Math.log(w[3]*w[0]/(w[1]*w[2])):null;}
 interaction.push(x);
}
const errors=rs.map(r=>r.relativeTangentError).filter(Number.isFinite);
const counts={};for(const c of ['baseline','bend_low','recruit_late','bend_low_recruit_late','threshold_permute','no_damage']){const a=rs.filter(r=>r.condition===c);counts[c]={attempts:a.length,valid:a.filter(r=>r.metrics.valid).length,censored:a.filter(r=>r.metrics.censored).length,damageStops:a.filter(r=>r.metrics.criterion==='20% fiber volume ruptured').length,reactionStops:a.filter(r=>r.metrics.criterion==='reaction below 50% of running peak').length,nonconverged:a.filter(r=>!r.metrics.valid).length}}
const noDamage=rs.filter(r=>r.condition==='no_damage');const maxNoDamage=Math.max(...noDamage.map(r=>r.metrics.finalDamage));
return {attempts:rs.length,valid:rs.filter(r=>r.metrics.valid).length,curveRows:rs.reduce((s,r)=>s+r.curve.length,0),counts,tangentMedianRelativeError:median(errors),tangentMaxRelativeError:Math.max(...errors),maxNoDamage,ratios,grouped,interaction};
}
const C=makeCampaign(root.CollagenAtlas,root.AtlasDirectional),graphs=C.families.flatMap(f=>C.seeds.map(s=>C.runGraph(f,s)));
console.log(JSON.stringify({...{"schema":"frozen-geometry-law-modes-control-v1","date":"2026-12-31","source":{"model":"model.js","modelBlob":"3f87ddd628eb9d04d93dc7007492950d15420fd9","directional":"directional.js","directionalBlob":"820df05e3bc7c8435113daca00d8e033135efaa7"},"design":{"families":["aligned","modular"],"seeds":[17,29,43],"angles":[0,45,90],"conditions":["baseline","bend_low","recruit_late","bend_low_recruit_late","threshold_permute","no_damage"],"options":{"steps":120,"cap":0.85,"probe":0.002,"tol":2e-9,"maxIter":4800,"frames":false},"protocol":"Each arm shares frozen X, edge endpoints/order/L/A/sac and hinge tuples/angles; changing bend scales K, changing recruitment modifies crimp; same seeded threshold multiset shuffled across slots in permutation; no_damage sets threshold 1e6. Identical .08 toe and compression slope; directional protocol fixed perimeter and relaxed 32 interior coordinates. Factorial contrasts 20 vs 5 bend, .04 vs .08 recruitment. 120 ramp increments rather than archived 240; no claim of converged event discretization. Same protocol for all arms. No spatial frames saved; cannot establish collapse penalty inactivity in unrecorded equilibria. Modal projection uses analytic rest Hessian, eigenvectors of unconstrained free block, load overlaps; rest Hessian is not evolving finite-strain tangent. q=.085/.17/.255 summaries only if saved converged state reached; common strain work separate from work-to-stop with both operational endpoints resolved."}},graphs,summary:summarize(graphs)}));
