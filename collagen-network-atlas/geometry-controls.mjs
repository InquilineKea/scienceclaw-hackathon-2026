// Usage: node geometry-controls.mjs > data/geometry-controls-results.json
// Put beside unchanged model.js and directional.js. No dependencies or network access.
import {readFileSync} from 'node:fs';
const sourceFor = path=>readFileSync(new URL(path,import.meta.url),'utf8');
const root={};
Function("globalThis","module",sourceFor("./model.js"))(root,undefined);
Function("globalThis","module",sourceFor("./directional.js"))(root,undefined);
// Geometry-only control on archived network Model.js / Directional.js
// Freeze edges, threshold ordering, per-node degrees, and reference continuation hinges.
// Deform embedded interior coordinate y using smooth row corrugation, with fixed perimeter.
const schema = "fixed-topology-geometry-v1";
const design={families:["aligned","modular"],seeds:[17,29,43],amplitudes:[0,.065,.13],angles:[0,45,90],options:{steps:240,cap:.85,probe:.002,tol:2e-9,maxIter:4800,frames:false}};
function geometryVariant(base,amp){
 const X=base.X.slice(),p={...base.p};
 for(let j=0;j<base.N;j++){let x=X[2*j],y=X[2*j+1];if(x===0||x===1||y===0||y===1)continue;X[2*j+1]=y+amp*Math.sin(2*Math.PI*x)*Math.sin(Math.PI*y);}
 const edges=base.edges.map(e=>({...e,L:Math.hypot(X[2*e.j]-X[2*e.i],X[2*e.j+1]-X[2*e.i+1])}));const Lsum=edges.reduce((s,e)=>s+e.L,0);
 for(const e of edges)e.A=p.phi/Lsum;
 const hinges=base.hinges.map(h=>{let u=X[2*h.i]-X[2*h.j],v=X[2*h.i+1]-X[2*h.j+1],a=X[2*h.k]-X[2*h.j],b=X[2*h.k+1]-X[2*h.j+1],ei=edges[h.ei],ek=edges[h.ek];return{...h,angle:Math.atan2(u*b-v*a,u*a+v*b),K:p.bend*Math.sqrt(ei.A*ek.A)*p.diameter**2/(16*((ei.L+ek.L)/2))}});
 return {...base,p,X,edges,hinges,condition:"amp"+amp,amplitude:amp};
}
function affine(net,angle){let u=Math.cos(angle*Math.PI/180),v=Math.sin(angle*Math.PI/180);return .08*net.edges.reduce((s,e)=>{let x=(net.X[2*e.j]-net.X[2*e.i])/e.L,y=(net.X[2*e.j+1]-net.X[2*e.i+1])/e.L;return s+e.A*e.L*(x*u+y*v)**4},0)}
function descriptor(net,base){return {volume:net.edges.reduce((s,e)=>s+e.A*e.L,0),totalLength:net.edges.reduce((s,e)=>s+e.L,0),nodeDegree:net.adj.map(a=>a.length),maxNodeDisplacement:Math.max(...Array.from({length:net.N},(_,j)=>Math.abs(net.X[2*j+1]-base.X[2*j+1]))),perimeterUnchanged:net.X.every((v,k)=>{let i=k>>1;return base.X[2*i]!==0&&base.X[2*i]!==1&&base.X[2*i+1]!==0&&base.X[2*i+1]!==1||v===base.X[k]}),thresholdsIdentical:net.edges.every((e,i)=>e.threshold===base.edges[i].threshold&&e.i===base.edges[i].i&&e.j===base.edges[i].j),hingesFrozen:net.hinges.every((h,i)=>h.i===base.hinges[i].i&&h.j===base.hinges[i].j&&h.k===base.hinges[i].k&&h.ei===base.hinges[i].ei&&h.ek===base.hinges[i].ek),affine:design.angles.map(angle=>({angle,K:affine(net,angle)}))}}
function runGeometry(M,D,selection=design){const graphs=[],runs=[];
 for(const family of selection.families)for(const seed of selection.seeds){const base=M.build(family,seed);for(const amp of selection.amplitudes){const g=amp===0?{...base,condition:"amp0",amplitude:0}:geometryVariant(base,amp);const desc=descriptor(g,base);if(!desc.perimeterUnchanged||!desc.thresholdsIdentical||!desc.hingesFrozen||Math.abs(desc.volume-.06)>1e-12)throw Error("control failed");
  graphs.push({...g,descriptor:desc});for(const angle of selection.angles){const r=D.simulate(g,angle,selection.options);runs.push({family,seed,condition:g.condition,amplitude:amp,angle,metrics:r.metrics,curve:r.curve});}
 }}
 return {schema,design:selection,graphs,runs};
}

