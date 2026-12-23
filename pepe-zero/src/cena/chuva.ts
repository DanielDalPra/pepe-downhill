import * as THREE from 'three';
/** Chuva em volta da câmera. A placa de vídeo calcula a queda; cada gota risca na direção em que ela passa pela câmera em movimento. */
export class Chuva {
  malha: THREE.Mesh; private u = { t: { value: 0 }, eu: { value: new THREE.Vector3() }, anda: { value: new THREE.Vector3() }, forca: { value: 1 }, px: { value: .002 } }; private antes = new THREE.Vector3(); private tem = false;
  constructor(leve: boolean) {
    const n = leve ? 1500 : 4200, p = new Float32Array(n * 12), q = new Float32Array(n * 8), id: number[] = []; let k = 11; const r = () => (k = k * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { const a = [r(), r(), r()]; for (let c = 0; c < 4; c++) { p.set(a, (i * 4 + c) * 3); q.set([c & 1 ? 1 : -1, c >> 1], (i * 4 + c) * 2); } const o = i * 4; id.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('canto', new THREE.BufferAttribute(q, 2)); g.setIndex(id);
    this.malha = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: this.u,
      vertexShader: `attribute vec2 canto;uniform float t;uniform vec3 eu;uniform vec3 anda;uniform float px;varying float a;varying vec2 c;
        void main(){vec3 B=vec3(22.,13.,22.),q=vec3(1.4+sin(position.x*40.)*.5,-9.5-position.y*2.,.7);vec3 w=mod(position*B+q*t-eu+B*.5,B)-B*.5+eu;vec3 r=(q-anda)*.013;
        vec4 v0=viewMatrix*vec4(w,1.),v1=viewMatrix*vec4(w-r,1.);vec2 d=normalize(v1.xy/max(-v1.z,.1)-v0.xy/max(-v0.z,.1)+1e-5);vec4 v=mix(v0,v1,canto.y);float z=max(-v.z,.1),e=max(.0016,px*z*.55);v.xy+=vec2(-d.y,d.x)*canto.x*e;
        gl_Position=projectionMatrix*v;c=canto;a=smoothstep(.5,1.6,z)*(1.-smoothstep(8.,11.,z))*min(1.,.0016/e*1.6);}`,
      fragmentShader: 'uniform float forca;varying float a;varying vec2 c;void main(){float k=a*forca*(1.-c.x*c.x)*(1.-abs(c.y*2.-1.));if(k<.01)discard;gl_FragColor=vec4(vec3(.72,.77,.82),k*.62);}' })); this.malha.frustumCulled = false; this.malha.renderOrder = 6; this.malha.visible = false;
  }
  atualizar(t: number, cam: THREE.PerspectiveCamera, dt: number, forca: number, altura: number) {
    if (!this.malha.visible) return; const u = this.u; u.t.value = t; u.forca.value = forca; u.px.value = 2 * Math.tan(cam.fov * Math.PI / 360) / altura; cam.updateMatrixWorld(); u.eu.value.copy(cam.position); if (this.tem && dt > 0) { this.antes.sub(cam.position).multiplyScalar(-1 / dt); if (this.antes.length() < 30) u.anda.value.lerp(this.antes, .4); } else u.anda.value.set(0, 0, 0); this.antes.copy(cam.position); this.tem = true;
  }
}
