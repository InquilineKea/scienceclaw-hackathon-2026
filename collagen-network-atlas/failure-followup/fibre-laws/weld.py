"""Same networks, but every junction angle between neighbouring fibres resists bending (welded), not one continuation per node."""
import sys,numpy as np
sys.path.insert(0,'.');from feats import read
i=open(sys.argv[1]);o=open(sys.argv[2],'w')
while True:
    h=i.readline()
    if not h: break
    t=h.split();N,ne,nh=int(t[5]),int(t[6]),int(t[7]);XL=[i.readline() for _ in range(N)];EL=[i.readline() for _ in range(ne)];[i.readline() for _ in range(nh)]
    X=np.array([x.split() for x in XL],float);E=[list(map(float,e.split())) for e in EL];nb=[[] for _ in range(N)]
    for k,e in enumerate(E): a,b=int(e[0]),int(e[1]);nb[a].append((b,k));nb[b].append((a,k))
    H=[]
    for j in range(N):
        q=sorted(nb[j],key=lambda z:np.arctan2(*(X[z[0]]-X[j])[::-1]));m=len(q)
        for r in range(m if m>2 else m-1):
            (a,ea),(b,eb)=q[r],q[(r+1)%m];u,v=X[a]-X[j],X[b]-X[j];ang=np.arctan2(u[0]*v[1]-u[1]*v[0],u@v);H.append((a,j,b,ea,eb,ang,20*np.sqrt(E[ea][3]*E[eb][3])*(.025*5/(int(t[4])-1))**2/(16*(E[ea][2]+E[eb][2])/2)))
    t[7]=str(len(H));o.write(' '.join(t)+'\n'+''.join(XL)+''.join(EL)+''.join(' '.join(map(repr,map(float,z))).replace('.0 ',' ',5)+'\n' if 0 else f'{z[0]} {z[1]} {z[2]} {z[3]} {z[4]} {float(z[5])!r} {float(z[6])!r}\n' for z in H))
