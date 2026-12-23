import * as THREE from 'three';
/** Texturas e malhas preparadas por ferramentas/preparar.mjs e texturas.py. Originais: Poly Haven, CC0. */
interface Malha { p: number[]; n: number[]; u: number[]; i: number[] }
const nomes = ['laterita', 'barro', 'grama', 'folhas', 'casca', 'tabua', 'pedra', 'raizes', 'galho_seco', 'galhos', 'plantas'] as const;
export type Nome = typeof nomes[number];
export interface Arte { compactada: THREE.Texture; serrapilheira: THREE.Texture; cor: Record<Nome, THREE.Texture>; normal: Record<Nome, THREE.Texture>; alfa: { galhos: THREE.Texture; plantas: THREE.Texture }; malhas: Record<string, THREE.BufferGeometry> }
export async function carregarArte(progresso: (f: number) => void): Promise<Arte> {
  const L = new THREE.TextureLoader(), base = `${import.meta.env.BASE_URL}arte/`; let feitos = 0; const total = nomes.length * 2 + 5, um = <T,>(p: Promise<T>) => p.then(v => { progresso(++feitos / total); return v; });
  const tex = async (n: string, cor: boolean, rep: boolean) => { const t = await um(L.loadAsync(`${base}${n}.webp`)); if (cor) t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
  const cor = {} as Arte['cor'], normal = {} as Arte['normal'];
  const [compactada, serrapilheira, ag, ap, mj] = await Promise.all([tex('compactada', true, true), tex('serrapilheira', true, true), tex('galhos_alfa', false, false), tex('plantas_alfa', false, false), um(fetch(`${base}malhas.json`).then(r => r.json() as Promise<Record<string, Malha>>)), ...nomes.map(async n => { const rep = n !== 'galhos' && n !== 'plantas'; [cor[n], normal[n]] = await Promise.all([tex(`${n}_cor`, true, rep), tex(`${n}_normal`, false, rep)]); })]);
  compactada.wrapS = compactada.wrapT = serrapilheira.wrapS = serrapilheira.wrapT = THREE.MirroredRepeatWrapping;
  // malhas vindas de glTF usam a origem da imagem em cima
  for (const n of ['pedra', 'raizes', 'galho_seco'] as const) { cor[n].flipY = normal[n].flipY = false; }
  const malhas: Arte['malhas'] = {}; for (const [k, m] of Object.entries(mj)) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(m.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(m.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(m.u, 2)); g.setIndex(m.i); malhas[k] = g; }
  return { compactada, serrapilheira, cor, normal, alfa: { galhos: ag, plantas: ap }, malhas };
}
