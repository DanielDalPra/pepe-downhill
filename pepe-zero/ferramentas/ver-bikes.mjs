// Fotografa as bikes no jogo, de perfil, de três quartos e com a suspensão no fundo. Uso: node ferramentas/ver-bikes.mjs pasta
import puppeteer from 'puppeteer-core'; import { mkdirSync } from 'node:fs';
const dir = process.argv[2] ?? 'capturas', ids = ['stinky', 'slash', 'stumpjumper-st', 'stumpjumper-2011']; mkdirSync(dir, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); await p.setViewport({ width: 1200, height: 750 }); p.on('pageerror', e => console.log('ERRO', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('ERRO', m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:5190/?captura&alto'); await p.waitForFunction('window.pepe', { timeout: 60000 });
for (const id of ids) {
  await p.evaluate(async id => { const B = (await import('/src/cena/pintura.ts')).BIKES.find(b => b.id === id), m = window.pepe.modelo; m.pintar(B.pintura); while (m.modelo !== id) await new Promise(r => setTimeout(r, 50)); }, id);
  for (const [nome, a, y, d, comp, fov] of [['lado', 90, .62, 3.6, 0, 34], ['fundo', 90, .62, 3.6, .2, 34], ['tres', 40, 1.0, 2.7, .04, 40], ['link', 100, .7, 1.25, .04, 40]]) {
    await p.evaluate(({ a, y, d, comp, fov }) => { const k = window.pepe, m = k.modelo, q = k.ponto(k.sDeT(3), 0), c = k.terreno.chao(q.x, q.z, k.projetar(q.x, q.z)); m.raiz.visible = true; m.vitrine(true); m.raiz.position.set(q.x, c, q.z); m.raiz.rotation.set(0, 0, 0);
      const r = { comp, giro: 0, pressao: 0, contato: true, bloqueio: 0 }; m.atualizar({ frente: r, tras: { ...r }, guidao: 0, whip: 0, pitch: 0, lean: 0, vel: 0, noAr: 0, pedalando: false, along: 0, vy: 0, yaw: 0 }, .001, 0); m.vitrine(true);
      const R = a / 57.2958, alvo = nomeAlvo(d); function nomeAlvo(d) { return d < 1.5 ? [q.x, c + .52, q.z + .2] : [q.x, c + .56, q.z]; } k.cam.fov = fov; k.cam.updateProjectionMatrix(); k.cam.position.set(alvo[0] + Math.sin(R) * d, c + y, alvo[2] - Math.cos(R) * d); k.cam.lookAt(...alvo); k.mundo.seguirSol(q.x, q.y, q.z, q.h); k.imagem.render(k.mundo.cena, k.cam, 0, 1.15); }, { a, y, d, comp, fov });
    await p.screenshot({ path: `${dir}/${id}-${nome}.png` }); }
} } finally { await b.close(); }
