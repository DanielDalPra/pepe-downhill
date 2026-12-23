import * as THREE from 'three';
import { Terreno } from '../pista/terreno';
import { alturaCamera, parciais, setores, tChegada } from '../pista/dados';
import { arfagemCamera, declividade, desvioCamera, ponto, projetar, sDeT, tDeS } from '../pista/eixo';
import { Bike, CURSO, DT, freioAssistido, type Comando } from '../fisica/bike';
import { Mundo } from '../cena/mundo';
import { Bike3D } from '../cena/bike3d';
import { Acervo } from '../cena/acervo';
import { carregarArte } from '../cena/arte';
import { Imagem } from '../cena/imagem';
import { Particulas } from '../cena/particulas';
import { Som } from './som';
import { Boiada, ONDE } from '../cena/boiada';
import { Manobras } from './manobras';
import { Piazada } from './piazada';
import { Volta } from './volta';
import { Chuva } from '../cena/chuva';
import { pocaEm, pocas } from '../pista/molhado';
import { Fita, Gravador, type Quadro } from './fita';
import { Placar, VERSAO, type Modo, type Run } from './placar';
import { chamaClaudio, CLAUDIO } from './rival';
import { BIKES, type Modelo, type Pintura } from '../cena/pintura';
import { Paparazzi, Perseguicao } from '../cena/paparazzi';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T, marca = (id: string) => $<HTMLInputElement>(id);
const url = new URLSearchParams(location.search), captura = url.has('captura');
/** Tela de toque: botões na tela, pedalada automática e gráficos leves até a pessoa escolher outra coisa. */
const toque = url.has('toque') || matchMedia('(hover: none) and (pointer: coarse)').matches;
const ler = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? '') as T; } catch { return d; } }, gravar = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navegação privada */ } };
const padrao = { assistido: false, estavel: true, mudo: false, musica: true, leve: toque, gopro: true, fantasma: true, chuva: false, tarde: false, piazada: false, claudio: false, bois: 0, nome: '', bike: 'stinky', modelo: 'stinky' as Modelo, cores: { quadro: '#2f6fb5', garfo: '#17181a', camisa: '#a8321f' } }, op = { ...padrao, ...ler<Partial<typeof padrao>>('pepe-zero.opcoes', {}) }, leve = url.has('leve') || (!url.has('alto') && !!op.leve);
type Estado = 'menu' | 'corrida' | 'pausa' | 'inspecao' | 'fim' | 'replay';
interface Recorde { total: number; parciais: number[] }

