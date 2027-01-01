// Exports networks made by the ORIGINAL, unmodified generator (model.js build()). usage: gen.js out.txt n edgesRule scaled seeds...
const M=require(process.env.MODEL||'../repo/collagen-network-atlas/model.js'),fs=require('fs');
function params(n,rule='local'){const k=5/(n-1);return{n,edges:rule==='local'?Math.round(2*n*(n-1)+.88*(n-1)**2):Math.round(82/36*n*n),lengthBias:1/k,diameter:.025*k};}
function dump(net,id){const o=[];o.push(`NET ${id} ${net.family} ${net.seed} ${net.p.n} ${net.N} ${net.edges.length} ${net.hinges.length} ${net.p.phi} ${net.p.crimp} ${net.p.compression} ${net.p.collapse}`);
 for(let i=0;i<net.N;i++)o.push(net.X[2*i]+' '+net.X[2*i+1]);
 for(const e of net.edges)o.push([e.i,e.j,e.L,e.A,e.threshold].join(' '));
 for(const h of net.hinges)o.push([h.i,h.j,h.k,h.ei,h.ek,h.angle,h.K].join(' '));return o.join('\n')+'\n';}
module.exports={params,dump,M};
if(require.main===module){const [,,out,n,rule,s0,s1]=process.argv;const fd=fs.openSync(out,'w');
 for(let s=+s0;s<=+s1;s++)for(const f of M.families){const p=rule==='original'?{}:params(+n,rule);const net=M.build(f,s,p);fs.writeSync(fd,dump(net,`${rule}_n${n}_${f}_${s}`));}
 fs.closeSync(fd);}
