import fs from "node:fs";
import crypto from "node:crypto";
import {fileURLToPath} from "node:url";
import path from "node:path";
function run(data, protocol) {
  const mean=arr=>arr.reduce((a,b)=>a+b,0)/arr.length;
  const conc=protocol.primary_split.concentration,lambda0=protocol.primary_split.prior_strength_sum_squared_log_error;
  const feature=x=>[1,(x/0.19)**2,(x/0.19)**4];
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  function solve(A,b){let m=A.map((r,i)=>[...r,b[i]]);for(let i=0;i<3;i++){let k=i;for(let j=i+1;j<3;j++)if(Math.abs(m[j][i])>Math.abs(m[k][i]))k=j;[m[i],m[k]]=[m[k],m[i]];if(Math.abs(m[i][i])<1e-12)throw Error("singular fit");let v=m[i][i];m[i]=m[i].map(z=>z/v);for(let j=0;j<3;j++)if(j!==i){let d=m[j][i];m[j]=m[j].map((z,l)=>z-d*m[i][l]);}}return m.map(r=>r[3]);}
  function fit(obs,prior,lambda){let A=Array.from({length:3},()=>[0,0,0]),b=[0,0,0];for(const o of obs){let v=feature(o.x),y=Math.log(o.y/o.x);for(let j=0;j<3;j++){b[j]+=v[j]*y;for(let k=0;k<3;k++)A[j][k]+=v[j]*v[k];}}for(let j=1;j<3;j++){A[j][j]+=lambda;b[j]+=lambda*prior[j];}return solve(A,b);}
  const predict=(theta,x)=>x*Math.exp(dot(theta,feature(x)));
  function metrics(obs,p){let y=obs.map(o=>o.y),e=p.map((z,i)=>z-y[i]),range=Math.max(...y)-Math.min(...y),rmse=Math.sqrt(mean(e.map(v=>v*v)));return {rmse_pa:rmse,nrmse_range:rmse/range,bias_pa:mean(e),endpoint_error_pct:100*e.at(-1)/y.at(-1),log_rmse:Math.sqrt(mean(p.map((v,i)=>Math.log(v/y[i])**2)))};}
  function sample(obs){let low=obs.map((o,i)=>i).filter(i=>obs[i].x<=.05);let order=[low.at(-1)];if(low.length>1)order.push(low[0]);while(order.length<low.length){let chosen=-1,dist=-1;for(const i of low)if(!order.includes(i)){let d=Math.min(...order.map(j=>Math.abs(i-j)));if(d>dist){dist=d;chosen=i;}}order.push(chosen);}return order;}
  const monotonic=theta=>{let [a,b,c]=theta; // d sigma / d gamma has sign 1+2bt+4ct^2
    let lo=(.005/.19)**2,hi=1,v=[lo,hi];if(c!==0){let t=-b/(4*c);if(t>lo&&t<hi)v.push(t);}let min=Math.min(...v.map(t=>1+2*b*t+4*c*t*t));return {min_derivative_sign_factor:min,passes:min>=0};};
  const curve=(b,c)=>data.curves.find(x=>x.batch===b&&x.concentration===c);
  const batches=[...new Set(data.curves.map(c=>c.batch))];
  const checks={positive:data.curves.every(c=>c.observations.every(o=>o.x>0&&o.y>0)),curves:data.curves.length,points:data.curves.reduce((s,c)=>s+c.observations.length,0),source_blob_sha:data.source_blob_sha,split_disjoint:true};
  if(!checks.positive||checks.curves!==9||checks.points!==540)throw Error("source data integrity/expected structure failed");
  function experiment(target,lambda){let source=batches.filter(x=>x!==target),records=[],predictions=[],sourceParameters=[];
    for(let c of conc){let tc=curve(target,c),sources=source.map(b=>fit(curve(b,c).observations,[0,0,0],lambda)),thetaSource=[0,1,2].map(j=>mean(sources.map(t=>t[j])));sourceParameters.push({concentration:c,source_batches:source,source_coefficients:sources,prior:thetaSource});let order=sample(tc.observations),testIndices=tc.observations.map((o,i)=>i).filter(i=>tc.observations[i].x>.05),test=testIndices.map(i=>tc.observations[i]);if(order.some(i=>testIndices.includes(i)))throw Error("train/test overlap");
      const evalModel=(method,m,theta,p,gate,trainIdx)=>{let result={target_batch:target,source_batches:source,lambda,concentration:c,m,method,theta,adapt_indices:trainIdx,adapt_strain:trainIdx.map(i=>tc.observations[i].x),test_count:test.length,...metrics(test,p),monotonicity:gate};records.push(result); if(target==="Batch C"&&lambda===lambda0)predictions.push({concentration:c,m,method,testIndices,y_hat_pa:p});};
      evalModel("source_only",0,thetaSource,test.map(o=>predict(thetaSource,o.x)),monotonic(thetaSource),[]);
      evalModel("archived_semiaffine_reference",0,null,testIndices.map(i=>tc.archived_prediction[i]),null,[]);
      for(let m of protocol.primary_split.budgets.filter(n=>n>0)){let idx=order.slice(0,m),adapt=idx.map(i=>tc.observations[i]);if(idx.length!==m)throw Error("insufficient target points");
        let t0=fit(adapt,[0,0,0],lambda),t1=fit(adapt,thetaSource,lambda),aLog=mean(adapt.map(o=>Math.log(o.y/o.x))),G=adapt.reduce((s,o)=>s+o.x*o.y,0)/adapt.reduce((s,o)=>s+o.x*o.x,0);
        evalModel("target_only_ridge",m,t0,test.map(o=>predict(t0,o.x)),monotonic(t0),idx);
        evalModel("source_shape_adapted",m,t1,test.map(o=>predict(t1,o.x)),monotonic(t1),idx);
        evalModel("physics_linear_raw_LS",m,[Math.log(G),0,0],test.map(o=>G*o.x),monotonic([Math.log(G),0,0]),idx);
        evalModel("physics_linear_log_LS",m,[aLog,0,0],test.map(o=>Math.exp(aLog)*o.x),monotonic([aLog,0,0]),idx);
      }
    }
    let summary=[];for(let method of [...new Set(records.map(r=>r.method))])for(let m of [...new Set(records.filter(r=>r.method===method).map(r=>r.m))]){let rows=records.filter(r=>r.method===method&&r.m===m);summary.push({method,m,mean_nrmse_range:mean(rows.map(r=>r.nrmse_range)),mean_rmse_pa:mean(rows.map(r=>r.rmse_pa)),monotonic_count:rows.filter(r=>r.monotonicity?.passes===true).length,monotonic_evaluable:rows.filter(r=>r.monotonicity).length});}
    let gains=[];for(let m of protocol.primary_split.budgets.filter(n=>n>0)){let rs=records.filter(r=>r.m===m),pairs=conc.map(c=>{let t=rs.find(x=>x.concentration===c&&x.method==="target_only_ridge"),a=rs.find(x=>x.concentration===c&&x.method==="source_shape_adapted"),l=rs.find(x=>x.concentration===c&&x.method==="physics_linear_raw_LS");return {concentration:c,nrmse_target_only:t.nrmse_range,nrmse_source_adapted:a.nrmse_range,nrmse_linear:l.nrmse_range,absolute_gain:t.nrmse_range-a.nrmse_range,relative_gain:(t.nrmse_range-a.nrmse_range)/t.nrmse_range,beats_linear:a.nrmse_range<l.nrmse_range};});gains.push({m,pairs,mean_absolute_gain:mean(pairs.map(p=>p.absolute_gain)),positive_count:pairs.filter(p=>p.absolute_gain>0).length,beats_linear_count:pairs.filter(p=>p.beats_linear).length});}
    return {target_batch:target,lambda,sourceParameters,records,summary,gains,predictions};
  }
  let primary=experiment(protocol.primary_split.target_batch,lambda0);
  let sensitivity=[experiment("Batch C",.0025),experiment("Batch C",.04),experiment("Batch A",lambda0),experiment("Batch B",lambda0)];
  // archived semi-affine reference uses A/B split and C target; for A/B it is historically leakage; exclude from sensitivity summaries.
  for(let s of sensitivity)if(s.target_batch!=="Batch C"){s.records=s.records.filter(r=>r.method!=="archived_semiaffine_reference");s.summary=s.summary.filter(r=>r.method!=="archived_semiaffine_reference");}
 return {checks,protocol,primary,sensitivity};
}
const dir=path.dirname(fileURLToPath(import.meta.url));
const protocol=JSON.parse(fs.readFileSync(path.join(dir,"protocol.json"),"utf8"));
const inp=fs.readFileSync(path.resolve(dir,"../../",protocol.source.path));
const gitsha=crypto.createHash("sha1").update(Buffer.from("blob "+inp.length+"\0")).update(inp).digest("hex");
if(gitsha!==protocol.source.blob_sha)throw Error("Source blob mismatch: "+gitsha);
const source=JSON.parse(inp.toString("utf8"));
const data={source_blob_sha:gitsha,curves:source.bulk.curves.map(c=>({batch:c.batch,concentration:c.concentration,observations:c.observations,archived_prediction:c.prediction}))};
const results=run(data,protocol);
fs.writeFileSync(path.join(dir,"results.json"),JSON.stringify(results,null,2)+"\n");
console.log(JSON.stringify(results.primary.gains,null,2));
