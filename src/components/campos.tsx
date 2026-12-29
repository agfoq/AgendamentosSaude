'use client';
import { useRef, useState } from 'react';
import { dataOk, horaOk } from '@/lib/datas';
import { ESPECIALIDADES, EXAMES } from '@/lib/listas';
import { foraDaValidade } from '@/lib/regras';
import { normalizar, novoId, type Dados, type Local, type Paciente } from '@/lib/tipos';
import { Botao, Campo, CampoData, CampoHora, Texto } from './base';

// ---- Paciente e guia
export interface FormGuia { pacienteId: string; novoNome: string; novoEmail: string; especialidade: string; medico: string; validade: string }
export const formGuia = (x: Partial<FormGuia> = {}): FormGuia => ({ pacienteId: '', novoNome: '', novoEmail: '', especialidade: '', medico: '', validade: '', ...x });
export const emailOk = (e: string) => !e.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

export function CamposGuia({ dados, v, mudar, consulta = false }: { consulta?: boolean; dados: Dados; v: FormGuia; mudar(x: FormGuia): void }) {
  const novo = v.pacienteId === 'novo' || !dados.pacientes.length;
  return <>
    {!!dados.pacientes.length && <Campo rotulo="Paciente (obrigatório)">{id => <select id={id} value={v.pacienteId} onChange={e => mudar({ ...v, pacienteId: e.target.value })}>
      <option value="">Escolha o paciente</option>{dados.pacientes.map(p => <option key={p.id} value={p.id}>{p.nome}</option>)}<option value="novo">Cadastrar outro paciente</option></select>}</Campo>}
    {novo && <><Texto rotulo="Nome do paciente (obrigatório)" valor={v.novoNome} mudar={novoNome => mudar({ ...v, novoNome })} />
      <Texto rotulo="E-mail do paciente" type="email" inputMode="email" valor={v.novoEmail} mudar={novoEmail => mudar({ ...v, novoEmail })} dica="Usado só para o convite." /></>}
    <CampoEspecialidade dados={dados} valor={v.especialidade} mudar={especialidade => mudar({ ...v, especialidade })} />
    <Texto rotulo={consulta ? 'Nome do médico(a)' : 'Médico(a) que pediu'} valor={v.medico} mudar={medico => mudar({ ...v, medico })} />
    {!consulta && <CampoData rotulo="Validade da guia (se houver)" valor={v.validade} mudar={validade => mudar({ ...v, validade })} />}
  </>;
}
export const especialidadesDe = (d: Dados) => [...new Map([...ESPECIALIDADES, ...d.guias.map(g => g.especialidade), ...d.consultas.map(c => c.especialidade)].filter(Boolean).reverse().map(e => [normalizar(e), e])).values()].sort((a, b) => a.localeCompare(b, 'pt-BR'));
export function CampoEspecialidade({ dados, valor, mudar }: { dados: Dados; valor: string; mudar(v: string): void }) {
  return <Campo rotulo="Especialidade médica (obrigatória)">{id => <><input id={id} list={`${id}l`} value={valor} onChange={e => mudar(e.target.value)} autoComplete="off" maxLength={80} /><datalist id={`${id}l`}>{especialidadesDe(dados).map(e => <option key={e} value={e} />)}</datalist></>}</Campo>;
}
export function erroGuia(v: FormGuia, d: Dados) {
  const novo = v.pacienteId === 'novo' || !d.pacientes.length;
  if (novo ? !v.novoNome.trim() : !v.pacienteId) return 'Informe o paciente.';
  if (novo && !emailOk(v.novoEmail)) return 'Confira o e-mail do paciente.';
  if (!v.especialidade.trim()) return 'Informe a especialidade médica.';
  if (v.validade && !dataOk(v.validade)) return 'Confira a validade da guia.';
  return '';
}
/** Usa o paciente existente quando o nome digitado já está cadastrado. */
export function aplicarGuia(v: FormGuia, d: Dados): { dados: Dados; campos: { pacienteId: string; especialidade: string; medico: string; validade: string } } {
  let dados = d, pacienteId = v.pacienteId;
  if (pacienteId === 'novo' || !d.pacientes.length) {
    const nome = v.novoNome.trim().replace(/\s+/g, ' '), email = v.novoEmail.trim(), igual = d.pacientes.find(p => normalizar(p.nome) === normalizar(nome));
    const p: Paciente = igual ? { ...igual, email: igual.email || email } : { id: novoId(), nome, email };
    pacienteId = p.id; dados = { ...d, pacientes: igual ? d.pacientes.map(x => x.id === p.id ? p : x) : [...d.pacientes, p] };
  }
  const digitada = v.especialidade.trim().replace(/\s+/g, ' '), especialidade = especialidadesDe(d).find(e => normalizar(e) === normalizar(digitada)) ?? digitada;
  return { dados, campos: { pacienteId, especialidade, medico: v.medico.trim(), validade: v.validade } };
}

