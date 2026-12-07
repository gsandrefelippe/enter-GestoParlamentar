import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeftRight, CalendarRange, CheckCircle2, Clock3, Eraser, Eye, Loader2, Save, Sparkles, Upload, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { chamarIA } from '@/lib/mandate-api';
import { extrairTextoDoArquivo } from '@/lib/mandate-docs';
import { AREAS, formatarData, formatarDataHora, formatarMoeda, formatarNumero, type DestinacaoItem, type Indicadores, type Obra, type PlenarioPonto, type ProducaoPonto, type Recorte } from '@/lib/mandate';
import { compararVersoes, dataDaSemana, resumoSnapshot, rotuloSemana, semanasDoAno, type SnapshotPainel, type VersaoPainel } from '@/lib/mandate-versions';

type Props = { obras: Obra[]; recortes: Recorte[]; onSaved: () => void };

type Extracao = {
  indicadores: Indicadores;
  producao: ProducaoPonto[];
  plenario: PlenarioPonto[];
  destinacao: DestinacaoItem[];
  emendas: Omit<Obra, 'id' | 'etapas'>[];
  resumo: string;
  observacoes: string[];
};

const numero = (valor: unknown) => {
  const convertido = Number(valor);
  return Number.isFinite(convertido) && convertido >= 0 ? convertido : 0;
};

function normalizar(dados: Record<string, unknown>): Extracao {
  const indicadores = (dados.indicadores ?? {}) as Record<string, unknown>;
  const producao = Array.isArray(dados.producao) ? dados.producao : [];
  const plenario = Array.isArray(dados.plenario) ? dados.plenario : [];
  const destinacao = Array.isArray(dados.destinacao) ? dados.destinacao : [];
  const emendas = Array.isArray(dados.emendas) ? dados.emendas : [];
  return {
    indicadores: {
      projetos_apresentados: numero(indicadores.projetos_apresentados),
      em_tramitacao: numero(indicadores.em_tramitacao),
      participacoes_plenario: numero(indicadores.participacoes_plenario),
      emendas_destinadas: numero(indicadores.emendas_destinadas),
    },
    producao: producao.map((item: Record<string, unknown>) => ({ mes: String(item.mes ?? ''), valor: numero(item.valor) })).filter(item => item.mes),
    plenario: plenario.map((item: Record<string, unknown>) => ({ mes: String(item.mes ?? ''), votacoes: numero(item.votacoes), pronunciamentos: numero(item.pronunciamentos), debates: numero(item.debates) })).filter(item => item.mes),
    destinacao: destinacao.map((item: Record<string, unknown>) => ({ area: String(item.area ?? ''), valor: numero(item.valor) })).filter(item => AREAS.includes(item.area as (typeof AREAS)[number])),
    emendas: emendas.map((item: Record<string, unknown>) => ({
      titulo: String(item.titulo ?? 'Emenda sem título'),
      area: String(item.area ?? 'Infraestrutura'),
      localidade: item.localidade ? String(item.localidade) : null,
      regiao: item.regiao ? String(item.regiao) : null,
      valor: numero(item.valor),
      responsavel: item.responsavel ? String(item.responsavel) : null,
      status: ['planejada', 'em_execucao', 'concluida'].includes(String(item.status)) ? String(item.status) : 'em_execucao',
    })),
    resumo: String(dados.resumo ?? ''),
    observacoes: Array.isArray(dados.observacoes) ? dados.observacoes.map(String) : [],
  };
}

