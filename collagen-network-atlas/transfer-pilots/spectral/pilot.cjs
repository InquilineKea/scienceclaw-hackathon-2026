// Reproducible spectral transfer pilot. Solver primitives copied unchanged from 1ad0debe99c3d5d66979db37d736215ce95a610e. No dependencies, no GPU.

function mat(n){return Array.from({length:n},()=>Array(n).fill(0))}
function jacobi(A){let n=A.length,D=A.map(r=>r.slice()),V=mat(n);for(let i=0;i<n;i++)V[i][i]=1;let rounds=0;for(;rounds<75;rounds++){let off=0; for(let p=0;p<n;p++)for(let q=p+1;q<n;q++){let x=D[p][q];off=Math.max(off,Math.abs(x));if(Math.abs(x)<1e-12)continue;let tau=(D[q][q]-D[p][p])/(2*x),t=(tau>=0?1:-1)/(Math.abs(tau)+Math.sqrt(1+tau*tau)),c=1/Math.sqrt(1+t*t),s=t*c;let a=D[p][p],b=D[q][q];D[p][p]=a-t*x;D[q][q]=b+t*x;D[p][q]=D[q][p]=0;for(let k=0;k<n;k++){if(k!==p&&k!==q){a=D[k][p];b=D[k][q];D[k][p]=D[p][k]=c*a-s*b;D[k][q]=D[q][k]=s*a+c*b;}a=V[k][p];b=V[k][q];V[k][p]=c*a-s*b;V[k][q]=s*a+c*b;}}if(off<1e-10)break;}let order=Array.from({length:n},(_,i)=>i).sort((a,b)=>D[a][a]-D[b][b]),e=order.map(i=>D[i][i]),Q=order.map(i=>V.map(r=>r[i]));return {e,Q,rounds}}
const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s}, norm=a=>Math.sqrt(dot(a,a));
function rng(seed){return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;}}

