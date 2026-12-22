"""Acrescenta ao eixo a arfagem da câmera em relação à direção de viagem (graus, negativo = olha para baixo).
Uso: python arfagem.py pasta_vo eixo.json"""
import json,sys,numpy as np
D=sum([json.load(open(f'{sys.argv[1]}/vo{p}.json')) for p in range(6)],[]);T=[];E=[]
for q in D:
    if len(q)>2 and q[1]>25:
        c=-np.array(q[3]).T@np.array(q[4])
        if c[2]>.2:T.append(q[0]);E.append(np.degrees(np.arctan2(c[1],np.hypot(c[0],c[2]))))
T=np.array(T);E=np.array(E);J=json.load(open(sys.argv[2]));P=[p[:5] for p in J['pontos']]
for p in P:
    m=abs(T-p[0])<.35;p.append(round(float(np.median(E[m])) if m.sum()>2 else -37.,1))
J['colunas']=J['colunas'][:5]+['arfagem_camera_graus'];J['pontos']=P;json.dump(J,open(sys.argv[2],'w'),separators=(',',':'));print([p[5] for p in P[::25]])
