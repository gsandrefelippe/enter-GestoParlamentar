import { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, RefreshCw, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { formatarData, linhaParaRegistro, modeloCsv, parseCsv, type LinhaImportada } from '@/lib/mandate';

type Props = { onSaved: () => void; ultimaAtualizacao: string | null; versaoPublicada?: string | null };

export default function WeeklyImport({ onSaved, ultimaAtualizacao, versaoPublicada }: Props) {
  const [linhas, setLinhas] = useState<LinhaImportada[]>([]);
  const [avisos, setAvisos] = useState<string[]>([]);
  const [erros, setErros] = useState<string[]>([]);
  const [nomeArquivo, setNomeArquivo] = useState('');
  const [substituicoes, setSubstituicoes] = useState<string[]>([]);
  const [salvando, setSalvando] = useState(false);
  const [concluido, setConcluido] = useState('');

  async function selecionar(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;
    setConcluido('');
    setErros([]);
    setAvisos([]);
    setLinhas([]);
    setSubstituicoes([]);
    const texto = await arquivo.text();
    const resultado = parseCsv(texto);
    setNomeArquivo(arquivo.name);
    if (!resultado.ok) { setErros(resultado.erros); return; }
    setAvisos(resultado.avisos);
    setLinhas(resultado.linhas);

    const { data } = await supabase
      .from('atualizacoes_mandato')
      .select('semana, regiao')
      .in('semana', [...new Set(resultado.linhas.map(item => item.semana))]);
    const existentes = new Set((data ?? []).map(item => `${item.semana}|${item.regiao}`));
    const conflitos = resultado.linhas
      .filter(item => existentes.has(`${item.semana}|${item.regiao}`))
      .map(item => `${formatarData(item.semana)} · ${item.regiao}`);
    if (conflitos.length) setSubstituicoes(conflitos);
  }

  async function importar() {
    setSalvando(true);
    setErros([]);
    const agora = new Date().toISOString();
    const registros = linhas.map(linha => linhaParaRegistro(linha, agora));
    const { error } = await supabase.from('atualizacoes_mandato').upsert(registros, { onConflict: 'semana,regiao' });
    setSalvando(false);
    if (error) { setErros(['Não foi possível gravar a planilha. Nenhum dado foi alterado.']); return; }
    setConcluido(`${linhas.length} período(s) importado(s) com sucesso.`);
    setLinhas([]);
    setSubstituicoes([]);
    onSaved();
  }

  function baixarModelo() {
    const blob = new Blob([modeloCsv()], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'modelo-atualizacao-semanal.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  return <div className="admin-tab">
    <div className="admin-row"><div><h3>Atualização semanal</h3><p>Envie um único CSV para atualizar indicadores, produção, plenário e destinação das emendas.</p></div><button className="ghost-button" onClick={baixarModelo}><Download size={14}/> Baixar modelo</button></div>
    <div className="admin-meta"><span>Última atualização em: <strong>{ultimaAtualizacao ? formatarData(ultimaAtualizacao) : 'nenhuma importação concluída'}</strong></span></div>
    {versaoPublicada && <div className="admin-warn-box"><p><strong>Atenção:</strong> o painel público exibe a versão {versaoPublicada}. A planilha atualiza os dados-base, mas não altera a semana publicada até você ativar outra versão na linha do tempo.</p></div>}
    <label className="upload-zone"><Upload size={20}/><strong>Selecionar arquivo CSV</strong><span>Colunas: semana, regiao, secao, serie, mes, valor</span><input type="file" accept=".csv,text/csv" onChange={selecionar}/></label>
    {erros.length > 0 && <div className="admin-error-box" role="alert"><AlertCircle size={15}/><div>{erros.map(item => <p key={item}>{item}</p>)}</div></div>}
    {avisos.length > 0 && <div className="admin-warn-box">{avisos.map(item => <p key={item}>{item}</p>)}</div>}
    {linhas.length > 0 && <div className="admin-preview">
      <div className="preview-head"><strong>{nomeArquivo}</strong><span>{linhas.length} período(s) · {linhas.reduce((soma, item) => soma + Object.values(item.indicadores).filter(Boolean).length, 0)} indicadores</span></div>
      <table><thead><tr><th>Semana</th><th>Região</th><th>Produção</th><th>Plenário</th><th>Destinação</th></tr></thead><tbody>{linhas.map(item => <tr key={`${item.semana}|${item.regiao}`}><td>{formatarData(item.semana)}</td><td>{item.regiao}</td><td>{Object.keys(item.producao).length}</td><td>{Object.keys(item.plenario).length}</td><td>{Object.keys(item.destinacao).length}</td></tr>)}</tbody></table>
      {substituicoes.length > 0 && <div className="admin-warn-box"><p><strong>Atenção:</strong> estes períodos já existem e serão substituídos: {substituicoes.join('; ')}.</p></div>}
      <button className="admin-submit" onClick={() => void importar()} disabled={salvando}>{salvando ? 'Importando…' : substituicoes.length ? 'Confirmar e substituir' : 'Confirmar importação'}</button>
    </div>}
    {concluido && <div className="admin-ok"><CheckCircle2 size={15}/> {concluido}</div>}
    <div className="admin-help"><RefreshCw size={14}/><div><strong>Como preencher</strong><p>Use uma linha por informação. <code>secao</code> aceita indicador, producao, plenario ou destinacao. Em <code>indicador</code>, use serie projetos_apresentados, em_tramitacao, participacoes_plenario ou emendas_destinadas. Em <code>destinacao</code>, use saude, educacao, infraestrutura ou assistencia_social com o valor em reais.</p></div></div>
  </div>;
}