const mass=[1,1,.15],root=mass.map(Math.sqrt),EA=1,EI=.035,ground=[.10,.10,.025],damping=.12;
function mesh(seed){let r=rng(seed),p=[];for(let y=0;y<4;y++)for(let x=0;x<4;x++)p.push([x+(r()-.5)*.04,y+(r()-.5)*.04]);let edges=[];for(let y=0;y<4;y++)for(let x=0;x<4;x++)for(let [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]){if(x+dx<0||x+dx>3||y+dy>3)continue;edges.push({i:y*4+x,j:(y+dy)*4+x+dx,type:"beam",x,y,dx,dy});}for(let [x,y] of [[0,0],[2,0],[0,2],[2,2]]){let j=p.length;p.push([x+.5,y+.5]);for(let k of [y*4+x,y*4+x+1,(y+1)*4+x,(y+1)*4+x+1])edges.push({i:k,j,type:"sat",x,y,dx:0,dy:0});}return {p,edges}}
function localFrame(L,ea,ei){let a=ea/L,b=12*ei/L**3,c=6*ei/L**2,d=4*ei/L,e=2*ei/L;return [[a,0,0,-a,0,0],[0,b,c,0,-b,c],[0,c,d,0,-c,e],[-a,0,0,a,0,0],[0,-b,-c,0,b,-c],[0,c,e,0,-c,d]]}
function weight(m,e,kind,state){if(kind==="uniform")return 1;let a=m.p[e.i],b=m.p[e.j],v=1;if(e.type==="sat"){if(kind==="satellite"||kind==="hybrid"){v=(e.x/2+e.y/2)%2===state?.12:.48;}return v;}if(kind==="seam"||kind==="hybrid"){let idx=state===0?0:1;v*=((a[idx]<1.5)!==(b[idx]<1.5))?.19:1.25;}if(kind==="alternating"||kind==="hybrid"){let k=state===0?e.x:e.y;v*=k%2===0?.48:1.52;}return v}
function pattern(m,kind,state){let L=m.edges.map(e=>Math.hypot(m.p[e.i][0]-m.p[e.j][0],m.p[e.i][1]-m.p[e.j][1])),w=m.edges.map(e=>weight(m,e,kind,state)),s=L.reduce((a,x)=>a+x,0)/L.reduce((a,x,i)=>a+x*w[i],0);return w.map(x=>x*s)}
function stiffness(m,w){let n=m.p.length*3,K=mat(n);for(let i=0;i<n;i++)K[i][i]=ground[i%3]/mass[i%3];for(let [ix,e] of m.edges.entries()){let a=m.p[e.i],b=m.p[e.j],L=Math.hypot(b[0]-a[0],b[1]-a[1]),c=(b[0]-a[0])/L,s=(b[1]-a[1])/L,l=localFrame(L,EA*w[ix],EI*w[ix]),T=[[c,s,0,0,0,0],[-s,c,0,0,0,0],[0,0,1,0,0,0],[0,0,0,c,s,0],[0,0,0,-s,c,0],[0,0,0,0,0,1]],idx=[3*e.i,3*e.i+1,3*e.i+2,3*e.j,3*e.j+1,3*e.j+2];for(let i=0;i<6;i++)for(let j=0;j<6;j++){let g=0;for(let k=0;k<6;k++)for(let h=0;h<6;h++)g+=T[k][i]*l[k][h]*T[h][j];K[idx[i]][idx[j]]+=g/(root[i%3]*root[j%3]);}}return K}
function delta(A,B){let d=0,t=0;for(let i=0;i<A.length;i++)for(let j=0;j<A.length;j++){d+=(B[i][j]-A[i][j])**2;t+=A[i][j]**2;}return Math.sqrt(d/t)}
function force(n,node,ang){let f=Array(n).fill(0);f[3*node]=Math.cos(ang);f[3*node+1]=Math.sin(ang);return f}
function response(E,f,w){let n=f.length,re=Array(n).fill(0),im=Array(n).fill(0),energies=[];for(let k=0;k<E.e.length;k++){let a=E.e[k]-w*w,b=damping*w,c=dot(E.Q[k],f),d=a*a+b*b,zr=c*a/d,zi=-c*b/d;energies.push(zr*zr+zi*zi);for(let j=0;j<n;j++){re[j]+=E.Q[k][j]*zr;im[j]+=E.Q[k][j]*zi}}return {re,im,energies}}
function stats(v,E){let groups=[];for(let i=0;i<v.length;i++){if(i===0||Math.abs(E.e[i]-E.e[i-1])/Math.max(E.e[i],1e-10)>.001)groups.push({lo:i,e:v[i]});else groups.at(-1).e+=v[i];}let sum=groups.reduce((s,x)=>s+x.e,0),sort=groups.slice().sort((a,b)=>b.e-a.e),acc=0,k90=0;for(let g of sort){acc+=g.e/sum;k90++;if(acc>=.90)break}return {k90,dominant:sort[0].lo,share:sort[0].e/sum,nGroups:groups.length}}
function energy(R,ids){let a=0;for(let i of ids)a+=R.re[3*i]**2+R.re[3*i+1]**2+R.im[3*i]**2+R.im[3*i+1]**2;return a}
function rel(A,B){let d=0,t=0;for(let i=0;i<A.re.length;i++){d+=(A.re[i]-B.re[i])**2+(A.im[i]-B.im[i])**2;t+=A.re[i]**2+A.im[i]**2;}return Math.sqrt(d/t)}
function ritz(K,basis){let KB=basis.map(v=>K.map(row=>dot(row,v))),P=basis.map(v=>KB.map(w=>dot(v,w))),E=jacobi(P);return {e:E.e,Q:E.Q.map(q=>basis[0].map((_,i)=>q.reduce((s,c,k)=>s+c*basis[k][i],0)))}}
function qtile(a,p){let q=a.slice().sort((x,y)=>x-y);return q[Math.floor((q.length-1)*p)]}
function budget(m,w){return m.edges.reduce((s,e,i)=>s+w[i]*Math.hypot(m.p[e.i][0]-m.p[e.j][0],m.p[e.i][1]-m.p[e.j][1]),0)}
function solveLinear(A,b){A=A.map((r,i)=>[...r,b[i]]);let n=b.length;for(let i=0;i<n;i++){let j=i;for(let k=i+1;k<n;k++)if(Math.abs(A[k][i])>Math.abs(A[j][i]))j=k;[A[i],A[j]]=[A[j],A[i]];let v=A[i][i];for(let k=i;k<=n;k++)A[i][k]/=v;for(let j=0;j<n;j++)if(j!==i){let v=A[j][i];for(let k=i;k<=n;k++)A[j][k]-=v*A[i][k]}}return A.map(r=>r[n])}

