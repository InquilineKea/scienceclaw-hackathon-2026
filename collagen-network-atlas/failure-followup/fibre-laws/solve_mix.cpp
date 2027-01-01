// solve.cpp with the fibre and rupture law swappable. LAW is one global struct set from the command line by name.
// usage: solve_law LAWNAME nets.txt out.csv threads steps tolFactor angles
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <cstring>
#include <vector>
#include <string>
#include <thread>
#include <mutex>
#include <atomic>
#include <algorithm>
#include <set>
#include <fstream>
#include <sstream>
#include <iostream>
using namespace std; typedef vector<double> V;
struct E{int i,j;double L,A,th;}; struct H{int i,j,k,ei,ek;double a,K;};
struct Net{string id,fam;int seed,n,N;double phi,crimp,comp,coll;V X;vector<E> e;vector<H> h;};
struct Law{int type=0;double toe=.08,ct=.08,cb=.025,cs=.08,T=.24,sp=.18,bend=1;bool energyCrit=false,bundle=false,plastic=false,seq=false,toeVar=false;double lm=.10,r2=1.08;}LW;
struct Ax{double f,w;};
static inline double wlcF(double e){double x=e/.30,c=LW.toe*.30/1.5;return c*(.25/((1-x)*(1-x))-.25+x);}
static inline Ax axial(double e,double t,double ct){const double c=.04;
 if(e<0){double u=-e,z=max(0.,u-.6);if(u<=LW.cb)return{ct*e,.5*ct*e*e};return{-ct*(LW.cb+LW.cs*(u-LW.cb))-20*z*z*z,ct*(.5*LW.cb*LW.cb+LW.cb*(u-LW.cb)+.5*LW.cs*(u-LW.cb)*(u-LW.cb))+5*z*z*z*z};}
 if(LW.type==1)return{t*e,.5*t*e*e};
 if(LW.type==4){double E=min(e,.285),x=E/.30,k=t*.30/1.5,f=k*(.25/((1-x)*(1-x))-.25+x),w=k*.30*(.25/(1-x)-.25-.25*x+.5*x*x);if(e>E){double g=k/.30*(.5/((1-x)*(1-x)*(1-x))+1),d=e-E;w+=f*d+.5*g*d*d;f+=g*d;}return{f,w};}
 if(e<=c)return{t*e,.5*t*e*e};double q=e-c,f0=t*c,w0=.5*t*c*c;
 if(LW.type==0)return{f0+q+4*q*q*q,w0+f0*q+.5*q*q+q*q*q*q};
 if(LW.type==2)return{f0+q,w0+f0*q+.5*q*q};
 // three phase: slope 1 for 7% strain, 0.3 to 15%, then 1.23
 const double b[3]={.07,.08,1e9},m[3]={1,.3,1.23};double f=f0,w=w0;for(int k=0;k<3&&q>0;k++){double d=min(q,b[k]);w+=f*d+.5*m[k]*d*d;f+=m[k]*d;q-=d;}return{f,w};}
struct St{vector<double> m,rl;double t,ct,bm;};
static double energy(const Net&n,const V&x,const St&S,V&g,V*strain=nullptr){
 fill(g.begin(),g.end(),0.);double U=0;
 for(size_t k=0;k<n.e.size();k++){const E&e=n.e[k];if(S.m[k]==0&&!strain)continue;double dx=x[2*e.j]-x[2*e.i],dy=x[2*e.j+1]-x[2*e.i+1],L=max(1e-10,sqrt(dx*dx+dy*dy)),s=L/(e.L*S.rl[k])-1;
  if(strain)(*strain)[k]=L/e.L-1;if(S.m[k]==0)continue;Ax a=axial(s,S.t,S.ct);double f=a.f*e.A*S.m[k];U+=a.w*e.A*e.L*S.rl[k]*S.m[k];double fx=f*dx/L,fy=f*dy/L;g[2*e.i]-=fx;g[2*e.i+1]-=fy;g[2*e.j]+=fx;g[2*e.j+1]+=fy;}
 for(const H&h:n.h){double hm=min(S.m[h.ei],S.m[h.ek])*S.bm;if(hm==0)continue;double ux=x[2*h.i]-x[2*h.j],uy=x[2*h.i+1]-x[2*h.j+1],vx=x[2*h.k]-x[2*h.j],vy=x[2*h.k+1]-x[2*h.j+1],u2=max(1e-12,ux*ux+uy*uy),v2=max(1e-12,vx*vx+vy*vy);
  double d=atan2(ux*vy-uy*vx,ux*vx+uy*vy)-h.a;if(d>M_PI)d-=2*M_PI;else if(d<-M_PI)d+=2*M_PI;
  double t=h.K*hm*d;U+=.5*h.K*hm*d*d;double a0=t*uy/u2,a1=-t*ux/u2,k0=-t*vy/v2,k1=t*vx/v2;
  g[2*h.i]+=a0;g[2*h.i+1]+=a1;g[2*h.k]+=k0;g[2*h.k+1]+=k1;g[2*h.j]-=a0+k0;g[2*h.j+1]-=a1+k1;}
 return U;}
