import { br, dataOk, difDias, hojeISO, horaOk, instante, semana, somarDias, somarMeses } from './datas.ts';
import { normalizar, SITUACOES, SITUACOES_CONSULTA, type Agendado, type Consulta, type Dados, type Exame, type Guia, type Local, type Paciente, type Retorno, type Situacao } from './tipos.ts';

/** Exame ou consulta com os cadastros ligados. Na consulta, `exame` é uma visão dela no mesmo formato. */
export interface Ficha { exame: Exame; consulta?: Consulta; guia?: Guia; paciente?: Paciente; local?: Local }
export function fichas(d: Dados): Ficha[] {
  const por = <T extends { id: string }>(l: T[]) => new Map(l.map(x => [x.id, x]));
  const g = por(d.guias), p = por(d.pacientes), l = por(d.locais);
  return [
    ...d.exames.map((exame): Ficha => { const guia = g.get(exame.guiaId); return { exame, guia, paciente: guia && p.get(guia.pacienteId), local: l.get(exame.localId) }; }),
    ...d.consultas.map((c): Ficha => ({ consulta: c, paciente: p.get(c.pacienteId), local: l.get(c.localId),
      exame: { id: c.id, situacao: c.situacao, data: c.data, hora: c.hora, localId: c.localId, silencio: c.silencio, ...(c.convite && { convite: c.convite }), guiaId: '', nome: `Consulta: ${c.especialidade || 'especialidade não informada'}`, preparo: '', retiradoEm: '' } })),
  ];
}
/** Altera os campos comuns de um exame ou de uma consulta. */
export const alterar = (d: Dados, id: string, x: Partial<Omit<Agendado, 'id'>>): Dados => ({ ...d, exames: d.exames.map(e => e.id === id ? { ...e, ...x } : e), consultas: d.consultas.map(c => c.id === id ? { ...c, ...x } : c) });
export const concluido = (f: Ficha) => f.exame.situacao === 'cancelado' || f.exame.situacao === (f.consulta ? 'realizado' : 'retirado');
/** Texto e cor da situação. Consulta realizada usa a cor de concluído. */
export const selo = (f: Ficha): { texto: string; classe: Situacao } => ({ texto: (f.consulta && SITUACOES_CONSULTA[f.exame.situacao]) || SITUACOES[f.exame.situacao], classe: f.consulta && f.exame.situacao === 'realizado' ? 'retirado' : f.exame.situacao });

export type AcaoAviso = 'marcar' | 'adiar' | 'fiz' | 'naoFui' | 'endereco' | 'completar' | 'consulta' | 'adiarRetorno';
export interface Aviso {
  id: string; ordem: number; urgente: boolean; titulo: string; paciente: string; texto: string;
  exameId?: string; guiaId?: string; retorno?: Retorno; ate?: string; acoes: AcaoAviso[];
}
const emDias = (n: number) => n === 1 ? 'amanhã' : `em ${n} dias`;

export const ultimaConsulta = (d: Dados, pacienteId: string, especialidade: string) => d.consultas.filter(c => c.situacao === 'realizado' && dataOk(c.data) && c.pacienteId === pacienteId && normalizar(c.especialidade) === normalizar(especialidade)).map(c => c.data).sort().at(-1);
/** Quando o retorno vence, contado da última consulta feita. Null sem consulta feita ou sem prazo. */
export function situacaoRetorno(d: Dados, r: Retorno) {
  const base = ultimaConsulta(d, r.pacienteId, r.especialidade);
  if (!base || !(r.quantidade > 0)) return null;
  const vence = r.unidade === 'meses' ? somarMeses(base, r.quantidade) : somarDias(base, r.quantidade);
  const aberta = d.consultas.filter(c => (c.situacao === 'marcar' || c.situacao === 'marcado') && c.pacienteId === r.pacienteId && normalizar(c.especialidade) === normalizar(r.especialidade)).sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999'))[0];
  return { base, vence, aberta };
}