export default function VersoesAdmin({ obras, recortes, onSaved }: Props) {
  const anoAtual = new Date().getFullYear();
  const [ano, setAno] = useState(anoAtual);
  const [semana, setSemana] = useState(1);
  const [versoes, setVersoes] = useState<VersaoPainel[]>([]);
  const [ativaId, setAtivaId] = useState<string | null>(null);
  const [origem, setOrigem] = useState('');
  const [texto, setTexto] = useState('');
  const [extraindo, setExtraindo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [extracao, setExtracao] = useState<Extracao | null>(null);
  const [ativar, setAtivar] = useState(true);
  const [erro, setErro] = useState('');
  const [ok, setOk] = useState('');
  const [previa, setPrevia] = useState<VersaoPainel | null>(null);
  const [comparacao, setComparacao] = useState<{ a: VersaoPainel; b: VersaoPainel } | null>(null);
  const [compA, setCompA] = useState('');
  const [compB, setCompB] = useState('');
  const [confirmarZerar, setConfirmarZerar] = useState(false);
  const [zerando, setZerando] = useState(false);

  const carregar = useCallback(async () => {
    const [lista, publicacao] = await Promise.all([
      supabase.from('versoes_painel').select('id, ano, semana, rotulo, origem, resumo, conteudo, criado_em').eq('ano', ano).order('semana', { ascending: true }),
      supabase.from('painel_publicacao').select('versao_ativa_id').eq('id', true).maybeSingle(),
    ]);
    if (lista.error) setErro('Não foi possível carregar a linha do tempo.');
    else setVersoes((lista.data ?? []) as unknown as VersaoPainel[]);
    setAtivaId(publicacao.data?.versao_ativa_id ?? null);
  }, [ano]);

  useEffect(() => { void carregar(); }, [carregar]);

  const ativa = useMemo(() => versoes.find(item => item.id === ativaId) ?? null, [versoes, ativaId]);

  async function arquivoSelecionado(evento: React.ChangeEvent<HTMLInputElement>) {
    const arquivo = evento.target.files?.[0];
    evento.target.value = '';
    if (!arquivo) return;
    setErro(''); setOk(''); setExtracao(null);
    try {
      const conteudo = await extrairTextoDoArquivo(arquivo);
      setTexto(conteudo);
      setOrigem(arquivo.name);
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível ler o arquivo.');
    }
  }

  async function extrair() {
    setExtraindo(true);
    setErro(''); setOk(''); setExtracao(null);
    try {
      const resposta = await chamarIA<{ dados: Record<string, unknown> }>({ action: 'extrair', texto, origem: origem || 'Texto colado', ano, semana });
      setExtracao(normalizar(resposta.dados));
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : 'Não foi possível extrair os dados.');
    } finally {
      setExtraindo(false);
    }
  }

  async function salvar() {
    if (!extracao) return;
    setSalvando(true);
    setErro(''); setOk('');
    const registros = [{
      id: crypto.randomUUID(),
      semana: dataDaSemana(ano, semana),
      regiao: 'Todas',
      indicadores: extracao.indicadores,
      producao: extracao.producao,
      plenario: extracao.plenario,
      destinacao: extracao.destinacao,
      demonstrativo: false,
      atualizado_em: new Date().toISOString(),
    }];
    const snapshot: SnapshotPainel = {
      registros,
      recortes,
      emendas: extracao.emendas.length ? extracao.emendas.map(item => ({ ...item, id: crypto.randomUUID(), etapas: [] })) : obras,
      meta: { observacoes: extracao.observacoes, fonte: origem || 'Texto colado' },
    };
    const registro = {
      ano,
      semana,
      rotulo: rotuloSemana(ano, semana),
      origem: origem || 'Texto colado',
      resumo: resumoSnapshot(snapshot),
      conteudo: snapshot,
    };
    const { data, error } = await supabase.from('versoes_painel').insert(registro as never).select('id').maybeSingle();
    if (error) {
      setSalvando(false);
      setErro(error.code === '23505' ? 'Esta semana já foi registrada e é imutável. Escolha outra semana ou use a versão existente.' : 'Não foi possível salvar a semana. Nenhum dado foi alterado.');
      return;
    }
    if (ativar && data?.id) {
      const { error: erroPublicacao } = await supabase.from('painel_publicacao').update({ versao_ativa_id: data.id, atualizado_em: new Date().toISOString() }).eq('id', true);
      if (erroPublicacao) setErro('A semana foi salva, mas não pôde ser publicada. Ative-a pela linha do tempo.');
    }
    setSalvando(false);
    setOk(`Semana ${String(semana).padStart(2, '0')} de ${ano} registrada${ativar ? ' e publicada no painel' : ''}.`);
    setExtracao(null); setTexto(''); setOrigem('');
    await carregar();
    onSaved();
  }

  async function zerarSemanaTeste() {
    setZerando(true);
    setErro('');
    setOk('');
    const { error } = await supabase.rpc('zerar_semana_teste');
    if (error) setErro(error.message);
    else {
      setOk('Semana Teste (Homologação) zerada. Os lançamentos oficiais já podem começar.');
      setConfirmarZerar(false);
      await carregar();
      onSaved();
    }
    setZerando(false);
  }

  async function publicar(versao: VersaoPainel) {
    setErro(''); setOk('');
    const { error } = await supabase.from('painel_publicacao').update({ versao_ativa_id: versao.id, atualizado_em: new Date().toISOString() }).eq('id', true);
    if (error) { setErro('Não foi possível ativar esta semana.'); return; }
    setAtivaId(versao.id);
    setOk(`${versao.rotulo} está ativa no painel público. As demais semanas permanecem salvas.`);
    onSaved();
  }

  function comparar() {
    const a = versoes.find(item => item.id === compA);
    const b = versoes.find(item => item.id === compB);
    if (!a || !b) { setErro('Selecione duas semanas diferentes para comparar.'); return; }
    setErro('');
    setComparacao({ a, b });
  }

  return <div className="admin-tab">
    <h3>Atualização por IA & linha do tempo</h3>
    <p className="admin-sub">Envie relatórios do gabinete; a IA estrutura os dados e cada semana vira um registro permanente.</p>

    <div className="teste-admin">
      <div>
        <span className="eyebrow">SEMANA TESTE (HOMOLOGAÇÃO)</span>
        <p>Zere os indicadores, gráficos e obras desta semana para iniciar os lançamentos oficiais. As demais semanas permanecem intactas.</p>
      </div>
      <button className="admin-danger" onClick={() => setConfirmarZerar(true)}><Eraser size={15}/> Zerar Semana Teste</button>
    </div>

    {confirmarZerar && createPortal(<div className="confirm-overlay" onClick={() => { if (!zerando) setConfirmarZerar(false); }}>
      <div className="confirm-card" role="dialog" aria-modal="true" aria-labelledby="zerar-titulo" onClick={evento => evento.stopPropagation()}>
        <span className="eyebrow">AÇÃO IRREVERSÍVEL</span>
        <h3 id="zerar-titulo">Zerar a Semana Teste?</h3>
        <p>Os indicadores, a produção, o plenário, a destinação e as obras da <strong>Semana Teste (Homologação)</strong> serão zerados. As demais semanas não serão alteradas.</p>
        <div className="confirm-actions">
          <button className="ghost-button" onClick={() => setConfirmarZerar(false)} disabled={zerando}>Cancelar</button>
          <button className="admin-danger" onClick={() => void zerarSemanaTeste()} disabled={zerando}>{zerando ? 'Zerando…' : 'Confirmar e zerar'}</button>
        </div>
      </div>
    </div>, document.body)}

    <div className="version-form">
      <div className="form-grid-2">
        <label>Ano<select value={ano} onChange={evento => { setAno(Number(evento.target.value)); setExtracao(null); }}>{[anoAtual - 1, anoAtual, anoAtual + 1].map(item => <option key={item} value={item}>{item}</option>)}</select></label>
        <label>Semana<input type="number" min={1} max={52} value={semana} onChange={evento => setSemana(Math.min(52, Math.max(1, Number(evento.target.value) || 1)))}/></label>
      </div>
      <label className="upload-zone"><Upload size={20}/><strong>Enviar documento</strong><span>PDF, DOCX, XLSX, CSV ou TXT · até 15 MB</span><input type="file" accept=".pdf,.docx,.xlsx,.xls,.csv,.txt,.md" onChange={arquivoSelecionado}/></label>
      <label className="admin-field">Ou cole o texto do relatório<textarea rows={4} value={texto} onChange={evento => { setTexto(evento.target.value); setExtracao(null); setOrigem('Texto colado'); }} placeholder="Cole aqui o conteúdo do relatório do gabinete."/></label>
      <div className="ai-actions">
        <button className="admin-submit" onClick={() => void extrair()} disabled={extraindo || texto.trim().length < 40}>{extraindo ? <Loader2 size={15} className="spin"/> : <Sparkles size={15}/>} {extraindo ? 'Analisando documento…' : 'Extrair dados com IA'}</button>
        {texto && <span className="file-chip">{origem || 'Texto colado'} · {texto.length.toLocaleString('pt-BR')} caracteres</span>}
      </div>
    </div>

    {erro && <div className="admin-error-box"><p>{erro}</p></div>}
    {ok && <div className="admin-ok"><CheckCircle2 size={15}/> {ok}</div>}

    {extracao && <div className="extraction-preview">
      <div className="preview-head"><strong>Prévia da Semana {String(semana).padStart(2, '0')} · {ano}</strong><span>Confira antes de salvar. Nada foi gravado ainda.</span></div>
      <div className="extraction-grid">
        <div><span>Projetos apresentados</span><strong>{formatarNumero(extracao.indicadores.projetos_apresentados)}</strong></div>
        <div><span>Em tramitação</span><strong>{formatarNumero(extracao.indicadores.em_tramitacao)}</strong></div>
        <div><span>Participações</span><strong>{formatarNumero(extracao.indicadores.participacoes_plenario)}</strong></div>
        <div><span>Emendas destinadas</span><strong>{formatarMoeda(extracao.indicadores.emendas_destinadas)}</strong></div>
      </div>
      <div className="preview-columns">
        <div><h5>Produção mensal</h5>{extracao.producao.length ? extracao.producao.map(item => <p key={item.mes}>{item.mes}: {item.valor}</p>) : <p className="muted-text">Não identificada no documento.</p>}</div>
        <div><h5>Plenário</h5>{extracao.plenario.length ? extracao.plenario.map(item => <p key={item.mes}>{item.mes}: {item.votacoes} votações · {item.pronunciamentos} falas · {item.debates} debates</p>) : <p className="muted-text">Não identificado no documento.</p>}</div>
        <div><h5>Destinação</h5>{extracao.destinacao.length ? extracao.destinacao.map(item => <p key={item.area}>{item.area}: {formatarMoeda(item.valor)}</p>) : <p className="muted-text">Não identificada no documento.</p>}</div>
      </div>
      <h5>Emendas citadas ({extracao.emendas.length})</h5>
      {extracao.emendas.length ? <div className="mini-table">{extracao.emendas.map((item, indice) => <div key={indice}><strong>{item.titulo}</strong><span>{item.area}{item.regiao ? ` · ${item.regiao}` : ''}{item.valor ? ` · ${formatarMoeda(item.valor)}` : ''}</span></div>)}</div> : <p className="muted-text">Nenhuma emenda citada; serão mantidas as obras atualmente cadastradas.</p>}
      {extracao.observacoes.length > 0 && <div className="admin-warn-box"><p>{extracao.observacoes.join(' · ')}</p></div>}
      <label className="check-line"><input type="checkbox" checked={ativar} onChange={evento => setAtivar(evento.target.checked)}/> Publicar esta semana no painel imediatamente</label>
      <button className="admin-submit" onClick={() => void salvar()} disabled={salvando}><Save size={15}/> {salvando ? 'Salvando…' : `Salvar Semana ${String(semana).padStart(2, '0')}`}</button>
    </div>}

    <div className="divider"/>
    <div className="admin-row"><div><h3>Linha do tempo de {ano}</h3><p>{ativa ? <>Versão ativa: <strong>{ativa.rotulo}</strong> · registrada em {formatarData(ativa.criado_em)}</> : 'Nenhuma semana publicada ainda.'}</p></div></div>

    <div className="week-strip">
      {semanasDoAno().map(item => {
        const versao = versoes.find(v => v.semana === item);
        const ativaSemana = versao?.id === ativaId;
        return <button key={item} className={`week-chip ${versao ? 'exists' : ''} ${ativaSemana ? 'active' : ''}`} onClick={() => { if (versao) setPrevia(versao); }} disabled={!versao} title={versao ? rotuloSemana(ano, item) : 'Sem registro'}>
          {String(item).padStart(2, '0')}
        </button>;
      })}
    </div>

    <div className="version-table">
      <div className="version-head"><span>Semana</span><span>Período</span><span>Registrada em</span><span>Origem</span><span>Resumo</span><span>Status</span><span>Ações</span></div>
      {versoes.length === 0 && <p className="admin-empty">Nenhuma semana registrada em {ano}.</p>}
      {versoes.map(versao => {
        const snapshot = versao.conteudo as SnapshotPainel;
        const resumo = versao.resumo ?? resumoSnapshot(snapshot);
        const ativaSemana = versao.id === ativaId;
        return <div className="version-row" key={versao.id}>
          <div><strong>{versao.rotulo}</strong>{ativaSemana && <span className="badge-active">VERSÃO ATIVA NO PAINEL</span>}</div>
          <div className="version-period"><CalendarRange size={12}/> {formatarData(dataDaSemana(versao.ano, versao.semana))}</div>
          <div className="version-date"><Clock3 size={12}/> {formatarDataHora(versao.criado_em)}</div>
          <div className="version-origin">{versao.origem}</div>
          <div className="version-resume">{formatarNumero(Number(resumo.projetos_apresentados ?? 0))} projetos · {formatarNumero(Number(resumo.participacoes_plenario ?? 0))} plenário · {formatarMoeda(Number(resumo.emendas_destinadas ?? 0))}</div>
          <div><span className={`status-pill ${ativaSemana ? 'on' : 'off'}`}>{ativaSemana ? 'Publicada' : 'Arquivada'}</span></div>
          <div className="version-actions">
            <button className="mini-button" onClick={() => setPrevia(versao)}><Eye size={12}/> Prévia</button>
            <button className="mini-button strong" disabled={ativaSemana} onClick={() => void publicar(versao)}>{ativaSemana ? 'Ativa' : 'Ativar / Restaurar'}</button>
          </div>
        </div>;
      })}
    </div>

    <div className="divider"/>
    <h3>Comparar semanas</h3>
    <div className="compare-bar">
      <select value={compA} onChange={evento => setCompA(evento.target.value)}><option value="">Semana inicial</option>{versoes.map(item => <option key={item.id} value={item.id}>{item.rotulo}</option>)}</select>
      <ArrowLeftRight size={14}/>
      <select value={compB} onChange={evento => setCompB(evento.target.value)}><option value="">Semana final</option>{versoes.map(item => <option key={item.id} value={item.id}>{item.rotulo}</option>)}</select>
      <button className="mini-button strong" onClick={comparar}>Comparar</button>
    </div>
    {comparacao && <div className="compare-table">
      <div className="compare-head"><span>Indicador</span><span>{comparacao.a.rotulo}</span><span>{comparacao.b.rotulo}</span><span>Evolução</span></div>
      {compararVersoes(comparacao.a.conteudo as SnapshotPainel, comparacao.b.conteudo as SnapshotPainel).map(linha => <div className="compare-row" key={linha.rotulo}>
        <span>{linha.rotulo}</span>
        <span>{linha.moeda ? formatarMoeda(linha.antes) : formatarNumero(linha.antes)}</span>
        <span>{linha.moeda ? formatarMoeda(linha.depois) : formatarNumero(linha.depois)}</span>
        <span className={linha.delta > 0 ? 'delta-up' : linha.delta < 0 ? 'delta-down' : ''}>{linha.delta > 0 ? '+' : ''}{linha.moeda ? formatarMoeda(Math.abs(linha.delta)) : formatarNumero(linha.delta)}</span>
      </div>)}
    </div>}

    {previa && <div className="modal-backdrop" onClick={() => setPrevia(null)}>
      <div className="video-modal" role="dialog" aria-modal="true" aria-labelledby="previa-title" onClick={evento => evento.stopPropagation()}>
        <button className="close-modal" aria-label="Fechar" onClick={() => setPrevia(null)}><X size={20}/></button>
        <span className="eyebrow">PRÉVIA SEM ALTERAR O PAINEL</span>
        <h2 id="previa-title">{previa.rotulo}</h2>
        <div className="extraction-grid">
          <div><span>Projetos</span><strong>{formatarNumero(Number(previa.resumo?.projetos_apresentados ?? 0))}</strong></div>
          <div><span>Em tramitação</span><strong>{formatarNumero(Number(previa.resumo?.em_tramitacao ?? 0))}</strong></div>
          <div><span>Plenário</span><strong>{formatarNumero(Number(previa.resumo?.participacoes_plenario ?? 0))}</strong></div>
          <div><span>Emendas</span><strong>{formatarMoeda(Number(previa.resumo?.emendas_destinadas ?? 0))}</strong></div>
        </div>
        <p className="video-summary">Registrada em {formatarDataHora(previa.criado_em)} · origem: {previa.origem} · {Number(previa.resumo?.obras ?? 0)} obra(s) · {Number(previa.resumo?.recortes ?? 0)} recorte(s).</p>
        <button className="admin-submit" disabled={previa.id === ativaId} onClick={() => { void publicar(previa); setPrevia(null); }}>{previa.id === ativaId ? 'Já está ativa no painel' : 'Ativar esta semana no painel'}</button>
      </div>
    </div>}
  </div>;
}
