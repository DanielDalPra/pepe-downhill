"""Exporta o eixo da pista (t, s, rumo, câmera, velocidade) a partir da odometria visual.
Uso, dentro da pasta de mídia: python exportar-eixo.py analise/path.npz destino.json"""
import sys, json, numpy as np
z=np.load(sys.argv[1]);T,H,Hc,S,d=(z[k] for k in('T','H','Hc','S','dist'))
T0,T1=9.4,122.0
ref=np.median(H[(T>11)&(T<24)]);cref=np.median(Hc[(T>11)&(T<24)])
f=lambda a,t:float(np.interp(t,T,a))
s0=f(d,T0);p=[]
for t in np.arange(T0,T1+.01,.2):
    h=f(H,t)-ref
    if t<11:h=0          # na plataforma a translação é curta demais para medir rumo
    p.append([round(float(t),1),round(f(d,t)-s0,2),round(h,1),round(f(Hc,t)-cref-h,1),round(f(S,t),1)])
json.dump({'fonte':'odometria visual da run de Joao Hodecker (JASC 2025), 10 Hz','escala':'altura da camera assumida em 1,62 m; erro estimado de 15 a 20 por cento','colunas':['t_video_s','s_m','rumo_graus_direita_positivo','desvio_camera_graus','velocidade_m_s'],'pontos':p},open(sys.argv[2],'w'),separators=(',',':'))
print(len(p),p[0],p[-1])
