'use client';
import { useEffect, useState } from 'react';
import { br, dataOk } from '@/lib/datas';
import { estadoConvite, gerarConvite } from '@/lib/convite';
import { reduzirFoto, entregarArquivo } from '@/lib/arquivos';
import { useLoja } from '@/lib/loja';
import { alterar, fichas } from '@/lib/regras';
import { normalizar, novoId, SITUACOES, SITUACOES_CONSULTA, TIPOS_CONSULTA, type Consulta, type Exame, type Situacao, type TipoConsulta, type Unidade } from '@/lib/tipos';
import { Acoes, Botao, Campo, CampoData, Modal, Texto } from './base';
import { aplicarGuia, aplicarMarcacao, CamposGuia, CamposMarcacao, emailOk, erroGuia, erroMarcacao, formGuia, marcacaoDe, SeletorExames, type FormGuia, type Marcacao } from './campos';
import { Mapa } from './Mapa';

const novoExame = (x: Partial<Exame>): Exame => ({ id: novoId(), guiaId: '', nome: '', situacao: 'marcar', data: '', hora: '', localId: '', preparo: '', retiradoEm: '', silencio: '', ...x });
const useFicha = (id: string) => { const l = useLoja(); return { l, f: fichas(l.dados).find(x => x.exame.id === id) }; };
const mudou = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b);

// ---- Escolha do que agendar
export function Novo() {
  const l = useLoja();
  return <Modal titulo="O que você quer adicionar?" semVoltar flutuante aoFechar={() => l.abrir(null)}>
    <Botao className="opcao" onClick={() => l.abrir({ tipo: 'nova' })}><span><strong>Exames</strong><br />Uma guia com um ou mais exames pedidos</span></Botao>
    <Botao className="opcao" onClick={() => l.abrir({ tipo: 'consulta', daEscolha: true })}><span><strong>Consulta</strong><br />Primeira consulta ou retorno a um médico(a)</span></Botao>
  </Modal>;
}

