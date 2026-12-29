'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { apagarTudo, gravar, ler, lerFotos } from './banco';
import { migrar, type Fotos } from './copia';
import { hojeISO } from './datas';
import { vazio, type Dados, type Escolha } from './tipos';

export type Janela =
  | { tipo: 'novo' | 'nova' | 'ajustes' } | { tipo: 'exame' | 'guia' | 'remarcar' | 'convite' | 'retirada' | 'mapa' | 'foto'; id: string; marcar?: boolean; daGuia?: boolean }
  | { tipo: 'retorno'; pacienteId: string; especialidade: string }
  /** Sem id cria uma consulta; com `remarcar`, cria outra a partir da indicada. */
  | { tipo: 'consulta'; id?: string; marcar?: boolean; remarcar?: boolean; retorno?: boolean; daEscolha?: boolean; pacienteId?: string; especialidade?: string };
interface Recado { texto: string; antes?: Dados }
interface Loja {
  pronto: boolean; escolha: Escolha | null; dados: Dados; fotos: Fotos; agora: Date; hoje: string; falha: string;
  recado: Recado | null; janela: Janela | null; abrir(j: Janela | null): void;
  mudar(fn: (d: Dados) => Dados, texto?: string): void; avisar(texto: string): void; desfazer(): void; fecharRecado(): void;
  escolher(e: Escolha): Promise<void>; verExemplo?: () => void; porFoto(guiaId: string, foto: string): void;
  restaurar(d: Dados, f: Fotos): void; lerRascunho<T>(): Promise<T | undefined>; gravarRascunho(v: unknown): void;
}
const Contexto = createContext<Loja | null>(null);
export function useLoja() { const l = useContext(Contexto); if (!l) throw new Error('Loja ausente'); return l; }
const FALHA = 'Não foi possível guardar os dados neste aparelho. Salve uma cópia em Ajustes antes de fechar.';

