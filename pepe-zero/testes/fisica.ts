import { writeFileSync } from 'node:fs';
import { sDaPeca, Terreno } from '../src/pista/terreno';
import { Bike, DT, LATERAL, freioAssistido, type Comando } from '../src/fisica/bike';
import { ponto, sDeT, tDeS } from '../src/pista/eixo';
let falhas = 0; const linhas: string[] = [];
const ok = (n: string, c: boolean, d = '') => { const l = `${c ? 'ok   ' : 'FALHA'} ${n}${d ? ' | ' + d : ''}`; console.log(l); linhas.push(l); if (!c) falhas++; };
let a = performance.now(); const T = new Terreno(); console.log('terreno', Math.round(performance.now() - a), 'ms');
const sim = (b: Bike, cmd: (b: Bike, t: number) => Comando, dur: number, fim: (b: Bike) => boolean = () => false) => { let t = 0; for (; t < dur; t += DT) { b.passo(cmd(b, t)); if (b.queda || fim(b)) break; } return t; };
/** Piloto de teste (não vai para o jogo): mira um ponto à frente. */
export const piloto = (lTeste = 0, vmax = 99) => (b: Bike): Comando => { const d = 2.2 + b.vel * .42, p = ponto(b.proj.s + d, lTeste), al = Math.atan2(p.x - b.x, -(p.z - b.z)) - b.yaw, e = Math.atan2(Math.sin(al), Math.cos(al)), del = Math.atan(2 * 1.22 * Math.sin(e) / d), m = Math.min(.62, Math.atan(1.22 * LATERAL / Math.max(b.vel ** 2, 4))); return { pedal: b.vel < vmax ? 1 : 0, direcao: Math.max(-1, Math.min(1, del / m)), freio: Math.max(freioAssistido(b), b.vel > vmax ? .6 : 0) }; };

