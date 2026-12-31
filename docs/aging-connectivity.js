/* Original aging geometry diagnostic. Uses the actual seeded static graph builders.
   It does not alter mechanical solvers, models or saved experiment data. */
(function(){
'use strict';
const A=globalThis.AtlasAging, $=id=>document.getElementById(id);
if(!A||!$('geometryAuditSummary')||!$('ageControls'))return;
function region(i,n){
 const x=i%n,y=Math.floor(i/n),bx=x===0||x===n-1,by=y===0||y===n-1;
 return bx&&by?0:bx||by?1:(x===2||x===3)&&(y===2||y===3)?3:2;
}
const fmt=x=>Number(x).toFixed(2);
const endpoints=(links,N)=>{const z=Array(N).fill(0);links.forEach(e=>{z[e.i]++;z[e.j]++;});return z;};
const group=(net,edges)=>{
 const interior=i=>region(i,net.p.n)>=2;
 let counts=[0,0,0];
 for(const e of edges)counts[Number(interior(e.i))+Number(interior(e.j))]++;
 return counts.reverse(); // interior–interior, mixed, perimeter–perimeter
};
function update(){
 try{
  const family=$('ageFamily').value,seed=Number($('ageSeed').value),count=Number($('ageCount').value),pattern=$('agePattern').value;
  const d=A.build(family,seed,{pattern:'distributed',count}),c=A.build(family,seed,{pattern:'clustered',count}),chosen=pattern==='clustered'?c:d;
  const n=d.p.n,N=d.N;
  if(n!==6||N!==36)throw Error('Region definitions require the 6 × 6 grid.');
  const original=endpoints(d.edges,N),distribution=endpoints(d.links,N),cluster=endpoints(c.links,N),eligible=Array(N).fill(0),key=new Set(d.edges.map(e=>e.i*N+e.j));
  for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){
   if(!key.has(i*N+j)&&Math.hypot(d.X[2*j]-d.X[2*i],d.X[2*j+1]-d.X[2*i+1])<=.46){eligible[i]++;eligible[j]++;}
  }
  const added=pattern==='clustered'?cluster:distribution,mean=(xs,v)=>xs.reduce((a,i)=>a+v[i],0)/xs.length,total=original.map((v,i)=>v+added[i]),ids=Array.from({length:N},(_,i)=>i);
  const regs=[['Four corners',ids.filter(i=>region(i,n)===0)],['Other perimeter',ids.filter(i=>region(i,n)===1)],['Interior outer ring',ids.filter(i=>region(i,n)===2)],['Center four nodes',ids.filter(i=>region(i,n)===3)],['Whole perimeter',ids.filter(i=>region(i,n)<2)],['Whole interior',ids.filter(i=>region(i,n)>=2)]];
  $('geometryAuditSummary').textContent='Family '+family+' · seed '+seed+' · '+count+' added connectors · selected: '+pattern+'. Mean total degree '+fmt(mean(regs[5][1],total))+' interior versus '+fmt(mean(regs[4][1],total))+' perimeter.';
  $('geometryAuditTable').innerHTML='<table><caption>Initial incidence per node — degree, not force, stiffness or tissue density</caption><thead><tr><th>Region</th><th>Nodes</th><th>Original</th><th>Eligible missing edges</th><th>Distributed added</th><th>Clustered added</th><th>Selected total</th></tr></thead><tbody>'+regs.map(([name,xs])=>'<tr><th>'+name+'</th><td>'+xs.length+'</td>'+[original,eligible,distribution,cluster,total].map(v=>'<td>'+fmt(mean(xs,v))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const countstr=x=>x.join(' / ');
  $('geometryAuditPairs').textContent='Interior–interior / interior–perimeter / perimeter–perimeter link counts: original '+countstr(group(d,d.edges))+'; distributed addition '+countstr(group(d,d.links))+'; central cluster '+countstr(group(c,c.links))+'; selected added connectors '+countstr(group(chosen,chosen.links))+'.';
 }catch(e){
  $('geometryAuditSummary').textContent='Geometry audit unavailable: '+e.message;
  $('geometryAuditTable').textContent='';$('geometryAuditPairs').textContent='';
 }
}
$('ageControls').addEventListener('input',update);
$('ageControls').addEventListener('change',update);
$('ageControls').addEventListener('submit',update);
$('ageReset').addEventListener('click',()=>setTimeout(update,0));
update();
})();
