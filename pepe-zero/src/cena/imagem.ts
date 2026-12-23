import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
/** Imagem de câmera: sombra de contato, borrão de movimento, curva de filme, vinheta e grão. No modo leve, desenha direto. */
const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Imagem {
  private rt: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private qa: FullScreenQuad; private qf: FullScreenQuad; private antes = new THREE.Matrix4(); private vp = new THREE.Matrix4(); private tem = false; private t = 0; private tam = new THREE.Vector2(); private ex = 0;
  constructor(private r: THREE.WebGLRenderer, public leve: boolean) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    const base = { d: { value: this.rt.depthTexture }, ip: { value: new THREE.Matrix4() }, tx: { value: new THREE.Vector2() } };
    this.qa = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...base, p: { value: new THREE.Matrix4() } }, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D d;uniform mat4 ip;uniform mat4 p;uniform vec2 tx;
      // lê sempre no centro do pixel: na divisa entre dois, a leitura oscila e risca o chão
      vec3 pos(vec2 q){q=(floor(q/tx)+.5)*tx;vec4 a=ip*vec4(vec3(q,textureLod(d,q,0.).r)*2.-1.,1.);return a.xyz/a.w;}
      void main(){vec2 u0=u+tx*.25;vec3 c=pos(u0);if(c.z<-90.){gl_FragColor=vec4(1.);return;}
        vec3 l=pos(u0-vec2(tx.x,0.)),r=pos(u0+vec2(tx.x,0.)),b=pos(u0-vec2(0.,tx.y)),t=pos(u0+vec2(0.,tx.y));
        vec3 dx=abs(l.z-c.z)<abs(r.z-c.z)?c-l:r-c,dy=abs(b.z-c.z)<abs(t.z-c.z)?c-b:t-c,n=normalize(cross(dx,dy));
        float g=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))*6.2832,R=clamp(-c.z*.09,.12,.9),o=0.;
        for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,a=g+float(i)*2.4;vec2 s=vec2(cos(a),sin(a))*f*R*p[1][1]/-c.z*.5;s.x*=tx.x/tx.y;vec3 v=pos(u0+s)-c;float m=length(v)+1e-4;o+=max(0.,dot(v/m,n)-.26)*smoothstep(R*2.,R*.4,m);}
        gl_FragColor=vec4(vec3(mix(clamp(1.-o/12.*2.3,.42,1.),1.,smoothstep(18.,45.,-c.z))),1.);}` }));
    this.qf = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...base, c: { value: this.rt.texture }, a: { value: this.ao.texture }, re: { value: new THREE.Matrix4() }, mb: { value: 0 }, t: { value: 0 }, ex: { value: 1 }, at: { value: new THREE.Vector2() } }, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D c;uniform sampler2D a;uniform sampler2D d;uniform mat4 re;uniform float mb;uniform float t;uniform float ex;uniform vec2 at;
      vec3 filme(vec3 x){x*=1.16*ex;x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 y=x*(x+.0245786)-.000090537,z=x*(.983729*x+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(y/z),0.,1.);}
      void main(){float z=textureLod(d,u,0.).r;vec3 k=texture2D(c,u).rgb;
        if(mb>0.&&z>.952){vec4 q=re*vec4(vec3(u,z)*2.-1.,1.);vec2 v=(u-(q.xy/q.w*.5+.5))*mb;float L=length(v);v*=min(1.,.02/max(L,1e-5));float w=1.,j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));for(int i=0;i<7;i++){vec2 s=u-v*((float(i)+j)/7.-.5);float e=step(.952,textureLod(d,s,0.).r);k+=textureLod(c,s,0.).rgb*e;w+=e;}k/=w;}
        float o=0.;for(int i=0;i<4;i++)o+=texture2D(a,u+(vec2(float(i&1),float(i>>1))*2.-1.)*at).r;o*=.25;k*=mix(vec3(o),vec3(1.),.12+.1*smoothstep(.4,2.,k));
        k=filme(k);float g=dot(k,vec3(.2126,.7152,.0722));k=clamp(mix(vec3(g),k,1.13),0.,1.);k=mix(k,k*k*(3.-2.*k),.22);
        k*=1.-.24*pow(length((u-.5)*vec2(1.05,1.))*1.35,2.6);
        k=mix(k*12.92,1.055*pow(max(k,1e-5),vec3(1./2.4))-.055,step(.0031308,k));
        k+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;gl_FragColor=vec4(k,1.);}` }));
  }
  /** borrao: 0 desliga; 1 equivale ao tempo entre dois quadros a 60 por segundo. */
  render(cena: THREE.Scene, cam: THREE.PerspectiveCamera, dt = 0, alvo = 1) {
    const r = this.r; r.info.reset(); this.ex = this.ex && dt > 0 ? this.ex + (alvo - this.ex) * (1 - Math.exp(-dt * 1.6)) : alvo; if (this.leve) { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.75 * this.ex; r.setRenderTarget(null); r.render(cena, cam); return; }
    r.getDrawingBufferSize(this.tam); const { x, y } = this.tam; if (this.rt.width !== x || this.rt.height !== y) { this.rt.setSize(x, y); this.ao.setSize(x >> 1, y >> 1); }
    r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.rt); r.render(cena, cam);
    const a = (this.qa.material as THREE.ShaderMaterial).uniforms, f = (this.qf.material as THREE.ShaderMaterial).uniforms; a.ip.value.copy(cam.projectionMatrixInverse); a.p.value.copy(cam.projectionMatrix); a.tx.value.set(1 / x, 1 / y); r.setRenderTarget(this.ao); this.qa.render(r);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); f.re.value.copy(this.vp).invert().premultiply(this.antes); f.mb.value = this.tem && dt > 0 && dt < .05 ? Math.min(1.1, .008 / dt) : 0; this.antes.copy(this.vp); this.tem = dt > 0; f.ex.value = this.ex; f.at.value.set(2 / x, 2 / y); f.t.value = this.t = (this.t + 7.13) % 97;
    r.setRenderTarget(null); this.qf.render(r);
  }
}
