// Prepara a arte do jogo a partir dos originais do Poly Haven (CC0), que ficam fora do Git. Uso: node ferramentas/preparar.mjs pasta_polyhaven (com npm run dev ligado)
import puppeteer from 'puppeteer-core'; import { mkdirSync, writeFileSync, existsSync, createReadStream } from 'node:fs'; import { createServer } from 'node:http'; import { resolve, sep } from 'node:path';
const base = resolve(process.argv[2]); mkdirSync('public/arte', { recursive: true });
// os originais têm até 100 MB: vão por um servidor local que só existe enquanto isto roda
const srv = createServer((q, r) => { const f = resolve(base, decodeURIComponent(new URL(q.url, 'http://x').pathname.slice(1))); r.setHeader('Access-Control-Allow-Origin', 'http://127.0.0.1:5190'); if (!f.startsWith(base + sep) || !existsSync(f)) { r.statusCode = 404; return void r.end(); } createReadStream(f).pipe(r); });
await new Promise(k => srv.listen(0, '127.0.0.1', k)); const ph = `http://127.0.0.1:${srv.address().port}`;
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, protocolTimeout: 110000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('ERRO', e.message)); p.on('console', m => { if (m.type() === 'error') console.log(m.text().slice(0, 300)); });
  for (const etapa of process.argv[3]?.split(',') ?? ['galhos', 'plantas', 'malhas']) {
    await p.goto('http://127.0.0.1:5190/ferramentas/preparar.html?ph=' + encodeURIComponent(ph)); await p.waitForFunction('window.pronto', { timeout: 20000 }); const t = Date.now(), o = await p.evaluate(e => window[e](), etapa); console.log(etapa, ((Date.now() - t) / 1000).toFixed(1), 's');
    for (const [n, d] of Object.entries(o.imagens)) { const k = Buffer.from(d, 'base64'); writeFileSync(`public/arte/${n}.webp`, k); console.log(' ', n, Math.round(k.length / 1000), 'KB'); }
    if (etapa === 'malhas') { const j = JSON.stringify(o.malhas); writeFileSync('public/arte/malhas.json', j); console.log('  malhas', Math.round(j.length / 1000), 'KB', Object.entries(o.malhas).map(([k, m]) => `${k}:${m.i.length / 3}`).join(' ')); }
  }
} finally { await b.close(); srv.close(); }