function auditRestTangent(d){
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 function solve(A,b){const M=A.map((r,i)=>[...r,b[i]]),n=b.length;for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(M[i][k])>Math.abs(M[p][k]))p=i;if(Math.abs(M[p][k])<1e-15)throw Error("Singular free stiffness");[M[k],M[p]]=[M[p],M[k]];for(let i=k+1;i<n;i++){let s=M[i][k]/M[k][k];for(let j=k;j<=n;j++)M[i][j]-=s*M[k][j]}}let x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=M[i][n];for(let j=i+1;j<n;j++)s-=M[i][j]*x[j];x[i]=s/M[i][i]}return x}
function jacobi(A){let n=A.length,Q=A.map((r,i)=>r.map((_,j)=>Number(i===j))),B=A.map(r=>r.slice());let iter=0,max=0;for(;iter<n*n*80;iter++){let p=0,q=1;max=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.abs(B[i][j])>max){max=Math.abs(B[i][j]);p=i;q=j}if(max<1e-13)break;let a=B[p][p],b=B[q][q],c=B[p][q],theta=.5*Math.atan2(2*c,b-a),u=Math.cos(theta),v=Math.sin(theta);for(let k=0;k<n;k++)if(k!==p&&k!==q){let ap=B[k][p],aq=B[k][q];B[k][p]=B[p][k]=u*ap-v*aq;B[k][q]=B[q][k]=v*ap+u*aq}B[p][p]=u*u*a-2*u*v*c+v*v*b;B[q][q]=v*v*a+2*u*v*c+u*u*b;B[p][q]=B[q][p]=0;for(let k=0;k<n;k++){let ap=Q[k][p],aq=Q[k][q];Q[k][p]=u*ap-v*aq;Q[k][q]=v*ap+u*aq}}
return {pairs:B.map((r,i)=>({lambda:r[i],vec:Q.map(v=>v[i])})).sort((a,b)=>a.lambda-b.lambda),iterations:iter,maximumOffDiagonal:max}}
 const results=[];
 for(const g of d.graphs){const runs=d.runs.filter(r=>r.family===g.family&&r.seed===g.seed&&r.condition===g.condition);if(!runs.length)continue;
 const n=g.N*2,X=g.X,H=Array.from({length:n},()=>Array(n).fill(0));const add=(inds,vals,k)=>{for(let i=0;i<inds.length;i++)for(let j=0;j<inds.length;j++)H[inds[i]][inds[j]]+=k*vals[i]*vals[j]};
 for(const e of g.edges){let dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;add([2*e.i,2*e.i+1,2*e.j,2*e.j+1],[-dx,-dy,dx,dy],.08*e.A/e.L)}
 for(const h of g.hinges){let ux=X[2*h.i]-X[2*h.j],uy=X[2*h.i+1]-X[2*h.j+1],vx=X[2*h.k]-X[2*h.j],vy=X[2*h.k+1]-X[2*h.j+1],u2=ux*ux+uy*uy,v2=vx*vx+vy*vy;let a=uy/u2,b=-ux/u2,c=-vy/v2,e=vx/v2;add([2*h.i,2*h.i+1,2*h.j,2*h.j+1,2*h.k,2*h.k+1],[a,b,-a-c,-b-e,c,e],h.K)}
 const free=[];for(let j=0;j<g.N;j++){let row=Math.floor(j/g.p.n),col=j%g.p.n;if(row>0&&row<g.p.n-1&&col>0&&col<g.p.n-1)free.push(2*j,2*j+1)}
 const F=free.map(i=>free.map(j=>H[i][j])),mode=jacobi(F);
 for(const r of runs){let t=r.angle*Math.PI/180,nx=Math.cos(t),ny=Math.sin(t),u=Array(n);for(let j=0;j<g.N;j++){let q=(X[2*j]-.5)*nx+(X[2*j+1]-.5)*ny;u[2*j]=q*nx;u[2*j+1]=q*ny}
 const Hu=H.map(row=>dot(row,u)),born=dot(u,Hu),f=free.map(i=>Hu[i]),sol=solve(F,f),relax=dot(f,sol),tangent=born-relax,observed=r.metrics.stiffness;const absRelError=Math.abs(tangent/observed-1);
 const contributions=mode.pairs.map(({lambda,vec})=>({lambda,loadOverlap:dot(f,vec),relaxation:dot(f,vec)**2/lambda}));const modalRelax=contributions.reduce((s,v)=>s+v.relaxation,0);results.push({family:g.family,seed:g.seed,condition:g.condition,angle:r.angle,born,relax,relaxFraction:relax/born,tangent,observed,absRelError,freeDofs:free.length,modeSumRelativeDifference:Math.abs(modalRelax/relax-1),softQuartileFraction:contributions.slice(0,free.length/4).reduce((s,v)=>s+v.relaxation,0)/modalRelax,eigenResidual:mode.maximumOffDiagonal,contributions});
 }}
 return {schema:"directional-rest-tangent-audit-v1",source:"geometry-controls dataset",method:"Rest Hessian axial toe plus hinge angle gradient outer products. Schur complement with affine perimeter; compares exact zero-strain tangent to finite q=.002 archived secant.",count:results.length,maximumAbsRelError:Math.max(...results.map(x=>x.absRelError)),results};
}

