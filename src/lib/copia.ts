import { dataOk, hojeISO, horaOk } from './datas.ts';
import { SITUACOES, type Consulta, type Convite, type Dados, type Situacao } from './tipos.ts';

export type Fotos = Record<string, string>;
export const gerarCopia = (dados: Dados, fotos: Fotos) => JSON.stringify({ app: 'minhas-guias', versao: 3, dados, fotos });

type Solto = Record<string, unknown>;
const s = (v: unknown, max = 500) => typeof v === 'string' || typeof v === 'number' ? String(v).slice(0, max) : '';
const lista = (v: unknown): Solto[] => Array.isArray(v) ? v.filter((x): x is Solto => !!x && typeof x === 'object') : [];
const data = (v: unknown) => dataOk(v) ? v : '';
const coord = (v: unknown, max: number) => typeof v === 'number' && Math.abs(v) <= max ? v : undefined;

function lerConvite(v: unknown): { convite?: Convite } {
  const c = v as Solto | undefined;
  return c && dataOk(c.data) && horaOk(c.hora) ? { convite: { uid: s(c.uid), seq: Number(c.seq) || 0, assinatura: s(c.assinatura, 3000), data: c.data, hora: c.hora, cancelado: c.cancelado === true } } : {};
}
/** Antes da versão 3, a consulta tinha só paciente, especialidade, médico e data. */
function lerConsulta(c: Solto): Consulta {
  const dia = data(c.data), bruta = s(c.situacao);
  let situacao = (['marcar', 'marcado', 'realizado', 'cancelado'].includes(bruta) ? bruta : dia > hojeISO() ? 'marcado' : 'realizado') as Situacao;
  if (!dia && situacao !== 'cancelado') situacao = 'marcar';
  return { id: s(c.id), pacienteId: s(c.pacienteId), especialidade: s(c.especialidade), medico: s(c.medico), tipo: c.tipo === 'primeira' || c.tipo === 'retorno' ? c.tipo : '', situacao, data: dia, hora: horaOk(c.hora) ? c.hora : '', localId: s(c.localId), silencio: data(c.silencio), ...lerConvite(c.convite) };
}
/** Completa os dados gravados no aparelho por uma versão anterior. */
export const migrar = (d: Dados): Dados => ({ ...d, consultas: lista(d.consultas).map(lerConsulta) });

/** Lê uma cópia desta versão ou da primeira (index.html). Aceita só os campos conhecidos. */
export function lerCopia(texto: string): { dados: Dados; fotos: Fotos } {
  const j = JSON.parse(texto) as Solto, d = j.dados as Solto | undefined;
  if (j.app !== 'minhas-guias' || !d || !Array.isArray(d.guias) || !Array.isArray(d.exames)) throw new Error('formato');
  const fotos: Fotos = {}, origem = (j.fotos ?? {}) as Solto;
  const guias = lista(d.guias).map(g => {
    const id = s(g.id), f = origem[id];
    if (typeof f === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(f)) fotos[id] = f;
    return { id, pacienteId: s(g.pacienteId), especialidade: s(g.especialidade), medico: s(g.medico), validade: data(g.validade), temFoto: id in fotos };
  });
  const exames = lista(d.exames).map(e => {
    const bruta = s(e.situacao ?? e.status), dia = data(e.data);
    let situacao = (Object.hasOwn(SITUACOES, bruta) ? bruta : 'marcar') as Situacao;
    if (situacao === 'marcado' && !dia) situacao = 'marcar';
    return { id: s(e.id), guiaId: s(e.guiaId ?? e.guia), nome: s(e.nome), situacao, data: dia, hora: horaOk(e.hora) ? e.hora : '', localId: s(e.localId), preparo: s(e.preparo, 2000), retiradoEm: data(e.retiradoEm), silencio: data(e.silencio), ...lerConvite(e.convite) };
  });
  const locais = lista(d.locais).map(l => { const lat = coord(l.lat, 90), lon = coord(l.lon, 180); return { id: s(l.id), nome: s(l.nome), endereco: s(l.endereco), telefone: s(l.telefone), ...(lat !== undefined && lon !== undefined && { lat, lon }) }; });
  // Na primeira versão o local era um texto dentro do exame
  lista(d.exames).forEach((e, i) => {
    const nome = s(e.local); if (!nome || exames[i]!.localId) return;
    let l = locais.find(x => x.nome === nome); if (!l) locais.push(l = { id: `v1-${i}-${s(e.id)}`, nome, endereco: '', telefone: '' });
    exames[i]!.localId = l.id;
  });
  return {
    fotos,
    dados: {
      guias, exames, locais,
      pacientes: lista(d.pacientes).map(p => ({ id: s(p.id), nome: s(p.nome), email: s(p.email) })),
      consultas: lista(d.consultas).map(lerConsulta),
      retornos: lista(d.retornos).filter(r => Number(r.quantidade) > 0).map(r => ({ pacienteId: s(r.pacienteId), especialidade: s(r.especialidade), quantidade: Math.min(3650, Math.floor(Number(r.quantidade))), unidade: r.unidade === 'dias' ? 'dias' as const : 'meses' as const, silencio: data(r.silencio) })),
    },
  };
}
