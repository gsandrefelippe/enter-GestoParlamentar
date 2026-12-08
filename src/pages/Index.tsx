import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ArrowRight, ArrowUpRight, BarChart3, CalendarDays, ChevronDown, CircleDollarSign, FileText, Landmark, Layers3, LogIn, MapPinned, MapPin, Mic2, MonitorPlay, Play, X, Image as ImageIcon } from 'lucide-react';
import MandateAdmin from '@/components/MandateAdmin';
import KpiCard from '@/components/KpiCard';
import ModoTv from '@/components/ModoTv';
import Ticker from '@/components/Ticker';
import DiscursosTemas from '@/components/DiscursosTemas';
import MapaDF from '@/components/MapaDF';
import { useMandatoData } from '@/hooks/useMandatoData';
import {
  AREA_CORES, DEMO_ANTERIOR, DEMO_ATUAL, ETAPAS_ENTREGA, FASES, REGIOES_DF, TITULOS_RECORTES,
  embedVideo, formatarData, formatarMoeda, formatarNumero, fotoDaObra, progressoObra, rotuloStatus, totalDestinacao, variacao,
  type Atualizacao, type Indicadores, type Recorte,
} from '@/lib/mandate';
import './mandate.css';

const KPIS = [
  { chave: 'projetos_apresentados', titulo: 'Projetos Apresentados', legenda: 'Produção legislativa', alvo: 'producao', cor: 'cyan', icone: FileText, moeda: false },
  { chave: 'em_tramitacao', titulo: 'Em Tramitação', legenda: 'Atividade parlamentar', alvo: 'producao', cor: 'emerald', icone: Layers3, moeda: false },
  { chave: 'participacoes_plenario', titulo: 'Participações em Plenário', legenda: 'Presença e atuação', alvo: 'plenario', cor: 'blue', icone: Mic2, moeda: false },
  { chave: 'emendas_destinadas', titulo: 'Emendas Destinadas', legenda: 'Investimento destinado', alvo: 'emendas', cor: 'green', icone: CircleDollarSign, moeda: true },
] as const;
const SERIES: Record<string, string> = { Votações: '#10B981', Pronunciamentos: '#38BDF8', Debates: '#F59E0B' };
const TOOLTIP_ESTILO = {
  cursor: { fill: 'rgba(255, 255, 255, .05)' },
  contentStyle: { background: '#050D1A', border: '1px solid #D4AF37', borderRadius: 8, color: '#FFFFFF', padding: '10px 12px', boxShadow: '0 12px 30px rgba(0, 0, 0, .65)' },
  itemStyle: { color: '#FFFFFF', fontSize: 12 },
  labelStyle: { color: '#FFFFFF', fontSize: 12, fontWeight: 700, marginBottom: 4 },
};
const MARGEM_PRODUCAO = { top: 24, right: 4, left: -26, bottom: 0 };
const MARGEM_PLENARIO = { top: 20, right: 15, left: -26, bottom: 0 };
const TICK_MES = { fill: '#CBD5E1', fontSize: 11 };
const TICK_VALOR = { fill: '#94A3B8', fontSize: 10 };

function Crest() {
  return <div className="crest" aria-label="Símbolo institucional ilustrativo"><Landmark size={24}/><span>DF</span></div>;
}
function PanelTitle({ eyebrow, title, icon: Icon, extra }: { eyebrow: string; title: string; icon: typeof FileText; extra?: React.ReactNode }) {
  return <div className="panel-heading"><div className="heading-left"><span className="heading-icon"><Icon size={17}/></span><div><span className="eyebrow">{eyebrow}</span><h2>{title}</h2></div></div>{extra}</div>;
}
function Empty({ text = 'Nenhum dado disponível para esta seleção.' }: { text?: string }) {
  return <div className="empty-chart"><BarChart3 size={24}/><span>{text}</span></div>;
}