// ---- Nova guia
interface Rascunho { guia: FormGuia; nomes: string[]; datas: Record<string, Marcacao>; foto: string }
export function NovaGuia() {
  const l = useLoja(), [r, setR] = useState<Rascunho | null>(null), [erro, setErro] = useState('');
  useEffect(() => { let vivo = true; void l.lerRascunho<Rascunho>().then(x => { if (vivo) setR({ guia: formGuia(x?.guia), nomes: x?.nomes ?? [], datas: x?.datas ?? {}, foto: x?.foto ?? '' }); }); return () => { vivo = false; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const fechar = () => l.abrir(null);
  if (!r) return null;
  const por = (x: Partial<Rascunho>) => { const n = { ...r, ...x }; setR(n); setErro(''); l.gravarRascunho(n); };
  const salvar = () => {
    const e = erroGuia(r.guia, l.dados) || (!r.nomes.length && 'Selecione pelo menos um exame.') || r.nomes.map(n => r.datas[n] && erroMarcacao(r.datas[n]) && `${n}: ${erroMarcacao(r.datas[n])}`).find(Boolean);
    if (e) return setErro(e);
    const guiaId = novoId(), comFoto = !!r.foto && l.escolha !== 'sem-foto'; let unico = '';
    l.mudar(d => {
      const g = aplicarGuia(r.guia, d); let x = g.dados; const novos: Exame[] = [];
      for (const nome of r.nomes) {
        const m = r.datas[nome]; let localId = '';
        if (m) { const a = aplicarMarcacao(m, x); x = a.dados; localId = a.localId; }
        novos.push(novoExame({ guiaId, nome, ...(m && { situacao: 'marcado', data: m.data, hora: m.hora, localId }) }));
      }
      const marcados = novos.filter(n => n.situacao === 'marcado' && n.data >= l.hoje); if (marcados.length === 1) unico = marcados[0]!.id;
      return { ...x, guias: [...x.guias, { id: guiaId, ...g.campos, temFoto: comFoto }], exames: [...x.exames, ...novos] };
    });
    if (comFoto) l.porFoto(guiaId, r.foto);
    l.gravarRascunho(null); l.avisar('Guia salva.'); l.abrir(unico ? { tipo: 'convite', id: unico } : null);
  };
  const anterior = (i: number) => r.nomes.slice(0, i).reverse().map(n => r.datas[n]).find(m => m && !erroMarcacao(m));
  return <Modal titulo="Nova guia" aoFechar={fechar} aoVoltar={() => l.abrir({ tipo: 'novo' })} erro={erro} acoes={<><Botao onClick={() => { l.gravarRascunho(null); fechar(); }}>Descartar</Botao><Botao tipo="principal" onClick={salvar}>Salvar guia</Botao></>}>
    <p className="dica">Se você voltar, o preenchimento fica guardado como rascunho{l.escolha === 'nao' ? ' até fechar o app' : ''}.</p>
    <fieldset><legend>Foto da guia (opcional)</legend>
      <div className="acoes inicio">
        <label className={`botao secundario arquivo ${r.foto ? 'escolhido' : ''}`}>{r.foto ? 'Trocar foto' : 'Tirar ou escolher foto'}<input type="file" accept="image/*" onChange={async e => { const a = e.target.files?.[0]; e.target.value = ''; if (a) try { const foto = await reduzirFoto(a); setR(x => { const n = { ...x!, foto }; l.gravarRascunho(n); return n; }); } catch { setErro('Não consegui abrir essa foto. Tente outra em JPEG ou PNG.'); } }} /></label>
        {r.foto && <Botao onClick={() => por({ foto: '' })}>Remover foto</Botao>}</div>
      {r.foto && <img src={r.foto} alt="Foto da guia" className="foto" />}
      <p className="dica">{l.escolha === 'sem-foto' ? 'Use a foto para consultar enquanto preenche. Ela é apagada ao salvar, como você escolheu.' : 'A foto não sai do aparelho.'}</p></fieldset>
    <CamposGuia dados={l.dados} v={r.guia} mudar={guia => por({ guia })} />
    <SeletorExames dados={l.dados} marcados={r.nomes} mudar={nomes => por({ nomes, datas: Object.fromEntries(Object.entries(r.datas).filter(([n]) => nomes.includes(n))) })} />
    {r.nomes.map((n, i) => { const m = r.datas[n], a = anterior(i); return <fieldset key={n}><legend>{n}</legend>
      <label className="marca"><input type="checkbox" checked={!!m} onChange={() => { const datas = { ...r.datas }; if (m) delete datas[n]; else datas[n] = marcacaoDe(l.dados); por({ datas }); }} />Já marquei a data</label>
      {m && <>{a && !m.data && <Acoes><Botao onClick={() => por({ datas: { ...r.datas, [n]: { ...a } } })}>Repetir data e local anteriores</Botao></Acoes>}<CamposMarcacao dados={l.dados} m={m} mudar={x => por({ datas: { ...r.datas, [n]: x } })} validade={r.guia.validade} /></>}
    </fieldset>; })}
  </Modal>;
}

// ---- Editar exame
export function EditarExame({ id, marcar }: { id: string; marcar?: boolean }) {
  const { l, f } = useFicha(id), e = f?.exame;
  const inicial = { nome: e?.nome ?? '', situacao: (marcar && e?.situacao === 'marcar' ? 'marcado' : e?.situacao ?? 'marcar') as Situacao, preparo: e?.preparo ?? '', retiradoEm: e?.retiradoEm ?? '', m: marcacaoDe(l.dados, e) };
  const [v, setV] = useState(inicial), [ini] = useState(inicial), [erro, setErro] = useState('');
  if (!e) return null;
  const por = (x: Partial<typeof v>) => { setV({ ...v, ...x }); setErro(''); };
  const comData = v.situacao !== 'marcar' && (v.situacao === 'marcado' || !!v.m.data);
  const salvar = () => {
    const nome = v.nome.trim();
    if (!nome) return setErro('Escreva o nome do exame.');
    if (v.situacao === 'cancelado' ? v.m.data && !dataOk(v.m.data) : comData && erroMarcacao(v.m)) return setErro(erroMarcacao(v.m));
    if (v.situacao === 'retirado' && !dataOk(v.retiradoEm)) return setErro('Informe quando o resultado foi retirado.');
    if (v.situacao === 'retirado' && comData && v.retiradoEm < v.m.data) return setErro('O resultado não pode ser retirado antes do exame.');
    let novo: Exame = e, local = f.local;
    l.mudar(d => {
      const a = comData ? aplicarMarcacao(v.m, d) : { dados: d, localId: '' };
      novo = { ...e, nome, situacao: v.situacao, preparo: v.preparo.trim(), data: comData ? v.m.data : '', hora: comData ? v.m.hora : '', localId: a.localId, retiradoEm: v.situacao === 'retirado' ? v.retiradoEm : '', silencio: '' };
      local = a.dados.locais.find(x => x.id === a.localId);
      return { ...a.dados, exames: a.dados.exames.map(x => x.id === id ? novo : x) };
    }, 'Exame atualizado.');
    const est = estadoConvite(novo, local, l.hoje);
    l.abrir(est && est !== 'ok' && mudou([ini.m, ini.nome, ini.situacao, ini.preparo], [v.m, v.nome, v.situacao, v.preparo]) ? { tipo: 'convite', id } : marcar && est === 'enviar' ? { tipo: 'convite', id } : null);
  };
  const excluir = () => { l.mudar(d => { const exames = d.exames.filter(x => x.id !== id); return { ...d, exames, guias: d.guias.filter(g => g.id !== e.guiaId || exames.some(x => x.guiaId === g.id)) }; }, 'Exame excluído.'); l.abrir(null); };
  return <Modal titulo={marcar ? 'Marcar exame' : 'Editar exame'} aoFechar={() => l.abrir(null)} sujo={mudou(v, ini)} erro={erro} acoes={<>{!marcar && <Botao tipo="perigo" onClick={excluir}>Excluir</Botao>}<Botao tipo="principal" onClick={salvar}>Salvar</Botao></>}>
    <p className="paciente">{f.paciente?.nome || 'Paciente não informado'}</p>
    <Texto rotulo="Exame" valor={v.nome} mudar={nome => por({ nome })} />
    {!marcar && <Campo rotulo="Situação">{i => <select id={i} value={v.situacao} onChange={x => { const situacao = x.target.value as Situacao; por({ situacao, ...(situacao === 'retirado' && !v.retiradoEm && { retiradoEm: l.hoje }) }); }}>{Object.entries(SITUACOES).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}</Campo>}
    {v.situacao !== 'marcar' && <CamposMarcacao dados={l.dados} m={v.m} mudar={m => por({ m })} validade={f.guia?.validade} />}
    {v.situacao === 'retirado' && <CampoData rotulo="Resultado retirado em" valor={v.retiradoEm} mudar={retiradoEm => por({ retiradoEm })} />}
    <Campo rotulo="Preparo informado pelo laboratório">{i => <textarea id={i} rows={3} maxLength={2000} value={v.preparo} onChange={x => por({ preparo: x.target.value })} />}</Campo>
  </Modal>;
}

// ---- Editar guia
export function EditarGuia({ id }: { id: string }) {
  const l = useLoja(), g = l.dados.guias.find(x => x.id === id);
  const [ini] = useState(() => formGuia({ pacienteId: l.dados.pacientes.some(p => p.id === g?.pacienteId) ? g!.pacienteId : '', especialidade: g?.especialidade, medico: g?.medico, validade: g?.validade })), [v, setV] = useState(ini), [erro, setErro] = useState('');
  if (!g) return null;
  const exames = l.dados.exames.filter(e => e.guiaId === id);
  const salvar = () => {
    const e = erroGuia(v, l.dados); if (e) return setErro(e);
    l.mudar(d => { const a = aplicarGuia(v, d); return { ...a.dados, guias: a.dados.guias.map(x => x.id === id ? { ...x, ...a.campos } : x), exames: a.dados.exames.map(x => x.guiaId === id ? { ...x, silencio: '' } : x) }; }, 'Guia atualizada.');
    l.abrir(null);
  };
  return <Modal titulo="Dados da guia" aoFechar={() => l.abrir(null)} sujo={mudou(v, ini)} erro={erro} acoes={<>{g.temFoto && l.fotos[id] && <Botao onClick={() => l.abrir({ tipo: 'foto', id, daGuia: true })}>Ver foto</Botao>}<Botao tipo="principal" onClick={salvar}>Salvar</Botao></>}>
    <p>Vale para: <strong>{exames.map(e => e.nome).join(', ')}</strong></p>
    <CamposGuia dados={l.dados} v={v} mudar={x => { setV(x); setErro(''); }} />
  </Modal>;
}

// ---- Remarcar: novo exame, o antigo não muda
export function Remarcar({ id }: { id: string }) {
  const { l, f } = useFicha(id), [ini] = useState(() => ({ nome: f?.exame.nome ?? '', preparo: f?.exame.preparo ?? '', validade: '', comData: true, m: { ...marcacaoDe(l.dados, f?.exame), data: '', hora: '' } })), [v, setV] = useState(ini), [erro, setErro] = useState('');
  if (!f) return null;
  const por = (x: Partial<typeof v>) => { setV({ ...v, ...x }); setErro(''); };
  const salvar = () => {
    if (!v.nome.trim()) return setErro('Escreva o nome do exame.');
    if (v.validade && !dataOk(v.validade)) return setErro('Confira a validade da guia.');
    if (v.comData && erroMarcacao(v.m)) return setErro(erroMarcacao(v.m));
    const novoEx = novoId(), guiaId = novoId();
    l.mudar(d => {
      // Sem data ainda, o local anterior continua sugerido
      const a = v.comData ? aplicarMarcacao(v.m, d) : { dados: d, localId: f.exame.localId };
      return { ...a.dados, guias: [...a.dados.guias, { id: guiaId, pacienteId: f.guia?.pacienteId ?? '', especialidade: f.guia?.especialidade ?? '', medico: f.guia?.medico ?? '', validade: v.validade, temFoto: false }],
        exames: [...a.dados.exames, novoExame({ id: novoEx, guiaId, nome: v.nome.trim(), preparo: v.preparo.trim(), situacao: v.comData ? 'marcado' : 'marcar', data: v.comData ? v.m.data : '', hora: v.comData ? v.m.hora : '', localId: a.localId })] };
    }, 'Novo exame criado.');
    l.abrir(v.comData && v.m.data >= l.hoje ? { tipo: 'convite', id: novoEx } : null);
  };
  return <Modal titulo="Remarcar exame" aoFechar={() => l.abrir(null)} sujo={mudou(v, ini)} erro={erro} acoes={<Botao tipo="principal" onClick={salvar}>Criar novo exame</Botao>}>
    <p>Um novo exame será criado para <strong>{f.paciente?.nome || 'o mesmo paciente'}</strong>. O anterior continua em Concluídos.</p>
    <Texto rotulo="Exame" valor={v.nome} mudar={nome => por({ nome })} />
    <label className="marca"><input type="checkbox" checked={v.comData} onChange={() => por({ comData: !v.comData })} />Já tenho a nova data</label>
    {v.comData && <CamposMarcacao dados={l.dados} m={v.m} mudar={m => por({ m })} validade={v.validade} />}
    <CampoData rotulo="Validade da nova guia (se houver)" valor={v.validade} mudar={validade => por({ validade })} dica="Confira com o laboratório se você precisa de uma nova guia." />
    <Campo rotulo="Preparo informado pelo laboratório">{i => <textarea id={i} rows={3} maxLength={2000} value={v.preparo} onChange={x => por({ preparo: x.target.value })} />}</Campo>
  </Modal>;
}

// ---- Convite por e-mail
export function ConviteJanela({ id }: { id: string }) {
  const { l, f } = useFicha(id), [email, setEmail] = useState(f?.paciente?.email ?? ''), [mostrar, setMostrar] = useState(true), [erro, setErro] = useState(''), [copiado, setCopiado] = useState(false);
  if (!f) return null;
  const e = f.exame, estado = estadoConvite(e, f.local, l.hoje), cancelar = estado === 'cancelar', atualizar = estado === 'atualizar';
  const guardarEmail = () => { if (f.paciente && email.trim() !== f.paciente.email) l.mudar(d => ({ ...d, pacientes: d.pacientes.map(p => p.id === f.paciente!.id ? { ...p, email: email.trim() } : p) })); };
  const enviar = async () => {
    if (!emailOk(email)) return setErro('Confira o e-mail do paciente.');
    const { ics, convite } = gerarConvite(e, f.local, mostrar, !!f.consulta);
    const r = await entregarArquivo(new File([ics], `${cancelar ? 'cancelamento' : 'convite'}-${f.consulta ? 'consulta' : 'exame'}.ics`, { type: 'text/calendar' }), `${cancelar ? 'Cancelamento' : 'Convite'} ${f.consulta ? 'da consulta' : 'do exame'}`);
    if (r === 'desistiu') return;
    if (r === 'erro') return setErro('Não consegui criar o arquivo do convite.');
    guardarEmail();
    l.mudar(d => alterar(d, id, { convite }));
    l.avisar(r === 'baixou' ? 'Arquivo salvo. Anexe-o ao e-mail do paciente.' : 'Convite compartilhado.'); l.abrir(null);
  };
  return <Modal titulo={cancelar ? 'Avisar cancelamento' : atualizar ? 'Atualizar convite' : 'Convite por e-mail'} aoFechar={() => l.abrir(null)} erro={erro} acoes={<><Botao onClick={() => l.abrir(null)}>Agora não</Botao><Botao tipo="principal" onClick={enviar}>{cancelar ? 'Compartilhar cancelamento' : 'Compartilhar convite'}</Botao></>}>
    <h3>{e.nome}</h3><p className="paciente">{f.paciente?.nome || 'Paciente não informado'}</p>
    <p>{cancelar ? `Estava em ${br(e.convite!.data)} às ${e.convite!.hora}` : `${br(e.data)} às ${e.hora}`}{f.local && `, ${[f.local.nome, f.local.endereco].filter(Boolean).join(', ')}`}</p>
    <Texto rotulo="E-mail do paciente" type="email" inputMode="email" valor={email} mudar={x => { setEmail(x); setErro(''); setCopiado(false); }} />
    {email && <Acoes><Botao onClick={async () => { try { await navigator.clipboard.writeText(email.trim()); setCopiado(true); } catch { setErro('Não consegui copiar. Selecione o e-mail e copie.'); } }}>{copiado ? 'Copiado' : 'Copiar e-mail'}</Botao></Acoes>}
    <label className="marca"><input type="checkbox" checked={mostrar} onChange={() => setMostrar(!mostrar)} />{f.consulta ? 'Mostrar a especialidade no convite' : 'Mostrar o nome do exame no convite'}</label>
    <p className="dica">O app cria um arquivo de agenda com 1 hora de duração. Escolha o app de e-mail, cole o endereço do paciente e envie. {(atualizar || cancelar) && 'Algumas agendas não trocam o evento antigo sozinhas; nesse caso, o paciente precisa apagá-lo.'}</p>
  </Modal>;
}

// ---- Prazo de retorno
function CamposPrazo({ n, u, mudar }: { n: string; u: Unidade; mudar(n: string, u: Unidade): void }) {
  return <div className="dupla"><Texto rotulo="Retorno em" inputMode="numeric" valor={n} mudar={x => mudar(x.replace(/\D/g, '').slice(0, 3), u)} />
    <Campo rotulo="Unidade">{i => <select id={i} value={u} onChange={x => mudar(n, x.target.value as Unidade)}><option value="meses">meses</option><option value="dias">dias</option></select>}</Campo></div>;
}
const usePrazo = (pacienteId: string, especialidade: string) => {
  const l = useLoja(), r = l.dados.retornos.find(x => x.pacienteId === pacienteId && normalizar(x.especialidade) === normalizar(especialidade));
  const [n, setN] = useState(r ? String(r.quantidade) : ''), [u, setU] = useState<Unidade>(r?.unidade ?? 'meses');
  const aplicar = (d: typeof l.dados) => { const outros = d.retornos.filter(x => !(x.pacienteId === pacienteId && normalizar(x.especialidade) === normalizar(especialidade))); return { ...d, retornos: Number(n) > 0 ? [...outros, { pacienteId, especialidade, quantidade: Number(n), unidade: u, silencio: '' }] : outros }; };
  return { l, n, u, por: (a: string, b: Unidade) => { setN(a); setU(b); }, aplicar };
};
export function RetornoJanela({ pacienteId, especialidade }: { pacienteId: string; especialidade: string }) {
  const { l, n, u, por, aplicar } = usePrazo(pacienteId, especialidade);
  return <Modal titulo="Tempo de retorno" aoFechar={() => l.abrir(null)} acoes={<Botao tipo="principal" onClick={() => { l.mudar(aplicar, Number(n) > 0 ? 'Retorno salvo.' : 'Retorno removido.'); l.abrir(null); }}>Salvar</Botao>}>
    <h3>{especialidade}</h3><p className="paciente">{l.dados.pacientes.find(p => p.id === pacienteId)?.nome}</p>
    <CamposPrazo n={n} u={u} mudar={por} /><p className="dica">Use o prazo que o médico informou. Ele conta a partir da última consulta feita nesta especialidade. Deixe vazio para não acompanhar.</p>
  </Modal>;
}
export function Retirada({ id }: { id: string }) {
  const { l, f } = useFicha(id), [data, setData] = useState(l.hoje), [erro, setErro] = useState('');
  if (!f) return null;
  const salvar = () => {
    if (!dataOk(data) || data > l.hoje) return setErro('Informe uma data válida, até hoje.');
    if (f.exame.data && data < f.exame.data) return setErro('O resultado não pode ser retirado antes do exame.');
    l.mudar(d => ({ ...d, exames: d.exames.map(e => e.id === id ? { ...e, situacao: 'retirado' as const, retiradoEm: data, silencio: '' } : e) }), 'Exame concluído.'); l.abrir(null);
  };
  return <Modal titulo="Resultado retirado" aoFechar={() => l.abrir(null)} erro={erro} acoes={<Botao tipo="principal" onClick={salvar}>Concluir exame</Botao>}>
    <h3>{f.exame.nome}</h3><p className="paciente">{f.paciente?.nome || 'Paciente não informado'}</p>
    <CampoData rotulo="Quando retirou" valor={data} mudar={x => { setData(x); setErro(''); }} />
  </Modal>;
}

// ---- Consulta: nova, edição, marcação e remarcação
type PropsConsulta = { id?: string; marcar?: boolean; remarcar?: boolean; retorno?: boolean; daEscolha?: boolean; pacienteId?: string; especialidade?: string };
export function ConsultaJanela({ id, marcar, remarcar, retorno, daEscolha, pacienteId = '', especialidade = '' }: PropsConsulta) {
  const l = useLoja(), atual = l.dados.consultas.find(c => c.id === id), nova = !id || !!remarcar;
  const [ini] = useState(() => {
    const p = atual?.pacienteId ?? pacienteId, esp = atual?.especialidade ?? especialidade;
    const medico = atual?.medico ?? [...l.dados.guias, ...l.dados.consultas].filter(x => p && x.pacienteId === p && normalizar(x.especialidade) === normalizar(esp) && x.medico).at(-1)?.medico ?? '';
    return {
      g: formGuia({ pacienteId: l.dados.pacientes.some(x => x.id === p) ? p : '', especialidade: esp, medico }),
      tipo: (retorno || (remarcar && atual?.situacao === 'realizado') ? 'retorno' : atual?.tipo ?? '') as TipoConsulta,
      situacao: (nova ? (retorno || remarcar ? 'marcado' : 'marcar') : marcar ? 'marcado' : atual?.situacao ?? 'marcar') as Situacao,
      m: remarcar ? { ...marcacaoDe(l.dados, atual), data: '', hora: '' } : marcacaoDe(l.dados, atual),
    };
  });
  const [v, setV] = useState(ini), [erro, setErro] = useState('');
  if (id && !atual) return null;
  const por = (x: Partial<typeof v>) => { setV({ ...v, ...x }); setErro(''); };
  const passada = v.situacao === 'realizado' || v.situacao === 'cancelado', comData = v.situacao !== 'marcar' && (v.situacao !== 'cancelado' || !!v.m.data);
  const salvar = () => {
    const e = erroGuia(v.g, l.dados) || (!v.tipo && 'Informe se é a primeira consulta ou um retorno.') || (v.situacao === 'cancelado' ? v.m.data && !dataOk(v.m.data) && erroMarcacao(v.m, { consulta: true }) : comData && erroMarcacao(v.m, { consulta: true, passada }));
    if (e) return setErro(e);
    if (v.situacao === 'realizado' && v.m.data > l.hoje) return setErro('Uma consulta realizada não pode ter data futura.');
    let salva!: Consulta, local = l.dados.locais[0];
    l.mudar(d => {
      const g = aplicarGuia(v.g, d), a = comData ? aplicarMarcacao(v.m, g.dados) : { dados: g.dados, localId: remarcar ? v.m.localId : '' };
      salva = { id: nova ? novoId() : id!, pacienteId: g.campos.pacienteId, especialidade: g.campos.especialidade, medico: g.campos.medico, tipo: v.tipo, situacao: v.situacao, data: comData ? v.m.data : '', hora: comData ? v.m.hora : '', localId: a.localId, silencio: '', ...(!nova && atual?.convite && { convite: atual.convite }) };
      local = a.dados.locais.find(x => x.id === salva.localId);
      return { ...a.dados, consultas: nova ? [...a.dados.consultas, salva] : a.dados.consultas.map(c => c.id === id ? salva : c) };
    }, nova ? 'Consulta salva.' : 'Consulta atualizada.');
    const f = fichas({ ...l.dados, consultas: [salva], exames: [] })[0]!, est = estadoConvite(f.exame, local, l.hoje);
    // Consulta que acabou de ser concluída: hora de informar o retorno
    if (salva.situacao === 'realizado' && (nova || atual?.situacao !== 'realizado')) return l.abrir({ tipo: 'retorno', pacienteId: salva.pacienteId, especialidade: salva.especialidade });
    l.abrir(est && est !== 'ok' && (nova || mudou(v, ini) || marcar) ? { tipo: 'convite', id: salva.id } : null);
  };
  const excluir = () => { l.mudar(d => ({ ...d, consultas: d.consultas.filter(c => c.id !== id) }), 'Consulta excluída.'); l.abrir(null); };
  return <Modal titulo={remarcar ? 'Remarcar consulta' : nova ? 'Nova consulta' : marcar ? 'Marcar consulta' : 'Editar consulta'} aoFechar={() => l.abrir(null)} aoVoltar={() => l.abrir(daEscolha ? { tipo: 'novo' } : null)} sujo={mudou(v, ini)} erro={erro}
    acoes={<>{!nova && !marcar && <Botao tipo="perigo" onClick={excluir}>Excluir</Botao>}<Botao tipo="principal" onClick={salvar}>Salvar consulta</Botao></>}>
    {remarcar && <p>Uma nova consulta será criada. A anterior continua em Concluídos.</p>}
    <CamposGuia consulta dados={l.dados} v={v.g} mudar={g => por({ g })} />
    <fieldset><legend>Tipo de consulta (obrigatório)</legend><div className="lado">{(['primeira', 'retorno'] as const).map(k => <label className="marca" key={k}><input type="radio" name="tipo-consulta" checked={v.tipo === k} onChange={() => por({ tipo: k })} />{TIPOS_CONSULTA[k]}</label>)}</div></fieldset>
    {!marcar && <Campo rotulo="Situação">{i => <select id={i} value={v.situacao} onChange={x => por({ situacao: x.target.value as Situacao })}>{Object.entries(SITUACOES_CONSULTA).filter(([k]) => !nova || k !== 'cancelado').map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select>}</Campo>}
    {v.situacao !== 'marcar' && <CamposMarcacao consulta passada={passada} dados={l.dados} m={v.m} mudar={m => por({ m })} />}
  </Modal>;
}

// ---- Mapa e foto
export function MapaJanela({ id }: { id: string }) {
  const { l, f } = useFicha(id), x = f?.local;
  if (!x || x.lat === undefined || x.lon === undefined) return null;
  return <Modal titulo={f.consulta ? 'Local da consulta' : 'Local do exame'} aoFechar={() => l.abrir(null)} acoes={<a className="botao principal" target="_blank" rel="noopener" href={`https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lon}#map=17/${x.lat}/${x.lon}`}>Abrir mapa completo</a>}>
    <h3>{x.nome || 'Local'}</h3><p>{x.endereco}</p>{x.telefone && <p>Telefone: <a href={`tel:${x.telefone.replace(/[^\d+]/g, '')}`}>{x.telefone}</a></p>}<Mapa lat={x.lat} lon={x.lon} />
  </Modal>;
}
export function FotoJanela({ id, daGuia }: { id: string; daGuia?: boolean }) { const l = useLoja(); return <Modal titulo="Foto da guia" aoFechar={() => l.abrir(null)} aoVoltar={() => l.abrir(daGuia ? { tipo: 'guia', id } : null)}><img src={l.fotos[id]} alt="Foto da guia" className="foto inteira" /></Modal>; }