const rend = new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('tela'), antialias: leve, powerPreference: 'high-performance', preserveDrawingBuffer: captura });
rend.info.autoReset = false; rend.shadowMap.enabled = true; rend.shadowMap.type = THREE.PCFShadowMap; rend.setPixelRatio(Math.min(devicePixelRatio, leve ? 1 : 1.5));
const cam = new THREE.PerspectiveCamera(80, 1, .06, 900); cam.rotation.order = 'YXZ';
const ajusta = () => { rend.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', ajusta); ajusta();
const arte = await carregarArte(f => { $('estado').textContent = `Carregando a pista: ${Math.round(f * 100)}%`; }).catch(e => { $('estado').textContent = 'Não consegui carregar as imagens da pista. Recarregue a página.'; throw e; });
$('estado').textContent = 'Montando a pista'; await new Promise(r => setTimeout(r, 30));
const t0 = performance.now(), imagem = new Imagem(rend, leve), terreno = new Terreno(), pasta = `${import.meta.env.BASE_URL}arte/`, acervoLeve = new Acervo(`${pasta}bikes/leve/`), acervo = leve ? acervoLeve : new Acervo(`${pasta}bikes/`), genteLeve = new Acervo(`${pasta}piloto/leve/`, 'piloto', []), gente = leve ? genteLeve : new Acervo(`${pasta}piloto/`, 'piloto', []), mapaPocas = pocas(terreno), mundo = new Mundo(terreno, arte, leve, rend, mapaPocas), bike = new Bike(terreno), chuva = new Chuva(leve), som = new Som(terreno); const pedidas = BIKES.find(b => b.id === op.bike)?.id ?? op.modelo; await Promise.all([...new Set([acervo, acervoLeve])].map(a => a.abrir([pedidas])).concat([...new Set([gente, genteLeve])].map(a => a.abrir(['piloto'])))).catch(e => { $('estado').textContent = 'Não consegui carregar as bikes. Recarregue a página.'; throw e; }); const modelo = new Bike3D(acervo, gente, leve);
mundo.cena.add(cam); mundo.cena.add(modelo.raiz); const particulas = new Particulas(terreno, leve); mundo.cena.add(particulas.pontos, chuva.malha); particulas.agua = (s, l) => pocaEm(mapaPocas, s, l); bike.pocas = mapaPocas; const vulto = new Bike3D(acervoLeve, genteLeve, true), placar = new Placar(), gravador = new Gravador(); vulto.pintar(BIKES.find(b => b.id === pedidas)?.pintura ?? BIKES[0].pintura); vulto.fantasma(); mundo.cena.add(vulto.raiz); await placar.abrir(); const montagem = performance.now() - t0;

let estado: Estado = 'menu', crono = 0, largou = false, prox = 0, minhas: number[] = [], quedas = 0, treino = false, acum = 0, ultimo = 0, camPitch = -.2, camLean = 0, camY = 0, quedaT = 0, inspS = 0, inspAlt = alturaCamera, cima = false, olhar = 0, corpoZ = 0, corpoV = 0, batida = 0, golpe = 0, preso = 0;
let fase = 0, balanco = 0, treme = 0, compAntes = 0, direcao = 0;
/** O que se vê fica entre os dois últimos passos da física; sem isso cada quadro anda 1 ou 2 passos e a imagem treme. */
const vis = Object.create(bike) as Bike, MEXE = ['x', 'y', 'z', 'yaw', 'pitch', 'lean', 'guidao', 'whip', 'vy'] as const, de = { b: {} as Record<string, number>, f: { ...bike.frente }, t: { ...bike.tras } };
const guarda = () => { for (const k of MEXE) de.b[k] = bike[k]; Object.assign(de.f, bike.frente); Object.assign(de.t, bike.tras); };
function suaviza(f: number) { for (const k of MEXE) vis[k] = de.b[k] + (bike[k] - de.b[k]) * f; const m = (a: typeof de.f, b: typeof de.f) => ({ ...b, comp: a.comp + (b.comp - a.comp) * f, giro: a.giro + (b.giro - a.giro) * f }); vis.frente = m(de.f, bike.frente); vis.tras = m(de.t, bike.tras); }
guarda();
const teclas = new Set<string>();
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0').replace('.', ',')}`;
const chaveRec = () => `pepe-zero.recorde.${modoAtual()}.${VERSAO}`;
const recorde = () => ler<Recorde | null>(chaveRec(), null);
const mostraRec = () => { mostraPlacar(); const r = recorde(); $('recorde').textContent = r ? `Recorde neste modo: ${fmt(r.total)}` : 'Sem recorde neste modo ainda.'; if (op.bois) $('recorde').textContent += `\nBrigas de boi apartadas pelo Maurício: ${op.bois}`; };
/** Tempo na tela: o do menu, ou o da run que está passando no replay. */
let chove = false, montado = '', trovao = 9, clarao = -1;
function ajustaTempo(c = op.chuva, t = op.tarde) { const k = `${+c}${+t}`; if (k === montado) return; montado = k; chove = c; mundo.tempoDe(c, t); chuva.malha.visible = c; particulas.chuva = +c; imagem.molhada = +c; if (!c) { imagem.barro = 0; mundo.raio = 0; } }
/** Relâmpago de vez em quando, um clarão só e brando, com o trovão atrasado pela distância. */
function tempoFeio(dt: number) { if (!chove || dt <= 0) return; if ((trovao -= dt) < 0) { trovao = 16 + Math.random() * 26; mundo.raio = .55; clarao = .8 + Math.random() * 2.2; } mundo.raio *= Math.exp(-dt * 5); if (clarao > 0 && (clarao -= dt) <= 0) som.evento({ tipo: 'trovao', forca: .5 + Math.random() * .4, lado: Math.random() * 2 - 1 }); }
/** Evento raro: uma em cada doze descidas, depois da primeira completa, e nunca duas seguidas. ?boi chama sempre. */
let boiada: Boiada | null = null, temBoi = false, chamou = -1, faseBoi = 0, mugido = 0, montandoBoi: Promise<void> | null = null;
const montaBoi = () => montandoBoi ??= (async () => { const a = new Acervo(`${pasta}boi/`, 'boi', []); await Promise.all([a.abrir(['boi']), acervoLeve.trazer('stumpjumper-st')]); boiada = new Boiada(terreno, a, acervoLeve, genteLeve); mundo.cena.add(boiada.grupo); boiada.mostrar(); boiada.tc = 5; boiada.atualizar(0, 0, 720); rend.compile(mundo.cena, cam); boiada.esconder(); })().catch(() => { montandoBoi = null; });
function sorteiaBoi() { temBoi = url.has('boi') || (!temBoi && placar.lista(modoAtual()).length > 0 && Math.random() < 1 / 12); if (temBoi) void montaBoi(); }
/** Som que vem de um lugar da pista: mais longe, mais baixo, e do lado certo. */
function somEm(tipo: 'boi' | 'sino', x: number, z: number, forca = 1, tom = 1) { const dx = x - cam.position.x, dz = z - cam.position.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz) + cam.rotation.y; som.evento({ tipo, forca: forca * Math.min(1, 9 / (d + 5)), lado: Math.sin(a) * Math.min(1, d / 4), tom }); }
function cuidaBoi(dt: number, agora: number) {
  if (!boiada?.ativa) return; const b = boiada, c = b.centro, alt = rend.domElement.height;
  if (replay) { b.tc = replay.boi! < 0 ? -1 : replay.t - replay.boi!; b.atualizar(agora, dt, alt, particulas); return; }
  if (estado !== 'corrida' && estado !== 'pausa') return; const f = bike.proj.s - ONDE, d = Math.hypot(bike.x - c.x, bike.z - c.z); if (estado === 'pausa') dt = 0;
  if (faseBoi === 0 && f > -52) { faseBoi = 1; aviso('Boi na pista!'); somEm('boi', c.x, c.z, 1.6); mugido = 2; }
  if (chamou < 0 && f > -16 && dt) { chamou = crono; b.lado = f > -4.4 ? 1 : -1; faseBoi = 2; aviso('Calma, lá vem o Maurício com o café'); somEm('sino', c.x + 6, c.z); }
  if (chamou >= 0) b.tc = crono - chamou; if (faseBoi === 2 && b.tc > 4.2) { faseBoi = 3; aviso('Café na bandeja, acabou a briga'); somEm('boi', c.x, c.z, .7, 1.25); } if (faseBoi === 3 && b.livre) { faseBoi = 4; aviso('Pista liberada, pode descer!'); op.bois++; guardaOp(); } if (faseBoi === 4 && b.tc > 16.5) { faseBoi = 5; aviso(''); }
  if (dt && d < 90 && (mugido -= dt) < 0) { mugido = faseBoi < 3 ? 1.8 + Math.random() * 2.6 : 6 + Math.random() * 8; somEm(Math.random() < .3 ? 'sino' : 'boi', c.x + Math.random() * 3 - 1.5, c.z, faseBoi < 3 ? 1 : .5, .85 + Math.random() * .4); }
  b.atualizar(agora, dt, alt, d < 80 ? particulas : undefined);
}
const manobras = new Manobras(), piazada = new Piazada(terreno, acervoLeve, genteLeve, mundo.cena, mapaPocas); let turma = '';
/** Põe os amigos na pista. Quem está na bike do jogador fica de fora. */
function chamaPiazada() { if (!op.piazada) { turma = ''; piazada.esconder(); return; } if (turma === op.bike) return; const quero = turma = op.bike; piazada.preparar(quero).catch(() => { if (turma === quero) turma = ''; }); }
function mostraManobra(n: string, p: number) { const e = $('manobra'), s = document.createElement('small'); s.textContent = `+${p}`; e.replaceChildren(n, s); e.classList.remove('vai'); void e.offsetWidth; e.classList.add('vai'); som.evento({ tipo: 'acorde', forca: Math.min(.55, .2 + p / 900), tom: p > 500 ? 12 : p > 250 ? 7 : 5 }); }
/** Na queda a câmera sai do capacete, recua e acompanha o corpo rolando. */
const alvoT = new THREE.Vector3(), camT = new THREE.Vector3(); let filmando = false, noMato = false;
const tombando = () => quedaT > 0 && (estado === 'corrida' || estado === 'pausa');
function filmaTombo(c: THREE.PerspectiveCamera, b: Quadro, dt: number) {
  const m = modelo.caido, x = m?.x ?? b.x, y = m?.y ?? b.y + .5, z = m?.z ?? b.z; if (!filmando) { filmando = true; alvoT.set(x, y, z); camT.set(b.x - Math.sin(b.yaw) * 3.1 + Math.cos(b.yaw) * 1.2, b.y + 1.5, b.z + Math.cos(b.yaw) * 3.1 + Math.sin(b.yaw) * 1.2); /* no mato as folhas tapam tudo: filma da beira da pista */ noMato = Math.abs(b.proj.l) > terreno.larg(b.proj.s) / 2 - .1; if (noMato) { const p = ponto(b.proj.s - 2.4, Math.sign(b.proj.l) * .25); camT.set(p.x, terreno.malha(p.x, p.z) + 1.7, p.z); } }
  alvoT.lerp(perto3.set(x, y, z), 1 - Math.exp(-dt * 9)); perto3.copy(camT).sub(alvoT); perto3.y = 0; const d = perto3.length() || 1; const longe = noMato ? 4.6 : 2.9; if (d > longe) camT.addScaledVector(perto3, (longe - d) / d * (1 - Math.exp(-dt * 11))); camT.y += (Math.max(alvoT.y + (noMato ? 1.7 : 1), terreno.malha(camT.x, camT.z) + (noMato ? 1.6 : .7)) - camT.y) * (1 - Math.exp(-dt * 5)); c.position.copy(camT); if (c.fov !== 56) { c.fov = 56; c.updateProjectionMatrix(); } c.lookAt(alvoT);
}
const perto3 = new THREE.Vector3();
const aviso = (s: string) => { $('aviso').textContent = s; };
function mudar(e: Estado) { estado = e; if (e !== 'fim' && e !== 'replay') fechaReplay(); if (e === 'menu') { piazada.esconder(); boiada?.esconder(); } ajustaTempo(replay ? replay.chuva : op.chuva, replay ? replay.tarde : op.tarde); if (e === 'menu') { modelo.pintar(minhaPintura()); modelo.sujar(0, 0); } $('menu').hidden = !(e === 'menu' || e === 'pausa'); $('fim').hidden = !(e === 'fim' || e === 'replay'); $('hud').hidden = !(e === 'corrida' || e === 'fim' || e === 'replay'); $('legenda').hidden = e !== 'inspecao'; $('continuar').hidden = e !== 'pausa'; $('toque').hidden = !toque || e !== 'corrida'; modelo.raiz.visible = e !== 'inspecao' && !captura; som.silenciar(); som.musica(e === 'menu' && op.musica ? .5 : 0); if (e === 'pausa') $('estado').textContent = `Pausado em ${fmt(crono)}`; mostraRec(); direcao = 0; teclas.clear(); (document.activeElement as HTMLElement)?.blur(); }
/** Nada da volta anterior passa para a nova: queda em curso, aviso, câmera, pedalada e tempo do último quadro começam do zero. */
function largar(s = -4.3, v = 0, l = 0) { particulas.limpar(); bike.chuva = +op.chuva; imagem.barro = 0; bike.por(s, v, l); guarda(); crono = quedaT = preso = batida = golpe = direcao = camLean = olhar = fase = balanco = ultimo = 0; minhas = []; prox = 0; quedas = 0; largou = false; chamou = -1; faseBoi = 0; manobras.limpar(); $('manobra').classList.remove('vai'); if (op.piazada && !treino && piazada.gente.length) piazada.largar(+op.chuva); else piazada.esconder(); if (temBoi && boiada && !piazada.ativa && (!op.claudio || url.has('boi')) && s < ONDE - 40) boiada.mostrar(); else boiada?.esconder(); if (filmando) { filmando = false; cam.fov = 100; cam.updateProjectionMatrix(); } ajustaImagem(); volta.limpar(); treino = s > 0; modelo.pintar(minhaPintura()); gravador.comecar(); chamaFantasma(); while (treino && prox < parciais.length && sDeT(parciais[prox]) < s) { minhas.push(NaN); prox++; } acum = 0; camY = bike.y; corpoV = corpoZ = 0; camPitch = -.2; $('parcial').textContent = ''; aviso(treino || toque ? '' : 'W para largar'); modelo.vitrine(false); som.iniciar(); mudar('corrida'); som.evento({ tipo: 'acorde', forca: .7 }); }
function inspecionar(s: number) { inspS = Math.max(-5, Math.min(sDeT(122), s)); cima = false; mudar('inspecao'); }
setores.forEach(o => { const b = document.createElement('button'); b.textContent = `${o.n}. ${o.nome}`; b.onclick = () => inspecionar(sDeT(o.t)); $('setores').append(b); });
/** ?setor=7 vem do mapa do site: larga uns metros antes do trecho, em treino. */
const daqui = setores.find(o => o.n > 1 && o.n === Number(url.get('setor'))), comecar = () => { if (!daqui) return largar(); const s = Math.max(1, sDeT(daqui.t) - 9), salto = terreno.pecas.find(q => (q.o.tipo === 'duplo' || q.o.tipo === 'mesa') && s > q.a - 1 && s < q.b); largar(salto ? salto.b + 1 : s, 5); /* nunca dentro do vão de um salto */ }; if (daqui) $('correr').textContent = `Descer de ${daqui.nome.split(' •')[0]}`;
$('correr').onclick = comecar; $('continuar').onclick = () => { som.iniciar(); ultimo = 0; mudar('corrida'); };
for (const k of ['assistido', 'estavel', 'mudo', 'gopro', 'fantasma', 'musica'] as const) { marca(k).checked = op[k]; marca(k).onchange = () => { op[k] = marca(k).checked; som.mudo = op.mudo; if (k === 'musica' && estado === 'menu') som.musica(op.musica ? .5 : 0); ajustaImagem(); if (k === 'fantasma' && !op.fantasma && rival?.run !== CLAUDIO) rival = null; if (k === 'assistido' && estado === 'pausa') treino = true; gravar('pepe-zero.opcoes', op); mostraRec(); }; } marca('piazada').checked = op.piazada; marca('piazada').onchange = () => { op.piazada = marca('piazada').checked; if (op.piazada) op.claudio = marca('claudio').checked = false; /* um adversário de cada vez */ gravar('pepe-zero.opcoes', op); chamaPiazada(); }; som.mudo = op.mudo; imagem.lente = op.gopro && !captura || url.has('gopro');
for (const [k, nao, sim] of [['chuva', 'clima-seca', 'clima-chuva'], ['tarde', 'luz-dia', 'luz-tarde']] as const) { marca(op[k] ? sim : nao).checked = true; for (const id of [nao, sim]) marca(id).onchange = () => { op[k] = marca(sim).checked; ultima = null; gravar('pepe-zero.opcoes', op); if (k === 'chuva' && estado === 'pausa') $('continuar').hidden = true; /* outra pista, outra descida */ ajustaTempo(); mostraRec(); }; }
marca('leve').checked = leve; marca('leve').onchange = () => { op.leve = marca('leve').checked; gravar('pepe-zero.opcoes', op); 
  // a escolha no menu vale mais que ?leve ou ?alto: tira os dois do endereço e mantém o resto
  const q = location.search.slice(1).split('&').filter(x => x && !/^(leve|alto)(=|$)/.test(x)).join('&'); history.replaceState(null, '', location.pathname + (q ? '?' + q : '') + location.hash); location.reload(); };
