import * as THREE from 'three';
export type Peca = { x: number; z: number; m: THREE.Matrix4; c?: THREE.Color };
type Celula = { e: THREE.Sphere; x: number; z: number; a: number; n: number; d: number; v: number };
const quadro = new THREE.Frustum(), vp = new THREE.Matrix4(), v = new THREE.Vector3();
/**
 * Um tipo de objeto em um desenho só. As peças ficam guardadas por célula; quando muda o conjunto de células à vista
 * (ou que projetam sombra no trecho), só essas são copiadas para a placa, da mais perto para a mais longe.
 */
export class Banco {
  malha: THREE.InstancedMesh; private celulas: Celula[] = []; private m: Float32Array; private c: Float32Array | null; private todas = 0; private comSombra = 0;
  constructor(itens: Peca[], g: THREE.BufferGeometry, mat: THREE.Material, private sombra: boolean, tam: number, private dist: number, corte = 0) {
    const q = new Map<string, Peca[]>(); for (const i of itens) { const k = `${Math.floor(i.x / tam)},${Math.floor(i.z / tam)}`; (q.get(k) ?? q.set(k, []).get(k)!).push(i); }
    this.m = new Float32Array(itens.length * 16); this.c = itens.some(i => i.c) ? new Float32Array(itens.length * 3).fill(1) : null; g.computeBoundingSphere();
    let a = 0; const caixa = new THREE.Box3(), s = new THREE.Sphere();
    for (const [k, L] of q) { const [cx, cz] = k.split(',').map(n => (+n + .5) * tam); caixa.makeEmpty(); L.forEach((o, i) => { o.m.toArray(this.m, (a + i) * 16); if (o.c) o.c.toArray(this.c!, (a + i) * 3); s.copy(g.boundingSphere!).applyMatrix4(o.m); caixa.expandByPoint(v.copy(s.center).addScalar(s.radius)); caixa.expandByPoint(v.copy(s.center).addScalar(-s.radius)); }); this.celulas.push({ e: caixa.getBoundingSphere(new THREE.Sphere()), x: cx, z: cz, a, n: L.length, d: 0, v: 0 }); a += L.length; }
    const M = this.malha = new THREE.InstancedMesh(g, mat, Math.max(1, itens.length)); M.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (this.c) { M.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.c.length), 3); M.instanceColor.setUsage(THREE.DynamicDrawUsage); }
    M.count = 0; M.visible = false; M.frustumCulled = false; M.castShadow = sombra; M.receiveShadow = true;
    // na sombra entram só as células que alcançam o trecho, que vêm primeiro na lista; corte: parte da copa que basta para a sombra
    M.onBeforeShadow = () => { M.count = this.comSombra; if (corte) g.setDrawRange(0, corte); }; M.onAfterShadow = () => { M.count = this.todas; if (corte) g.setDrawRange(0, Infinity); };
  }
  static mirar(cam: THREE.Camera) { quadro.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); }
  private static horizontal = new THREE.Vector3();
  private static vertical = new THREE.Vector3();
  /** Eixos do mapa ortográfico. O teste usa o quadrado real, sem os cantos extras do círculo. */
  static orientarSombra(sol: THREE.Vector3) {
    Banco.horizontal.set(sol.z, 0, -sol.x).normalize();
    Banco.vertical.crossVectors(sol, Banco.horizontal).normalize();
  }
  atualizar(olho: THREE.Vector3, alvo: THREE.Vector3, meioLado: number) {
    // compara com o quadro anterior sem criar nada: isto roda em todos os quadros
    let mudou = false; for (const c of this.celulas) { const dx = c.x - olho.x, dz = c.z - olho.z; c.d = Math.sqrt(dx * dx + dz * dz); let e = 0; if (!this.dist || c.d < Math.abs(this.dist) === this.dist > 0) { if (this.sombra) { v.copy(c.e.center).sub(alvo); const limite = meioLado + c.e.radius; if (Math.abs(v.dot(Banco.horizontal)) <= limite && Math.abs(v.dot(Banco.vertical)) <= limite) e = 2; } if (!e && quadro.intersectsSphere(c.e)) e = 1; } if (e !== c.v) { c.v = e; mudou = true; } }
    if (!mudou) return; const L = this.celulas.filter(c => c.v); L.sort((a, b) => +(b.v > 1) - +(a.v > 1) || a.d - b.d); const M = this.malha, im = M.instanceMatrix, ic = M.instanceColor; let n = 0; this.comSombra = 0;
    for (const c of L) { (im.array as Float32Array).set(this.m.subarray(c.a * 16, (c.a + c.n) * 16), n * 16); if (ic) (ic.array as Float32Array).set(this.c!.subarray(c.a * 3, (c.a + c.n) * 3), n * 3); n += c.n; if (c.v > 1) this.comSombra = n; }
    M.count = this.todas = n; M.visible = n > 0; if (!n) return; im.clearUpdateRanges(); im.addUpdateRange(0, n * 16); im.needsUpdate = true; if (ic) { ic.clearUpdateRanges(); ic.addUpdateRange(0, n * 3); ic.needsUpdate = true; }
  }
}
