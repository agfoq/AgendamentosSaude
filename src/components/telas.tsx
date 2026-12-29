'use client';
import { useState } from 'react';
import { br, dataOk, diaSemana, MESES, semana, somarDias, somarMeses, tempoDesde } from '@/lib/datas';
import { estadoConvite } from '@/lib/convite';
import { useLoja, type Janela } from '@/lib/loja';
import { alterar, avisos, buscar, concluido, contagem, eventos, fichas, foraDaValidade, proximos, selo, situacaoRetorno, statusAviso, ultimaConsulta, type AcaoAviso, type Aviso, type Evento, type Ficha, type TipoEvento } from '@/lib/regras';
import { normalizar, SITUACOES_CONSULTA, TIPOS_CONSULTA, type Situacao } from '@/lib/tipos';
import { Acoes, Botao, Campo, Icone } from './base';

const localTexto = (f: Ficha) => [f.local?.nome, f.local?.endereco].filter(Boolean).join(', ');
const editar = (f: Ficha, marcar = false): Janela => f.consulta ? { tipo: 'consulta', id: f.exame.id, marcar } : { tipo: 'exame', id: f.exame.id, marcar };
const Selo = ({ f }: { f: Ficha }) => { const s = selo(f); return <span className={`selo ${s.classe}`}>{s.texto}</span>; };
const CONVITE = { enviar: 'Enviar convite', atualizar: 'Atualizar convite', cancelar: 'Avisar cancelamento', ok: '' };

