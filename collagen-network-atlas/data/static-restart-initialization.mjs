/* CPU-only static support and hinge sensitivity. No dependencies, no network, no paid GPU.
   Default: node static-restart-initialization.mjs > static-restart-archived.json
   Fresh seeds: node static-restart-initialization.mjs --fresh > static-restart-fresh.json
   Export fresh actual geometry for downstream experiments: node static-restart-initialization.mjs --fresh-graphs > fresh-geometry-input.json
   Keep beside geometry-controls-results.json, one directory below model.js.
   Input files pinned by Git blob SHA-1 and checked before execution. */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const read=(u,expected)=>{let b=readFileSync(new URL(u,import.meta.url));let sha=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');if(sha!==expected)throw Error(u+' source changed: '+sha+' != '+expected);return b;};
const geo=JSON.parse(read('./geometry-controls-results.json','c0d7cfde08b24aec87a82ba756320821d9414370'));
function restart3(data) {
const med=v=>{v=v.filter(Number.isFinite).sort((a,b)=>a-b);return v.length?(v[(v.length-1)>>1]+v[v.length>>1])/2:null};
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const variants=[{id:"perimeter-original-law",support:"perimeter",bend:1},{id:"perimeter-quarter-hinge",support:"perimeter",bend:.25},{id:"perimeter-fourfold-hinge",support:"perimeter",bend:4},{id:"perimeter-no-hinge",support:"perimeter",bend:0},{id:"x-face-original-law",support:"xfaces",bend:1},{id:"y-face-original-law",support:"yfaces",bend:1}];
function eig(A){let n=A.length,B=A.map(r=>r.slice()),Q=A.map((r,i)=>r.map((_,j)=>+(i===j)));let lim=Math.max(...A.map((r,i)=>Math.abs(r[i])))*1e-12,off=Infinity,it=0;for(;it<n*n*80;it++){off=0;let p=0,q=1;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){const e=Math.abs(B[i][j]);if(e>off){off=e;p=i;q=j}}if(off<=lim)break;let a=B[p][p],b=B[q][q],c=B[p][q],t=.5*Math.atan2(2*c,b-a),u=Math.cos(t),v=Math.sin(t);for(let k=0;k<n;k++)if(k!==p&&k!==q){let ap=B[k][p],aq=B[k][q];B[k][p]=B[p][k]=u*ap-v*aq;B[k][q]=B[q][k]=v*ap+u*aq}B[p][p]=u*u*a-2*u*v*c+v*v*b;B[q][q]=v*v*a+2*u*v*c+u*u*b;B[p][q]=B[q][p]=0;for(let k=0;k<n;k++){let ap=Q[k][p],aq=Q[k][q];Q[k][p]=u*ap-v*aq;Q[k][q]=v*ap+u*aq}}
return {off,lim,iterations:it,pairs:B.map((r,i)=>({lam:r[i],vec:Q.map(v=>v[i])})).sort((a,b)=>a.lam-b.lam)}}
function tangent(g,v){
const dim=2*g.N,X=g.X,H=Array.from({length:dim},()=>Array(dim).fill(0)),add=(ii,a,k)=>{for(let i=0;i<ii.length;i++)for(let j=0;j<ii.length;j++)H[ii[i]][ii[j]]+=k*a[i]*a[j]};
for(const e of g.edges){const dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;add([2*e.i,2*e.i+1,2*e.j,2*e.j+1],[-dx,-dy,dx,dy],.08*e.A/e.L)}
for(const h of g.hinges){const ux=X[2*h.i]-X[2*h.j],uy=X[2*h.i+1]-X[2*h.j+1],vx=X[2*h.k]-X[2*h.j],vy=X[2*h.k+1]-X[2*h.j+1],u2=ux*ux+uy*uy,v2=vx*vx+vy*vy,a=uy/u2,b=-ux/u2,c=-vy/v2,e=vx/v2;add([2*h.i,2*h.i+1,2*h.j,2*h.j+1,2*h.k,2*h.k+1],[a,b,-a-c,-b-e,c,e],h.K*v.bend)}
const free=[],fixed=[];for(let j=0;j<g.N;j++){const row=Math.floor(j/g.p.n),col=j%g.p.n,xface=col===0||col===g.p.n-1,yface=row===0||row===g.p.n-1;const isfixed=v.support==="perimeter"?xface||yface:v.support==="xfaces"?xface:yface;(isfixed?fixed:free).push(2*j,2*j+1)}
const A=free.map(i=>free.map(j=>H[i][j])),E=eig(A),vals=E.pairs.map(e=>e.lam),tol=1e-9*Math.max(...vals),rank=vals.filter(x=>x>tol).length;
const base={family:g.family,seed:g.seed,condition:g.condition,variant:v.id,support:v.support,hingeMultiplier:v.bend,freeDofs:free.length,supportNodes:fixed.length/2,rank,lambdaMin:vals[0],lambdaMax:vals.at(-1),rankTolerance:tol,maxOffDiagonal:E.off,relativeEigenResidual:E.off/Math.max(...vals)};
if(rank!==free.length||E.off>E.lim||vals[0]<=0)return {...base,status:"rank-or-eigensolver-gate",angles:[]};
const angles=[];for(let a=0;a<180;a+=15){let t=a*Math.PI/180,nx=Math.cos(t),ny=Math.sin(t),u=[];for(let j=0;j<g.N;j++){let q=(X[2*j]-.5)*nx+(X[2*j+1]-.5)*ny;u.push(q*nx,q*ny)}const Hu=H.map(r=>dot(r,u)),born=dot(u,Hu),f=free.map(i=>Hu[i]),weights=E.pairs.map(e=>dot(f,e.vec)**2/e.lam),relax=weights.reduce((s,x)=>s+x,0),relaxed=born-relax;angles.push({a,born,relax,relaxed,relaxFraction:relax/born,weights:weights.map(x=>x/relax)})}
return {...base,status:angles.every(x=>x.relax>0&&x.relaxed>=-1e-10)?"accepted":"energy-gate",logLam:vals.map(Math.log2),angles};
}
const cases=[];for(const g of data.graphs)for(const v of variants)cases.push(tangent(g,v));
const tests=[];if(data.tangent)for(const c of cases.filter(c=>c.variant==="perimeter-original-law"&&c.status==="accepted"))for(const t of c.angles.filter(a=>[0,45,90].includes(a.a))){let r=data.tangent.results.find(r=>r.family===c.family&&r.seed===c.seed&&r.condition===c.condition&&r.angle===t.a);tests.push(Math.abs(t.relax-r.relax)/Math.max(Math.abs(r.relax),1e-15),Math.abs(t.born-r.born)/Math.max(Math.abs(r.born),1e-15))}
function cdf(vals,w,x){let s=0;for(let i=0;i<vals.length;i++)if(vals[i]<=x)s+=w[i];return s}
function errors(src,tgt){const x=[...new Set([...src.logLam,...tgt.logLam])].sort((a,b)=>a-b);let same=0,frozen=0,shift=0;for(let i=0;i<x.length-1;i++){let dx=x[i+1]-x[i],sa=src.angles.map(a=>cdf(src.logLam,a.weights,x[i])),ta=tgt.angles.map(a=>cdf(tgt.logLam,a.weights,x[i])),m=med(sa);for(let j=0;j<sa.length;j++){same+=dx*Math.abs(sa[j]-ta[j]);frozen+=dx*Math.abs(m-ta[j]);shift+=dx*Math.abs(sa[(j+3)%sa.length]-ta[j]);}}
return {same:same/src.angles.length,frozen:frozen/src.angles.length,shift45:shift/src.angles.length,gain:frozen>0?1-same/frozen:null}}
const pairs=[];for(const t of cases.filter(c=>c.condition!=="amp0")){for(const cross of [false,true]){let s=cases.find(c=>c.family===t.family&&c.seed===t.seed&&c.condition==="amp0"&&c.variant===(cross?"perimeter-original-law":t.variant));if(cross&&t.variant==="perimeter-original-law")continue;pairs.push({family:t.family,seed:t.seed,target:t.condition,comparison:cross?"frozen-original-to-changed":"recalibrated-same-support-law",targetVariant:t.variant,sourceStatus:s.status,targetStatus:t.status,...(s.status==="accepted"&&t.status==="accepted"?errors(s,t):{})})}}
const summary=[];for(const v of variants)for(const family of ["aligned","modular"])for(const comparison of ["frozen-original-to-changed","recalibrated-same-support-law"]){const p=pairs.filter(r=>r.family===family&&r.targetVariant===v.id&&r.comparison===comparison);if(!p.length)continue;const a=p.filter(r=>Number.isFinite(r.gain));summary.push({variant:v.id,family,comparison,attempted:p.length,eligible:a.length,wins:a.filter(r=>r.gain>0).length,medianGain:med(a.map(r=>r.gain)),medianW1:med(a.map(r=>r.same)),medianFrozen:med(a.map(r=>r.frozen)),medianShift45:med(a.map(r=>r.shift45))})}
return {schema:"static-restart-initialization-sensitivity-v1",note:"Exact archived or generated graphs; regenerated analytical rest Hessian, no nonlinear/dynamic simulations. Absolute log2 eigenvalue W1, sampled at 12 angles. Original support-law parity checked against archived tangent data. Rerank/fit only source; same support/law variant is a recalibration diagnostic not blind transfer. Repeated seeds, retrospective.",variants,parity:{checks:tests.length,maxRelativeError:tests.length?Math.max(...tests):null},caseCount:cases.length,acceptedCases:cases.filter(r=>r.status==="accepted").length,caseSummary:cases.map(({angles,logLam,...rest})=>({...rest,medianRelaxed:med(angles.map(a=>a.relaxed)),medianRelaxFraction:med(angles.map(a=>a.relaxFraction))})),pairs,summary};
}
function freshGraphs(M,seeds){
 const graphs=[];
 for(const family of ["aligned","modular"])for(const seed of seeds){
   const base=M.build(family,seed);
   for(const amp of [0,.065,.13]){
     const X=base.X.slice(),p={...base.p};
     for(let j=0;j<base.N;j++){let x=X[2*j],y=X[2*j+1];if(x===0||x===1||y===0||y===1)continue;X[2*j+1]=y+amp*Math.sin(2*Math.PI*x)*Math.sin(Math.PI*y)}
     const edges=base.edges.map(e=>({...e,L:Math.hypot(X[2*e.j]-X[2*e.i],X[2*e.j+1]-X[2*e.i+1])})),sum=edges.reduce((s,e)=>s+e.L,0);for(const e of edges)e.A=p.phi/sum;
     const hinges=base.hinges.map(h=>{let u=X[2*h.i]-X[2*h.j],v=X[2*h.i+1]-X[2*h.j+1],a=X[2*h.k]-X[2*h.j],b=X[2*h.k+1]-X[2*h.j+1],ei=edges[h.ei],ek=edges[h.ek];return {...h,angle:Math.atan2(u*b-v*a,u*a+v*b),K:p.bend*Math.sqrt(ei.A*ek.A)*p.diameter**2/(16*((ei.L+ek.L)/2))}});
     graphs.push({...base,p,X,edges,hinges,condition:"amp"+amp,amplitude:amp});
   }
 }
 return {graphs,seeds,note:"fresh generated seeds within original toy law, not new biological data"};
}
let data=geo;let fresh=process.argv.includes('--fresh')||process.argv.includes('--fresh-graphs');
if(fresh){const root={};Function('globalThis','module',read('../model.js','3f87ddd628eb9d04d93dc7007492950d15420fd9').toString())(root,undefined);data=freshGraphs(root.CollagenAtlas,[127,137,149,157]);}
if(process.argv.includes('--fresh-graphs'))console.log(JSON.stringify(data,null,2));else {const out=restart3(data);if(!fresh&&out.parity.maxRelativeError>1e-8)throw Error('archived tangent parity failed');if(fresh){out.note='Generated 24 graphs from frozen original model for previously unscored seed values 127,137,149,157 within this audit; not prospective independent physical replication. 12 angle grid. No target labels used before score.';out.freshSeeds=data.seeds}else{out.note='Exact 18 archived graphs; regenerated analytical rest Hessian, no nonlinear/dynamic simulations. Absolute log2 eigenvalue W1, sampled at 12 angles. Original support-law parity checked against archived tangent data. Rerank/fit only source; same support/law variant is a recalibration diagnostic not blind transfer. Repeated seeds, retrospective.';}console.log(JSON.stringify(out,null,2));}
