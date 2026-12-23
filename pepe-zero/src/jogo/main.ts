import * as THREE from 'three';
import { Terreno } from '../pista/terreno';
import { alturaCamera, parciais, setores, tChegada } from '../pista/dados';
import { arfagemCamera, declividade, desvioCamera, ponto, projetar, sDeT, tDeS } from '../pista/eixo';
import { Bike, CURSO, DT, freioAssistido, type Comando } from '../fisica/bike';
import { Mundo } from '../cena/mundo';
import { Bike3D } from '../cena/bike3d';
import { carregarArte } from '../cena/arte';
import { Imagem } from '../cena/imagem';
import { Particulas } from '../cena/particulas';
import { Som } from './som';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, marca = (id: string) => $<HTMLInputElement>(id);
const url = new URLSearchParams(location.search), captura = url.has('captura');
/** Tela de toque: botões na tela, pedalada automática e gráficos leves até a pessoa escolher outra coisa. */
const toque = url.has('toque') || matchMedia('(hover: none) and (pointer: coarse)').matches;
const ler = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } }, gravar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navegação privada */ } };
const padrao = { assistido: false, estavel: true, mudo: false, leve: toque, gopro: true }, op = { ...padrao, ...ler<Partial<typeof padrao>>('pepe-zero.opcoes', {}) }, leve = url.has('leve') || (!url.has('alto') && !!op.leve);
type Estado = 'menu' | 'corrida' | 'pausa' | 'inspecao' | 'fim';
interface Recorde { total: number; parciais: number[] }

