import json,numpy as np
D=sum([json.load(open(f'analise/vo{p}.json')) for p in range(6)],[])
def rot(v,ax,a):
    ax=ax/np.linalg.norm(ax);return v*np.cos(a)+np.cross(ax,v)*np.sin(a)+ax*(ax@v)*(1-np.cos(a))
CAM=1.62
Rw=np.eye(3) # cam->arbitrary world
up=np.array([0,-np.cos(.6),-np.sin(.6)])
rows=[];prevR=np.eye(3)
Us=[]
for d in D:
    ok=len(d)>2 and d[1]>=25 and d[2]>.35
    if ok:
        R=np.array(d[3]);t=np.array(d[4]);ang=np.degrees(np.arccos(np.clip((np.trace(R)-1)/2,-1,1)))
        if ang>25: ok=False
    if not ok:
        R=prevR;rows.append([d[0],Rw.copy(),None,np.nan,None,0]);Rw=Rw@R.T;continue
    prevR=R
    c=-R.T@t   # cam centre displacement in cam0
    n=np.array(d[6],float);h=d[5]
    good=d[7]>=10 and np.isfinite(h) and h>0 and d[7]/max(d[8],1)>.35
    rows.append([d[0],Rw.copy(),Rw@c,(CAM/h if good else np.nan),(-(Rw@n) if good else None),d[7]])
    Rw=Rw@R.T
# local up = smoothed ground normals (+-2.5 s) in world frame
N=len(rows);T=np.array([r[0] for r in rows])
ups=[]
for i in range(N):
    s=np.zeros(3)
    for j in range(max(0,i-30),min(N,i+31)):
        if rows[j][4] is not None:s+=rows[j][4]*np.exp(-((i-j)/14)**2)
    ups.append(s/np.linalg.norm(s) if np.linalg.norm(s)>0 else ups[-1])
ups=np.array(ups)
# heading increments of travel dir about local up; dirs smoothed
dirs=np.array([r[2] if r[2] is not None else [np.nan]*3 for r in rows])
sm=[]
for i in range(N):
    w=np.exp(-((np.arange(N)-i)/2.2)**2)*np.isfinite(dirs[:,0]);v=np.nansum(dirs*w[:,None],0);sm.append(v/np.linalg.norm(v))
sm=np.array(sm)
def dh(vs):
    H=[0]
    for i in range(1,N):
        u=ups[i];a=vs[i-1]-u*(vs[i-1]@u);b=vs[i]-u*(vs[i]@u)
        H.append(H[-1]-np.degrees(np.arctan2(np.cross(a,b)@u,a@b)))  # + = right
    return np.array(H)
H=dh(sm)
fw=np.array([r[1]@np.array([0,0.0,1]) for r in rows]);Hc=dh(fw)
sp=np.array([r[3] for r in rows])/.1
S=np.array([np.nanmedian(sp[max(0,i-5):i+6]) if np.isfinite(sp[max(0,i-5):i+6]).any() else np.nan for i in range(N)])
g=np.isfinite(S);S=np.interp(T,T[g],S[g])
dist=np.cumsum(S)*.1
pit=np.degrees(np.arcsin(np.sum(sm*ups,1)))
np.savez('analise/path.npz',T=T,H=H,Hc=Hc,S=S,dist=dist)
print('  t   rumo  camera  v(m/s) dist  inl')
for i in range(0,N,5):print(f'{T[i]:6.1f} {H[i]:7.0f} {Hc[i]:7.0f} {S[i]:6.1f} {dist[i]:6.0f} {rows[i][5]:4d}')