function summarize(d){
 const med=a=>{a.sort((x,y)=>x-y);return a.length?(a[(a.length-1)>>1]+a[a.length>>1])/2:null};
 const pairs=d.runs.filter(r=>r.amplitude>0).map(r=>{let b=d.runs.find(b=>b.family===r.family&&b.seed===r.seed&&b.angle===r.angle&&b.amplitude===0),o=d.graphs.find(g=>g.family===b.family&&g.seed===b.seed&&g.condition===b.condition),n=d.graphs.find(g=>g.family===r.family&&g.seed===r.seed&&g.condition===r.condition),ot=d.tangent.results.find(t=>t.family===b.family&&t.seed===b.seed&&t.condition===b.condition&&t.angle===b.angle),nt=d.tangent.results.find(t=>t.family===r.family&&t.seed===r.seed&&t.condition===r.condition&&t.angle===r.angle);const f=r.curve.find(x=>Math.abs(x.q-.085)<1e-10),g=b.curve.find(x=>Math.abs(x.q-.085)<1e-10);return {family:r.family,seed:r.seed,amp:r.amplitude,angle:r.angle,stiffnessRatio:r.metrics.stiffness/b.metrics.stiffness,affineRatio:n.descriptor.affine.find(x=>x.angle===r.angle).K/o.descriptor.affine.find(x=>x.angle===r.angle).K,workRatio:f&&g?f.work/g.work:null,stopWorkRatio:!b.metrics.censored&&!r.metrics.censored?r.metrics.work/b.metrics.work:null,stopStrainRatio:!b.metrics.censored&&!r.metrics.censored?r.metrics.failureStrain/b.metrics.failureStrain:null,baselineCensored:b.metrics.censored,censored:r.metrics.censored,relaxBefore:ot.relaxFraction,relaxAfter:nt.relaxFraction,softBefore:ot.softQuartileFraction,softAfter:nt.softQuartileFraction}});
 const groups=[];for(const family of d.design.families)for(const amp of [.065,.13])for(const angle of [0,45,90]){const p=pairs.filter(r=>r.family===family&&r.amp===amp&&r.angle===angle);groups.push({family,amp,angle,K:med(p.map(x=>x.stiffnessRatio)),affine:med(p.map(x=>x.affineRatio)),work085:med(p.map(x=>x.workRatio).filter(x=>x!==null)),stopWork:p.every(x=>x.stopWorkRatio!==null)?med(p.map(x=>x.stopWorkRatio)):null,uncensored:p.filter(x=>x.stopWorkRatio!==null).length,medianRelaxDiff:med(p.map(x=>x.relaxAfter-x.relaxBefore)),softModeDiff:med(p.map(x=>x.softAfter-x.softBefore))})}
 return {...d,pairs,groupSummaries:groups};
}
const result=runGeometry(root.CollagenAtlas,root.AtlasDirectional);
result.tangent=auditRestTangent(result);
result.provenance={"sourceModelBlob":"3f87ddd628eb9d04d93dc7007492950d15420fd9","sourceDirectionalBlob":"820df05e3bc7c8435113daca00d8e033135efaa7","sourceAuditBlob":"2e4a42218fc7535a5f2f77567daf49ee31f772b7","note":"Synthetic dimensionless engineering model; fixed perimeter, graph, threshold order, and baseline hinge identities. Corrugation transforms reference rest geometry; uniform cross-section and hinge coefficient change geometrically to maintain material and prescribed hinge rule. No molecular or tissue claim. Work ratios at common strain .085 are distinct from work-to-operational-stop; capped comparisons omitted from stop medians."};
console.log(JSON.stringify(summarize(result)));
