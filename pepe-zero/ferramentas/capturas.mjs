// Gera vistas do jogo nas mesmas posições da run. Uso: node ferramentas/capturas.mjs t1,t2,... pasta [consulta]
import puppeteer from 'puppeteer-core'; import { mkdirSync } from 'node:fs';
const ts = (process.argv[2] ?? '0').split(','), dir = process.argv[3] ?? 'capturas'; mkdirSync(dir, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await b.newPage(); await p.setViewport({ width: 720, height: 1100 }); p.on('pageerror', e => console.log('ERRO', e.message)); p.on('console', m => { if (['error', 'warn'].includes(m.type())) console.log(m.type(), m.text().slice(0, 300)); });
await p.goto('http://127.0.0.1:5190/?captura' + (process.argv[4] ? '&' + process.argv[4] : '')); await p.waitForFunction('window.pepe', { timeout: 90000 });
console.log(await p.evaluate(() => { const g = window.pepe.rend.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); return [g.getParameter(e.UNMASKED_RENDERER_WEBGL), Math.round(window.pepe.montagem) + ' ms de montagem'].join(' | '); }));
for (const q of ts) { const [t, l, g] = q.split(':').map(Number); await p.evaluate((t, l, g) => window.pepe.vista(t, l, g), t, l || 0, g || 0); await p.screenshot({ path: `${dir}/v${t}.png` }); }
console.log(await p.evaluate(() => JSON.stringify(window.pepe.rend.info.render))); await b.close();