// Frozen design before evaluation. Same logical 4x4 backbone + 4 satellites.
// Source is entire older seeds and A states; no hybrid kind included.
const SRC_SEEDS=[17,29,41],SRC_KINDS=["uniform","seam","alternating","satellite"];
const TGT_SEEDS=[53,67,79],TGT_KINDS=["seam","satellite","hybrid"];
const RANKS=[16,30], BUDGETS=[0,2,4,8,16],SRC_FREQ=Array.from({length:13},(_,i)=>.35+i*3.15/12),
TEST_FREQ=Array.from({length:12},(_,i)=>.35+(i+.5)*3.15/12);
const SRC_NODES=[0,1,4,5,8,9,12,13],TEST_NODES=[3,7,11,15],TEST_ANGLES=[Math.PI/6,Math.PI/3];
const CAL=Array.from({length:16},(_,i)=>({node:[2,6,10,14][i%4],angle:i%2===0?0:Math.PI/2,w:[.65,1.25,2.15,2.9][Math.floor(i/4)]}));
const N=60;
function cfg(seed,kind,state){let m=mesh(seed),a=pattern(m,kind,0),b=pattern(m,kind,1),A=stiffness(m,a),Braw=stiffness(m,b),raw=delta(A,Braw),alpha=kind==="uniform"?0:0.15/raw;
 if(alpha>1+1e-12)throw Error("cannot match stiffness perturbation "+kind);
 let B=state===0?A:stiffness(m,a.map((x,i)=>x+alpha*(b[i]-x)));return {K:B,E:jacobi(B),alpha,raw,actual:delta(A,B)}}
