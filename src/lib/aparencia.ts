// Tema e tamanho da letra. São preferências de tela, sem dados pessoais.
export type Tema = 'auto' | 'light' | 'dark';
export type Fonte = 'pequeno' | 'padrao' | 'grande' | 'extra';
export const TEMAS: [Tema, string][] = [['auto', 'Do aparelho'], ['light', 'Claro'], ['dark', 'Escuro']];
export const FONTES: [Fonte, string][] = [['pequeno', 'Pequeno'], ['padrao', 'Padrão'], ['grande', 'Grande'], ['extra', 'Extra grande']];

// A memória mantém a escolha quando o navegador bloqueia o localStorage
const memoria: Record<string, string> = {};
const ler = (k: string) => { if (k in memoria) return memoria[k]; try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { memoria[k] = v; try { localStorage.setItem(k, v); } catch { /* vale até fechar */ } };
export const temaAtual = (): Tema => { const t = ler('tema'); return t === 'light' || t === 'dark' ? t : 'auto'; };
export const fonteAtual = (): Fonte => { const f = ler('fonte'); return FONTES.find(([k]) => k === f)?.[0] ?? 'padrao'; };

/** Usa atributos próprios: data-theme pertence à página que hospeda a prévia e só vale no modo automático. */
export function aplicarAparencia() {
  const r = document.documentElement, t = temaAtual(), host = r.dataset.theme;
  const tema = t !== 'auto' ? t : host === 'light' || host === 'dark' ? host : matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  if (r.dataset.tema !== tema) r.dataset.tema = tema;
  r.dataset.fonte = fonteAtual();
}
export const mudarTema = (t: Tema) => { guardar('tema', t); aplicarAparencia(); };
export const mudarFonte = (f: Fonte) => { guardar('fonte', f); aplicarAparencia(); };
export function acompanharAparencia() {
  aplicarAparencia();
  const m = matchMedia('(prefers-color-scheme: dark)'), o = new MutationObserver(aplicarAparencia);
  m.addEventListener('change', aplicarAparencia); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => { m.removeEventListener('change', aplicarAparencia); o.disconnect(); };
}
/** Roda antes do primeiro desenho, para a tela não piscar. */
export const SCRIPT_INICIAL = `(function(){var r=document.documentElement,g=function(k){try{return localStorage.getItem(k)}catch(e){}},t=g('tema');r.dataset.tema=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';r.dataset.fonte=g('fonte')||'padrao'})()`;
