import * as THREE from 'three';
import { sorteio } from '../pista/terreno';
const tela = (n: number) => { const c = document.createElement('canvas'); c.width = c.height = n; return c; };
const final = (c: HTMLCanvasElement, rep = true, cor = true) => { const t = new THREE.CanvasTexture(c); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; if (cor) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
/** Recorte com alfa: a cor média preenche o vazio, senão o mipmap traz borda preta. */
const recorte = (c: HTMLCanvasElement) => {
  const n = c.width, d = c.getContext('2d')!.getImageData(0, 0, n, n).data, m = [0, 0, 0]; let k = 0;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; k++; }
  const o = new Uint8Array(d.length), L = n * 4; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = y * L + x * 4, b = (n - 1 - y) * L + x * 4, f = d[a + 3] > 128; for (let q = 0; q < 3; q++) o[b + q] = f ? d[a + q] : m[q] / k; o[b + 3] = d[a + 3]; }
  const t = new THREE.DataTexture(o, n, n); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
};
/** Desenha com repetição nas bordas para a textura ladrilhar. */
function lad(c: HTMLCanvasElement, x: number, y: number, r: number, f: (g: CanvasRenderingContext2D) => void) { const g = c.getContext('2d')!, n = c.width; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx < -r || x + dx > n + r || y + dy < -r || y + dy > n + r) continue; g.save(); g.translate(x + dx, y + dy); f(g); g.restore(); } }
/** Terra em tons de cinza perto do branco; a cor vem dos vértices. */
export function terra() {
  const n = 1024, c = tela(n), g = c.getContext('2d')!, R = sorteio(5); g.fillStyle = '#c4c4c4'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 900; i++) { const r = 20 + R() * 70, v = R() > .5 ? 235 : 135; lad(c, R() * n, R() * n, r, g => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${v},${v},${v},.13)`); q.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); }
  for (let i = 0; i < 42000; i++) { const v = 70 + R() * 185, s = .6 + R() * 1.8; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.fillRect(R() * n, R() * n, s, s); }
  for (let i = 0; i < 900; i++) { const r = 1.2 + R() * R() * 7, a = R() * 6, v = 150 + R() * 90; lad(c, R() * n, R() * n, r + 4, g => { g.rotate(a); g.fillStyle = 'rgba(60,50,50,.3)'; g.beginPath(); g.ellipse(1.5, 1.8, r, r * .75, 0, 0, 7); g.fill(); g.fillStyle = `rgb(${v},${v * .97},${v * .92})`; g.beginPath(); g.ellipse(0, 0, r, r * .72, 0, 0, 7); g.fill(); }); }
  g.lineWidth = 1.3; for (let i = 0; i < 60; i++) { let x = R() * n, y = R() * n, a = R() * 6; g.strokeStyle = 'rgba(60,45,45,.2)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 7; k++) { a += (R() - .5) * 1.5; x += Math.cos(a) * 13; y += Math.sin(a) * 13; g.lineTo(x, y); } g.stroke(); }
  return final(c);
}
export function relva() {
  const n = 1024, c = tela(n), g = c.getContext('2d')!, R = sorteio(8); g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, n, n);
  for (let i = 0; i < 26000; i++) { const v = 95 + R() * 160, a = R() * 6.3, L = 7 + R() * 15; const x = R() * n, y = R() * n; g.strokeStyle = `rgba(${v * .97},${v},${v * .8},.7)`; g.lineWidth = .8 + R() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  return final(c);
}
export function folhas(seed: number, tons: string[], galho = '#3b2f22') {
  const n = 512, c = tela(n), g = c.getContext('2d')!, R = sorteio(seed); g.clearRect(0, 0, n, n);
  g.strokeStyle = galho; for (let i = 0; i < 9; i++) { g.lineWidth = 2 + R() * 3; g.beginPath(); g.moveTo(n / 2, n / 2); const a = R() * 6.3; g.quadraticCurveTo(n / 2 + Math.cos(a) * 90, n / 2 + Math.sin(a) * 90, n / 2 + Math.cos(a + .4) * 205, n / 2 + Math.sin(a + .4) * 205); g.stroke(); }
  for (let i = 0; i < 720; i++) { const a = R() * 6.3, q = Math.sqrt(R()) * 236, x = n / 2 + Math.cos(a) * q, y = n / 2 + Math.sin(a) * q, L = 8 + R() * 12; g.save(); g.translate(x, y); g.rotate(R() * 6.3); g.fillStyle = tons[Math.floor(R() * tons.length)]; g.beginPath(); g.ellipse(0, 0, L, L * .42, 0, 0, 7); g.fill(); g.restore(); }
  return recorte(c);
}
export function tufo(seed: number, tons: string[], n2 = 46, alt = 1) {
  const n = 256, c = tela(n), g = c.getContext('2d')!, R = sorteio(seed);
  for (let i = 0; i < n2; i++) { const x = 30 + R() * 196, h = (90 + R() * 150) * alt, d = (R() - .5) * 90, w = 3 + R() * 5; g.fillStyle = tons[Math.floor(R() * tons.length)]; g.beginPath(); g.moveTo(x - w, n); g.quadraticCurveTo(x + d * .3, n - h * .6, x + d, n - h); g.quadraticCurveTo(x + d * .3 + w, n - h * .5, x + w, n); g.fill(); }
  return recorte(c);
}
export function samambaia() {
  const n = 256, c = tela(n), g = c.getContext('2d')!, R = sorteio(31);
  for (let i = 0; i < 120; i++) { const x = 20 + R() * 216, y = 40 + R() * 205, L = 13 + R() * 17, v = 60 + R() * 75; g.save(); g.translate(x, y); g.rotate(-1.6 + (R() - .5) * 2.4); g.fillStyle = `rgb(${v * .82},${v * 1.2},${v * .5})`; g.beginPath(); g.ellipse(0, 0, L, L * .55, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(210,230,150,.25)'; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.restore(); }
  return recorte(c);
}
export function madeira() {
  const w = tela(512), g = w.getContext('2d')!, R = sorteio(3); g.fillStyle = '#e2cdb4'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) { const y = R() * 512, v = R(); g.strokeStyle = v > .5 ? 'rgba(120,78,40,.22)' : 'rgba(250,225,180,.25)'; g.lineWidth = .7 + R() * 2.4; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + (R() - .5) * 5, 340, y + (R() - .5) * 5, 512, y); g.stroke(); }
  for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(105,62,30,.75)'; g.beginPath(); g.ellipse(R() * 512, R() * 512, 7, 4, 0, 0, 7); g.fill(); }
  return final(w);
}
export function casca() {
  const c = tela(256), g = c.getContext('2d')!, R = sorteio(4); g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 500; i++) { const x = R() * 256, v = 60 + R() * 160; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(x, R() * 256, 1 + R() * 3, 14 + R() * 60); }
  for (let i = 0; i < 60; i++) { const v = R() > .4 ? 235 : 90; g.fillStyle = `rgba(${v},${v},${v},.3)`; g.beginPath(); g.ellipse(R() * 256, R() * 256, 5 + R() * 15, 5 + R() * 11, 0, 0, 7); g.fill(); }
  return final(c);
}
export function tecido(cor: string) {
  const c = tela(256), g = c.getContext('2d')!, R = sorteio(6); g.fillStyle = cor; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 9000; i++) { const v = R() > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},.07)`; g.fillRect(R() * 256, R() * 256, 3, 1); }
  for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(70,45,25,.035)'; g.lineWidth = 2 + R() * 6; g.beginPath(); g.moveTo(R() * 256, R() * 256); g.lineTo(R() * 256, R() * 256); g.stroke(); }
  // Barro levado pelos pneus para a trama, com manchas de tamanhos variados.
  for (let i = 0; i < 180; i++) {
    const r = .5 + 11 * R() ** 4;
    lad(c, R()*256, R()*256, r, brush => {
      brush.rotate((R() - .5) * .55); brush.scale(.14 + R() * .53, 1);
      const mancha = brush.createRadialGradient(0, 0, 0, 0, 0, r);
      mancha.addColorStop(0, 'rgba(77,35,20,.19)');
      mancha.addColorStop(1, 'rgba(77,35,20,0)');
      brush.fillStyle = mancha;
      brush.fillRect(-r,-r,2*r,2*r);
    });
  }
  return final(c);
}
/** Relevo da trama grossa dos panos, com vincos. */
export function trama() { const c = tela(256), g = c.getContext('2d')!, R = sorteio(61); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 3) for (let x = 0; x < 256; x += 3) { const v = 90 + ((x / 3 + y / 3) % 2) * 60 + R() * 60; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 3, 3); } for (let i = 0; i < 10; i++) { const r = 20 + R() * 40; lad(c, R() * 256, R() * 256, r, g => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, 'rgba(230,230,230,.35)'); q.addColorStop(1, 'rgba(230,230,230,0)'); g.fillStyle = q; g.fillRect(-r, -r, 2 * r, 2 * r); }); } return final(c, true, false); }