const Index = () => {
  const { rows, recortes, obras, acumulado, temas, discursos, realizacoes, versaoAtiva, erro, recarregar } = useMandatoData();
  const [regiao, setRegiao] = useState('all');
  const [modoPeriodo, setModoPeriodo] = useState<'completo' | 'teste' | 'semana' | 'intervalo'>('teste');
  const [semanaAlvo, setSemanaAlvo] = useState(50);
  const [intervaloDe, setIntervaloDe] = useState(1);
  const [intervaloAte, setIntervaloAte] = useState(52);
  const [selecionado, setSelecionado] = useState<number | null>(null);
  const [seriesAtivas, setSeriesAtivas] = useState<string[]>(Object.keys(SERIES));
  const [area, setArea] = useState<string | null>(null);
  const [obraId, setObraId] = useState('');
  const [video, setVideo] = useState<Recorte | null>(null);
  const [apresentacao, setApresentacao] = useState(false);
  const [acoesSecretas, setAcoesSecretas] = useState(false);
  const [loginsSolicitados, setLoginsSolicitados] = useState(0);
  const timerAcoes = useRef<number | null>(null);

  const semanaAtiva = versaoAtiva?.semana ?? null;
  const intervaloMin = Math.min(intervaloDe, intervaloAte);
  const intervaloMax = Math.max(intervaloDe, intervaloAte);
  const periodoDisponivel = modoPeriodo === 'completo'
    ? Boolean(acumulado)
    : modoPeriodo === 'teste'
      ? Boolean(versaoAtiva)
      : modoPeriodo === 'semana'
        ? semanaAtiva === semanaAlvo
        : semanaAtiva !== null && semanaAtiva >= intervaloMin && semanaAtiva <= intervaloMax;
  const usandoAcumulado = modoPeriodo === 'completo' && Boolean(acumulado);
  const fonteSemana = useMemo<Atualizacao[]>(() => {
    if (!periodoDisponivel) return [];
    return rows.length ? rows : versaoAtiva ? [] : [DEMO_ANTERIOR, DEMO_ATUAL];
  }, [rows, versaoAtiva, periodoDisponivel]);
  const base = useMemo<Atualizacao[]>(() => (usandoAcumulado && acumulado ? [acumulado.registro] : fonteSemana), [usandoAcumulado, acumulado, fonteSemana]);
  const demonstrativo = !versaoAtiva && rows.length === 0 && !usandoAcumulado;
  const semanas = useMemo(() => [...new Set(fonteSemana.map(item => item.semana))].sort().reverse(), [fonteSemana]);
  const semana = semanas[0] ?? null;
  const obrasAtivas = usandoAcumulado && acumulado ? acumulado.obras : periodoDisponivel ? obras : [];
  const recortesAtivas = usandoAcumulado && acumulado ? acumulado.recortes : periodoDisponivel ? recortes : [];
  const regioes = useMemo(() => [...new Set([...REGIOES_DF, ...fonteSemana.map(item => item.regiao).filter(item => item !== 'Todas')])].sort((a, b) => a.localeCompare(b, 'pt-BR')), [fonteSemana]);

  const buscar = (alvoSemana: string | null, alvoRegiao: string) => {
    if (!alvoSemana) return null;
    const doPeriodo = base.filter(item => item.semana === alvoSemana);
    if (!doPeriodo.length) return null;
    if (alvoRegiao === 'all') return doPeriodo.find(item => item.regiao === 'Todas') ?? doPeriodo[0];
    return doPeriodo.find(item => item.regiao === alvoRegiao) ?? null;
  };
  const registro = usandoAcumulado ? (regiao === 'all' ? base[0] : null) : buscar(semana, regiao);
  const anterior = usandoAcumulado || !periodoDisponivel || !semana ? null : buscar(semanas[semanas.indexOf(semana) + 1], regiao);
  const ultimaAtualizacao = useMemo(() => {
    const datas = base.map(item => item.atualizado_em).sort();
    return datas[datas.length - 1] ?? null;
  }, [base]);

  const producao = useMemo(() => (registro?.producao ?? []).map(item => ({ month: item.mes, value: item.valor })), [registro]);
  const plenario = useMemo(() => (registro?.plenario ?? []).map(item => ({ month: item.mes, Votações: item.votacoes, Pronunciamentos: item.pronunciamentos, Debates: item.debates })), [registro]);
  const destinacao = useMemo(() => registro?.destinacao ?? [], [registro]);
  const total = useMemo(() => totalDestinacao(destinacao), [destinacao]);
  const areas = useMemo(() => destinacao.map(item => ({
    name: item.area,
    valor: item.valor,
    value: item.valor / 1000000,
    percentage: total > 0 ? Math.round((item.valor / total) * 100) : 0,
    color: AREA_CORES[item.area] ?? '#94A3B8',
  })), [destinacao, total]);

  const obrasVisiveis = obrasAtivas.filter(item => (!area || item.area === area) && (regiao === 'all' || item.regiao === regiao));
  const obra = obrasVisiveis.find(item => item.id === obraId) ?? obrasVisiveis[0];

  const fotoObra = obra ? fotoDaObra(obra) : null;
  const listaRecortes: Recorte[] = recortesAtivas.length
    ? recortesAtivas
    : TITULOS_RECORTES.map((titulo, i) => ({ id: `exemplo-${i}`, titulo, resumo: null, video_url: null, thumbnail_url: null, criado_em: '' }));

  function sairApresentacao() {
    setApresentacao(false);
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  }

  const entrarApresentacao = useCallback(() => {
    setAcoesSecretas(false);
    setApresentacao(true);
    if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => undefined);
  }, []);

  const abrirLogin = useCallback(() => {
    setAcoesSecretas(false);
    setLoginsSolicitados(valor => valor + 1);
  }, []);

  const revelarAcoes = useCallback(() => {
    setAcoesSecretas(true);
    if (timerAcoes.current) window.clearTimeout(timerAcoes.current);
    timerAcoes.current = window.setTimeout(() => setAcoesSecretas(false), 10000);
  }, []);

  useEffect(() => () => {
    if (timerAcoes.current) window.clearTimeout(timerAcoes.current);
  }, []);

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (!evento.shiftKey || evento.altKey || evento.ctrlKey || evento.metaKey) return;
      const alvo = evento.target as HTMLElement | null;
      if (alvo && (alvo.tagName === 'INPUT' || alvo.tagName === 'TEXTAREA' || alvo.tagName === 'SELECT' || alvo.isContentEditable)) return;
      const tecla = evento.key.toLowerCase();
      if (tecla === 't') { evento.preventDefault(); entrarApresentacao(); }
      else if (tecla === 'm') { evento.preventDefault(); abrirLogin(); }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [entrarApresentacao, abrirLogin]);

  useEffect(() => {
    if (!apresentacao) return;
    const aoTeclar = (evento: KeyboardEvent) => { if (evento.key === 'Escape') sairApresentacao(); };
    const aoMudarTela = () => { if (!document.fullscreenElement) setApresentacao(false); };
    window.addEventListener('keydown', aoTeclar);
    document.addEventListener('fullscreenchange', aoMudarTela);
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('fullscreenchange', aoMudarTela);
    };
  }, [apresentacao]);

  const tvRegistro = acumulado?.registro ?? registro;
  const tvObras = acumulado?.obras ?? obrasAtivas;
  const tvRecortes = acumulado?.recortes ?? recortesAtivas;
  const tvProducao = useMemo(() => (tvRegistro?.producao ?? []).map(item => ({ month: item.mes, value: item.valor })), [tvRegistro]);
  const tvPlenario = useMemo(() => (tvRegistro?.plenario ?? []).map(item => ({ month: item.mes, Votações: item.votacoes, Pronunciamentos: item.pronunciamentos, Debates: item.debates })), [tvRegistro]);

  const tickerItens = [
    'Emendas destinadas: R$ 68,5 mi investidos nas 35 Regiões Administrativas do DF',
    'Aprovado o PL nº 863/2024 de autoria do Dep. Daniel de Castro em proteção às vítimas de violência',
    'Infraestrutura: R$ 8,4 mi liberados para pavimentação e drenagem em Vicente Pires',
    'Segurança Pública e Educação: atuação permanente no combate ao bullying e proteção escolar',
    'Saúde no DF: R$ 14,2 mi destinados para equipamentos hospitalares e atendimento em Taguatinga e Ceilândia',
    'Defesa da Família e Valores Cristãos: mais de 180 proposições protocoladas na CLDF',
  ];

  const alternarSerie = (nome: string) => setSeriesAtivas(prev => (prev.includes(nome) ? prev.filter(item => item !== nome) : [...prev, nome]));
  const selecionarIndicador = (indice: number) => {
    setSelecionado(selecionado === indice ? null : indice);
    document.getElementById(KPIS[indice].alvo)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return <div className={`mandate-app ${apresentacao ? 'presenting' : ''}`}>
    <div className="topline" />
    <header className="site-header">
      <div className="header-inner">
        <div className="header-mark" aria-hidden="true"><Landmark size={104} strokeWidth={0.55}/></div>
        <div className="brand-central">
          <span className="brand-eyebrow">PAINEL DO MANDATO</span>
          <div className="brand-name" onDoubleClick={revelarAcoes}>DEP. PR. DANIEL DE CASTRO</div>
        </div>
      </div>
    </header>
    <MandateAdmin recortes={recortes} obras={obras} ultimaAtualizacao={ultimaAtualizacao} versaoAtiva={versaoAtiva} registro={registro} demonstrativo={demonstrativo} onSaved={() => void recarregar()} gatilhoVisivel={false} solicitarLogin={loginsSolicitados} onIniciarTv={entrarApresentacao}/>
    {acoesSecretas && <div className="acoes-ocultas" role="group" aria-label="Ações do painel">
      <button onClick={entrarApresentacao}><MonitorPlay size={13}/> Modo TV</button>
      <button onClick={abrirLogin}><LogIn size={13}/> Entrar</button>
    </div>}

    <main className="dashboard com-ticker">
      <section className="intro">
        <div>
          <div className="section-kicker"><span/> GESTÃO PARLAMENTAR <i/> DISTRITO FEDERAL</div>
          <h1>Visão geral do mandato<span>.</span></h1>
          <p>Acompanhe a atuação parlamentar e os resultados para o Distrito Federal.</p>
        </div>
        <div className="filters">
          <label><span>PERÍODO / SEMANA</span><div className="select-wrap periodo-wrap"><CalendarDays size={15}/>
            <select value={modoPeriodo} onChange={evento => setModoPeriodo(evento.target.value as typeof modoPeriodo)}>
              <option value="completo">Período Completo (Acumulado Geral)</option>
              <option value="teste">Semana Teste (Homologação)</option>
              <option value="semana">Selecionar Semana Específica</option>
              <option value="intervalo">Intervalo entre Semanas</option>
            </select><ChevronDown size={14}/></div></label>
          {modoPeriodo === 'semana' && <label><span>SEMANA</span><div className="select-wrap"><CalendarDays size={15}/>
            <select value={semanaAlvo} onChange={evento => setSemanaAlvo(Number(evento.target.value))}>
              {Array.from({ length: 52 }, (_, indice) => indice + 1).map(numero => <option key={numero} value={numero}>{`Semana ${String(numero).padStart(2, '0')}`}</option>)}
            </select><ChevronDown size={14}/></div></label>}
          {modoPeriodo === 'intervalo' && <>
            <label><span>DE</span><div className="select-wrap"><CalendarDays size={15}/>
              <select value={intervaloDe} onChange={evento => setIntervaloDe(Number(evento.target.value))}>
                {Array.from({ length: 52 }, (_, indice) => indice + 1).map(numero => <option key={numero} value={numero}>{`Semana ${String(numero).padStart(2, '0')}`}</option>)}
              </select><ChevronDown size={14}/></div></label>
            <label><span>ATÉ</span><div className="select-wrap"><CalendarDays size={15}/>
              <select value={intervaloAte} onChange={evento => setIntervaloAte(Number(evento.target.value))}>
                {Array.from({ length: 52 }, (_, indice) => indice + 1).map(numero => <option key={numero} value={numero}>{`Semana ${String(numero).padStart(2, '0')}`}</option>)}
              </select><ChevronDown size={14}/></div></label>
          </>}
          <label><span>REGIÃO ADMINISTRATIVA</span><div className="select-wrap"><MapPin size={15}/>
            <select value={regiao} onChange={evento => setRegiao(evento.target.value)}>
              <option value="all">Todas as regiões</option>
              {regioes.map(item => <option key={item} value={item}>{item}</option>)}
            </select><ChevronDown size={14}/></div></label>
        </div>
      </section>

      {!periodoDisponivel && <div className="periodo-vazio">Nenhuma versão publicada para o período selecionado. Escolha a Semana Teste, o Período Completo ou um intervalo que contenha uma semana publicada.</div>}

      {erro && <div className="panel-error">{erro} A exibição continua com os últimos dados disponíveis.</div>}

      <div className="section-label"><div><span className="section-number">01</span> INDICADORES DO MANDATO</div><span className="small-muted">Selecione um indicador para explorar <ArrowRight size={13}/></span></div>
      <section className="kpi-grid" aria-label="Indicadores do mandato">
        {KPIS.map((kpi, indice) => {
          const valor = registro ? registro.indicadores[kpi.chave as keyof Indicadores] : null;
          const delta = valor !== null ? variacao(valor, anterior?.indicadores[kpi.chave as keyof Indicadores]) : null;
          return <KpiCard
            key={kpi.titulo}
            titulo={kpi.titulo}
            legenda={kpi.legenda}
            valor={valor}
            moeda={kpi.moeda}
            cor={kpi.cor}
            icone={kpi.icone}
            selecionado={selecionado === indice}
            delta={delta}
            onClick={() => selecionarIndicador(indice)}
          />;
        })}
      </section>

      <div className="section-label main-label"><div><span className="section-number">02</span> MAPA DO DISTRITO FEDERAL</div><span className="small-muted">CLIQUE EM UMA REGIÃO PARA FILTRAR</span></div>
      <section className="panel map-panel">
        <PanelTitle eyebrow="RECURSOS NO TERRITÓRIO" title="Regiões Administrativas" icon={MapPinned} extra={<span className="period-tag">INTERATIVO</span>}/>
        <div className="panel-description">Selecione uma região administrativa para filtrar indicadores, gráficos e obras.</div>
        <MapaDF obras={obrasAtivas} regiao={regiao} realizacoes={realizacoes} onSelecionar={nome => setRegiao(nome ?? 'all')}/>
      </section>

      <div className="section-label main-label"><div><span className="section-number">03</span> ATUAÇÃO PARLAMENTAR</div><span className="small-muted"><span className="live-dot"/> ACOMPANHAMENTO DO MANDATO</span></div>
      <section className="middle-grid">
        <article id="producao" className={`panel chart-panel ${selecionado !== null && KPIS[selecionado].alvo === 'producao' ? 'highlight' : ''}`}>
          <PanelTitle eyebrow="ATIVIDADE LEGISLATIVA" title="Produção Legislativa" icon={BarChart3} extra={<span className="period-tag">MENSAL</span>}/>
          <div className="panel-description">Projetos apresentados ao longo do tempo</div>
          <div className="chart-box">{producao.length === 0 ? <Empty/> : <ResponsiveContainer width="100%" height="100%">
            <BarChart data={producao} margin={MARGEM_PRODUCAO}>
              <defs>
                <linearGradient id="barGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#7DD3FC"/><stop offset="100%" stopColor="#0EA5E9"/></linearGradient>
                <linearGradient id="barGreen" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6EE7B7"/><stop offset="100%" stopColor="#10B981"/></linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#1E3A5F" strokeDasharray="3 5"/>
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={TICK_MES} dy={10}/>
              <YAxis axisLine={false} tickLine={false} tick={TICK_VALOR} allowDecimals={false}/>
              <Tooltip {...TOOLTIP_ESTILO} formatter={valorBarra => [valorBarra, 'Projetos']}/>
              <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={32} isAnimationActive={false}>
                {producao.map((_, indice) => <Cell key={indice} fill={indice % 2 ? 'url(#barGreen)' : 'url(#barGradient)'}/>)}
                <LabelList dataKey="value" position="top" fill="#F8FAFC" fontSize={10}/>
              </Bar>
            </BarChart>
          </ResponsiveContainer>}</div>
          <div className="panel-foot"><span><i className="legend-dot cyan-dot"/> Projetos apresentados</span><span>JAN — DEZ</span></div>
        </article>

        <article id="plenario" className={`panel chart-panel ${selecionado !== null && KPIS[selecionado].alvo === 'plenario' ? 'highlight' : ''}`}>
          <PanelTitle eyebrow="PRESENÇA E PARTICIPAÇÃO" title="Participação em Plenário" icon={Mic2} extra={<span className="period-tag">MENSAL</span>}/>
          <div className="panel-description">Atuação em votações, falas e debates</div>
          <div className="line-legend">{Object.keys(SERIES).map(nome => <button key={nome} onClick={() => alternarSerie(nome)} className={seriesAtivas.includes(nome) ? '' : 'off'}><i style={{ background: SERIES[nome] }}/>{nome}</button>)}</div>
          <div className="chart-box line-box">{plenario.length === 0 ? <Empty/> : <ResponsiveContainer width="100%" height="100%">
            <LineChart data={plenario} margin={MARGEM_PLENARIO}>
              <CartesianGrid vertical={false} stroke="#1E3A5F" strokeDasharray="3 5"/>
              <XAxis dataKey="month" axisLine={false} tickLine={false} tick={TICK_MES} dy={10}/>
              <YAxis axisLine={false} tickLine={false} tick={TICK_VALOR}/>
              <Tooltip {...TOOLTIP_ESTILO}/>
              {Object.keys(SERIES).filter(nome => seriesAtivas.includes(nome)).map(nome => <Line key={nome} type="monotone" dataKey={nome} stroke={SERIES[nome]} strokeWidth={2.2} dot={{ r: 3, fill: SERIES[nome], strokeWidth: 0 }} activeDot={{ r: 5 }} isAnimationActive={false}>
                <LabelList dataKey={nome} position="top" fill={SERIES[nome]} fontSize={9}/>
              </Line>)}
            </LineChart>
          </ResponsiveContainer>}</div>
          <div className="panel-foot"><span>Comparativo por modalidade</span><span>JAN — DEZ</span></div>
        </article>

        <article className="panel video-panel">
          <PanelTitle eyebrow="VOZ DO MANDATO" title="Recortes de Discursos" icon={Play}/>
          <div className="panel-description">Pautas e posicionamentos em destaque</div>
          <div className="video-list">
            {listaRecortes.slice(0, 4).map((item, indice) => <button key={item.id} className="video-item" onClick={() => setVideo(item)}>
              <span className={`video-thumb thumb-${indice % 3}`}>
                {item.thumbnail_url ? <img src={item.thumbnail_url} alt="" loading="lazy"/> : <Landmark size={25} strokeWidth={1}/>}
                <span className="play-button"><Play size={12} fill="currentColor"/></span>
              </span>
              <span className="video-copy">
                <span>DISCURSO <b>0{indice + 1}</b></span>
                <strong>{item.titulo}</strong>
                <small>{item.video_url ? 'Assistir recorte' : 'Vídeo não disponibilizado'} <ArrowRight size={11}/></small>
              </span>
              <ArrowUpRight className="video-arrow" size={15}/>
            </button>)}
          </div>
          <div className="video-footer">CONTEÚDO DO GABINETE <span>● ● ●</span></div>
        </article>
      </section>

      <div className="section-label main-label"><div><span className="section-number">04</span> IMPACTO NO DISTRITO FEDERAL</div><span className="small-muted">RECURSOS QUE TRANSFORMAM</span></div>
      <section className="bottom-grid">
        <article id="emendas" className={`panel donut-panel ${selecionado !== null && KPIS[selecionado].alvo === 'emendas' ? 'highlight' : ''}`}>
          <PanelTitle eyebrow="INVESTIMENTO PÚBLICO" title="Destinação por Área" icon={CircleDollarSign}/>
          <div className="panel-description">Distribuição dos recursos destinados</div>
          {areas.length === 0 ? <Empty/> : <div className="donut-content">
            <div className="donut-wrap">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={areas} dataKey="value" nameKey="name" innerRadius="70%" outerRadius="89%" paddingAngle={3} stroke="none" isAnimationActive={false} onClick={entrada => setArea(area === entrada.name ? null : String(entrada.name))}>
                    {areas.map(item => <Cell key={item.name} fill={item.color} opacity={area && area !== item.name ? .35 : 1} style={{ cursor: 'pointer' }}/>)}
                  </Pie>
                  <Tooltip {...TOOLTIP_ESTILO} formatter={valor => [`R$ ${Number(valor).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`, 'Destinado']}/>
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center"><span>TOTAL DESTINADO</span><strong>{formatarMoeda(total)}</strong><small>RECURSOS</small></div>
            </div>
            <div className="area-legend">{areas.map(item => <button key={item.name} onClick={() => setArea(area === item.name ? null : item.name)} className={area && area !== item.name ? 'off' : ''}>
              <i style={{ background: item.color }}/>
              <span><strong>{item.name}</strong><small>{formatarMoeda(item.valor)}</small></span>
              <b>{item.percentage}%</b>
            </button>)}</div>
          </div>}
        </article>

        <article className="panel timeline-panel">
          <PanelTitle eyebrow="DA DESTINAÇÃO À ENTREGA" title="Resultados das Emendas" icon={Landmark} extra={<span className="period-tag">4 ETAPAS</span>}/>
          <div className="timeline-top">
            <div className="panel-description">Acompanhe a evolução de cada projeto</div>
            <button className="clear-filter" onClick={() => setArea(null)}>{area ? `${area} ×` : 'Todas as áreas'}</button>
          </div>
          {obrasVisiveis.length > 0
            ? <label className="work-select">Obra / localidade<select value={obra?.id ?? ''} onChange={evento => setObraId(evento.target.value)}>{obrasVisiveis.map(item => <option key={item.id} value={item.id}>{item.titulo}{item.localidade ? ` · ${item.localidade}` : ''}</option>)}</select></label>
            : <div className="timeline-empty"><MapPin size={14}/>{area ? `Nenhuma obra cadastrada em ${area}.` : 'Nenhuma obra cadastrada ainda.'} <span>O gabinete poderá adicionar obras e fotos pelo modo Admin.</span></div>}
          {obra && <div className="delivery-card">
            <div className="delivery-top">
              <div>
                <span className="eyebrow">EMENDA EM ACOMPANHAMENTO</span>
                <h4>{obra.titulo}</h4>
                <span className="delivery-meta">{obra.regiao ?? 'DF'}{obra.localidade ? ` • ${obra.localidade}` : ''} • {rotuloStatus(obra.status)}</span>
              </div>
              <strong>{formatarMoeda(obra.valor ?? 0)}</strong>
            </div>
            <div className="delivery-steps">
              {ETAPAS_ENTREGA.map((etapa, indice) => {
                const concluida = progressoObra(obra)[indice];
                return <div className={`delivery-step ${concluida ? 'done' : ''}`} key={etapa}>
                  <span className="delivery-step-bar"/>
                  <small>{etapa}</small>
                </div>;
              })}
            </div>
            {fotoObra && <img className="delivery-photo" src={fotoObra} alt={`Foto da obra ${obra.titulo}`} loading="lazy"/>}
          </div>}

          <div className="timeline">
            {FASES.map((fase, indice) => {
              const imagem = obra?.etapas.find(item => item.etapa === indice + 1)?.imagem_url;
              return <div className="phase" key={fase.label}>
                <div className="phase-number">0{indice + 1}{indice < 3 && <ArrowRight size={14}/>}</div>
                <div className={`phase-image ${imagem ? 'has-image' : ''}`}>
                  {imagem ? <img src={imagem} alt={fase.label} loading="lazy"/> : <><ImageIcon size={25} strokeWidth={1.2}/><span>Imagem não disponível</span></>}
                </div>
                <span className={`phase-badge ${fase.tone}`}>{fase.label}</span>
                <strong>{fase.footer}</strong>
              </div>;
            })}
          </div>
        </article>
      </section>

      <DiscursosTemas temas={temas} discursos={discursos}/>

      <footer className="footer">
        <div><Crest/><span><strong>PAINEL DO MANDATO</strong><small>Gabinete Parlamentar • Deputado Daniel de Castro</small></span></div>
        <p>Transparência, trabalho e compromisso com o DF.</p>
        <span>PAINEL INSTITUCIONAL <i>•</i> {versaoAtiva ? versaoAtiva.rotulo.toUpperCase() : ultimaAtualizacao ? `ATUALIZADO EM ${formatarData(ultimaAtualizacao)}` : 'PAINEL INSTITUCIONAL'}</span>
      </footer>
    </main>

    <Ticker itens={tickerItens} fixo/>

    {apresentacao && <ModoTv
      aoFechar={sairApresentacao}
      registro={tvRegistro}
      demonstrativo={demonstrativo}
      producao={tvProducao}
      plenario={tvPlenario}
      obras={tvObras}
      recortes={tvRecortes}
      realizacoes={realizacoes}
      temas={temas}
      discursos={discursos}
      ticker={tickerItens}
      versaoRotulo={versaoAtiva?.rotulo ?? null}
    />}

    {video && <div className="modal-backdrop" onClick={() => setVideo(null)}>
      <div className="video-modal" role="dialog" aria-modal="true" aria-labelledby="video-title" onClick={evento => evento.stopPropagation()}>
        <button className="close-modal" aria-label="Fechar" onClick={() => setVideo(null)}><X size={20}/></button>
        <span className="eyebrow">RECORTES DE DISCURSOS</span>
        <h2 id="video-title">{video.titulo}</h2>
        <VideoPlayer recorte={video}/>
        <p className="video-summary">{video.resumo ?? 'O resumo deste discurso ainda não foi cadastrado pelo gabinete.'}</p>
      </div>
    </div>}
  </div>;
};

function VideoPlayer({ recorte }: { recorte: Recorte }) {
  const destino = embedVideo(recorte.video_url);
  if (destino.tipo === 'vazio') return <div className="video-placeholder"><Play size={28}/><strong>Vídeo ainda não disponibilizado</strong><span>O gabinete poderá cadastrar o link pelo modo Admin.</span></div>;
  if (destino.tipo === 'iframe') return <div className="video-frame"><iframe src={destino.src} title={recorte.titulo} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen loading="lazy"/><a href={destino.href} target="_blank" rel="noreferrer">Abrir no site original <ArrowUpRight size={12}/></a></div>;
  return <div className="video-placeholder"><Play size={28}/><strong>Vídeo disponível no site original</strong><a className="link-button" href={destino.href} target="_blank" rel="noreferrer">Assistir ao recorte <ArrowUpRight size={13}/></a></div>;
}

export default Index;