// ---- Avisos de hoje, no topo de todas as abas
const ROTULO: Record<AcaoAviso, string> = { marcar: 'Informar data', adiar: 'Lembrar depois', fiz: 'Fiz o exame', naoFui: 'Não fui', endereco: 'Preencher', completar: 'Completar guia', consulta: 'Marcar consulta', adiarRetorno: 'Lembrar depois' };
const PRINCIPAIS: AcaoAviso[] = ['marcar', 'fiz', 'endereco', 'completar', 'consulta'];
export function Avisos() {
  const l = useLoja(), lista = avisos(l.dados, l.hoje), [todos, setTodos] = useState(false);
  if (!lista.length) return null;
  const agir = (a: Aviso, acao: AcaoAviso) => {
    const id = a.exameId ?? '', f = fichas(l.dados).find(x => x.exame.id === id), c = f?.consulta;
    const noItem = (x: Parameters<typeof alterar>[2], t: string) => l.mudar(d => alterar(d, id, { silencio: '', ...x }), t);
    const volta = a.ate ? `Volto a avisar em ${br(a.ate)}.` : '';
    if (acao === 'marcar') l.abrir(editar(f!, true));
    if (acao === 'endereco') l.abrir(editar(f!));
    if (acao === 'completar') l.abrir({ tipo: 'guia', id: a.guiaId! });
    if (acao === 'adiar') noItem({ silencio: a.ate! }, volta);
    if (acao === 'fiz') { noItem({ situacao: 'realizado' }, c ? 'Consulta concluída.' : 'Exame feito. Falta retirar o resultado.'); if (c) l.abrir({ tipo: 'retorno', pacienteId: c.pacienteId, especialidade: c.especialidade }); }
    if (acao === 'naoFui') noItem({ situacao: 'marcar', data: '', hora: '' }, c ? 'A consulta voltou para A marcar.' : 'O exame voltou para A marcar.');
    if (acao === 'consulta') l.abrir({ tipo: 'consulta', retorno: true, pacienteId: a.retorno!.pacienteId, especialidade: a.retorno!.especialidade });
    if (acao === 'adiarRetorno') l.mudar(d => ({ ...d, retornos: d.retornos.map(r => r.pacienteId === a.retorno!.pacienteId && r.especialidade === a.retorno!.especialidade ? { ...r, silencio: a.ate! } : r) }), volta);
  };
  return <section className="avisos" aria-labelledby="t-avisos"><div className="titulo"><h2 id="t-avisos">Avisos de hoje <span className="numero">{lista.length}</span></h2>{lista.length > 2 && <Botao className="icone" aria-label={todos ? 'Mostrar menos avisos' : `Ver todos os ${lista.length} avisos`} aria-expanded={todos} onClick={() => setTodos(!todos)}><Icone d={todos ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'} /></Botao>}</div>
    <ul>{(todos ? lista : lista.slice(0, 2)).map(a => <li key={a.id} className={a.urgente ? 'urgente' : ''}>
      <div><strong>{a.titulo}</strong>{a.paciente && <span className="paciente">{a.paciente}</span>}<p>{a.urgente && <b>Atenção: </b>}{a.texto}</p></div>
      <Acoes>{a.acoes.map(x => <Botao key={x} icone={ROTULO[x] === 'Lembrar depois' ? 'relogio' : undefined} tipo={PRINCIPAIS.includes(x) ? 'principal' : ROTULO[x] === 'Lembrar depois' ? 'lembrete' : 'secundario'} onClick={() => agir(a, x)}>{x === 'fiz' && a.titulo.startsWith('Consulta:') ? 'Fui à consulta' : ROTULO[x]}</Botao>)}</Acoes></li>)}</ul>
  </section>;
}

// ---- Cartão do exame ou da consulta
function Cartao({ f, semLocal = false, aviso }: { f: Ficha; semLocal?: boolean; aviso?: ReturnType<typeof statusAviso> }) {
  const l = useLoja(), e = f.exame, c = contagem(e, l.agora), convite = estadoConvite(e, f.local, l.hoje);
  return <article className="cartao">
    <div className="titulo"><div><h3>{e.nome}</h3><span className="paciente">{f.paciente?.nome || 'Paciente não informado'}</span></div><Selo f={f} /></div>
    {c && <p className={`contagem ${c.perto ? 'perto' : ''}`}>{c.texto}</p>}
    {dataOk(e.data) && <p><strong>{semLocal ? e.hora || 'Sem hora' : `${diaSemana(e.data)}, ${br(e.data)}${e.hora ? ` às ${e.hora}` : ''}`}</strong></p>}
    {!semLocal && e.situacao === 'marcado' && <p>{localTexto(f) || 'Local não informado'}</p>}
    {e.preparo && <p>Preparo: {e.preparo}</p>}
    {f.consulta && <p className="dica">{[TIPOS_CONSULTA[f.consulta.tipo], f.consulta.medico].filter(Boolean).join(', ') || 'Tipo não informado'}</p>}
    {aviso && <p className={`status-aviso ${aviso.ativo ? 'ativo' : ''}`}><strong>Aviso:</strong> {aviso.texto}</p>}
    {f.guia && <p className="dica">{[f.guia.especialidade, f.guia.medico, f.guia.validade && `guia válida até ${br(f.guia.validade)}`].filter(Boolean).join(', ')}</p>}
    {e.situacao === 'marcado' && foraDaValidade(e.data, f.guia?.validade) && <p className="erro">A data marcada é depois da validade da guia.</p>}
    <Acoes>
      {f.guia && <Botao icone="guia" onClick={() => l.abrir({ tipo: 'guia', id: f.guia!.id })}>Guia</Botao>}
      {f.local?.lat !== undefined && !semLocal && <Botao icone="mapa" onClick={() => l.abrir({ tipo: 'mapa', id: e.id })}>Mapa</Botao>}
      {convite && convite !== 'ok' && <Botao icone="enviar" onClick={() => l.abrir({ tipo: 'convite', id: e.id })}>{CONVITE[convite]}</Botao>}
      {e.situacao === 'realizado' && !f.consulta ? <><Botao icone="editar" onClick={() => l.abrir(editar(f))}>Editar</Botao><Botao tipo="principal" onClick={() => l.abrir({ tipo: 'retirada', id: e.id })}>Retirei o resultado</Botao></>
        : e.situacao === 'marcar' ? <><Botao icone="editar" onClick={() => l.abrir(editar(f))}>Editar</Botao><Botao tipo="principal" onClick={() => l.abrir(editar(f, true))}>Informar data</Botao></>
          : <Botao tipo="principal" onClick={() => l.abrir(editar(f))}>Editar</Botao>}
    </Acoes>
  </article>;
}
const Vazio = ({ titulo, children }: { titulo: string; children: React.ReactNode }) => <div className="vazio"><h3>{titulo}</h3><p>{children}</p></div>;
const Busca = ({ valor, mudar, rotulo = 'Buscar por paciente, exame ou especialidade' }: { valor: string; mudar(v: string): void; rotulo?: string }) => <Campo rotulo={rotulo}>{id => <input id={id} type="search" value={valor} onChange={e => mudar(e.target.value)} autoComplete="off" />}</Campo>;

// ---- Aba Agenda
const FILTROS: [Situacao | '', string][] = [['', 'Todos'], ['marcar', 'A marcar'], ['marcado', 'Marcados'], ['realizado', 'Aguardando resultado']];
const TIPOS = [['', 'Exames e consultas'], ['exame', 'Só exames'], ['consulta', 'Só consultas']] as const;
export function AbaAgenda() {
  const l = useLoja(), [busca, setBusca] = useState(''), [filtro, setFiltro] = useState<Situacao | ''>(''), [tipo, setTipo] = useState<(typeof TIPOS)[number][0]>('');
  const abertos = fichas(l.dados).filter(f => !concluido(f));
  const lista = buscar(abertos, busca).filter(f => (!filtro || f.exame.situacao === filtro) && (!tipo || (tipo === 'consulta') === !!f.consulta)).sort((a, b) => (a.exame.data || '9999').localeCompare(b.exame.data || '9999') || a.exame.hora.localeCompare(b.exame.hora) || a.exame.nome.localeCompare(b.exame.nome, 'pt-BR'));
  return <><h2>Exames e consultas</h2>
    {abertos.length ? <><Busca valor={busca} mudar={setBusca} />
      <Campo rotulo="Mostrar">{id => <select id={id} value={tipo} onChange={e => setTipo(e.target.value as typeof tipo)}>{TIPOS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}</Campo>
      <div className="filtros situacoes" role="group" aria-label="Filtrar por situação">{FILTROS.map(([k, t]) => <button type="button" key={k} className={k || 'todos'} aria-pressed={k === filtro} onClick={() => setFiltro(k)}>{t}</button>)}</div>
      <div className="grade">{lista.map(f => <Cartao key={f.exame.id} f={f} />)}</div>{!lista.length && <Vazio titulo="Nada encontrado">Tente outro nome ou outro filtro.</Vazio>}</>
      : <Vazio titulo="Nenhum agendamento em aberto">Toque em Novo para adicionar uma guia de exames ou uma consulta. O que faltar marcar aparece no topo do app.</Vazio>}</>;
}

// ---- Aba Calendário
const LEGENDA: [TipoEvento, string, string][] = [['marcado', 'E ou C', 'Exame ou consulta marcada'], ['atrasado', 'E ou C', 'A data passou, falta confirmar'], ['realizado', 'E', 'Aguardando resultado'], ['retirado', 'E ou C', 'Concluído'], ['cancelado', 'E ou C', 'Cancelado'], ['vencimento', 'G', 'Guia vence, falta marcar'], ['volta', 'R', 'Limite para o retorno']];
export function AbaCalendario() {
  const l = useLoja(), [dia, setDia] = useState(l.hoje), [mes, setMes] = useState(l.hoje.slice(0, 8) + '01');
  const todos = eventos(l.dados, l.hoje), ativos = avisos(l.dados, l.hoje), porDia = new Map<string, Evento[]>();
  for (const e of todos) porDia.set(e.data, [...(porDia.get(e.data) ?? []), e]);
  const inicio = semana(mes)[0], fim = semana(somarDias(somarMeses(mes, 1), -1))[1], dias: string[] = [];
  for (let d = inicio; d <= fim; d = somarDias(d, 1)) dias.push(d);
  const semData = fichas(l.dados).filter(f => f.exame.situacao === 'marcar').length, doDia = porDia.get(dia) ?? [];
  const irPara = (m: string) => { setMes(m); setDia(m.slice(0, 7) === l.hoje.slice(0, 7) ? l.hoje : m); };
  return <><div className="titulo"><h2>Calendário</h2>{(dia !== l.hoje || mes.slice(0, 7) !== l.hoje.slice(0, 7)) && <Botao onClick={() => irPara(l.hoje.slice(0, 8) + '01')}>Ir para hoje</Botao>}</div>
    <div className="calendario agenda">
      <div className="mes"><Botao aria-label="Mês anterior" onClick={() => irPara(somarMeses(mes, -1))}>‹</Botao><strong aria-live="polite">{MESES[Number(mes.slice(5, 7)) - 1]} de {mes.slice(0, 4)}</strong><Botao aria-label="Próximo mês" onClick={() => irPara(somarMeses(mes, 1))}>›</Botao></div>
      <div className="dias">{['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map(d => <span key={d} aria-hidden>{d}</span>)}
        {dias.map(d => { const ev = porDia.get(d) ?? []; return <button type="button" key={d} aria-label={[br(d), ...ev.map(e => `${e.titulo}${e.paciente && `, ${e.paciente}`}`)].join('; ')} aria-pressed={d === dia} aria-current={d === l.hoje ? 'date' : undefined} className={`${d.slice(0, 7) !== mes.slice(0, 7) ? 'fora' : ''} ${d === l.hoje ? 'hoje' : ''}`} onClick={() => setDia(d)}>
          {Number(d.slice(8))}<span className="marcas">{ev.slice(0, ev.length > 2 ? 1 : 2).map((e, i) => <i key={i} className={e.tipo}>{e.letra}</i>)}{ev.length > 2 && <i className="todos">+{ev.length - 1}</i>}</span></button>; })}</div>
    </div>
    <details className="legenda"><summary>O que significam as letras e cores</summary><ul>{LEGENDA.map(([k, letra, t]) => <li key={k}><i className={k}>{letra}</i>{t}</li>)}</ul></details>
    {!!semData && <p className="dica">{semData === 1 ? '1 agendamento ainda está sem data' : `${semData} agendamentos ainda estão sem data`} e não aparece{semData > 1 && 'm'} no calendário.</p>}
    <section className="dia"><h3>{diaSemana(dia)}, {br(dia)}{dia === l.hoje && ' (hoje)'}</h3>
      {doDia.length ? <div className="grade">{doDia.map((e, i) => e.ficha ? <Cartao key={e.ficha.exame.id} f={e.ficha} aviso={statusAviso(e.ficha, ativos, l.hoje)} />
        : <article key={i} className="cartao"><h3>{e.titulo}</h3><span className="paciente">{e.paciente || 'Paciente não informado'}</span><p className="dica">{e.guiaId ? 'Último dia de validade da guia.' : 'Último dia do prazo de retorno.'}</p>
          <Acoes>{e.guiaId ? <Botao onClick={() => l.abrir({ tipo: 'guia', id: e.guiaId! })}>Ver guia</Botao> : <Botao tipo="principal" onClick={() => l.abrir({ tipo: 'consulta', retorno: true, pacienteId: e.retorno!.pacienteId, especialidade: e.retorno!.especialidade })}>Marcar consulta</Botao>}</Acoes></article>)}</div>
        : <p>Nada neste dia.</p>}</section></>;
}

// ---- Aba Próximos
export function AbaProximos() {
  const l = useLoja(), [busca, setBusca] = useState(''), temNaSemana = proximos(l.dados, l.hoje).length > 0, dias = proximos(l.dados, l.hoje, busca), [seg, dom] = semana(l.hoje);
  return <><h2>Próximos agendamentos</h2><p className="dica">Semana de {br(seg)} a {br(dom)}</p>
    {temNaSemana && <Busca valor={busca} mudar={setBusca} />}
    {dias.map(d => <section key={d.data} className="dia"><h3>{diaSemana(d.data)}, {br(d.data)}{d.data === l.hoje && ' (hoje)'}</h3>
      {d.locais.map(x => <div key={x.chave} className="local"><div className="titulo"><div><h4>{x.local?.nome || x.local?.endereco || 'Local não informado'}</h4>{x.local?.nome && <p>{x.local.endereco || 'Endereço não informado'}</p>}</div>
        {x.local?.lat !== undefined && <Botao onClick={() => l.abrir({ tipo: 'mapa', id: x.itens[0]!.exame.id })}>Mapa</Botao>}</div>
        <div className="grade">{x.itens.map(f => <Cartao key={f.exame.id} f={f} semLocal />)}</div></div>)}</section>)}
    {temNaSemana && !dias.length && <Vazio titulo="Nada encontrado">Nada desta semana combina com a busca.</Vazio>}
    {!temNaSemana && <Vazio titulo="Nada marcado nesta semana">Os exames e consultas marcados de segunda a domingo aparecem aqui, separados por dia e local.</Vazio>}</>;
}

// ---- Aba Especialidades
export function AbaEspecialidades() {
  const l = useLoja(), [busca, setBusca] = useState(''), d = l.dados, todas = fichas(d), grupos = new Map<string, { nome: string; pacientes: Set<string> }>();
  for (const x of [...d.guias, ...d.consultas]) if (x.especialidade && d.pacientes.some(p => p.id === x.pacienteId)) {
    const k = normalizar(x.especialidade), g = grupos.get(k) ?? { nome: x.especialidade, pacientes: new Set<string>() }; g.pacientes.add(x.pacienteId); grupos.set(k, g);
  }
  // Procura na especialidade, no paciente, no médico e nos exames daquele cartão
  const palavras = normalizar(busca).split(' ').filter(Boolean);
  const combina = (k: string, p: { id: string; nome: string }) => {
    const texto = normalizar([k, p.nome, ...todas.filter(f => f.guia?.pacienteId === p.id && normalizar(f.guia.especialidade) === k).flatMap(f => [f.exame.nome, f.guia!.medico]), ...d.consultas.filter(c => c.pacienteId === p.id && normalizar(c.especialidade) === k).map(c => c.medico)].join(' '));
    return palavras.every(x => texto.includes(x));
  };
  const visiveis = [...grupos].map(([k, g]) => ({ k, g, pacientes: d.pacientes.filter(p => g.pacientes.has(p.id) && combina(k, p)) })).filter(x => x.pacientes.length).sort((a, b) => a.g.nome.localeCompare(b.g.nome, 'pt-BR'));
  return <><div className="titulo"><h2>Especialidades</h2><Botao onClick={() => l.abrir({ tipo: 'consulta' })}>Nova consulta</Botao></div>
    {!!grupos.size && <Busca valor={busca} mudar={setBusca} rotulo="Buscar especialidade, paciente, médico ou exame" />}
    {visiveis.map(({ k, g, pacientes }) => <section key={k} className="dia"><h3>{g.nome}</h3><div className="grade">
      {pacientes.map(p => {
        const feitos = todas.filter(f => f.guia?.pacienteId === p.id && normalizar(f.guia.especialidade) === k && ['realizado', 'retirado'].includes(f.exame.situacao)).sort((a, b) => b.exame.data.localeCompare(a.exame.data));
        const consultas = d.consultas.filter(c => c.pacienteId === p.id && normalizar(c.especialidade) === k).sort((a, b) => b.data.localeCompare(a.data));
        const ultima = ultimaConsulta(d, p.id, k), r = d.retornos.find(x => x.pacienteId === p.id && normalizar(x.especialidade) === k), s = r && situacaoRetorno(d, r), j = { pacienteId: p.id, especialidade: g.nome };
        return <article key={p.id} className="cartao"><span className="paciente">{p.nome}</span>
          <h4>Última consulta</h4><p>{ultima ? <>{br(ultima)}. <strong>{ultima === l.hoje ? 'Foi hoje.' : `Sem ir ao médico ${tempoDesde(ultima, l.hoje)}.`}</strong></> : 'Nenhuma consulta realizada ainda.'}</p>
          <h4>Retorno</h4><p>{!r ? 'Prazo não informado.' : `${r.quantidade} ${r.unidade === 'dias' ? (r.quantidade === 1 ? 'dia' : 'dias') : (r.quantidade === 1 ? 'mês' : 'meses')} após a última consulta. `}{r && (!s ? 'A contagem começa quando uma consulta for realizada.' : s.aberta ? (s.aberta.data ? `Consulta marcada para ${br(s.aberta.data)}.` : 'Há uma consulta a marcar.') : <strong>Voltar até {br(s.vence)}.</strong>)}</p>
          <h4>Exames feitos</h4>{feitos.length ? <ul>{feitos.map(f => <li key={f.exame.id}>{f.exame.nome}{f.exame.data && `, ${br(f.exame.data)}`}{f.exame.situacao === 'realizado' && ' (aguardando resultado)'}</li>)}</ul> : <p>Nenhum ainda.</p>}
          <h4>Consultas</h4>{consultas.length ? <ul className="consultas">{consultas.map(c => <li key={c.id}><span>{c.data ? br(c.data) : 'Sem data'}{c.tipo && `, ${TIPOS_CONSULTA[c.tipo].toLowerCase()}`}{c.medico && `, ${c.medico}`} ({SITUACOES_CONSULTA[c.situacao]?.toLowerCase()})</span><Botao aria-label={`Editar consulta ${c.data ? `de ${br(c.data)}` : 'sem data'}`} onClick={() => l.abrir({ tipo: 'consulta', id: c.id })}>Editar</Botao></li>)}</ul> : <p>Nenhuma registrada.</p>}
          <Acoes><Botao icone="relogio" onClick={() => l.abrir({ tipo: 'retorno', ...j })}>{r ? 'Mudar retorno' : 'Informar retorno'}</Botao><Botao tipo="principal" onClick={() => l.abrir({ tipo: 'consulta', ...j })}>Nova consulta</Botao></Acoes></article>;
      })}</div></section>)}
    {!!grupos.size && !visiveis.length && <Vazio titulo="Nada encontrado">Tente outro nome.</Vazio>}
    {!grupos.size && <Vazio titulo="Nenhuma especialidade ainda">Elas aparecem quando você salva uma guia ou cadastra uma consulta.</Vazio>}</>;
}

// ---- Aba Concluídos
export function AbaConcluidos() {
  const l = useLoja(), [busca, setBusca] = useState('');
  const fim = fichas(l.dados).filter(concluido), lista = buscar(fim, busca).sort((a, b) => (b.exame.retiradoEm || b.exame.data).localeCompare(a.exame.retiradoEm || a.exame.data));
  return <><h2>Concluídos</h2>{fim.length ? <><Busca valor={busca} mudar={setBusca} /><div className="grade">{lista.map(f => {
    const e = f.exame, g = f.guia, convite = estadoConvite(e, f.local, l.hoje);
    const c = f.consulta, info: [string, string | undefined][] = c ? [['Data', e.data && `${br(e.data)}${e.hora ? ` às ${e.hora}` : ''}`], ['Tipo', TIPOS_CONSULTA[c.tipo]], ['Especialidade', c.especialidade], ['Médico(a)', c.medico], ['Clínica', f.local?.nome], ['Endereço', f.local?.endereco], ['Telefone', f.local?.telefone]] : [['Data', e.data && `${br(e.data)}${e.hora ? ` às ${e.hora}` : ''}`], ['Resultado retirado', e.retiradoEm && br(e.retiradoEm)], ['Especialidade', g?.especialidade], ['Médico(a)', g?.medico], ['Laboratório', f.local?.nome], ['Endereço', f.local?.endereco], ['Telefone', f.local?.telefone], ['Preparo', e.preparo], ['Validade da guia', g?.validade && br(g.validade)]];
    return <article key={e.id} className="cartao"><div className="titulo"><div><h3>{e.nome}</h3><span className="paciente">{f.paciente?.nome || 'Paciente não informado'}</span></div><Selo f={f} /></div>
      <dl>{info.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || 'Não informado'}</dd></div>)}</dl>
      <Acoes>{g?.temFoto && l.fotos[g.id] && <Botao icone="foto" onClick={() => l.abrir({ tipo: 'foto', id: g.id })}>Ver foto</Botao>}{f.local?.lat !== undefined && <Botao icone="mapa" onClick={() => l.abrir({ tipo: 'mapa', id: e.id })}>Mapa</Botao>}{convite === 'cancelar' && <Botao icone="enviar" onClick={() => l.abrir({ tipo: 'convite', id: e.id })}>{CONVITE.cancelar}</Botao>}
        <Botao icone="editar" onClick={() => l.abrir(editar(f))}>Editar</Botao><Botao tipo="principal" onClick={() => l.abrir(c ? { tipo: 'consulta', id: e.id, remarcar: true } : { tipo: 'remarcar', id: e.id })}>Remarcar</Botao></Acoes></article>;
  })}</div>{!lista.length && <Vazio titulo="Nada encontrado">Tente outro nome.</Vazio>}</> : <Vazio titulo="Nada concluído ainda">Um exame entra aqui quando você retira o resultado. Uma consulta, quando é realizada. Os cancelados também aparecem aqui.</Vazio>}</>;
}