const rend = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('tela'), antialias: leve, powerPreference: 'high-performance', preserveDrawingBuffer: captura });
rend.info.autoReset = false; rend.shadowMap.enabled = true; rend.shadowMap.type = THREE.PCFShadowMap; rend.setPixelRatio(Math.min(devicePixelRatio, leve ? 1 : 1.5));
const cam = new THREE.PerspectiveCamera(80, 1, .06, 900); cam.rotation.order = 'YXZ';
const ajusta = () => { rend.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', ajusta); ajusta();
const arte = await carregarArte(f => { $('estado').textContent = `Carregando a pista: ${Math.round(f * 100)}%`; }).catch(e => { $('estado').textContent = 'Não consegui carregar as imagens da pista. Recarregue a página.'; throw e; });
$('estado').textContent = 'Montando a pista'; await new Promise(r => setTimeout(r, 30));
const t0 = performance.now(), imagem = new Imagem(rend, leve), terreno = new Terreno(), mundo = new Mundo(terreno, arte, leve, rend), bike = new Bike(terreno), modelo = new Bike3D(), som = new Som();
mundo.cena.add(cam); mundo.cena.add(modelo.raiz); const particulas = new Particulas(terreno, leve); mundo.cena.add(particulas.pontos); const montagem = performance.now() - t0;

let estado: Estado = 'menu', crono = 0, largou = false, prox = 0, minhas: number[] = [], quedas = 0, treino = false, acum = 0, ultimo = 0, camPitch = -.2, camLean = 0, camY = 0, quedaT = 0, inspS = 0, inspAlt = alturaCamera, cima = false, olhar = 0, corpoZ = 0, corpoV = 0, batida = 0, golpe = 0, preso = 0;
let fase = 0, balanco = 0, treme = 0, compAntes = 0, direcao = 0;
/** O que se vê fica entre os dois últimos passos da física; sem isso cada quadro anda 1 ou 2 passos e a imagem treme. */
const vis = Object.create(bike) as Bike, MEXE = ['x', 'y', 'z', 'yaw', 'pitch', 'lean', 'guidao', 'whip', 'vy'] as const, de = { b: {} as Record<string, number>, f: { ...bike.frente }, t: { ...bike.tras } };
const guarda = () => { for (const k of MEXE) de.b[k] = bike[k]; Object.assign(de.f, bike.frente); Object.assign(de.t, bike.tras); };
function suaviza(f: number) { for (const k of MEXE) vis[k] = de.b[k] + (bike[k] - de.b[k]) * f; const m = (a: typeof de.f, b: typeof de.f) => ({ ...b, comp: a.comp + (b.comp - a.comp) * f, giro: a.giro + (b.giro - a.giro) * f }); vis.frente = m(de.f, bike.frente); vis.tras = m(de.t, bike.tras); }
guarda();
const teclas = new Set<string>();
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const chaveRec = () => `pepe-zero.recorde.${op.assistido ? 'assistido' : 'livre'}.v6`;
const recorde = () => ler<Recorde | null>(chaveRec(), null);
const mostraRec = () => { const r = recorde(); $('recorde').textContent = r ? `Recorde neste modo: ${fmt(r.total)}` : 'Sem recorde neste modo ainda.'; };
const aviso = (s: string) => { $('aviso').textContent = s; };
function mudar(e: Estado) { estado = e; $('menu').hidden = !(e === 'menu' || e === 'pausa' || e === 'fim'); $('hud').hidden = !(e === 'corrida' || e === 'fim'); $('legenda').hidden = e !== 'inspecao'; $('continuar').hidden = e !== 'pausa'; $('toque').hidden = !toque || e !== 'corrida'; modelo.raiz.visible = e !== 'inspecao' && !captura; if (e !== 'corrida') som.silenciar(); if (e === 'pausa') $('estado').textContent = `Pausado em ${fmt(crono)}`; mostraRec(); teclas.clear(); (document.activeElement as HTMLElement)?.blur(); }
/** Nada da volta anterior passa para a nova: queda em curso, aviso, câmera, pedalada e tempo do último quadro começam do zero. */
function largar(s = -4.3, v = 0, l = 0) { particulas.limpar(); bike.por(s, v, l); guarda(); crono = quedaT = preso = batida = golpe = direcao = camLean = olhar = fase = balanco = ultimo = 0; minhas = []; prox = 0; quedas = 0; largou = false; voltaS = -99; treino = s > 0; while (treino && prox < parciais.length && sDeT(parciais[prox]) < s) { minhas.push(NaN); prox++; } acum = 0; camY = bike.y; corpoV = corpoZ = 0; camPitch = -.2; $('parcial').textContent = ''; aviso(treino || toque ? '' : 'W para largar'); modelo.vitrine(false); som.iniciar(); mudar('corrida'); }
function inspecionar(s: number) { inspS = Math.max(-5, Math.min(sDeT(122), s)); cima = false; mudar('inspecao'); }
setores.forEach(o => { const b = document.createElement('button'); b.textContent = `${o.n}. ${o.nome}`; b.onclick = () => inspecionar(sDeT(o.t)); $('setores').append(b); });
/** ?setor=7 vem do mapa do site: larga uns metros antes do trecho, em treino. */
const daqui = setores.find(o => o.n > 1 && o.n === Number(url.get('setor'))), comecar = () => { if (!daqui) return largar(); const s = Math.max(1, sDeT(daqui.t) - 9), salto = terreno.pecas.find(q => (q.o.tipo === 'duplo' || q.o.tipo === 'mesa') && s > q.a - 1 && s < q.b); largar(salto ? salto.b + 1 : s, 5); /* nunca dentro do vão de um salto */ }; if (daqui) $('correr').textContent = `Descer de ${daqui.nome.split(' •')[0]}`;
$('correr').onclick = comecar; $('continuar').onclick = () => { som.iniciar(); ultimo = 0; mudar('corrida'); };
for (const k of ['assistido', 'estavel', 'mudo', 'gopro'] as const) { marca(k).checked = op[k]; marca(k).onchange = () => { op[k] = marca(k).checked; som.mudo = op.mudo; imagem.lente = op.gopro && !captura; if (k === 'assistido' && estado === 'pausa') treino = true; gravar('pepe-zero.opcoes', op); mostraRec(); }; } som.mudo = op.mudo; imagem.lente = op.gopro && !captura || url.has('gopro');
marca('leve').checked = leve; marca('leve').onchange = () => { op.leve = marca('leve').checked; gravar('pepe-zero.opcoes', op); 
  // a escolha no menu vale mais que ?leve ou ?alto: tira os dois do endereço e mantém o resto
  const q = location.search.slice(1).split('&').filter(x => x && !/^(leve|alto)(=|$)/.test(x)).join('&'); history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); location.reload(); };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (estado === 'corrida' || estado === 'inspecao') if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.repeat) return; teclas.add(k);
  if (k === 'escape') { if (estado === 'corrida') mudar('pausa'); else if (estado === 'pausa') { ultimo = 0; mudar('corrida'); } else if (estado === 'inspecao') { mudar('menu'); $('estado').textContent = 'Pronto.'; } }
  if (k === 'r' && (estado === 'corrida' || estado === 'fim' || estado === 'pausa')) comecar();
  if (k === 't' && estado === 'corrida') voltar(); if (estado === 'inspecao') { if (k === 'v') cima = !cima; if (k === 'b') largar(inspS, 4); }
});
addEventListener('keyup', e => teclas.delete(e.key.toLowerCase())); const saiu = () => { teclas.clear(); if (estado === 'corrida' && !captura) mudar('pausa'); }; addEventListener('blur', saiu); document.addEventListener('visibilitychange', () => { if (document.hidden) saiu(); });
let voltaS = -99;
/** Volta ao último ponto seguro. Se o jogador trava de novo ali perto, recua mais 8 m. */
function voltar() { preso = 0; const s = Math.abs(bike.seguroS - voltaS) < 3 && bike.proj.s < voltaS + 14 ? Math.max(-4.3, voltaS - 8) : bike.seguroS; voltaS = s; bike.por(s, s > 6 ? 5 : 0); guarda(); quedaT = 0; camY = bike.y; corpoV = corpoZ = 0; aviso(''); if (largou) quedas++; }
const tem = (...k: string[]) => k.some(x => teclas.has(x));
/** No toque a bike pedala sozinha enquanto nenhum freio está apertado: sobra um polegar para a direção e outro para os freios. */
const pedala = () => tem('w', 'arrowup') || (toque && !tem('s', ' ', 'arrowdown'));
document.body.classList.toggle('no-toque', toque);
for (const b of document.querySelectorAll<HTMLButtonElement>('#toque [data-tecla]')) { const k = b.dataset.tecla === 'espaco' ? ' ' : b.dataset.tecla!, solta = () => { teclas.delete(k); b.classList.remove('apertado'); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); teclas.add(k); b.classList.add('apertado'); }); for (const f of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) b.addEventListener(f, solta); b.addEventListener('contextmenu', e => e.preventDefault()); }
$('toque-pausa').onclick = () => mudar('pausa'); $('toque-voltar').onclick = () => { if (estado === 'corrida') voltar(); };
// dentro do site o jogo mora em /jogar/, e o menu ganha o caminho de volta
if (/\/jogar\/(index\.html)?$/.test(location.pathname)) $('site').hidden = false;
// Botões do mouse: esquerdo freia na frente, direito atrás. Soltar fora da tela também libera.
const tela = $('tela'); tela.addEventListener('contextmenu', e => { if (estado === 'corrida') e.preventDefault(); });
tela.addEventListener('mousedown', e => { if (estado !== 'corrida' || (e.button !== 0 && e.button !== 2)) return; e.preventDefault(); teclas.add(e.button === 0 ? 'mouse-frente' : 'mouse-tras'); });
addEventListener('mouseup', e => { if (e.button === 0) teclas.delete('mouse-frente'); if (e.button === 2) teclas.delete('mouse-tras'); });
const barras = [[$('pressao-frente'), 'frente'], [$('pressao-tras'), 'tras']] as const;
/** Quanto cada manete está apertado; a barra muda de cor quando a roda trava. */
const mostrarFreios = () => { for (const [b, k] of barras) { b.style.transform = `scaleX(${bike[k].pressao.toFixed(3)})`; b.classList.toggle('travada', bike[k].bloqueio > .6); } };
function comando(dt: number): Comando { const alvo = (tem('d', 'arrowright') ? 1 : 0) - (tem('a', 'arrowleft') ? 1 : 0); /* o peso da bike já segura o movimento na física; aqui só tira o degrau da tecla */ direcao += (alvo - direcao) * Math.min(1, dt * 20); const f = tem('arrowdown') ? 1 : 0; return { pedal: pedala() ? 1 : 0, direcao, dianteiro: +tem('s', 'mouse-frente'), traseiro: +tem(' ', 'mouse-tras'), freio: Math.max(f, op.assistido ? freioAssistido(bike) : 0) }; }
const NOMES: Record<string, string> = { tronco: 'Pegou a árvore', aterrissagem: 'Recepção forte demais', tombo: 'Capotou', frente: 'Perdeu a frente', fora: 'Saiu da pista' };
/** real: tempo que passou de verdade desde o último quadro. A física simula no máximo 0,1 s por quadro; numa travada o resto entra só no relógio, para não dar vantagem. */
function corrida(real: number) {
  if (quedaT > 0) { quedaT -= real; if (largou) crono += real; if (quedaT <= 0) { voltar(); return; } acum += Math.min(real, .1); while (acum >= DT) { acum -= DT; guarda(); bike.passo(comando(DT)); } return; }
  const dt = Math.min(real, .1), perdido = real - dt, corria = largou; if (corria) crono += perdido; acum += dt;
  while (acum >= DT) { acum -= DT; const ar = bike.noAr; guarda(); bike.passo(comando(DT)); if (ar > .15 && !bike.noAr) { golpe = Math.min(.12, bike.impacto * .02); som.batida(bike.impacto); }
    if (!largou && bike.proj.s > -3.2) { largou = true; aviso(''); } if (largou) crono += DT;
    if (largou) { const antes = preso; preso = bike.vel < .5 && pedala() ? preso + DT : 0; if (preso > 1.5 && antes <= 1.5) aviso(toque ? 'Travou? Toque em Voltar' : 'Travou? T volta ao último ponto seguro'); if (!preso && antes > 1.5) aviso(''); }
    if (bike.queda) { quedaT = 1; aviso(NOMES[bike.queda]); break; }
    if (prox < parciais.length && bike.proj.s >= sDeT(parciais[prox])) { minhas.push(crono); const r = recorde(); if (!treino) { const d = r ? crono - r.parciais[prox] : NaN; $('parcial').textContent = `Parcial ${prox + 1}  ${fmt(crono)}${Number.isFinite(d) ? `  ${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', ',')}` : ''}`; } prox++; }
    if (bike.proj.s >= sDeT(tChegada)) { const r = recorde(), novo = !treino && (!r || crono < r.total); if (novo) gravar(chaveRec(), { total: crono, parciais: minhas }); mudar('fim'); $('estado').textContent = treino ? `Trecho em ${fmt(crono)}. Treino não vale recorde.` : `${fmt(crono)}${novo ? ', recorde neste modo' : ''}. Quedas: ${quedas}.`; aviso(''); break; } }
  if (!corria && largou) crono += perdido;
}
let filmagem: ((c: THREE.PerspectiveCamera, b: Bike) => void) | null = null;
function camera(dt: number) {
  if (estado === 'inspecao') { const v = (tem('shift') ? 22 : 7) * dt; if (tem('d', 'arrowright', 'arrowup')) inspS += v; if (tem('a', 'arrowleft', 'arrowdown')) inspS -= v; if (tem('w')) inspAlt = Math.min(12, inspAlt + dt * 2); if (tem('s')) inspAlt = Math.max(.6, inspAlt - dt * 2); inspS = Math.max(-5, Math.min(sDeT(122), inspS)); const p = ponto(inspS), q = projetar(p.x, p.z), y = terreno.chao(p.x, p.z, q), t = tDeS(inspS), se = [...setores].reverse().find(o => t >= o.t - .05) ?? setores[0], cf = cam.fov; if (cima) { cam.position.set(p.x, y + 55, p.z); cam.rotation.set(-Math.PI / 2 + .001, -p.h, 0); } else { cam.position.set(p.x, y + inspAlt, p.z); cam.rotation.set(-.32, -p.h, 0); } cam.fov = 80; if (cf !== 80) cam.updateProjectionMatrix(); $('legenda').textContent = `Setor ${se.n}, ${se.nome}. Vídeo da run em ${t.toFixed(1).replace('.', ',')} s, metro ${Math.max(0, inspS).toFixed(0)}. Esc volta.`; mundo.seguirSol(p.x, p.y, p.z, p.h); return; }
  if (estado === 'menu') { const p = ponto(-5.2, .35), y = terreno.chao(p.x, p.z, projetar(p.x, p.z)); cam.position.set(p.x, y + 1.75, p.z); cam.rotation.set(-.2, -p.h + .06 + Math.sin(performance.now() / 4000) * .02, 0); mundo.seguirSol(p.x, p.y, p.z, p.h); modelo.vitrine(true); const m = ponto(-3.1, .55); modelo.raiz.position.set(m.x, terreno.chao(m.x, m.z, projetar(m.x, m.z)), m.z); modelo.raiz.rotation.set(0, -m.h + .95, 0, 'YXZ'); modelo.atualizar(null, dt, -.3); return; }
  suaviza(estado === 'corrida' ? acum / DT : 1);
  modelo.soltar(!!bike.queda); const est = op.estavel, a = 1 - Math.exp(-dt * (est ? 7 : 22)); /* o pouso afunda a cabeça em uns 40 ms; de um quadro para o outro virava um tranco */ golpe *= Math.exp(-dt * 8); batida += (golpe - batida) * (1 - Math.exp(-dt * 30)); camPitch += (vis.pitch * (est ? .75 : 1) - .42 - camPitch) * a; camLean += (vis.lean * (est ? .5 : .75) - camLean) * a; 
  // O corpo é solto da bike: freando vai para trás, pedalando avança, e as pernas absorvem o chão.
  corpoZ += (Math.max(-.09, Math.min(.12, -vis.along * .022)) - corpoZ) * (1 - Math.exp(-dt * 5));
  for (let q = dt; q > 0; q -= .004) { const h2 = Math.min(q, .004), w = est ? 13 : 17; corpoV += ((vis.y - camY) * w * w - (corpoV - vis.vy) * 2 * .75 * w) * h2; camY += corpoV * h2; } const folga = camY - vis.y; if (Math.abs(folga) > .2) { camY = vis.y + Math.sign(folga) * .2; corpoV = vis.vy; }
  // o balanço da pedalada soma ângulo a cada quadro; multiplicar o relógio pela cadência fazia a bike tremer na arrancada
  fase += dt * Math.min(11, 3 + vis.vel * .8); balanco += ((vis.pedalando && !vis.noAr ? 1 : 0) - balanco) * (1 - Math.exp(-dt * 6));
  /* o piloto olha para onde quer ir antes de a bike virar */ olhar += (vis.guidao * .35 + direcao * .07 - olhar) * (1 - Math.exp(-dt * 5)); const h = vis.yaw, r = .04 + corpoZ, corpoL = vis.lean * .78, inc = vis.lean * 1.05 + Math.sin(fase) * .03 * balanco, sq = quedaT > 0 ? (1 - quedaT) * .8 : 0;
  /* a cabeça vai junto com a bike para dentro da curva */ const lado = Math.sin(corpoL) * 1.12;
  cam.position.set(vis.x - Math.sin(h) * r + Math.cos(h) * lado, camY + alturaCamera - .18 - batida - sq - (1 - Math.cos(corpoL)) * 1.1, vis.z + Math.cos(h) * r + Math.sin(h) * lado); cam.rotation.set(camPitch, -h - olhar - vis.whip * .22, -camLean - sq * .9 * (Math.sign(vis.lean) || 1) /* a cabeça cai para o lado da bike */);
  // câmera no capacete: o chão ruim chega como um tremor curto, e o estabilizador tira a maior parte
  if (imagem.lente && dt > 0) { const c = vis.frente.comp + vis.tras.comp, bate = estado === 'corrida' ? Math.min(1, Math.abs(c - compAntes) / dt / 1.6) : 0; compAntes = c; treme += (bate - treme) * (1 - Math.exp(-dt * (bate > treme ? 18 : 5))); const T = ultimo / 1000, k = treme * (est ? .0045 : .011); cam.rotation.x += k * (Math.sin(T * 57) + .6 * Math.sin(T * 91 + 1)); cam.rotation.y += k * .7 * Math.sin(T * 43 + 2); cam.rotation.z += k * 1.1 * Math.sin(T * 37 + 4); }
  const fv = imagem.lente && !leve ? 105 + Math.min(5, vis.vel * .35) : 78 + Math.min(12, vis.vel * .75); if (Math.abs(fv - cam.fov) > .05) { cam.fov += (fv - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }
  const rola = vis.whip * .75, hb = h + vis.whip, sobe = 1.05 * (1 - Math.cos(rola)), vai = 1.05 * Math.sin(rola); /* no whip a bike gira pelo guidão e joga a traseira, em vez de girar pelo pneu */ modelo.raiz.position.set(vis.x - Math.cos(hb) * vai, vis.y - CURSO + sobe, vis.z - Math.sin(hb) * vai); modelo.raiz.rotation.set(vis.pitch, -hb, -inc - rola, 'YXZ'); modelo.atualizar(vis, estado === 'corrida' ? dt : 0, vis.guidao * 1.25, corpoZ, cam);
  // câmera de fora, usada nas filmagens: o piloto aparece inteiro e quem filma decide o enquadramento
  modelo.verDeFora(!!filmagem); if (filmagem) { modelo.atualizar(vis, 0, vis.guidao * 1.25, corpoZ); filmagem(cam, vis); }
  mundo.seguirSol(vis.x, vis.y, vis.z, h);
}
const quadros: number[] = []; let escala = 1, soma = 0, conta = 0, folga = 0, subidas = 0;
/** Se a placa não segura uns 85 quadros por segundo, baixa a nitidez aos poucos. Com folga por uns 3 segundos ela volta, no máximo quatro vezes, para não ficar oscilando. */
function ajustaNitidez(ms: number) { if (estado !== 'corrida' || ms > 90) return; soma += ms; if (++conta < 50) return; const m = soma / conta; soma = conta = 0; const muda = () => rend.setPixelRatio(Math.min(devicePixelRatio, leve ? 1 : 1.5) * escala); folga = m < 9.2 ? folga + 1 : 0; if (folga > 7 && escala < 1 && subidas < 4) { folga = 0; subidas++; escala = Math.min(1, escala * 1.15); muda(); } if (m > 11.8 && escala > .55) { escala = Math.max(.55, escala * Math.max(.8, Math.sqrt(10 / m))); muda(); } }
function laco(agora: number) { if (!captura) requestAnimationFrame(laco); const real = ultimo ? Math.max(0, agora - ultimo) / 1000 : 0, dt = Math.min(.1, real); if (ultimo) { quadros.push(agora - ultimo); if (!captura) ajustaNitidez(agora - ultimo); if (quadros.length > 900) quadros.shift(); } ultimo = agora; mundo.tempo(agora / 1000); /* sem quadro por mais de 2 s (computador dormiu, janela congelada) é interrupção, igual a perder o foco */ if (real > 2 && estado === 'corrida') mudar('pausa'); if (estado === 'corrida') { corrida(real); mostrarFreios(); som.atualizar(bike.vel, bike.frente.contato || bike.tras.contato, bike.derrapa); $('crono').textContent = fmt(crono); $('vel').textContent = String(Math.round(bike.vel * 3.6)); } camera(dt); particulas.atualizar(vis, estado === 'corrida' ? dt : 0, rend.domElement.height); imagem.render(mundo.cena, cam, estado === 'corrida' ? dt : 0, mundo.exposicao(cam.position.x, cam.position.z)); }
/** Interface usada pelos testes e pela comparação com os quadros da run. */
const api = {
  bike, terreno, mundo, particulas, rend, cam, imagem, modelo, quadros, montagem, largar, filmar: (f: typeof filmagem) => { filmagem = f; }, quadro: laco, sDeT, tDeS, ponto, projetar, estado: () => estado, nitidez: () => escala, crono: () => crono, quedas: () => quedas, inspecionar,
  /** Mesma posição do vídeo: tempo, desvio lateral, giro extra e arfagem da câmera em graus. */
  vista(t: number, l = 0, giro = 0, arf = arfagemCamera(t), rol = 0, alt = alturaCamera, fov = 112) { const p = ponto(sDeT(t) - .45, l), y = terreno.chao(p.x, p.z, projetar(p.x, p.z)); modelo.raiz.visible = false; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(p.x, y + alt, p.z); cam.rotation.set(arf * Math.PI / 180 - declividade(sDeT(t)), -p.h - (desvioCamera(t) + giro) * Math.PI / 180, -rol * Math.PI / 180); mundo.seguirSol(p.x, p.y, p.z, p.h); imagem.render(mundo.cena, cam, 0, mundo.exposicao(p.x, p.z)); },
};
(window as unknown as { pepe: typeof api }).pepe = api;
mundo.aquecer(() => imagem.render(mundo.cena, cam, 0, 1)); $('estado').textContent = 'Pronto.'; $<HTMLButtonElement>('correr').disabled = false; mudar('menu'); if (captura) { $('menu').hidden = true; } requestAnimationFrame(laco);
