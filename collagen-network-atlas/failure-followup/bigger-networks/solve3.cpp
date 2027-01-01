// Line-by-line C++ port of energy/relax/damage (model.js) and simulate (directional.js). Same algorithm, flat arrays.
// usage: solve nets.txt out.csv threads steps tolFactor angles(comma) [stopDamage=0.2] [relDrop=0.5] [curvesfile]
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
struct Ax{double f,w;};
static inline Ax axial(double e,const Net&p){const double toe=.08,c=p.crimp;
 if(e<0){const double b=.025,u=-e,soft=.08,t=p.comp;if(u<=b)return{t*e,.5*t*e*e};
  double z=max(0.,u-.6);return{-t*(b+soft*(u-b))-p.coll*z*z*z,t*(.5*b*b+b*(u-b)+.5*soft*(u-b)*(u-b))+p.coll*z*z*z*z/4};}
 if(e<=c)return{toe*e,.5*toe*e*e};double q=e-c;return{toe*c+q+4*q*q*q,.5*toe*c*c+toe*c*q+.5*q*q+q*q*q*q};}
static double energy(const Net&n,const V&x,const vector<char>&al,V&g,V*strain=nullptr){
 fill(g.begin(),g.end(),0.);double U=0;
 for(size_t k=0;k<n.e.size();k++){const E&e=n.e[k];if(!al[k]&&!strain)continue;double d[3],L=0;for(int c=0;c<3;c++){d[c]=x[3*e.j+c]-x[3*e.i+c];L+=d[c]*d[c];}L=max(1e-10,sqrt(L));double s=L/e.L-1;
  if(strain)(*strain)[k]=s;if(!al[k])continue;Ax a=axial(s,n);double f=a.f*e.A;U+=a.w*e.A*e.L;for(int c=0;c<3;c++){double q=f*d[c]/L;g[3*e.i+c]-=q;g[3*e.j+c]+=q;}}
 for(const H&h:n.h){if(!al[h.ei]||!al[h.ek])continue;double u[3],v[3],uu=0,vv=0,uv=0;for(int c=0;c<3;c++){u[c]=x[3*h.i+c]-x[3*h.j+c];v[c]=x[3*h.k+c]-x[3*h.j+c];uu+=u[c]*u[c];vv+=v[c]*v[c];uv+=u[c]*v[c];}
  double X0=u[1]*v[2]-u[2]*v[1],X1=u[2]*v[0]-u[0]*v[2],X2=u[0]*v[1]-u[1]*v[0],cr=max(1e-14,sqrt(X0*X0+X1*X1+X2*X2)),d=atan2(cr,uv)-h.a,t=h.K*d;U+=.5*h.K*d*d;
  for(int c=0;c<3;c++){double a=-t*(v[c]-uv/uu*u[c])/cr,b=-t*(u[c]-uv/vv*v[c])/cr;g[3*h.i+c]+=a;g[3*h.k+c]+=b;g[3*h.j+c]-=a+b;}}
 return U;}