export function Provedor({ children, exemplo }: { children: ReactNode; exemplo?: Dados }) {
  const [pronto, setPronto] = useState(false), [escolha, setEscolha] = useState<Escolha | null>(null);
  const [dados, setDados] = useState<Dados>(vazio), [fotos, setFotos] = useState<Fotos>({});
  const [agora, setAgora] = useState(() => new Date()), [falha, setFalha] = useState('');
  const [recado, setRecado] = useState<Recado | null>(null), [janela, abrir] = useState<Janela | null>(null);
  // Referências com o valor mais recente, para gravar sem depender do ciclo de desenho
  const ref = useRef({ dados, fotos, escolha, janela, rascunho: undefined as unknown });
  ref.current.janela = janela;

  const salvar = useCallback((pares: [string, unknown][]) => {
    if (ref.current.escolha === null || ref.current.escolha === 'nao') return Promise.resolve();
    return gravar(pares).then(() => setFalha(''), () => setFalha(FALHA));
  }, []);
  const porDados = useCallback((d: Dados) => { ref.current.dados = d; setDados(d); }, []);
  const porFotos = useCallback((f: Fotos) => { ref.current.fotos = f; setFotos(f); }, []);
  /** Apaga fotos de guias excluídas quando já não dá para desfazer. */
  const limparFotos = useCallback(() => {
    const { dados: d, fotos: f } = ref.current, sobra = Object.keys(f).filter(id => !d.guias.some(g => g.id === id));
    if (!sobra.length) return;
    porFotos(Object.fromEntries(Object.entries(f).filter(([id]) => !sobra.includes(id))));
    void salvar(sobra.map(id => [`foto:${id}`, null]));
  }, [porFotos, salvar]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const e = await ler<Escolha>('escolha');
        if (!vivo) return;
        if (e === 'sem-foto' || e === 'com-foto') {
          const [d, f] = await Promise.all([ler<Dados>('dados'), lerFotos()]);
          if (!vivo) return;
          ref.current.escolha = e; setEscolha(e); if (d) porDados(migrar(d)); porFotos(f); limparFotos();
        }
      } catch { setFalha('Este navegador não permite guardar dados. O que você cadastrar some ao fechar a página.'); }
      if (vivo) setPronto(true);
    })();
    const relogio = setInterval(() => setAgora(new Date()), 30_000);
    const voltou = async () => {
      if (document.hidden) return;
      setAgora(new Date());
      // Outra aba pode ter mudado os dados
      if (!ref.current.janela && ref.current.escolha && ref.current.escolha !== 'nao') {
        try { const [d, f] = await Promise.all([ler<Dados>('dados'), lerFotos()]); if (d && !ref.current.janela) { porDados(migrar(d)); porFotos(f); } } catch { /* mantém o que está na tela */ }
      }
    };
    document.addEventListener('visibilitychange', voltou);
    return () => { vivo = false; clearInterval(relogio); document.removeEventListener('visibilitychange', voltou); };
  }, [limparFotos, porDados, porFotos]);

  useEffect(() => { if (!recado) return; const t = setTimeout(() => { setRecado(null); limparFotos(); }, 8000); return () => clearTimeout(t); }, [recado, limparFotos]);

  const valor = useMemo<Loja>(() => ({
    pronto, escolha, dados, fotos, agora, hoje: hojeISO(agora), falha, recado, janela, abrir,
    mudar(fn, texto) { const antes = ref.current.dados, d = fn(antes); porDados(d); void salvar([['dados', d]]); if (texto) setRecado({ texto, antes }); },
    avisar: texto => setRecado({ texto }),
    desfazer() { if (recado?.antes) { porDados(recado.antes); void salvar([['dados', recado.antes]]); } setRecado(null); },
    fecharRecado() { setRecado(null); limparFotos(); },
    async escolher(e) {
      ref.current.escolha = e; setEscolha(e);
      if (e !== 'com-foto') {
        // Sem permissão para guardar foto: remove as que existirem
        if (e === 'sem-foto') { porFotos({}); porDados({ ...ref.current.dados, guias: ref.current.dados.guias.map(g => ({ ...g, temFoto: false })) }); }
        try { await apagarTudo(); } catch { if (e !== 'nao') setFalha(FALHA); }
      }
      if (e === 'nao') return;
      const r = ref.current.rascunho as { foto?: string } | undefined;
      await salvar([['escolha', e], ['dados', ref.current.dados], ...Object.entries(ref.current.fotos).map(([id, f]): [string, unknown] => [`foto:${id}`, f]), ...(r ? [['rascunho', e === 'com-foto' ? r : { ...r, foto: '' }] as [string, unknown]] : [])]);
      navigator.storage?.persist?.().catch(() => {});
    },
    // Só na prévia: mostra dados fictícios sem gravar nada
    verExemplo: exemplo && (() => { ref.current.escolha = 'nao'; setEscolha('nao'); porDados(exemplo); }),
    porFoto(id, foto) { porFotos({ ...ref.current.fotos, [id]: foto }); void salvar([[`foto:${id}`, foto]]); },
    restaurar(d, f) {
      const guarda = ref.current.escolha !== 'sem-foto', velhas = Object.keys(ref.current.fotos), novas = guarda ? f : {};
      const final = guarda ? d : { ...d, guias: d.guias.map(g => ({ ...g, temFoto: false })) };
      porDados(final); porFotos(novas);
      void salvar([['dados', final], ...velhas.map((id): [string, unknown] => [`foto:${id}`, null]), ...Object.entries(novas).map(([id, x]): [string, unknown] => [`foto:${id}`, x])]);
      setRecado({ texto: 'Cópia restaurada.' });
    },
    async lerRascunho<T>() {
      if (ref.current.rascunho !== undefined) return (ref.current.rascunho ?? undefined) as T | undefined;
      if (ref.current.escolha === 'nao') return undefined;
      try { return await ler<T>('rascunho'); } catch { return undefined; }
    },
    gravarRascunho(v) {
      ref.current.rascunho = v;
      void salvar([['rascunho', v && ref.current.escolha !== 'com-foto' ? { ...(v as object), foto: '' } : v]]);
    },
  }), [exemplo, pronto, escolha, dados, fotos, agora, falha, recado, janela, limparFotos, porDados, porFotos, salvar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}
