"""Reduz as texturas do Poly Haven (CC0) para o jogo e mede a cor média linear. Uso: python texturas.py pasta_polyhaven"""
import sys
from pathlib import Path
from PIL import Image, ImageStat
H=Path(sys.argv[1]); O=Path('public/arte'); O.mkdir(parents=True,exist_ok=True)
L=[('laterita','red_laterite_soil_stones',1024),('barro','red_mud_stones',1024),('grama','sparse_grass',1024),('folhas','forest_leaves_03',1024),('casca','jolcham_oak_bark_01',1024),('tabua','hinoki_planks',2048)]
P=[(n,H/a/'Diffuse.jpg',H/a/'nor_gl.jpg',t) for n,a,t in L]
for n,a in (('pedra','rock_moss_set_02'),('raizes','root_cluster_01'),('galho_seco','dry_branches_medium_01')): P.append((n,H/a/f'textures/{a}_diff_1k.jpg',H/a/f'textures/{a}_nor_gl_1k.jpg',1024))
lin=[((i/255)/12.92 if i/255<=.04045 else ((i/255+.055)/1.055)**2.4) for i in range(256)]
for n,c,m,t in P:
    im=Image.open(c).convert('RGB').resize((t,t),Image.LANCZOS); im.save(O/f'{n}_cor.webp',quality=82,method=6); Image.open(m).convert('RGB').resize((min(t,1024),)*2,Image.LANCZOS).save(O/f'{n}_normal.webp',quality=82,method=6)
    h=im.histogram(); N=t*t; print(n,'media linear',[round(sum(h[k*256+i]*lin[i] for i in range(256))/N,4) for k in range(3)])
print(sum(f.stat().st_size for f in O.iterdir())//1000,'KB')
