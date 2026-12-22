// Joga pelo teclado no Chrome e confere o que o PROMPT pede. Uso: node ferramentas/jogar.mjs pasta parte
// Partes: basico, saltos, variantes, descida, quadros. As quatro primeiras podem rodar juntas; quadros roda sozinha.
// O roteiro escolhe as teclas olhando a posição da bike; o jogo só recebe keydown/keyup de verdade.
import puppeteer from 'puppeteer-core'; import { mkdirSync, writeFileSync } from 'node:fs';
const dir = process.argv[2] ?? 'capturas', parte = process.argv[3] ?? 'basico', url = 'http://127.0.0.1:5190/', L = []; mkdirSync(dir, { recursive: true });
const ok = (n, c, d = '') => { const l = `${c ? 'ok   ' : 'FALHA'} ${n}${d !== '' ? ' | ' + d : ''}`; console.log(l); L.push(l); };
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const abrir = async (q = '') => { const p = await b.newPage(); await p.setViewport({ width: 1600, height: 900 }); p.on('pageerror', e => ok('erro na página', false, e.message)); p.on('console', m => { if (m.type() === 'error') ok('erro no console', false, m.text().slice(0, 200)); }); await p.goto(url + q); await p.waitForFunction('window.pepe', { timeout: 90000 }); return p; };
const est = (p, alvo = 0) => p.evaluate(alvo => { const k = window.pepe, b = k.bike, d = 2.2 + b.vel * .42, q = k.ponto(b.proj.s + d, alvo), a = Math.atan2(q.x - b.x, -(q.z - b.z)) - b.yaw; return { e: k.estado(), c: k.crono(), s: b.proj.s, l: b.proj.l, t: k.tDeS(b.proj.s), v: b.vel, ar: b.noAr, yaw: b.yaw, erro: Math.atan2(Math.sin(a), Math.cos(a)), queda: b.queda, voos: b.voos }; }, alvo);
const espera = ms => new Promise(r => setTimeout(r, ms));
/** Mantém W e alterna A/D em toques, como um teclado. */
async function guiar(p, fim, { vmax = 99, fotos = [], limite = 200, alvo = 0 } = {}) {
  const t0 = Date.now(), baixo = {}; const tecla = async (k, d) => { if (!!baixo[k] === d) return; baixo[k] = d; await (d ? p.keyboard.down(k) : p.keyboard.up(k)); }; let q = 0, voltas = 0, parado = 0, caiu = false, r;
  while ((Date.now() - t0) / 1000 < limite) { r = await est(p, alvo); if (r.queda && !caiu) q++; caiu = !!r.queda; if (r.e !== 'corrida' || fim(r)) break; const z = .05 + Math.max(0, .03 - r.v * .002); await tecla('d', r.erro > z); await tecla('a', r.erro < -z); await tecla('w', r.v < vmax); await tecla('s', r.v > vmax + .8); if (r.v < .5 && !r.queda) { parado ||= Date.now(); if (Date.now() - parado > 2500) { await p.keyboard.press('t'); voltas++; parado = 0; } } else parado = 0; while (fotos.length && r.t >= fotos[0]) { await p.screenshot({ path: `${dir}/jogo-${fotos.shift()}.png` }); } }
  for (const k of 'wasd') await tecla(k, false); return { ...r, quedas: q, voltas };
}
const marca = (p, id) => p.evaluate(id => document.getElementById(id).click(), id);
if (parte === 'basico') {
const p = await abrir(); let r;
await p.screenshot({ path: `${dir}/menu.png` });
await p.click('#correr'); await espera(400); r = await est(p); ok('largada: parado até pedalar', r.e === 'corrida' && r.v < .5 && r.c === 0, `v ${r.v.toFixed(2)}`);
await p.keyboard.down('w'); await espera(1800); r = await est(p); ok('W larga e o cronômetro começa', r.v > 2 && r.c > 0, `v ${r.v.toFixed(1)} m/s, ${r.c.toFixed(2)} s`); await p.keyboard.up('w');
await p.keyboard.press('Escape'); r = await est(p); await espera(500); const r2 = await est(p); ok('Esc pausa e o tempo para', r2.e === 'pausa' && r2.c === r.c); await p.screenshot({ path: `${dir}/pausa.png` }); await p.keyboard.press('Escape'); r = await est(p); ok('Esc continua', r.e === 'corrida');
await p.keyboard.press('r'); await espera(150); r = await est(p); ok('R recomeça do gate', r.c === 0 && r.s < 0, `metro ${r.s.toFixed(1)}`);
for (const [k, si] of [['a', -1], ['d', 1]]) { await p.evaluate(() => window.pepe.largar(window.pepe.sDeT(26.2), 6)); const y = (await est(p)).yaw; await p.keyboard.down(k); await espera(450); await p.keyboard.up(k); r = await est(p); ok(`curva 1, tecla ${k.toUpperCase()}`, Math.sign(r.yaw - y) === si, `${((r.yaw - y) * 57.3).toFixed(0)}°`); }
await p.evaluate(() => window.pepe.largar(window.pepe.sDeT(20), 7)); await p.keyboard.down(' '); await espera(1500); r = await est(p); await p.keyboard.up(' '); ok('espaço freia', r.v < 2.5, `7 → ${r.v.toFixed(1)} m/s`);
await p.evaluate(() => { window.pepe.largar(window.pepe.sDeT(36), 7); }); await p.keyboard.down('w'); await espera(1500); await p.keyboard.up('w'); const antes = await est(p); await p.keyboard.press('t'); r = await est(p); ok('T volta ao último ponto seguro', r.e === 'corrida' && r.v < 5.6 && r.s < antes.s, `metro ${antes.s.toFixed(1)} → ${r.s.toFixed(1)}`);
await p.evaluate(() => window.pepe.inspecionar(window.pepe.sDeT(45.2))); await p.keyboard.down('d'); await espera(500); await p.keyboard.up('d'); await espera(100); ok('inspeção por setor', (await est(p)).e === 'inspecao', await p.$eval('#legenda', e => e.textContent)); await p.screenshot({ path: `${dir}/inspecao.png` }); await p.keyboard.press('v'); await espera(150); await p.screenshot({ path: `${dir}/inspecao-cima.png` }); await p.keyboard.press('Escape');
// só W
await p.click('#correr'); await p.keyboard.down('w'); let fora = null; for (let i = 0; i < 400; i++) { r = await est(p); if (r.queda || Math.abs(r.l) > 4) { fora = r; break; } await espera(60); } await p.keyboard.up('w'); ok('segurar só W tira a bike da pista', !!fora, fora ? `t ${fora.t.toFixed(1)}, desvio ${fora.l.toFixed(1)} m` : '');
}
const saltos = async (p, L) => { for (const [n, t, l, v] of L) { const d = []; for (const x of v) { await p.evaluate((t, v, l) => window.pepe.largar(window.pepe.sDeT(t) - 7, v, l), t, x, l); const r = await guiar(p, q => q.t > t + 1.3, { vmax: x, limite: 7, alvo: l }); d.push([x, Math.max(0, ...r.voos.map(q => q.dist)), r.queda]); } ok(`${n} em duas velocidades`, d[1][1] > d[0][1] + .5, d.map(q => `${q[0]} m/s → ${q[1].toFixed(1)} m ${q[2]}`).join('; ')); } };
if (parte === 'saltos') { const p = await abrir(); let r;
await saltos(p, [['Duplo 1 com tábuas', 29.4, 0, [4, 9]], ['Mesa isolada', 41.4, 0, [5, 11]], ['Duplo 2', 46.2, 1, [5, 11]]]);
// trecho apertado
await p.evaluate(() => window.pepe.largar(window.pepe.sDeT(74.8), 5)); r = await guiar(p, q => q.t > 80.5, { vmax: 7, limite: 25 }); ok('corredor apertado', r.t > 80.5, `quedas ${r.quedas}`);
}
// descida inteira com teclado e freio assistido, medindo quadros
if (parte === 'descida') { const p = await abrir(); await marca(p, 'assistido'); await p.click('#correr');
let r = await guiar(p, () => false, { fotos: [12.3, 23, 27, 29.4, 41, 46, 52.3, 57, 68, 73, 77.2, 87, 98, 106, 109, 120], limite: 220 }); ok('descida completa no teclado até a estrada', r.e === 'fim', `${r.c.toFixed(2)} s, quedas ${r.quedas}, voltas com T ${r.voltas}, t ${r.t.toFixed(1)}`); await p.screenshot({ path: `${dir}/fim.png` });
ok('recorde guardado neste modo', (await p.evaluate(() => Object.keys(localStorage).filter(k => k.includes('recorde')).join())).includes('assistido')); await p.keyboard.press('r'); await espera(200); r = await est(p); ok('R recomeça depois da chegada', r.e === 'corrida' && r.c === 0); }
if (parte === 'quadros') { const p = await abrir(); await marca(p, 'assistido'); for (const [n, t, fim] of [['jumpline', 10, 20], ['mata', 47, 57], ['corredor', 73, 82], ['descampado', 86, 97]]) { await p.evaluate(t => { window.pepe.largar(window.pepe.sDeT(t), 6); window.qd = []; const v = window.vez = (window.vez ?? 0) + 1; let u = 0; const f = a => { if (u) window.qd.push(a - u); u = a; if (v === window.vez) requestAnimationFrame(f); }; requestAnimationFrame(f); }, t); await guiar(p, q => q.t > fim, { limite: 14 }); const q = await p.evaluate(() => { const a = window.qd.slice(5).sort((x, y) => x - y), z = f => a[Math.floor(a.length * f)], i = window.pepe.rend.info.render; return { n: a.length, media: Math.round(1000 / (a.reduce((x, y) => x + y, 0) / a.length)), p99: +z(.99).toFixed(1), max: +a.at(-1).toFixed(1), chamadas: i.calls, tri: i.triangles }; }); ok(`quadros em 1600x900, ${n}`, q.p99 < 16.8, JSON.stringify(q)); } }
if (parte === 'variantes') { const p2 = await abrir('?mesa4=1&duplo1=aberto'); await saltos(p2, [['Mesa 1', 12.5, 0, [4, 9]], ['Quarta mesa (variante)', 18.1, 0, [4, 9]], ['Duplo 1 aberto (variante)', 29.4, 0, [5, 11]]]);
}
writeFileSync(`testes/navegador-${parte}${process.argv[4] ?? ""}.txt`, L.join('\n') + '\n'); await b.close(); console.log(L.some(l => l.startsWith('FALHA')) ? 'HOUVE FALHA' : 'tudo passou');
