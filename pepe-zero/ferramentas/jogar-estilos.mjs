// Descidas completas com três jeitos de pilotar, em todas as bikes, no seco e na lama, com a piazada junto.
// Uso: node ferramentas/jogar-estilos.mjs pasta medroso|mediano|pro. Os três podem rodar juntos.
// O relógio é artificial (60 quadros por segundo de jogo), então cada descida leva poucos segundos. O piloto só aperta teclas.
import puppeteer from 'puppeteer-core'; import { mkdirSync, writeFileSync } from 'node:fs';
const dir = process.argv[2] ?? 'capturas', estilo = process.argv[3] ?? 'mediano'; mkdirSync(dir, { recursive: true });
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio'] }); let falhas = 0;
try { const p = await b.newPage(); await p.setViewport({ width: 960, height: 540 }); p.on('pageerror', e => { falhas++; console.log('FALHA erro na página', e.message); }); await p.goto('http://127.0.0.1:5190/?captura'); await p.waitForFunction('window.pepe', { timeout: 90000 });
  const n = await p.$$eval('#bikes input[type=radio]', l => l.length); await p.evaluate(() => { Math.random = () => .9; window.desenha = pepe.imagem.render.bind(pepe.imagem); pepe.imagem.render = () => {}; window.rel = 1000; });
  for (let i = 0; i < n; i++) for (const chuva of [false, true]) {
    const bike = await p.evaluate(async (i, chuva) => { const r = document.querySelectorAll('#bikes input[type=radio]')[i]; if (!r.checked) r.click(); pepe.op.chuva = chuva; pepe.op.assistido = false; pepe.op.piazada = false; const z = document.querySelector('#piazada'); if (z.checked) z.click(); z.click(); await new Promise(r => setTimeout(r, 900)); pepe.tempo(); return pepe.op.bike; }, i, chuva);
    const r = await p.evaluate(async (estilo, semente, foto) => {
      const { Computador, ESTILOS } = await import('/src/jogo/computador.ts'), c = new Computador(ESTILOS[estilo], semente), P = pepe, baixo = {}, onde = []; let caiu = false, fotos = [], voltas = 0, t0 = performance.now(), parado = 0, ruim = '';
      const tecla = (k, d) => { if (!!baixo[k] === d) return; baixo[k] = d; dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { key: k, bubbles: true })); };
      P.largar(); for (let q = 0; q < 60 * 400; q++) {
        let m; for (let k = 0; k < 4; k++) m = c.comando(P.bike); tecla('w', m.pedal > .3); tecla('a', m.direcao < -.3); tecla('d', m.direcao > .3); tecla('ArrowDown', m.freio > .3);
        P.quadro(window.rel += 1000 / 60); const B = P.bike; if (![B.x, B.y, B.z, B.yaw, ...P.piazada.gente.map(a => a.b.x + a.b.y)].every(Number.isFinite)) { ruim = 'número inválido'; break; }
        if (B.queda && !caiu) { onde.push(`${B.queda} aos ${P.tDeS(B.proj.s).toFixed(0)}`); if (fotos.length < 1 && foto) { for (let k = 0; k < 44; k++) P.quadro(window.rel += 1000 / 60); desenha(P.mundo.cena, P.cam, 0, P.mundo.exposicao(B.x, B.z)); fotos.push(P.rend.domElement.toDataURL('image/jpeg', .8)); } } caiu = !!B.queda;
        parado = B.vel < .5 && P.crono() > 1 && !B.queda ? parado + 1 : 0; if (parado > 100) { parado = 0; voltas++; onde.push(`trancou aos ${P.tDeS(B.proj.s).toFixed(1)}`); tecla('t', true); tecla('t', false); }
        if (P.estado() !== 'corrida') break; }
      for (const k in baixo) tecla(k, false); return { fim: P.estado(), total: P.crono(), quedas: P.quedas(), onde, voltas, texto: document.querySelector('#fim-texto').textContent, turma: P.piazada.gente.map(a => `${a.nome} ${a.fim ? a.fim.toFixed(0) + ' s' : 'no metro ' + a.b.proj.s.toFixed(0)}`), ruim, levou: ((performance.now() - t0) / 1000).toFixed(1), fotos };
    }, estilo, 7 + i, true);
    r.fotos.forEach((f, k) => writeFileSync(`${dir}/${estilo}-${bike}-${chuva ? 'lama' : 'seco'}-${k}.jpg`, Buffer.from(f.split(',')[1], 'base64'))); const bom = r.fim === 'fim' && !r.ruim; if (!bom) falhas++;
    console.log(`${bom ? 'ok   ' : 'FALHA'} ${estilo} ${bike} ${chuva ? 'lama' : 'seco'} | ${r.total.toFixed(1)} s, quedas ${r.quedas} [${r.onde}], voltas ${r.voltas} ${r.ruim} | ${r.turma.join(', ')} | ${r.levou} s de prova | ${r.texto}`); }
} finally { await b.close(); } process.exitCode = falhas ? 1 : 0;
