// Exact factorial contrast decomposition; no dependency beyond Node.
// Run: node factorial-walsh.mjs > data/factorial-walsh-recomputed.json
import {readFileSync} from "node:fs";
function analyze(d){
 const axes=["topology","geometry","bend"],terms=["mean","topology","geometry","topology×geometry","bend","topology×bend","geometry×bend","topology×geometry×bend"];
 const med=a=>{let b=[...a].sort((x,y)=>x-y);return (b[(b.length-1)>>1]+b[b.length>>1])/2};
 const getQ=(r,q)=>r.curve.find(p=>Math.abs(p.q-q)<1e-10);
 let rows=[],blocks=[];
 for(const r of d.runs){const g=d.graphs.find(g=>g.key===r.key),m=g.modes.angles[r.angle],p12=getQ(r,.12),p20=getQ(r,.2);if(!r.metrics.valid||!p12||!p20)throw Error("missing common endpoint");let bits=(r.topology==="reinforced"?1:0)|(r.geometry==="staggered"?2:0)|(r.bend===5?4:0);
 let ln=x=>{if(!(x>0))throw Error("nonpositive");return Math.log(x)};
 const y={stiffness:ln(r.metrics.stiffness),work12:ln(p12.work),work20:ln(p20.work),axial:ln(m.axialBorn),hinges:ln(m.born/m.axialBorn),nonaffinity:ln(m.tangent/m.born),probeDifference:ln(r.metrics.stiffness/m.tangent),nonlinear12:ln(p12.work/(.5*m.tangent*.12**2)),nonlinear20:ln(p20.work/(.5*m.tangent*.2**2))};
 rows.push({seed:r.seed,direction:r.angle,intervention:"factorial",family:"aligned",protocol:"160-step cap .64, fixed perimeter",bits,y});
 }
 const names=Object.keys(rows[0].y);let maxReconstruction=0,maxComponent=0;
 for(const seed of [17,29,43])for(const direction of [0,45,90]){
 let rr=rows.filter(r=>r.seed===seed&&r.direction===direction).sort((x,y)=>x.bits-y.bits);if(rr.length!==8||rr.some((r,i)=>r.bits!==i))throw Error("factorial not complete");
 const w=(mask,bits)=>{let p=1;for(let j=0;j<3;j++)if(mask&(1<<j))p*=bits&(1<<j)?1:-1;return p};
 const beta={};for(const n of names)beta[n]=terms.map((_,mask)=>rr.reduce((s,r)=>s+r.y[n]*w(mask,r.bits),0)/8);
 const variance={};for(const n of names){const tot=beta[n].slice(1).reduce((a,b)=>a+b*b,0);variance[n]=tot>0?beta[n].map((v,i)=>i?v*v/tot:0):terms.map(()=>0);for(const r of rr)maxReconstruction=Math.max(maxReconstruction,Math.abs(r.y[n]-beta[n].reduce((s,v,i)=>s+v*w(i,r.bits),0)))}
 for(let k=0;k<8;k++){
 const pred=beta.axial[k]+beta.hinges[k]+beta.nonaffinity[k]+beta.probeDifference[k];
 maxComponent=Math.max(maxComponent,Math.abs(beta.stiffness[k]-pred));
 }
 blocks.push({seed,direction,coefficients:beta,varianceFractions:variance,interactionFraction:Object.fromEntries(names.map(n=>[n,[3,5,6,7].reduce((s,i)=>s+variance[n][i],0)]))});
 }
 let summary={};for(const dir of [0,45,90]){let b=blocks.filter(x=>x.direction===dir);summary[dir]=Object.fromEntries(["stiffness","work12","work20"].map(n=>[n,{termMedians:terms.map((term,i)=>({term,medianBeta:med(b.map(x=>x.coefficients[n][i])),medianVariance:med(b.map(x=>x.varianceFractions[n][i])),betaRange:[Math.min(...b.map(x=>x.coefficients[n][i])),Math.max(...b.map(x=>x.coefficients[n][i]))]})),interactionMedian:med(b.map(x=>x.interactionFraction[n])),interactionRange:[Math.min(...b.map(x=>x.interactionFraction[n])),Math.max(...b.map(x=>x.interactionFraction[n]))]}]));}
 return {schema:"scienceclaw-factorial-walsh-v1",source:"data/covarying-factorial.json",note:"Exact orthogonal Walsh-Hadamard expansion within complete 2³ seed×direction factorial; coefficients on natural logs; exp(2β) is geometric averaged high/low ratio for main factors; interaction contrast ratio exp(4β). Squares/total variance are descriptive treatment-contrast fractions within each block, not population Sobol indices; 3 seeds, topology intervention also changes embedded orientation. High levels = reinforced, staggered, bend 5 vs 20. Constant excluded from variance. Nonlinear work/given constant-tangent work residual; local mechanical decomposition exact algebraically.",terms,rows,blocks,summary,qc:{blocks:blocks.length,rows:rows.length,maxReconstruction,maxComponent}}
}
console.log(JSON.stringify(analyze(JSON.parse(readFileSync(new URL("./data/covarying-factorial.json", import.meta.url),"utf8"))),null,2));