struct Res{double residual;int it;bool ok;};
static double dt(const V&a,const V&b){double s=0;for(size_t i=0;i<a.size();i++)s+=a[i]*b[i];return s;}
struct Work{V g,ng,nx,gf,ngf,d,ss,yy;vector<V> S,Y;V rho;long evals=0;};
static Res relax(const Net&n,V&x,const St&S,const vector<int>&ids,double tol,int maxIter,Work&w){
 size_t m=ids.size();w.g.resize(x.size());w.ng.resize(x.size());w.gf.resize(m);w.ngf.resize(m);w.d.resize(m);w.ss.resize(m);w.yy.resize(m);w.S.clear();w.Y.clear();w.rho.clear();
 double U=energy(n,x,S,w.g);w.evals++;for(size_t i=0;i<m;i++)w.gf[i]=w.g[ids[i]];int it=0;V alpha(16);
 auto mx=[&](const V&v){double r=0;for(double a:v)r=max(r,fabs(a));return r;};
 for(;it<maxIter;it++){if(mx(w.gf)<tol)break;w.d=w.gf;int K=w.S.size();
  for(int k=K-1;k>=0;k--){alpha[k]=dt(w.S[k],w.d)*w.rho[k];for(size_t i=0;i<m;i++)w.d[i]-=alpha[k]*w.Y[k][i];}
  double sc=K?dt(w.S[K-1],w.Y[K-1])/dt(w.Y[K-1],w.Y[K-1]):1;for(double&v:w.d)v*=sc;
  for(int k=0;k<K;k++){double be=dt(w.Y[k],w.d)*w.rho[k];for(size_t i=0;i<m;i++)w.d[i]+=w.S[k][i]*(alpha[k]-be);}
  for(double&v:w.d)v=-v;if(dt(w.d,w.gf)>=0){for(size_t i=0;i<m;i++)w.d[i]=-w.gf[i];w.S.clear();w.Y.clear();w.rho.clear();}
  double md=mx(w.d);if(md>.04)for(double&v:w.d)v=v*.04/md;
  double slope=dt(w.gf,w.d),step=1,nU=0;
  for(int ls=0;ls<30;ls++){w.nx=x;for(size_t k=0;k<m;k++)w.nx[ids[k]]+=step*w.d[k];nU=energy(n,w.nx,S,w.ng);w.evals++;if(isfinite(nU)&&nU<=U+1e-4*step*slope)break;step*=.5;}
  if(step<1e-9)break;
  double sy=0;for(size_t i=0;i<m;i++){w.ngf[i]=w.ng[ids[i]];w.ss[i]=step*w.d[i];w.yy[i]=w.ngf[i]-w.gf[i];sy+=w.ss[i]*w.yy[i];}
  if(sy>1e-18){w.S.push_back(w.ss);w.Y.push_back(w.yy);w.rho.push_back(1/sy);if(w.S.size()>9){w.S.erase(w.S.begin());w.Y.erase(w.Y.begin());w.rho.erase(w.rho.begin());}}
  x.swap(w.nx);U=nU;w.gf.swap(w.ngf);}
 double r=mx(w.gf);return{r,it,r<tol};}
static double QB[4]={.7,.9,1.1,1.3};
static bool setLaw(const string&l){
 if(l=="base");else if(l=="early")LW.T=.12;else if(l=="late")LW.T=.40;else if(l=="broad")LW.sp=.60;else if(l=="vbroad")LW.sp=.95;else if(l=="nospread")LW.sp=0;
 else if(l=="energy")LW.energyCrit=true;else if(l=="bundle")LW.bundle=true;else if(l=="plastic")LW.plastic=true;else if(l=="oneatatime")LW.seq=true;
 else if(l=="linear")LW.type=2;else if(l=="threephase")LW.type=3;else if(l=="wlc")LW.type=4;else if(l=="nobuckle")LW.cs=1;
 else if(l=="hooke"){LW.type=1;LW.toe=LW.ct=1;LW.cs=1;}else if(l=="hookebuckle"){LW.type=1;LW.toe=1;LW.ct=1;}
 else if(l=="bend10")LW.bend=10;else if(l=="bend01")LW.bend=.1;else if(l=="bend100")LW.bend=100;else if(l=="weld");else if(l=="ropes")LW.ct=.008;
 else if(l=="toevar")LW.toeVar=true;
 else if(l=="real"){LW.type=3;LW.sp=.40;LW.plastic=true;LW.bundle=true;}else if(l=="burla"){LW.type=1;LW.toe=LW.ct=1;LW.cs=1;LW.T=.20;LW.sp=0;LW.bend=.1*12.5;LW.seq=true;}
 else if(l.rfind("mix_",0)==0){LW.type=l.find('3')!=string::npos?3:0;LW.bundle=l.find('b')!=string::npos;LW.plastic=l.find('p')!=string::npos;if(l.find('s')!=string::npos)LW.sp=.40;if(l.find('S')!=string::npos)LW.sp=.95;if(l.find('B')!=string::npos){LW.bundle=true;QB[0]=.4;QB[1]=.8;QB[2]=1.2;QB[3]=1.6;}}
 else return false;return true;}
