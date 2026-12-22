import * as THREE from 'three';
/** Guidão, garfo e roda na frente da câmera. Desenho próprio, sem marca. Eixo -Z = frente. */
export class Guidao {
  raiz = new THREE.Group(); private dir = new THREE.Group(); private roda = new THREE.Group(); private garfo = new THREE.Group();
  constructor() {
    const L = (c: number, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: .55, metalness: e }), bar = L(0xb3a58c, .5), pr = L(0x1b1b1d), ouro = L(0xa56a22, .6), pneu = new THREE.MeshStandardMaterial({ color: 0x4a3c32, roughness: 1 }), azul = L(0x1a93b8, .5), luva = L(0x17181b), tela = L(0xe8e8e4);
    const cil = (p: THREE.Object3D, m: THREE.Material, a: number[], b: number[], r: number, r2 = r) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, A.distanceTo(B), 12), m); o.position.copy(A).lerp(B, .5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()); o.castShadow = true; p.add(o); return o; };
    const g = this.dir;
    for (const s of [-1, 1]) { cil(g, bar, [0, 0, 0], [s * .13, .005, 0], .017); cil(g, bar, [s * .13, .005, 0], [s * .22, .035, .012], .016, .013); cil(g, bar, [s * .22, .035, .012], [s * .3, .038, .03], .012); cil(g, pr, [s * .27, .038, .025], [s * .39, .04, .05], .017);
      const m = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 9), luva); m.scale.set(1.05, .75, .95); m.position.set(s * .33, .05, .035); g.add(m); for (let i = 0; i < 3; i++) cil(g, luva, [s * (.295 + i * .03), .06, .01], [s * (.295 + i * .03), .035, -.035], .013); cil(g, luva, [s * .34, .045, .06], [s * .4, -.02, .32], .035, .042); cil(g, pr, [s * .22, .03, 0], [s * .3, .015, -.055], .006); cil(g, azul, [s * .055, .012, -.055], [s * .055, .03, -.055], .02); cil(g, pr, [s * .035, 0, -.03], [s * .035, 0, .03], .019); }
    cil(g, pr, [0, -.02, -.06], [0, -.02, .02], .03);
    for (const s of [-1, 1]) cil(this.garfo, ouro, [s * .065, -.02, -.07], [s * .065, -.36, -.24], .019);
    cil(this.garfo, pr, [-.075, -.1, -.11], [.075, -.1, -.11], .02); for (const s of [-1, 1]) cil(this.garfo, pr, [s * .065, -.36, -.24], [s * .062, -.62, -.36], .026);
    const t = new THREE.Mesh(new THREE.TorusGeometry(.335, .03, 12, 48).rotateY(Math.PI / 2), pneu); this.roda.add(t); const cr = new THREE.BoxGeometry(.05, .012, .016); for (let i = 0; i < 64; i++) { const a = i / 64 * 6.2832, o = new THREE.Mesh(cr, pneu); o.position.set((i % 2 ? .008 : -.008), Math.sin(a) * .365, Math.cos(a) * .365); o.rotation.x = -a + Math.PI / 2; this.roda.add(o); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; cil(this.roda, pr, [0, 0, 0], [0, Math.sin(a) * .31, Math.cos(a) * .31], .0025); }
    this.roda.position.set(0, -.62, -.4); const af = new THREE.Mesh(new THREE.BoxGeometry(.075, .012, .2), pr); af.position.set(0, -.24, -.42); af.rotation.x = -.15; this.garfo.add(af); g.add(this.garfo, this.roda);
    cil(this.raiz, tela, [0, -.05, .03], [0, -.32, .42], .032, .03); this.raiz.add(g);
  }
  atualizar(esterco: number, comp: number, giro: number) { this.dir.rotation.y = -esterco; this.roda.rotation.x = -giro; this.roda.position.y = -.68 + comp * .8; this.roda.position.z = -.42 + comp * .3; }
}
