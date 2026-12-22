import cv2,numpy as np,sys,json
V='DRSvidokiHG.mp4'
def rays(p,f,model):
    x=(p[:,0]-270)/f;y=(p[:,1]-480)/f;r=np.hypot(x,y)+1e-9
    th=r if model=='eq' else np.arctan(r)
    s=np.sin(th)/r
    return np.stack([x*s,y*s,np.cos(th)],1)
def load():
    c=cv2.VideoCapture(V);o=[]
    while 1:
        k,im=c.read()
        if not k:break
        o.append(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY))
    return o
F=load();print(len(F),file=sys.stderr)
clahe=cv2.createCLAHE(3,(8,8));F=[clahe.apply(x) for x in F]
mask=np.full((960,540),255,np.uint8);mask[690:]=0;mask[:8]=0
STEP=3
def tracks(k):
    p0=cv2.goodFeaturesToTrack(F[k],900,0.005,9,mask=mask)
    p=p0.copy();ok=np.ones(len(p),bool)
    for j in range(k,k+STEP):
        q,s,_=cv2.calcOpticalFlowPyrLK(F[j],F[j+1],p,None,winSize=(23,23),maxLevel=4)
        b,s2,_=cv2.calcOpticalFlowPyrLK(F[j+1],F[j],q,None,winSize=(23,23),maxLevel=4)
        ok&=(s.ravel()>0)&(s2.ravel()>0)&(np.linalg.norm((b-p).reshape(-1,2),axis=1)<1.2);p=q
    a=p0.reshape(-1,2)[ok];b=p.reshape(-1,2)[ok]
    # static (bike) points removed
    return a,b
cv2.setNumThreads(2)
PART=int(sys.argv[3]) if len(sys.argv)>3 else 0;N=int(sys.argv[4]) if len(sys.argv)>4 else 1
KS=list(range(0,len(F)-STEP-1,STEP));L_=len(KS)//N+1
T=[(k,)+tracks(k) for k in KS[PART*L_:(PART+1)*L_]]
def solve(a,b,f,model):
    ra=rays(a,f,model);rb=rays(b,f,model)
    g=(ra[:,2]>.35)&(rb[:,2]>.35);ra=ra[g];rb=rb[g];a=a[g]
    if len(ra)<25:return None
    pa=(ra[:,:2]/ra[:,2:]).astype(np.float64);pb=(rb[:,:2]/rb[:,2:]).astype(np.float64)
    E,m=cv2.findEssentialMat(pa,pb,np.eye(3),cv2.RANSAC,.999,.004)
    if E is None or E.shape!=(3,3):return None
    n,R,t,m2=cv2.recoverPose(E,pa,pb,np.eye(3),mask=m.copy())
    return R,t.ravel(),m.ravel()>0,m2.ravel()>0,ra,rb,a
if len(sys.argv)>1 and sys.argv[1]=='cal':
    for model in('eq','lin'):
        for f in(300,350,400,450,500,560,630,720):
            r=[]
            for (k,a,b) in T[90:1200:9]:
                s=solve(a,b,f,model)
                r.append(0 if s is None else s[2].mean())
            print(model,f,round(float(np.mean(r)),4))
    sys.exit()
f=float(sys.argv[2]);model=sys.argv[1]
out=[]
for k,a,b in T:
    s=solve(a,b,f,model)
    if s is None: out.append([k/30,0]);continue
    R,t,m,m2,ra,rb,a=s
    # triangulate points in cam0: X1=R X0 + t
    P=[];px=[]
    for u,v,ok,p in zip(ra,rb,m2,a):
        if not ok:continue
        A=np.stack([R@u,-v],1);z,*_=np.linalg.lstsq(A,-t,rcond=None)
        if z[0]>0 and z[0]<80:P.append(u*z[0]);px.append(p)
    P=np.array(P).reshape(-1,3);px=np.array(px).reshape(-1,2)
    g=(px[:,1]>330)&(px[:,0]>110)&(px[:,0]<430) if len(P) else []
    G=P[g] if len(P) else P
    h=np.nan;nrm=[np.nan]*3;ni=0
    if len(G)>=8:
        best=0;rng=np.random.default_rng(1)
        for _ in range(150):
            q=G[rng.choice(len(G),3,False)];n=np.cross(q[1]-q[0],q[2]-q[0]);L=np.linalg.norm(n)
            if L<1e-9:continue
            n/=L;d=n@q[0]
            if d<0:n=-n;d=-d
            if n[1]<.5:continue
            c=(abs(G@n-d)<.05*d).sum()
            if c>best:best=c;h=d;nrm=n.tolist();ni=int(c)
    out.append([k/30,int(m.sum()),float(m.mean()),R.tolist(),t.tolist(),float(h),nrm,ni,len(G)])
json.dump(out,open(f'analise/vo{PART}.json','w'));print(len(out))
