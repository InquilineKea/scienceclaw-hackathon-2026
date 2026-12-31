// Short prefix re-execution; same frozen model, no compute service.
import {createRequire} from "node:module";import {readFileSync} from "node:fs";const require=createRequire(import.meta.url),M=require("./model.js"),D=require("./directional.js");
function evolve(data,M,D,onRun=()=>{}){
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),anchors=[.04,.08,.12],targets=[.12,.20],rows=[],histories=[];
 function tangent(g,frame,angle,h){
  const n=g.N*2,x=frame.x,alive=frame.alive,s=M.state(g);s.alive=alive.slice();const q=frame.q,b=D.boundary(g,angle,q),a=angle*Math.PI/180,nx=Math.cos(a),ny=Math.sin(a),u=[];
  for(let i=0;i<g.N;i++){let proj=(g.X[2*i]-.5)*nx+(g.X[2*i+1]-.5)*ny;u.push(nx*proj,ny*proj)}
  const H=Array.from({length:n},()=>Array(n).fill(0));for(let j=0;j<n;j++){const xp=x.slice(),xm=x.slice();xp[j]+=h;xm[j]-=h;const ep=M.energy(g,xp,s).g,em=M.energy(g,xm,s).g;for(let i=0;i<n;i++)H[i][j]=(ep[i]-em[i])/(2*h)}
  let asym=0,scale=0;for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){asym=Math.max(asym,Math.abs(H[i][j]-H[j][i]));scale=Math.max(scale,Math.abs(H[i][j]),Math.abs(H[j][i]));const k=.5*(H[i][j]+H[j][i]);H[i][j]=H[j][i]=k}
  const F=b.free,ev=M.eigen(F.map(i=>F.map(j=>H[i][j])),true),lam=ev.values,born=dot(u,H.map(r=>dot(r,u))),Hu=H.map(r=>dot(r,u)),f=F.map(i=>Hu[i]);
  if(lam[0]<=Math.max(1e-12,lam.at(-1)*1e-8))return {admitted:false,reason:"nonpositive or near-singular free tangent",minEigen:lam[0],maxEigen:lam.at(-1),eigenvalues:lam,born,asymmetry:asym/(scale||1)};
  const parts=lam.map((v,i)=>dot(ev.vectors[i],f)**2/v),relax=parts.reduce((a,b)=>a+b,0),k=born-relax;return {admitted:Number.isFinite(k),reason:Number.isFinite(k)?null:"nonfinite tangent",minEigen:lam[0],maxEigen:lam.at(-1),eigenvalues:lam,born,tangent:k,relax,relaxFraction:Math.abs(born)>1e-15?relax/born:null,softShare:relax>0?parts.slice(0,8).reduce((s,v)=>s+v,0)/relax:null,parts,asymmetry:asym/(scale||1)};
 }
 const get=(curve,q)=>curve.find(x=>Math.abs(x.q-q)<1e-10);
 for(const graph of data.graphs){const g=JSON.parse(JSON.stringify(graph));g.adj=Array.from({length:g.N},()=>[]);g.edges.forEach((e,k)=>{g.adj[e.i].push([e.j,k]);g.adj[e.j].push([e.i,k])});
  for(const angle of [0,45,90]){const original=data.runs.find(r=>r.key===g.key&&r.angle===angle),short=D.simulate(g,angle,{cap:.12,steps:30,probe:.002,tol:2e-9,frames:true}),rec={key:g.key,seed:g.seed,topology:g.topology,geometry:g.geometry,bend:g.bend,angle,valid:short.metrics.valid,metrics:short.metrics,anchors:[]};
   for(const q of anchors){const f=get(short.frames,q),orig=get(original.curve,q);if(!f||!orig||!f.converged){rec.anchors.push({q,admitted:false,reason:"anchor missing or unconverged"});continue}
    const check=Math.max(Math.abs(f.force-orig.force)/Math.max(1e-12,Math.abs(orig.force)),Math.abs(f.work-orig.work)/Math.max(1e-12,Math.abs(orig.work)));
    const a=tangent(g,f,angle,1e-5),b=tangent(g,f,angle,2e-5),diff=a.admitted&&b.admitted?Math.abs(a.tangent-b.tangent)/Math.max(1e-9,Math.abs(a.tangent)):null;
    const gate=a.admitted&&b.admitted&&diff<=.02&&check<=.002&&a.asymmetry<=.02&&b.asymmetry<=.02;
    const reason=gate?null:!a.admitted?a.reason:!b.admitted?b.reason:diff>.02?"finite-difference step sensitivity":check>.002?"saved prefix discrepancy":"Hessian antisymmetry";
    const rest=g.modes.angles[angle],nodeShifts=f.x.map((v,i)=>v-g.X[i]),affineForce=f.force,record={q,admitted:gate,reason,check,stepSensitivity:diff,frame:{q:f.q,force:f.force,work:f.work,damage:f.damage,residual:f.residual,x:f.x,alive:f.alive},rest,at1e5:a,at2e5:b,predictions:[]};
    const prior=short.curve.filter(p=>p.q<f.q-1e-12).at(-1),slope=prior?(f.force-prior.force)/(f.q-prior.q):null;
    for(const target of targets.filter(t=>t>q)){const future=get(original.curve,target);if(!future||!future.converged)continue;const dq=target-f.q,pred={restFromOrigin:.5*rest.tangent*target**2,earlyWorkScale:f.work*(target/f.q)**2,anchoredConstantForce:f.work+f.force*dq,anchoredRestTangent:f.work+f.force*dq+.5*rest.tangent*dq*dq,anchoredRecentSlope:slope==null?null:f.work+f.force*dq+.5*slope*dq*dq,anchoredEvolvingTangent:gate?f.work+f.force*dq+.5*a.tangent*dq*dq:null};
     record.predictions.push({target,actualWork:future.work,actualForce:future.force,actualDamage:future.damage,pred,forcePred:{restFromOrigin:rest.tangent*target,anchoredRestTangent:f.force+rest.tangent*dq,anchoredRecentSlope:slope==null?null:f.force+slope*dq,anchoredEvolvingTangent:gate?f.force+a.tangent*dq:null}});
    }rec.anchors.push(record)
   }rows.push(rec);histories.push({key:g.key,angle,curve:short.curve});onRun(rows.length,rec)
  }
 }return {schema:"scienceclaw-evolving-tangent-v1",design:{source:"data/covarying-factorial.json",method:"Re-execute matched early histories to q=.12 with same .004 increments/probe .002/tolerance 2e-9. Frozen alive-set Cartesian energy-gradient numerical Hessian, fixed-perimeter Schur complement via free mode-load overlap, includes geometric/prestress response. No damage transitions predicted. Central differences 1e-5,2e-5; positive free block, <=2% tangent step sensitivity, <=.2% saved prefix force/work, <=2% Hessian antisymmetry. No future outcome used for gate/predictors. Forecast work via anchored local linear force Taylor extrapolation; compare exact archived work q=.12,.20.",anchors,targets},rows,histories}
}
console.log(JSON.stringify(evolve(JSON.parse(readFileSync(new URL("./data/covarying-factorial.json",import.meta.url),"utf8")),M,D),null,2));
