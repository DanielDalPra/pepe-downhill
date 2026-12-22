import * as THREE from 'three';
import { arvoresGrandes, cercas, gate, marcos, sol, zonas, type Marco } from '../pista/dados';
import { ponto, projetar, sDeT, tDeS, S0, S1 } from '../pista/eixo';
import { ruido, sDaPeca, sorteio, suave, type Terreno } from '../pista/terreno';
import * as Tx from './texturas';

const CH = 16, UP = new THREE.Vector3(0, 1, 0);
export const dirSol = (() => { const a = sol.azSombra * Math.PI / 180, e = sol.elevacao * Math.PI / 180; return new THREE.Vector3(-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); })();

export class Mundo {
  cena = new THREE.Scene(); luz: THREE.DirectionalLight; private animar: { value: number } = { value: 0 };
  constructor(public t: Terreno) {
    this.cena.fog = new THREE.Fog(0xb9cdd8, 90, 520);
    this.cena.add(new THREE.HemisphereLight(0xd3e2f2, 0x9a7a5c, 1.9));
    const l = this.luz = new THREE.DirectionalLight(0xfff1d8, 3.3); l.castShadow = true; l.shadow.mapSize.set(3072, 3072); const c = l.shadow.camera; c.left = c.bottom = -38; c.right = c.top = 38; c.near = 1; c.far = 190; l.shadow.bias = -.0004; l.shadow.normalBias = .05; this.cena.add(l, l.target);
    this.ceu(); this.chao(); this.madeira(); this.panos(); this.pedras(); this.marcos(); this.mata(); this.relva(); this.folhico(); this.cercas(); this.estrada(); this.horizonte();
  }
  seguirSol(x: number, y: number, z: number) { const q = 76 / 3072 * 8; x = Math.round(x / q) * q; z = Math.round(z / q) * q; this.luz.target.position.set(x, y, z); this.luz.position.set(x, y, z).addScaledVector(dirSol, 95); this.luz.target.updateMatrixWorld(); }
  tempo(t: number) { this.animar.value = t; }
  private add(o: THREE.Object3D) { this.cena.add(o); return o; }
  private ceu() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { s: { value: dirSol } }, vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}', fragmentShader: `varying vec3 d;uniform vec3 s;void main(){vec3 n=normalize(d);float h=max(n.y,0.);vec3 c=mix(vec3(.52,.75,.93),vec3(.08,.24,.66),pow(h,.55));float a=max(dot(n,s),0.);c+=vec3(1.,.85,.6)*(pow(a,900.)*6.+pow(a,18.)*.22);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}` });
    const o = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 16), m); o.frustumCulled = false; o.renderOrder = -1; this.add(o);
  }
  private chao() {
    const terra = Tx.terra(), relva = Tx.relva();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.onBeforeCompile = s => {
      s.uniforms.tT = { value: terra }; s.uniforms.tR = { value: relva };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float leito;varying float vL;varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=leito;vW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tT;uniform sampler2D tR;varying float vL;varying vec3 vW;').replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q=vW.xz+vec2(vW.y*.35,vW.y*.2);
        vec3 a=texture2D(tT,q/3.1).rgb*(.55+.65*texture2D(tT,q.yx/13.7).rgb);
        vec3 b=texture2D(tR,q/2.6).rgb*(.6+.55*texture2D(tR,q.yx/17.).rgb);
        float k=smoothstep(.35,.65,vL+(b.g-.6)*.35);
        diffuseColor.rgb*=mix(b*1.62,a*1.4,k);`);
    };
    const T = this.t, grupos = new Map<string, { p: number[]; n: number[]; c: number[]; l: number[]; i: number[] }>(), cor = new THREE.Color(), c2 = new THREE.Color();
    const verdeC = new THREE.Color(0xb4cf62), verdeE = new THREE.Color(0xaeca66), verdeM = new THREE.Color(0x7b8a4a), folhico = new THREE.Color(0x927664), seca = new THREE.Color(0xc27060), clara = new THREE.Color(0xdc9480), esc = new THREE.Color(0x9a746a);
    for (const b of T.blocos.values()) {
      const key = b.n === 64 ? `f${b.cx},${b.cz}` : b.n === 16 ? `m${b.cx >> 1},${b.cz >> 1}` : `g${b.cx >> 2},${b.cz >> 2}`; let g = grupos.get(key); if (!g) grupos.set(key, g = { p: [], n: [], c: [], l: [], i: [] });
      const n = b.n, q = CH / n, ox = T.minX + b.cx * CH, oz = T.minZ + b.cz * CH, base = g.p.length / 3;
      for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) {
        const x = ox + u * q, z = oz + v * q, y = b.a[v * (n + 1) + u], e = Math.max(q, .25);
        let hl: number, hr: number, hd: number, hu: number;
        if (n === 4) { hl = T.alturaNatural(x - 2, z); hr = T.alturaNatural(x + 2, z); hd = T.alturaNatural(x, z - 2); hu = T.alturaNatural(x, z + 2); const f = 4; g.n.push((hl - hr) / f, 1, (hd - hu) / f); }
        else { hl = T.malha(x - e, z); hr = T.malha(x + e, z); hd = T.malha(x, z - e); hu = T.malha(x, z + e); g.n.push((hl - hr) / (2 * e), 1, (hd - hu) / (2 * e)); }
        g.p.push(x, y, z);
        const [te, ma] = n === 4 ? [0, 0] : T.terra(x, z), z2 = this.zona(x, z), nn = ruido(x / 7, z / 7);
        if (te > .5) { cor.copy(seca).lerp(clara, .5 + nn * .5).lerp(esc, ma * .85); } else { cor.copy(z2.relva === 'campo' ? verdeC : z2.relva === 'encosta' ? verdeE : verdeM); if (z2.relva === 'mata') cor.lerp(folhico, .45 + nn * .4); cor.lerp(c2.set(0xa9a24e), Math.max(0, ruido(x / 11 + 40, z / 11)) * .3); }
        g.c.push(cor.r, cor.g, cor.b); g.l.push(te);
      }
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const a = base + v * (n + 1) + u, d = a + n + 1; g.i.push(a, d, a + 1, a + 1, d, d + 1); }
    }
    for (const g of grupos.values()) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); const na = new THREE.Float32BufferAttribute(g.n, 3); o.setAttribute('normal', na); o.normalizeNormals(); o.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); o.setAttribute('leito', new THREE.Float32BufferAttribute(g.l, 1)); o.setIndex(g.i); const m = new THREE.Mesh(o, mat); m.receiveShadow = true; m.castShadow = g.p.length > 9000 && g.p.length < 14000; this.add(m); }
  }
  private zona(x: number, z: number) { const p = projetar(x, z); let t: number; if (p) t = tDeS(p.s); else { let d = 1e9, bs = 0; for (let s = S0; s < S1; s += 8) { const q = ponto(s), e = (q.x - x) ** 2 + (q.z - z) ** 2; if (e < d) { d = e; bs = s; } } t = tDeS(bs); } return zonas.find(q => t >= q.t0 && t < q.t1) ?? zonas[zonas.length - 1]; }
  private caixa(g: THREE.Group, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
  private madeira() {
    const tx = Tx.madeira(); const tons = [0xfff4ea, 0xf0dccb, 0xfbe9da, 0xe6cfba].map(c => new THREE.MeshLambertMaterial({ map: tx, color: c })); const R = sorteio(9);
    this.t.tabuados.forEach((tb, k) => {
      const ponte = k >= 2, L = tb.s1 - tb.s0, g = new THREE.Group(), passo = ponte ? .3 : .19, larg = ponte ? .2 : .183, inc = Math.atan2(tb.y1 - tb.y0, L);
      if (k === 0) { // plataforma: tábuas no sentido da descida, como no vídeo
        const W = tb.l1 - tb.l0, n = Math.round(W / .2), c = ponto((tb.s0 + tb.s1) / 2); g.position.set(c.x, tb.y0, c.z); g.rotation.y = -c.h;
        for (let i = 0; i < n; i++) this.caixa(g, tons[Math.floor(R() * 4)], .194, .04, L, tb.l0 + (i + .5) * W / n, -.02, 0);
      } else for (let s = tb.s0 + passo / 2; s < tb.s1; s += passo) { const f = (s - tb.s0) / L, c = ponto(s); const o = this.caixa(g, tons[Math.floor(R() * 4)], tb.l1 - tb.l0 + (ponte ? (R() - .5) * .12 : 0), .035, larg, c.x, tb.y0 + (tb.y1 - tb.y0) * f - .0175, c.z); o.rotation.order = 'YXZ'; o.rotation.set(inc, -c.h + (ponte ? (R() - .5) * .03 : 0), 0); }
      this.add(g);
    });
    // corrimãos, pilares, paletes e toras do gate
    const p = ponto(0), y = p.y + gate.altura, g = new THREE.Group(); g.position.set(p.x, y, p.z); g.rotation.y = -p.h; const m = tons[2], W0 = -1.35, W1 = W0 + gate.largura, P = gate.plataforma;
    for (const x of [W0 + .06, W1 - .06]) { for (const s of x < 0 ? [-.1, -1.9, -3.9, -5.9] : [-1.9, -3.9, -5.9]) this.caixa(g, m, .1, 1.1, .1, x, .52, -s); const L = x < 0 ? P : P - 1.9; for (const h of [.35, .7, 1.08]) this.caixa(g, m, h > 1 ? .14 : .05, h > 1 ? .06 : .14, L, x, h, P - L / 2); }
    for (const h of [.35, .7, 1.08]) this.caixa(g, m, gate.largura, .13, .05, (W0 + W1) / 2, h, P - .05);
    for (const x of [W0 + .1, (W0 + W1) / 2, W1 - .1]) for (const s of [.15, 3, P - .1]) this.caixa(g, m, .14, gate.altura + .4, .14, x, -gate.altura / 2 - .22, s);
    for (let i = 0; i < 2; i++) for (let k = 0; k < 7; k++) this.caixa(g, tons[3], .1, .025, 1.05, -1.75 - i * .15, -.55 - k * .17, -1.2 - i * 1.15, 0, 0, 1.2);
    for (const h of [-1.55, -1.3]) this.caixa(g, m, .05, .22, 1.7, 1.65, h, -gate.rampa - .3);
    this.add(g);
    for (let i = 0; i < 7; i++) { const s = 5.4 + i * .95, l = -2 + .03 * i, q = ponto(s, l), h = this.t.malha(q.x, q.z), o = new THREE.Mesh(new THREE.BoxGeometry(.2, .3, .62), new THREE.MeshLambertMaterial({ map: tx, color: i % 2 ? 0xe3bd62 : 0xc99a4a })); o.position.set(q.x, h + .13, q.z); o.rotation.y = -q.h + (R() - .5) * .2; o.castShadow = true; this.add(o); }
  }
  /** Faixa de pano colada no relevo. */
  private pano(s0: number, s1: number, la: (s: number) => number, lb: (s: number) => number, mat: THREE.Material, alt = .022, ondas = 0) {
    const ns = Math.max(2, Math.ceil((s1 - s0) / .18)), nl = 8, p: number[] = [], u: number[] = [], id: number[] = [];
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nl; j++) { const s = s0 + (s1 - s0) * i / ns, l = la(s) + (lb(s) - la(s)) * j / nl, q = ponto(s, l); p.push(q.x, this.t.malha(q.x, q.z) + alt + ondas * Math.abs(ruido(s * 2.3, l * 3)), q.z); u.push(s / 1.5, l / 1.5); if (i < ns && j < nl) { const a = i * (nl + 1) + j, b = a + nl + 1; id.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); g.computeVertexNormals(); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; this.add(o);
  }
  private panos() {
    const mk = (c: string) => new THREE.MeshLambertMaterial({ map: Tx.tecido(c), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), bege = mk('#dbb89c'), cinza = mk('#9ea0a6'), lona = mk('#777a80');
    for (const q of this.t.pecas) {
      const o = q.o; if ((o.tipo === 'mesa' || o.tipo === 'rolo') && o.tapete) { const w = o.tapete === 'cinza' ? .72 : o.larg / 2 - .02, a = o.tipo === 'mesa' ? q.s - o.subida * .97 : q.s - o.comp * .42, b = o.tipo === 'mesa' ? q.s + (o.tapete === 'cinza' ? o.topo : .12) : q.s - o.comp * .1; this.pano(a, b, s => -w + ruido(s, 3) * .05, s => w + ruido(s, 8) * .05, o.tapete === 'bege' ? bege : cinza); }
      if (o.tipo === 'apoio' && o.lona) { const c = (s: number) => o.lado * (this.t.larg(s) / 2 - .9 + o.larg); this.pano(q.a + 1.6, q.b - 1.6, s => c(s) - o.lado * (.02 + .1 * Math.abs(ruido(s, 1))), s => c(s) + o.lado * (.6 + .25 * ruido(s, 5)), lona, .04, .07); }
    }
  }
  private pedras() {
    const geo = [0, 1, 2].map(k => { const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, R = k * 37; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), n = 1 + ruido(v.x * 1.7 + R, v.y * 1.7 + v.z * 2.1) * .07; const q = (a: number) => a + (Math.round(a * 3) / 3 - a) * .35; v.set(q(v.x) * n, q(v.y) * n, q(v.z) * n); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; });
    const mat = new THREE.MeshLambertMaterial({ map: Tx.terra() }), cinza = new THREE.Color(0x857b72), ferro = new THREE.Color(0x9c5a3c), musgo = new THREE.Color(0x76812a), c = new THREE.Color(), D = new THREE.Object3D();
    const por: typeof this.t.solidos[] = [[], [], []]; this.t.solidos.forEach((o, i) => por[i % 3].push(o)); const tM = sDeT(82);
    por.forEach((L, k) => { const m = new THREE.InstancedMesh(geo[k], mat, L.length); L.forEach((o, i) => { D.position.set(o.x, o.y - .02, o.z); D.rotation.set(0, -o.rot, 0); D.scale.set(o.rx, o.h, o.rx * o.alonga); D.updateMatrix(); m.setMatrixAt(i, D.matrix); c.copy(cinza).lerp(ferro, o.s > tM ? .85 : .28).lerp(musgo, o.musgo * .75); if (o.laje) c.lerp(new THREE.Color(0xa79a8c), .5); m.setColorAt(i, c); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; this.add(m); });
    // cascalho decorativo, baixo demais para mudar a colisão
    const R = sorteio(21), n = 12000, m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat, n); let i = 0;
    while (i < n) { const s = R() * S1, t = tDeS(s); if (t < 80 ? R() > (t > 54 ? .5 : .12) : false) continue; const w = this.t.larg(s) / 2, l = (R() + R() + R() - 1.5) / 1.5 * (w + 1), p = ponto(s, l), e = .012 + R() * R() * .034; D.position.set(p.x, this.t.malha(p.x, p.z) + e * .3, p.z); D.rotation.set(R() * 6, R() * 6, 0); D.scale.set(e * 1.4, e, e); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, c.setHex(0xe0a488).lerp(cinza, R() * .4)); i++; } m.receiveShadow = true; m.frustumCulled = false; this.add(m);
  }
  private tubo(pts: THREE.Vector3[], r0: number, r1: number, seg = 8) { const cu = new THREE.CatmullRomCurve3(pts), n = pts.length * 3, g = new THREE.TubeGeometry(cu, n, 1, seg, false), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i <= n; i++) { cu.getPointAt(i / n, c); const r = r0 + (r1 - r0) * i / n + (i === 0 ? r0 * .55 : i === 1 ? r0 * .15 : 0); for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } } return g; }
  private matCasca = { claro: 0xd0c6b4, escuro: 0x7a6857, vermelho: 0xa8664a }; private copaMat!: THREE.Material[]; private copaGeo: THREE.BufferGeometry[] = [];
  private copas: { k: number; m: THREE.Matrix4 }[] = [];
  private copa(x: number, y: number, z: number, e: number, k: number, R: () => number) { const D = new THREE.Object3D(); D.position.set(x, y, z); D.rotation.y = R() * 6.3; D.scale.set(e, e * (.7 + R() * .3), e); D.updateMatrix(); this.copas.push({ k, m: D.matrix.clone() }); }
  private marcos() {
    const casca = Tx.casca(), mats: Record<string, THREE.Material> = {}; for (const [k, c] of Object.entries(this.matCasca)) { mats[k] = new THREE.MeshLambertMaterial({ map: casca, color: c }); } const R = sorteio(55), T = this.t;
    const tronco = (m: Marco, l: number, r: number, incl: number, t = m.t) => { const p = ponto(sDaPeca(t), l), y = T.malha(p.x, p.z), H = 7 + R() * 4, d = new THREE.Vector3(Math.cos(p.h) * incl, 0, Math.sin(p.h) * incl), pts = [0, .25, .5, .75, 1].map((f, i) => new THREE.Vector3(p.x + d.x * H * f + (i ? (R() - .5) * .3 : 0), y - .15 + H * f, p.z + d.z * H * f + (i ? (R() - .5) * .3 : 0))); const g = this.tubo(pts, r, r * .5, 10), o = new THREE.Mesh(g, mats[m.cor ?? 'escuro']); o.castShadow = o.receiveShadow = true; this.add(o); T.addTronco({ x: p.x, z: p.z, r }); const top = pts[4]; for (let i = 0; i < 3; i++) this.copa(top.x + (R() - .5) * 3, top.y + R() * 1.4, top.z + (R() - .5) * 3, 1.5 + R() * .8 + r, 1, R); };
    for (const m of marcos) {
      if (m.k === 'tronco') tronco(m, m.l, m.r!, m.incl ?? 0);
      if (m.k === 'touceira') for (let i = 0; i < m.n!; i++) tronco(m, m.l + (R() - .5) * .75 + .25, m.r! * (.7 + R() * .5), (i - m.n! / 2 + .5) * .075, m.t + (R() - .5) * .07);
      const p = ponto(sDaPeca(m.t), m.l), y = T.malha(p.x, p.z);
      if (m.k === 'raiz') { const pts = [0, 1, 2, 3, 4].map(i => { const f = i / 4 - .5, q = ponto(sDaPeca(m.t) + f * m.h! * .5 + (R() - .5) * .15, m.l + f * m.h!); return new THREE.Vector3(q.x, T.malha(q.x, q.z) + m.r! * .25, q.z); }); const o = new THREE.Mesh(this.tubo(pts, m.r!, m.r! * .5, 6), mats.escuro); o.castShadow = o.receiveShadow = true; this.add(o); }
      if (m.k === 'placa') { const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d')!; g.fillStyle = '#161412'; g.fillRect(0, 0, 256, 80); g.strokeStyle = '#d8d2c4'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 70); g.fillStyle = '#d8d2c4'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('PEPE', 128, 52); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.BoxGeometry(.72, .23, .03), new THREE.MeshLambertMaterial({ map: x })); const q = ponto(sDaPeca(m.t) - .27, m.l + .1); o.position.set(q.x, y + 2.75, q.z); o.rotation.set(0, -p.h, .15); this.add(o); }
      if (m.k === 'poste') { const o = new THREE.Mesh(new THREE.CylinderGeometry(.06, .075, 1.6, 7), mats.escuro); o.position.set(p.x, y + .7, p.z); o.rotation.set((R() - .5) * .15, 0, (R() - .5) * .2); o.castShadow = true; this.add(o); T.addTronco({ x: p.x, z: p.z, r: .08 }); }
      if (m.k === 'toco') { const alto = m.h! > .5, o = new THREE.Mesh(new THREE.CylinderGeometry(m.r! * .85, m.r!, m.h!, 12), alto ? mats.escuro : new THREE.MeshLambertMaterial({ map: casca, color: 0xc7713c })); o.position.set(p.x, y + m.h! * .35, p.z); if (!alto) o.rotation.set(0, -p.h, 1.5); o.castShadow = true; this.add(o); }
      if (m.k === 'arbusto') this.copa(p.x, y + m.r! * .55, p.z, m.r! * .8, 2, R);
    }
  }
  private geoCopa(seed: number, n: number) { const R = sorteio(seed), p: number[] = [], no: number[] = [], u: number[] = [], id: number[] = [], D = new THREE.Object3D(), v = new THREE.Vector3(), nn = new THREE.Vector3(); for (let i = 0; i < n; i++) { const a = R() * 6.3, b = Math.acos(2 * R() - 1), r = .45 + R() * .5; D.position.set(Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * .72, Math.sin(b) * Math.sin(a) * r); D.rotation.set(R() * 6.3, R() * 6.3, R() * 6.3); const s = .42 + R() * .22; D.scale.setScalar(s); D.updateMatrix(); const k = p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x, y, 0).applyMatrix4(D.matrix); p.push(v.x, v.y, v.z); nn.copy(v).normalize().lerp(UP, .45).normalize(); no.push(nn.x, nn.y, nn.z); u.push((x + 1) / 2, (y + 1) / 2); } id.push(k, k + 1, k + 2, k, k + 2, k + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); return g; }
  private vento(m: THREE.Material, f: number) { m.onBeforeCompile = s => { s.uniforms.tp = this.animar; /* folha dos dois lados recebe a mesma luz */ s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); s.vertexShader = 'uniform float tp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat fz=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;transformed.x+=sin(tp*1.7+fz+position.y*2.)*${f.toFixed(3)}*max(position.y+.3,0.);\n#endif`); }; }
  private fatiar(itens: { x: number; z: number; m: THREE.Matrix4; c?: THREE.Color }[], g: THREE.BufferGeometry, mat: THREE.Material, sombra: boolean, tam = 40) { const q = new Map<string, typeof itens>(); for (const i of itens) { const k = `${Math.floor(i.x / tam)},${Math.floor(i.z / tam)}`; (q.get(k) ?? q.set(k, []).get(k)!).push(i); } for (const L of q.values()) { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach((o, i) => { m.setMatrixAt(i, o.m); if (o.c) m.setColorAt(i, o.c); }); m.castShadow = sombra; m.receiveShadow = true; m.computeBoundingSphere(); this.add(m); } }
  private mata() {
    const T = this.t, R = sorteio(101), casca = Tx.casca();
    const tr = [0, 1, 2, 3].map(k => { const r = sorteio(200 + k); return this.tubo([0, .2, .45, .7, 1].map((f, i) => new THREE.Vector3(i ? (r() - .5) * .04 * i : 0, f, i ? (r() - .5) * .04 * i : 0)), .017, .007, 6); });
    const troncos: { x: number; z: number; m: THREE.Matrix4; c: THREE.Color }[][] = [[], [], [], []], D = new THREE.Object3D(), oc: { x: number; z: number }[] = [];
    const arvore = (x: number, z: number, H: number, gros: number, cl: number) => { const y = T.malha(x, z), k = Math.floor(R() * 4); D.position.set(x, y - .2, z); D.rotation.set((R() - .5) * .22, R() * 6.3, (R() - .5) * .22); D.scale.set(H * gros, H, H * gros); D.updateMatrix(); troncos[k].push({ x, z, m: D.matrix.clone(), c: new THREE.Color(R() > .45 ? this.matCasca.escuro : 0xa39480).multiplyScalar(.8 + R() * .4) }); if (projetar(x, z)?.d ?? 99 < 14) T.addTronco({ x, z, r: .017 * H * gros * .9 }); const top = new THREE.Vector3(0, .92, 0).applyMatrix4(D.matrix); for (let i = 0; i < cl; i++) this.copa(top.x + (R() - .5) * H * .32, top.y + (R() - .7) * H * .22, top.z + (R() - .5) * H * .32, H * (.17 + R() * .08), R() > .35 ? 0 : 1, R); };
    for (const zo of zonas) { const s0 = Math.max(0, sDeT(zo.t0)), s1 = Math.min(S1, sDeT(zo.t1)); for (const lado of [-1, 1]) { const dens = lado < 0 ? zo.esq : zo.dir, faixa = 34, n = Math.round((s1 - s0) * faixa / 100 * dens); for (let i = 0; i < n; i++) { const s = s0 + R() * (s1 - s0), l = lado * (zo.min + Math.pow(R(), 1.25) * faixa), p = ponto(s, l), pr = projetar(p.x, p.z); if (pr && (pr.d < zo.min - .1)) continue; const zz = this.zona(p.x, p.z); if ((zz.relva === 'encosta' || zz.t0 === 0) && zo.relva !== zz.relva) continue; if (oc.some(o => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 2.2)) continue; oc.push(p); const fech = dens > 4; arvore(p.x, p.z, fech ? 7.5 + R() * 5 : 5 + R() * 4, fech ? .7 + R() * .8 : 1.2 + R() * .8, fech ? 3 : 5); } } }
    for (const zo of zonas) { if (zo.relva !== 'mata' && zo.esq < 4) continue; const s0 = sDeT(zo.t0), s1 = sDeT(zo.t1); for (const lado of [-1, 1]) { if ((lado < 0 ? zo.esq : zo.dir) < 4) continue; for (let i = 0; i < (s1 - s0) * 1.5; i++) { const s = s0 + R() * (s1 - s0), l = lado * (5.2 + Math.pow(R(), .8) * 26), p = ponto(s, l), pr = projetar(p.x, p.z); if (pr && pr.d < 4.8) continue; if (this.zona(p.x, p.z).relva === 'encosta') continue; const e = 1.1 + R() * 1.5; this.copa(p.x, T.malha(p.x, p.z) + e * (.35 + R() * .9), p.z, e, 2, R); } } }
    for (const a of arvoresGrandes) { const p = ponto(sDeT(a.t), a.l); arvore(p.x, p.z, 9 * a.e, 2, 11); }
    // cinturão de mata ao fundo do campo da jumpline
    for (let i = 0; i < 420; i++) { const s = -10 + R() * 158, l = (R() > .5 ? 1 : -1) * (62 + R() * 38), p = ponto(s, l); if ((projetar(p.x, p.z)?.d ?? 99) > 20 && this.zona(p.x, p.z).t0 === 0) arvore(p.x, p.z, 8 + R() * 4, 1, 4); }
    // descampado: capões e linhas de árvores à distância, como ao fundo das curvas de terra na run
    const a0 = sDeT(84), a1 = sDeT(121); for (let i = 0; i < 46; i++) { const s = a0 + R() * (a1 - a0), l = (R() > .5 ? 1 : -1) * (24 + R() * 62), c = ponto(s, l), az = R() * 6.3, n = 5 + Math.floor(R() * 9); for (let k = 0; k < n; k++) { const u = (k - n / 2) * (2.6 + R()), x = c.x + Math.cos(az) * u + (R() - .5) * 4, z = c.z + Math.sin(az) * u + (R() - .5) * 4; if (x < T.minX + 2 || x > T.maxX - 2 || z < T.minZ + 2 || z > T.maxZ - 2 || (projetar(x, z)?.d ?? 99) < 15) continue; arvore(x, z, 5.5 + R() * 5, 1.1, 5); this.copa(x + (R() - .5) * 3, T.malha(x, z) + 1, z + (R() - .5) * 3, 1.5 + R() * 1.2, 2, R); } }
    tr.forEach((g, k) => this.fatiar(troncos[k], g, new THREE.MeshLambertMaterial({ map: casca }), true));
    // copas
    const tex = [Tx.folhas(1, ['#3c5a1f', '#4f7428', '#648a30', '#2f4a1a', '#7a9c3c']), Tx.folhas(2, ['#547a2a', '#6c9334', '#86aa42', '#3f5f22']), Tx.folhas(3, ['#5d8a2c', '#79a63a', '#96bd4c', '#466d22'])];
    this.copaGeo = [this.geoCopa(11, 16), this.geoCopa(12, 15), this.geoCopa(13, 20)]; this.copaMat = tex.map(t => { const m = new THREE.MeshLambertMaterial({ map: t, alphaTest: .42, side: THREE.DoubleSide, emissive: 0x9fb060, emissiveMap: t, emissiveIntensity: .24 }); this.vento(m, .03); return m; });
    const cs = new THREE.Color(); for (const k of [0, 1, 2]) this.fatiar(this.copas.filter(c => c.k === k).map(c => ({ x: c.m.elements[12], z: c.m.elements[14], m: c.m, c: cs.setScalar(.78 + R() * .4).clone() })), this.copaGeo[k], this.copaMat[k], k !== 0);
  }
  private relva() {
    const T = this.t, R = sorteio(303), D = new THREE.Object3D(); const cruz = (h: number) => { const a = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), p: number[] = [], n: number[] = [], u: number[] = [], id: number[] = []; for (let k = 0; k < 2; k++) { const g = a.clone().rotateY(k * Math.PI / 2 + .4), b = p.length / 3; p.push(...g.attributes.position.array); u.push(...g.attributes.uv.array); for (let i = 0; i < 4; i++) n.push(0, 1, 0); id.push(...[...g.index!.array].map(i => i + b)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.map((v, i) => i % 3 === 1 ? v * h : v), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); return g; };
    const tipos = [{ g: cruz(.55), t: Tx.tufo(1, ['#7fa73a', '#93b948', '#6a9130', '#a5b858'], 60, .8) }, { g: cruz(1), t: Tx.tufo(2, ['#6f9a33', '#8ab344', '#5b8229', '#b1b660']) }, { g: cruz(.8), t: Tx.samambaia() }].map(o => { const m = new THREE.MeshLambertMaterial({ map: o.t, alphaTest: .4, side: THREE.DoubleSide }); this.vento(m, .07); return { g: o.g, m, i: [] as { x: number; z: number; m: THREE.Matrix4; c: THREE.Color }[] }; });
    for (const zo of zonas) { const s0 = Math.max(-8, sDeT(zo.t0)), s1 = Math.min(S1 - 12, sDeT(zo.t1)), dens = zo.relva === 'campo' ? 24 : zo.relva === 'encosta' ? 26 : 22;
      for (let i = 0; i < (s1 - s0) * dens * 2; i++) { const s = s0 + R() * (s1 - s0), w = T.larg(s) / 2, lado = R() > .5 ? 1 : -1, l = lado * (w + Math.pow(R(), 2) * 11), p = ponto(s, l), te = T.terra(p.x, p.z)[0], pr = projetar(p.x, p.z); if (te > .45 || !pr || pr.d < T.larg(pr.s) / 2 - .05) continue; if (T.solidos.some(o => Math.abs(o.x - p.x) < .75 && Math.abs(o.z - p.z) < .75)) continue; const perto = suave(0, 1.6, pr.d - w), sub = zo.sub > .4 && (zo.relva === 'mata' || lado < 0) && R() < zo.sub * .7 * (.35 + .65 * perto); const k = sub ? 2 : zo.relva === 'encosta' && perto > .5 ? 1 : 0, e = k === 0 ? .22 + R() * .2 : k === 1 ? .3 + R() * .35 : .22 + R() * .4 * perto; D.position.set(p.x, T.malha(p.x, p.z) - .04, p.z); D.rotation.set(0, R() * 6.3, 0); D.scale.set(e * 1.9, e * (.8 + R() * .5), e * 1.9); D.updateMatrix(); const b = (zo.relva === 'mata' ? .68 : .85) + R() * .4; tipos[k].i.push({ x: p.x, z: p.z, m: D.matrix.clone(), c: new THREE.Color(b * (.92 + R() * .2), b, b * .85) }); } }
    // touceiras altas no miolo das curvas do descampado
    for (const q of T.pecas) if (q.o.tipo === 'apoio' && q.o.t0 > 83) for (let i = 0; i < 260; i++) { const s = q.a + R() * (q.b - q.a), l = -q.o.lado * (T.larg(s) / 2 - .3 + R() * 2.6), p = ponto(s, l), pr = projetar(p.x, p.z); if (!pr || T.terra(p.x, p.z)[0] > .3) continue; const e = .28 + R() * .3, b = .72 + R() * .4; D.position.set(p.x, T.malha(p.x, p.z) - .05, p.z); D.rotation.set(0, R() * 6.3, 0); D.scale.set(e * 1.5, e * 1.1, e * 1.5); D.updateMatrix(); tipos[1].i.push({ x: p.x, z: p.z, m: D.matrix.clone(), c: new THREE.Color(b, b, b * .85) }); }
    for (const o of tipos) this.fatiar(o.i, o.g, o.m, false, 28);
  }
  /** Folhas secas no chão da mata: só visual, sem espessura. */
  private folhico() {
    const T = this.t, R = sorteio(404), D = new THREE.Object3D(), n = 20000, g = new THREE.CircleGeometry(1, 5).rotateX(-Math.PI / 2), m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), n), c = new THREE.Color(), tons = [0xc9a27c, 0xa97b58, 0xe3cfa8, 0x8c6448, 0xb7a65a, 0xd6b896], a = sDeT(26.8), b = sDeT(81); for (let i = 0; i < n;) { const s = a + R() * (b - a), t = tDeS(s); if (t > 28.6 && t < 42 && R() > .35) continue; const l = (R() + R() - 1) * (T.larg(s) / 2 + 2.6), p = ponto(s, l), e = .012 + R() * .022; D.position.set(p.x, T.malha(p.x, p.z) + .012, p.z); D.rotation.set((R() - .5) * .7, R() * 6, (R() - .5) * .7); D.scale.set(e * 1.7, 1, e * .8); D.updateMatrix(); m.setMatrixAt(i, D.matrix); m.setColorAt(i, c.setHex(tons[Math.floor(R() * 6)])); i++; } m.receiveShadow = true; m.frustumCulled = false; this.add(m);
  }
  private cercas() {
    const m = new THREE.MeshLambertMaterial({ color: 0x6d5a48 }), fio = new THREE.LineBasicMaterial({ color: 0x7a746b }), g = new THREE.CylinderGeometry(.05, .065, 1.35, 6); for (const c of cercas) { const a = sDeT(c.t0), b = sDeT(c.t1), n = Math.round((b - a) / 2.6), ps: THREE.Vector3[] = []; for (let i = 0; i <= n; i++) { const p = ponto(a + (b - a) * i / n, c.l0 + (c.l1 - c.l0) * i / n), y = this.t.malha(p.x, p.z), o = new THREE.Mesh(g, m); o.position.set(p.x, y + .6, p.z); o.rotation.z = Math.sin(i * 7) * .07; o.castShadow = true; this.add(o); ps.push(new THREE.Vector3(p.x, y, p.z)); } for (const h of [.45, .8, 1.15]) this.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ps.map(p => p.clone().setY(p.y + h))), fio)); }
  }
  private estrada() {
    // a estrada cruza a chegada; só o leito visto no vídeo tem evidência
    const c = ponto(sDeT(121.3)), mat = new THREE.MeshLambertMaterial({ map: Tx.terra(), color: 0xc98a68, polygonOffset: true, polygonOffsetFactor: -1 }), az = c.h - 1.75, p: number[] = [], u: number[] = [], id: number[] = [], n = 60, L = 74, W = 5.6; for (let i = 0; i <= n; i++) for (let j = 0; j <= 14; j++) { const a = (i / n - .5) * L, b = (j / 14 - .5) * W, x = c.x + Math.sin(az) * a + Math.cos(az) * b, z = c.z - Math.cos(az) * a + Math.sin(az) * b; p.push(x, this.t.malha(x, z) + .035, z); u.push(a / 3, b / 3); if (i < n && j < 14) { const k = i * 15 + j; id.push(k, k + 15, k + 1, k + 1, k + 15, k + 16); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); g.computeVertexNormals(); (mat as THREE.Material).side = THREE.DoubleSide; const o = new THREE.Mesh(g, mat); o.receiveShadow = true; this.add(o);
  }
  private horizonte() {
    const T = this.t, cx = (T.minX + T.maxX) / 2, cz = (T.minZ + T.maxZ) / 2;
    // serras em faixas: a cor varia em manchas nos dois sentidos, para não formar listras
    const serra = (r: number, h0: number, amp: number, cor: number, nevoa: number) => {
      const n = 360, m = 14, p: number[] = [], co: number[] = [], id: number[] = [], c = new THREE.Color(), ar = new THREE.Color(0xb3c8d2);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
        const a = i / n * Math.PI * 2, X = Math.cos(a), Z = Math.sin(a), f = j / m, topo = h0 + amp * (ruido(X * 4 + r, Z * 4) * .7 + ruido(X * 15, Z * 15 + r) * .22 + ruido(X * 48, Z * 48 + r) * .04), y = -110 + (topo + 110) * f, q = r + (1 - f) * -26;
        p.push(cx + X * q, y, cz + Z * q); const k = ruido(X * 17 + y * .05, Z * 17 + r) * .16 + ruido(X * 46, Z * 46 + y * .16) * .1;
        c.setHex(cor).multiplyScalar(1 + k).lerp(ar, nevoa + (1 - f) * .12); co.push(c.r, c.g, c.b); if (i < n && j < m) { const b = i * (m + 1) + j; id.push(b, b + 1, b + m + 1, b + m + 1, b + 1, b + m + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.setIndex(id);
      const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })); o.frustumCulled = false; this.add(o);
    };
    serra(470, -14, 34, 0x6f9080, .42); serra(440, -48, 28, 0x5f8450, .2);
    const s = new THREE.Mesh(new THREE.CircleGeometry(480, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6d8a44 })); s.position.set(cx, Math.min(...[...T.blocos.values()].map(b => b.a[0])) - 6, cz); this.add(s);
  }
}