addEventListener('keydown', e => {
  if (escrevendo(e)) { if (e.key === 'Enter') (e.target as HTMLElement).blur(); return; }
  const k = e.key.toLowerCase(); if (estado === 'corrida' || estado === 'inspecao' || replay) if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault(); if (e.repeat) return; teclas.add(k);
  if (k === 'escape') { if (estado === 'corrida') mudar('pausa'); else if (estado === 'pausa') { ultimo = 0; mudar('corrida'); } else if (estado === 'inspecao' || estado === 'fim' || estado === 'replay') { mudar('menu'); $('estado').textContent = 'Pronto.'; } }
  if (k === 'r' && (estado === 'corrida' || estado === 'fim' || estado === 'pausa' || estado === 'replay')) comecar();
  if (replay) { if (k === 'c') trocaCamera(); if (k === ' ') pausaReplay(); if (k === 'arrowleft') pula(-4); if (k === 'arrowright') pula(4); }
  if (k === 't' && estado === 'corrida') voltar(); if (estado === 'inspecao') { if (k === 'v') cima = !cima; if (k === 'b') largar(inspS, 4); }
});
addEventListener('keyup', e => teclas.delete(e.key.toLowerCase())); const saiu = () => { teclas.clear(); if (estado === 'corrida' && !captura) mudar('pausa'); }; addEventListener('blur', saiu); document.addEventListener('visibilitychange', () => { if (document.hidden) saiu(); });
const volta = new Volta();
function voltar() { preso = 0; const s = volta.ponto(bike); bike.por(s, s > 6 ? 5 : 0); guarda(); quedaT = 0; if (filmando) { filmando = false; corteCam = true; cam.fov = 100; cam.updateProjectionMatrix(); ajustaImagem(); } camY = bike.y; corpoV = corpoZ = 0; aviso(''); if (largou) quedas++; }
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
  if (quedaT > 0) { quedaT -= real; if (largou) crono += real; if (quedaT <= 0) { voltar(); return; } acum += Math.min(real, .1); while (acum >= DT) { acum -= DT; guarda(); bike.passo(comando(DT)); piazada.passo(bike, largou, crono); } if (largou) gravador.anotar(crono, bike); return; }
  const dt = Math.min(real, .1), perdido = real - dt, corria = largou; if (corria) crono += perdido; acum += dt;
  while (acum >= DT) { acum -= DT; const ar = bike.noAr; guarda(); bike.passo(comando(DT)); piazada.passo(bike, largou || bike.vel > .4, crono); const feita = manobras.passo(bike, DT); if (feita) mostraManobra(feita.nome, feita.pontos); if (ar > .15 && !bike.noAr) { golpe = Math.min(.12, bike.impacto * .02); }
    if (!largou && bike.proj.s > -3.2) { largou = true; aviso(''); } if (largou) { gravador.anotar(crono, bike); crono += DT; }
    if (largou) { const antes = preso; preso = bike.vel < .5 && pedala() ? preso + DT : 0; if (preso > 1.5 && antes <= 1.5) aviso(toque ? 'Travou? Toque em Voltar' : 'Travou? T volta ao último ponto seguro'); if (!preso && antes > 1.5) aviso(''); }
    if (bike.queda) { quedaT = 1.8; filmando = false; corteCam = true; ajustaImagem(); const noBoi = boiada?.ativa && bike.queda === 'tronco' && Math.abs(bike.proj.s - ONDE) < 6; if (noBoi) somEm('boi', bike.x, bike.z, 1.5); som.evento({ tipo: 'tombo', forca: Math.min(1, .45 + bike.vel * .06) }); aviso(noBoi ? 'Deu de cara com o boi' : NOMES[bike.queda]); break; }
    if (prox < parciais.length && bike.proj.s >= sDeT(parciais[prox])) { minhas.push(crono); const r = recorde(); if (!treino) { const d = r ? crono - r.parciais[prox] : NaN; $('parcial').textContent = `Parcial ${prox + 1}  ${fmt(crono)}${Number.isFinite(d) ? `  ${d < 0 ? '−' : '+'}${Math.abs(d).toFixed(2).replace('.', ',')}` : ''}`; } prox++; }
    if (bike.proj.s >= sDeT(tChegada)) { chegou(); break; } }
  if (!corria && largou) crono += perdido;
}
type Filma = (c: THREE.PerspectiveCamera, b: Quadro, dt: number) => void;
let filmagem: Filma | null = null;

