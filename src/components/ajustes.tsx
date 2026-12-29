'use client';
import { useState } from 'react';
import { baixar } from '@/lib/arquivos';
import { FONTES, fonteAtual, mudarFonte, mudarTema, TEMAS, temaAtual } from '@/lib/aparencia';
import { gerarCopia, lerCopia } from '@/lib/copia';
import { useLoja } from '@/lib/loja';
import type { Escolha, Local, Paciente } from '@/lib/tipos';
import { Acoes, Botao, Modal, Texto } from './base';
import { CamposLocal, emailOk } from './campos';

export const OPCOES: [Escolha, string, string][] = [
  ['sem-foto', 'Salvar sem a foto (sugerido)', 'Guarda paciente, exame, médico, data, local e preparo. A foto da guia é apagada ao salvar.'],
  ['com-foto', 'Salvar com a foto', 'Guarda também a foto, que pode mostrar CPF, carteirinha e diagnóstico.'],
  ['nao', 'Não salvar', 'Tudo some ao fechar o app, e não há avisos na próxima abertura.'],
];
export const OpcoesSalvar = ({ valor, mudar }: { valor: Escolha; mudar(e: Escolha): void }) => <div className="escolhas" role="radiogroup" aria-label="Armazenamento">{OPCOES.map(([k, t, d]) => <label key={k} className={valor === k ? 'ativa' : ''}><input type="radio" name="salvar" checked={valor === k} onChange={() => mudar(k)} /><span><strong>{t}</strong><br />{d}</span></label>)}</div>;