// ---- Exames com checkboxes
export function SeletorExames({ dados, marcados, mudar }: { dados: Dados; marcados: string[]; mudar(v: string[]): void }) {
  const [busca, setBusca] = useState('');
  const todos = [...new Map([...EXAMES, ...dados.exames.map(e => e.nome), ...marcados].map(n => [normalizar(n), n])).values()];
  const t = normalizar(busca), visiveis = todos.filter(n => normalizar(n).includes(t)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const alternar = (n: string) => mudar(marcados.includes(n) ? marcados.filter(x => x !== n) : [...marcados, n]);
  const novo = busca.trim().replace(/\s+/g, ' ');
  return <fieldset><legend>Exames pedidos na guia</legend>
    <Texto rotulo="Procurar ou escrever um exame" valor={busca} mudar={setBusca} />
    {t && !todos.some(n => normalizar(n) === t) && <div className="acoes"><Botao onClick={() => { mudar([...marcados, novo]); setBusca(''); }}>Adicionar “{novo}”</Botao></div>}
    <div className="opcoes" tabIndex={0} role="group" aria-label="Lista de exames">{visiveis.map(n => <label className="marca" key={n}><input type="checkbox" checked={marcados.includes(n)} onChange={() => alternar(n)} />{n}</label>)}</div>
    <p className="dica" aria-live="polite">{marcados.length ? `${marcados.length} selecionado${marcados.length > 1 ? 's' : ''}: ${marcados.join(', ')}` : 'Selecione um ou mais exames.'}</p>
  </fieldset>;
}

// ---- Data, hora e local
export interface Marcacao { data: string; hora: string; temEndereco: '' | 'sim' | 'nao'; localId: string; nome: string; endereco: string; telefone: string; lat?: number; lon?: number }
export function marcacaoDe(d: Dados, e?: { data: string; hora: string; localId: string }): Marcacao {
  const l = d.locais.find(x => x.id === e?.localId);
  return { data: e?.data ?? '', hora: e?.hora ?? '', temEndereco: l?.endereco ? 'sim' : l || e?.data ? 'nao' : '', localId: l?.id ?? '', nome: l?.nome ?? '', endereco: l?.endereco ?? '', telefone: l?.telefone ?? '', lat: l?.lat, lon: l?.lon };
}
/** Consulta já feita dispensa hora e endereço; o nome do lugar é sempre obrigatório. */
export function erroMarcacao(m: Marcacao, { consulta = false, passada = false } = {}) {
  if (!dataOk(m.data)) return `Informe uma data válida para ${consulta ? 'a consulta' : 'o exame'}.`;
  if (!passada && !horaOk(m.hora)) return `Informe também a hora ${consulta ? 'da consulta' : 'do exame'}.`;
  if (!m.nome.trim()) return `Informe o nome ${consulta ? 'da clínica' : 'do laboratório ou clínica'}.`;
  if (!passada && !m.temEndereco) return 'Responda se você tem o endereço.';
  if (m.temEndereco === 'sim' && !m.endereco.trim()) return 'Escreva o endereço ou responda "Ainda não".';
  return '';
}
export function aplicarMarcacao(m: Marcacao, d: Dados): { dados: Dados; localId: string } {
  const nome = m.nome.trim(), endereco = m.temEndereco === 'sim' ? m.endereco.trim() : '', telefone = m.telefone.trim();
  if (!nome && !endereco) return { dados: d, localId: '' };
  const coord = m.temEndereco === 'sim' && m.lat !== undefined && m.lon !== undefined ? { lat: m.lat, lon: m.lon } : {};
  const igual = d.locais.find(l => l.id === m.localId) ?? d.locais.find(l => normalizar(l.nome) === normalizar(nome) && (normalizar(l.endereco) === normalizar(endereco) || (nome && (m.temEndereco !== 'sim' || !l.endereco))));
  if (igual) {
    // "Ainda não tenho" não apaga o endereço de um local já cadastrado
    const l: Local = m.temEndereco === 'sim' ? { id: igual.id, nome, endereco, telefone, ...coord } : igual.endereco ? igual : { ...igual, nome: nome || igual.nome };
    return { dados: { ...d, locais: d.locais.map(x => x.id === l.id ? l : x) }, localId: l.id };
  }
  const l: Local = { id: novoId(), nome, endereco, telefone, ...coord };
  return { dados: { ...d, locais: [...d.locais, l] }, localId: l.id };
}
export function CamposMarcacao({ dados, m, mudar, validade, consulta = false, passada = false }: { dados: Dados; m: Marcacao; mudar(x: Marcacao): void; validade?: string; consulta?: boolean; passada?: boolean }) {
  const escolher = (id: string) => { const l = dados.locais.find(x => x.id === id); mudar({ ...marcacaoDe(dados, { data: m.data, hora: m.hora, localId: id }), temEndereco: l ? (l.endereco ? 'sim' : 'nao') : '' }); };
  const grupo = useRef(novoId()).current, usos = [...dados.exames, ...dados.consultas].filter(e => e.localId && e.localId === m.localId).length;
  return <>
    <div className="dupla"><CampoData rotulo={consulta ? 'Data da consulta' : 'Data do exame'} valor={m.data} mudar={data => mudar({ ...m, data })} /><CampoHora rotulo={passada ? 'Hora (se lembrar)' : 'Hora'} valor={m.hora} mudar={hora => mudar({ ...m, hora })} /></div>
    {foraDaValidade(m.data, validade) && <p className="erro">Atenção: a data é depois da validade da guia.</p>}
    {m.data && <>
      {!!dados.locais.length && <Campo rotulo="Local já cadastrado">{id => <select id={id} value={m.localId} onChange={e => escolher(e.target.value)}><option value="">Outro local</option>{dados.locais.map(l => <option key={l.id} value={l.id}>{[l.nome, l.endereco].filter(Boolean).join(', ')}</option>)}</select>}</Campo>}
      <Texto rotulo={`Nome ${consulta ? 'da clínica' : 'do laboratório ou clínica'} (obrigatório)`} valor={m.nome} mudar={nome => mudar({ ...m, nome })} />
      <fieldset><legend>Você tem o endereço?</legend>
        <div className="lado">{([['sim', 'Sim'], ['nao', 'Ainda não']] as const).map(([k, r]) => <label className="marca" key={k}><input type="radio" name={grupo} checked={m.temEndereco === k} onChange={() => mudar(k === 'nao' ? { ...m, temEndereco: k, localId: '', endereco: '', telefone: '', lat: undefined, lon: undefined } : { ...m, temEndereco: k })} />{r}</label>)}</div>
        {m.temEndereco === 'sim' && <CamposLocal semNome v={m} mudar={x => mudar({ ...m, ...x })} />}
        {m.temEndereco === 'nao' && !passada && <p className="dica">Tudo bem, dá para salvar. O endereço vai aparecer nos avisos até ser preenchido.</p>}
      </fieldset>
      {usos > 1 && <p className="dica">Mudar este local altera os {usos} agendamentos que o usam.</p>}
    </>}
  </>;
}

type FormLocal = Pick<Marcacao, 'nome' | 'endereco' | 'telefone' | 'lat' | 'lon'>;
interface Achado { display_name: string; lat: string; lon: string }
export function CamposLocal({ v, mudar, semNome = false }: { semNome?: boolean; v: FormLocal; mudar(x: FormLocal): void }) {
  const [achados, setAchados] = useState<Achado[]>([]), [msg, setMsg] = useState(''), [buscando, setBuscando] = useState(false), vez = useRef(0);
  const { nome, endereco, telefone, lat, lon } = v;
  async function buscar() {
    const n = ++vez.current; setBuscando(true); setMsg('Buscando…'); setAchados([]);
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q: endereco.trim(), format: 'jsonv2', limit: '4', countrycodes: 'br', 'accept-language': 'pt-BR' })}`, { signal: AbortSignal.timeout(15_000) });
      if (!r.ok) throw new Error(String(r.status));
      const l = await r.json() as Achado[]; if (n !== vez.current) return;
      setAchados(l); setMsg(l.length ? 'Escolha o lugar certo:' : 'Não encontrei. Tente só rua, número, bairro e cidade.');
    } catch { if (n === vez.current) setMsg('A busca não funcionou agora. Você pode salvar assim e tentar depois.'); }
    if (n === vez.current) setBuscando(false);
  }
  return <>
    {!semNome && <Texto rotulo="Nome do local (obrigatório)" valor={nome} mudar={x => mudar({ nome: x, endereco, telefone, lat, lon })} />}
    <Texto rotulo="Endereço" valor={endereco} mudar={x => { vez.current++; setBuscando(false); setAchados([]); setMsg(''); mudar({ nome, endereco: x, telefone, lat: undefined, lon: undefined }); }} dica="Rua, número, bairro e cidade." />
    <div className="acoes">{lat !== undefined && <span className="certo">Localização gravada</span>}<Botao disabled={buscando || endereco.trim().length < 5} onClick={buscar}>Buscar no mapa</Botao></div>
    <p className="dica">A busca envia só o endereço ao OpenStreetMap, um serviço de mapas gratuito.</p>
    {msg && <p role="status">{msg}</p>}
    {achados.map((a, i) => <Botao key={i} className="achado" onClick={() => { mudar({ nome, endereco, telefone, lat: Number(a.lat), lon: Number(a.lon) }); setAchados([]); setMsg(''); }}>{a.display_name}</Botao>)}
    <Texto rotulo="Telefone do local" type="tel" inputMode="tel" valor={telefone} mudar={x => mudar({ nome, endereco, telefone: x, lat, lon })} />
  </>;
}