// ---------- pilotos, bikes e placar
const minhaPintura = (): Pintura => { const b = BIKES.find(b => b.id === op.bike), c = (s: string) => parseInt(s.slice(1), 16) || 0; return b ? b.pintura : { nome: 'Do meu jeito', modelo: BIKES.some(b => b.id === op.modelo) ? op.modelo : 'stinky', quadro: c(op.cores.quadro), garfo: c(op.cores.garfo), camisa: c(op.cores.camisa) }; };
const modoAtual = (): Modo => `${op.assistido ? 'assistido' : 'livre'}${op.chuva ? '-chuva' : ''}`, escrevendo = (e: Event) => e.target instanceof HTMLInputElement && e.target.type === 'text', hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
const guardaOp = () => gravar('pepe-zero.opcoes', op), limpaNome = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 18);
let ultima: Run | null = null;
const temClaudio = () => CLAUDIO.versao === VERSAO && !op.chuva;
marca('claudio').checked = op.claudio; if (op.claudio) void chamaClaudio(pasta); marca('claudio').onchange = () => { op.claudio = marca('claudio').checked; if (op.claudio) { void chamaClaudio(pasta); if (op.piazada) { op.piazada = marca('piazada').checked = false; chamaPiazada(); } } guardaOp(); };
$('claudio-tempo').textContent = fmt(CLAUDIO.total); $('claudio-replay').onclick = () => { void chamaClaudio(pasta).then(r => { if (r?.fita && estado === 'menu') abreReplay(r, r.fita, 'replay'); }); };
function mostraPlacar() {
  $('rival').hidden = !temClaudio();
  const L: Partial<Run>[] = [...placar.lista(modoAtual())], r = recorde(); if (r && !L.some(x => x.total! <= r.total + .005)) L.unshift({ nome: op.nome, total: r.total }); // recorde feito antes de existir fita
  $('placar-modo').textContent = `${op.chuva ? 'Pista enlameada' : 'Pista seca'}, ${op.assistido ? 'freio assistido' : 'freio livre'}`; $('placar-vazio').hidden = L.length > 0; $('placar-aviso').hidden = !placar.passageiro;
  $('placar-lista').replaceChildren(...L.slice(0, 10).map((x, i) => { const li = document.createElement('li'), cria = (tag: string, texto: string, classe = '') => { const e = document.createElement(tag); e.textContent = texto; e.className = classe; li.append(e); return e; }; if (x === ultima) li.className = 'nova'; cria('b', String(i + 1)); if (x.bike) { const c = cria('i', ''); c.style.background = hex(x.bike.quadro); c.title = x.bike.nome; } else cria('i', ''); cria('span', x.nome || 'Sem nome'); cria('time', fmt(x.total!)); if (x.fita) { const b = cria('button', 'Replay'); b.setAttribute('aria-label', `Replay de ${x.nome || 'Sem nome'}, ${fmt(x.total!)}`); b.onclick = () => abreReplay(x as Run, x.fita!, 'replay'); } return li; }));
}
function mostraBikes() {
  $('lista-bikes').replaceChildren(...[...BIKES.map(b => ({ id: b.id as string, nome: b.pintura.nome, de: b.de })), { id: 'sua', nome: 'Do meu jeito', de: 'modelo e cores' }].map(b => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'radio'; i.name = 'bike'; i.checked = op.bike === b.id; i.onchange = () => { op.bike = b.id; guardaOp(); mostraBikes(); chamaPiazada(); }; const d = document.createElement('small'); d.textContent = b.de; l.append(i, ` ${b.nome} `, d); return l; })); $('cores').hidden = op.bike !== 'sua'; const m = $<HTMLSelectElement>('cor-modelo'); m.replaceChildren(...BIKES.map(b => new Option(b.pintura.nome, b.id))); m.value = op.modelo; m.onchange = () => { op.modelo = m.value as Modelo; guardaOp(); modelo.pintar(minhaPintura()); };
  for (const k of ['quadro', 'garfo', 'camisa'] as const) { const i = marca(`cor-${k}`); i.value = op.cores[k]; i.oninput = () => { op.cores = { ...op.cores, [k]: i.value }; guardaOp(); modelo.pintar(minhaPintura()); }; } modelo.pintar(minhaPintura());
}
marca('nome').value = op.nome; marca('nome').onchange = () => { op.nome = marca('nome').value = limpaNome(marca('nome').value); guardaOp(); };
marca('fim-nome').onchange = () => { op.nome = marca('nome').value = marca('fim-nome').value = limpaNome(marca('fim-nome').value); guardaOp(); if (ultima) placar.renomear(ultima, op.nome); };

