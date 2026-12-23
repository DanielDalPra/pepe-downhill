import * as THREE from 'three';
import type { Terreno } from '../pista/terreno';
import { osso, type Acervo, type Osso } from './acervo';
import { dobra } from './piloto';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), X = V(1), Y = V(0, 1), FRENTE = V(0, 0, -1);
/** Pose de um instante. rumo como na pista: 0 olha para -Z. pesc e cab abaixam pescoço e cabeça; vira olha para o lado; anda de 0 a 1; briga escora as patas e empurra. */
export interface PoseBoi { x: number; z: number; rumo: number; passo: number; anda: number; pesc: number; cab: number; vira: number; briga: number; t: number }
/** Um zebu de quinze ossos. As patas procuram o chão de verdade debaixo delas. */
export class Boi {
  grupo = new THREE.Group(); /** Onde cada casco está pisando, no mundo. */ cascos = [V(), V(), V(), V()]; private o: { b: THREE.Bone; a: THREE.Vector3; f: THREE.Vector3; l: THREE.Vector3; c: number }[] = []; private n: Record<string, number> = {};
  constructor(private t: Terreno, ac: Acervo, pelo: number, escuro: number) {
    const O = (ac.dados('boi') as unknown as { ossos: Osso[] }).ossos, inv: THREE.Matrix4[] = [], v = (a: number[]) => V(a[0], a[1], a[2]);
    O.forEach(([nome, a, b, l], i) => { const o = new THREE.Bone(); o.matrixAutoUpdate = false; this.grupo.add(o); this.n[nome] = i; this.o.push({ b: o, a: v(a), f: v(b), l: v(l), c: v(a).distanceTo(v(b)) }); inv.push(osso(o.matrix, v(a), v(b), v(l)).clone().invert()); });
    const esq = new THREE.Skeleton(this.o.map(o => o.b), inv), m = (c: number, r: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), mt: Record<string, THREE.MeshStandardMaterial> = { pelo: m(pelo, .82), orelha: m(new THREE.Color(pelo).multiplyScalar(.8).getHex(), .85), chifre: m(0x8c7a62, .42), olho: m(0x0b0807, .12), focinho: m(0x2c2220, .38), cilio: m(0x1c130e, .9), casco: m(0x2b231d, .6), vassoura: m(0x1a120d, .95) };
    mt.pelo.onBeforeCompile = s => { s.uniforms.escuro = { value: new THREE.Color(escuro) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 escuro;varying vec3 vB;float hP(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float nP(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hP(i),hP(i+vec3(1,0,0)),f.x),mix(hP(i+vec3(0,1,0)),hP(i+vec3(1,1,0)),f.x),f.y),mix(mix(hP(i+vec3(0,0,1)),hP(i+vec3(1,0,1)),f.x),mix(hP(i+vec3(0,1,1)),hP(i+vec3(1,1,1)),f.x),f.y),f.z);}')
        // pescoço, cupim e canelas mais escuros, barriga clara, pelo riscado e terra vermelha grudada embaixo
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat m=nP(vB*4.)*.6+nP(vB*11.)*.4,fr=smoothstep(.1,.75,-vB.z+(m-.5)*.5),ca=smoothstep(.62,.3,vB.y+(m-.5)*.2),cu=smoothstep(1.38,1.55,vB.y)*smoothstep(-.75,-.1,vB.z);diffuseColor.rgb=mix(diffuseColor.rgb,escuro,clamp(max(max(fr*.75,ca*.8),cu*.6),0.,1.));diffuseColor.rgb*=1.+.35*smoothstep(.95,.7,vB.y)*smoothstep(.55,.65,vB.y);diffuseColor.rgb*=.8+.2*nP(vB*vec3(160.,40.,40.))+.25*m;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.12,.06),smoothstep(.5,.72,nP(vB*7.+3.))*smoothstep(1.1,.3,vB.y)*.6);'); };
    for (const g of Object.values(ac.pegar('boi')!)) for (const [k, geo] of Object.entries(g)) { const o = new THREE.SkinnedMesh(geo, mt[k]); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.bind(esq, new THREE.Matrix4()); this.grupo.add(o); }
  }
  private poe(n: string, a: THREE.Vector3, b: THREE.Vector3, l: THREE.Vector3) { const o = this.o[this.n[n]]; osso(o.b.matrix, a, b, l, a.distanceTo(b) / o.c); o.b.matrixWorldNeedsUpdate = true; }
  pose(p: PoseBoi) {
    const g = this.grupo, T = this.t, c = Math.cos(p.rumo), s = Math.sin(p.rumo), mundo = (x: number, z: number) => [p.x + c * x - s * z, p.z + s * x + c * z] as const; g.position.set(p.x, 0, p.z); g.rotation.y = -p.rumo;
    const tranco = p.briga * (Math.sin(p.t * 2.3) * .1 + Math.sin(p.t * 7.1) * .025);
    // passada de boi: uma pata por vez, três sempre no chão
    const pes = [['E', -1, .57 * -1, .25], ['D', 1, -.57, .75], ['E', -1, .79, 0], ['D', 1, .79, .5]].map(([, lado, z0, of], i) => { const L = 1.1, fz = (((p.passo / L + (of as number)) % 1) + 1) % 1, ar = fz > .66 ? (fz - .66) / .34 : -1, dz = ar < 0 ? -.36 + fz / .66 * .72 : .36 - .72 * (ar * ar * (3 - 2 * ar)), pis = p.briga * Math.max(0, Math.sin(p.t * 3.1 + i * 1.9)) ** 6; const x = (lado as number) * (.17 + .05 * p.briga), z = (z0 as number) + dz * p.anda + p.briga * (i > 1 ? .22 : .1) - pis * .1, [wx, wz] = mundo(x, z), chao = T.malha(wx, wz); this.cascos[i].set(wx, chao, wz); return V(x, chao + .1 + (ar < 0 ? 0 : Math.sin(ar * Math.PI) * .13) * p.anda + pis * .09, z); });
    const hf = (pes[0].y + pes[1].y) / 2 - .1, ht = (pes[2].y + pes[3].y) / 2 - .1, chao = (hf + ht) / 2, arf = Math.atan2(hf - ht, 1.36) - p.briga * .05, balanco = Math.sin(p.passo / 1.1 * Math.PI * 4) * .018 * p.anda, respira = Math.sin(p.t * (p.briga ? 5 : 1.8)) * .006;
    const B = new THREE.Matrix4().makeRotationX(arf); B.premultiply(new THREE.Matrix4().makeRotationZ(Math.sin(p.passo / 1.1 * Math.PI * 2) * .025 * p.anda)); B.setPosition(0, chao + balanco + respira - .05 * p.briga - .015, -tranco - .06 * p.briga);
    const b = (v: THREE.Vector3) => v.clone().applyMatrix4(B), O = (n: string) => this.o[this.n[n]], gira = (v: THREE.Vector3, lado: number, baixa: number) => v.applyAxisAngle(X, -baixa).applyAxisAngle(Y, -lado).applyAxisAngle(X, arf);
    this.poe('corpo', b(O('corpo').a), b(O('corpo').f), Y);
    const q = O('pescoco'), h = O('cabeca'), n0 = b(q.a), acena = Math.sin(p.passo / 1.1 * Math.PI * 4) * .04 * p.anda, pe = p.pesc + acena, n1 = n0.clone().add(gira(q.f.clone().sub(q.a), p.vira * .55, pe)), up1 = gira(Y.clone(), p.vira * .55, pe), h1 = n1.clone().add(gira(h.f.clone().sub(h.a), p.vira, pe + p.cab)), up2 = gira(Y.clone(), p.vira, pe + p.cab).applyAxisAngle(FRENTE, p.briga * .22 * Math.sin(p.t * 1.7)); this.poe('pescoco', n0, n1, up1); this.poe('cabeca', n1, h1, up2);
    const r1 = O('rabo1'), r2 = O('rabo2'), abana = Math.sin(p.t * 2.6) * (.18 + .25 * Math.max(0, Math.sin(p.t * .6))), t0 = b(r1.a), t1 = t0.clone().add(r1.f.clone().sub(r1.a).applyAxisAngle(FRENTE, abana).applyAxisAngle(X, p.briga * .5)), t2 = t1.clone().add(r2.f.clone().sub(r2.a).applyAxisAngle(FRENTE, abana * 1.9 + Math.sin(p.t * 2.6 - .8) * .2).applyAxisAngle(X, p.briga * .7)); this.poe('rabo1', t0, t1, V(0, 0, 1)); this.poe('rabo2', t1, t2, V(0, 0, 1));
    for (const [i, l] of ['E', 'D'].entries()) {
      const om = b(O('braco' + l).a), pf = pes[i], jo = dobra(om, pf, .56, .42, FRENTE); this.poe('braco' + l, om, jo, FRENTE); this.poe('canelaF' + l, jo, pf, FRENTE);
      const qd = b(O('coxa' + l).a), pt = pes[i + 2], ja = pt.clone().add(V(0, .418, .07 - (pt.z - .79) * .22)), es = dobra(qd, ja, .287, .356, FRENTE); this.poe('coxa' + l, qd, es, FRENTE); this.poe('jarrete' + l, es, ja, FRENTE); this.poe('canelaT' + l, ja, pt, FRENTE); }
  }
}
