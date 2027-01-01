// EXPLORATORY 3D analogue of model.js build(): m^3 grid, same scoring, same area/threshold/hinge rules. usage: gen3.js out m s0 s1
const M=require('../repo/collagen-network-atlas/model.js'),fs=require('fs');const {rng,defaults,families}=M,sum=a=>a.reduce((s,x)=>s+x,0);
function build3(family,seed,m){const k=5/(m-1),p={...defaults,diameter:.025*k},r=rng(seed),N=m**3,X=[];const E=Math.round(3*m*m*(m-1)+1.3*(m-1)**3);
 for(let z=0;z<m;z++)for(let y=0;y<m;y++)for(let x=0;x<m;x++)for(const c of [x,y,z])X.push(c/(m-1)+(c&&c<m-1?(r()-.5)*.30/(m-1):0));
 const at=(i,c)=>X[3*i+c],id=(a,b,c)=>(c*m+b)*m+a,h1=Math.floor(m/3),h2=Math.floor(2*m/3),hub=[id(h1,h1,h1),id(h2,h2,h2)],quad=i=>(at(i,0)>=.5?1:0)+(at(i,1)>=.5?2:0)+(at(i,2)>=.5?4:0),trunk=i=>Math.abs(at(i,1)-.5)<.15&&Math.abs(at(i,2)-.5)<.15;
 const C=[];for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){const d=[0,1,2].map(c=>at(j,c)-at(i,c)),L=Math.hypot(...d),q=d.map(Math.abs),cross=(at(i,0)<.5)!==(at(j,0)<.5);let s=L/k+.16*r();if(L/k>1.4)continue;
  if(family==='aligned')s+=.65*Math.hypot(d[1],d[2])/L;if(family==='modular')s+=quad(i)!==quad(j)?.70:0;if(family==='bottleneck')s+=cross?4:0;if(family==='heterogeneous')s-=hub.includes(i)||hub.includes(j)?.65:0;
  if(family==='hierarchical'){s-=trunk(i)&&trunk(j)?.30:0;s+=quad(i)!==quad(j)&&!(trunk(i)||trunk(j))?.45:0;}if(family==='loops')s+=.32*(Math.max(...q)-Math.min(...q))/L;C.push({i,j,L,s,cross});}
 C.sort((a,b)=>a.s-b.s||a.i-b.i||a.j-b.j);const P=Array.from({length:N},(_,i)=>i),find=x=>{while(P[x]!==x){P[x]=P[P[x]];x=P[x];}return x;},sel=[],keys=new Set(),add=e=>{sel.push(e);keys.add(e.i*N+e.j);};
 for(const e of C)if(find(e.i)!==find(e.j)){P[find(e.i)]=find(e.j);add(e);}for(const e of C){if(sel.length>=E)break;if(keys.has(e.i*N+e.j)||family==='bottleneck'&&e.cross)continue;add(e);}
 sel.map(()=>r());const den=sum(sel.map(e=>e.L)),edges=sel.map(e=>{const o={...e,A:p.phi/den,threshold:p.rupture*(1+p.disorder*(2*r()-1))};r();return o;});
 const adj=Array.from({length:N},()=>[]);edges.forEach((e,q)=>{adj[e.i].push([e.j,q]);adj[e.j].push([e.i,q]);});const hinges=[];
 adj.forEach((nb,j)=>{let best=null;for(let a=0;a<nb.length;a++)for(let b=a+1;b<nb.length;b++){const [i,ei]=nb[a],[q,ek]=nb[b],u=[0,1,2].map(c=>at(i,c)-at(j,c)),v=[0,1,2].map(c=>at(q,c)-at(j,c)),x=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],ang=Math.atan2(Math.hypot(...x),u[0]*v[0]+u[1]*v[1]+u[2]*v[2]);if(!best||ang>best.angle)best={i,j,k:q,ei,ek,angle:ang};}
  if(best&&best.angle>Math.PI*.6&&best.angle<Math.PI-1e-6){const a=edges[best.ei],b=edges[best.ek];hinges.push({...best,K:p.bend*Math.sqrt(a.A*b.A)*p.diameter**2/(16*((a.L+b.L)/2))});}});
 return{family,seed,p:{...p,n:m},N,X,edges,hinges};}
const [,,out,m,s0,s1]=process.argv,fd=fs.openSync(out,'w');for(let s=+s0;s<=+s1;s++)for(const f of families){const n=build3(f,s,+m),o=[`NET 3d_m${m}_${f}_${s} ${f} ${s} ${m} ${n.N} ${n.edges.length} ${n.hinges.length} ${n.p.phi} ${n.p.crimp} ${n.p.compression} ${n.p.collapse}`];
 for(let i=0;i<n.N;i++)o.push(n.X.slice(3*i,3*i+3).join(' '));for(const e of n.edges)o.push([e.i,e.j,e.L,e.A,e.threshold].join(' '));for(const h of n.hinges)o.push([h.i,h.j,h.k,h.ei,h.ek,h.angle,h.K].join(' '));fs.writeSync(fd,o.join('\n')+'\n');}