export function Ajustes() {
  const l = useLoja(), d = l.dados, [tema, setTema] = useState(temaAtual), [fonte, setFonte] = useState(fonteAtual), [nova, setNova] = useState<Escolha>(l.escolha!), [pac, setPac] = useState<Paciente | null>(null), [loc, setLoc] = useState<Local | null>(null), [erro, setErro] = useState('');
  const [copia, setCopia] = useState<ReturnType<typeof lerCopia> | null>(null);
  const fechar = () => l.abrir(null);
  if (pac) return <Modal key="p" titulo="Paciente" aoFechar={fechar} aoVoltar={() => { setPac(null); setErro(''); }} erro={erro} acoes={<Botao tipo="principal" onClick={() => {
    if (!pac.nome.trim()) return setErro('Informe o nome.'); if (!emailOk(pac.email)) return setErro('Confira o e-mail.');
    l.mudar(x => ({ ...x, pacientes: x.pacientes.map(p => p.id === pac.id ? { ...pac, nome: pac.nome.trim(), email: pac.email.trim() } : p) }), 'Paciente atualizado.'); setPac(null); setErro('');
  }}>Salvar</Botao>}><Texto rotulo="Nome" valor={pac.nome} mudar={nome => setPac({ ...pac, nome })} /><Texto rotulo="E-mail" type="email" inputMode="email" valor={pac.email} mudar={email => setPac({ ...pac, email })} /></Modal>;
  if (loc) return <Modal key="l" titulo="Local" aoFechar={fechar} aoVoltar={() => { setLoc(null); setErro(''); }} erro={erro} acoes={<Botao tipo="principal" onClick={() => {
    if (!loc.nome.trim()) return setErro('Informe o nome do local.');
    l.mudar(x => ({ ...x, locais: x.locais.map(p => p.id === loc.id ? { ...loc, nome: loc.nome.trim(), endereco: loc.endereco.trim(), telefone: loc.telefone.trim() } : p) }), 'Local atualizado.'); setLoc(null); setErro('');
  }}>Salvar</Botao>}><CamposLocal v={loc} mudar={x => setLoc({ id: loc.id, ...x })} /></Modal>;
  return <Modal key="a" titulo="Ajustes" aoFechar={fechar} erro={erro}>
    <h3>Aparência</h3><div className="filtros" role="group" aria-label="Tema">{TEMAS.map(([k, t]) => <button type="button" key={k} aria-pressed={tema === k} onClick={() => { mudarTema(k); setTema(k); }}>{t}</button>)}</div>
    <h3>Tamanho da letra</h3><div className="filtros" role="group" aria-label="Tamanho da letra">{FONTES.map(([k, t]) => <button type="button" key={k} aria-pressed={fonte === k} onClick={() => { mudarFonte(k); setFonte(k); }}>{t}</button>)}</div>
    <h3>Pacientes</h3><ul className="linhas">{d.pacientes.map(p => { const uso = d.guias.some(g => g.pacienteId === p.id) || d.consultas.some(c => c.pacienteId === p.id); return <li key={p.id}><span><strong>{p.nome}</strong><br />{p.email || 'Sem e-mail'}</span><Acoes>{!uso && <Botao tipo="perigo" onClick={() => l.mudar(x => ({ ...x, pacientes: x.pacientes.filter(y => y.id !== p.id), retornos: x.retornos.filter(r => r.pacienteId !== p.id) }), 'Paciente excluído.')}>Excluir</Botao>}<Botao onClick={() => setPac(p)}>Editar</Botao></Acoes></li>; })}</ul>{!d.pacientes.length && <p className="dica">São cadastrados junto com a guia ou a consulta.</p>}
    <h3>Locais</h3><ul className="linhas">{d.locais.map(p => <li key={p.id}><span><strong>{p.nome || p.endereco}</strong><br />{p.nome && (p.endereco || 'Sem endereço')}</span><Acoes>{![...d.exames, ...d.consultas].some(e => e.localId === p.id) && <Botao tipo="perigo" onClick={() => l.mudar(x => ({ ...x, locais: x.locais.filter(y => y.id !== p.id) }), 'Local excluído.')}>Excluir</Botao>}<Botao onClick={() => setLoc(p)}>Editar</Botao></Acoes></li>)}</ul>{!d.locais.length && <p className="dica">São cadastrados ao marcar um exame ou uma consulta.</p>}
    <h3>Cópia de segurança</h3><p className="dica">Guarde o arquivo em um lugar seu. Ele contém dados de saúde e não deve ser enviado ao GitHub.</p>
    <Acoes><label className="botao secundario arquivo">Restaurar cópia<input type="file" accept=".json,application/json" onChange={async e => { const a = e.target.files?.[0]; e.target.value = ''; if (!a) return; try { setCopia(lerCopia(await a.text())); setErro(''); } catch { setErro('Este arquivo não é uma cópia deste app.'); } }} /></label>
      <Botao tipo="principal" onClick={() => baixar(new File([gerarCopia(d, l.fotos)], `agendamentos-de-saude-${l.hoje}.json`, { type: 'application/json' })).catch(() => setErro('A cópia não foi salva.'))}>Salvar cópia</Botao></Acoes>
    {copia && <div className="alerta" role="alert"><p>A cópia tem {copia.dados.exames.length} exame(s) e {copia.dados.consultas.length} consulta(s). Ela substitui os {d.exames.length} exame(s) e as {d.consultas.length} consulta(s) que estão aqui.</p><Acoes><Botao onClick={() => setCopia(null)}>Cancelar</Botao><Botao tipo="principal" onClick={() => { l.restaurar(copia.dados, copia.fotos); fechar(); }}>Substituir</Botao></Acoes></div>}
    <h3>Armazenamento</h3><OpcoesSalvar valor={nova} mudar={setNova} />
    {nova !== l.escolha && <div className="alerta" role="alert"><p>{nova === 'nao' ? 'Tudo o que está guardado neste aparelho será apagado agora. Os dados ficam na tela só até você fechar o app.' : nova === 'sem-foto' ? 'As fotos guardadas serão apagadas. Os demais dados continuam.' : 'As próximas fotos serão guardadas neste aparelho.'}</p><Acoes><Botao onClick={() => setNova(l.escolha!)}>Cancelar</Botao><Botao tipo={nova === 'nao' ? 'perigo' : 'principal'} onClick={async () => { await l.escolher(nova); l.avisar('Armazenamento atualizado.'); fechar(); }}>{nova === 'nao' ? 'Apagar e não salvar' : 'Confirmar'}</Botao></Acoes></div>}
    <p className="dica">O app organiza informações. Ele não interpreta exames nem substitui orientação médica.</p>
  </Modal>;
}
