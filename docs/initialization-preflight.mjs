#!/usr/bin/env node
// Read only. Rebuilds the 35 original model rest configurations and outputs preflight metrics.
// Run from either the docs/ or collagen-network-atlas/ directory:
// node initialization-preflight.mjs > /tmp/geometry-preflight.json
import fs from 'node:fs';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const path=new URL('./',import.meta.url);
const read=file=>JSON.parse(fs.readFileSync(new URL(file,path),'utf8'));
const M=require('./model.js'), input=read('data/initialization-restart-2d.json');
const sha=crypto.createHash('sha256').update(fs.readFileSync(new URL('model.js',path))).digest('hex');
if(sha!==input.sourceModelHash)throw Error('Model hash mismatch; do not treat this generator as the frozen source');
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
function average(x){return x.reduce((s,v)=>s+v,0)/x.length}
function descriptor(g){
 const n=g.params.n,N=g.N,E=g.edges,degree=Array(N).fill(0),cutX=[],cutY=[],xx=0;
 let xxW=0,xyW=0,yyW=0,sumW=0,minL=Infinity,maxL=0,sq=0;
 for(const e of E){
  const x=g.X[2*e.j]-g.X[2*e.i],y=g.X[2*e.j+1]-g.X[2*e.i+1],L=Math.hypot(x,y);
  if(Math.abs(L-e.L)>1e-13)throw Error('Edge length mismatch');
  const w=e.A*e.L,ux=x/L,uy=y/L;sumW+=w;xxW+=w*ux*ux;xyW+=w*ux*uy;yyW+=w*uy*uy;
  minL=Math.min(minL,L);maxL=Math.max(maxL,L);degree[e.i]++;degree[e.j]++;
 }
 const idx=i=>[i%n,Math.floor(i/n)];
 const per=[],core=[];for(let i=0;i<N;i++){let [x,y]=idx(i);(x===0||y===0||x===n-1||y===n-1?per:core).push(degree[i]);}
 const cut=(axis,k)=>{
  let edges=E.filter(e=>(idx(e.i)[axis]<=k)!==(idx(e.j)[axis]<=k)).length;
  let left=degree.reduce((s,d,i)=>s+(idx(i)[axis]<=k?d:0),0);
  let right=degree.reduce((s,d,i)=>s+(idx(i)[axis]>k?d:0),0);
  return {edges,conductance:edges/Math.min(left,right)};
 };
 for(let k=0;k<n-1;k++){cutX.push(cut(0,k));cutY.push(cut(1,k));}
 const dirs=[];for(let i=0;i<12;i++){
  const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a);
  dirs.push(E.reduce((z,e)=>z+e.A*e.L*((g.X[2*e.j]-g.X[2*e.i])*c/e.L+(g.X[2*e.j+1]-g.X[2*e.i+1])*s/e.L)**4,0)/sumW);
 }
 const seen=new Set([0]),q=[0];for(let i=0;i<q.length;i++)for(const [j,k] of g.adj[q[i]])if(!seen.has(j)){seen.add(j);q.push(j);}
 if(seen.size!==N)throw Error('Original frozen graph disconnected');
 return {family:g.family,seed:g.seed,N,E:E.length,perimeterMeanDegree:average(per),interiorMeanDegree:average(core),perimeterMinDegree:Math.min(...per),interiorMinDegree:Math.min(...core),degree,spanX:cutX,spanY:cutY,F2:[[xxW/sumW,xyW/sumW],[xyW/sumW,yyW/sumW]],F2Gap:Math.hypot((xxW-yyW)/sumW,2*xyW/sumW),F4Directional:dirs,materialBudget:sumW,edgeLengthRange:[minL,maxL],connected:true,hingeCount:g.hinges.length};
}
const rows=input.graphs.map(f=>{
 const a=M.build(f.family,f.seed,f.params);
 for(const [k,v] of Object.entries({X:a.X,edges:a.edges,hinges:a.hinges,adj:a.adj,state:M.state(a)}))if(!same(v,f[k]))throw Error('Rebuild mismatch '+f.family+'/'+f.seed+'/'+k);
 return descriptor(f);
});
console.log(JSON.stringify({schema:'geometry-initialization-preflight-output-v1',sourceModelSHA256:sha,verifiedFrozenGeometries:rows.length,regions:'lattice indices, not physical layers',rows},null,2));
