// Recompute the report's geometry and tangent audit using only stored data. Node.js; no dependencies.
// Usage: node directional-geometry-mode-audit.mjs > recalculated.json
import { readFileSync } from "node:fs";
function auditDirectionalGeometry(d){
 const graph=(s,c)=>d.graphs.find(g=>g.seed===s&&g.condition===c);
 const affine=(g,angle)=>{const t=angle*Math.PI/180,nx=Math.cos(t),ny=Math.sin(t);return g.edges.reduce((s,e)=>{const dx=g.X[2*e.j]-g.X[2*e.i],dy=g.X[2*e.j+1]-g.X[2*e.i+1];return s+0.08*e.A*e.L*((nx*dx+ny*dy)/e.L)**4},0)};
 const paired=d.runs.filter(r=>r.condition!=="original").map(r=>{const o=d.runs.find(x=>x.seed===r.seed&&x.condition==="original"&&x.angle===r.angle);const oldAffine=affine(graph(r.seed,"original"),r.angle),newAffine=affine(graph(r.seed,r.condition),r.angle);const observed=r.metrics.stiffness/o.metrics.stiffness,predicted=newAffine/oldAffine;return {seed:r.seed,condition:r.condition,angle:r.angle,oldAffine,newAffine,observed,predicted,residualRatio:observed/predicted,absLogError:Math.abs(Math.log(observed/predicted))}});
 const es=paired.map(x=>x.absLogError).sort((a,b)=>a-b),medianAbsLogError=(es[(es.length-1)>>1]+es[es.length>>1])/2;
 return {schema:"directional-geometry-audit-v1",source:"data/transverse-rewire-results.json",method:"Affine axial-only initial tangent 0.08 sum A L (edge unit dot load unit)^4; ignores bending and relaxation. Paired descriptive comparisons, not validation.",pairCount:paired.length,medianAbsLogError,medianMultiplicativeFactor:Math.exp(medianAbsLogError),paired};
}
function auditRestTangent(d){
 const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 function solve(A,b){const M=A.map((r,i)=>[...r,b[i]]),n=b.length;for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(M[i][k])>Math.abs(M[p][k]))p=i;if(Math.abs(M[p][k])<1e-15)throw Error("Singular free stiffness");[M[k],M[p]]=[M[p],M[k]];for(let i=k+1;i<n;i++){let s=M[i][k]/M[k][k];for(let j=k;j<=n;j++)M[i][j]-=s*M[k][j]}}let x=Array(n).fill(0);for(let i=n-1;i>=0;i--){let s=M[i][n];for(let j=i+1;j<n;j++)s-=M[i][j]*x[j];x[i]=s/M[i][i]}return x}
 const results=[];
 for(const g of d.graphs){const runs=d.runs.filter(r=>r.seed===g.seed&&r.condition===g.condition);if(!runs.length)continue;
 const n=g.N*2,X=g.X,H=Array.from({length:n},()=>Array(n).fill(0));const add=(inds,vals,k)=>{for(let i=0;i<inds.length;i++)for(let j=0;j<inds.length;j++)H[inds[i]][inds[j]]+=k*vals[i]*vals[j]};
 for(const e of g.edges){let dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;add([2*e.i,2*e.i+1,2*e.j,2*e.j+1],[-dx,-dy,dx,dy],.08*e.A/e.L)}
 for(const h of g.hinges){let ux=X[2*h.i]-X[2*h.j],uy=X[2*h.i+1]-X[2*h.j+1],vx=X[2*h.k]-X[2*h.j],vy=X[2*h.k+1]-X[2*h.j+1],u2=ux*ux+uy*uy,v2=vx*vx+vy*vy;let a=uy/u2,b=-ux/u2,c=-vy/v2,e=vx/v2;add([2*h.i,2*h.i+1,2*h.j,2*h.j+1,2*h.k,2*h.k+1],[a,b,-a-c,-b-e,c,e],h.K)}
 const free=[];for(let j=0;j<g.N;j++){let row=Math.floor(j/g.p.n),col=j%g.p.n;if(row>0&&row<g.p.n-1&&col>0&&col<g.p.n-1)free.push(2*j,2*j+1)}
 const F=free.map(i=>free.map(j=>H[i][j]));
 for(const r of runs){let t=r.angle*Math.PI/180,nx=Math.cos(t),ny=Math.sin(t),u=Array(n);for(let j=0;j<g.N;j++){let q=(X[2*j]-.5)*nx+(X[2*j+1]-.5)*ny;u[2*j]=q*nx;u[2*j+1]=q*ny}
 const Hu=H.map(row=>dot(row,u)),born=dot(u,Hu),f=free.map(i=>Hu[i]),sol=solve(F,f),relax=dot(f,sol),tangent=born-relax,observed=r.metrics.stiffness;const absRelError=Math.abs(tangent/observed-1);
 results.push({seed:g.seed,condition:g.condition,angle:r.angle,born,relax,relaxFraction:relax/born,tangent,observed,absRelError,freeDofs:free.length});
 }}
 return {schema:"directional-rest-tangent-audit-v1",source:"data/transverse-rewire-results.json",method:"Rest Hessian axial toe plus hinge angle gradient outer products. Schur complement with affine perimeter; compares exact zero-strain tangent to finite q=.002 archived secant.",count:results.length,maximumAbsRelError:Math.max(...results.map(x=>x.absRelError)),results};
}
function auditFrames(d,files){let frames=0,traces=0,minIntactStrain=Infinity,maxThresholdExcess=-Infinity,maxDamageError=0;for(const file of files)for(const r of file.runs){traces++;const g=d.graphs.find(g=>g.seed===file.seed&&g.condition===r.condition);for(const f of r.frames){frames++;let tot=0,dead=0;for(let k=0;k<g.edges.length;k++){const e=g.edges[k],vol=e.A*e.L;tot+=vol;if(f.alive[k]){const strain=Math.hypot(f.x[2*e.i]-f.x[2*e.j],f.x[2*e.i+1]-f.x[2*e.j+1])/e.L-1;minIntactStrain=Math.min(minIntactStrain,strain);maxThresholdExcess=Math.max(maxThresholdExcess,strain-e.threshold)}else dead+=vol}maxDamageError=Math.max(maxDamageError,Math.abs(dead/tot-f.damage))}}return {frames,traces,minIntactStrain,maxThresholdExcess,maxDamageError,scope:"Saved principal-axis equilibrium frames only; no intermediate solver iterates."}}
function audit(d,frames){return {geometry:auditDirectionalGeometry(d),tangent:auditRestTangent(d),frameQC:auditFrames(d,frames)}}
const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url),"utf8"));
console.log(JSON.stringify(audit(read("./data/transverse-rewire-results.json"),[17,29,43].map(s=>read("./data/transverse-rewire-frames-"+s+".json"))),null,2));
