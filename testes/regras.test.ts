import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dataOk, deBr, semana, somarMeses, tempoDesde } from '../src/lib/datas.ts';
import { avisos, buscar, concluido, contagem, eventos, fichas, statusAviso, foraDaValidade, proximos, situacaoRetorno } from '../src/lib/regras.ts';
import { estadoConvite, gerarConvite } from '../src/lib/convite.ts';
import { gerarCopia, lerCopia, migrar } from '../src/lib/copia.ts';
import { vazio, type Consulta, type Dados, type Exame } from '../src/lib/tipos.ts';

const HOJE = '2026-12-28';
const exame = (x: Partial<Exame> = {}): Exame => ({ id: 'e1', guiaId: 'g1', nome: 'Hemograma', situacao: 'marcar', data: '', hora: '', localId: '', preparo: '', retiradoEm: '', silencio: '', ...x });
const consulta = (x: Partial<Consulta> = {}): Consulta => ({ id: 'c1', pacienteId: 'p1', especialidade: 'Cardiologia', medico: 'Dra. Lima', tipo: 'retorno', situacao: 'marcar', data: '', hora: '', localId: '', silencio: '', ...x });
const base = (exames: Exame[], validade = ''): Dados => ({ ...vazio(), exames,
  pacientes: [{ id: 'p1', nome: 'Ana Conceição', email: '' }], guias: [{ id: 'g1', pacienteId: 'p1', especialidade: 'Cardiologia', medico: '', validade, temFoto: false }],
  locais: [{ id: 'l1', nome: 'Lab', endereco: 'Rua A, 1', telefone: '' }, { id: 'l2', nome: 'Clínica', endereco: '', telefone: '' }] });
const um = (e: Partial<Exame>, validade = '') => avisos(base([exame(e)], validade), HOJE);
const marcado = { situacao: 'marcado', hora: '08:00', localId: 'l1' } as const;

