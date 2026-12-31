/* CPU-only atlas regeneration from exact repository graph data; node data/beam-graph-resonance-audit.mjs > atlas.json */
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8'),j=p=>JSON.parse(read(p));
const source=read('../beam-lattice-solver.cjs'),api=Function(source.slice(0,source.indexOf('function run()'))+';return {jacobi,stiffness,response,force,energy};')();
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

function auditGraph(p,edges,weight,jacobi){
 const n=p.length,adj=Array.from({length:n},()=>new Set()),L=Array.from({length:n},()=>Array(n).fill(0));for(let i=0;i<edges.length;i++){let [a,b]=edges[i],w=weight?.[i]??1;if(a===b)throw Error("self-edge");adj[a].add(b);adj[b].add(a);L[a][a]+=w;L[b][b]+=w;L[a][b]-=w;L[b][a]-=w}
 const degree=adj.map(x=>x.size),cluster=adj.map(a=>{let x=[...a],m=0;for(let i=0;i<x.length;i++)for(let j=i+1;j<x.length;j++)if(adj[x[i]].has(x[j]))m++;return x.length<2?0:2*m/(x.length*(x.length-1));}),components=(()=>{let seen=new Set(),c=0;for(let i=0;i<n;i++)if(!seen.has(i)){c++;let q=[i];seen.add(i);while(q.length)for(let j of adj[q.pop()])if(!seen.has(j)){seen.add(j);q.push(j)}}return c})();
 const mean=degree.reduce((a,b)=>a+b,0)/n,max=Math.max(...degree),strength=L.map((r,i)=>r[i]),values=jacobi(L).e.map(x=>Math.abs(x)<1e-10?0:x);let D=L.map((r,i)=>r.map((x,j)=>strength[i]&&strength[j]?x/Math.sqrt(strength[i]*strength[j]):0));return {degree,meanDegree:mean,meanClustering:cluster.reduce((a,b)=>a+b,0)/n,centralization:degree.reduce((a,b)=>a+max-b,0)/((n-1)*(n-2)),cycles:edges.length-n+components,components,lap:values,normLap:jacobi(D).e.map(x=>Math.abs(x)<1e-10?0:x),strength,traceError:Math.abs(values.reduce((a,b)=>a+b,0)-strength.reduce((a,b)=>a+b,0))};
}
function calcAtlas(src,geom,topo,refs,api,freshGraphs){
 let records=[],edgeKey=e=>e.map(x=>x.slice().sort((a,b)=>a-b).join("-")).sort().join(","),gp=(X)=>Array.from({length:X.length/2},(_,i)=>[X[2*i],X[2*i+1]]),rms=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/b.reduce((s,x)=>s+x*x,0));let err=0;
 for(let c of src){let p=c.geometry.p,e=c.geometry.edges.map(e=>[e.i,e.j]),g=auditGraph(p,e,null,api.jacobi),a=auditGraph(p,e,c.weightsA,api.jacobi),b=auditGraph(p,e,c.weightsB,api.jacobi),kA=api.jacobi(api.stiffness(c.geometry,c.weightsA)),kB=api.jacobi(api.stiffness(c.geometry,c.weightsB)),series=c.series.map(s=>{let f=api.force(c.n,4,Math.PI/4),A=api.response(kA,f,s.w),B=api.response(kB,f,s.w),ids=p.map((_,i)=>i),x=Math.sqrt(api.energy(A,ids)),y=Math.sqrt(api.energy(B,ids));err=Math.max(err,Math.abs(x-s.amplitudeA),Math.abs(y-s.amplitudeB));return [s.w,s.amplitudeA,s.amplitudeB,s.routeA,s.routeB]});records.push({id:`beam ${c.kind} ${c.seed}`,source:"beam",family:c.kind,seed:c.seed,p,e,g,a,b,omegaA:kA.e.map(Math.sqrt),omegaB:kB.e.map(Math.sqrt),lambdaA:kA.e,lambdaB:kB.e,weightsA:c.weightsA,weightsB:c.weightsB,routeMedian:c.routeMedian,transfer:c.transfer,series,stateDelta:c.actualDelta,weightedShift:rms(a.lap,b.lap),mechanicalShift:rms(kA.e.map(Math.sqrt),kB.e.map(Math.sqrt)),responseShift:rms(series.map(x=>x[1]),series.map(x=>x[2]))});}
 for(let c of refs.graphs){let p=gp(c.X),e=c.edges,g=auditGraph(p,e,null,api.jacobi),m=refs.modes.find(m=>m.f===c.f&&m.seed===c.seed);records.push({id:`reference ${c.f} ${c.seed}`,source:"reference",family:c.f,seed:c.seed,p,e,g,staticLambda:m?.eigenvalues??null})}
 for(let c of geom.graphs){let p=gp(c.X),e=c.edges.map(e=>[e.i,e.j]),g=auditGraph(p,e,null,api.jacobi),m=geom.tangent.results.find(r=>r.family===c.family&&r.seed===c.seed&&r.condition===c.condition&&r.angle===0);records.push({id:`geometry ${c.family} ${c.seed} ${c.condition}`,source:"geometry",family:c.family,seed:c.seed,p,e,g,staticLambda:m?.contributions?.map(x=>x.lambda)??null})}
 for(let c of topo.graphs){let p=gp(c.net.X),e=c.net.edges.map(e=>[e.i,e.j]),g=auditGraph(p,e,null,api.jacobi),m=topo.modal.find(r=>r.family===c.family&&r.seed===c.seed&&r.condition===c.condition);records.push({id:`rewire ${c.family} ${c.seed} ${c.condition}`,source:"rewire",family:c.family,seed:c.seed,p,e,g,staticLambda:m?.modes.values??null})}
 for(let c of freshGraphs){let p=gp(c.X),e=c.edges.map(e=>[e.i,e.j]),g=auditGraph(p,e,null,api.jacobi);records.push({id:`fresh ${c.family} ${c.seed} ${c.condition}`,source:"fresh",family:c.family,seed:c.seed,p,e,g,staticLambda:null})}
 let beams=records.filter(x=>x.source==="beam"),keys=new Set(beams.map(x=>edgeKey(x.e))),med=v=>{v=v.slice().sort((a,b)=>a-b);return (v[(v.length-1)>>1]+v[v.length>>1])/2},summary={beamGraphCount:keys.size,responseAmplitudeMaxError:err,maxTraceError:Math.max(...records.map(r=>r.g.traceError)),count:records.length,beams:[]};for(let f of [...new Set(beams.map(r=>r.family))]){let a=beams.filter(r=>r.family===f);summary.beams.push({family:f,graphLambda2:med(a.map(r=>r.g.lap[1])),weightedShift:med(a.map(r=>r.weightedShift)),mechanicalShift:med(a.map(r=>r.mechanicalShift)),responseShift:med(a.map(r=>r.responseShift)),route:med(a.map(r=>r.routeMedian))})}
 return {summary,records};
}
const root={};Function('globalThis','module',read('../model.js'))(root,undefined);
const fg=freshGraphs(root.CollagenAtlas,[127,137,149,157]).graphs;
const refs=JSON.parse(read('../spectral-mode-transfer.html').match(/<script type="application\/json" id="dataset">([\s\S]*?)<\/script>/)[1]);
const d=calcAtlas(['uniform','seam','alternating','satellite','hybrid'].flatMap(k=>j('beam-'+k+'.json')),j('geometry-controls-results.json'),j('topology-moment-controls.json'),refs,api,fg);
const pairs=d.records.filter(r=>r.source==="geometry"&&!r.id.endsWith("amp0")).map(r=>{let a=d.records.find(x=>x.id==='geometry '+r.family+' '+r.seed+' amp0'),rel=(a,b)=>Math.sqrt(a.reduce((s,x,i)=>s+(x-b[i])**2,0)/a.reduce((s,x)=>s+x*x,0));return {id:r.id,unweighted:rel(a.g.lap,r.g.lap),static:rel(a.staticLambda,r.staticLambda)}});
d.summary.geometryPairs={n:pairs.length,maxUnweighted:Math.max(...pairs.map(p=>p.unweighted)),minStatic:Math.min(...pairs.map(p=>p.static)),maxStatic:Math.max(...pairs.map(p=>p.static)),pairs};
if(d.summary.count!==100||d.summary.responseAmplitudeMaxError>1e-7||d.summary.maxTraceError>1e-7||d.summary.beamGraphCount!==1)throw Error('reproduction gate failed');
console.log(JSON.stringify(d));
