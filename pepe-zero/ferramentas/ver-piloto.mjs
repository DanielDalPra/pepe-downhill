// Fotografa o piloto em várias situações e a visão em primeira pessoa. Uso: node ferramentas/ver-piloto.mjs pasta
import puppeteer from 'puppeteer-core'; import { mkdirSync } from 'node:fs';
const dir = process.argv[2] ?? 'capturas'; mkdirSync(dir, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); await p.setViewport({ width: 1000, height: 750 }); p.on('pageerror', e => console.log('ERRO', e.message)); p.on('console', m => { if (m.type() === 'error') console.log('ERRO', m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:5190/?captura&alto'); await p.waitForFunction('window.pepe', { timeout: 60000 });
const poses = { reto: {}, frente: { cam: 25 }, freia: { along: -5, pitch: -.3 }, curva: { lean: .6, guidao: .25, cam: 20 }, sobe: { ar: 1, vy: 3, pitch: .25 }, desce: { ar: 1, vy: -4, pitch: -.3 }, pedala: { pedalando: 1, vel: 4, cam: 50 }, whip: { ar: 1, whip: .6, lean: -.2, vy: 1, cam: 200 }, primeira: { dentro: 1 }, mao: { zoom: 1 } };
for (const [n, e] of Object.entries(poses)) { await p.evaluate(e => { const k = window.pepe, m = k.modelo, s = k.sDeT(3), q = k.ponto(s, 0), c = k.terreno.chao(q.x, q.z, k.projetar(q.x, q.z)) + (e.ar ? 1 : 0); m.raiz.visible = true; m.vitrine(false); m.verDeFora(!e.dentro);
  const r = { comp: e.ar ? 0 : .06, giro: 0, pressao: 0, contato: !e.ar, bloqueio: 0 }, v = { x: q.x, y: c, z: q.z, frente: r, tras: { ...r }, guidao: 0, whip: 0, pitch: 0, lean: 0, vel: 8, noAr: e.ar ?? 0, pedalando: 0, along: 0, vy: 0, yaw: 0, ...e }; m.raiz.position.set(q.x, c, q.z); m.raiz.rotation.set(v.pitch, 0, -v.lean * 1.05 - v.whip * .75, 'YXZ');
  if (e.dentro) { k.cam.fov = 100; k.cam.position.set(q.x, c + 1.62, q.z + .05); k.cam.rotation.set(-.55, 0, 0, 'YXZ'); } k.cam.updateProjectionMatrix(); k.cam.updateMatrixWorld();
  for (let i = 0; i < 70; i++) { m.atualizar(v, .02, v.guidao * 1.25, 0, k.cam); }
  if (!e.dentro) { const R = (e.cam ?? 78) / 57.3; k.cam.fov = 40; k.cam.updateProjectionMatrix(); k.cam.position.set(q.x + Math.sin(R) * 3.3, c + 1.25, q.z - Math.cos(R) * 3.3); k.cam.lookAt(q.x, c + .82, q.z); } if (e.zoom) { k.cam.position.set(q.x + .95, c + 1.45, q.z - .75); k.cam.lookAt(q.x + .3, c + 1.05, q.z - .2); } k.mundo.seguirSol(q.x, q.y, q.z, q.h); k.imagem.render(k.mundo.cena, k.cam, 0, 1.15); }, e); await p.screenshot({ path: `${dir}/${n}.jpg`, quality: 88 }); }
} finally { await b.close(); }
