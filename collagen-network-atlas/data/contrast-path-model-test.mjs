import {factorial} from './contrast-path-model.mjs';
let max=0,n=0;
for(let theta of [0,25,60,90])for(let rotation of [0,30,90])for(let relaxation of [.25,1,3])for(let mode of ['elastic','viscoelastic'])for(let pulseTiming of ['pre','mid']){
 for(let r of factorial({theta,rotation,relaxation,mode,pulseTiming})){if(r.main.dissipation < -1e-12)throw Error('negative diss');max=Math.max(max,Math.abs(r.full.residual),Math.abs(r.main.residual));n++}
}
if(max>1e-10)throw Error('energy ledger');console.log(n,'case energy ledger max absolute residual',max);
for(let step of [80,160,320,640]){let r=factorial({stepsPerTime:step})[3].main;console.log(step,r.work,r.control,r.dissipation,r.stored)}