export function avisos(d: Dados, hoje: string): Aviso[] {
  const lista: Aviso[] = [];
  for (const { exame: e, consulta, guia, paciente, local } of fichas(d)) {
    const O = consulta ? 'A consulta' : 'O exame', oExame = consulta ? 'a consulta' : 'o exame';
    const base = { titulo: e.nome, paciente: paciente?.nome ?? '', exameId: e.id };
    const novo = (tipo: string, a: Omit<Aviso, 'id' | 'titulo' | 'paciente' | 'exameId'>) => lista.push({ id: `${tipo}:${e.id}`, ...base, ...a });
    const calado = !!e.silencio && hoje < e.silencio;
    if (e.situacao === 'marcar' && !calado) {
      const resta = guia?.validade ? difDias(hoje, guia.validade) : null;
      const acoes: AcaoAviso[] = ['adiar', 'marcar'];
      if (resta !== null && resta < 0) novo('marcar', { ordem: 20, urgente: true, texto: `A guia venceu em ${br(guia!.validade)}. Veja se precisa de uma nova.`, ate: somarDias(hoje, 3), acoes });
      else if (resta !== null && resta <= 7) novo('marcar', { ordem: 30 + resta, urgente: true, texto: resta === 0 ? 'A guia vence hoje. Marque o exame.' : `A guia vence ${emDias(resta)}. Marque o exame.`, ate: somarDias(hoje, 1), acoes });
      else {
        // O adiamento nunca passa do início da última semana de validade
        const limite = resta !== null ? somarDias(guia!.validade, -7) : '9999', ate = somarDias(hoje, 3);
        novo('marcar', { ordem: 60, urgente: false, texto: `Falta marcar a data ${consulta ? 'desta consulta' : 'deste exame'}.`, ate: ate < limite ? ate : limite, acoes });
      }
    }
    if (e.situacao === 'marcado' && dataOk(e.data)) {
      const falta = difDias(hoje, e.data), hora = e.hora ? ` às ${e.hora}` : '', preparo = e.preparo ? ` Preparo: ${e.preparo}` : '';
      if (!calado) {
        if (falta < 0) novo('data', { ordem: 10, urgente: true, texto: `${consulta ? 'Estava marcada' : 'Estava marcado'} para ${br(e.data)}. ${consulta ? 'Você foi à consulta?' : 'Você fez o exame?'}`, acoes: ['naoFui', 'fiz'] });
        else if (falta === 0) novo('data', { ordem: 0, urgente: true, texto: `${O} é hoje${hora}.${preparo}`, ate: somarDias(hoje, 1), acoes: ['adiar'] });
        else if (falta === 1) novo('data', { ordem: 1, urgente: true, texto: `${O} é amanhã${hora}.${preparo}`, ate: e.data, acoes: ['adiar'] });
        else if (falta <= 7) novo('data', { ordem: 40 + falta, urgente: false, texto: `${O} é ${emDias(falta)}, em ${br(e.data)}${hora}.${preparo}`, ate: somarDias(e.data, -1), acoes: ['adiar'] });
      }
      // Sem opção de adiar: some quando a pessoa preenche
      const faltas = [!horaOk(e.hora) && 'a hora', !local?.nome && (consulta ? 'o nome da clínica' : 'o nome do laboratório'), !local?.endereco && 'o endereço'].filter(Boolean);
      if (falta >= 0 && faltas.length) {
        novo('endereco', { ordem: 50, urgente: false, texto: `Falta preencher ${faltas.join(', ').replace(/, ([^,]*)$/, ' e $1')}. ${O[0]}${oExame.slice(1)} é em ${br(e.data)}.`, acoes: ['endereco'] });
      }
    }
  }
  for (const g of d.guias) {
    const falta = [!d.pacientes.some(p => p.id === g.pacienteId) && 'o paciente', !g.especialidade && 'a especialidade'].filter(Boolean).join(' e ');
    if (falta) lista.push({ id: `guia:${g.id}`, ordem: 55, urgente: false, titulo: d.exames.filter(e => e.guiaId === g.id).map(e => e.nome).join(', ') || 'Guia', paciente: '', texto: `Falta informar ${falta} desta guia.`, guiaId: g.id, acoes: ['completar'] });
  }
  for (const r of d.retornos) {
    const s = situacaoRetorno(d, r), p = d.pacientes.find(x => x.id === r.pacienteId);
    if (!s || s.aberta || !p || hoje < somarMeses(s.vence, -1) || (r.silencio && hoje < r.silencio)) continue;
    const passou = hoje > s.vence;
    lista.push({ id: `retorno:${r.pacienteId}:${normalizar(r.especialidade)}`, ordem: passou ? 25 : 45, urgente: passou, titulo: `Marcar ${r.especialidade}`, paciente: p.nome, texto: passou ? `O retorno era até ${br(s.vence)}.` : `O retorno é até ${br(s.vence)}.`, retorno: r, ate: somarDias(hoje, 7), acoes: ['adiarRetorno', 'consulta'] });
  }
  return lista.sort((a, b) => a.ordem - b.ordem || a.titulo.localeCompare(b.titulo, 'pt-BR'));
}

/** Contagem até a data: em dias e, nas últimas 24 horas, em horas. */
export function contagem(e: Exame, agora: Date): { texto: string; perto: boolean } | null {
  if (e.situacao !== 'marcado' || !dataOk(e.data)) return null;
  const n = difDias(hojeISO(agora), e.data);
  if (n < 0) return { texto: 'A data já passou', perto: true };
  if (horaOk(e.hora)) {
    const min = Math.ceil((instante(e.data, e.hora).getTime() - agora.getTime()) / 6e4);
    if (min <= 0) return { texto: 'O horário já passou', perto: true };
    if (min <= 1440) { const h = Math.floor(min / 60), m = min % 60; return { texto: `Em ${[h && `${h} h`, m && `${m} min`].filter(Boolean).join(' ')}`, perto: true }; }
  }
  return { texto: n === 0 ? 'É hoje' : n === 1 ? 'Falta 1 dia' : `Faltam ${n} dias`, perto: n <= 7 };
}