int main(int c,char**v){if(!setLaw(v[1])){fprintf(stderr,"unknown law\n");return 1;}v++;c--;
 string in=v[1],out=v[2];int T=atoi(v[3]),steps=atoi(v[4]);double tf=atof(v[5]);vector<double> ang;{stringstream s(v[6]);string t;while(getline(s,t,','))ang.push_back(atof(t.c_str()));}
 double stopD=.2,drop=.5;string cf="";
 vector<Net> nets;{ifstream f(in);string w;while(f>>w){Net n;int ne,nh;f>>n.id>>n.fam>>n.seed>>n.n>>n.N>>ne>>nh>>n.phi>>n.crimp>>n.comp>>n.coll;n.X.resize(2*n.N);for(double&a:n.X)f>>a;n.e.resize(ne);for(E&e:n.e)f>>e.i>>e.j>>e.L>>e.A>>e.th;n.h.resize(nh);for(H&h:n.h)f>>h.i>>h.j>>h.k>>h.ei>>h.ek>>h.a>>h.K;for(E&e:n.e)e.th=LW.T*(1+LW.sp*(e.th/.24-1)/.18);nets.push_back(n);}}
 set<string> done;{ifstream f(out);string l;while(getline(f,l)){size_t p=l.find(','),q=l.find(',',p+1);if(p!=string::npos)done.insert(l.substr(0,q));}}
 FILE*fo=fopen(out.c_str(),"a");if(done.empty())fprintf(fo,"id,angle,family,seed,n,stiffness,stiffnessValid,work,valid,censored,criterion,failureStrain,finalDamage,strength,peakStrain,maxResidual,evals,work10,work20,toeFactor\n");
 FILE*fc=cf.empty()?nullptr:fopen(cf.c_str(),"a");
 if(getenv("GRADTEST")){const Net&n=nets[0];St S;S.m.assign(n.e.size(),1);S.rl.assign(n.e.size(),1);for(size_t k=0;k<n.e.size();k+=7){S.m[k]=.5;S.rl[k]=LW.plastic?LW.r2:1;}S.t=LW.toe;S.ct=LW.ct;S.bm=LW.bend;double worst=0,mg=0;for(double amp:{.02,.15,.3}){V x=n.X;unsigned r=7;for(size_t i=0;i<x.size();i++){r=r*1103515245u+12345u;x[i]=x[i]*(1+amp)+amp*.3/(n.n-1)*((r>>16)%1000/500.-1);}V g(x.size()),t(x.size());energy(n,x,S,g);for(size_t i=0;i<x.size();i++){double h=1e-7,o=x[i];x[i]=o+h;double a=energy(n,x,S,t);x[i]=o-h;double b=energy(n,x,S,t);x[i]=o;worst=max(worst,fabs((a-b)/(2*h)-g[i]));mg=max(mg,fabs(g[i]));}}printf("%s force vs energy slope: worst %.1e of max force %.1e\n",v[0],worst,mg);return 0;}
 vector<pair<int,double>> jobs;for(size_t i=0;i<nets.size();i++)for(double a:ang){char b[300];snprintf(b,300,"%s,%g",nets[i].id.c_str(),a);if(!done.count(b))jobs.push_back({(int)i,a});}
 atomic<size_t> nx(0);mutex mu;vector<thread> th;
 for(int t=0;t<T;t++)th.emplace_back([&]{Work w;for(;;){size_t J=nx++;if(J>=jobs.size())break;const Net&n=nets[jobs[J].first];double A=jobs[J].second,ar=fmod(fmod(A,180)+180,180)*M_PI/180,nn[2]={cos(ar),sin(ar)};
  double tol=2e-9*tf*5/(n.n-1);int mi=4800*(n.n-1)/5;w.evals=0;
  vector<int> fr;vector<pair<int,double>> der;for(int i=0;i<n.N;i++){double X=n.X[2*i],Y=n.X[2*i+1];if(X!=0&&X!=1&&Y!=0&&Y!=1){fr.push_back(2*i);fr.push_back(2*i+1);}else{double pr=nn[0]*(X-.5)+nn[1]*(Y-.5);der.push_back({2*i,nn[0]*pr});der.push_back({2*i+1,nn[1]*pr});}}
  V q={0,.002};for(int i=0;i<steps;i++){double z=.85*(i+1)/steps;if(z>.002)q.push_back(z);}
  double tf2=1;if(LW.toeVar){unsigned long h=1469598103934665603ul;for(char ch:n.id){h^=(unsigned char)ch;h*=1099511628211ul;}h^=h>>33;h*=0xff51afd7ed558ccdul;h^=h>>33;tf2=pow(4.,2*((h>>11)/9007199254740992.)-1);}double Lm=0;for(auto&e:n.e)Lm+=e.L/n.e.size();
  St S;S.m.assign(n.e.size(),1);S.rl.assign(n.e.size(),1);S.t=LW.toe*tf2;S.ct=LW.ct*tf2;S.bm=LW.bend*tf2;vector<char> lv(n.e.size(),0);V x=n.X,g(x.size()),st(n.e.size());double work=0,peak=0,pkq=0,pq=0,pf=0,stiff=0,mr=0,dmg=0,fs=-1,w10=-1,w20=-1;bool sv=false,inv=false;const char*crit="strain cap reached";bool stopped=false;string cur;
  for(double Q:q){for(auto&d:der)x[d.first]=n.X[d.first]+Q*d.second;Res r;
   for(size_t av=0;av<=6*n.e.size()+1;av++){r=relax(n,x,S,fr,tol,mi,w);if(!r.ok)r=relax(n,x,S,fr,tol,2*mi,w);if(!r.ok)break;energy(n,x,S,g,&st);bool ch=false;int wk=-1;double wr=1;
    for(size_t k=0;k<S.m.size();k++){if(S.m[k]==0)continue;double th=n.e[k].th,s=st[k];
     if(LW.plastic&&S.rl[k]==1&&s>LW.lm*(th/LW.T)){S.rl[k]=LW.r2;ch=true;}
     if(LW.energyCrit){if(s>0&&axial(s,S.t,S.ct).w*n.e[k].L>axial(th,S.t,S.ct).w*Lm){S.m[k]=0;ch=true;}}
     else if(LW.bundle){const double*q=QB;int l0=lv[k];while(lv[k]<4&&s>q[(int)lv[k]]*th)lv[k]++;if(lv[k]!=l0){S.m[k]=1-.25*lv[k];ch=true;}}
     else if(LW.seq){if(s/th>wr){wr=s/th;wk=k;}}
     else if(s>th){S.m[k]=0;ch=true;}}
    if(wk>=0){S.m[wk]=0;ch=true;}if(!ch)break;}
   mr=max(mr,r.residual);energy(n,x,S,g,&st);double F=0;for(auto&d:der)F+=g[d.first]*d.second;work+=(F+pf)*.5*(Q-pq);if(F>peak){peak=F;pkq=Q;}
   dmg=0;for(size_t k=0;k<S.m.size();k++)dmg+=(1-S.m[k])*n.e[k].A*n.e[k].L;dmg/=n.phi;
   if(fc){char b[80];snprintf(b,80,"%.5g:%.6g:%.4g ",Q,F,dmg);cur+=b;}
   if(Q==.002){stiff=F/.002;sv=r.ok&&dmg==0;}
   if(!r.ok){crit="unconverged";inv=true;break;}
   if(w10<0&&dmg>=.10)w10=work; if(w20<0&&dmg>=.20)w20=work;
   if(dmg>=stopD){crit="damage";stopped=true;fs=Q;break;} if(peak>1e-5&&Q>.08&&F<drop*peak){crit="drop";stopped=true;fs=Q;break;}
   pq=Q;pf=F;}
  lock_guard<mutex> lk(mu);fprintf(fo,"%s,%g,%s,%d,%d,%.12g,%d,%.12g,%d,%d,%s,%.8g,%.8g,%.10g,%.8g,%.3g,%ld,%.10g,%.10g,%.8g\n",n.id.c_str(),A,n.fam.c_str(),n.seed,n.n,stiff,sv,work,!inv,!inv&&!stopped,crit,fs,dmg,peak,pkq,mr,w.evals,w10,w20,tf2);fflush(fo);if(fc){fprintf(fc,"%s,%g,%s\n",n.id.c_str(),A,cur.c_str());fflush(fc);}
 }});for(auto&t:th)t.join();}
