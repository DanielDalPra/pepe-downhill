import * as THREE from 'three';
import { NL, NS } from '../pista/molhado';
import { arvoresGrandes, cercas, gate, marcos, sol, zonas, type Marco } from '../pista/dados';
import { ponto, projetar, sDeT, tDeS, S0, S1 } from '../pista/eixo';
import { ruido, sDaPeca, sorteio, suave, type Terreno } from '../pista/terreno';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as Tx from './texturas';
import { Banco } from './banco';
import type { Arte } from './arte';
import { faixaDeLuz, LUZ, luzEm, type PontoLuz } from './luz';
import { arvore3d, cruzada, lamina, moita, tabuaUV } from './vegetal';

type Itens = { x: number; z: number; m: THREE.Matrix4; c: THREE.Color }[];
const LADO = 42, CH = 16;
const rumoSol = (az: number, el: number) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return new THREE.Vector3(-Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); };
/** Um vetor só, lido por todos os materiais: mudar a hora do dia muda aqui dentro. */
export const dirSol = rumoSol(sol.azSombra, sol.elevacao);
const SOL_DIA = dirSol.clone(), SOL_TARDE = rumoSol(72, 15);

export class Mundo {
  cena = new THREE.Scene(); luz: THREE.DirectionalLight; private animar: { value: number } = { value: 0 };
  private hemi: THREE.HemisphereLight; private faixa = faixaDeLuz(); private verde = { value: new THREE.Vector3(1, 1, 1) };
  private bancos: Banco[] = []; private longe: { o: THREE.Object3D; x: number; z: number; d: number }[] = [];
  private tabuas: THREE.MeshStandardMaterial[] = [];
  /** Tempo: chuva e fim de tarde, de 0 a 1. */ private molha = { value: 0 }; private tarde = { value: 0 }; private veu = { value: new THREE.Vector4(0, 0, 0, 0) }; private tpoca!: THREE.DataTexture; private ambientes = new Map<string, THREE.Texture>(); private abobada!: THREE.ShaderMaterial; /** Clarão do relâmpago, de 0 a 1. */ raio = 0;
  constructor(public t: Terreno, private arte: Arte, private leve: boolean, private rend: THREE.WebGLRenderer, private pocas: Float32Array) {
    this.cena.fog = new THREE.Fog(0xb4cadb, 110, 900);
    this.cena.add(this.hemi = new THREE.HemisphereLight(0xbcd3f2, 0x876b4d, .77));
    const T = leve ? 1536 : 3072, l = this.luz = new THREE.DirectionalLight(0xfff0da, 5.4); l.castShadow = true; l.shadow.mapSize.set(T, T); const c = l.shadow.camera; c.left = c.bottom = -LADO; c.right = c.top = LADO; c.near = 1; c.far = 230; l.shadow.bias = -.00035; l.shadow.normalBias = .045; this.cena.add(l, l.target);
    const po = new Uint8Array(NS * NL); this.pocas.forEach((v, i) => { po[(i % NL) * NS + Math.floor(i / NL)] = Math.round(v * 255); }); this.tpoca = new THREE.DataTexture(po, NS, NL, THREE.RedFormat); this.tpoca.unpackAlignment = 1; this.tpoca.magFilter = this.tpoca.minFilter = THREE.LinearFilter; this.tpoca.needsUpdate = true; this.ceu(); this.chao(); this.madeira(); this.panos(); this.pedras(); this.marcos(); this.mata(); this.relva(); this.folhico(); this.cercas(); this.estrada(); this.horizonte(); this.juntar();
    this.cena.onBeforeRender = (_r, _s, cam) => { Banco.mirar(cam); Banco.orientarSombra(dirSol); for (const b of this.bancos) b.atualizar(cam.position, this.luz.target.position, LADO); };
  }
  /** Desenha tudo uma vez no carregamento, para nada subir para a placa no meio da descida. */
  aquecer(desenha: () => void) {
    const f = this.cena.onBeforeRender, antes: [THREE.Object3D, boolean, boolean][] = []; this.cena.onBeforeRender = () => {}; const c = this.luz.shadow.camera;
    this.cena.traverse(o => { if ((o as THREE.Mesh).isMesh) { antes.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; } }); c.updateProjectionMatrix(); desenha();
    for (const [o, v, q] of antes) { o.visible = v; o.frustumCulled = q; } this.cena.onBeforeRender = f;
  }
  /** Junta tábuas, troncos e panos do mesmo material em blocos de 40 m: a tela fica igual com muito menos desenhos. */
  private juntar() {
    this.cena.updateMatrixWorld(true); const q = new Map<string, THREE.Mesh[]>(); this.cena.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || (m as THREE.InstancedMesh).isInstancedMesh || !m.frustumCulled || Array.isArray(m.material) || m.renderOrder || !m.geometry.index || Object.keys(m.geometry.attributes).sort().join() !== 'normal,position,uv' || Object.keys(m.geometry.morphAttributes).length) return; const c = new THREE.Vector3().setFromMatrixPosition(m.matrixWorld); if (c.lengthSq() < .01) { m.geometry.computeBoundingSphere(); c.copy(m.geometry.boundingSphere!.center); } const k = `${m.material.uuid},${m.castShadow},${m.receiveShadow},${Math.floor(c.x / 40)},${Math.floor(c.z / 40)}`; (q.get(k) ?? q.set(k, []).get(k)!).push(m); });
    for (const L of q.values()) { if (L.length < 2) continue; const g = mergeGeometries(L.map(m => m.geometry.clone().applyMatrix4(m.matrixWorld))); if (!g) continue; const n = new THREE.Mesh(g, L[0].material); n.castShadow = L[0].castShadow; n.receiveShadow = L[0].receiveShadow; for (const m of L) m.removeFromParent(); this.add(n); }
  }
  /** Troca o tempo e a hora. A luz ambiente de cada céu é calculada na primeira vez e fica guardada. */
  tempoDe(chuva: boolean, tarde: boolean) {
    const c = this.molha.value = +chuva, t = this.tarde.value = +tarde; dirSol.copy(tarde ? SOL_TARDE : SOL_DIA); this.luz.color.setHex(chuva ? 0xd8e0ea : tarde ? 0xffbb80 : 0xfff0da); this.luz.intensity = chuva ? (t ? .5 : .8) : t ? 4 : 5.4; this.hemi.color.setHex(chuva ? 0xc3ccd8 : tarde ? 0xc9b4d6 : 0xbcd3f2); this.hemi.groundColor.setHex(chuva ? 0x5a4a40 : tarde ? 0x8a5a3c : 0x876b4d);
    if (chuva) this.veu.value.set(.36, .4, .44, .72); else if (tarde) this.veu.value.set(.62, .4, .38, .72); else this.veu.value.set(0, 0, 0, 0); for (const m of this.tabuas) { m.userData.seca ??= m.color.clone(); m.color.copy(m.userData.seca as THREE.Color).multiplyScalar(c ? .5 : 1); m.roughness = c ? .3 : .78; }
    const k = `${+chuva}${+tarde}`; if (!this.ambientes.has(k)) { const sc = new THREE.Scene(), m = this.abobada.clone(); m.uniforms.disco.value = 0; m.uniforms.sol.value = dirSol; m.uniforms.chuva.value = +chuva; m.uniforms.tarde.value = +tarde; const o = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), m); sc.add(o); const g = new THREE.PMREMGenerator(this.rend); this.ambientes.set(k, g.fromScene(sc, .02).texture); g.dispose(); o.geometry.dispose(); m.dispose(); } this.cena.environment = this.ambientes.get(k)!;
  }
  /** A câmera da run abre a exposição quando entra na mata. */
  exposicao(x: number, z: number) { const p = projetar(x, z), t = p ? tDeS(p.s) : 0; this.clima(t); return 1 + .63 * suave(25.9, 26.95, t) * (1 - suave(29.5, 32, t)) + .3 * suave(29.5, 32, t) * (1 - suave(40, 42, t)) + .46 * suave(40, 42, t) * (1 - suave(80, 83, t)); }
  /** A sombra cobre mais à frente do piloto do que atrás. */
  seguirSol(x: number, y: number, z: number, rumo = 0) { for (const g of this.longe) g.o.visible = Math.hypot(g.x - x, g.z - z) < Math.abs(g.d) === g.d > 0; x += Math.sin(rumo) * 26; z -= Math.cos(rumo) * 26; const q = LADO * 2 / this.luz.shadow.mapSize.x * 8; x = Math.round(x / q) * q; y = Math.round(y / q) * q; z = Math.round(z / q) * q; this.luz.target.position.set(x, y, z); this.luz.position.set(x, y, z).addScaledVector(dirSol, 110); this.luz.target.updateMatrixWorld(); }
  tempo(t: number) { this.animar.value = t; }
  /** Luz da sombra, cor do verde e do ar no trecho em que a câmera está, conforme a tabela medida na run. */
  private clima(t: number) { const c = luzEm(t), f = this.cena.fog as THREE.Fog; const w = this.molha.value, h = this.tarde.value, r = this.raio * 2.2; this.hemi.intensity = .77 * c.amb * (w ? 1.55 : h ? .72 : 1) * (1 + r); this.cena.environmentIntensity = .85 * c.amb * (w ? 1.35 : h ? .85 : 1) * (1 + r); this.verde.value.fromArray(c.verde); f.color.setRGB(c.fundo[0], c.fundo[1], c.fundo[2]); f.near = c.perto; f.far = c.longe;
    if (w) { const g = f.color.r * .3 + f.color.g * .6 + f.color.b * .1; f.color.setRGB(g * .82 + .02, g * .9 + .025, g * .98 + .03).multiplyScalar(h ? .7 : 1); f.near *= .25; f.far = Math.min(f.far * .8, 230); this.verde.value.multiplyScalar(.82); } else if (h) { f.color.setRGB(f.color.r * 1.35, f.color.g * .9, f.color.b * .66); f.near *= .6; f.far *= .75; } }
  /** Troca a tabela de luz sem recarregar. Só a calibração usa. */
  calibrar(L: PontoLuz[]) { LUZ.splice(0, LUZ.length, ...L); faixaDeLuz(this.faixa); }
  private add(o: THREE.Object3D) { this.cena.add(o); return o; }
  private ceu() {
    const m = this.abobada = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sol: { value: dirSol }, disco: { value: 1 }, chuva: this.molha, tarde: this.tarde }, vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position.z=gl_Position.w*.99999;}', fragmentShader: `varying vec3 v;uniform vec3 sol;uniform float disco;uniform float chuva;uniform float tarde;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){vec3 d=normalize(v);float e=max(d.y,0.),s=max(dot(d,sol),0.);vec3 c=mix(vec3(.60,.76,.93),vec3(.085,.22,.56),pow(e,.52));c=mix(c,vec3(.78,.84,.88),exp(-e*11.)*.65);c+=vec3(1.,.82,.55)*(pow(s,9.)*.16+pow(s,90.)*.55);
        vec2 q=d.xz/(d.y+.16)*1.5;float f=n(q*1.3)*.5+n(q*3.1+7.)*.28+n(q*7.7)*.14+n(q*17.)*.08;c=mix(c,vec3(1.02,1.03,1.05),smoothstep(.58,.86,f)*.5*smoothstep(.02,.22,d.y));
        if(tarde>0.){vec3 k=mix(vec3(1.05,.56,.27),vec3(.20,.27,.47),pow(e,.42));k=mix(k,vec3(.52,.36,.44),.35*(1.-s)*exp(-e*4.));k+=vec3(1.,.5,.18)*(pow(s,5.)*.35+pow(s,40.)*.9);k=mix(k,mix(vec3(.62,.36,.36),vec3(1.5,.72,.36),s),smoothstep(.5,.82,f)*.62*smoothstep(.02,.2,d.y));c=mix(c,k,tarde);}
        if(chuva>0.){float g=n(q*.6+3.)*.5+n(q*1.5+11.)*.3+n(q*4.)*.2;vec3 k=mix(vec3(.47,.51,.55),vec3(.25,.29,.34),smoothstep(0.,.7,e))*(.72+.6*g);k*=mix(1.,.62,tarde);c=mix(c,k,chuva);}
        c+=mix(vec3(1.,.9,.75),vec3(1.,.55,.22),tarde)*smoothstep(.99955,.99985,s)*30.*disco*(1.-chuva);if(d.y<0.)c=mix(c,vec3(.17,.16,.07),smoothstep(0.,-.12,d.y)*(1.-disco));gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
    const o = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 20), m); o.frustumCulled = false; o.renderOrder = 9;
    this.add(o); this.tempoDe(false, false); // a luz ambiente sai do próprio céu, sem o disco do sol
  }
  private chao() {
    const A = this.arte, mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    mat.onBeforeCompile = s => {
      for (const [k, t] of [['a', A.cor.laterita], ['an', A.normal.laterita], ['b', A.cor.barro], ['bn', A.normal.barro], ['g', A.cor.grama], ['gn', A.normal.grama], ['f', A.serrapilheira], ['pista', A.compactada], ['fn', A.normal.folhas]] as const) s.uniforms['t' + k] = { value: t }; s.uniforms.tpoca = { value: this.tpoca }; s.uniforms.chuva = this.molha; s.uniforms.tarde = this.tarde; s.uniforms.tp = this.animar; s.uniforms.tluz = { value: this.faixa }; s.uniforms.raio = { value: dirSol }; s.uniforms.tomVerde = this.verde;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 camada;attribute vec2 trilha;varying vec4 vL;varying vec2 vT;varying vec3 vW;varying vec3 vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL=camada;vT=trilha;vW=position;vN=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform sampler2D tpoca;uniform float chuva;uniform float tarde;uniform float tp;float poca=0.;
        uniform sampler2D tluz;uniform vec3 raio;uniform vec3 tomVerde;float filtro=1.;
        uniform sampler2D tpista;uniform sampler2D ta;uniform sampler2D tan;uniform sampler2D tb;uniform sampler2D tbn;uniform sampler2D tg;uniform sampler2D tgn;uniform sampler2D tf;uniform sampler2D tfn;varying vec4 vL;varying vec2 vT;varying vec3 vW;varying vec3 vN;vec3 nM;float kT;float rug;
        float hh(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}
        // barro rachado: distância até a divisa entre placas
        float placa(vec2 p){vec2 i=floor(p),f=fract(p),mr=vec2(0.);float d=8.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 g=vec2(float(b),float(a)),r=g+vec2(hh(i+g),hh(i+g+37.))*.85-f;float e=dot(r,r);if(e<d){d=e;mr=r;}}d=8.;for(int a=-2;a<3;a++)for(int b=-2;b<3;b++){vec2 g=vec2(float(b),float(a)),r=g+vec2(hh(i+g),hh(i+g+37.))*.85-f;if(dot(mr-r,mr-r)>1e-5)d=min(d,dot(.5*(mr+r),normalize(r-mr)));}return d;}
        const mat2 G=mat2(.788,-.616,.616,.788);
        // duas escalas giradas, misturadas por manchas: a repetição da textura some
        void par(sampler2D c,sampler2D n,vec2 q,float e,float m,out vec3 co,out vec3 no){vec2 r=G*q*.61+.37;co=mix(texture2D(c,q/e).rgb,texture2D(c,r/e).rgb,m);vec3 x=texture2D(n,q/e).xyz*2.-1.,y=texture2D(n,r/e).xyz*2.-1.;y.xy=y.xy*G;no=normalize(mix(x,y,m));}`)
      .replace('#include <color_fragment>', `
        vec2 q=vW.xz+vW.y*vec2(.42,.31);{vec3 aN=abs(normalize(vN));if(aN.y<.74+.08*(nn(q*5.)-.5))q=aN.x>aN.z?vec2(vW.z,vW.y*1.2):vec2(vW.x,vW.y*1.2);}float m1=smoothstep(.35,.65,nn(q*.9)),m2=nn(q*.23+9.),m3=nn(q*3.7+3.);
        vec3 ca,na,cb,nb,cg,ng,cf,nf;par(ta,tan,q,1.5,m1,ca,na);par(tb,tbn,q,2.1,m1,cb,nb);par(tg,tgn,q,1.7,m1,cg,ng);cf=vec3(0.);nf=vec3(0.,0.,1.);vec2 gx=dFdx(q)/1.25,gy=dFdy(q)/1.25;if(vL.z>.01){cf=textureGrad(tf,q/1.25,gx,gy).rgb;nf=textureGrad(tfn,q/1.25,gx,gy).xyz*2.-1.;}
        ca/=vec3(.1325,.05,.0281);cb/=vec3(.1606,.0586,.0231);cg/=vec3(.075,.052,.0125);cf/=vec3(.106,.038,.021);
        float solto=vL.y,mt=vL.z,kb=smoothstep(.32,.68,m2+(m3-.5)*.3+solto*.5);vec3 terra=mix(ca,cb,kb);vec3 nt=normalize(mix(na,nb,kb));nt.xy*=1.+solto*1.5;
        float torrao=nn(q*9.)*.6+nn(q*23.)*.4;float lu=dot(terra,vec3(.333));vec3 batida=mix(vec3(1.),min(terra,vec3(1.35)),.62)*(.86+.28*nn(q*1.7+31.))*(.93+.14*nn(q*6.3));terra=mix(batida,terra*(.5+.85*torrao),solto);nt.xy*=mix(.62,1.,solto);
        float pe=dot(cg,vec3(.333));
        // As bordas se desfazem em manchas grandes, depois em grãos.
        float borda=1.-smoothstep(.14,.5,abs(vL.x-.5));
        float irregular=(m1-.5)*.32+(m3-.5)*.42+(torrao-.5)*.52;
        kT=smoothstep(.31,.69,vL.x+borda*(irregular+(.5-pe*.5)*.23));
        float serra=smoothstep(.12,.45,vL.x)*(1.-smoothstep(.45,.74,vL.x));
        vec3 verde=mix(cg,vec3(dot(cg,vec3(.3,.6,.1))),.45);verde*=mix(.72,1.2,m2)*(.45+.55*clamp(pe,0.,2.));
        float kf=mt*smoothstep(mix(.3,.04,1.-kT),mix(.62,.34,1.-kT),nn(q*.7+20.)+(m3-.5)*.35+(1.-kT)*.12);vec3 co;
        // no barranco íngreme o risco de pneu vira listra esticada: ali vale o grão da terra
        float ing=smoothstep(.94,.76,normalize(vN).y),ris=mix(nn(vec2(vT.x*16.,vT.y*.55))*.6+nn(vec2(vT.x*41.+5.,vT.y*1.3))*.4,nn(vec2(vT.y*7.,vW.y*9.))*.6+nn(vec2(vT.y*19.,vW.y*23.))*.4,ing),gasto=exp(-pow(abs(vT.x+(nn(vec2(3.,vT.y*.25))-.5)*.5)/.42,2.)),lat=smoothstep(.62,1.,1.-abs(vL.x-.62)*2.2)*smoothstep(.3,.62,nn(q*.35+50.)+(m3-.5)*.4);
        vec3 barro=mix(vec3(.345,.09,.054),vec3(.48,.162,.098),clamp(.18+m2*.5+gasto*.5+(ris-.5)*.22,0.,1.));float aberto=smoothstep(${sDeT(81.5).toFixed(1)},${sDeT(84).toFixed(1)},vT.y),bosque=mt*smoothstep(${sDeT(31).toFixed(1)},${sDeT(36).toFixed(1)},vT.y);barro=mix(barro,vec3(.17,.052,.032),clamp(max(lat*.8,mt*.55),0.,1.));barro=mix(barro,vec3(.2,.105,.06)*(.75+.5*ris),bosque*.88);float brita=smoothstep(.35,.7,nn(q*.55+70.)*.7+abs(vT.x)*.28);barro=mix(barro,mix(vec3(.5,.205,.13),vec3(.4,.17,.115),brita),aberto*.75);terra=mix(terra,mix(ca,cb,.35)*(.72+.5*torrao),aberto*(.3+.6*brita));nt.xy*=1.+aberto*brita*.9;
        barro*=vec3(.96,1.10,1.14);
        if(vL.w>.01 && length(vViewPosition)<18.){vec2 qr=q+vec2(nn(q*6.),nn(q*6.+40.))*.16+vec2(nn(q*31.),nn(q*31.+9.))*.02;float r=min(placa(qr*9.4),placa(qr*18.)*.58+.026),kr=vL.w*smoothstep(.12,.52,gasto+.19+(m2-.5)*.6)*(1.-smoothstep(7.,18.,length(vViewPosition)));barro=mix(barro,vec3(.55,.215,.129),kr*.65);terra*=mix(1.,mix(.24,1.04,smoothstep(.0,.047,r)),kr);}
        // A coordenada transversal segue a pista, inclusive nos apoios.
        float deriva=(nn(vec2(7.,vT.y*.16))-.5)*.62;
        float lateral=vT.x+deriva;
        vec2 uvPista=vec2(lateral,vT.y)/2.15+vec2(.5,0.);
        vec3 argila=texture2D(tpista,uvPista).rgb/vec3(.35,.094,.048);
        float linha=1.-smoothstep(.13,.88,abs(lateral));
        float sulco=1.-smoothstep(.012,.073+fwidth(lateral),abs(lateral-.08));
        float uso=clamp(.13+.33*linha+.36*(m2-.5)-.18*solto-.32*vL.w,0.,.9)*(1.-ing);
        terra=mix(terra,clamp(argila,vec3(.19),vec3(2.4)),uso);
        terra*=mix(.82,1.04,linha)*(.85+.30*m1);
        terra*=1.-sulco*.07*smoothstep(.28,.64,m2)*(1.-smoothstep(5.,17.,length(vViewPosition)));
        barro*=mix(vec3(.96,.87,.83),vec3(1.02,1.07,1.04),mt);
        nt.xy*=1.18+.36*(1.-linha);
        // Umidade, grama rala e terra remexida na margem.
        verde*=mix(vec3(.71,.84,.66),vec3(1.2,1.09,.95),m1);
        // cor da terra e sol filtrado pelas copas, trecho a trecho, medidos na run
        vec4 cal=texture2D(tluz,vec2((vT.y-(${S0.toFixed(2)}))/${(S1 - S0).toFixed(2)},.5));terra*=mix(cal.rgb,vec3(1.),smoothstep(4.,8.,abs(vT.x)));
        if(cal.a>0.){vec2 qs=vW.xz-raio.xz*(vW.y/max(raio.y,.45));float corte=mix(cal.a,-1.,smoothstep(8.,13.,abs(vT.x))),n=nn(qs*1.15)*.46+nn(qs*2.9+7.)*.33+nn(qs*6.7+3.)*.21;filtro=.02+.98*smoothstep(corte-.03,corte+.05,n);}filtro*=1.+.9*mt*(1.-smoothstep(5.,10.,abs(vT.x)));
        verde*=tomVerde;
        co=mix(verde*vColor.rgb,terra*barro*mix(1.,.53,solto),kT);
        co*=1.-.24*serra;
        co*=1.-.42*solto*kT*(1.-smoothstep(120.,145.,vT.y));
        float margem=mt*smoothstep(.35,1.24,abs(lateral)+.38*(m3-.5));
        kf=max(kf,margem*smoothstep(.24,.76,torrao)*.82)*mix(1.,.34,linha*kT);
        co*=1.-.12*margem;
        co=mix(co,cf*vec3(.105,.064,.042),kf*mix(1.,mix(.38,.62,bosque*smoothstep(.25,.9,abs(vT.x))),kT));nM=normalize(mix(mix(ng,nt,kT),nf,kf*.8));rug=mix(.97,.86,kT)-.12*mt*kT*lat;diffuseColor.rgb=co*(1.+.17*mt)*mix(1.,.86+.28*nn(q*.09+4.),1.);
        /* sol baixo e laranja em terra vermelha estoura a cor */ diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.45,.45,.1)))*vec3(1.15,.95,.8),.3*tarde*kT);
        // chuva: a terra escurece e brilha, o sulco dos pneus vira barro mole e a água junta nos baixos
        if(chuva>0.){filtro=1.;float mole=kT*(1.-kf*.7),lu2=nn(q*3.1+60.)*.6+nn(q*11.)*.4;poca=texture2D(tpoca,vec2((vT.y-(${S0.toFixed(2)}))/${(S1 - S0).toFixed(2)},vT.x/4.8+.5)).r*step(abs(vT.x),2.35);poca=smoothstep(.4,.56,poca+(m3-.5)*.22+(torrao-.5)*.16)*mole;
          float trilho=mole*exp(-pow((abs(lateral-.05)-.16)/.13,2.))*.6;diffuseColor.rgb*=mix(.74,.5,mole);diffuseColor.rgb=mix(diffuseColor.rgb,mix(diffuseColor.rgb*vec3(.98,.88,.8),vec3(.115,.05,.029)*(.6+.8*lu2),.22+.5*smoothstep(.42,.68,nn(q*.8+80.)*.7+lu2*.3)),mole);diffuseColor.rgb*=1.-.3*trilho*lu2;nM.xy*=1.+.6*trilho;rug=mix(mix(rug,.62,.6),.3+.4*lu2,mole);
          if(poca>0.){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.125,.058,.034)*(.85+.3*m2),poca);vec2 o=vec2(0.);float pe2=1.-smoothstep(6.,16.,length(vViewPosition));for(int i=0;i<2;i++){vec2 g=q*(3.1+float(i)*1.7)+float(i)*7.3,c=floor(g),r=fract(g)-.5;float h=hh(c),t=fract(tp*(1.1+h*.7)+h*9.),d=length(r-(vec2(hh(c+3.),hh(c+8.))-.5)*.4),on=sin((d-t*.45)*44.)*smoothstep(.09,0.,abs(d-t*.45))*(1.-t);o+=normalize(r+1e-4)*on;}nM=normalize(mix(nM,vec3(o*.22*pe2+(vec2(nn(q*2.+tp*.4),nn(q*2.-tp*.35))-.5)*.03,1.),poca));rug=mix(rug,.045,poca);}}`)
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= [^;]*getShadow\( directionalShadowMap[^;]*;)/, '$1 directLight.color*=filtro;')).replace('#include <normal_fragment_maps>', 'vec3 nW=normalize(vN);nW=normalize(mix(nW,vec3(0.,1.,0.),poca*.85)+vec3(nM.x,0.,nM.y)*1.05);normal=normalize((viewMatrix*vec4(nW,0.)).xyz);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rug;');
    };
    const T = this.t, grupos = new Map<string, { p: number[]; n: number[]; c: number[]; l: number[]; t: number[]; i: number[]; j: number[] }>(), cor = new THREE.Color();
    const lin = (r: number, g: number, b: number) => new THREE.Color().setRGB(r, g, b), verdeC = lin(.125, .195, .046), verdeE = lin(.14, .23, .042), verdeM = lin(.1, .135, .034), palha = lin(.21, .185, .075);
    for (const b of T.blocos.values()) {
      const key = b.n === 64 ? `f${b.cx >> 1},${b.cz >> 1}` : b.n === 16 ? `m${b.cx >> 2},${b.cz >> 2}` : `g${b.cx >> 3},${b.cz >> 3}`; let g = grupos.get(key); if (!g) grupos.set(key, g = { p: [], n: [], c: [], l: [], t: [], i: [], j: [] });
      const n = b.n, q = CH / n, ox = T.minX + b.cx * CH, oz = T.minZ + b.cz * CH, base = g.p.length / 3;
      for (let v = 0; v <= n; v++) for (let u = 0; u <= n; u++) {
        const x = ox + u * q, z = oz + v * q, y = b.a[v * (n + 1) + u], e = Math.max(q, .25);
        let hl: number, hr: number, hd: number, hu: number;
        if (n === 4) { hl = T.alturaNatural(x - 2, z); hr = T.alturaNatural(x + 2, z); hd = T.alturaNatural(x, z - 2); hu = T.alturaNatural(x, z + 2); const f = 4; g.n.push((hl - hr) / f, 1, (hd - hu) / f); }
        else { hl = T.malha(x - e, z); hr = T.malha(x + e, z); hd = T.malha(x, z - e); hu = T.malha(x, z + e); g.n.push((hl - hr) / (2 * e), 1, (hd - hu) / (2 * e)); }
        g.p.push(x, y, z);
        const [te, ma] = n === 4 ? [0, 0] : T.terra(x, z), so = te > .2 ? this.solto(x, z) : 0, z2 = this.zona(x, z), pj = n === 4 ? null : projetar(x, z), tv = pj ? tDeS(pj.s) : 0;
cor.copy(z2.relva === 'campo' ? verdeC : z2.relva === 'encosta' ? verdeE : verdeM).lerp(palha, Math.max(0, ruido(x / 9 + 40, z / 9)) * .55);
        g.c.push(cor.r, cor.g, cor.b); /* do lado da mata o chão é de folha seca, mesmo onde o outro lado é pasto */ const fl = pj && tv > 28 && tv < 42 && pj.l < 0 ? suave(.6, 2.2, -pj.l - T.larg(pj.s) / 2) : 0; g.l.push(te, so, n === 4 ? 0 : Math.max(ma, fl), Math.max(1 - suave(.3, .82, Math.abs(tv - 11.65)), 1 - suave(.37, .85, Math.abs(tv - 18.35)), 1 - suave(.09, .28, Math.abs(tv - 22.99)))); g.t.push(pj?.l ?? 9, pj?.s ?? 0);
      }
      for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) { const a = base + v * (n + 1) + u, d = a + n + 1; g.i.push(a, d, a + 1, a + 1, d, d + 1); }
      if (n === 64) for (let v = 0; v < n; v += 2) for (let u = 0; u < n; u += 2) { const a = base + v * (n + 1) + u, d = a + 2 * (n + 1); g.j.push(a, d, a + 2, a + 2, d, d + 2); }
    }
    for (const [tipo, g] of grupos) { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(g.p, 3)); const na = new THREE.Float32BufferAttribute(g.n, 3); o.setAttribute('normal', na); o.normalizeNormals(); o.setAttribute('color', new THREE.Float32BufferAttribute(g.c, 3)); o.setAttribute('camada', new THREE.Float32BufferAttribute(g.l, 4)); o.setAttribute('trilha', new THREE.Float32BufferAttribute(g.t, 2)); o.setIndex(g.i); const m = new THREE.Mesh(o, mat);
      // a mais de 72 m basta um quarto dos triângulos; a segunda malha usa os mesmos vértices
      if (g.j.length) { const f = new THREE.BufferGeometry(); for (const k in o.attributes) f.setAttribute(k, o.attributes[k]); f.setIndex(g.j); o.computeBoundingSphere(); f.boundingSphere = o.boundingSphere; const c = o.boundingSphere!.center, l = new THREE.Mesh(f, mat); l.receiveShadow = l.castShadow = true; l.renderOrder = 5; l.visible = false; this.add(l); this.longe.push({ o: m, x: c.x, z: c.z, d: 72 }, { o: l, x: c.x, z: c.z, d: -72 }); } m.receiveShadow = true; m.renderOrder = 5; m.castShadow = tipo[0] === 'f'; this.add(m); }
  }
  /** 1 onde a terra é amontoada e fofa: laterais das rampas e costas dos apoios. */
  private solto(x: number, z: number) { const p = projetar(x, z); if (!p) return 0; let k = 0; for (const q of this.t.pecas) { const o = q.o; if (p.s < q.a - .4 || p.s > q.b + .4) continue; if (o.tipo === 'mesa' || o.tipo === 'duplo' || (o.tipo === 'rolo' && o.h > .4)) { const l = Math.abs(p.l - (o.tipo === 'duplo' ? o.l ?? 0 : 0)); k = Math.max(k, suave(o.larg / 2 - .05, o.larg / 2 + .22, l)); if (o.tipo === 'duplo' && p.s > q.s && p.s < q.s + o.vao) k = 1; } if (o.tipo === 'monte') k = Math.max(k, 1 - suave(o.r * .7, o.r, Math.hypot(p.s - q.s, p.l - o.l))); if (o.tipo === 'apoio' && p.l * o.lado > 0) k = Math.max(k, suave(0, .5, p.l * o.lado - this.t.larg(p.s) / 2 - o.larg + .55)); } return k; }
  private zona(x: number, z: number) { const p = projetar(x, z); let t: number; if (p) t = tDeS(p.s); else { let d = 1e9, bs = 0; for (let s = S0; s < S1; s += 8) { const q = ponto(s), e = (q.x - x) ** 2 + (q.z - z) ** 2; if (e < d) { d = e; bs = s; } } t = tDeS(bs); } return zonas.find(q => t >= q.t0 && t < q.t1) ?? zonas[zonas.length - 1]; }
  private caixa(g: THREE.Group, m: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(tabuaUV(new THREE.BoxGeometry(w, h, d), w, h, d), m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; g.add(o); return o; }
  private madeira() {
    const tx = this.arte.cor.tabua; const tons = this.tabuas = [0xe6eaff, 0xd2d4e2, 0xf0ecf2, 0xbcb8c0].map(c => new THREE.MeshStandardMaterial({ map: tx, normalMap: this.arte.normal.tabua, roughness: .78, color: new THREE.Color(c).multiplyScalar(1.75) })); const R = sorteio(9);
    this.t.tabuados.forEach((tb, k) => {
      const L = tb.s1 - tb.s0, g = new THREE.Group(), passo = .19, larg = .187, inc = Math.atan2(tb.y1 - tb.y0, L);
      if (k === 0) { // plataforma: tábuas no sentido da descida, como no vídeo
        const W = tb.l1 - tb.l0, n = Math.round(W / .2), c = ponto((tb.s0 + tb.s1) / 2); g.position.set(c.x, tb.y0, c.z); g.rotation.y = -c.h;
        for (let i = 0; i < n; i++) this.caixa(g, tons[Math.floor(R() * 4)], W / n - .004, .04, L, tb.l0 + (i + .5) * W / n, -.02, 0);
      } else for (let s = tb.s0 + passo / 2; s < tb.s1; s += passo) { const f = (s - tb.s0) / L, c = ponto(s); const o = this.caixa(g, tons[Math.floor(R() * 4)], tb.l1 - tb.l0, .035, larg, c.x, tb.y0 + (tb.y1 - tb.y0) * f - .0175, c.z); o.rotation.order = 'YXZ'; o.rotation.set(inc, -c.h, 0); }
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
    for (let i = 0; i < 7; i++) { const s = 5.4 + i * .95, l = -2 + .03 * i, q = ponto(s, l), h = this.t.malha(q.x, q.z), o = new THREE.Mesh(new THREE.BoxGeometry(.2, .3, .62), new THREE.MeshStandardMaterial({ map: tx, roughness: .8, color: i % 2 ? 0xffd98a : 0xe0b060 })); o.position.set(q.x, h + .13, q.z); o.rotation.y = -q.h + (R() - .5) * .2; o.castShadow = true; this.add(o); }
  }
  /** Faixa de pano colada no relevo. */
  private pano(s0: number, s1: number, la: (s: number) => number, lb: (s: number) => number, mat: THREE.Material, alt = .022, ondas = 0) {
    const ns = Math.max(2, Math.ceil((s1 - s0) / .18)), nl = 16, cores: number[] = [], p: number[] = [], u: number[] = [], id: number[] = [];
    for (let i = 0; i <= ns; i++) for (let j = 0; j <= nl; j++) { const v = j / nl, f = i / ns;
      const s = s0 + (s1 - s0) * f + (ondas > .04 ? .13 : .022) * ruido(v * 5, s0) * (1 - 2 * f), l = la(s) + (lb(s) - la(s)) * j / nl, q = ponto(s, l);
      const borda = 1 - suave(0, .18, Math.min(f, 1-f, v, 1-v));
      const mancha = ruido(s * 3, l * 4);
      const poeira = Math.min(1, (borda * .8 + .24) * (.62 + .58 * mancha));
      cores.push(1 - .1 * poeira, 1 - .24 * poeira, 1 - .33 * poeira);
      p.push(q.x, this.t.malha(q.x, q.z) + alt - borda * .007 + ondas * Math.abs(ruido(s * 2.3, l * 3)), q.z); u.push(s / 1.5, l / 1.5); if (i < ns && j < nl) { const a = i * (nl + 1) + j, b = a + nl + 1; id.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cores, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); g.computeVertexNormals(); const o = new THREE.Mesh(g, mat); o.receiveShadow = true; this.add(o);
  }
  private panos() {
    const trama = Tx.trama();
    const mk = (c: string) => new THREE.MeshStandardMaterial({ vertexColors: true, map: Tx.tecido(c), bumpMap: trama, bumpScale: 1.4, roughness: .97, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), bege = mk('#ca9472'), cinza = mk('#7f848f'), lona = mk('#8d8f97');
    for (const q of this.t.pecas) {
      const o = q.o; if ((o.tipo === 'mesa' || o.tipo === 'rolo') && o.tapete) { const w = o.tapete === 'cinza' ? 1.1 : o.larg / 2 - .035, a = o.tipo === 'mesa' ? q.s - o.subida * .94 : q.s - o.comp * .42, b = o.tipo === 'mesa' ? q.s + (o.tapete === 'cinza' ? -.18 : .18) : q.s - o.comp * .29; this.pano(a, b, s => -w + .042 * (s - a) + ruido(s * 3, 3) * .018, s => w - .042 * (s - a) + ruido(s * 3, 8) * .018, o.tapete === 'bege' ? bege : cinza, .026, .016); }
      if (o.tipo === 'apoio' && o.lona) { const c = (s: number) => o.lado * (this.t.larg(s) / 2 - .9 + o.larg + .09 * ruido(s, 20)); this.pano(q.a + 1.6, q.b - 1.6, s => c(s) - o.lado * (.06 + .14 * Math.abs(ruido(s * 1.6, 1))), s => c(s) + o.lado * (.26 + .2 * ruido(s, 5)), lona, .035, .07); }
    }
  }
  private pedras() {
    const A = this.arte, geo = Object.entries(A.malhas).filter(([k]) => k.startsWith('pedra_')).map(([, g0]) => { const g = g0.clone(); g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3()), t = b.getSize(new THREE.Vector3()); g.translate(-c.x, -b.min.y, -c.z); g.scale(2.15 / t.x, 1.22 / t.y, 2.15 / t.z); g.translate(0, -.2, 0); return g; });
    const mat = new THREE.MeshStandardMaterial({ userData: { pedra: true }, map: A.cor.pedra, normalMap: A.normal.pedra, roughness: .93 }), cinza = new THREE.Color(1.12, 1.28, 1.48), ferro = new THREE.Color(2.7, 1.25, .8), musgo = new THREE.Color(.82, 1.08, .94), claro = new THREE.Color(1.22, 1.48, 1.74), c = new THREE.Color(), D = new THREE.Object3D();
    const por: typeof this.t.solidos[] = geo.map(() => []); this.t.solidos.forEach((o, i) => por[i % geo.length].push(o)); const tM = sDeT(82);
    por.forEach((L, k) => { const its: Itens = []; L.forEach(o => { D.position.set(o.x, o.y - .02, o.z); D.rotation.set(0, -o.rot, 0); D.scale.set(o.rx, o.h, o.rx * o.alonga); D.updateMatrix(); const M = D.matrix.clone(); c.copy(cinza).lerp(ferro, o.s > tM ? .5 : .1).lerp(musgo, o.musgo * .75); if (o.laje) c.lerp(claro, .5); if (o.s > sDeT(55) && o.s < sDeT(59)) c.multiplyScalar(1.7).multiply(new THREE.Color(.92, 1.08, .9)); if (o.h < .12) { if (o.s > tM || o.s < sDeT(27)) c.setRGB(1.9, 1.3, 1); else c.setRGB(1.9, 1.45, 1.15); } its.push({ x: o.x, z: o.z, m: M, c: c.clone() }); }); const pq = (i: Itens[number]) => new THREE.Vector3().setFromMatrixScale(i.m).length() < .55; this.fatiar(its.filter(i => !pq(i)), geo[k], mat, true, 20); /* pedra pequena some a 45 m, onde já não se distingue */ this.fatiar(its.filter(pq), geo[k], mat, true, 15, 45); });
    const seixo = new THREE.MeshStandardMaterial({ map: A.cor.laterita, roughness: 1 }); cinza.setRGB(3.2, 2.9, 2.75);
    // torrão irregular; a normal puxada para cima imita a luz que rebate do chão
    const torrao = (sm: number) => { const r = sorteio(sm), g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, n = g.attributes.normal, h = new Map<string, number>(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(2)).join(); const f = h.get(k) ?? h.set(k, .7 + r() * .5).get(k)!; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * .7, p.getZ(i) * f); } g.computeVertexNormals(); for (let i = 0; i < n.count; i++) { const v = new THREE.Vector3(n.getX(i), n.getY(i) + 1.5, n.getZ(i)).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
    // cascalho decorativo, baixo demais para mudar a colisão
    const R = sorteio(21), n = this.leve ? 14000 : 34000, its: Itens = []; let i = 0;
    while (i < n) { const s = R() * S1, t = tDeS(s); if (t < 80 ? R() > (t > 54 ? .5 : .12) : false) continue; const w = this.t.larg(s) / 2, l = (R() + R() + R() - 1.5) / 1.5 * (w + 1), p = ponto(s, l), e = .006 + R() ** 4 * (t > 80 ? .036 + .037 * suave(.45, 1.25, Math.abs(l)) : .026); D.position.set(p.x, this.t.malha(p.x, p.z) + e * .12, p.z); D.rotation.set((R() - .5) * .6, R() * 6, (R() - .5) * .6); D.scale.set(e * 1.4, e, e); D.updateMatrix(); its.push({ x: p.x, z: p.z, m: D.matrix.clone(), c: c.setRGB(2, 1.75, 1.55).lerp(cinza, R()).clone() }); i++; } [31, 32].forEach((sm, k) => this.fatiar(its.filter((_, i) => i % 2 === k), torrao(sm), seixo, false, 18, 34));
  }
  private tubo(pts: THREE.Vector3[], r0: number, r1: number, seg = 8, aneis = pts.length * 3) { const cu = new THREE.CatmullRomCurve3(pts), n = aneis, g = new THREE.TubeGeometry(cu, n, 1, seg, false), p = g.attributes.position, v = new THREE.Vector3(), c = new THREE.Vector3(); for (let i = 0; i <= n; i++) { cu.getPointAt(i / n, c); const r = r0 + (r1 - r0) * i / n + (i === 0 ? r0 * .55 : i === 1 ? r0 * .15 : 0); for (let j = 0; j <= seg; j++) { const k = i * (seg + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, v.x, v.y, v.z); } } const L = cu.getLength(), u = g.attributes.uv, volta = Math.max(1, Math.round(r0 * 6.28 / .8)); for (let k = 0; k < u.count; k++) u.setXY(k, u.getY(k) * volta, u.getX(k) * L / .95); return g; }
  private matCasca = { claro: [2.9, 2.75, 2.5], escuro: [1.35, 1.2, 1.05], vermelho: [2.2, 1.15, .75] };
  private copas: { k: number; m: THREE.Matrix4 }[] = [];
  private copa(x: number, y: number, z: number, e: number, k: number, R: () => number) { const D = new THREE.Object3D(); D.position.set(x, y, z); D.rotation.y = R() * 6.3; D.scale.set(e, e * (.7 + R() * .3), e); D.updateMatrix(); // Abrir o sub-bosque sem alterar o sorteio dos troncos com colisão.
    if (k === 2) {
      const pr = projetar(x,z);
      if (pr) {
        const t = tDeS(pr.s);
        if (t > 65.7 && t < 71.5 && pr.d < 12) return;
        if (t > 40 && t < 41.4 && pr.l > 0 && pr.d < 3.1) return;
        if (t > 54 && t < 81 && pr.d > 3) D.matrix.scale(new THREE.Vector3(.63,.52,.63));
      }
    }
    this.copas.push({ k, m: D.matrix.clone() }); }
  // A ramificação usa outra semente para preservar o sorteio dos troncos com colisão.
  private readonly ramos = sorteio(1761);
  private ramificar(m: Marco, pts: THREE.Vector3[], raio: number, material: THREE.Material) {
    const entrada = m.t >= 26 && m.t <= 28;
    const corredor = m.t >= 70 && m.t <= 81;
    if (!entrada && !corredor && !(m.t >= 52 && m.t < 66)) return;
    const R = this.ramos, T = this.t, base = pts[0];
    const ramo = (p: THREE.Vector3[], grosso: number, fino: number) => {
      const mesh = new THREE.Mesh(this.tubo(p, grosso, fino, 5, 5), material);
      mesh.receiveShadow = true;
      mesh.castShadow = !this.leve;
      this.add(mesh);
    };
    // Sapopemas junto ao pé dos troncos, sempre fora da linha de pilotagem.
    if (raio > .09) for (let j = 0; j < 4; j++) {
      const a = (j + R() * .65) * Math.PI / 2, dist = raio * (2.5 + R() * 2);
      const raiz = [base.clone().add(new THREE.Vector3(0, .19 + raio, 0))];
      for (const u of [.45, 1]) {
        const x = base.x + Math.cos(a + u * .25) * dist * u;
        const z = base.z + Math.sin(a + u * .25) * dist * u;
        const p = projetar(x,z);
        if (!p || p.d < T.larg(p.s) / 2 + .04) break;
        raiz.push(new THREE.Vector3(x,T.malha(x,z) + (u < 1 ? .02 : -.04),z));
      }
      if (raiz.length === 3) ramo(raiz,raio * .57,.012);
    }
    if (raio < .09) return;
    const pista = ponto(sDaPeca(m.t));
    const centro = new THREE.Vector3(pista.x,0,pista.z);
    const eixo = centro.clone().sub(base).setY(0).normalize();
    for (const sentido of [-1,1]) {
      const origem = pts[2].clone().lerp(pts[3], R() * .54);
      const dir = eixo.clone().applyAxisAngle(new THREE.Vector3(0,1,0), sentido * (.4 + R() * .85));
      const ponta = origem.clone().addScaledVector(dir,1.6 + R() * 1.35);
      ponta.y += .72 + R() * 1.2;
      const meio = origem.clone().lerp(ponta,.47);
      meio.y += .27;
      ramo([origem,meio,ponta],Math.min(.105,raio * .52),.019);
      this.copa(ponta.x,ponta.y,ponta.z,1.28 + R() * .62,1,R);
    }
  }
  private marcos() {
    const casca = this.arte.cor.casca, mats: Record<string, THREE.Material> = {}; for (const [k, c] of Object.entries(this.matCasca)) { mats[k] = new THREE.MeshStandardMaterial({ map: casca, normalMap: this.arte.normal.casca, roughness: .95, color: new THREE.Color(c[0], c[1], c[2]) }); } const R = sorteio(55), T = this.t;
    const tronco = (m: Marco, l: number, r: number, incl: number, t = m.t) => { const p = ponto(sDaPeca(t), l), y = T.malha(p.x, p.z), H = 7 + R() * 4, d = new THREE.Vector3(Math.cos(p.h) * incl, 0, Math.sin(p.h) * incl), pts = [0, .25, .5, .75, 1].map((f, i) => new THREE.Vector3(p.x + d.x * H * f + (i ? (R() - .5) * .3 : 0), y - .15 + H * f, p.z + d.z * H * f + (i ? (R() - .5) * .3 : 0))); const g = this.tubo(pts, r, r * .5, 14), o = new THREE.Mesh(g, mats[m.cor ?? 'escuro']); o.castShadow = o.receiveShadow = true; this.add(o); T.addTronco({ x: p.x, z: p.z, r }); this.ramificar(m,pts,r,mats[m.cor ?? 'escuro']); const top = pts[4]; const av = m.t < 27 ? 4.5 : 0; for (let i = 0; i < 3; i++) this.copa(top.x + Math.sin(p.h) * av + (R() - .5) * 3, top.y + R() * 1.4, top.z - Math.cos(p.h) * av + (R() - .5) * 3, 1.5 + R() * .8 + r, 1, R); };
    for (const m of marcos) {
      if (m.k === 'tronco') tronco(m, m.l, m.r!, m.incl ?? 0);
      if (m.k === 'touceira') for (let i = 0; i < m.n!; i++) tronco(m, m.l + (R() - .5) * .75 + .25, m.r! * (.7 + R() * .5), (i - m.n! / 2 + .5) * .075, m.t + (R() - .5) * .07);
      const p = ponto(sDaPeca(m.t), m.l), y = T.malha(p.x, p.z);
      if (m.k === 'raiz') { const pts = [0, 1, 2, 3, 4].map(i => { const f = i / 4 - .5, q = ponto(sDaPeca(m.t) + f * m.h! * .5 + (R() - .5) * .15, m.l + f * m.h!); return new THREE.Vector3(q.x, T.malha(q.x, q.z) + m.r! * .25, q.z); }); const o = new THREE.Mesh(this.tubo(pts, m.r!, m.r! * .5, 6), mats.escuro); o.castShadow = o.receiveShadow = true; this.add(o); }
      if (m.k === 'placa') { const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d')!; g.fillStyle = '#161412'; g.fillRect(0, 0, 256, 80); g.strokeStyle = '#d8d2c4'; g.lineWidth = 4; g.strokeRect(5, 5, 246, 70); g.fillStyle = '#d8d2c4'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.fillText('PEPE', 128, 52); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const o = new THREE.Mesh(new THREE.BoxGeometry(.72, .23, .03), new THREE.MeshStandardMaterial({ map: x })); const q = ponto(sDaPeca(m.t) - .27, m.l + .1); o.position.set(q.x, y + 2.75, q.z); o.rotation.set(0, -p.h, .15); this.add(o); }
      if (m.k === 'poste') { const o = new THREE.Mesh(new THREE.CylinderGeometry(.06, .075, 1.6, 7), mats.escuro); o.position.set(p.x, y + .7, p.z); o.rotation.set((R() - .5) * .15, 0, (R() - .5) * .2); o.castShadow = true; this.add(o); T.addTronco({ x: p.x, z: p.z, r: .08 }); }
      if (m.k === 'toco') { const alto = m.h! > .5, o = new THREE.Mesh(new THREE.CylinderGeometry(m.r! * .85, m.r!, m.h!, 12), alto ? mats.escuro : new THREE.MeshStandardMaterial({ map: casca, roughness: .9, color: new THREE.Color(1.9, 1.35, 1) })); o.position.set(p.x, y + m.h! * .35, p.z); if (!alto) o.rotation.set(0, -p.h, 1.5); o.castShadow = true; this.add(o); }
      if (m.k === 'arbusto') this.copa(p.x, y + m.r! * .55, p.z, m.r! * .8, 2, R);
    }
  }
  private folhagem(nome: 'galhos' | 'plantas', forca: number, vento: number, longe = false) {
    const A = this.arte, m = new THREE.MeshStandardMaterial({ map: A.cor[nome], alphaMap: A.alfa[nome], normalMap: nome === 'galhos' && !longe && !this.leve ? A.normal.galhos : null, normalScale: new THREE.Vector2(.35, .35), alphaTest: .36, alphaToCoverage: !this.leve, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .75, vertexColors: true });
    m.onBeforeCompile = s => { s.uniforms.tp = this.animar; s.uniforms.tomVerde = this.verde;
      s.vertexShader = 'uniform float tp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat fz=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;transformed.xz+=vec2(sin(tp*1.3+fz+position.y*.8)+.4*sin(tp*3.7+fz*2.+position.x*3.),cos(tp*1.1+fz))*${vento.toFixed(3)}*max(position.y,0.);\n#endif`);
      // a folha é fina: a normal não vira no verso e o sol atravessa quando está do outro lado
      s.fragmentShader = 'uniform vec3 tomVerde;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\nnormal*=faceDirection;nonPerturbedNormal=normal;\n#endif').replace('#include <alphamap_fragment>', '#ifdef USE_MAP\ndiffuseColor.rgb=diffuse*vColor.rgb*tomVerde*texture2D(map,vMapUv,-1.).rgb;\n#endif\nvec2 td=fwidth(vAlphaMapUv)*2048.;diffuseColor.a*=texture2D(alphaMap,vAlphaMapUv,-1.2).g*(1.+.1*max(0.,log2(max(td.x,td.y))));').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        float atr=pow(saturate(dot(-geometryViewDir,directLight.direction)*.6+.4),2.)*.6+.06;reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.8,1.05,.35)*atr*${forca.toFixed(2)};
        #endif`); };
    return m;
  }
  /** Folhagem baixa por quadrado de meio metro: base e topo. Serve às câmeras do replay, que não podem ficar atrás dela. */
  private mato = new Map<number, [number, number]>();
  private anotaMato(itens: { x: number; z: number; m: THREE.Matrix4 }[], g: THREE.BufferGeometry) {
    g.computeBoundingBox(); const B = g.boundingBox!, b = new THREE.Box3(); for (const i of itens) { b.copy(B).applyMatrix4(i.m); const alto = b.max.y - b.min.y, chao = this.t.malha(i.x, i.z); if (alto > 4.5 || b.max.y < chao + .22 || b.min.y > chao + 3) continue; const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, rx = (b.max.x - b.min.x) * .4, rz = (b.max.z - b.min.z) * .4, topo = b.max.y - alto * .1;
      for (let x = Math.floor((cx - rx) * 2); x <= Math.floor((cx + rx) * 2); x++) for (let z = Math.floor((cz - rz) * 2); z <= Math.floor((cz + rz) * 2); z++) { const k = x * 65536 + z, o = this.mato.get(k); if (o) { o[0] = Math.min(o[0], b.min.y); o[1] = Math.max(o[1], topo); } else this.mato.set(k, [b.min.y, topo]); } }
  }
  tapado(x: number, y: number, z: number) { const o = this.mato.get(Math.floor(x * 2) * 65536 + Math.floor(z * 2)); return !!o && y > o[0] && y < o[1]; }
  private fatiar(itens: { x: number; z: number; m: THREE.Matrix4; c?: THREE.Color }[], g: THREE.BufferGeometry, mat: THREE.Material, sombra: boolean, tam = 40, dist = 0) {
    this.anotaMato(itens, g);
    if (!mat.userData.capim) { if (!itens.length) return; const k = sombra && g.index && g.index.count > 480 && !mat.userData.pedra ? Math.round(g.index.count * .45 / 6) * 6 : 0, b = new Banco(itens, g, mat, sombra, Math.min(tam, 20), dist, k); this.bancos.push(b); this.add(b.malha); return; }
    const q = new Map<string, typeof itens>(); for (const i of itens) { const k = `${Math.floor(i.x / tam)},${Math.floor(i.z / tam)}`; (q.get(k) ?? q.set(k, []).get(k)!).push(i); } for (const [ch, L] of q) { const m = new THREE.InstancedMesh(g, mat, L.length); L.forEach((o, i) => { m.setMatrixAt(i, o.m); if (o.c) m.setColorAt(i, o.c); }); m.castShadow = sombra; m.receiveShadow = true; if (sombra && g.index && g.index.count > 480 && !mat.userData.pedra) { const t = g.index.count, k = Math.round(t * .45 / 6) * 6; m.onBeforeShadow = () => { g.setDrawRange(0, k); }; m.onAfterShadow = () => { g.setDrawRange(0, Infinity); }; } m.computeBoundingSphere(); this.add(m); if (dist) { /* centro do bloco, igual para tronco e copa: os dois trocam de versão juntos */ const [cx, cz] = ch.split(',').map(v => (+v + .5) * tam), c = { x: cx, z: cz }; if (mat.userData.capim) m.onBeforeRender = (_r, _s, cam) => { const f = Math.hypot(c.x - cam.position.x, c.z - cam.position.z); g.setDrawRange(0, 9 * (f < 16 ? 20 : f < 30 ? 11 : 6)); }; this.longe.push({ o: m, x: c.x, z: c.z, d: dist }); } } }
  private mata() {
    const T = this.t, R = sorteio(101), A = this.arte;
    type Item = { x: number; z: number; m: THREE.Matrix4; c: THREE.Color }; const D = new THREE.Object3D(), oc: { x: number; z: number }[] = [];
    // seis formas de árvore: quatro de mata, altas e finas, e duas de campo, de copa larga; cada uma com versão de longe
    const formas = [0, 1, 2, 3, 4, 5].map(k => ({ perto: arvore3d(300 + k * 7, k > 3, false, (p, a, b, g, n) => this.tubo(p, a, b, g, n)), longe: arvore3d(300 + k * 7, k > 3, true, (p, a, b, g, n) => this.tubo(p, a, b, g, n)), ip: [] as Item[], il: [] as Item[] }));
    const arvore = (x: number, z: number, H: number, gros: number, cl: number) => { const y = T.malha(x, z), campo = cl > 4, k0 = campo ? 4 + Math.floor(R() * 2) : Math.floor(R() * 4), d = projetar(x, z)?.d ?? 99, k = k0 > 3 ? (d < 26 ? k0 : 4) : d < 26 ? k0 % 3 : k0 % 2, lg = campo ? (cl === 8 ? 1.38 : 1) * (.85 + R() * .3) : .75 + gros * .3; D.position.set(x, y - .25, z); D.rotation.set((R() - .5) * .12, R() * 6.3, (R() - .5) * .12); D.scale.set(H / 10 * lg, H / 10, H / 10 * lg); D.updateMatrix(); const b = .8 + R() * .45, c = new THREE.Color(b * (.92 + R() * .22), b, b * (.8 + R() * .3)); if (cl === 8) c.multiplyScalar(.54); if (d >= 26) c.multiplyScalar(.5).lerp(new THREE.Color(.3, .5, .42), .15); (d < 26 ? formas[k].ip : formas[k].il).push({ x, z, m: D.matrix.clone(), c }); if (d < 14) T.addTronco({ x, z, r: (campo ? .27 : .125) * H / 10 * lg }); };
    for (const zo of zonas) { const s0 = Math.max(0, sDeT(zo.t0)), s1 = Math.min(S1, sDeT(zo.t1)); for (const lado of [-1, 1]) { const dens = lado < 0 ? zo.esq : zo.dir, faixa = 34, n = Math.round((s1 - s0) * faixa / 100 * dens); for (let i = 0; i < n; i++) { const s = s0 + R() * (s1 - s0), l = lado * (zo.min + Math.pow(R(), 1.25) * faixa), p = ponto(s, l), pr = projetar(p.x, p.z); if (pr && (pr.d < zo.min - .1)) continue; const zz = this.zona(p.x, p.z); if ((zz.relva === 'encosta' || zz.t0 === 0) && zo.relva !== zz.relva) continue; if (oc.some(o => (o.x - p.x) ** 2 + (o.z - p.z) ** 2 < 2.2)) continue; oc.push(p); const fech = dens > 4; arvore(p.x, p.z, fech ? 7.5 + R() * 5 : 5 + R() * 4, fech ? .7 + R() * .8 : 1.2 + R() * .8, fech ? 3 : 5); } } }
    for (const zo of zonas) { if (zo.relva !== 'mata' && zo.esq < 4) continue; const s0 = sDeT(zo.t0), s1 = sDeT(zo.t1); for (const lado of [-1, 1]) { if ((lado < 0 ? zo.esq : zo.dir) < 4) continue; for (let i = 0; i < (s1 - s0) * 1.5; i++) { const s = s0 + R() * (s1 - s0), l = lado * (5.2 + Math.pow(R(), .8) * 26), p = ponto(s, l), pr = projetar(p.x, p.z); if (pr && pr.d < 4.8) continue; if (this.zona(p.x, p.z).relva === 'encosta') continue; const e = 1.1 + R() * 1.5; this.copa(p.x, T.malha(p.x, p.z) + e * (.35 + R() * .9), p.z, e, 2, R); } } }
    // sub-bosque: arbustos baixos na beira e massa de folhas entre os troncos, para a mata fechar a vista
    for (const zo of zonas) for (const lado of [-1, 1]) { const dens = lado < 0 ? zo.esq : zo.dir; if (dens < 5 || zo.t0 > 82) continue; const s0 = sDeT(zo.t0), s1 = sDeT(zo.t1), nb = (s1 - s0) * (this.leve ? 1 : 2.1), nf = (s1 - s0) * (this.leve ? .8 : 1.5);
      for (let i = 0; i < nb + nf; i++) { const beira = i < nb, s = s0 + R() * (s1 - s0), w = T.larg(s) / 2, l = lado * (beira ? w + 1.25 + R() * R() * 4 : 13 + R() * 21), p = ponto(s, l), pr = projetar(p.x, p.z); if (beira ? !pr || pr.d < T.larg(pr.s) / 2 + 1.05 || T.terra(p.x, p.z)[0] > .05 : pr && pr.d < 12) continue; if (this.zona(p.x, p.z).relva === 'encosta') continue; const e = beira ? .28 + R() * Math.min(.6, (pr!.d - w) * .28) : 1.9 + R() * 1.6; this.copa(p.x, T.malha(p.x, p.z) + e * (beira ? .35 : .4 + R() * 1.6), p.z, e, 2, R); } }
    for (const a of arvoresGrandes) { const p = ponto(sDeT(a.t), a.l); arvore(p.x, p.z, 9 * a.e, 2, 11); }
    // cinturão de mata ao fundo do campo da jumpline
    for (let i = 0; i < (this.leve ? 500 : 800); i++) { const s = -14 + R() * 166, l = (R() > .5 ? 1 : -1) * (58 + R() * 34), p = ponto(s, l); if ((projetar(p.x, p.z)?.d ?? 99) > 20 && this.zona(p.x, p.z).t0 === 0) { arvore(p.x, p.z, 10 + R() * 5, 1.6 + R(), 4); if (R() < .6) { const e = 1.6 + R() * 1.4; this.copa(p.x, T.malha(p.x, p.z) + e * .5, p.z, e, 2, R); } } }
    // descampado: capões e linhas de árvores à distância, como ao fundo das curvas de terra na run
    const a0 = sDeT(84), a1 = sDeT(121); for (let i = 0; i < 46; i++) { const s = a0 + R() * (a1 - a0), l = (R() > .5 ? 1 : -1) * (24 + R() * 62), c = ponto(s, l), az = R() * 6.3, n = 5 + Math.floor(R() * 9); for (let k = 0; k < n; k++) { const u = (k - n / 2) * (2.6 + R()), x = c.x + Math.cos(az) * u + (R() - .5) * 4, z = c.z + Math.sin(az) * u + (R() - .5) * 4; if (x < T.minX + 2 || x > T.maxX - 2 || z < T.minZ + 2 || z > T.maxZ - 2 || (projetar(x, z)?.d ?? 99) < 15) continue; arvore(x, z, 5.5 + R() * 5, 1.1, 5); this.copa(x + (R() - .5) * 3, T.malha(x, z) + 1, z + (R() - .5) * 3, 1.5 + R() * 1.2, 2, R); } }
    // O trackwalk começa no portal. Na clareira seguinte o pasto fica aberto à direita.
    // Acrescentar no fim preserva a sequência aleatória das árvores existentes.
    const grupo = (t:number, l:number, h:number, campo:boolean) => {
      const p = ponto(sDeT(t), l), pr = projetar(p.x,p.z);
      if (pr && pr.d < 1.72 || oc.some(o => (o.x-p.x)**2+(o.z-p.z)**2 < 1.15)) return;
      oc.push(p);
      arvore(p.x,p.z,h,1.6,campo ? 6 : 3);
    };
    for (const [t,l,h] of [[26.55,-5.3,10],[26.75,5.4,11],[29.8,-3.7,11],
      [32.2,-4.8,13],[33.3,6.8,12],[35.9,7.7,11],[37.1,-4.3,12],[40.8,8,14],[42.25,-5,15],[42.45,-7,12],[42.65,-9,14],
      [80.58,1.93,13.4],[81.05,-4,10],[82.8,-6,10],[84.2,-8,9],
      [87.6,6.3,11],[87.9,7.8,9],[88.15,7,12],[88.45,8.8,10]]) grupo(t,l,h,true);
    // Duas faixas desencontradas atrás da entrada, vistas de frente das mesas.
    const bosque = sorteio(596);
    // Copas sobrepostas nas laterais da linha de saltos, com a clareira do meio livre.
    for (const [t,l,h] of [[17.4,-12,14],[18.7,-13,13],[19.05,-16,15],
      [21.9,22,11],[22.25,19,13],[22.65,21,14],[23.2,17,13],
      [24.45,-9,14],[24.7,-14,13],[25.25,-17,13],[25.45,12,14],[25.7,16,12]]) grupo(t,l,h,true);
    for (let i=0;i<66;i++) {
      // Prolongar o rumo da reta. A partir da curva o eixo já aponta para o pasto.
      const base = ponto(sDeT(25.6)), avanco = 24 + bosque()*19;
      const p = ponto(sDeT(25.6), (i%33-16)*3.25 + bosque()*2);
      p.x += Math.sin(base.h)*avanco;
      p.z -= Math.cos(base.h)*avanco;
      const pr = projetar(p.x,p.z);
      if (pr && pr.d < 8) continue;
      arvore(p.x,p.z,17+bosque()*7,1.55,8);
    }
    // Galhos altos e troncos esguios no corredor do walk (432–476 s).
    const corredor = sorteio(701);
    for (let s=sDeT(66); s<sDeT(71); s+=1.1+corredor()*.6) {
      const l = (corredor()<.5 ? 1 : -1)*(2.6+corredor()*3.2);
      const p = ponto(s,l), pr = projetar(p.x,p.z);
      if (!pr || pr.d<2.4 || oc.some(o=>(o.x-p.x)**2+(o.z-p.z)**2<.95)) continue;
      const h = 7+corredor()*3;
      D.position.set(p.x,T.malha(p.x,p.z)-.12,p.z);
      D.rotation.set(0,-p.h,-.09-corredor()*.13,'YXZ');
      D.scale.set(.46,h/10,.46); D.updateMatrix();
      formas[corredor()<.5?0:1].ip.push({x:p.x,z:p.z,m:D.matrix.clone(),c:new THREE.Color(1.1,1.28,.94)});
      T.addTronco({x:p.x,z:p.z,r:.058});
    }
    const casca = new THREE.MeshStandardMaterial({ map: A.cor.casca, normalMap: A.normal.casca, roughness: .95, color: new THREE.Color(1.2, 1.14, 1.05) }), folha = this.folhagem('galhos', .85, .006), sub = this.folhagem('galhos', .75, .012), folhaL = this.folhagem('galhos', .85, .006, true), subL = this.folhagem('galhos', .75, .012, true);
    // Manter o pé fixo e deixar passar luz entre as copas da mata.
    for (const f of formas) for (const item of f.ip) {
      const pr = projetar(item.x,item.z);
      if (!pr) continue;
      const t = tDeS(pr.s);
      if (t > 54 && t < 81) {
        const abertura = t > 65 && t < 72 ? .68 : .79;
        item.m.scale(new THREE.Vector3(abertura,1,abertura));
        item.c.multiplyScalar(1.65);
      } else if (t > 46 && t < 53.5) item.c.multiplyScalar(.73);
    }
    const branco = (L: Item[]) => L.map(i => ({ ...i, c: new THREE.Color().setScalar(.75 + (Math.min(1.27,i.c.g) - .8) * .9) }));
    // perto do piloto vale a árvore completa; a mais de 32 m, a mesma árvore em versão leve
    const perto = this.leve ? 22 : 32; for (const f of formas) { for (const [L, g] of [[branco(f.ip), 'tronco'], [f.ip, 'folhas']] as const) { this.fatiar(L, f.perto[g], g === 'tronco' ? casca : folha, true, 32, perto); this.fatiar(L, f.longe[g], g === 'tronco' ? casca : folhaL, true, 32, -perto); } /* a mais de 26 m da pista a árvore não projeta sombra: ela quase não chega ao leito e custava caro */ this.fatiar(branco(f.il), f.longe.tronco, casca, false, 50); this.fatiar(f.il, f.longe.folhas, folhaL, false, 50); }
    // Vegetação baixa em grupos, com clareiras entre eles. A distância é
    // conferida contra o trecho mais próximo, inclusive no lado interno das curvas.
    const arbusto = sorteio(341);
    for (const [inicio, fim] of [[25.8,28.2],[54,59],[70.5,81.2]]) {
      for (let s = sDeT(inicio); s < sDeT(fim); s += 1.1 + arbusto()*2.6) {
        const lado = arbusto() < .5 ? -1 : 1;
        for (let i=0; i<4; i++) {
          const p = ponto(s+arbusto()*2, lado*(T.larg(s)/2+.64+arbusto()*2.8));
          const pr = projetar(p.x,p.z);
          if (!pr || T.terra(p.x,p.z)[0] > .12) continue;
          const e = Math.min(.44+arbusto()*.87, (pr.d-T.larg(pr.s)/2-.12)*.79);
          if (e < .32) continue;
          this.copa(p.x,T.malha(p.x,p.z)+e*.53,p.z,e,2,arbusto);
        }
      }
    }
    // copas soltas dos troncos marcados um a um, e arbustos
    const cs = new THREE.Color(), bolas = [moita(11, 72), moita(12, 72), moita(13, 80)]; const fundo = (c: { m: THREE.Matrix4 }) => (projetar(c.m.elements[12], c.m.elements[14])?.d ?? 99) > 12, rala = moita(14, this.leve ? 26 : 40); for (const [L, g, sombra] of [...[0, 1, 2].map(k => [this.copas.filter(c => c.k === k && !fundo(c)), bolas[k], true] as const), [this.copas.filter(fundo), rala, false] as const]) this.fatiar(L.map(c => { const b = .6 + R() * .45; return { x: c.m.elements[12], z: c.m.elements[14], m: c.m, c: cs.setRGB(b * (.8 + R() * .2), b, b * .85).clone() }; }), g, sombra ? sub : subL, sombra, 44, this.leve && !sombra ? 60 : 0);
    // galhos caídos e raízes no chão da mata, fora do leito
    const seco = new THREE.MeshStandardMaterial({ map: A.cor.galho_seco, normalMap: A.normal.galho_seco, roughness: .95, color: new THREE.Color(3, 2.5, 2.1) }), gs = [0, 1, 2].map(() => [] as Item[]); for (let i = 0; i < 1500; i++) { const s = sDeT(26.5) + R() * (sDeT(81) - sDeT(26.5)), l = (R() > .5 ? 1 : -1) * (T.larg(s) / 2 + .7 + R() * 9), p = ponto(s, l); if (this.zona(p.x, p.z).relva !== 'mata' || T.terra(p.x, p.z)[0] > .1) continue; const e = .6 + R() * 1.3; D.position.set(p.x, T.malha(p.x, p.z) - .02, p.z); D.rotation.set((R() - .5) * .3, R() * 6.3, (R() - .5) * .3); D.scale.setScalar(e); D.updateMatrix(); gs[i % 3].push({ x: p.x, z: p.z, m: D.matrix.clone(), c: new THREE.Color().setScalar(.7 + R() * .5) }); }
    gs.forEach((L, k) => this.fatiar(L, A.malhas[`galho_seco_${k}`], seco, false, 24, 40));
  }
  private relva() {
    const T = this.t, R = sorteio(303), D = new THREE.Object3D(); type Item = { x: number; z: number; m: THREE.Matrix4; c: THREE.Color };
    const planta = this.folhagem('plantas', .6, .05), larga = this.folhagem('galhos', .7, .04), tipos = [{ g: cruzada(4, 2.6, 3), m: planta }, { g: cruzada(5, 1.25, 3), m: planta }, { g: cruzada(0, 2, 3), m: planta }, { g: cruzada(1, 2, 3), m: planta }, { g: cruzada(7, 2.8, 3), m: planta }, { g: cruzada(2, 1.4, 2), m: planta }, { g: moita(21, 26), m: larga }].map(o => ({ ...o, i: [] as Item[] }));
    for (const zo of zonas) { const s0 = Math.max(-8, sDeT(zo.t0)), s1 = Math.min(S1 - 12, sDeT(zo.t1)), dens = zo.relva === 'campo' ? 24 : zo.relva === 'encosta' ? 26 : 22;
      for (let i = 0; i < (s1 - s0) * dens * 2; i++) { const s = s0 + R() * (s1 - s0), w = T.larg(s) / 2, lado = R() > .5 ? 1 : -1, l = lado * (w + Math.pow(R(), 2) * 11), p = ponto(s, l), te = T.terra(p.x, p.z)[0], pr = projetar(p.x, p.z); if (te > .45 || !pr || pr.d < T.larg(pr.s) / 2 - .05) continue; if (T.solidos.some(o => Math.abs(o.x - p.x) < .75 && Math.abs(o.z - p.z) < .75)) continue; const perto = suave(0, 1.6, pr.d - w), sub = zo.sub > .4 && (zo.relva === 'mata' || lado < 0) && R() < zo.sub * .7 * (.35 + .65 * perto); const sr = R(), k = sub ? (sr < .22 ? 2 : sr < .42 ? 3 : sr < .62 ? 4 : sr < .72 ? 5 : 6) : zo.relva === 'encosta' && perto > .5 ? (sr < .3 ? 1 : sr < .55 ? 4 : sr < .8 ? 6 : 0) : 0; if (k === 0 && R() > .3) continue; const e = k === 0 ? .1 + R() * .12 : k === 1 ? .28 + R() * .35 : k === 6 ? .16 + R() * .4 * perto : .2 + R() * .3 * perto; D.position.set(p.x, T.malha(p.x, p.z) - .04, p.z); D.rotation.set(0, R() * 6.3, 0); // Adensa o sub-bosque existente sem criar novos objetos ou colisores.
        const mata = zo.relva === 'mata' && k !== 0;
        const altura = mata ? 1 + perto * (tDeS(s) > 70 ? .82 : .46) : 1;
        D.scale.set(e * (mata ? 2.16 : 1.9), e * (.8 + R() * .5) * altura, e * (mata ? 2.16 : 1.9)); D.updateMatrix(); const b = (zo.relva === 'mata' ? .53 : .85) + R() * .4; tipos[k].i.push({ x: p.x, z: p.z, m: D.matrix.clone(), c: new THREE.Color(b * (.92 + R() * .2), b, b * .85) }); } }
    // touceiras altas no miolo das curvas do descampado
    for (const q of T.pecas) if (q.o.tipo === 'apoio' && q.o.t0 > 83) for (let i = 0; i < 260; i++) { const s = q.a + R() * (q.b - q.a), l = -q.o.lado * (T.larg(s) / 2 - .3 + R() * 2.6), p = ponto(s, l), pr = projetar(p.x, p.z); if (!pr || T.terra(p.x, p.z)[0] > .3) continue; const e = .28 + R() * .3, b = .72 + R() * .4; D.position.set(p.x, T.malha(p.x, p.z) - .05, p.z); D.rotation.set(0, R() * 6.3, 0); D.scale.set(e * 1.5, e * 1.1, e * 1.5); D.updateMatrix(); tipos[1].i.push({ x: p.x, z: p.z, m: D.matrix.clone(), c: new THREE.Color(b * .8, b, b * .6) }); }
    for (let i = 0; i < 520; i++) { const s = 6 + R() * (S1 - 12), l = (R() > .5 ? 1 : -1) * T.larg(s) / 2 * (.45 + R() * .6), p = ponto(s, l); if (T.terra(p.x, p.z)[0] < .5) continue; const e = .035 + R() * .05, b = .8 + R() * .5; D.position.set(p.x, T.malha(p.x, p.z) - .004, p.z); D.rotation.set(0, R() * 6.3, 0); D.scale.setScalar(e); D.updateMatrix(); tipos[R() < .6 ? 0 : 4].i.push({ x: p.x, z: p.z, m: D.matrix.clone(), c: new THREE.Color(b, b, b) }); }
    tipos.forEach((o, k) => this.fatiar(o.i, o.g, o.m, !this.leve && k > 4, 36, 60));
    // pasto: lâminas de verdade, densas na beira da trilha
    const cap = new THREE.MeshStandardMaterial({ userData: { capim: true }, side: THREE.DoubleSide, roughness: .62, vertexColors: true }), lam = [lamina(41), lamina(42), lamina(43)], L = [[], [], []] as Item[][];
    cap.onBeforeCompile = s => { s.uniforms.tp = this.animar; s.uniforms.tomVerde = this.verde; s.vertexShader = 'uniform float tp;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float dc=distance(instanceMatrix[3].xyz,cameraPosition);transformed*=1.-smoothstep(32.,46.,dc);transformed.x+=sin(tp*2.1+instanceMatrix[3].x*1.3+instanceMatrix[3].z)*.12*position.y;
      #endif`); s.fragmentShader = 'uniform vec3 tomVerde;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=tomVerde;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS>0
        reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.1,1.15,.4)*(.04+.2*pow(saturate(dot(-geometryViewDir,directLight.direction)*.6+.4),2.));
        #endif`); };
    const esc = this.leve ? .4 : 1; for (let s = -9; s < S1 - 6; s += .5) { const w = T.larg(s) / 2, zo = this.zona(...((q): [number, number] => [q.x, q.z])(ponto(s))), mt = zo.relva === 'mata'; for (const lado of [-1, 1]) for (const [a, b, n] of [[-.3, .45, 26], [.45, 3, 30], [3, 9, 27], [9, 17, 16]]) for (let i = 0; i < n * esc * (mt ? .16 : 1); i++) { const p = ponto(s + R() * .5, lado * (w + a + R() * (b - a))), pr = projetar(p.x, p.z); if (!pr || (a >= 0 && pr.d < w * .8)) continue; const te = T.terra(p.x, p.z)[0]; if (te > .56 - R() * .3) continue; const seco = Math.max(0, ruido(p.x / 9 + 40, p.z / 9)), e = (.75 + R() * .7) * (a < .5 ? .85 : 1) * (1 + .5 * Math.max(0, ruido(p.x / 3, p.z / 3 + 8))) * (a > 3 ? 1.35 : 1), k = (.8 + R() * .5) * (mt ? .75 : 1); D.position.set(p.x, T.malha(p.x, p.z) - .012, p.z); D.rotation.set((R() - .5) * .25, R() * 6.3, (R() - .5) * .25); D.scale.set(e * (a > 3 ? 1.5 : 1), e, e * (a > 3 ? 1.5 : 1)); D.updateMatrix(); L[Math.floor(R() * 3)].push({ x: p.x, z: p.z, m: D.matrix.clone(), c: new THREE.Color(k * (1 + seco * .4), k * (1 + seco * .12), k) }); } }
    L.forEach((q, k) => this.fatiar(q, lam[k], cap, false, 14, 54));
  }
  /** Folhas secas no chão da mata: só visual, sem espessura. */
  private folhico() {
    const T = this.t, R = sorteio(404), D = new THREE.Object3D(), n = this.leve ? 14000 : 32000, g = new THREE.CircleGeometry(1, 5).rotateX(-Math.PI / 2), mt = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, envMapIntensity: .5 }), its: Itens = [], c = new THREE.Color(), tons = [0x7c4f30, 0x633c25, 0x9a7446, 0x4c2f20, 0x6f7030, 0x86603c, 0x9c8a66, 0x56602f], a = sDeT(26.8), b = sDeT(81); for (let i = 0; i < n;) { const s = a + R() * (b - a), t = tDeS(s); if (t > 28.6 && t < 42 && R() > .35) continue; const l = (R() + R() - 1) * (T.larg(s) / 2 + 2.6), p = ponto(s, l), e = .009 + R() * .017; D.position.set(p.x, T.malha(p.x, p.z) + .012, p.z); D.rotation.set((R() - .5) * .7, R() * 6, (R() - .5) * .7); D.scale.set(e * 1.7, 1, e * .8); D.updateMatrix(); its.push({ x: p.x, z: p.z, m: D.matrix.clone(), c: c.setHex(tons[Math.floor(R() * 8)]).lerp(new THREE.Color(.12, .085, .06), .45).clone() }); i++; } this.fatiar(its, g, mt, false, 20, 38);
  }
  private cercas() {
    // Fundo branco no pasto (walk 130–145 s). Só a face visível, com base
    // enterrada na encosta. Localização e dimensões aproximadas.
    const parede = ponto(sDeT(40.8), 31);
    const reboco = new THREE.MeshStandardMaterial({ color: 0xe6e0d5, roughness: 1 });
    const muro = new THREE.Mesh(new THREE.BoxGeometry(.24, 5.6, 12), reboco);
    muro.rotation.y = -parede.h + .28;
    muro.position.set(parede.x, this.t.malha(parede.x, parede.z) + .52, parede.z);
    muro.castShadow = muro.receiveShadow = true;
    this.add(muro);
    const m = new THREE.MeshStandardMaterial({ color: 0x6d5a48 }), fio = new THREE.LineBasicMaterial({ color: 0x7a746b }), g = new THREE.CylinderGeometry(.05, .065, 1.35, 6); for (const c of cercas) { const a = sDeT(c.t0), b = sDeT(c.t1), n = Math.round((b - a) / 2.6), ps: THREE.Vector3[] = []; for (let i = 0; i <= n; i++) { const p = ponto(a + (b - a) * i / n, c.l0 + (c.l1 - c.l0) * i / n), y = this.t.malha(p.x, p.z), o = new THREE.Mesh(g, m); o.position.set(p.x, y + .6, p.z); o.rotation.z = Math.sin(i * 7) * .07; o.castShadow = true; this.add(o); ps.push(new THREE.Vector3(p.x, y, p.z)); } for (const h of [.45, .8, 1.15]) this.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(ps.map(p => p.clone().setY(p.y + h))), fio)); }
  }
  private estrada() {
    // a estrada cruza a chegada; só o leito visto no vídeo tem evidência
    const c = ponto(sDeT(121.3)), mat = new THREE.MeshStandardMaterial({ map: this.arte.cor.laterita, normalMap: this.arte.normal.laterita, roughness: 1, color: new THREE.Color(4.4, 4.55, 4.5), polygonOffset: true, polygonOffsetFactor: -1 }), az = c.h - 1.75, p: number[] = [], u: number[] = [], id: number[] = [], n = 60, L = 74, W = 5.6; for (let i = 0; i <= n; i++) for (let j = 0; j <= 14; j++) { const a = (i / n - .5) * L, b = (j / 14 - .5) * W, x = c.x + Math.sin(az) * a + Math.cos(az) * b, z = c.z - Math.cos(az) * a + Math.sin(az) * b; p.push(x, this.t.malha(x, z) + .035, z); u.push(a / 3, b / 3); if (i < n && j < 14) { const k = i * 15 + j; id.push(k, k + 15, k + 1, k + 1, k + 15, k + 16); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(id); g.computeVertexNormals(); (mat as THREE.Material).side = THREE.DoubleSide; const o = new THREE.Mesh(g, mat); o.receiveShadow = true; this.add(o);
  }
  private horizonte() {
    const T = this.t, cx = (T.minX + T.maxX) / 2, cz = (T.minZ + T.maxZ) / 2;
    // serras em faixas: a cor varia em manchas nos dois sentidos, para não formar listras
    const serra = (r: number, h0: number, amp: number, cor: number, nevoa: number) => {
      const n = 900, m = 30, p: number[] = [], co: number[] = [], id: number[] = [], c = new THREE.Color(), ar = new THREE.Color(0xb3c8d2);
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
        const a = i / n * Math.PI * 2, X = Math.cos(a), Z = Math.sin(a), f = j / m, topo = h0 + amp * (ruido(X * 4 + r, Z * 4) * .7 + ruido(X * 15, Z * 15 + r) * .22 + ruido(X * 48, Z * 48 + r) * .04), y = -110 + (topo + 110) * f, q = r + (1 - f) * -26;
        p.push(cx + X * q, y, cz + Z * q); const k = ruido(X * 17 + y * .05, Z * 17 + r) * .3 + ruido(X * 70, Z * 70 + y * .22) * .34 + ruido(X * 150, Z * 150 + y * .5) * .22;
        c.setHex(cor).multiplyScalar(1 + k * .55).lerp(ar, nevoa + (1 - f) * .12); co.push(c.r, c.g, c.b); if (i < n && j < m) { const b = i * (m + 1) + j; id.push(b, b + 1, b + m + 1, b + m + 1, b + 1, b + m + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.setIndex(id);
      // mata e pasto em manchas, com copas iluminadas pelo mesmo lado do sol
      const mb = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }); mb.onBeforeCompile = sh => { sh.uniforms.veu = this.veu; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec4 veu;varying vec3 vP;float h3(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*4375.85);}float n3(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h3(i),h3(i+vec2(1,0)),f.x),mix(h3(i+vec2(0,1)),h3(i+1.),f.x),f.y);}`).replace('#include <color_fragment>', `#include <color_fragment>
        float ang=atan(vP.z-(${cz.toFixed(1)}),vP.x-(${cx.toFixed(1)}))*${r.toFixed(1)};vec2 q=vec2(ang,vP.y*1.7);float past=smoothstep(.55,.7,n3(q*vec2(.012,.03))*.6+n3(q*vec2(.05,.11)+9.)*.28+n3(q*.4)*.12)*.45,cp=n3(q*.27)*.3+n3(q*.71+5.)*.35+n3(q*1.7+11.)*.35,lz=n3(q*.27+vec2(.2,-.3))*.3+n3(q*.71+vec2(5.2,4.7))*.35+n3(q*1.7+vec2(11.2,10.7))*.35;
        vec3 mata=diffuseColor.rgb*(.42+.9*cp+1.5*(cp-lz)),pasto=diffuseColor.rgb*vec3(1.75,1.7,1.05)*(.85+.3*n3(q*.12))*(1.-.3*smoothstep(.6,.85,n3(q*.22+30.)*.6+n3(q*.8+3.)*.4));diffuseColor.rgb=mix(mata,pasto,past);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.4,.5,.46),${(nevoa * .5).toFixed(2)});diffuseColor.rgb=mix(diffuseColor.rgb,veu.rgb*(.7+.6*dot(diffuseColor.rgb,vec3(.333))),veu.a);`); };
      const o = new THREE.Mesh(g, mb); o.frustumCulled = false; this.add(o);
    };
    serra(470, -48, 19, 0x56714a, .26); serra(440, -59, 15, 0x4c6a2a, .08);
    const s = new THREE.Mesh(new THREE.CircleGeometry(480, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x3e4f24, roughness: 1 })); s.position.set(cx, Math.min(...[...T.blocos.values()].map(b => b.a[0])) - 6, cz); this.add(s);
  }
}
