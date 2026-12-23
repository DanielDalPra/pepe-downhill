// Roda no Chrome aberto por preparar.mjs: fotografa plantas escaneadas em cartões e simplifica pedras, raízes e galhos.
import * as THREE from 'three'; import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'; import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
const rnd = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const PH = new URLSearchParams(location.search).get('ph');
const N = 1024, r = new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); r.setSize(N, N); r.toneMapping = THREE.NoToneMapping;
const carrega = async n => { const g = await new GLTFLoader().loadAsync(`${PH}/${n}/${n}.gltf`); g.scene.updateMatrixWorld(true); const L = []; g.scene.traverse(o => { if (o.isMesh) L.push(o); }); return L; };
const alfa = f => new THREE.TextureLoader().setCrossOrigin('anonymous').loadAsync(`${PH}/${f}`).then(t => { t.flipY = false; return t; });
/** Mantém só as folhas (peças soltas da malha) cujo centro cai dentro do elipsoide pedido. */
const com = (g, o) => { const h = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'uv']) h.setAttribute(a, g.attributes[a]); h.setIndex(o); return h; };
/** Centro de cada folha, calculado uma vez por malha. */
function pecasSoltas(g) { const ix = g.index.array, P = g.attributes.position.array, n = P.length / 3, pai = new Uint32Array(n); for (let i = 0; i < n; i++) pai[i] = i; const acha = i => { while (pai[i] !== i) { pai[i] = pai[pai[i]]; i = pai[i]; } return i; }; for (let i = 0; i < ix.length; i += 3) { const a = acha(ix[i]); pai[acha(ix[i + 1])] = a; pai[acha(ix[i + 2])] = a; } const so = new Float32Array(n * 3), q = new Uint32Array(n); for (let i = 0; i < n; i++) { const k = pai[i] = acha(i); so[k * 3] += P[i * 3]; so[k * 3 + 1] += P[i * 3 + 1]; so[k * 3 + 2] += P[i * 3 + 2]; q[k]++; } return { pai, so, q }; }
function recorta(g, L, c, e, prob, R) { const ix = g.index.array, { pai, so, q } = L, est = new Uint8Array(q.length), o = []; for (let i = 0; i < ix.length; i += 3) { const k = pai[ix[i]]; if (!est[k]) { const d = Math.hypot((so[k * 3] / q[k] - c.x) / e.x, (so[k * 3 + 1] / q[k] - c.y) / e.y, (so[k * 3 + 2] / q[k] - c.z) / e.z); est[k] = d < 1 - R() * .3 && R() < prob ? 2 : 1; } if (est[k] === 2) o.push(ix[i], ix[i + 1], ix[i + 2]); } return com(g, o); }
function recortaTri(mesh, c, e) { const g = mesh.geometry, ix = g.index.array, p = g.attributes.position, o = []; for (let i = 0; i < ix.length; i += 3) { const a = ix[i]; if (Math.hypot((p.getX(a) - c.x) / e.x, (p.getY(a) - c.y) / e.y, (p.getZ(a) - c.z) / e.z) < 1) o.push(ix[i], ix[i + 1], ix[i + 2]); } return com(g, o); }
const mat = (cor, alpha, modo, prof) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: cor }, a: { value: alpha ?? null }, z: { value: prof } }, defines: { MODO: modo, ALFA: alpha ? 1 : 0 }, vertexShader: 'varying vec2 u;varying vec3 n;varying float d;void main(){u=uv;n=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);d=-q.z;gl_Position=projectionMatrix*q;}', fragmentShader: 'uniform sampler2D m;uniform sampler2D a;uniform vec2 z;varying vec2 u;varying vec3 n;varying float d;void main(){if(ALFA==1&&texture2D(a,u).r<.5)discard;vec3 k=normalize(n);if(!gl_FrontFacing)k=-k;if(MODO==0){float s=1.-.5*smoothstep(z.x,z.y,d);gl_FragColor=vec4(pow(texture2D(m,u).rgb,vec3(1./2.2))*s,1.);}else gl_FragColor=vec4(k*.5+.5,1.);}' });
/** Fotografa peças: 4x de tamanho não cabe, então reduz de 1024 para o tile com média; devolve cor e normal. */
function foto(pecas, dir, centro, meia, base = false) {
  const cam = new THREE.OrthographicCamera(-meia, meia, meia, -meia, .01, 60); cam.position.copy(centro).addScaledVector(dir, 20); if (Math.abs(dir.y) > .9) cam.up.set(0, 0, -1); cam.lookAt(centro); void base;
  return [0, 1].map(modo => { const c = new THREE.Scene(); for (const p of pecas) c.add(new THREE.Mesh(p.g, mat(p.cor, p.alfa, modo, new THREE.Vector2(20 - meia * .7, 20 + meia * .9)))); r.setClearColor(0, 0); r.clear(); r.render(c, cam); const k = document.createElement('canvas'); k.width = k.height = N; k.getContext('2d').drawImage(r.domElement, 0, 0); return k; });
}
/** Espalha a cor das bordas para dentro do vazio, para o mipmap não puxar preto. */
function sangra(c, neutro) { const w = c.width, g = c.getContext('2d', { willReadFrequently: true }), im = g.getImageData(0, 0, w, w), d = im.data; const f = document.createElement('canvas'); f.width = f.height = w; const h = f.getContext('2d'); h.imageSmoothingEnabled = true; h.fillStyle = neutro; h.fillRect(0, 0, w, w); for (let s = 8; s < w; s *= 2) { const q = document.createElement('canvas'); q.width = q.height = s; q.getContext('2d').drawImage(c, 0, 0, s, s); for (let i = 0; i < 6; i++) h.drawImage(q, 0, 0, w, w); } for (let i = 0; i < 8; i++) h.drawImage(c, 0, 0); const o = h.getImageData(0, 0, w, w).data; const cor = new Uint8ClampedArray(o.length); for (let i = 0; i < o.length; i += 4) { cor[i] = o[i]; cor[i + 1] = o[i + 1]; cor[i + 2] = o[i + 2]; cor[i + 3] = 255; } const al = new Uint8ClampedArray(o.length); for (let i = 0; i < d.length; i += 4) { al[i] = al[i + 1] = al[i + 2] = d[i + 3]; al[i + 3] = 255; } return [cor, al].map(a => { const k = document.createElement('canvas'); k.width = k.height = w; k.getContext('2d').putImageData(new ImageData(a, w, w), 0, 0); return k; }); }
const b64 = (c, q) => c.toDataURL('image/webp', q).split(',')[1];
const saida = { imagens: {}, malhas: {} };
async function atlas(nome, celulas, col, lin, tile) {
  const mk = () => { const c = document.createElement('canvas'); c.width = col * tile; c.height = lin * tile; return c; }, cor = mk(), al = mk(), no = mk();
  celulas.forEach(([a, b], i) => { const x = i % col * tile, y = Math.floor(i / col) * tile, [c, m] = sangra(a, '#4a5a28'), [n] = sangra(b, '#8080ff'); for (const [d, s] of [[cor, c], [al, m], [no, n]]) { const g = d.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, x, y, tile, tile); } });
  // alfa na mesma imagem não sobrevive ao premultiplicado do canvas; vai num arquivo próprio
  saida.imagens[nome + '_cor'] = b64(cor, .86); saida.imagens[nome + '_alfa'] = b64(al, .8); saida.imagens[nome + '_normal'] = b64(no, .8);
}
const dirs = (y, z = 0) => new THREE.Vector3(Math.sin(y) * Math.cos(z), Math.sin(z), Math.cos(y) * Math.cos(z));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
window.galhos = async () => { const cel = [];
  // galhos: duas árvores, quatro recortes cada
  for (const [n, gal, probs] of [['tree_small_02', 'branches', 1], ['island_tree_02', 'branches', .75]]) {
    const L = await carrega(n), fo = L.find(m => m.material.name.includes('leaves')), ga = L.find(m => m.material.name.includes(gal)), af = await alfa(`${n}/leaves_alpha.png`); fo.geometry.computeBoundingBox(); const B = fo.geometry.boundingBox, ce = B.getCenter(V()), t = B.getSize(V()), R = rnd(7), PS = pecasSoltas(fo.geometry);
    // centros: as partes mais cheias da copa, longe umas das outras
    const m = n[0] === 't' ? .42 : .5, e = V(m, m * .92, m), cs = [], folhas = []; for (let k = 0; k < PS.q.length; k++) if (PS.q[k]) folhas.push([PS.so[k * 3] / PS.q[k], PS.so[k * 3 + 1] / PS.q[k], PS.so[k * 3 + 2] / PS.q[k]]);
    const cand = Array.from({ length: 70 }, () => { const f = folhas[Math.floor(R() * folhas.length)]; let k = 0; for (let i = 0; i < folhas.length; i += 5) { const q = folhas[i]; if (Math.hypot(q[0] - f[0], q[1] - f[1], q[2] - f[2]) < m * .85) k++; } return { c: V(...f), k }; }).sort((a, b) => b.k - a.k);
    for (const q of cand) if (cs.length < 4 && cs.every(o => o.distanceTo(q.c) > m * .8)) cs.push(q.c);
    for (const c of cs) { const v = c.clone().sub(ce), dir = dirs(Math.atan2(v.x, v.z), .3);
      const gl = recorta(fo.geometry, PS, c, e, probs, R), gg = recortaTri(ga, c, e.clone().multiplyScalar(.8)); cel.push(foto([{ g: gg, cor: ga.material.map }, { g: gl, cor: fo.material.map, alfa: af }], dir, c, m * 1.04)); }
  }
  await atlas('galhos', cel, 4, 2, 512); return saida;
};
window.plantas = async () => {
  // plantas do chão, com a base na borda de baixo do tile
  const pl = [], lado = async (n, qual, meia, elev, giro = 0) => { const L = await carrega(n), m = L[qual], af = await alfa(`${n}/Alpha.png`); m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox, c = b.getCenter(V()); const h = b.max.y - b.min.y, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z); const q = meia ?? Math.max(h, w) * .52; c.y = b.min.y + q * .97; pl.push(foto([{ g: m.geometry, cor: m.material.map, alfa: af }], dirs(giro, elev), c, q)); };
  await lado('fern_02', 0, null, .45); await lado('fern_02', 1, null, .6, 1.4); await lado('shrub_02', 0, null, .1); await lado('shrub_02', 2, null, .15, .8);
  await lado('grass_medium_01', 9, null, .12); await lado('grass_medium_01', 8, null, .1, 1); await lado('grass_medium_02', 4, null, .05); await lado('weed_plant_02', 0, null, .8);
  await atlas('plantas', pl, 4, 2, 512); return saida;
};
window.malhas = async () => { await MeshoptSimplifier.ready;
  // malhas simplificadas, com normal e uv
  const simp = async (n, alvo, chave = n) => { let k = 0; for (const m of await carrega(n)) { const g = m.geometry, p = g.attributes.position.array, no = g.attributes.normal.array, u = g.attributes.uv.array, nv = p.length / 3, at = new Float32Array(nv * 5); for (let i = 0; i < nv; i++) { at.set([no[i * 3], no[i * 3 + 1], no[i * 3 + 2], u[i * 2], u[i * 2 + 1]], i * 5); }
    const [ix] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(g.index.array), new Float32Array(p), 3, at, 5, [.4, .4, .4, .6, .6], null, alvo * 3, .06); const mapa = new Map(), I = [], P = [], Q = [], U = []; for (const i of ix) { let j = mapa.get(i); if (j === undefined) { mapa.set(i, j = mapa.size); P.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); Q.push(no[i * 3], no[i * 3 + 1], no[i * 3 + 2]); U.push(u[i * 2], u[i * 2 + 1]); } I.push(j); }
    saida.malhas[`${chave}_${k++}`] = { p: P.map(v => +v.toFixed(4)), n: Q.map(v => +v.toFixed(2)), u: U.map(v => +v.toFixed(4)), i: I }; } };
  await simp('rock_moss_set_02', 700, 'pedra'); await simp('root_cluster_01', 3000, 'raizes'); await simp('dry_branches_medium_01', 260, 'galho_seco');
  return saida;
};
window.pronto = true;