struct Res{double residual;int it;bool ok;};
static double dt(const V&a,const V&b){double s=0;for(size_t i=0;i<a.size();i++)s+=a[i]*b[i];return s;}
struct Work{V g,ng,nx,gf,ngf,d,ss,yy;vector<V> S,Y;V rho;long evals=0;};
static Res relax(const Net&n,V&x,const vector<char>&al,const vector<int>&ids,double tol,int maxIter,Work&w){
 size_t m=ids.size();w.g.resize(x.size());w.ng.resize(x.size());w.gf.resize(m);w.ngf.resize(m);w.d.resize(m);w.ss.resize(m);w.yy.resize(m);w.S.clear();w.Y.clear();w.rho.clear();
 double U=energy(n,x,al,w.g);w.evals++;for(size_t i=0;i<m;i++)w.gf[i]=w.g[ids[i]];int it=0;V alpha(16);
 auto mx=[&](const V&v){double r=0;for(double a:v)r=max(r,fabs(a));return r;};
 for(;it<maxIter;it++){if(mx(w.gf)<tol)break;w.d=w.gf;int K=w.S.size();
  for(int k=K-1;k>=0;k--){alpha[k]=dt(w.S[k],w.d)*w.rho[k];for(size_t i=0;i<m;i++)w.d[i]-=alpha[k]*w.Y[k][i];}
  double sc=K?dt(w.S[K-1],w.Y[K-1])/dt(w.Y[K-1],w.Y[K-1]):1;for(double&v:w.d)v*=sc;
  for(int k=0;k<K;k++){double be=dt(w.Y[k],w.d)*w.rho[k];for(size_t i=0;i<m;i++)w.d[i]+=w.S[k][i]*(alpha[k]-be);}
  for(double&v:w.d)v=-v;if(dt(w.d,w.gf)>=0){for(size_t i=0;i<m;i++)w.d[i]=-w.gf[i];w.S.clear();w.Y.clear();w.rho.clear();}
  double md=mx(w.d);if(md>.04)for(double&v:w.d)v=v*.04/md;
  double slope=dt(w.gf,w.d),step=1,nU=0;
  for(int ls=0;ls<30;ls++){w.nx=x;for(size_t k=0;k<m;k++)w.nx[ids[k]]+=step*w.d[k];nU=energy(n,w.nx,al,w.ng);w.evals++;if(isfinite(nU)&&nU<=U+1e-4*step*slope)break;step*=.5;}
  if(step<1e-9)break;
  double sy=0;for(size_t i=0;i<m;i++){w.ngf[i]=w.ng[ids[i]];w.ss[i]=step*w.d[i];w.yy[i]=w.ngf[i]-w.gf[i];sy+=w.ss[i]*w.yy[i];}
  if(sy>1e-18){w.S.push_back(w.ss);w.Y.push_back(w.yy);w.rho.push_back(1/sy);if(w.S.size()>9){w.S.erase(w.S.begin());w.Y.erase(w.Y.begin());w.rho.erase(w.rho.begin());}}
  x.swap(w.nx);U=nU;w.gf.swap(w.ngf);}
 double r=mx(w.gf);return{r,it,r<tol};}
