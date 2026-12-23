"""Gera as texturas do menu: papel de xerox, silver tape, tira preta rasgada, respingo de barro. Uso: python ferramentas/ui.py"""
import numpy as np, os
from PIL import Image, ImageFilter
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'arte', 'ui'); os.makedirs(D, exist_ok=True); R = np.random.default_rng(2005)
def ruido(h, w, e, o=4):
    s = np.zeros((h, w)); a = 1; t = 0
    for k in range(o):
        q = max(2, int(e / 2 ** k)); im = Image.fromarray((R.random((h // q + 2, w // q + 2)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC); s += np.asarray(im) / 255 * a; t += a; a *= .55
    return s / t
def salva(n, rgb, a=None, q=82):
    x = np.clip(rgb, 0, 1); x = np.dstack([x, np.clip(a, 0, 1)]) if a is not None else x; Image.fromarray((x * 255).astype(np.uint8)).save(f'{D}/{n}.webp', quality=q, method=6)
# papel: xerox de xerox, com dobra, sujeira de toner e borda queimada
h, w = 900, 700; y, x = np.mgrid[0:h, 0:w]; p = .86 + .07 * (ruido(h, w, 180) - .5) + .05 * (R.random((h, w)) - .5)
for c, eixo in ((h * .5, y), (w * .52, x)): d = eixo - c + 3 * (ruido(h, w, 60) - .5); p += .06 * np.exp(-(d / 2.2) ** 2) - .1 * np.exp(-((d - 4) / 3) ** 2) * (ruido(h, w, 14) > .45)
b = np.minimum(np.minimum(x, w - x), np.minimum(y, h - y)) + 26 * (ruido(h, w, 50) - .5); p -= .5 * np.exp(-np.clip(b, 0, None) / 9) * (ruido(h, w, 8) > .5); p[(R.random((h, w)) > .9989)] = .15; p = np.where(ruido(h, w, 5, 2) > .885, .3, p)
for _ in range(5): c = R.integers(40, w - 40); p[:, c:c + 1] -= .05 * (ruido(h, w, 70)[:, c:c + 1] > .5)
salva('papel', np.dstack([p * 1.0, p * .975, p * .915]))
# silver tape
h, w = 120, 420; y, x = np.mgrid[0:h, 0:w]; g = .56 + .05 * np.sin(x * .9) * .5 + .035 * np.sin(y * 1.15) + .16 * (ruido(h, w, 90) - .5) + .05 * (R.random((h, w)) - .5); d = np.zeros(h)
for lado in (0, 1): d = np.repeat((ruido(1 + h // 1, 8, 7)[:h, 3] * 26).astype(int), 1); a_ = x > d[:, None] if not lado else (w - x) > d[:, None]; A = a_ if not lado else A & a_
g += .14 * np.exp(-((y - h * .3) / 9) ** 2) - .12 * (ruido(h, w, 40) > .62) * .5; salva('fita', np.dstack([g, g * 1.0, g * .98]), A * .97)
# tira preta rasgada, com fibra branca no rasgo
h, w = 260, 1000; y, x = np.mgrid[0:h, 0:w]; r1 = 26 + 26 * (ruido(h, w, 70)[5]) + 8 * R.random(w); r2 = h - 30 - 30 * (ruido(h, w, 60)[9]) - 8 * R.random(w); f1, f2 = 5 + 13 * ruido(h, w, 22)[3], 5 + 13 * ruido(h, w, 26)[7]; e1, e2 = 10 + 18 * ruido(w, h, 40)[4][:, None] * 1.0, w - 12 - 20 * ruido(w, h, 34)[6][:, None]
A = (y > r1[None, :]) & (y < r2[None, :]) & (x > e1) & (x < e2); branco = (y < (r1 + f1)[None, :]) | (y > (r2 - f2)[None, :]); g = np.where(branco, .84 + .12 * (R.random((h, w)) - .5), .075 + .05 * (ruido(h, w, 30) - .5) + .12 * (R.random((h, w)) > .994)); salva('tira', np.dstack([g, g * .985, g * .95]), Image.fromarray((A * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)) and np.asarray(Image.fromarray((A * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8))) / 255)
# respingo de barro
h = w = 700; y, x = np.mgrid[0:h, 0:w]; A = np.zeros((h, w))
for _ in range(260):
    an = R.random() * 6.283; di = abs(R.normal(0, 1)) * 120 + 20; ra = max(1.2, R.gamma(1.5, 9) * np.exp(-di / 170)); cx, cy = 350 + np.cos(an) * di, 350 + np.sin(an) * di; al = 1 + di / 160; u = (x - cx) * np.cos(an) + (y - cy) * np.sin(an); v = -(x - cx) * np.sin(an) + (y - cy) * np.cos(an); A = np.maximum(A, np.clip(1.6 - np.hypot(u / al, v) / ra, 0, 1))
A = np.clip(A * 1.3 - .25 * ruido(h, w, 12), 0, 1); n = ruido(h, w, 30); salva('barro', np.dstack([.36 + .14 * n, .16 + .07 * n, .085 + .04 * n]), A * .94)
# sujeira do vidro/xerox por cima de tudo, em alfa
h, w = 720, 1280; a = np.clip((ruido(h, w, 8, 3) - .66) * 2.2, 0, 1) * (ruido(h, w, 200) > .46) * .5 + (R.random((h, w)) > .9993) * .6
for _ in range(16):
    x0, y0, an, L = R.random() * w, R.random() * h, R.normal(.4, .5), R.random() * 260 + 40
    for t in np.linspace(0, L, int(L * 1.5)): i, j = int(y0 + np.sin(an) * t), int(x0 + np.cos(an) * t); 0 <= i < h and 0 <= j < w and a.__setitem__((i, j), R.random() * .5)
salva('sujo', np.ones((h, w, 3)) * [.95, .92, .86], a * .6, 60)