// ---------- fantasma
let rival: { fita: Fita; run: Run } | null = null, difT = 0;
/** A melhor run entra na pista junto. Só na descida inteira: de um trecho do meio os relógios não batem. */
function chamaFantasma() { rival = null; const r = op.claudio && temClaudio() && !treino && !piazada.ativa && CLAUDIO.fita ? CLAUDIO : op.fantasma && !treino && !piazada.ativa ? placar.fantasma(modoAtual(), op.nome) : undefined; if (r?.fita) { rival = { fita: new Fita(r.fita), run: r }; vulto.pintar(r.bike); } $('diferenca').textContent = ''; difT = 0; }
function correFantasma(dt: number) {
  if (!rival || (estado !== 'corrida' && estado !== 'pausa')) { vulto.opacidade(false, 0); return; }
  const t = largou ? Math.max(0, crono - DT + acum) : 0, v = rival.fita.em(t), d = Math.hypot(v.x - cam.position.x, v.y + .8 - cam.position.y, v.z - cam.position.z), f = THREE.MathUtils.smoothstep(d, .9, 3.2); // colado na câmera ele some, para não tapar a pista
  vulto.opacidade(t < rival.fita.dura, f); if (vulto.raiz.visible) { vulto.sujar(v.proj.s, +chove); posar(vulto, v, 0); vulto.atualizar(v, estado === 'corrida' ? dt : 0, v.guidao * 1.25); }
  if (largou && estado === 'corrida' && (difT -= dt) <= 0) { difT = .2; const q = crono - rival.fita.passou(bike.proj.s); $('diferenca').textContent = `${rival.run === CLAUDIO ? 'Cláudio' : 'Fantasma'} ${q < 0 ? '−' : '+'}${Math.abs(q).toFixed(1).replace('.', ',')} s`; $('diferenca').className = q < 0 ? 'frente' : 'atras'; }
}