int main(int c,char**v){
 string in=v[1],out=v[2];int T=atoi(v[3]),steps=atoi(v[4]);double tf=atof(v[5]);vector<double> ang;{stringstream s(v[6]);string t;while(getline(s,t,','))ang.push_back(atof(t.c_str()));}
 double stopD=c>7?atof(v[7]):.2,drop=c>8?atof(v[8]):.5;string cf=c>9?v[9]:"";
 vector<Net> nets;{ifstream f(in);string w;while(f>>w){Net n;int ne,nh;f>>n.id>>n.fam>>n.seed>>n.n>>n.N>>ne>>nh>>n.phi>>n.crimp>>n.comp>>n.coll;n.X.resize(3*n.N);for(double&a:n.X)f>>a;n.e.resize(ne);for(E&e:n.e)f>>e.i>>e.j>>e.L>>e.A>>e.th;n.h.resize(nh);for(H&h:n.h)f>>h.i>>h.j>>h.k>>h.ei>>h.ek>>h.a>>h.K;nets.push_back(n);}}
 set<string> done;{ifstream f(out);string l;while(getline(f,l)){size_t p=l.find(','),q=l.find(',',p+1);if(p!=string::npos)done.insert(l.substr(0,q));}}
 FILE*fo=fopen(out.c_str(),"a");if(done.empty())fprintf(fo,"id,angle,family,seed,n,stiffness,stiffnessValid,work,valid,censored,criterion,failureStrain,finalDamage,strength,peakStrain,maxResidual,evals,work10,work20\n");
 FILE*fc=cf.empty()?nullptr:fopen(cf.c_str(),"a");
 vector<pair<int,double>> jobs;for(size_t i=0;i<nets.size();i++)for(double a:ang){char b[300];snprintf(b,300,"%s,%g",nets[i].id.c_str(),a);if(!done.count(b))jobs.push_back({(int)i,a});}
 atomic<size_t> nx(0);mutex mu;vector<thread> th;
 for(int t=0;t<T;t++)th.emplace_back([&]{Work w;for(;;){size_t J=nx++;if(J>=jobs.size())break;const Net&n=nets[jobs[J].first];double A=jobs[J].second;static const int D[13][3]={{1,0,0},{0,1,0},{0,0,1},{1,1,0},{1,-1,0},{1,0,1},{1,0,-1},{0,1,1},{0,1,-1},{1,1,1},{1,1,-1},{1,-1,1},{-1,1,1}};const int*z0=D[(int)A];double nr=sqrt(z0[0]*z0[0]+z0[1]*z0[1]+z0[2]*z0[2]),nn[3]={z0[0]/nr,z0[1]/nr,z0[2]/nr};
  double tol=2e-9*tf*5/(n.n-1);int mi=4800*(n.n-1)/5;w.evals=0;
  vector<int> fr;vector<pair<int,double>> der;for(int i=0;i<n.N;i++){bool b=false;double pr=0;for(int c=0;c<3;c++){double X=n.X[3*i+c];b|=X==0||X==1;pr+=nn[c]*(X-.5);}for(int c=0;c<3;c++){if(b)der.push_back({3*i+c,nn[c]*pr});else fr.push_back(3*i+c);}}
  V q={0,.002};for(int i=0;i<steps;i++){double z=.85*(i+1)/steps;if(z>.002)q.push_back(z);}
  vector<char> al(n.e.size(),1);V x=n.X,g(x.size()),st(n.e.size());double work=0,peak=0,pkq=0,pq=0,pf=0,stiff=0,mr=0,dmg=0,fs=-1,w10=-1,w20=-1;bool sv=false,inv=false;const char*crit="strain cap reached";bool stopped=false;string cur;
  for(double Q:q){for(auto&d:der)x[d.first]=n.X[d.first]+Q*d.second;Res r;
   for(size_t av=0;av<=n.e.size()+1;av++){r=relax(n,x,al,fr,tol,mi,w);if(!r.ok)r=relax(n,x,al,fr,tol,2*mi,w);if(!r.ok)break;energy(n,x,al,g,&st);bool ch=false;for(size_t k=0;k<al.size();k++)if(al[k]&&st[k]>n.e[k].th){al[k]=0;ch=true;}if(!ch)break;}
   mr=max(mr,r.residual);energy(n,x,al,g,&st);double F=0;for(auto&d:der)F+=g[d.first]*d.second;work+=(F+pf)*.5*(Q-pq);if(F>peak){peak=F;pkq=Q;}
   dmg=0;for(size_t k=0;k<al.size();k++)if(!al[k])dmg+=n.e[k].A*n.e[k].L;dmg/=n.phi;
   if(fc){char b[80];snprintf(b,80,"%.5g:%.6g:%.4g ",Q,F,dmg);cur+=b;}
   if(Q==.002){stiff=F/.002;sv=r.ok&&dmg==0;}
   if(!r.ok){crit="unconverged";inv=true;break;}
   if(w10<0&&dmg>=.10)w10=work; if(w20<0&&dmg>=.20)w20=work;
   if(dmg>=stopD){crit="damage";stopped=true;fs=Q;break;} if(peak>1e-5&&Q>.08&&F<drop*peak){crit="drop";stopped=true;fs=Q;break;}
   pq=Q;pf=F;}
  lock_guard<mutex> lk(mu);fprintf(fo,"%s,%g,%s,%d,%d,%.12g,%d,%.12g,%d,%d,%s,%.8g,%.8g,%.10g,%.8g,%.3g,%ld,%.10g,%.10g\n",n.id.c_str(),A,n.fam.c_str(),n.seed,n.n,stiff,sv,work,!inv,!inv&&!stopped,crit,fs,dmg,peak,pkq,mr,w.evals,w10,w20);fflush(fo);if(fc){fprintf(fc,"%s,%g,%s\n",n.id.c_str(),A,cur.c_str());fflush(fc);}
 }});for(auto&t:th)t.join();}