/** Em que pé está o aviso de um agendamento, para o calendário. */
export function statusAviso(f: Ficha, ativos: Aviso[], hoje: string): { texto: string; ativo: boolean } {
  const meus = ativos.filter(a => a.exameId === f.exame.id), e = f.exame;
  if (meus.length) return { texto: meus.map(a => a.texto).join(' '), ativo: true };
  if (concluido(f) || e.situacao === 'realizado') return { texto: 'Sem aviso pendente.', ativo: false };
  if (e.silencio > hoje) return { texto: `Adiado até ${br(e.silencio)}.`, ativo: false };
  return { texto: dataOk(e.data) && difDias(hoje, e.data) > 7 ? `Começa a avisar em ${br(somarDias(e.data, -7))}.` : 'Sem aviso pendente.', ativo: false };
}

export type TipoEvento = Situacao | 'atrasado' | 'vencimento' | 'volta';
export interface Evento { data: string; tipo: TipoEvento; letra: 'E' | 'C' | 'G' | 'R'; titulo: string; paciente: string; ficha?: Ficha; guiaId?: string; retorno?: Retorno }
/** Tudo o que tem dia certo: exames, consultas, vencimento de guia com exame a marcar e limite de retorno. */
export function eventos(d: Dados, hoje: string): Evento[] {
  const lista: Evento[] = [], todas = fichas(d);
  for (const f of todas) if (f.exame.situacao !== 'marcar' && dataOk(f.exame.data)) lista.push({ data: f.exame.data, tipo: f.exame.situacao === 'marcado' && f.exame.data < hoje ? 'atrasado' : selo(f).classe, letra: f.consulta ? 'C' : 'E', titulo: f.exame.nome, paciente: f.paciente?.nome ?? '', ficha: f });
  for (const g of d.guias) {
    const nomes = todas.filter(f => f.guia?.id === g.id && f.exame.situacao === 'marcar').map(f => f.exame.nome);
    if (g.validade && nomes.length) lista.push({ data: g.validade, tipo: 'vencimento', letra: 'G', titulo: `Guia vence: ${nomes.join(', ')}`, paciente: d.pacientes.find(p => p.id === g.pacienteId)?.nome ?? '', guiaId: g.id });
  }
  for (const r of d.retornos) {
    const s = situacaoRetorno(d, r), p = d.pacientes.find(x => x.id === r.pacienteId);
    if (s && !s.aberta && p) lista.push({ data: s.vence, tipo: 'volta', letra: 'R', titulo: `Retorno em ${r.especialidade}`, paciente: p.nome, retorno: r });
  }
  return lista.sort((a, b) => a.data.localeCompare(b.data) || (a.ficha?.exame.hora ?? '99').localeCompare(b.ficha?.exame.hora ?? '99'));
}

export interface DiaProximo { data: string; locais: { chave: string; local?: Local; itens: Ficha[] }[] }
/** Exames e consultas da semana atual, por data, depois local, depois hora. */
export function proximos(d: Dados, hoje: string, termo = ''): DiaProximo[] {
  const [seg, dom] = semana(hoje), dias = new Map<string, Map<string, Ficha[]>>();
  const itens = buscar(fichas(d), termo).filter(f => f.exame.situacao === 'marcado' && f.exame.data >= seg && f.exame.data <= dom)
    .sort((a, b) => a.exame.data.localeCompare(b.exame.data) || a.exame.hora.localeCompare(b.exame.hora) || a.exame.nome.localeCompare(b.exame.nome, 'pt-BR'));
  for (const f of itens) {
    const dia = dias.get(f.exame.data) ?? new Map<string, Ficha[]>(), k = f.local?.id ?? '';
    dias.set(f.exame.data, dia.set(k, [...(dia.get(k) ?? []), f]));
  }
  return [...dias].map(([data, l]) => ({ data, locais: [...l].map(([chave, x]) => ({ chave, local: x[0]!.local, itens: x })) }));
}

export function buscar(lista: Ficha[], termo: string) {
  const palavras = normalizar(termo).split(' ').filter(Boolean);
  return lista.filter(f => { const t = normalizar(`${f.exame.nome} ${f.paciente?.nome ?? ''} ${f.consulta?.medico ?? ''}`); return palavras.every(p => t.includes(p)); });
}
export const foraDaValidade = (data: string, validade?: string) => dataOk(data) && !!validade && data > validade;
