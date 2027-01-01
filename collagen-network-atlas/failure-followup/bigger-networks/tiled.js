// Variant generator: identical source to model.js except motif definitions are tiled every 6x6 nodes instead of once per square. At n=6 it is the same network.
const fs=require('fs');let s=fs.readFileSync(__dirname+'/../repo/collagen-network-atlas/model.js','utf8');
const rep=(a,b)=>{if(s.split(a).length!==2)throw Error('pattern '+a);s=s.replace(a,b)};
rep("hub=[Math.floor(n/3)*n+Math.floor(n/3),Math.floor(2*n/3)*n+Math.floor(2*n/3)]","hub=Array.from({length:N},(_,i)=>i).filter(i=>{const c=i%n%6,w=Math.floor(i/n)%6;return c===w&&(c===2||c===4)})");
rep("cross=(X[2*i]<.5)!==(X[2*j]<.5),quad=k=>(X[2*k]>=.5?1:0)+(X[2*k+1]>=.5?2:0);","cross=Math.floor(i%n/3)!==Math.floor(j%n/3),quad=k=>Math.floor(k%n/3)+n*Math.floor(Math.floor(k/n)/3);");
rep("const trunk=k=>Math.abs(X[2*k+1]-.5)<.15;","const trunk=k=>{const w=Math.floor(k/n)%6;return w===2||w===3;};");
fs.writeFileSync(__dirname+'/model_tiled.js',s);
const A=require('../repo/collagen-network-atlas/model.js'),B=require('./model_tiled.js');let ok=0,t=0;
for(const f of A.families)for(let k=1;k<=30;k++){t++;const strip=n=>JSON.stringify([n.edges.map(e=>[e.i,e.j,e.A,e.threshold]),n.hinges]);ok+=strip(A.build(f,k))===strip(B.build(f,k));}console.log('identical at n=6:',ok,'/',t);
