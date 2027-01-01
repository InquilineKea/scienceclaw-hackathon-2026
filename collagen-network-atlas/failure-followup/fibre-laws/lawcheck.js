// Independent check: the site's own JavaScript with only axial(), the strain definition and damage() replaced. usage: lawcheck.js law
const fs=require('fs'),R=__dirname+'/../../';const law=process.argv[2];let s=fs.readFileSync(R+'model.js','utf8');
const rep=(a,b)=>{if(s.split(a).length!==2)throw Error('pattern '+a);s=s.replace(a,()=>b)};
const L={hooke:`return{f:e,w:e*e/2};`,
 wlc:`if(e>=0){const k=.016,x=e/.3;if(e<=.285)return{f:k*(1/(4*(1-x)**2)-.25+x),w:.3*k*(1/(4*(1-x))-.25-x/4+x*x/2)};}`,
 real:`if(e>.04){let q=e-.04,f=.0032,w=.000064;for(const [d,m]of [[.07,1],[.08,.3],[9,1.23]]){const u=Math.min(q,d);w+=f*u+m*u*u/2;f+=m*u;q-=u;if(q<=0)break;}return{f,w};}`,energy:'',ropes:`if(e<0){const u=-e;if(u<=.025)return{f:-.008*u,w:.004*u*u};const z=Math.max(0,u-.6);return{f:-.008*(.025+.08*(u-.025))-20*z**3,w:.008*(.0003125+.025*(u-.025)+.04*(u-.025)**2)+5*z**4};}`};
rep("const toe=.08,c=p.crimp;",L[law]+"const toe=.08,c=p.crimp;");
rep("strain=L/e.L-1,a=axial(strain,net.p);","strain=L/e.L-1,rl=s.rl?s.rl[k]:1,a=axial(L/(e.L*rl)-1,net.p);");
rep("let f=(s.alive[k]?a.f:0)*e.A+","let f=(+s.alive[k])*a.f*e.A+");rep("w=((s.alive[k]?a.w:0)+","w=((+s.alive[k])*a.w*rl+");
rep("const t=h.K*d;U+=.5*h.K*d*d;","const hk=h.K*Math.min(+s.alive[h.ei],+s.alive[h.ek]),t=hk*d;U+=.5*hk*d*d;");
if(law==='real')rep("if(s.alive[k]&&e.strains[k]>edge.threshold){s.alive[k]=false;changed=true;}",
 `s.rl=s.rl||net.edges.map(()=>1);const x=e.strains[k];if(s.alive[k]>0){if(s.rl[k]===1&&x>.1*edge.threshold/.24){s.rl[k]=1.08;changed=true;}const n=1-[.7,.9,1.1,1.3].filter(q=>x>q*edge.threshold).length/4;if(n<s.alive[k]){s.alive[k]=n;changed=true;}}`);
if(law==='energy')rep("if(s.alive[k]&&e.strains[k]>edge.threshold){",`const Lm=net.edges.reduce((a,b)=>a+b.L,0)/net.edges.length;if(s.alive[k]&&e.strains[k]>0&&axial(e.strains[k],net.p).w*edge.L>axial(edge.threshold,net.p).w*Lm){`);
fs.mkdirSync('js_'+law,{recursive:true});fs.writeFileSync(`js_${law}/model.js`,s);let d=fs.readFileSync(R+'directional.js','utf8').replace("(s.alive[k]?0:e.A*e.L)","(1-s.alive[k])*e.A*e.L").replace("avalanche<=net.edges.length+1","avalanche<=6*net.edges.length+1");fs.writeFileSync(`js_${law}/directional.js`,d);
const A=require(`./js_${law}/directional.js`);const lines=fs.readFileSync('s10.txt','utf8').split('\n');let p=0;const o=[],T=law==='hooke'||1;
for(let c=0;c<4;c++){const h=lines[p++].split(' '),N=+h[5],E=+h[6],H=+h[7],g=(m)=>Array.from({length:m},()=>lines[p++].split(' ').map(Number));const X=g(N).flat(),edges=g(E).map(a=>({i:a[0],j:a[1],L:a[2],A:a[3],threshold:law==='real'?.24*(1+.4*(a[4]/.24-1)/.18):a[4],sac:false})),hinges=g(H).map(a=>({i:a[0],j:a[1],k:a[2],ei:a[3],ek:a[4],angle:a[5],K:a[6]}));
 const net={id:h[1],N,X,edges,hinges,p:{phi:.06,crimp:.04,compression:.08,collapse:20,elastin:0,bend:20}};for(const a of [0,45,90]){const m=A.simulate(net,a,{frames:false,tol:2e-9*5/9,maxIter:8640}).metrics;o.push([h[1],a,m.work,m.stiffness,+m.censored])}}
fs.writeFileSync(`js_${law}.json`,JSON.stringify(o));
