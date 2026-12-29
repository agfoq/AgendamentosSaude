'use client';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { br, dataOk, deBr, hojeISO, MESES, somarDias, somarMeses, semana } from '@/lib/datas';

type Tipo = 'principal' | 'secundario' | 'perigo' | 'lembrete';
const ICONES = {
  guia: 'M7 3h7l5 5v13H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v5h5M9 13h6M9 17h6',
  enviar: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  editar: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4',
  mapa: 'M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  foto: 'M4 7h4l2-3h4l2 3h4v13H4zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  relogio: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 3',
};
/** O ícone só aparece quando a linha de ações não tem espaço para os textos. */
export function Botao({ tipo = 'secundario', className = '', icone, children, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { tipo?: Tipo; icone?: keyof typeof ICONES }) {
  return <button type="button" title={icone && typeof children === 'string' ? children : undefined} {...p} className={`botao ${tipo} ${icone ? 'com-icone' : ''} ${className}`}>{icone ? <><Icone d={ICONES[icone]} /><span className="rotulo">{children}</span></> : children}</button>;
}
/** Ações em uma linha, à direita, com a principal por último. Sem espaço: ícones, depois texto em duas linhas e, só em último caso, quebra. */
export function Acoes({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const ajustar = () => {
    const e = ref.current; if (!e?.clientWidth) return;
    const cabe = () => { const f = [...e.children] as HTMLElement[]; return f.reduce((s, x) => s + x.getBoundingClientRect().width, (f.length - 1) * parseFloat(getComputedStyle(e).columnGap)) <= e.getBoundingClientRect().width + 1; };
    for (const modo of ['', 'compacta', 'compacta apertada', 'compacta apertada quebra']) { e.className = `acoes ${modo}`; if (cabe()) return; }
  };
  useLayoutEffect(ajustar);
  useEffect(() => { const o = new ResizeObserver(ajustar); o.observe(ref.current!);
    // Dentro de uma modal, só há medida depois que ela abre, no fim deste ciclo
    queueMicrotask(ajustar); return () => o.disconnect(); }, []);
  return <div ref={ref} className="acoes">{children}</div>;
}

export function Campo({ rotulo, dica, children }: { rotulo: string; dica?: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="campo"><label htmlFor={id}>{rotulo}</label>{children(id)}{dica && <p className="dica">{dica}</p>}</div>;
}
export function Texto({ rotulo, valor, mudar, dica, ...p }: { rotulo: string; valor: string; mudar(v: string): void; dica?: string; type?: string; list?: string; inputMode?: 'email' | 'tel' | 'numeric'; autoComplete?: string; maxLength?: number }) {
  return <Campo rotulo={rotulo} dica={dica}>{id => <input id={id} value={valor} onChange={e => mudar(e.target.value)} autoComplete="off" maxLength={200} {...p} />}</Campo>;
}

export const Icone = ({ d }: { d: string }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
/** O X fecha tudo. O chevron volta um passo (aoVoltar) e, sem passo anterior, também fecha. */
export function Modal({ titulo, aoFechar, aoVoltar = aoFechar, semVoltar = false, flutuante = false, children, acoes, sujo = false, erro }: { titulo: string; aoFechar(): void; aoVoltar?(): void; semVoltar?: boolean; flutuante?: boolean; children: ReactNode; acoes?: ReactNode; sujo?: boolean; erro?: string }) {
  const ref = useRef<HTMLDialogElement>(null), id = useId(), [confirmar, setConfirmar] = useState<(() => void) | null>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); return () => d?.close(); }, []);
  const sair = (fn: () => void) => sujo ? setConfirmar(() => fn) : fn();
  return <dialog ref={ref} className={flutuante ? 'flutuante' : undefined} aria-labelledby={id} onCancel={e => { if (e.target !== ref.current) return; e.preventDefault(); sair(aoVoltar); }}>
    <div className="topo-modal">{!semVoltar && <Botao className="icone" aria-label="Voltar" onClick={() => sair(aoVoltar)}><Icone d="M15 5l-7 7 7 7" /></Botao>}<h2 id={id}>{titulo}</h2><Botao className="icone" aria-label="Fechar" onClick={() => sair(aoFechar)}><Icone d="M6 6l12 12M18 6L6 18" /></Botao></div>
    <div className="corpo-modal">{children}</div>
    {confirmar ? <div className="pe-modal" role="alert"><p>Há alterações não salvas. Sair mesmo assim?</p><Acoes><Botao tipo="perigo" onClick={confirmar}>Sair sem salvar</Botao><Botao tipo="principal" onClick={() => setConfirmar(null)}>Continuar</Botao></Acoes></div>
      : (acoes || erro) && <div className="pe-modal">{erro && <p className="erro" role="alert">{erro}</p>}{acoes && <Acoes>{acoes}</Acoes>}</div>}
  </dialog>;
}

/** Data digitada em dd/mm/aaaa ou escolhida no calendário. Texto incompleto sai como "invalida". */
export function CampoData({ rotulo, valor, mudar, dica }: { rotulo: string; valor: string; mudar(v: string): void; dica?: string }) {
  const [texto, setTexto] = useState(dataOk(valor) ? br(valor) : ''), [aberto, setAberto] = useState(false);
  const [mes, setMes] = useState(''), hoje = hojeISO();
  useEffect(() => { if (dataOk(valor)) setTexto(br(valor)); else if (!valor) setTexto(''); }, [valor]);
  const digitar = (v: string) => {
    const n = v.replace(/\D/g, '').slice(0, 8), t = [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean).join('/');
    setTexto(t); mudar(t ? deBr(t) || 'invalida' : '');
  };
  const alternar = () => { setMes((dataOk(valor) ? valor : hoje).slice(0, 8) + '01'); setAberto(!aberto); };
  const inicio = mes && semana(mes)[0], ruim = valor === 'invalida' && texto.length === 10;
  return <Campo rotulo={rotulo} dica={dica}>{id => <>
    <div className="linha-data"><input id={id} value={texto} onChange={e => digitar(e.target.value)} inputMode="numeric" placeholder="dd/mm/aaaa" autoComplete="off" aria-invalid={ruim} />
      <Botao aria-label={`Abrir calendário: ${rotulo}`} aria-expanded={aberto} onClick={alternar}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 2v6M16 2v6" /></svg></Botao></div>
    {ruim && <p className="erro">Esta data não existe.</p>}
    {aberto && inicio && <div className="calendario">
      <div className="mes"><Botao aria-label="Mês anterior" onClick={() => setMes(somarMeses(mes, -1))}>‹</Botao><strong aria-live="polite">{MESES[Number(mes.slice(5, 7)) - 1]} de {mes.slice(0, 4)}</strong><Botao aria-label="Próximo mês" onClick={() => setMes(somarMeses(mes, 1))}>›</Botao></div>
      <div className="dias">{['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((d, i) => <span key={i} aria-hidden>{d}</span>)}
        {Array.from({ length: 42 }, (_, i) => somarDias(inicio, i)).map(d => <button type="button" key={d} aria-label={br(d)} aria-pressed={d === valor} className={`${d.slice(0, 7) !== mes.slice(0, 7) ? 'fora' : ''} ${d === hoje ? 'hoje' : ''}`} onClick={() => { mudar(d); setTexto(br(d)); setAberto(false); }}>{Number(d.slice(8))}</button>)}</div>
    </div>}
  </>}</Campo>;
}
export const CampoHora = ({ valor, mudar, rotulo = 'Hora' }: { rotulo?: string; valor: string; mudar(v: string): void }) => <Campo rotulo={rotulo}>{id => <input id={id} type="time" value={valor} onChange={e => mudar(e.target.value)} />}</Campo>;
