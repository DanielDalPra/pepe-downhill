import * as THREE from 'three';
import { Terreno } from '../pista/terreno';
import { alturaCamera, parciais, setores, tChegada, variantesPadrao, type Variantes } from '../pista/dados';
import { arfagemCamera, declividade, desvioCamera, ponto, projetar, sDeT, tDeS } from '../pista/eixo';
import { Bike, DT, freioAssistido, type Comando } from '../fisica/bike';
import { Mundo } from '../cena/mundo';
import { Guidao } from '../cena/guidao';
import { Som } from './som';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, marca = (id: string) => $<HTMLInputElement>(id);
const url = new URLSearchParams(location.search), captura = url.has('captura');
const ler = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } }, gravar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navegação privada */ } };
const op = ler('pepe-zero.opcoes', { assistido: false, estavel: true, mudo: false });
const variantes: Variantes = { ...variantesPadrao, quartaMesa: url.get('mesa4') === '1', duplo1Aberto: url.get('duplo1') === 'aberto' };
type Estado = 'menu' | 'corrida' | 'pausa' | 'inspecao' | 'fim';
interface Recorde { total: number; parciais: number[] }

const rend = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('tela'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: captura });
rend.shadowMap.enabled = true; rend.shadowMap.type = THREE.PCFShadowMap; rend.toneMapping = THREE.NeutralToneMapping; rend.toneMappingExposure = .95; rend.setPixelRatio(Math.min(devicePixelRatio, 1.5));
const cam = new THREE.PerspectiveCamera(80, 1, .06, 900); cam.rotation.order = 'YXZ';
const ajusta = () => { rend.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', ajusta); ajusta();
await new Promise(r => setTimeout(r, 30));
const t0 = performance.now(), terreno = new Terreno(variantes), mundo = new Mundo(terreno), bike = new Bike(terreno), guidao = new Guidao(), som = new Som();
mundo.cena.add(cam); cam.add(guidao.raiz); const montagem = performance.now() - t0;

let estado: Estado = 'menu', crono = 0, largou = false, prox = 0, minhas: number[] = [], quedas = 0, treino = false, acum = 0, ultimo = 0, camPitch = -.2, camLean = 0, camY = 0, quedaT = 0, inspS = 0, inspAlt = alturaCamera, cima = false, olhar = 0, batida = 0, preso = 0;
const teclas = new Set<string>();
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const chaveRec = () => `pepe-zero.recorde.${op.assistido ? 'assistido' : 'livre'}.${variantes.quartaMesa ? 'm4' : 'm3'}${variantes.duplo1Aberto ? 'a' : 't'}`;
const recorde = () => ler<Recorde | null>(chaveRec(), null);
const mostraRec = () => { const r = recorde(); $('recorde').textContent = r ? `Recorde neste modo: ${fmt(r.total)}` : 'Sem recorde neste modo ainda.'; };
const aviso = (s: string) => { $('aviso').textContent = s; };
function mudar(e: Estado) { estado = e; $('menu').hidden = !(e === 'menu' || e === 'pausa' || e === 'fim'); $('hud').hidden = !(e === 'corrida' || e === 'fim'); $('legenda').hidden = e !== 'inspecao'; $('continuar').hidden = e !== 'pausa'; guidao.raiz.visible = e !== 'inspecao' && !captura; if (e !== 'corrida') som.silenciar(); if (e === 'pausa') $('estado').textContent = `Pausado em ${fmt(crono)}`; mostraRec(); teclas.clear(); (document.activeElement as HTMLElement)?.blur(); }
function largar(s = -4.3, v = 0, l = 0) { bike.por(s, v, l); crono = 0; minhas = []; prox = 0; quedas = 0; largou = false; voltaS = -99; treino = s > 0; while (treino && prox < parciais.length && sDeT(parciais[prox]) < s) { minhas.push(NaN); prox++; } acum = 0; camY = bike.y; camPitch = -.2; $('parcial').textContent = ''; aviso(treino ? '' : 'W para largar'); som.iniciar(); mudar('corrida'); }
function inspecionar(s: number) { inspS = Math.max(-5, Math.min(sDeT(122), s)); cima = false; mudar('inspecao'); }
setores.forEach(o => { const b = document.createElement('button'); b.textContent = `${o.n}. ${o.nome}`; b.onclick = () => inspecionar(sDeT(o.t)); $('setores').append(b); });
$('correr').onclick = () => largar(); $('continuar').onclick = () => { som.iniciar(); ultimo = 0; mudar('corrida'); };
for (const k of ['assistido', 'estavel', 'mudo'] as const) { marca(k).checked = op[k]; marca(k).onchange = () => { op[k] = marca(k).checked; som.mudo = op.mudo; if (k === 'assistido' && estado === 'pausa') treino = true; gravar('pepe-zero.opcoes', op); mostraRec(); }; } som.mudo = op.mudo;
marca('v4').checked = variantes.quartaMesa; marca('vd').checked = variantes.duplo1Aberto; for (const id of ['v4', 'vd']) marca(id).onchange = () => { const u = new URLSearchParams(); if (marca('v4').checked) u.set('mesa4', '1'); if (marca('vd').checked) u.set('duplo1', 'aberto'); location.search = u.toString(); };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(); if (estado === 'corrida' || estado === 'inspecao') if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.repeat) return; teclas.add(k);
  if (k === 'escape') { if (estado === 'corrida') mudar('pausa'); else if (estado === 'pausa') { ultimo = 0; mudar('corrida'); } else if (estado === 'inspecao') { mudar('menu'); $('estado').textContent = 'Pronto.'; } }
  if (k === 'r' && (estado === 'corrida' || estado === 'fim' || estado === 'pausa')) largar();
  if (k === 't' && estado === 'corrida') voltar(); if (estado === 'inspecao') { if (k === 'v') cima = !cima; if (k === 'b') largar(inspS, 4); }
});
addEventListener('keyup', e => teclas.delete(e.key.toLowerCase())); addEventListener('blur', () => { teclas.clear(); if (estado === 'corrida' && !captura) mudar('pausa'); });
let voltaS = -99;
/** Volta ao último ponto seguro. Se o jogador trava de novo ali perto, recua mais 8 m. */
function voltar() { preso = 0; const s = Math.abs(bike.seguroS - voltaS) < 3 && bike.proj.s < voltaS + 14 ? Math.max(-4.3, voltaS - 8) : bike.seguroS; voltaS = s; bike.por(s, s > 6 ? 5 : 0); quedaT = 0; camY = bike.y; aviso(''); quedas++; }
const tem = (...k: string[]) => k.some(x => teclas.has(x)); let direcao = 0;
function comando(dt: number): Comando { const alvo = (tem('d', 'arrowright') ? 1 : 0) - (tem('a', 'arrowleft') ? 1 : 0); direcao += (alvo - direcao) * Math.min(1, dt * (alvo ? 5.5 : 9)); const f = tem('s', ' ', 'arrowdown') ? 1 : 0; return { pedal: tem('w', 'arrowup') ? 1 : 0, direcao, freio: Math.max(f, op.assistido ? freioAssistido(bike) : 0) }; }
const NOMES: Record<string, string> = { tronco: 'Pegou a árvore', aterrissagem: 'Recepção forte demais', tombo: 'Capotou', fora: 'Saiu da pista' };
function corrida(dt: number) {
  if (quedaT > 0) { quedaT -= dt; crono += dt; if (quedaT <= 0) voltar(); return; }
  acum += Math.min(dt, .1);
  while (acum >= DT) { acum -= DT; const ar = bike.noAr; bike.passo(comando(DT)); if (ar > .15 && !bike.noAr) { batida = Math.min(.12, bike.impacto * .02); som.batida(bike.impacto); }
    if (!largou && bike.proj.s > -3.2) { largou = true; aviso(''); } if (largou) crono += DT;
    if (largou) { const antes = preso; preso = bike.vel < .5 && tem('w', 'arrowup') ? preso + DT : 0; if (preso > 1.5 && antes <= 1.5) aviso('Travou? T volta ao último ponto seguro'); if (!preso && antes > 1.5) aviso(''); }
    if (bike.queda) { quedaT = 1; aviso(NOMES[bike.queda]); break; }
    if (prox < parciais.length && bike.proj.s >= sDeT(parciais[prox])) { minhas.push(crono); const r = recorde(); if (!treino) { const d = r ? crono - r.parciais[prox] : NaN; $('parcial').textContent = `Parcial ${prox + 1}  ${fmt(crono)}${Number.isFinite(d) ? `  ${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', ',')}` : ''}`; } prox++; }
    if (bike.proj.s >= sDeT(tChegada)) { const r = recorde(), novo = !treino && (!r || crono < r.total); if (novo) gravar(chaveRec(), { total: crono, parciais: minhas }); mudar('fim'); $('estado').textContent = treino ? `Trecho em ${fmt(crono)}. Treino não vale recorde.` : `${fmt(crono)}${novo ? ', recorde neste modo' : ''}. Quedas: ${quedas}.`; aviso(''); break; } }
}
function camera(dt: number) {
  if (estado === 'inspecao') { const v = (tem('shift') ? 22 : 7) * dt; if (tem('d', 'arrowright', 'arrowup')) inspS += v; if (tem('a', 'arrowleft', 'arrowdown')) inspS -= v; if (tem('w')) inspAlt = Math.min(12, inspAlt + dt * 2); if (tem('s')) inspAlt = Math.max(.6, inspAlt - dt * 2); inspS = Math.max(-5, Math.min(sDeT(122), inspS)); const p = ponto(inspS), q = projetar(p.x, p.z), y = terreno.chao(p.x, p.z, q), t = tDeS(inspS), se = [...setores].reverse().find(o => t >= o.t - .05) ?? setores[0], cf = cam.fov; if (cima) { cam.position.set(p.x, y + 55, p.z); cam.rotation.set(-Math.PI / 2 + .001, -p.h, 0); } else { cam.position.set(p.x, y + inspAlt, p.z); cam.rotation.set(-.32, -p.h, 0); } cam.fov = 80; if (cf !== 80) cam.updateProjectionMatrix(); $('legenda').textContent = `Setor ${se.n}, ${se.nome}. Vídeo da run em ${t.toFixed(1).replace('.', ',')} s, metro ${Math.max(0, inspS).toFixed(0)}. Esc volta.`; mundo.seguirSol(p.x, p.y, p.z); return; }
  if (estado === 'menu') { const p = ponto(-5.2, .35), y = terreno.chao(p.x, p.z, projetar(p.x, p.z)); cam.position.set(p.x, y + 1.75, p.z); cam.rotation.set(-.2, -p.h + .06 + Math.sin(performance.now() / 4000) * .02, 0); mundo.seguirSol(p.x, p.y, p.z); guidao.raiz.visible = false; return; }
  const est = op.estavel, a = 1 - Math.exp(-dt * (est ? 7 : 22)); batida *= Math.exp(-dt * 8); camPitch += (bike.pitch * (est ? .75 : 1) - .3 - camPitch) * a; camLean += (bike.lean * (est ? .28 : .7) - camLean) * a; camY += (bike.y - camY) * (1 - Math.exp(-dt * (est ? 16 : 40))); if (Math.abs(camY - bike.y) > .35) camY = bike.y + Math.sign(camY - bike.y) * .35;
  olhar += (bike.guidao * .9 - olhar) * (1 - Math.exp(-dt * 5)); const h = bike.yaw, r = .28, sq = quedaT > 0 ? (1 - quedaT) * .8 : 0;
  cam.position.set(bike.x - Math.sin(h) * r, camY + alturaCamera - .18 - batida - sq, bike.z + Math.cos(h) * r); cam.rotation.set(camPitch, -h - olhar, -camLean - sq * .9);
  const fv = 78 + Math.min(12, bike.vel * .75); if (Math.abs(fv - cam.fov) > .05) { cam.fov += (fv - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }
  const gq = new THREE.Quaternion().setFromEuler(new THREE.Euler(bike.pitch * .95 + .02, -h, -bike.lean * .75, 'YXZ')), pg = new THREE.Vector3(0, 1.02 - .16 - (bike.frente.comp + bike.tras.comp) * .3, -.33).applyQuaternion(gq).add(new THREE.Vector3(bike.x, camY - .0, bike.z)); cam.updateMatrixWorld(); guidao.raiz.position.copy(cam.worldToLocal(pg)); guidao.raiz.quaternion.copy(cam.quaternion.clone().invert().multiply(gq)); guidao.atualizar(bike.guidao * 1.3, bike.frente.comp, bike.frente.giro);
  mundo.seguirSol(bike.x, bike.y, bike.z);
}
const quadros: number[] = [];
function laco(agora: number) { if (!captura) requestAnimationFrame(laco); const dt = ultimo ? Math.min(.1, (agora - ultimo) / 1000) : 0; if (ultimo) { quadros.push(agora - ultimo); if (quadros.length > 900) quadros.shift(); } ultimo = agora; mundo.tempo(agora / 1000); if (estado === 'corrida') { corrida(dt); som.atualizar(bike.vel, bike.frente.contato || bike.tras.contato, bike.derrapa); $('crono').textContent = fmt(crono); $('vel').textContent = String(Math.round(bike.vel * 3.6)); } camera(dt); rend.render(mundo.cena, cam); }
/** Interface usada pelos testes e pela comparação com os quadros da run. */
const api = {
  bike, terreno, mundo, rend, cam, quadros, montagem, largar, sDeT, tDeS, ponto, projetar, estado: () => estado, crono: () => crono, inspecionar,
  /** Mesma posição do vídeo: tempo, desvio lateral, giro extra e arfagem da câmera em graus. */
  vista(t: number, l = 0, giro = 0, arf = arfagemCamera(t), rol = 0, alt = alturaCamera, fov = 112) { const p = ponto(sDeT(t) - .45, l), y = terreno.chao(p.x, p.z, projetar(p.x, p.z)); guidao.raiz.visible = false; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(p.x, y + alt, p.z); cam.rotation.set(arf * Math.PI / 180 - declividade(sDeT(t)), -p.h - (desvioCamera(t) + giro) * Math.PI / 180, -rol * Math.PI / 180); mundo.seguirSol(p.x, p.y, p.z); rend.render(mundo.cena, cam); },
};
(window as unknown as { pepe: typeof api }).pepe = api;
$('estado').textContent = 'Pronto.'; $<HTMLButtonElement>('correr').disabled = false; mudar('menu'); if (captura) { $('menu').hidden = true; } requestAnimationFrame(laco);
