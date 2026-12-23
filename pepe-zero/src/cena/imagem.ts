import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
/** Imagem de câmera: sombra de contato, borrão de movimento, curva de filme, vinheta e grão. No modo leve, desenha direto. */
const V = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Imagem {
  private rt: THREE.WebGLRenderTarget; private ao: THREE.WebGLRenderTarget; private qa: FullScreenQuad; private qf: FullScreenQuad; private antes = new THREE.Matrix4(); private vp = new THREE.Matrix4(); private tem = false; private t = 0; private tam = new THREE.Vector2(); private ex = 0;
  /** Lente de câmera de ação: liga a distorção, a exposição automática, o clarão e o resto. */ lente = false; /** Lente molhada, barro nela e relógio das gotas. */ molhada = 0; barro = 0; relogio = 0; /** Desliga o borrão por movimento da câmera, para filmar de fora com a câmera seguindo a bike. */ semBorrao = false; private med: THREE.WebGLRenderTarget[]; private cl: THREE.WebGLRenderTarget[]; private qm: FullScreenQuad; private qc: FullScreenQuad;
  constructor(private r: THREE.WebGLRenderer, public leve: boolean) {
    this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }); this.ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    const base = { d: { value: this.rt.depthTexture }, ip: { value: new THREE.Matrix4() }, tx: { value: new THREE.Vector2() } };
    const alvo = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); this.med = [alvo(), alvo()]; this.cl = [alvo(), alvo()]; for (const m of this.med) m.texture.minFilter = m.texture.magFilter = THREE.NearestFilter;
    // fotômetro: média da cena com peso no centro. A câmera fecha rápido no claro e abre devagar no escuro.
    this.qm = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { c: { value: this.rt.texture }, m: { value: null }, dt: { value: 0 } }, vertexShader: V, fragmentShader: `uniform sampler2D c;uniform sampler2D m;uniform float dt;void main(){float s=0.,w=0.;for(int i=0;i<48;i++){float f=(float(i)+.5)/48.,a=float(i)*2.39996;vec2 q=.5+vec2(cos(a),sin(a))*sqrt(f)*.46;float p=1.3-f;s+=p*log(clamp(dot(textureLod(c,q,0.).rgb,vec3(.2126,.7152,.0722)),.004,4.));w+=p;}float n=s/w,v=texture2D(m,vec2(.5)).r;gl_FragColor=vec4(dt<=0.?n:mix(v,n,1.-exp(-dt*(n>v?4.5:1.7))),0.,0.,1.);}` }));
    // clarão: o que estoura vaza em volta, em um quadro pequeno borrado nos dois sentidos
    this.qc = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { c: { value: null }, p: { value: new THREE.Vector2() }, corte: { value: 0 } }, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D c;uniform vec2 p;uniform float corte;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-7;i<8;i++){float f=float(i),g=exp(-f*f*.045);vec3 k=textureLod(c,u+p*f*1.5,0.).rgb;if(corte>0.){k=min(k*corte,vec3(9.));float l=max(k.r,max(k.g,k.b));k*=smoothstep(.75,1.6,l);}s+=k*g;w+=g;}gl_FragColor=vec4(s/w,1.);}` }));
    this.qa = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...base, p: { value: new THREE.Matrix4() } }, vertexShader: V, fragmentShader: `varying vec2 u;uniform sampler2D d;uniform mat4 ip;uniform mat4 p;uniform vec2 tx;
      // lê sempre no centro do pixel: na divisa entre dois, a leitura oscila e risca o chão
      vec3 pos(vec2 q){q=(floor(q/tx)+.5)*tx;vec4 a=ip*vec4(vec3(q,textureLod(d,q,0.).r)*2.-1.,1.);return a.xyz/a.w;}
      void main(){vec2 u0=u+tx*.25;vec3 c=pos(u0);if(c.z<-90.){gl_FragColor=vec4(1.);return;}
        vec3 l=pos(u0-vec2(tx.x,0.)),r=pos(u0+vec2(tx.x,0.)),b=pos(u0-vec2(0.,tx.y)),t=pos(u0+vec2(0.,tx.y));
        vec3 dx=abs(l.z-c.z)<abs(r.z-c.z)?c-l:r-c,dy=abs(b.z-c.z)<abs(t.z-c.z)?c-b:t-c,n=normalize(cross(dx,dy));
        float g=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))))*6.2832,R=clamp(-c.z*.09,.12,.9),o=0.;
        for(int i=0;i<12;i++){float f=(float(i)+.5)/12.,a=g+float(i)*2.4;vec2 s=vec2(cos(a),sin(a))*f*R*p[1][1]/-c.z*.5;s.x*=tx.x/tx.y;vec3 v=pos(u0+s)-c;float m=length(v)+1e-4;o+=max(0.,dot(v/m,n)-.26)*smoothstep(R*2.,R*.4,m);}
        gl_FragColor=vec4(vec3(mix(clamp(1.-o/12.*2.3,.42,1.),1.,smoothstep(18.,45.,-c.z))),1.);}` }));
    this.qf = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...base, c: { value: this.rt.texture }, a: { value: this.ao.texture }, re: { value: new THREE.Matrix4() }, mb: { value: 0 }, t: { value: 0 }, ex: { value: 1 }, at: { value: new THREE.Vector2() }, le: { value: 0 }, asp: { value: 1 }, md: { value: this.med[0].texture }, cl: { value: this.cl[1].texture }, rs: { value: 0 }, mo: { value: 0 }, ba: { value: 0 }, rel: { value: 0 } }, vertexShader: V, fragmentShader: `varying vec2 u;uniform float le;uniform float asp;uniform float rs;uniform sampler2D md;uniform sampler2D cl;uniform vec2 tx;
      // grande angular: o meio fica maior e as bordas se curvam; o canto da tela é o canto do quadro desenhado
      vec2 vidro(vec2 q){vec2 p=(q-.5)*2.*vec2(asp,1.);float R=length(vec2(asp,1.)),r=max(length(p),1e-4);return .5+(q-.5)*R*tan(le*r/R)/(r*tan(le));}
      float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float sujo(vec2 q){float s=0.;for(int i=0;i<14;i++){float f=float(i);vec2 o=vec2(h2(vec2(f,3.1)),h2(vec2(f,7.7)));float r=.008+.05*pow(h2(vec2(f,1.3)),3.);vec2 e=(q-o)*vec2(asp,1.);s+=(1.-smoothstep(r*.3,r,length(e)))*(.3+.5*h2(vec2(f,9.)));}return s;}
      uniform float mo;uniform float ba;uniform float rel;
      // gotas de chuva: cada uma nasce num canto da grade, escorre um pouco e some; dentro dela a cena aparece torta
      vec2 gotas(vec2 p){vec2 o=vec2(0.);for(int i=0;i<2;i++){float N=i==0?5.5:10.;vec2 q=(p-.5)*vec2(asp,1.)*N+float(i)*13.7,id=floor(q),f=fract(q)-.5;float r=h2(id+.31),k=rel*(.1+.12*r)+r*9.,v=fract(k),n=h2(id+floor(k)*1.7);if(n<.5)continue;vec2 c=(vec2(h2(id+floor(k)),h2(id+floor(k)+5.))-.5)*.5+vec2(0.,-.18*v*v);vec2 e=f-c;e.y*=.82;float R=(.07+.15*n*h2(id+2.))*(1.-.3*v),d=length(e);float m=smoothstep(R,R*.55,d)*smoothstep(0.,.03,v)*smoothstep(1.,.75,v);o-=e/R*m*(.045-.018*float(i));}return o/vec2(asp,1.);}
      float respingo(vec2 q){float s=0.;for(int i=0;i<16;i++){float f=float(i)+40.;vec2 o=vec2(h2(vec2(f,3.1)),h2(vec2(f,7.7)));vec2 e=(q-o)*vec2(asp,1.);float an=atan(e.y,e.x),r=(.006+.03*pow(h2(vec2(f,1.3)),2.5))*(1.+.35*sin(an*3.+f)+.2*sin(an*7.+f*2.))*smoothstep(0.,.25,ba-h2(vec2(f,9.))*.85);s=max(s,1.-smoothstep(r*.72,r,length(e)));}return s*smoothstep(.22,.42,length((q-.5)*vec2(1.,1.1)));}
      uniform sampler2D c;uniform sampler2D a;uniform sampler2D d;uniform mat4 re;uniform float mb;uniform float t;uniform float ex;uniform vec2 at;
      vec3 filme(vec3 x){x*=1.16*ex;x=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*x;vec3 y=x*(x+.0245786)-.000090537,z=x*(.983729*x+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(y/z),0.,1.);}
      void main(){vec2 u0=u,u=u0;float raio=length((u0-.5)*vec2(asp,1.))/length(vec2(asp,1.))*2.,gan=1.;if(mo>0.)u0+=gotas(u0)*mo;if(le>0.){u=vidro(u0);
          // o sensor lê linha por linha: girando rápido, a imagem entorta um pouco
          if(rs!=0.){vec4 q=re*vec4(vec3(u,.9999)*2.-1.,1.);u+=clamp((u-(q.xy/q.w*.5+.5))*rs*(u0.y-.5),-.02,.02);u=clamp(u,.001,.999);}
          gan=clamp(exp((log(.33)-texture2D(md,vec2(.5)).r-log(ex))*.55),.72,2.);}
        float z=textureLod(d,u,0.).r;vec3 k=texture2D(c,u).rgb,viz=k;
        if(le>0.){vec2 fr=(u-.5)*.0021*raio*raio;k.r=texture2D(c,u+fr).r;k.b=texture2D(c,u-fr).b;viz=(texture2D(c,u+tx*vec2(1.3,0.)).rgb+texture2D(c,u-tx*vec2(1.3,0.)).rgb+texture2D(c,u+tx*vec2(0.,1.3)).rgb+texture2D(c,u-tx*vec2(0.,1.3)).rgb)*.25;}float L0=0.;
        if(mb>0.&&z>.952){vec4 q=re*vec4(vec3(u,z)*2.-1.,1.);vec2 v=(u-(q.xy/q.w*.5+.5))*mb;float L=length(v);v*=min(1.,mix(.02,.034,step(.001,le))/max(L,1e-5));L0=length(v);float w=1.,j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));for(int i=0;i<7;i++){vec2 s=u-v*((float(i)+j)/7.-.5);float e=step(.952,textureLod(d,s,0.).r);k+=textureLod(c,s,0.).rgb*e;w+=e;}k/=w;}
        float o=0.;for(int i=0;i<4;i++)o+=texture2D(a,u+(vec2(float(i&1),float(i>>1))*2.-1.)*at).r;o*=.25;k*=mix(vec3(o),vec3(1.),.12+.1*smoothstep(.4,2.,k));
        if(le>0.){k*=gan;viz*=gan;
          // nitidez de câmera: contorno duro no que está parado; a cor vem mais borrada que o brilho, como no vídeo comprimido
          vec3 W=vec3(.2126,.7152,.0722);float a0=dot(k,W)+1e-4,a1=dot(viz,W)+1e-4,parado=1.-smoothstep(.0015,.008,L0);k=mix(k,viz*a0/a1,.45*parado);k*=exp(clamp(log(a0/a1),-.45,.45)*.55*parado);
          vec3 b=texture2D(cl,u).rgb;k+=b*(.2+.4*sujo(u0));k=mix(k,k*k/(k+.06)*1.22,.42);k*=1.-.03*sujo(u0);}
        if(ba>0.)k=mix(k,vec3(.05,.022,.012)*(.5+dot(k,vec3(.33))),respingo(u0)*.88);
        k=filme(k);float g=dot(k,vec3(.2126,.7152,.0722));k=clamp(mix(vec3(g),k,1.13),0.,1.);k=mix(k,k*k*(3.-2.*k),.22);
        k*=1.-mix(.24*pow(length((u0-.5)*vec2(1.05,1.))*1.35,2.6),.42*pow(raio,3.2),step(.001,le));
        k=mix(k*12.92,1.055*pow(max(k,1e-5),vec3(1./2.4))-.055,step(.0031308,k));
        k+=(fract(sin(dot(gl_FragCoord.xy+t,vec2(12.9898,78.233)))*43758.5453)-.5)*.014;if(le>0.){float lu=dot(k,vec3(.3,.6,.1));vec2 g2=floor(gl_FragCoord.xy*.5)+floor(t*3.);vec3 ru=vec3(h2(g2),h2(g2+17.),h2(g2+31.))-.5;k+=(ru*.6+(h2(floor(gl_FragCoord.xy)+t)-.5))*mix(.055,.008,smoothstep(.02,.45,lu))*clamp(gan*ex*.8,.5,1.5);}gl_FragColor=vec4(k,1.);}` }));
  }
  /** borrao: 0 desliga; 1 equivale ao tempo entre dois quadros a 60 por segundo. */
  render(cena: THREE.Scene, cam: THREE.PerspectiveCamera, dt = 0, alvo = 1) {
    const r = this.r; r.info.reset(); this.ex = this.ex && dt > 0 ? this.ex + (alvo - this.ex) * (1 - Math.exp(-dt * 1.6)) : alvo; if (this.leve) { r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .92 * this.ex; r.setRenderTarget(null); r.render(cena, cam); return; }
    r.getDrawingBufferSize(this.tam); const le = this.lente ? 1.04 : 0, x = Math.round(this.tam.x * (le ? 1.2 : 1)), y = Math.round(this.tam.y * (le ? 1.2 : 1)); /* o meio da imagem é ampliado pela lente, então o quadro sai um pouco maior */ if (this.rt.width !== x || this.rt.height !== y) { this.rt.setSize(x, y); this.ao.setSize(x >> 1, y >> 1); for (const c of this.cl) c.setSize(Math.max(1, x >> 3), Math.max(1, y >> 3)); }
    r.toneMapping = THREE.NoToneMapping; r.setRenderTarget(this.rt); r.render(cena, cam);
    const a = (this.qa.material as THREE.ShaderMaterial).uniforms, f = (this.qf.material as THREE.ShaderMaterial).uniforms; a.ip.value.copy(cam.projectionMatrixInverse); a.p.value.copy(cam.projectionMatrix); a.tx.value.set(1 / x, 1 / y); r.setRenderTarget(this.ao); this.qa.render(r);
    this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); f.re.value.copy(this.vp).invert().premultiply(this.antes); f.mb.value = !this.semBorrao && this.tem && dt > 0 && dt < .05 ? Math.min(1.6, (le ? .0035 + .0115 * Math.min(1, Math.max(0, (this.ex - 1) / .46)) /* no sol o obturador é rápido, na mata ele abre e borra */ : .008) / dt) : 0; f.rs.value = le && f.mb.value ? Math.min(1, .009 / dt) : 0; this.antes.copy(this.vp); this.tem = dt > 0; f.ex.value = this.ex; f.at.value.set(2 / x, 2 / y); f.t.value = this.t = (this.t + 7.13) % 97; f.mo.value = le ? this.molhada : 0; f.ba.value = le ? this.barro : 0; f.rel.value = this.relogio;
    f.le.value = le; f.asp.value = x / y; if (le) {
      const m = (this.qm.material as THREE.ShaderMaterial).uniforms, c = (this.qc.material as THREE.ShaderMaterial).uniforms; m.m.value = this.med[1].texture; m.dt.value = dt > 0 && dt < .5 ? dt : 0; r.setRenderTarget(this.med[0]); this.qm.render(r); this.med.reverse(); f.md.value = this.med[1].texture;
      c.c.value = this.rt.texture; c.p.value.set(8 / x, 0); c.corte.value = this.ex; r.setRenderTarget(this.cl[0]); this.qc.render(r); c.c.value = this.cl[0].texture; c.p.value.set(0, 8 / y); c.corte.value = 0; r.setRenderTarget(this.cl[1]); this.qc.render(r); }
    r.setRenderTarget(null); this.qf.render(r);
  }
}
