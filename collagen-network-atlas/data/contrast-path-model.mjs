// Original two-channel SLS demonstration. Dimensionless, not a biological model.
export function simulate({theta=25,rotation=45,relaxation=1.2,cycle=8,pulse=.25,wait=1,mode='viscoelastic',pulseTiming='pre',usePulse=false,useRotation=false,stepsPerTime=160}={}){
 const rad=Math.PI/180,k0=[1.4,.5],kv=mode==='elastic'?[0,0]:[.9,.6],tau=[relaxation,2*relaxation],pre=2+wait,post=2,hold=pulseTiming==='mid'?2:0,mainDuration=cycle+hold,total=pre+mainDuration+post;
 const n=Math.ceil(total*stepsPerTime),dt=total/n;
 let gamma=0,alpha=0,z=[0,0],Wg=0,Wa=0,D=0,points=[],atStart,atEnd;
 const q=a=>[Math.cos((theta-a)*rad)**2,Math.sin((theta-a)*rad)**2];
 const energy=(g,a,z)=>q(a).reduce((s,v,i)=>{let e=g*v;return s+.5*k0[i]*e*e+.5*kv[i]*(e-z[i])**2},0);
 const stress=(g,a,z)=>q(a).reduce((s,v,i)=>s+v*(k0[i]*g*v+kv[i]*(g*v-z[i])),0);
 // Exact piecewise relaxation at held strain; parameter/strain work is the exact stored-energy change with internal state frozen.
 // Event boundaries are explicitly included, avoiding ambiguity about when a rotation occurs.
 let ts=Array.from({length:n+1},(_,i)=>i*dt).concat([2,pre,pre+cycle/2,pre+cycle/2+hold,pre+mainDuration,total]).sort((a,b)=>a-b).filter((t,i,a)=>i===0||Math.abs(t-a[i-1])>1e-12);
 function target(t){if(t<2&&usePulse&&pulseTiming==='pre')return pulse*(t<=1?t:2-t);if(t<pre||t>pre+mainDuration)return 0;let u=t-pre;if(hold&&u>=cycle/2&&u<=cycle/2+hold){let a=u-cycle/2;return 1-(usePulse?pulse*(a<=1?a:2-a):0)}let x=(u-(u>cycle/2+hold?hold:0))/cycle;return x<.5?2*x:2*(1-x)}
 let prev=0;
 for(let ti=0;ti<ts.length;ti++){
  let t=ts[ti],g=target(t),newAlpha=useRotation&&t>=pre+cycle/2?rotation:0;
  let before=energy(gamma,alpha,z);
  let afterG=energy(g,alpha,z);Wg+=afterG-before;
  let afterA=energy(g,newAlpha,z);Wa+=afterA-afterG;
  gamma=g;alpha=newAlpha;
  // All control updates above are at fixed internal state. Relax with frozen new parameters.
  let e=q(alpha).map(v=>gamma*v),dds=ti===0?0:t-prev;
  z=z.map((v,i)=>e[i]+(v-e[i])*Math.exp(-dds/tau[i]));
  let after=energy(gamma,alpha,z);D+=afterA-after;
  let w={t,gamma,alpha,stress:stress(gamma,alpha,z),U:after,Wg,Wa,D,z:[...z],main:t>=pre-1e-10&&t<=pre+mainDuration+1e-10};
  points.push(w);
  if(Math.abs(t-pre)<1e-9)atStart=w;
  if(Math.abs(t-(pre+mainDuration))<1e-9)atEnd=w;
  prev=t;
 }
 const budget=(a,b)=>{let work=b.Wg-a.Wg,control=b.Wa-a.Wa,dissipation=b.D-a.D,stored=b.U-a.U;return {work,control,dissipation,stored,residual:work+control-dissipation-stored,initialStress:a.stress,finalStress:b.stress}};
 return {points,main:budget(atStart,atEnd),full:budget(points[0],points.at(-1)),pre,cycle,mainDuration,total,pulseTiming,rotationEvent:pre+cycle/2,conditioned:usePulse,reconfigured:useRotation};
}
export function factorial(options){return [simulate({...options,usePulse:false,useRotation:false}),simulate({...options,usePulse:true,useRotation:false}),simulate({...options,usePulse:false,useRotation:true}),simulate({...options,usePulse:true,useRotation:true})]}
