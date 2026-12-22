"""Monta quadro real | captura 3D. A captura (retilínea) é reprojetada para a lente equidistante calibrada (f=520 em 540x960).
Uso: python comparar.py video.mp4 pasta_capturas saida.jpg t1 t2 ..."""
import sys,cv2,numpy as np
v,d,out,*ts=sys.argv[1:];c=cv2.VideoCapture(v);W,H,F=540,960,520.;fov=112
u,w=np.meshgrid(np.arange(W)-W/2,np.arange(H)-H/2);r=np.hypot(u,w)+1e-6;k=np.tan(np.minimum(r/F,1.45))/r;L=[]
for t in ts:
    c.set(cv2.CAP_PROP_POS_FRAMES,round(float(t)*30));_,a=c.read();g=cv2.imread(f'{d}/v{float(t):g}.png');gh,gw=g.shape[:2];f=gh/2/np.tan(np.radians(fov/2))
    b=cv2.remap(g,(u*k*f+gw/2).astype(np.float32),(w*k*f+gh/2).astype(np.float32),cv2.INTER_AREA,borderValue=(30,30,30))
    p=np.hstack([a,b]);cv2.putText(p,f'{t}s run',(8,34),0,1,(0,255,255),2);cv2.putText(p,'Pepe Zero',(W+8,34),0,1,(0,255,255),2);L.append(cv2.copyMakeBorder(cv2.resize(p,(486,432)),3,3,3,3,0,value=(0,0,0)))
n=4
while len(L)%n:L.append(np.zeros_like(L[0]))
cv2.imwrite(out,np.vstack([np.hstack(L[i:i+n]) for i in range(0,len(L),n)]),[1,88])