function covariance(){return mat(N)}
function addSnap(C,R){let d=dot(R.re,R.re)+dot(R.im,R.im);if(!(d>1e-15))throw Error("zero response");for(let i=0;i<N;i++)for(let j=0;j<N;j++)C[i][j]+=(R.re[i]*R.re[j]+R.im[i]*R.im[j])/d}
function pca(C,limit=N) {let E=jacobi(C),max=E.e[N-1];return E.Q.map((q,i)=>({q,e:E.e[i]})).reverse().filter(x=>x.e>Math.max(1e-10,1e-10*max)).slice(0,limit).map(x=>x.q)}
const map=Array.from({length:20},(_,i)=>i<16?Math.floor(i/4)*4+3-i%4:16+((i-16)^1));
function reflect(v){let w=Array(N).fill(0);for(let i=0;i<20;i++)for(let j=0;j<3;j++)w[3*map[i]+j]=v[3*i+j]*(j===1?1:-1);return w}
function orthFill(first,prior,r){let U=[];for(let v0 of [...first,...prior]){if(U.length>=r)break;let v=v0.slice();for(let rep=0;rep<2;rep++)for(let u of U){let a=dot(u,v);for(let i=0;i<N;i++)v[i]-=a*u[i]}let z=norm(v);if(z>1e-8)U.push(v.map(x=>x/z));}return U}
function projFloor(R,U){let e=norm(R.re)**2+norm(R.im)**2,p=0;for(let u of U)p+=dot(u,R.re)**2+dot(u,R.im)**2;return Math.sqrt(Math.max(0,1-p/e))}
function k90Basis(R,U){let ee=U.map(u=>dot(u,R.re)**2+dot(u,R.im)**2).sort((a,b)=>b-a),den=ee.reduce((s,x)=>s+x,0);let acc=0,k=0;if(den<=1e-15)return null;for(let z of ee){acc+=z/den;k++;if(acc>=.9)break}return k}
function stat(a){return {median:qtile(a,.5),p90:qtile(a,.9),mean:a.reduce((s,x)=>s+x,0)/a.length,n:a.length}}
function runPilot(){
let C=covariance(),CR=covariance(),CL=[covariance(),covariance()],sources=0;
for(let seed of SRC_SEEDS)for(let kind of SRC_KINDS){let {E}=cfg(seed,kind,0);for(let node of SRC_NODES)for(let angle of [0,Math.PI/2])for(let w of SRC_FREQ){let R=response(E,force(N,node,angle),w);addSnap(C,R);let RR={re:reflect(R.re),im:reflect(R.im)};addSnap(CR,RR);addSnap(CL[Math.floor(node/8)],RR);sources++}}
let source=pca(C),mir=pca(CR),locals=CL.map(x=>pca(x));
let canonical=cfg(17,"uniform",0).E,importance=Array(N).fill(0);
for(let node of SRC_NODES)for(let angle of [0,Math.PI/2])for(let w of SRC_FREQ){let R=response(canonical,force(N,node,angle),w),den=R.energies.reduce((s,x)=>s+x,0);R.energies.forEach((x,i)=>importance[i]+=x/den)}
let fixed=Array.from({length:N},(_,i)=>i).sort((a,b)=>importance[b]-importance[a]).map(i=>canonical.Q[i]);
let checks={maxDynamicResidual:0,maxOrthogonality:0,maxMatchedDeltaError:0,minEigen:Infinity,maxProjectionViolation:0,fullBasisControl:0},cases=[],sampleRows=[];
for(let seed of TGT_SEEDS)for(let kind of TGT_KINDS)for(let state of [0,1]){
 let {K,E,actual}=cfg(seed,kind,state);checks.minEigen=Math.min(checks.minEigen,E.e[0]);if(state===1)checks.maxMatchedDeltaError=Math.max(checks.maxMatchedDeltaError,Math.abs(actual-.15));
 let targets=[];for(let node of TEST_NODES)for(let angle of TEST_ANGLES)for(let w of TEST_FREQ){let f=force(N,node,angle),R=response(E,f,w),rr=K.map((row,i)=>dot(row,R.re)-w*w*R.re[i]-damping*w*R.im[i]-f[i]),ri=K.map((row,i)=>dot(row,R.im)-w*w*R.im[i]+damping*w*R.re[i]);checks.maxDynamicResidual=Math.max(checks.maxDynamicResidual,Math.hypot(norm(rr),norm(ri)));targets.push({node,angle,w,f,R,physical:stats(R.energies,E)})}
 let z=targets[0];checks.fullBasisControl=Math.max(checks.fullBasisControl,rel(z.R,response(ritz(K,E.Q),z.f,z.w)));
 let snaps=CAL.map(c=>response(E,force(N,c.node,c.angle),c.w));let row={seed,kind,state,delta:actual,testN:targets.length,physicalK90:stat(targets.map(t=>t.physical.k90)),dominantGroupCount:new Set(targets.map(t=>t.physical.dominant)).size,comparisons:[]};
 for(let rank of RANKS)for(let m of BUDGETS){let CT=covariance();for(let s of snaps.slice(0,m))addSnap(CT,s);let active=pca(CT,rank),methods=[
 {name:"target_physics",pri:[E.Q]},
 {name:"fixed_source_eigen",pri:[fixed]},
 {name:"source_POD",pri:[source]},
 {name:"reflected_source_POD",pri:[mir]},
 {name:"reflected_local_POD",pri:locals},
 ];if(m>0)methods.push({name:"target_snapshots_only",pri:[[]]});
 for(let method of methods){let bases=method.pri.map(p=>orthFill(active,p,rank)),Es=bases.map(U=>U.length?ritz(K,U):null);
 if(method.name!=="target_snapshots_only"&&bases.some(U=>U.length!==rank))throw Error("rank short "+method.name);
 for(let U of bases)for(let i=0;i<U.length;i++)for(let j=0;j<U.length;j++)checks.maxOrthogonality=Math.max(checks.maxOrthogonality,Math.abs(dot(U[i],U[j])-(i===j?1:0)));
 let errors=[],floors=[],ks=[];
 for(let t of targets){let p=bases.length===2?Math.floor(t.node/8):0,U=bases[p];let R2=response(Es[p],t.f,t.w),error=rel(t.R,R2),floor=projFloor(t.R,U);checks.maxProjectionViolation=Math.max(checks.maxProjectionViolation,floor-error);errors.push(error);floors.push(floor);ks.push(k90Basis(t.R,U));sampleRows.push({seed,kind,state,rank,m,method:method.name,actualRank:U.length,node:t.node,angle:t.angle,w:t.w,error,floor,basisK90:ks.at(-1),physicalK90:t.physical.k90})}
 row.comparisons.push({rank,m,method:method.name,actualRank:bases[0].length,basisCount:bases.length,errors:stat(errors),projectionFloor:stat(floors),basisK90:stat(ks.filter(x=>x!==null))})
 }
 }
 cases.push(row)
}
let summary=[];
for(let state of [0,1])for(let selection of ["all","hybrid_only"])for(let rank of RANKS)for(let m of BUDGETS)for(let method of ["target_physics","fixed_source_eigen","source_POD","reflected_source_POD","reflected_local_POD","target_snapshots_only"]){let pool=cases.filter(c=>c.state===state&&(selection==="all"||c.kind==="hybrid")),rs=pool.map(c=>c.comparisons.find(x=>x.rank===rank&&x.m===m&&x.method===method)).filter(Boolean);if(!rs.length)continue;let base=pool.map(c=>c.comparisons.find(x=>x.rank===rank&&x.m===m&&x.method==="target_physics"));let gains=rs.map((r,i)=>base[i].errors.median-r.errors.median);
 summary.push({state,selection,rank,m,method,actualRank:rs[0].actualRank,basisCount:rs[0].basisCount,caseN:rs.length,caseMedianError:stat(rs.map(r=>r.errors.median)),caseP90Error:stat(rs.map(r=>r.errors.p90)),projectionFloor:stat(rs.map(r=>r.projectionFloor.median)),basisK90:stat(rs.map(r=>r.basisK90.median)),pairedGainVsTargetPhysics:stat(gains),positiveGainCases:gains.filter(x=>x>1e-10).length,negativeGainCases:gains.filter(x=>x< -1e-10).length})
}
return {design:{sourceSeeds:SRC_SEEDS,sourceKinds:SRC_KINDS,sourceState:0,sourceNodes:SRC_NODES,sourceAngles:[0,Math.PI/2],sourceFreq:SRC_FREQ,sourceResponseCount:sources,targetSeeds:TGT_SEEDS,targetKinds:TGT_KINDS,targetStates:[0,1],testNodes:TEST_NODES,testAngles:TEST_ANGLES,testFreq:TEST_FREQ,calibrationSlots:CAL,ranks:RANKS,budgets:BUDGETS,methodNotes:"All methods use exact target K for reduced projection. Matched rank achieved by target-only low eigenvectors or frozen source priors after target snapshot POD directions. target_snapshots_only may have smaller rank. Reflected local uses 2 dictionaries conditioned on node row. Source state B and hybrid family held out. Reflection x maps logical nodes, ux and rotation sign flipped; no fitted target transform."},checks,sourceRanks:{source:source.length,reflected:mir.length,local:locals.map(x=>x.length)},cases,summary,sampleRows};
}

