export type Situacao = 'marcar' | 'marcado' | 'realizado' | 'retirado' | 'cancelado';
export type Unidade = 'dias' | 'meses';
export type Escolha = 'sem-foto' | 'com-foto' | 'nao';

export interface Paciente { id: string; nome: string; email: string }
export interface Local { id: string; nome: string; endereco: string; telefone: string; lat?: number; lon?: number }
export interface Guia { id: string; pacienteId: string; especialidade: string; medico: string; validade: string; temFoto: boolean }
/** Último convite gerado. A assinatura diz se o exame mudou depois dele. */
export interface Convite { uid: string; seq: number; assinatura: string; data: string; hora: string; cancelado: boolean }
/** O que exames e consultas têm em comum. */
export interface Agendado { id: string; situacao: Situacao; data: string; hora: string; localId: string; silencio: string; convite?: Convite }
export interface Exame extends Agendado { guiaId: string; nome: string; preparo: string; retiradoEm: string }
export type TipoConsulta = '' | 'primeira' | 'retorno';
/** Em consultas, "realizado" é o fim: não há resultado a retirar. Tipo vazio só em registros antigos. */
export interface Consulta extends Agendado { pacienteId: string; especialidade: string; medico: string; tipo: TipoConsulta }
export interface Retorno { pacienteId: string; especialidade: string; quantidade: number; unidade: Unidade; silencio: string }
export interface Dados {
  pacientes: Paciente[]; locais: Local[]; guias: Guia[]; exames: Exame[]; consultas: Consulta[]; retornos: Retorno[];
}

export const SITUACOES: Record<Situacao, string> = {
  marcar: 'A marcar', marcado: 'Marcado', realizado: 'Aguardando resultado', retirado: 'Resultado retirado', cancelado: 'Cancelado',
};
export const SITUACOES_CONSULTA: Partial<Record<Situacao, string>> = { marcar: 'A marcar', marcado: 'Marcada', realizado: 'Realizada', cancelado: 'Cancelada' };
export const TIPOS_CONSULTA: Record<TipoConsulta, string> = { '': '', primeira: 'Primeira consulta', retorno: 'Retorno' };
export const vazio = (): Dados => ({ pacientes: [], locais: [], guias: [], exames: [], consultas: [], retornos: [] });
/** randomUUID exige HTTPS; este id também funciona no teste pela rede local. */
export const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
export const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
