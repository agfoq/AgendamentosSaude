import { dataOk, hojeISO, horaOk, instante } from './datas.ts';
import type { Convite, Exame, Local } from './tipos.ts';

const assinar = (e: Exame, l?: Local) => [e.nome, e.data, e.hora, l?.nome ?? '', l?.endereco ?? '', e.preparo].join('|');
export type EstadoConvite = 'enviar' | 'atualizar' | 'cancelar' | 'ok' | null;

export function estadoConvite(e: Exame, l: Local | undefined, hoje = hojeISO()): EstadoConvite {
  const c = e.convite;
  if (e.situacao === 'marcado' && dataOk(e.data) && horaOk(e.hora) && e.data >= hoje) {
    if (!c) return 'enviar';
    return c.cancelado || c.assinatura !== assinar(e, l) ? 'atualizar' : 'ok';
  }
  return (e.situacao === 'cancelado' || e.situacao === 'marcar') && c && !c.cancelado && c.data >= hoje ? 'cancelar' : null;
}

const escapar = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
const carimbo = (d: Date) => d.toISOString().replace(/[-:]|\.\d{3}/g, '');
/** O formato limita cada linha a 75 bytes; a continuação começa com espaço. */
function dobrar(linha: string) {
  const cod = new TextEncoder(); let saida = '', bytes = 0;
  for (const c of linha) { const n = cod.encode(c).length; if (bytes + n > 74) { saida += '\r\n '; bytes = 1; } saida += c; bytes += n; }
  return saida;
}

/** Gera o arquivo de agenda. O mesmo uid com seq maior atualiza ou cancela o evento anterior. */
export function gerarConvite(e: Exame, l: Local | undefined, mostrarNome: boolean, consulta = false, agora = new Date()): { ics: string; convite: Convite } {
  const cancelar = e.situacao !== 'marcado' && !!e.convite, c = e.convite;
  const data = cancelar ? c!.data : e.data, hora = cancelar ? c!.hora : e.hora, inicio = instante(data, hora);
  const convite: Convite = { uid: c?.uid ?? `${e.id}@minhas-guias`, seq: c ? c.seq + 1 : 0, assinatura: assinar(e, l), data, hora, cancelado: cancelar };
  const linhas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Agendamentos de Saude//PT-BR', 'CALSCALE:GREGORIAN', `METHOD:${cancelar ? 'CANCEL' : 'PUBLISH'}`,
    'BEGIN:VEVENT', `UID:${convite.uid}`, `SEQUENCE:${convite.seq}`, `DTSTAMP:${carimbo(agora)}`,
    `DTSTART:${carimbo(inicio)}`, `DTEND:${carimbo(new Date(inicio.getTime() + 36e5))}`,
    `SUMMARY:${escapar(consulta ? (mostrarNome ? e.nome : 'Consulta médica') : mostrarNome ? `Exame: ${e.nome}` : 'Exame médico')}`,
    `STATUS:${cancelar ? 'CANCELLED' : 'CONFIRMED'}`,
    ...(l ? [`LOCATION:${escapar([l.nome, l.endereco].filter(Boolean).join(', '))}`] : []),
    ...(mostrarNome && e.preparo ? [`DESCRIPTION:${escapar(`Preparo: ${e.preparo}`)}`] : []),
    ...(cancelar ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${consulta ? 'Consulta' : 'Exame'} amanhã`, 'TRIGGER:-P1D', 'END:VALARM']),
    'END:VEVENT', 'END:VCALENDAR',
  ];
  return { ics: linhas.map(dobrar).join('\r\n') + '\r\n', convite };
}