function analyticControl(){let out=[];for(let seed of TGT_SEEDS)for(let kind of TGT_KINDS)for(let state of [0,1]){let {E}=cfg(seed,kind,state),prior=[Array(N).fill(0),Array(N).fill(0)];
for(let node of TEST_NODES)for(let a of [0,Math.PI/2])for(let w of SRC_FREQ){let f=force(N,node,a),v=E.Q.map((q,k)=>dot(q,f)**2/((E.e[k]-w*w)**2+(damping*w)**2)),den=v.reduce((s,x)=>s+x,0);v.forEach((z,k)=>prior[Math.floor(node/8)][k]+=z/den);}
let order=prior.map(x=>Array.from({length:N},(_,i)=>i).sort((a,b)=>x[b]-x[a]));
for(let rank of RANKS){let errors=[],oracle=[];for(let node of TEST_NODES)for(let angle of TEST_ANGLES)for(let w of TEST_FREQ){let f=force(N,node,angle),ener=E.Q.map((q,k)=>dot(q,f)**2/((E.e[k]-w*w)**2+(damping*w)**2)),den=ener.reduce((s,x)=>s+x,0),ix=order[Math.floor(node/8)].slice(0,rank),cap=ix.reduce((s,k)=>s+ener[k],0),opt=ener.slice().sort((a,b)=>b-a).slice(0,rank).reduce((s,x)=>s+x,0);errors.push(Math.sqrt(Math.max(0,1-cap/den)));oracle.push(Math.sqrt(Math.max(0,1-opt/den)));}out.push({seed,kind,state,rank,analyticLocal2:stat(errors),adaptiveOracle:stat(oracle)})}}
let summary=[];for(let state of [0,1])for(let rank of RANKS)for(let selection of ["all","hybrid_only"]){let cases=out.filter(x=>x.state===state&&x.rank===rank&&(selection==="all"||x.kind==="hybrid"));summary.push({state,rank,selection,caseN:cases.length,analyticLocalMedian:stat(cases.map(x=>x.analyticLocal2.median)),analyticLocalP90:stat(cases.map(x=>x.analyticLocal2.p90)),adaptiveOracleMedian:stat(cases.map(x=>x.adaptiveOracle.median)),adaptiveOracleP90:stat(cases.map(x=>x.adaptiveOracle.p90))})};return {cases:out,summary,description:"Target analytic local comparator uses full target eigendecomposition and known test-port locations grouped by row-half. Ranks modes using source frequency grid and cardinal force directions; no target response labels or test interleaved frequencies/angles used to fit. Exact test errors for these mode sets use omitted response energy. Adaptive oracle ranks target modes separately for each test query (full eigendecomposition, known force/frequency); diagnostic only, not a frozen compressed basis."}}

