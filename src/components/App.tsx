'use client';
import { useEffect, useState } from 'react';
import { acompanharAparencia } from '@/lib/aparencia';
import { br, diaSemana } from '@/lib/datas';
import { Provedor, useLoja } from '@/lib/loja';
import type { Dados, Escolha } from '@/lib/tipos';
import { Ajustes, OpcoesSalvar } from './ajustes';
import { Acoes, Botao, Modal } from './base';
import { ConsultaJanela, ConviteJanela, EditarExame, EditarGuia, FotoJanela, MapaJanela, NovaGuia, Novo, Remarcar, Retirada, RetornoJanela } from './janelas';
import { AbaAgenda, AbaCalendario, AbaConcluidos, AbaEspecialidades, AbaProximos, Avisos } from './telas';

const LOGO = `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/logo.webp`;
const ABAS = [['agenda', 'Agenda', 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5'], ['proximos', 'Próximos', 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M9 15l2 2 4-4'], ['calendario', 'Calendário', 'M4 6h16v15H4zM4 10h16M8 3v5M16 3v5M8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01'], ['especialidades', 'Especialidades', 'M6 3v6a4 4 0 0 0 8 0V3M10 13v3a5 5 0 0 0 9 1v-3M19 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4'], ['concluidos', 'Concluídos', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M8 12l3 3 5-6']] as const;

function Pergunta() {
  const l = useLoja(), [v, setV] = useState<Escolha>('sem-foto');
  // Fechar no X é não autorizar: o app abre sem gravar e pergunta de novo na próxima vez
  return <Modal titulo="Quer guardar os dados neste aparelho?" semVoltar flutuante aoFechar={() => l.escolher('nao')} acoes={<>{l.verExemplo && <Botao onClick={l.verExemplo}>Ver com exemplos</Botao>}<Botao tipo="principal" onClick={() => l.escolher(v)}>Continuar</Botao></>}>
    <img src={LOGO} alt="Brasão da família" width={720} height={779} className="brasao" />
    <p>Guias médicas têm dados sensíveis. Você decide o que o app pode guardar. Nada é enviado para um servidor nosso, e dá para mudar depois em Ajustes.</p>
    {l.falha && <p className="erro">{l.falha}</p>}<OpcoesSalvar valor={v} mudar={setV} /><p className="dica">Se fechar no X, o app abre sem salvar nada.</p></Modal>;
}
function Janelas() {
  const { janela: j } = useLoja(); if (!j) return null;
  switch (j.tipo) {
    case 'novo': return <Novo />;
    case 'nova': return <NovaGuia />;
    case 'exame': return <EditarExame key={j.id} id={j.id} marcar={j.marcar} />;
    case 'guia': return <EditarGuia key={j.id} id={j.id} />;
    case 'remarcar': return <Remarcar key={j.id} id={j.id} />;
    case 'convite': return <ConviteJanela key={j.id} id={j.id} />;
    case 'retirada': return <Retirada key={j.id} id={j.id} />;
    case 'mapa': return <MapaJanela id={j.id} />;
    case 'foto': return <FotoJanela id={j.id} daGuia={j.daGuia} />;
    case 'consulta': return <ConsultaJanela key={`${j.id}${j.remarcar}`} {...j} />;
    case 'retorno': return <RetornoJanela pacienteId={j.pacienteId} especialidade={j.especialidade} />;
    case 'ajustes': return <Ajustes />;
  }
}
function Tela() {
  const l = useLoja(), [aba, setAba] = useState<(typeof ABAS)[number][0]>('agenda');
  useEffect(acompanharAparencia, []);
  if (!l.pronto) return <main className="entrada"><p role="status">Abrindo…</p></main>;
  return <>
    <header><div className="miolo"><img src={LOGO} alt="Brasão da família" width={720} height={779} /><div className="nome-app"><h1>Agendamentos de Saúde</h1><p>Hoje: {diaSemana(l.hoje)}, {br(l.hoje)}</p></div><Acoes><Botao aria-label="Ajustes" onClick={() => l.abrir({ tipo: 'ajustes' })}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg><span className="so-largo">Ajustes</span></Botao><Botao tipo="principal" onClick={() => l.abrir({ tipo: 'novo' })}>Novo</Botao></Acoes></div></header>
    <nav aria-label="Seções"><div className="miolo">{ABAS.map(([k, t, p]) => <button type="button" key={k} aria-current={aba === k ? 'page' : undefined} onClick={() => { setAba(k); scrollTo(0, 0); }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={p} /></svg>{t}</button>)}</div></nav>
    <main className="miolo">{l.falha && <p className="alerta erro" role="alert">{l.falha}</p>}{l.escolha === 'nao' && <p className="dica">Modo sem armazenamento: tudo some ao fechar o app.</p>}
      <Avisos />{aba === 'agenda' && <AbaAgenda />}{aba === 'proximos' && <AbaProximos />}{aba === 'calendario' && <AbaCalendario />}{aba === 'especialidades' && <AbaEspecialidades />}{aba === 'concluidos' && <AbaConcluidos />}</main>
    {l.escolha ? <Janelas /> : <Pergunta />}
    {l.recado && <div className="recado" role="status"><span>{l.recado.texto}</span>{l.recado.antes ? <Botao onClick={l.desfazer}>Desfazer</Botao> : <Botao onClick={l.fecharRecado}>Ok</Botao>}</div>}
  </>;
}
export const App = ({ exemplo }: { exemplo?: Dados }) => <Provedor exemplo={exemplo}><Tela /></Provedor>;