// ---------- replay
const CAMERAS = ['paparazzi', 'atrás', 'capacete'] as const;
let replay: { run: { nome: string; total: number; bike: Pintura }; fita: Fita; pap: Paparazzi; t: number; ritmo: number; pausa: boolean; espera: number; voos: [number, number][]; filma?: Filma; chuva: boolean; tarde: boolean; /** Instante em que o Maurício foi chamado, se houve boi. */ boi?: number; turma: boolean } | null = null, qualCamera = 0, corteCam = false;
const perto = new Perseguicao(terreno), deFora = () => replay ? CAMERAS[qualCamera] !== 'capacete' : tombando();
/** De fora não existe lente de capacete nem borrão de cabeça girando. */
function ajustaImagem() { imagem.lente = (op.gopro && !captura || url.has('gopro')) && !deFora(); imagem.semBorrao = deFora(); }
/** Os três planos da briga no replay: a chegada, o café e a saída. [de, lateral, adiante, altura, alvo lateral, alvo adiante, alvo altura, abertura] */
const PLANOS = [[-1.2, 3.6, 5.6, 1.7, -.2, -1.5, 1.05, 52], [3.4, -3.2, -4, 1.75, .35, -1.35, 1.2, 40], [8.5, 4.6, -7.5, 2.3, -2.4, 0, .9, 52], [14.2]]; let plano = -1;
function filmaBoi(k: THREE.PerspectiveCamera, r: { t: number; boi?: number }) {
  const tc = r.boi === undefined || r.boi < 0 ? -9 : r.t - r.boi, i = PLANOS.filter(q => tc >= q[0]).length - 1, antes = plano; plano = i >= 0 && i < 3 ? i : -1; if (plano !== antes) corteCam = true; if (plano < 0) return false;
  const [de, l, f, y, al, af, ay, fov] = PLANOS[i], o = boiada!.centro, g = terreno.malha(o.x, o.z), c = Math.cos(o.h), s = Math.sin(o.h), v = (tc - de) * .07, lx = l - Math.sign(l) * v; k.position.set(o.x + c * lx + s * f, g + y, o.z + s * lx - c * f); k.lookAt(o.x + c * al + s * af, g + ay, o.z + s * al - c * af); if (k.fov !== fov) { k.fov = fov; k.updateProjectionMatrix(); } return true;
}
function montaCamera() { if (!replay) return; const c = CAMERAS[qualCamera], r = replay; perto.soltar(); corteCam = true; r.filma = c === 'paparazzi' ? (k, b, dt) => { if (filmaBoi(k, r)) return; if (r.pap.filmar(k, b, r.t, dt)) corteCam = true; } : c === 'atrás' ? (k, b, dt) => perto.filmar(k, b, dt) : undefined; if (c === 'capacete') { cam.fov = 100; cam.updateProjectionMatrix(); } $('fim-camera').textContent = `Câmera: ${c}`; ajustaImagem(); }
function trocaCamera() { qualCamera = (qualCamera + 1) % CAMERAS.length; montaCamera(); }
function pausaReplay() { if (replay) { replay.pausa = !replay.pausa; $('fim-pausa').textContent = replay.pausa ? 'Continuar' : 'Pausar'; } }
function pula(s: number) { if (!replay) return; replay.t = Math.max(0, Math.min(replay.fita.dura, replay.t + s)); replay.espera = 0; particulas.limpar(); perto.soltar(); corteCam = true; }
function abreReplay(run: { nome: string; total: number; bike: Pintura; modo?: Modo; boi?: number; turma?: boolean }, d: Float32Array, e: 'fim' | 'replay') {
  const fita = new Fita(d), voos: [number, number][] = []; for (let i = 0, a = -1; i < fita.n; i++) { if (fita.noAr(i) > 0) { if (a < 0) a = i; } else { if (a >= 0 && i - a > 14) voos.push([a / 30 + .06, i / 30 + .12]); a = -1; } } voos.sort((a, b) => b[1] - b[0] - a[1] + a[0]); // câmera lenta nos quatro maiores voos
  fechaReplay(); replay = { run, fita, pap: new Paparazzi(terreno, fita, (x, y, z) => mundo.tapado(x, y, z)), t: 0, ritmo: 1, pausa: false, espera: 0, voos: voos.slice(0, 4), chuva: 'modo' in run && String(run.modo).endsWith('chuva'), tarde: op.tarde, boi: run.boi, turma: !!run.turma }; if (!run.turma) piazada.esconder(); filmando = false; if (run.boi === undefined) boiada?.esconder(); else boiada?.mostrar(); som.iniciar(); particulas.limpar(); vulto.opacidade(false, 0); modelo.vitrine(false); mudar(e); modelo.pintar(run.bike); $('fim-pausa').textContent = 'Pausar'; $('fim-pausa').hidden = $('fim-camera').hidden = false; montaCamera();
  if (e === 'replay') { $('fim-titulo').textContent = fmt(run.total); $('fim-texto').textContent = `Replay de ${run.nome || 'Sem nome'}`; $('fim-quem').hidden = true; } document.body.classList.add('no-replay'); aviso(''); $('diferenca').textContent = $('parcial').textContent = '';
}
function fechaReplay() { if (!replay) return; replay = null; document.body.classList.remove('no-replay'); cam.fov = 80; cam.updateProjectionMatrix(); particulas.limpar(); modelo.verDeFora(false); ajustaImagem(); }
/** Anda a fita. Devolve quanto tempo de prova passou neste quadro. */
function andaReplay(dt: number) {
  const r = replay!; if (r.pausa) return 0; if (r.t >= r.fita.dura) { r.espera += dt; if (r.espera > 1.5) { pula(-1e9); } return 0; }
  const lento = CAMERAS[qualCamera] === 'paparazzi' && r.voos.some(([a, b]) => r.t > a && r.t < b); r.ritmo += ((lento ? .3 : 1) - r.ritmo) * (1 - Math.exp(-dt * 9)); const passo = Math.min(dt * r.ritmo, r.fita.dura - r.t); r.t += passo; return passo;
}
addEventListener('pointerdown', () => som.iniciar()); addEventListener('keydown', () => som.iniciar());
document.addEventListener('click', e => { if ((e.target as HTMLElement).closest('button, label, select')) som.evento({ tipo: 'clique' }); });
/** Fim da descida: guarda no placar o que vale e passa a run na tela. */
function chegou() {
  const boi = !!boiada?.ativa, r = recorde(), novo = !treino && !boi && (!r || crono < r.total), fita = gravador.fechar(crono), bikeDele = { ...minhaPintura() }; if (novo) gravar(chaveRec(), { total: crono, parciais: minhas }); let lugar = 0; ultima = null;
  if (!treino && !boi) { ultima = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`, versao: VERSAO, modo: modoAtual(), nome: op.nome, total: crono, parciais: [...minhas], quedas, data: Date.now(), bike: bikeDele, fita }; lugar = placar.guardar(ultima); if (!lugar) ultima = null; }
  const pos = piazada.ativa ? piazada.lugar(bike) : 0; if (pos) piazada.fechar(crono + .001); const q = quedas === 1 ? '1 queda' : quedas ? `${quedas} quedas` : 'sem quedas', texto = boi ? 'Descida do boi. Não vale placar, vale café.' : treino ? 'Treino, não vale placar.' : `${novo ? 'Recorde! ' : ''}${lugar ? `${lugar}º no placar, ${q}.` : `Fora dos dez primeiros, ${q}.`}`, falta = crono - CLAUDIO.total, junto = (rival?.run === CLAUDIO && !treino && !boi ? falta < 0 ? ` Bateu o Cláudio por ${(-falta).toFixed(2).replace('.', ',')} s!` : ` Faltaram ${falta.toFixed(2).replace('.', ',')} s para o Cláudio.` : '') + (pos ? ` ${pos}º de ${piazada.gente.length + 1} na piazada.` : '') + (manobras.total ? ` ${manobras.total.toLocaleString('pt-BR')} pontos de estilo${manobras.melhor ? `, melhor: ${manobras.melhor.nome}` : ''}.` : ''); mudar('fim'); if (fita) abreReplay({ nome: op.nome, total: crono, bike: bikeDele, modo: modoAtual(), boi: boi ? chamou : undefined, turma: piazada.ativa }, fita, 'fim'); else $('fim-pausa').hidden = $('fim-camera').hidden = true;
  $('estado').textContent = `${fmt(crono)}. ${texto}`; $('fim-titulo').textContent = fmt(crono); $('fim-texto').textContent = texto + junto; $('fim-quem').hidden = !lugar; marca('fim-nome').value = op.nome; aviso(''); som.evento({ tipo: 'festa', forca: novo ? 1 : .6 }); sorteiaBoi();
}
$('fim-descer').onclick = () => comecar(); $('fim-camera').onclick = trocaCamera; $('fim-pausa').onclick = pausaReplay; $('fim-menu').onclick = () => { mudar('menu'); $('estado').textContent = 'Pronto.'; };
function camera(dt: number) {
  if (estado === 'inspecao') { const v = (tem('shift') ? 22 : 7) * dt; if (tem('d', 'arrowright', 'arrowup')) inspS += v; if (tem('a', 'arrowleft', 'arrowdown')) inspS -= v; if (tem('w')) inspAlt = Math.min(12, inspAlt + dt * 2); if (tem('s')) inspAlt = Math.max(.6, inspAlt - dt * 2); inspS = Math.max(-5, Math.min(sDeT(122), inspS)); const p = ponto(inspS), q = projetar(p.x, p.z), y = terreno.chao(p.x, p.z, q), t = tDeS(inspS), se = [...setores].reverse().find(o => t >= o.t - .05) ?? setores[0], cf = cam.fov; if (cima) { cam.position.set(p.x, y + 55, p.z); cam.rotation.set(-Math.PI / 2 + .001, -p.h, 0); } else { cam.position.set(p.x, y + inspAlt, p.z); cam.rotation.set(-.32, -p.h, 0); } cam.fov = 80; if (cf !== 80) cam.updateProjectionMatrix(); $('legenda').textContent = `Setor ${se.n}, ${se.nome}. Vídeo da run em ${t.toFixed(1).replace('.', ',')} s, metro ${Math.max(0, inspS).toFixed(0)}. Esc volta.`; mundo.seguirSol(p.x, p.y, p.z, p.h); return; }
  if (estado === 'menu') { const p = ponto(-5.5, .1), y = terreno.chao(p.x, p.z, projetar(p.x, p.z)); cam.position.set(p.x, y + 1.75, p.z); cam.rotation.set(-.33, -p.h + .02 + Math.sin(performance.now() / 4000) * .02, 0); mundo.seguirSol(p.x, p.y, p.z, p.h); modelo.vitrine(true); const m = ponto(-2.35, .2); modelo.raiz.position.set(m.x, terreno.chao(m.x, m.z, projetar(m.x, m.z)), m.z); modelo.raiz.rotation.set(0, -m.h + .95, 0, 'YXZ'); modelo.atualizar(null, dt, -.3); return; }
  if (replay) { if (replay.turma) piazada.replay(replay.t, dt, (m, q) => posar(m, q, 0), +chove); piloto(replay.fita.em(replay.t), dt); return; }
  suaviza(estado === 'corrida' ? acum / DT : 1); piloto(vis, dt); correFantasma(dt); if (piazada.ativa) { piazada.desenhar(estado === 'corrida' ? dt : 0, (m, q) => posar(m, q, 0), +chove); if (estado === 'corrida' && largou) { const n = piazada.lugar(bike); $('diferenca').textContent = `${n}º de ${piazada.gente.length + 1}`; $('diferenca').className = n === 1 ? 'frente' : ''; } }
}
/** Põe a bike e o piloto no lugar. */
function posar(m: Bike3D, v: Quadro, sway: number) { const inc = v.lean * 1.05 + sway, rola = v.whip * .75, hb = v.yaw + v.whip, sobe = 1.05 * (1 - Math.cos(rola)), vai = 1.05 * Math.sin(rola); /* no whip a bike gira pelo guidão e joga a traseira, em vez de girar pelo pneu */ m.raiz.position.set(v.x - Math.cos(hb) * vai, v.y - CURSO + sobe, v.z - Math.sin(hb) * vai); m.raiz.rotation.set(v.pitch, -hb, -inc - rola, 'YXZ'); }
/** A volta vista do capacete, tanto ao vivo quanto na fita. Quem filma de fora entra no fim. */
function piloto(vis: Quadro, dt: number) {
  const anda = estado === 'corrida' || replay ? dt : 0;
  modelo.soltar(!!vis.queda, terreno); const est = op.estavel, a = 1 - Math.exp(-dt * (est ? 7 : 22)); /* o pouso afunda a cabeça em uns 40 ms; de um quadro para o outro virava um tranco */ golpe *= Math.exp(-dt * 8); batida += (golpe - batida) * (1 - Math.exp(-dt * 30)); camPitch += (vis.pitch * (est ? .75 : 1) - .42 - camPitch) * a; camLean += (vis.lean * (est ? .5 : .75) - camLean) * a; 
  // O corpo é solto da bike: freando vai para trás, pedalando avança, e as pernas absorvem o chão.
  corpoZ += (Math.max(-.09, Math.min(.12, -vis.along * .022)) - corpoZ) * (1 - Math.exp(-dt * 5));
  for (let q = dt; q > 0; q -= .004) { const h2 = Math.min(q, .004), w = est ? 13 : 17; corpoV += ((vis.y - camY) * w * w - (corpoV - vis.vy) * 2 * .75 * w) * h2; camY += corpoV * h2; } const folga = camY - vis.y; if (Math.abs(folga) > .2) { camY = vis.y + Math.sign(folga) * .2; corpoV = vis.vy; }
  // o balanço da pedalada soma ângulo a cada quadro; multiplicar o relógio pela cadência fazia a bike tremer na arrancada
  fase += dt * Math.min(11, 3 + vis.vel * .8); balanco += ((vis.pedalando && !vis.noAr ? 1 : 0) - balanco) * (1 - Math.exp(-dt * 6));
  /* o piloto olha para onde quer ir antes de a bike virar */ olhar += (vis.guidao * .35 + direcao * .07 - olhar) * (1 - Math.exp(-dt * 5)); const h = vis.yaw, r = .04 + corpoZ, corpoL = vis.lean * .78, sq = 0;
  /* a cabeça vai junto com a bike para dentro da curva */ const lado = Math.sin(corpoL) * 1.12;
  cam.position.set(vis.x - Math.sin(h) * r + Math.cos(h) * lado, camY + alturaCamera - .18 - batida - sq - (1 - Math.cos(corpoL)) * 1.1, vis.z + Math.cos(h) * r + Math.sin(h) * lado); cam.rotation.set(camPitch, -h - olhar - vis.whip * .22, -camLean - sq * .9 * (Math.sign(vis.lean) || 1) /* a cabeça cai para o lado da bike */);
  // câmera no capacete: o chão ruim chega como um tremor curto, e o estabilizador tira a maior parte
  if (imagem.lente && dt > 0) { const c = vis.frente.comp + vis.tras.comp, bate = anda ? Math.min(1, Math.abs(c - compAntes) / dt / 1.6) : 0; compAntes = c; treme += (bate - treme) * (1 - Math.exp(-dt * (bate > treme ? 18 : 5))); const T = ultimo / 1000, k = treme * (est ? .0045 : .011); cam.rotation.x += k * (Math.sin(T * 57) + .6 * Math.sin(T * 91 + 1)); cam.rotation.y += k * .7 * Math.sin(T * 43 + 2); cam.rotation.z += k * 1.1 * Math.sin(T * 37 + 4); }
  const fv = imagem.lente && !leve ? 105 + Math.min(5, vis.vel * .35) : 78 + Math.min(12, vis.vel * .75); if (Math.abs(fv - cam.fov) > .05) { cam.fov += (fv - cam.fov) * Math.min(1, dt * 3); cam.updateProjectionMatrix(); }
  modelo.sujar(vis.proj.s, +chove); posar(modelo, vis, Math.sin(fase) * .03 * balanco); modelo.atualizar(vis, anda, vis.guidao * 1.25, corpoZ, cam);
  // câmera de fora, usada nas filmagens: o piloto aparece inteiro e quem filma decide o enquadramento
  const f = filmagem ?? replay?.filma ?? (tombando() ? filmaTombo : undefined); modelo.verDeFora(!!f); if (f) { modelo.atualizar(vis, 0, vis.guidao * 1.25, corpoZ); f(cam, vis, dt); }
  mundo.seguirSol(vis.x, vis.y, vis.z, h);
}
const quadros: number[] = []; let escala = 1, soma = 0, conta = 0, folga = 0, subidas = 0;
/** Se a placa não segura uns 85 quadros por segundo, baixa a nitidez aos poucos. Com folga por uns 3 segundos ela volta, no máximo quatro vezes, para não ficar oscilando. */
function ajustaNitidez(ms: number) { if (estado !== 'corrida' || ms > 90) return; soma += ms; if (++conta < 50) return; const m = soma / conta; soma = conta = 0; const muda = () => rend.setPixelRatio(Math.min(devicePixelRatio, leve ? 1 : 1.5) * escala); folga = m < 9.2 ? folga + 1 : 0; if (folga > 7 && escala < 1 && subidas < 4) { folga = 0; subidas++; escala = Math.min(1, escala * 1.15); muda(); } if (m > 11.8 && escala > .55) { escala = Math.max(.55, escala * Math.max(.8, Math.sqrt(10 / m))); muda(); } }
function laco(agora: number) { if (!captura) requestAnimationFrame(laco); const real = ultimo ? Math.max(0, agora - ultimo) / 1000 : 0, dt = Math.min(.1, real); if (ultimo) { quadros.push(agora - ultimo); if (!captura) ajustaNitidez(agora - ultimo); if (quadros.length > 900) quadros.shift(); } ultimo = agora; mundo.tempo(agora / 1000); /* sem quadro por mais de 2 s (computador dormiu, janela congelada) é interrupção, igual a perder o foco */ if (real > 2 && estado === 'corrida') mudar('pausa'); if (estado === 'corrida') { corrida(real); mostrarFreios(); som.quadro(bike, dt, { fora: !!filmagem, cam, modelo: minhaPintura().modelo, chuva: +chove, agua: bike.agua }); $('crono').textContent = fmt(crono); $('vel').textContent = String(Math.round(bike.vel * 3.6)); } let passo = estado === 'corrida' ? dt : 0; if (replay) { passo = andaReplay(dt); const b = replay.fita.em(replay.t); som.quadro(b, passo, { fora: deFora(), cam, ritmo: .35 + .65 * replay.ritmo, modelo: replay.run.bike.modelo, chuva: +chove, agua: chove ? pocaEm(mapaPocas, b.proj.s, b.proj.l) : 0 }); $('crono').textContent = fmt(Math.min(replay.t, replay.run.total)); $('vel').textContent = String(Math.round(b.vel * 3.6)); }
  tempoFeio(dt); cuidaBoi(passo, agora / 1000); if (chove && passo > 0) { const b = replay ? replay.fita.em(replay.t) : vis, ag = b.noAr ? 0 : pocaEm(mapaPocas, b.proj.s, b.proj.l); imagem.barro = Math.min(.9, Math.max(0, imagem.barro + passo * (ag * b.vel * .05 + b.vel * .0012 - imagem.barro * .06))); } imagem.relogio = agora / 1000 % 1000;
  camera(replay ? passo : dt); piazada.livra(cam.position); chuva.atualizar(agora / 1000 % 600, cam, dt, 1, rend.domElement.height); particulas.atualizar(replay ? replay.fita.em(replay.t) : vis, passo, rend.domElement.height); const cortou = corteCam; corteCam = false; imagem.render(mundo.cena, cam, cortou ? 0 : passo, mundo.exposicao(cam.position.x, cam.position.z)); }
/** Interface usada pelos testes e pela comparação com os quadros da run. */
const api = { piazada, manobras, boiada: () => boiada, chamou: () => chamou, op, tempo: ajustaTempo, pocas: mapaPocas,
  placar, abreReplay, Fita, replay: () => replay && { t: replay.t, dura: replay.fita.dura, camera: CAMERAS[qualCamera], ritmo: replay.ritmo, tomadas: replay.pap.tomadas }, irPara: (t: number) => { if (replay) pula(t - replay.t); }, fantasma: () => rival && { nome: rival.run.nome, total: rival.run.total, visivel: vulto.raiz.visible, x: vulto.raiz.position.x, z: vulto.raiz.position.z },
  bike, terreno, som, mundo, particulas, rend, cam, imagem, modelo, quadros, montagem, largar, filmar: (f: typeof filmagem) => { filmagem = f; }, quadro: laco, sDeT, tDeS, ponto, projetar, estado: () => estado, nitidez: () => escala, crono: () => crono, quedas: () => quedas, inspecionar,
  /** Mesma posição do vídeo: tempo, desvio lateral, giro extra e arfagem da câmera em graus. */
  vista(t: number, l = 0, giro = 0, arf = arfagemCamera(t), rol = 0, alt = alturaCamera, fov = 112) { const p = ponto(sDeT(t) - .45, l), y = terreno.chao(p.x, p.z, projetar(p.x, p.z)); modelo.raiz.visible = false; cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(p.x, y + alt, p.z); cam.rotation.set(arf * Math.PI / 180 - declividade(sDeT(t)), -p.h - (desvioCamera(t) + giro) * Math.PI / 180, -rol * Math.PI / 180); mundo.seguirSol(p.x, p.y, p.z, p.h); imagem.render(mundo.cena, cam, 0, mundo.exposicao(p.x, p.z)); },
};
(window as unknown as { pepe: typeof api }).pepe = api;
mostraBikes(); vulto.opacidade(true, 1); mundo.aquecer(() => imagem.render(mundo.cena, cam, 0, 1)); chamaPiazada(); sorteiaBoi(); if (url.has('boi')) await montaBoi(); $('estado').textContent = 'Pronto.'; $<HTMLButtonElement>('correr').disabled = false; vulto.opacidade(false, 0); mudar('menu'); if (captura) { $('menu').hidden = true; } requestAnimationFrame(laco);