// 1. malha e colisão
{ let m = 0; for (let s = 6; s < 1000; s += .37) { const p = ponto(s, Math.sin(s) * 1.2); m = Math.max(m, Math.abs(T.malha(p.x, p.z) - T.bruta(p.x, p.z))); } ok('malha acompanha a superfície analítica no leito', m < .2, `erro máx ${m.toFixed(3)} m`); }
{ let m = 0; for (let s = 0; s < 1000; s += .5) { const p = ponto(s, 0), q = ponto(s + .1, 0); m = Math.max(m, Math.abs(T.malha(p.x, p.z) - T.malha(q.x, q.z))); } ok('sem degraus soltos entre blocos', m < .35, `maior salto em 10 cm ${m.toFixed(3)} m`); }
// 2. orientação
{ const d = (t0: number, t1: number) => (ponto(sDeT(t1)).h - ponto(sDeT(t0)).h) * 57.3; const g = [['curva 1 direita ~90', d(25.4, 28.2), 90], ['curva 2 esquerda ~80', d(42.4, 46.6), -80], ['curva 3 esquerda 90', d(47.6, 49.8), -90], ['curva 4 direita', d(66.2, 70), 130]] as const; for (const [n, v, e] of g) ok(n, Math.sign(v) === Math.sign(e) && Math.abs(v - e) < 30, `${v.toFixed(0)}°`); const p = ponto(0, 1); ok('direita do piloto é +X na largada', p.x > 0); }
// 3. parado
{ const b = new Bike(T); b.por(150); b.t; const y = b.y; sim(b, () => ({ pedal: 0, direcao: 0, freio: 1 }), 1.5); ok('parado com freio, suspensão assenta', Math.abs(b.y - y) < .12 && !b.queda, `dy ${(b.y - y).toFixed(3)}`); }
// 4. esterço nos dois sentidos
for (const d of [-1, 1]) { const b = new Bike(T); b.por(sDeT(20.3), 6); const h = b.yaw; sim(b, () => ({ pedal: 0, direcao: d, freio: 0 }), .5); ok(`esterço ${d > 0 ? 'direita' : 'esquerda'}`, Math.sign(b.yaw - h) === d, `${((b.yaw - h) * 57.3).toFixed(0)}°`); }
// 4b. resposta da bike em terra
{ const reta = sDeT(20.3), b = new Bike(T); b.por(reta, 0); const t = sim(b, piloto(0, 99), 6, b => b.vel >= 7); ok('arranca de 0 a 25 km/h em menos de 2,2 s', t < 2.2, `${t.toFixed(2)} s`); }
{ const b = new Bike(T); b.por(sDeT(20.3), 9); const s = b.proj.s, t = sim(b, () => ({ pedal: 0, direcao: 0, freio: 1 }), 4, b => b.vel < .4); ok('freia de 32 km/h em menos de 7 m', b.proj.s - s < 7 && !b.queda, `${(b.proj.s - s).toFixed(1)} m, ${t.toFixed(2)} s`); }
for (const v of [5, 8]) { const b = new Bike(T); b.por(sDeT(20.3), v); let esc = 0; /* na roda de trás, que não esterça */ sim(b, () => ({ pedal: 0, direcao: 1, freio: 0 }), .7, b => { const m = Math.hypot(b.vx, b.vz); if (!b.noAr) esc = Math.max(esc, Math.abs(Math.asin((b.vx * Math.cos(b.yaw) + b.vz * Math.sin(b.yaw) - b.wy * .61) / Math.max(m, .1)))); return false; }); ok(`curva no limite a ${v} m/s sem sair de lado`, esc * 57.3 < 12, `maior ângulo de escorregamento ${(esc * 57.3).toFixed(1)}°`); }
// 4c. frear não roda a bike: compara com a mesma curva sem freio, na pista inteira
{ const g = (x: number) => Math.atan2(Math.sin(x), Math.cos(x)) * 57.3; for (const [nome, dur, dir, lim] of [['toque no freio, reto', .15, 0, 4], ['toque no freio, em curva', .15, .6, 10], ['freada longa, reto', 1.2, 0, 8], ['freada longa, em curva', 1.2, .6, 25]] as const) { const r: number[] = []; for (const v of [6, 10]) for (let t = 18; t < 118; t += 2.6) { const f = [0, 1].map(k => { const b = new Bike(T); b.por(sDeT(t), v); const h = b.yaw; sim(b, (_, q) => ({ pedal: 0, direcao: dir, freio: k && q > .2 && q < .2 + dur ? 1 : 0 }), 1.4); return g(b.yaw - h); }); r.push(Math.abs(g((f[1] - f[0]) / 57.3))); } r.sort((a, b) => a - b); const p90 = r[Math.floor(r.length * .9)]; ok(`${nome}: a bike não roda`, p90 < lim, `giro a mais: metade até ${r[r.length >> 1].toFixed(0)}°, 90% até ${p90.toFixed(0)}°, pior ${r.at(-1)!.toFixed(0)}°`); } }
{ const b = new Bike(T); b.por(sDeT(20.3), 7); sim(b, (_, t) => ({ pedal: 0, direcao: 0, freio: t < .15 ? 1 : 0 }), .5); ok('toque no freio tira só um pouco de velocidade', b.vel > 6 && b.vel < 7.2, `25 → ${(b.vel * 3.6).toFixed(0)} km/h`); }
// 5. cada salto em duas velocidades
for (const [nome, t, l, lento, rapido] of [['Mesa 1', 12.35, 0, 5, 10], ['Mesa 2', 14.15, 0, 5, 10], ['Mesa 3', 16.05, 0, 5, 10], ['Duplo 1', 29.2, 0, 5, 9.5], ['Mesa isolada', 41.2, 0, 6, 12], ['Duplo 2', 46, 1, 5, 9.5], ['Rampa cinza', 106.1, 0, 5, 9]] as const) {
  const r = [lento, rapido].map(v => { const b = new Bike(T); b.por(sDaPeca(t) - (nome === 'Mesa isolada' ? 9 : 5.2), v, l); sim(b, piloto(l, v), 2.2); const s0 = sDaPeca(t), f = b.voos.filter(q => q.s > s0 - 3 && q.s < s0 + 3).sort((x, y) => y.dist - x.dist)[0]; return { d: f?.dist ?? 0, t: f?.t ?? 0, q: b.queda, imp: b.impacto }; });
  ok(`${nome}: voo depende da velocidade`, r[1].d > r[0].d + .8, r.map((x, i) => `${[lento, rapido][i]} m/s → ${x.d.toFixed(1)} m, ${x.t.toFixed(2)} s ${x.q}`).join('  '));
}
for (const [nome, t, l, vao] of [['Duplo 1', 29.2, 0, 4.4], ['Duplo 2', 46, 1, 3.6]] as const) { const [curto, longo] = [7, 11].map(v => { const b = new Bike(T); b.por(sDaPeca(t) - 5.2, v, l); sim(b, b => ({ ...piloto(l, v)(b), freio: 0 }), 2); return { d: Math.max(0, ...b.voos.map(q => q.dist)), q: b.queda }; }); ok(`${nome}: curto a 7 m/s, passa o vão a 11 m/s`, curto.d < vao && longo.d > vao && !longo.q, `vão ${vao} m, ${curto.d.toFixed(1)} m ${curto.q}, ${longo.d.toFixed(1)} m`); }
// 6. só W
{ const b = new Bike(T); let fora = -1; sim(b, b => { if (fora < 0 && b.proj.s > 5 && Math.abs(b.proj.l) > T.larg(b.proj.s) / 2 + .8 && !b.noAr) fora = b.proj.s; return { pedal: 1, direcao: 0, freio: 0 }; }, 60); ok('segurando só W sai da linha', fora > 0 && fora < sDeT(29), `sai em t≈${tDeS(fora).toFixed(1)} do vídeo, fim: ${b.queda || 'parou'}`); }
// 6b. ponto seguro: de qualquer ponto de volta dá para seguir, inclusive depois de parar no vão
{ const ruins: string[] = []; for (const q of T.pecas) if (['duplo', 'mesa', 'degrau'].includes(q.o.tipo)) { const b = new Bike(T); b.por(q.a - 12, 4); sim(b, piloto(0, 4), 30, b => b.proj.s > q.s + .8); b.por(b.seguroS, 5); const s0 = b.proj.s; if (s0 > q.a - 2) ruins.push(`${q.o.nome} guarda ponto no salto`); const t = sim(b, piloto(), 12, b => b.proj.s > q.b + 2); if (b.proj.s < q.b + 2) ruins.push(`${q.o.nome} trava ${t.toFixed(0)}s ${b.queda}`); } ok('voltar ao ponto seguro sempre deixa seguir', !ruins.length, ruins.join('; ')); }
// 7. descida completa com o piloto de teste
{ let q = 0; const b = new Bike(T); const tr: string[] = []; let tot = 0; for (let k = 0; k < 40 && b.proj.s < sDeT(121.2); k++) { tot += sim(b, piloto(), 240, b => b.proj.s > sDeT(121.2)); if (b.queda) { q++; tr.push(`${b.queda}@${tDeS(b.proj.s).toFixed(1)}`); b.por(b.seguroS, 3); } else if (b.proj.s < sDeT(121.2)) { tr.push(`parou@${tDeS(b.proj.s).toFixed(1)}`); break; } } ok('percurso inteiro é pilotável até a estrada', b.proj.s > sDeT(121), `${tot.toFixed(1)} s, quedas ${q} ${tr.join(' ')}`); ok('piloto de teste termina com no máximo 2 quedas', q <= 2); }
writeFileSync(new URL('./resultado.txt', import.meta.url), linhas.join('\n') + '\n');
console.log(falhas ? `${falhas} falha(s)` : 'tudo passou'); process.exit(falhas ? 1 : 0);
