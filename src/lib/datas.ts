// Datas são sempre texto AAAA-MM-DD, sem fuso. O dia de hoje vem do relógio do aparelho.
const dois = (n: number) => String(n).padStart(2, '0');
const partes = (iso: string) => iso.split('-').map(Number) as [number, number, number];
const utc = (iso: string) => { const [a, m, d] = partes(iso); return Date.UTC(a, m - 1, d); };
const deUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const hojeISO = (d = new Date()) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
export const dataOk = (iso: unknown): iso is string => typeof iso === 'string' && /^(19|20)\d\d-\d\d-\d\d$/.test(iso) && !isNaN(utc(iso)) && deUtc(utc(iso)) === iso;
export const horaOk = (h: unknown): h is string => typeof h === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(h);
export const difDias = (de: string, ate: string) => Math.round((utc(ate) - utc(de)) / 864e5);
export const somarDias = (iso: string, n: number) => deUtc(utc(iso) + n * 864e5);
/** Soma meses sem estourar o fim do mês: 31/01 + 1 mês = 28/02. */
export function somarMeses(iso: string, n: number) {
  const [a, m, d] = partes(iso), ultimo = new Date(Date.UTC(a, m + n, 0)).getUTCDate();
  return deUtc(Date.UTC(a, m - 1 + n, Math.min(d, ultimo)));
}
export const br = (iso: string) => iso.split('-').reverse().join('/');
export function deBr(texto: string) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto), iso = m ? `${m[3]}-${m[2]}-${m[1]}` : '';
  return dataOk(iso) ? iso : '';
}
/** Segunda a domingo da semana que contém a data. */
export function semana(iso: string): [string, string] {
  const seg = somarDias(iso, -((new Date(utc(iso)).getUTCDay() + 6) % 7));
  return [seg, somarDias(seg, 6)];
}
/** Tempo corrido em palavras: "há 3 meses". */
export function tempoDesde(de: string, ate: string) {
  const dias = difDias(de, ate); if (dias <= 0) return 'hoje';
  let meses = 0; while (somarMeses(de, meses + 1) <= ate) meses++;
  const anos = Math.floor(meses / 12), resto = meses % 12, m = (n: number) => `${n} ${n === 1 ? 'mês' : 'meses'}`;
  if (!meses) return `há ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
  return `há ${[anos && `${anos} ${anos === 1 ? 'ano' : 'anos'}`, resto && m(resto)].filter(Boolean).join(' e ')}`;
}
const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
export const diaSemana = (iso: string) => DIAS[new Date(utc(iso)).getUTCDay()]!;
export const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
export const instante = (data: string, hora: string) => { const [a, m, d] = partes(data), [h, mi] = hora.split(':').map(Number); return new Date(a, m - 1, d, h, mi); };