test('datas: validação, meses e semana na virada do ano', () => {
  assert.equal(deBr('31/02/2027'), ''); assert.equal(deBr('29/02/2028'), '2028-02-29'); assert.ok(!dataOk('2027-13-01'));
  assert.equal(somarMeses('2027-01-31', 1), '2027-02-28'); assert.equal(somarMeses('2026-12-15', 2), '2027-02-15'); assert.equal(somarMeses('2027-01-15', -1), '2026-12-15');
  assert.deepEqual(semana(HOJE), ['2026-12-28', '2027-01-03']); assert.deepEqual(semana('2027-01-03'), ['2026-12-28', '2027-01-03']); assert.deepEqual(semana('2027-01-04'), ['2027-01-04', '2027-01-10']);
});
test('a marcar: adia 3 dias, ou 1 dia perto da validade', () => {
  assert.equal(um({})[0]!.ate, '2026-12-31');
  assert.equal(um({}, '2027-01-06')[0]!.ate, '2026-12-30');
  assert.equal(um({}, '2027-01-04')[0]!.ate, '2026-12-29'); assert.ok(um({}, '2027-01-04')[0]!.urgente);
  assert.match(um({}, '2026-12-28')[0]!.texto, /vence hoje/); assert.match(um({}, '2026-12-27')[0]!.texto, /venceu/);
  assert.equal(um({ silencio: '2026-12-29' }).length, 0); assert.equal(um({ silencio: HOJE }).length, 1);
});
test('marcado: 7 dias, véspera, dia e depois', () => {
  const t = (data: string) => um({ ...marcado, data }).map(a => a.texto).join();
  assert.equal(t('2027-01-05'), ''); assert.match(t('2027-01-04'), /em 7 dias/); assert.match(t('2026-12-29'), /amanhã às 08:00/); assert.match(t(HOJE), /hoje/); assert.match(t('2026-12-27'), /Você fez/);
});
test('sem endereço avisa sempre, mesmo adiado', () => {
  const x = { ...marcado, data: '2027-02-01', silencio: '2027-03-01' };
  assert.match(um({ ...x, localId: '' })[0]!.texto, /endereço/); assert.match(um({ ...x, localId: 'l2' })[0]!.texto, /endereço/); assert.match(um({ ...x, hora: '' })[0]!.texto, /a hora\./); assert.equal(um(x).length, 0);
});
test('guia incompleta pede para completar', () => {
  const d = base([exame({ situacao: 'retirado' })]); d.guias[0]!.pacienteId = ''; assert.match(avisos(d, HOJE)[0]!.texto, /o paciente desta guia/);
});
test('retorno: conta da última consulta feita, não do exame, e some com outra em aberto', () => {
  const d = base([exame({ situacao: 'retirado', data: '2026-10-01', retiradoEm: '2026-10-10' })]);
  d.retornos = [{ pacienteId: 'p1', especialidade: 'cardiologia', quantidade: 6, unidade: 'meses', silencio: '' }];
  assert.equal(situacaoRetorno(d, d.retornos[0]!), null);
  const feita = { situacao: 'realizado', localId: 'l1' } as const;
  d.consultas = [consulta({ ...feita, data: '2026-07-28' }), consulta({ ...feita, id: 'c2', data: '2026-07-10' }), consulta({ id: 'c3', situacao: 'cancelado', data: '2026-12-01' })];
  assert.equal(situacaoRetorno(d, d.retornos[0]!)!.vence, '2027-01-28');
  assert.equal(avisos(d, '2026-12-27').length, 0); assert.match(avisos(d, HOJE)[0]!.titulo, /cardiologia/);
  assert.equal(eventos(d, HOJE).find(e => e.letra === 'R')!.data, '2027-01-28');
  d.consultas.push(consulta({ ...marcado, id: 'c4', data: '2027-01-20' })); assert.equal(avisos(d, HOJE).length, 0);
  assert.equal(tempoDesde('2026-07-28', HOJE), 'há 5 meses'); assert.equal(tempoDesde('2025-11-28', HOJE), 'há 1 ano e 1 mês'); assert.equal(tempoDesde('2026-12-27', HOJE), 'há 1 dia'); assert.equal(tempoDesde('2026-01-31', '2026-02-28'), 'há 1 mês');
});
test('consulta segue os mesmos avisos, a semana e a busca', () => {
  const d = (x: Partial<Consulta>) => ({ ...base([]), consultas: [consulta(x)] }), t = (x: Partial<Consulta>) => avisos(d(x), HOJE).map(a => a.texto).join();
  assert.match(t({}), /desta consulta/); assert.match(t({ ...marcado, data: '2026-12-29' }), /^A consulta é amanhã às 08:00/); assert.match(t({ ...marcado, data: '2026-12-27' }), /marcada para .* Você foi/);
  assert.match(t({ ...marcado, data: '2027-02-01', localId: '' }), /o nome da clínica e o endereço\. A consulta é/); assert.equal(t({ situacao: 'realizado', data: '2026-12-01' }), '');
  const m = d({ ...marcado, data: '2026-12-30' }); assert.equal(proximos(m, HOJE).length, 1); assert.equal(buscar(fichas(m), 'cardio lima').length, 1);
  assert.ok(concluido(fichas(d({ situacao: 'realizado' }))[0]!)); assert.ok(!concluido(fichas(base([exame({ situacao: 'realizado' })]))[0]!));
  assert.match(gerarConvite(fichas(m)[0]!.exame, m.locais[0], false, true).ics, /SUMMARY:Consulta médica/);
});
test('calendário: eventos e situação dos avisos', () => {
  const d = { ...base([exame(), exame({ ...marcado, id: 'e2', data: '2026-12-20' }), exame({ ...marcado, id: 'e3', data: '2027-01-20' }), exame({ ...marcado, id: 'e4', data: '2027-01-02', silencio: '2027-01-01' })], '2027-01-10'), consultas: [consulta({ situacao: 'realizado', data: '2026-12-01' })] };
  assert.deepEqual(eventos(d, HOJE).map(e => e.letra + e.data.slice(5) + e.tipo), ['C12-01retirado', 'E12-20atrasado', 'E01-02marcado', 'G01-10vencimento', 'E01-20marcado']);
  const s = (id: string) => statusAviso(fichas(d).find(f => f.exame.id === id)!, avisos(d, HOJE), HOJE);
  assert.ok(s('e2').ativo); assert.match(s('e3').texto, /13\/01\/2027/); assert.match(s('e4').texto, /Adiado até 01\/01/);
});
test('contagem em dias e em horas', () => {
  const c = (data: string, hora = '08:00') => contagem(exame({ ...marcado, data, hora }), new Date(2026, 11, 28, 10, 30));
  assert.equal(c('2026-12-29')!.texto, 'Em 21 h 30 min'); assert.equal(c('2026-12-29', '15:00')!.texto, 'Falta 1 dia'); assert.equal(c('2027-01-04')!.perto, true); assert.equal(c('2027-01-05')!.perto, false); assert.equal(c(HOJE)!.texto, 'O horário já passou');
});
test('próximos: agrupa por data e local sem repetir', () => {
  const m = (id: string, data: string, hora: string, localId: string) => exame({ ...marcado, id, data, hora, localId });
  const p = proximos(base([m('a', '2027-01-03', '09:00', 'l1'), m('b', '2026-12-30', '10:00', 'l1'), m('c', '2026-12-30', '08:00', 'l2'), m('d', '2026-12-30', '07:00', 'l1'), m('e', '2027-01-04', '07:00', 'l1')]), HOJE);
  assert.deepEqual(p.map(d => [d.data, d.locais.map(l => l.itens.map(i => i.exame.id).join(''))]), [['2026-12-30', ['db', 'c']], ['2027-01-03', ['a']]]);
  assert.equal(proximos(base([m('a', '2027-01-03', '09:00', 'l1')]), HOJE, 'conceicao').length, 1); assert.equal(proximos(base([m('a', '2027-01-03', '09:00', 'l1')]), HOJE, 'tsh').length, 0);
});
test('busca por paciente e exame, sem acento', () => {
  const f = fichas(base([exame()])); assert.equal(buscar(f, 'conceicao HEMO').length, 1); assert.equal(buscar(f, 'joao').length, 0); assert.ok(foraDaValidade('2027-01-02', '2027-01-01'));
});
test('convite: cria, atualiza e cancela o mesmo evento', () => {
  const l = base([]).locais[0], e = exame({ ...marcado, data: '2027-01-05', preparo: 'Jejum de 8 h; água, liberada. ' + 'ç'.repeat(80) });
  assert.equal(estadoConvite(e, l, HOJE), 'enviar');
  const a = gerarConvite(e, l, true); e.convite = a.convite; assert.equal(estadoConvite(e, l, HOJE), 'ok');
  assert.match(a.ics, /SUMMARY:Exame: Hemograma\r\n/); assert.match(a.ics, /LOCATION:Lab\\, Rua A\\, 1/); assert.ok(a.ics.split('\r\n').every(x => Buffer.byteLength(x) <= 75));
  e.hora = '09:00'; assert.equal(estadoConvite(e, l, HOJE), 'atualizar'); const b = gerarConvite(e, l, false); assert.equal(b.convite.uid, a.convite.uid); assert.equal(b.convite.seq, 1); assert.doesNotMatch(b.ics, /Hemograma|Jejum/);
  Object.assign(e, { convite: b.convite, situacao: 'cancelado', data: '', hora: '' }); assert.equal(estadoConvite(e, l, HOJE), 'cancelar'); const c = gerarConvite(e, l, true); assert.match(c.ics, /METHOD:CANCEL[\s\S]*STATUS:CANCELLED/); e.convite = c.convite; assert.equal(estadoConvite(e, l, HOJE), null);
});
test('cópia: ida e volta, versão antiga e conteúdo estranho', () => {
  const d = base([exame({ ...marcado, data: '2027-01-05' })]); d.consultas = [consulta(), consulta({ ...marcado, id: 'c2', data: '2027-01-09' })]; assert.deepEqual(lerCopia(gerarCopia(d, {})).dados, d);
  const v1 = lerCopia(JSON.stringify({ app: 'minhas-guias', versao: 1, dados: { guias: [{ id: 'g', validade: '2027-01-01' }], exames: [{ id: 'x', guia: 'g', nome: 'TSH', status: 'marcado', data: '2027-01-01', hora: '', local: 'Lab X' }] }, fotos: { g: 'javascript:1' } }));
  assert.equal(v1.dados.exames[0]!.guiaId, 'g'); assert.equal(v1.dados.locais[0]!.nome, 'Lab X'); assert.deepEqual(v1.fotos, {}); assert.throws(() => lerCopia('{"a":1}'));
  const velha = { id: 'c', pacienteId: 'p1', especialidade: 'X', medico: '', data: '2026-01-01' }; assert.equal(migrar({ ...d, consultas: [velha as Consulta] }).consultas[0]!.situacao, 'realizado');
});
