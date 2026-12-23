"""Percorre o curso de cada suspensao e mostra quanto o amortecedor anda e gira. Uso: python ferramentas/bikes/curso.py
Quatro barras: braco de baixo gira no pivo do quadro; tirante vai do ponto H ate o link; o link gira no quadro e aperta o amortecedor."""
import json, math, os
def resolve(d, ct):
    P, L, ap, H = d['pivo'], d['link'], d['apoio'], d['H']; E = (-.61 - P[0], d['RT'] - P[1]); r = math.hypot(*E); th = math.asin(min(.999, (E[1] + ct) / r)) - math.asin(E[1] / r) # sobe: gira levando a roda para cima
    gira = lambda v, a: (v[0] * math.cos(a) - v[1] * math.sin(a), v[0] * math.sin(a) + v[1] * math.cos(a)); h0 = (H[0] - P[0], H[1] - P[1]); g = gira(h0, -th); h = (P[0] + g[0], P[1] + g[1])
    A0 = (L[0] + d['alto'][0], L[1] + d['alto'][1]); R = math.dist(A0, H); q = math.hypot(*d['alto']); D = math.dist(L, h); x = (q * q - R * R + D * D) / (2 * D); y2 = q * q - x * x
    if y2 < 0: return None
    e = ((h[0] - L[0]) / D, (h[1] - L[1]) / D); best = min(((e[0] * x - s * e[1] * math.sqrt(y2), e[1] * x + s * e[0] * math.sqrt(y2)) for s in (-1, 1)), key=lambda a: math.dist(a, d['alto']) if ct < .02 else abs(math.atan2(a[1], a[0]) - resolve(d, ct - .01)[3]) % 6.2)
    al = math.atan2(best[1], best[0]); gl = al - math.atan2(d['alto'][1], d['alto'][0]); b = gira(d['braco'], gl); b = (L[0] + b[0], L[1] + b[1]); return th, gl, (h, (L[0] + best[0], L[1] + best[1])), al, b, math.dist(b, ap)
if __name__ == '__main__':
    J = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'arte', 'bikes', 'bikes.json')))
    for n in ('stinky', 'slash', 'stumpjumper-st', 'stumpjumper-2011'):
        d = J[n]['dados']
        if 'H' not in d: # antes de separar a traseira
            d['alto'] = [d['alto'][k] + d['pivo'][k] - d['link'][k] for k in (0, 1)]; d['H'] = {'stinky': [-.6, .392], 'slash': [-.61, .372]}.get(n, [-.55, d['RT'] - .012])
        c = [resolve(d, k * .02) for k in range(11)]
        if None in c: print(n, 'TRAVA em', c.index(None) * 20, 'mm'); continue
        g0 = math.atan2(c[0][4][0] - d['apoio'][0], c[0][4][1] - d['apoio'][1]); print(n, 'curso do amortecedor', [round((c[0][5] - q[5]) * 1000) for q in c], 'mm de', round(c[0][5] * 1000), '| link gira', [round(math.degrees(q[1])) for q in c][::5], '| shock gira', [round(math.degrees(math.atan2(q[4][0] - d['apoio'][0], q[4][1] - d['apoio'][1]) - g0)) for q in c][::5])