function addComparators(d){
 let extra=[];for(let state of [0,1])for(let rank of RANKS)for(let sel of ["all","hybrid_only"])for(let m of BUDGETS)for(let method of ["reflected_local_POD","reflected_source_POD","source_POD"]){let cases=d.cases.filter(x=>x.state===state&&(sel==="all"||x.kind==="hybrid")),gains=cases.map(c=>c.comparisons.find(z=>z.rank===rank&&z.m===0&&z.method==="target_physics").errors.median-c.comparisons.find(z=>z.rank===rank&&z.m===m&&z.method===method).errors.median).sort((a,b)=>a-b);extra.push({state,rank,sel,m,method,median:gains[Math.floor((gains.length-1)*.5)],positive:gains.filter(x=>x>1e-10).length,negative:gains.filter(x=>x< -1e-10).length})}d.vsFrozen=extra;
 d.analytic=analyticControl();let a=[];for(let state of [0,1])for(let rank of RANKS)for(let sel of ["all","hybrid_only"])for(let m of BUDGETS){let cases=d.cases.filter(c=>c.state===state&&(sel==="all"||c.kind==="hybrid")),g=cases.map(c=>d.analytic.cases.find(z=>z.seed===c.seed&&z.kind===c.kind&&z.state===state&&z.rank===rank).analyticLocal2.median-c.comparisons.find(z=>z.rank===rank&&z.m===m&&z.method==="reflected_local_POD").errors.median).sort((a,b)=>a-b);a.push({state,rank,selection:sel,m,medianPairedGain:g[Math.floor((g.length-1)*.5)],positive:g.filter(x=>x>1e-10).length,negative:g.filter(x=>x< -1e-10).length})}d.vsAnalytic=a;
 d.sourceSolver={"path":"docs/beam-lattice-solver.cjs","gitBlobSha":"1ad0debe99c3d5d66979db37d736215ce95a610e","repoBase":"d5eaa0b1a1ced7251bbdf380724ec1073094c3b1"};
 d.sampleRowsCount=d.sampleRows.length;
 d.quantileConvention="Lower order statistic floor((n-1)*p). First aggregate 96 correlated queries then case summaries. Nine cases share three seed blocks.";
 d.execution="JavaScript numerical execution; no rented GPU or timing claim.";
 return d;
}
const result=addComparators(runPilot());
if(typeof process!=="undefined"&&!process.argv.includes("--full"))delete result.sampleRows;
console.log(JSON.stringify(result));
