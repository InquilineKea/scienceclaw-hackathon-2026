// Run the joint factorial with existing model.js/directional.js; no dependencies or paid compute.
// Usage: node covarying-factorial.mjs > covarying-factorial.json
import {createRequire} from "node:module";
import {readFileSync} from "node:fs";
const require=createRequire(import.meta.url),M=require("./model.js"),D=require("./directional.js");
function buildFactorial(d){
 const nets=[];
 for(const base of d.graphs.filter(g=>["original","reinforced"].includes(g.condition))){
  for(const geometry of ["reference","staggered"])for(const bend of [5,20]){
   const g=JSON.parse(JSON.stringify(base)),n=g.p.n;g.family="aligned";g.topology=g.condition;g.geometry=geometry;g.bend=bend;g.p.bend=bend;
   if(geometry==="staggered")for(let i=0;i<g.N;i++){let row=Math.floor(i/n),col=i%n;if(row>0&&row<n-1&&col>0&&col<n-1)g.X[2*i+1]+=.045*(col%2?1:-1)*Math.sin(Math.PI*row/(n-1))}
   const E=g.edges;for(const e of E)e.L=Math.hypot(g.X[2*e.j]-g.X[2*e.i],g.X[2*e.j+1]-g.X[2*e.i+1]);const total=E.reduce((s,e)=>s+e.L,0);for(const e of E)e.A=g.p.phi/total;
   for(const h of g.hinges){let ux=g.X[2*h.i]-g.X[2*h.j],uy=g.X[2*h.i+1]-g.X[2*h.j+1],vx=g.X[2*h.k]-g.X[2*h.j],vy=g.X[2*h.k+1]-g.X[2*h.j+1];h.angle=Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);const a=E[h.ei],b=E[h.ek];h.K=bend*Math.sqrt(a.A*b.A)*g.p.diameter**2/(16*((a.L+b.L)/2))}
   g.adj=Array.from({length:g.N},()=>[]);E.forEach((e,k)=>{g.adj[e.i].push([e.j,k]);g.adj[e.j].push([e.i,k])});const degree=g.adj.map(x=>x.length);if(degree.some((v,i)=>v!==base.degree[i]))throw Error("degree mismatch");if(Math.abs(g.p.phi-E.reduce((s,e)=>s+e.A*e.L,0))>1e-12)throw Error("volume mismatch");if(g.X.some((v,i)=>v!==base.X[i]&&(base.X[(i>>1)*2]===0||base.X[(i>>1)*2]===1||base.X[(i>>1)*2+1]===0||base.X[(i>>1)*2+1]===1)))throw Error("perimeter mismatch");g.key=[g.seed,g.topology,geometry,bend].join(":");nets.push(g);
 }}return nets;
}
function modeAudit(g,M,angles){
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),n=g.N*2,H=Array.from({length:n},()=>Array(n).fill(0)),X=g.X;
 const add=(ix,v,k)=>{for(let i=0;i<ix.length;i++)for(let j=0;j<ix.length;j++)H[ix[i]][ix[j]]+=k*v[i]*v[j]};
 for(const e of g.edges){let dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;add([2*e.i,2*e.i+1,2*e.j,2*e.j+1],[-dx,-dy,dx,dy],.08*e.A/e.L)}
 for(const h of g.hinges){let ux=X[2*h.i]-X[2*h.j],uy=X[2*h.i+1]-X[2*h.j+1],vx=X[2*h.k]-X[2*h.j],vy=X[2*h.k+1]-X[2*h.j+1],u2=ux*ux+uy*uy,v2=vx*vx+vy*vy,a=uy/u2,b=-ux/u2,c=-vy/v2,e=vx/v2;add([2*h.i,2*h.i+1,2*h.j,2*h.j+1,2*h.k,2*h.k+1],[a,b,-a-c,-b-e,c,e],h.K)}
 const F=[];for(let i=0;i<g.N;i++)if(X[2*i]!==0&&X[2*i]!==1&&X[2*i+1]!==0&&X[2*i+1]!==1)F.push(2*i,2*i+1);
 const ev=M.eigen(F.map(i=>F.map(j=>H[i][j])),true);if(ev.values[0]<=0)throw Error("nonpositive mode");
 const out={eigenvalues:ev.values,softIPR:ev.vectors[0].reduce((s,v)=>s+v**4,0),angles:{}};
 for(const a of angles){let t=a*Math.PI/180,nx=Math.cos(t),ny=Math.sin(t),u=[];for(let j=0;j<g.N;j++){let q=(X[2*j]-.5)*nx+(X[2*j+1]-.5)*ny;u.push(q*nx,q*ny)}
 const Hu=H.map(row=>dot(row,u)),born=dot(u,Hu),f=F.map(i=>Hu[i]),parts=ev.values.map((l,i)=>dot(ev.vectors[i],f)**2/l),relax=parts.reduce((s,v)=>s+v,0),soft=parts.slice(0,8).reduce((s,v)=>s+v,0);
 const axialBorn=g.edges.reduce((s,e)=>{const dx=(X[2*e.j]-X[2*e.i])/e.L,dy=(X[2*e.j+1]-X[2*e.i+1])/e.L;return s+.08*e.A*e.L*(nx*dx+ny*dy)**4},0);
 out.angles[a]={axialBorn,born,relax,relaxFraction:relax/born,tangent:born-relax,softQuartileShare:relax>0?soft/relax:null,contributions:parts};
 }return out;
}
function executeSuite(d,M,D,angles=[0,45,90],onRun=()=>{}){
 const nets=buildFactorial(d),runs=[],graphs=[];for(const g of nets){const modes=modeAudit(g,M,angles),metrics=M.graphMetrics(g,false);graphs.push({key:g.key,seed:g.seed,topology:g.topology,geometry:g.geometry,bend:g.bend,N:g.N,X:g.X,edges:g.edges,hinges:g.hinges,p:g.p,degree:g.adj.map(a=>a.length),metrics,modes});
 for(const angle of angles){const result=D.simulate(g,angle,{cap:.64,steps:160,probe:.002,tol:2e-9,frames:false});const row={key:g.key,seed:g.seed,topology:g.topology,geometry:g.geometry,bend:g.bend,angle,metrics:result.metrics,curve:result.curve};runs.push(row);onRun(row,runs.length)}
 }return {schema:"scienceclaw-factorial-v1",design:{seeds:[17,29,43],topologies:["original","reinforced"],geometry:["reference","staggered: interior alternating y displacement 0.045×sin(pi row/5); unchanged perimeter"],bend:[5,20],angles,protocol:"fixed-perimeter; cap .64, 160 increments, initial probe .002, tolerance 2e-9; same original damage law and stop. Original versus reinforced orientation is confounded; hinge identities held within geometrical perturbation; uniform area rescaled for same volume."},graphs,runs}
}
const d=JSON.parse(readFileSync(new URL("./data/transverse-rewire-results.json",import.meta.url),"utf8"));
console.log(JSON.stringify(executeSuite(d,M,D),null,2));
