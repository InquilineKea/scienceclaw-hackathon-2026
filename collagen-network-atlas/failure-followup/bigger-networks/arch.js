// New architectures: model.js build() with its family rules replaced by random mixtures of the same kinds of rule. usage: arch.js out n arch0 arch1 seedsPer
const fs=require('fs');let s=fs.readFileSync(__dirname+'/../repo/collagen-network-atlas/model.js','utf8');
const a=s.indexOf("  if(family==='aligned')"),b=s.indexOf("  candidates.push({i,j,L,score,cross});");
s=s.slice(0,a)+`  const R=p.arch,cs=Math.cos(R.phi),sn=Math.sin(R.phi),til=k=>Math.floor(k%n/R.tile)+n*Math.floor(Math.floor(k/n)/R.tile),tr=k=>Math.abs((X[2*k]-.5)*-sn+(X[2*k+1]-.5)*cs)<R.trunkW;
  score+=R.align*Math.abs(-sn*dx+cs*dy)/L+(til(i)!==til(j)?R.mod:0)-(R.hubs.includes(i)||R.hubs.includes(j)?R.hub:0)-(tr(i)&&tr(j)?R.trunk:0)+R.diag*Math.abs(Math.abs(dx)-Math.abs(dy))/L;
`+s.slice(b);fs.writeFileSync(__dirname+'/model_arch.js',s);
const M=require('./model_arch.js'),{params,dump}=require('./gen.js');const [,,out,n0,a0,a1,sp]=process.argv,n=+n0,fd=fs.openSync(out,'w');
for(let k=+a0;k<=+a1;k++){const r=M.rng(700000+k),on=(p,m)=>r()<p?m*r():0,arch={phi:Math.PI*r(),align:on(.6,.9),tile:[3,4,5,n/2][Math.floor(4*r())],mod:on(.5,.9),hub:on(.4,.8),trunk:on(.4,.4),trunkW:.08+.12*r(),diag:on(.6,.5)*(r()<.5?-1:1)},nh=1+Math.floor(r()*n*n/12);arch.hubs=Array.from({length:nh},()=>Math.floor(r()*n*n));
 for(let q=0;q<+sp;q++){const net=M.build('arch'+k,800000+100*k+q,{...params(n),arch});fs.writeSync(fd,dump(net,`arch_n${n}_${k}_${q}`));}}
