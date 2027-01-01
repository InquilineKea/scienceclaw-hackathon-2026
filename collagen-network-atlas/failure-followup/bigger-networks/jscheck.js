// original JavaScript on a few larger networks, to compare with the C++ port
const M=require('../repo/collagen-network-atlas/model.js'),A=require('../repo/collagen-network-atlas/directional.js'),{params}=require('./gen.js'),fs=require('fs');
const n=+process.argv[2],s=+process.argv[3],k=5/(n-1);const o=[];
for(const f of process.argv[4]?process.argv[4].split(','):M.families){const net=M.build(f,s,params(n));for(const a of [0,60]){const m=A.simulate(net,a,{frames:false,tol:2e-9*k,maxIter:4800/k|0}).metrics;o.push([`local_n${n}_${f}_${s}`,a,m.work,m.stiffness,+m.censored])}}
fs.writeFileSync(`js_n${n}.json`,JSON.stringify(o));
