import * as THREE from 'three';
import type { Quadro } from '../jogo/fita';
import type { Terreno } from '../pista/terreno';
import { projetar, tDeS } from '../pista/eixo';
import { luzEm } from './luz';

/** 0 poeira, 1 torrão, 2 folha seca, 3 grama, 4 água barrenta. */
type Tipo = 0 | 1 | 2 | 3 | 4;
const N = 1400;
/**
 * Terra, folhas e grama que os pneus levantam. Tudo em uma chamada de desenho: o processador só escreve o nascimento de cada
 * partícula e a placa de vídeo calcula o voo, o vento, o giro e o sumiço.
 */
export class Particulas {
  pontos: THREE.Points; private g = new THREE.BufferGeometry(); private a: Record<string, THREE.BufferAttribute> = {}; private i = 0; private t = 0; private sobra = [0, 0, 0, 0, 0]; private ar = 0; private m: THREE.ShaderMaterial; private novo = false; private semente = 1;
  /** 1 com a pista molhada: some a poeira e o pneu joga barro e água. */ chuva = 0; /** Água na pista em (s, l). */ agua: (s: number, l: number) => number = () => 0;
  constructor(private terreno: Terreno, private leve: boolean) {
    for (const [k, n] of [['position', 3], ['vel', 3], ['vida', 4], ['cor', 3]] as const) { const b = new THREE.BufferAttribute(new Float32Array(N * n), n); b.setUsage(THREE.DynamicDrawUsage); this.a[k] = b; this.g.setAttribute(k, b); } this.a.vida.array.fill(-99);
    this.m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, alt: { value: 720 } },
      // vida: nascimento, duração, tamanho e tipo
      vertexShader: `attribute vec3 vel;attribute vec4 vida;attribute vec3 cor;uniform float t;uniform float alt;varying vec4 c;varying float k;varying vec2 g;varying float s;
        void main(){float i=t-vida.x,f=i/vida.y;k=vida.w;if(f<0.||f>=1.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
        float ar=k<.5?2.6:k<1.5?.35:k<2.5?2.2:k<3.5?1.5:.7,q=k<.5?-.12:k<1.5?9.8:k<2.5?2.6:k<3.5?4.6:9.8;s=fract(sin(vida.x*91.7+position.x*37.1)*4375.5);
        vec3 p=position+vel*(1.-exp(-ar*i))/ar;p.y-=.5*q*i*i/(1.+ar*i*.5);p.xz+=vec2(.35,.15)*i*i*(k<.5?.5:k<1.5||k>3.5?0.:.3);
        if(k>1.5&&k<3.5)p+=vec3(sin(i*5.+s*6.),0.,cos(i*4.+s*9.))*.05*min(1.,i*3.);if(k>.5)p.y=max(p.y,position.y-.02);
        vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float z=-v.z,m=vida.z*(k<.5?.35+1.9*sqrt(f):k>3.5?1.+1.2*f:1.);gl_PointSize=min(alt*projectionMatrix[1][1]*m/max(z,.1),alt*.45);
        float a=k<.5?.34*smoothstep(0.,.06,f)*pow(1.-f,1.6):1.-smoothstep(.8,1.,f);c=vec4(cor,a*smoothstep(.35,.95,z));float r=s*6.28+i*(k<.5?s-.5:(s-.5)*16.)*(k>.5&&p.y<=position.y-.0199?0.:1.);g=vec2(cos(r),sin(r));}`,
      fragmentShader: `varying vec4 c;varying float k;varying vec2 g;varying float s;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){vec2 p=(gl_PointCoord-.5)*2.;p=vec2(p.x*g.x-p.y*g.y,p.x*g.y+p.y*g.x);float r=length(p),a=1.;vec3 q=c.rgb;
        if(k<.5){float m=n(p*2.2+s*40.)*.6+n(p*5.+s*70.)*.4;a=smoothstep(1.,.15,r+(m-.5)*.75);q*=.85+.3*m;}
        else if(k<1.5){a=step(r,.62+.3*n(p*2.+s*30.));q*=.7+.5*n(p*3.+s*9.);}
        else if(k<2.5){float w=.5*(1.-p.y*p.y);a=step(abs(p.x),w)*step(abs(p.y),.97);q*=.8+.35*step(.05,abs(p.x));}
        else if(k>3.5){a=smoothstep(1.,.3,r+(n(p*2.6+s*50.)-.5)*1.1)*.62;q*=.9+.5*smoothstep(.5,0.,length(p+vec2(.3,.35)));}
        else{a=step(abs(p.x+.25*p.y*p.y),.13*(1.-.8*abs(p.y)))*step(abs(p.y),.97);}
        if(a*c.a<.01)discard;gl_FragColor=vec4(q,a*c.a);}` });
    this.pontos = new THREE.Points(this.g, this.m); this.pontos.frustumCulled = false; this.pontos.renderOrder = 5;
  }
  private rnd() { return (this.semente = this.semente * 16807 % 2147483647) / 2147483647; }
  limpar() { this.a.vida.array.fill(-99); this.a.vida.needsUpdate = true; this.sobra.fill(0); this.ar = 0; }
  private solta(k: Tipo, x: number, y: number, z: number, vx: number, vy: number, vz: number, dur: number, tam: number, cor: number[]) {
    const i = this.i = (this.i + 1) % N, r = () => .8 + this.rnd() * .4, b = r(); this.a.position.setXYZ(i, x, y, z); this.a.vel.setXYZ(i, vx, vy, vz); this.a.vida.setXYZW(i, this.t - this.rnd() * .008, dur * r(), tam * r(), k); this.a.cor.setXYZ(i, cor[0] * b, cor[1] * b, cor[2] * b); this.novo = true;
  }
  /** Poeira levantada por outra coisa que não a bike, como casco de boi. */
  nuvem(x: number, y: number, z: number, n: number, forca = 1) { const c = [.4, .22, .15]; for (let i = 0; i < n; i++) { const a = this.rnd() * 6.28, r = this.rnd(), v = (.4 + r) * forca; if (this.chuva) this.solta(1, x, y + .04, z, Math.cos(a) * v, 1 + r * 1.5, Math.sin(a) * v, .8, .012 + .02 * r, [.13, .06, .035]); else this.solta(0, x + Math.cos(a) * .2, y + .08, z + Math.sin(a) * .2, Math.cos(a) * v, .3 + r * .6, Math.sin(a) * v, 1.6 + r, .4 * forca, c); } }
  /** dt em segundos de jogo; parado não nasce nada. */
  atualizar(b: Quadro, dt: number, altura: number) {
    this.m.uniforms.alt.value = altura; if (dt <= 0) return; this.t += dt; this.m.uniforms.t.value = this.t;
    const t = tDeS(b.proj.s), v = Math.hypot(b.vx, b.vz), q = this.leve ? .45 : 1, mata = t > 26 && t < 82, l = luzEm(t), claro = (mata ? .3 : .75) * (.45 + .55 * l.amb), terra = [.4 * claro * l.solo[0], .2 * claro * l.solo[1], .13 * claro * l.solo[2]], verde = [.19 * claro * l.verde[0], .27 * claro * l.verde[1], .05 * claro], seca = [.5 * claro, .3 * claro, .13 * claro];
    const sy = Math.sin(b.yaw), cy = Math.cos(b.yaw), pousou = this.ar > .15 && !b.noAr; this.ar = b.noAr;
    for (const k of [1, -1] as const) {
      const w = k === 1 ? b.frente : b.tras; if (!w.contato || (!b.queda && v < .6)) continue; const x = b.x + sy * .61 * k, z = b.z - cy * .61 * k, p = projetar(x, z, b.proj.s + k * .61); if (!p) continue;
      const y = this.terreno.chao(x, z, p), fora = Math.abs(p.l) - this.terreno.larg(p.s) / 2, grama = fora > .15 ? Math.min(1, (fora - .15) / .5) : 0, apoio = this.terreno.pecas.some(o => o.o.tipo === 'apoio' && p.s > o.a && p.s < o.b && p.l * o.o.lado > 0), mato = apoio ? 0 : grama, chao = 1 - mato;
      const raspa = Math.min(1, b.derrapa * 1.1 + w.bloqueio * .9 + (b.queda ? .8 : 0)), curva = Math.min(1, Math.abs(b.wy) * v / 9), pancada = pousou ? Math.min(1, b.impacto / 5) : 0;
      // quantas por segundo: poeira, torrão, folha, grama
      const taxa = [chao * (Math.max(0, v - 3) * 2.2 + 26 * curva + 95 * raspa), chao * (v * .8 + 14 * curva + 70 * raspa), (mata ? v * 1.1 + 24 * raspa * chao : 0) + mato * v * (mata ? 5 : 1), mato * (v * 9 + 40 * raspa), 0], agua = this.chuva * chao * this.agua(p.s, p.l), jato = [chao * 16 * pancada, chao * 14 * pancada, (mata ? 7 : 0) * pancada, mato * 26 * pancada, 0]; if (this.chuva) { taxa[0] = jato[0] = 0; taxa[1] = taxa[1] * 2.2 + chao * v * 1.6; taxa[4] = chao * Math.max(0, v - 1.5) * 3.2 + agua * v * 34; jato[1] *= 1.8; jato[4] = (10 + 50 * agua) * chao * pancada; }
      for (let c = 0 as Tipo; c < 5; c++) { this.sobra[c] += taxa[c] * dt * q + jato[c] * q; for (; this.sobra[c] >= 1; this.sobra[c]--) {
        const lado = this.rnd() * 2 - 1, r = this.rnd(), e = .12 + .5 * this.rnd(), para = -b.wy * .25 + lado * (.5 + 1.1 * pancada), leva = c === 0 ? .32 : .5 - .5 * raspa * (k < 0 ? 1 : 0); // o pneu joga a terra para trás e para fora da curva
        const vx = b.vx * leva * e + cy * para * (1 + v * .06), vz = b.vz * leva * e + sy * para * (1 + v * .06), sobe = c === 0 ? .25 + r * .8 + pancada * .7 : .7 + r * (1.5 + v * .1) + pancada * 1.2, px = x + cy * lado * .06, pz = z + sy * lado * .06;
        if (c === 0) this.solta(0, px, y + .05, pz, vx, sobe, vz, .9 + r * .9, .26 + .2 * raspa + .22 * pancada, [terra[0] * 1.15, terra[1] * 1.35, terra[2] * 1.5]); else if (c === 1) this.solta(1, px, y + .03, pz, vx * 1.2, sobe, vz * 1.2, .9, .008 + .02 * r * r, terra.map(o => o * .75)); else if (c === 2) this.solta(2, px + lado * .2, y + .03, pz, vx, sobe * 1.1, vz, 1.7, .045 + .035 * r, r > .6 ? verde.map(o => o * 1.2) : seca); else if (c === 4) this.solta(4, px, y + .03, pz, vx * .8 + cy * lado * (.4 + 2.2 * agua), sobe * (1 + .9 * agua), vz * .8 + sy * lado * (.4 + 2.2 * agua), .55 + .3 * r, .018 + (.03 + .07 * agua) * r * r, [terra[0] * .85, terra[1] * 1.05, terra[2] * 1.2]); else this.solta(3, px + lado * .15, y + .06, pz, vx, sobe * 1.1, vz, 1.3, .05 + .05 * r, verde); } this.sobra[c] = Math.max(0, this.sobra[c]); }
    }
    if (this.novo) { for (const k in this.a) this.a[k].needsUpdate = true; this.novo = false; }
  }
}
