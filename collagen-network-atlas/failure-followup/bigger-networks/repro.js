const {Worker,isMainThread,parentPort,workerData}=require('worker_threads');
const M=require('../repo/collagen-network-atlas/model.js'),A=require('../repo/collagen-network-atlas/directional.js'),fs=require('fs');
if(isMainThread){const jobs=[];for(const f of M.families)for(const s of [17,29,43])jobs.push([f,s]);let out=[],done=0;
for(let w=0;w<4;w++){const W=new Worker(__filename,{workerData:jobs.filter((_,i)=>i%4==w)});W.on('message',m=>out.push(...m));W.on('exit',()=>{if(++done==4){fs.writeFileSync('run/repro36.json',JSON.stringify(out));console.log(out.length)}})}}
else{const o=[];for(const [f,s] of workerData){const n=M.build(f,s);for(let a=0;a<180;a+=15){const m=A.simulate(n,a,{frames:false}).metrics;o.push({f,seed:s,angle:a,...m})}}parentPort.postMessage(o)}
