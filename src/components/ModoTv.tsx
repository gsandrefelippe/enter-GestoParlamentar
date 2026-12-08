import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronLeft, ChevronRight, CircleDollarSign, FileText, Landmark, Layers3, Mic2, Pause, Play, X } from 'lucide-react';
import MapaDF from '@/components/MapaDF';
import Ticker from '@/components/Ticker';
import CenaVoz from '@/components/tv/CenaVoz';
import DonutExecutivo, { type FatiaDonut } from '@/components/tv/DonutExecutivo';
import RelogioDigital from '@/components/RelogioDigital';
import { useCountUp } from '@/hooks/useCountUp';
import {
  AREA_CORES, DEMO_ATUAL, ETAPAS_ENTREGA,
  formatarMoeda, formatarNumero, fotoDaObra, imagemTematica, progressoObra, rotuloStatus, totalDestinacao,
  type Atualizacao, type DiscursoTema, type Obra, type Recorte, type TemaDiscurso,
} from '@/lib/mandate';

const CENAS = ['VISÃO GERAL DO MANDATO', 'ATUAÇÃO NO TERRITÓRIO DO DF', 'PRODUÇÃO LEGISLATIVA', 'ENTREGAS E EMENDAS', 'VOZ DO MANDATO'];
const DURACOES = [15, 72, 15, 20, 30];
const DURACAO_KPI_TV = 4000;
const TITULOS_FALLBACK: Record<string, string> = {
  'Saúde': 'Investimento em Saúde • DF',
  'Educação': 'Investimento em Educação • DF',
  'Infraestrutura': 'Infraestrutura Urbana • DF',
  'Assistência Social': 'Investimento em Assistência Social • DF',
};
const SERIES: Record<string, string> = { Votações: '#10B981', Pronunciamentos: '#38BDF8', Debates: '#F59E0B' };
const TOOLTIP = {
  contentStyle: { background: '#050D1A', border: '1px solid #D4AF37', borderRadius: 8, color: '#FFFFFF' },
  itemStyle: { color: '#FFFFFF' },
  labelStyle: { color: '#FFFFFF', fontWeight: 700 },
};

const STATUS_FATIAS = [
  { chave: 'entregue', rotulo: 'Entregues', cor: '#10B981' },
  { chave: 'execucao', rotulo: 'Em Execução', cor: '#0EA5E9' },
  { chave: 'empenhada', rotulo: 'Empenhadas', cor: '#D4AF37' },
  { chave: 'indicada', rotulo: 'Indicadas', cor: '#3B82F6' },
] as const;

type ChaveStatus = typeof STATUS_FATIAS[number]['chave'];

const EIXOS_REGIONAIS = [
  { rotulo: 'Vicente Pires / Taguatinga / Águas Claras', cor: '#D4AF37', regioes: ['Vicente Pires', 'Taguatinga', 'Águas Claras'] },
  { rotulo: 'Ceilândia', cor: '#10B981', regioes: ['Ceilândia'] },
  { rotulo: 'Samambaia / Santa Maria', cor: '#0EA5E9', regioes: ['Samambaia', 'Santa Maria'] },
  { rotulo: 'Demais RAs', cor: '#3B82F6', regioes: [] as string[] },
];

const AREAS_INVESTIMENTO = [
  { rotulo: 'Infraestrutura', cor: '#10B981', chaves: ['infraestrutura'] },
  { rotulo: 'Saúde', cor: '#0EA5E9', chaves: ['saude'] },
  { rotulo: 'Educação / Esporte', cor: '#D4AF37', chaves: ['educacao', 'esporte'] },
  { rotulo: 'Assistência Social', cor: '#8B5CF6', chaves: ['assistencia social'] },
];

const normalizar = (valor: string) => valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const EIXOS_CHAVES = EIXOS_REGIONAIS.slice(0, 3).map(eixo => eixo.regioes.map(normalizar));

function indiceEixoRegional(regiao: string | null) {
  const alvo = normalizar(regiao ?? '');
  const indice = EIXOS_CHAVES.findIndex(regioes => regioes.includes(alvo));
  return indice === -1 ? 3 : indice;
}

function chaveStatusObra(obra: Obra): ChaveStatus {
  const etapas = progressoObra(obra);
  if (etapas[3]) return 'entregue';
  if (etapas[2]) return 'execucao';
  if (etapas[1]) return 'empenhada';
  return 'indicada';
}

function percentualFatia(valor: number, total: number) {
  return total > 0 ? Math.round((valor / total) * 100) : 0;
}

const DEMO_MAPA_BASE = [
  { regiao: 'Ceilândia', valor: 4200000, obras: 6, entregues: 2 },
  { regiao: 'Taguatinga', valor: 3100000, obras: 3, entregues: 1 },
  { regiao: 'Vicente Pires', valor: 2600000, obras: 3, entregues: 1 },
  { regiao: 'Samambaia', valor: 2400000, obras: 3, entregues: 2 },
  { regiao: 'Águas Claras', valor: 1900000, obras: 2, entregues: 1 },
  { regiao: 'Santa Maria', valor: 1500000, obras: 2, entregues: 1 },
  { regiao: 'Planaltina', valor: 1200000, obras: 1, entregues: 0 },
  { regiao: 'Guará', valor: 750000, obras: 1, entregues: 1 },
  { regiao: 'Recanto das Emas', valor: 750000, obras: 1, entregues: 0 },
];

const DEMO_MAPA_TITULOS = ['Ampliação da UBS', 'Revitalização de via urbana', 'Reforma de escola pública', 'Construção de praça pública'];
const DEMO_MAPA_AREAS = ['Saúde', 'Infraestrutura', 'Educação', 'Infraestrutura'];

const DEMO_MAPA_OBRAS: Obra[] = DEMO_MAPA_BASE.flatMap(({ regiao, valor, obras, entregues }) =>
  Array.from({ length: obras }, (_, indice) => {
    const entregue = indice < entregues;
    const fase = indice % 3;
    return {
      id: `demo-mapa-${regiao}-${indice}`,
      titulo: `${DEMO_MAPA_TITULOS[indice % DEMO_MAPA_TITULOS.length]} · ${regiao}`,
      area: DEMO_MAPA_AREAS[indice % DEMO_MAPA_AREAS.length],
      localidade: null,
      regiao,
      valor: Math.round(valor / obras),
      status: entregue ? 'concluida' : fase === 1 ? 'em_execucao' : 'planejada',
      etapas: !entregue && fase === 2 ? [{ etapa: 2, imagem_url: 'demo' }] : [],
    } as Obra;
  }));

type Props = {
  aoFechar: () => void;
  registro: Atualizacao | null;
  demonstrativo: boolean;
  producao: { month: string; value: number }[];
  plenario: { month: string; Votações: number; Pronunciamentos: number; Debates: number }[];
  obras: Obra[];
  recortes: Recorte[];
  realizacoes?: Record<string, number>;
  temas: TemaDiscurso[];
  discursos: DiscursoTema[];
  ticker: string[];
  versaoRotulo?: string | null;
};

function TvKpi({ titulo, valor, moeda, icone: Icone, cor }: { titulo: string; valor: number; moeda: boolean; icone: typeof FileText; cor: string }) {
  const exibido = useCountUp(valor, DURACAO_KPI_TV);
  return <div className={`tv-kpi ${cor}`}>
    <span className="tv-kpi-icon"><Icone size={26}/></span>
    <span className="tv-kpi-label">{titulo}</span>
    <strong>{moeda ? formatarMoeda(Math.round(exibido)) : formatarNumero(Math.round(exibido))}</strong>
  </div>;
}

function Segmentos({ obra }: { obra: Obra }) {
  const progresso = progressoObra(obra);
  return <div className="tv-steps">
    {ETAPAS_ENTREGA.map((etapa, indice) => <div className={`tv-step ${progresso[indice] ? 'done' : ''}`} key={etapa}>
      <span className="tv-step-bar"/>
      <small>{etapa}</small>
    </div>)}
  </div>;
}

export default function ModoTv({ aoFechar, registro, demonstrativo, producao, plenario, obras, recortes, realizacoes = {}, temas, discursos, ticker }: Props) {
  const [estado, setEstado] = useState({ cena: 0, segundos: 0 });
  const [pausado, setPausado] = useState(false);
  const [controles, setControles] = useState(true);
  const [ocioso, setOcioso] = useState(false);
  const [progressoVoz, setProgressoVoz] = useState(0);
  const [focoCena4, setFocoCena4] = useState(0);
  const videosExibidosIds = useRef<string[]>([]);

  const proxima = useCallback(() => setEstado(atual => ({ cena: (atual.cena + 1) % CENAS.length, segundos: 0 })), []);
  const anterior = useCallback(() => setEstado(atual => ({ cena: (atual.cena + CENAS.length - 1) % CENAS.length, segundos: 0 })), []);

  useEffect(() => {
    if (pausado || estado.cena === 4) return;
    const id = window.setInterval(() => {
      setEstado(atual => atual.segundos >= DURACOES[atual.cena] - 1
        ? { cena: (atual.cena + 1) % CENAS.length, segundos: 0 }
        : { cena: atual.cena, segundos: atual.segundos + 1 });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pausado, estado.cena]);

  useEffect(() => {
    const anterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = anterior; };
  }, []);

  useEffect(() => {
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') aoFechar();
      else if (evento.key === 'ArrowRight') proxima();
      else if (evento.key === 'ArrowLeft') anterior();
      else if (evento.key === ' ') { evento.preventDefault(); setPausado(valor => !valor); }
    };
    window.addEventListener('keydown', aoTeclar);
    return () => window.removeEventListener('keydown', aoTeclar);
  }, [aoFechar, proxima, anterior]);

  useEffect(() => {
    let temporizador = 0;
    const acordar = () => {
      setControles(true);
      setOcioso(false);
      window.clearTimeout(temporizador);
      temporizador = window.setTimeout(() => { setControles(false); setOcioso(true); }, 3000);
    };
    acordar();
    window.addEventListener('mousemove', acordar);
    window.addEventListener('touchstart', acordar);
    return () => {
      window.clearTimeout(temporizador);
      window.removeEventListener('mousemove', acordar);
      window.removeEventListener('touchstart', acordar);
    };
  }, []);

  const indicadores = registro?.indicadores ?? DEMO_ATUAL.indicadores;
  const destinacao = registro?.destinacao ?? DEMO_ATUAL.destinacao;
  const total = totalDestinacao(destinacao);
  const kpis = [
    { titulo: 'Projetos apresentados', valor: indicadores.projetos_apresentados, moeda: false, icone: FileText, cor: 'cyan' },
    { titulo: 'Em tramitação', valor: indicadores.em_tramitacao, moeda: false, icone: Layers3, cor: 'emerald' },
    { titulo: 'Participações em plenário', valor: indicadores.participacoes_plenario, moeda: false, icone: Mic2, cor: 'blue' },
    { titulo: 'Emendas destinadas', valor: indicadores.emendas_destinadas, moeda: true, icone: CircleDollarSign, cor: 'gold' },
  ];

  const destaque = useMemo(() => [...obras].sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0))[0] ?? null, [obras]);
  const vitrine = useMemo(() => {
    if (obras.length) return [...obras].sort((a, b) => (b.valor ?? 0) - (a.valor ?? 0)).slice(0, 3);
    return destinacao.filter(item => item.valor > 0).slice(0, 3).map((item, indice) => ({
      id: `investimento-${indice}`,
      titulo: TITULOS_FALLBACK[item.area] ?? 'Investimento no Distrito Federal',
      area: item.area,
      localidade: null,
      regiao: 'DF',
      valor: item.valor,
      status: 'em_execucao',
      etapas: [],
    } as Obra));
  }, [obras, destinacao]);

  const progresso = estado.cena === 4 ? progressoVoz : Math.min(100, ((estado.segundos + 1) / DURACOES[estado.cena]) * 100);
  const encerrarVoz = useCallback(() => setEstado({ cena: 0, segundos: 0 }), []);

  const mapaExemplo = obras.length === 0 && demonstrativo;
  const obrasMapa = mapaExemplo ? DEMO_MAPA_OBRAS : obras;

  const graficos = useMemo(() => {
    const usarExemplo = obras.length === 0 && demonstrativo;
    const contagemStatus: Record<ChaveStatus, number> = { entregue: 0, execucao: 0, empenhada: 0, indicada: 0 };
    const contagemEixo = [0, 0, 0, 0];

    obras.forEach(obra => {
      contagemStatus[chaveStatusObra(obra)] += 1;
      contagemEixo[indiceEixoRegional(obra.regiao)] += 1;
    });

    if (usarExemplo) {
      contagemStatus.entregue = 9;
      contagemStatus.execucao = 6;
      contagemStatus.empenhada = 4;
      contagemStatus.indicada = 3;
      contagemEixo.splice(0, 4, 8, 6, 5, 3);
    }

    const totalStatus = STATUS_FATIAS.reduce((soma, fatia) => soma + contagemStatus[fatia.chave], 0);
    const totalEixo = contagemEixo.reduce((soma, valor) => soma + valor, 0);

    const investimentos = AREAS_INVESTIMENTO.map(area => ({ ...area, valor: 0 }));
    let outros = 0;
    destinacao.forEach(item => {
      const chave = normalizar(item.area);
      const alvo = investimentos.find(area => area.chaves.includes(chave));
      if (alvo) alvo.valor += item.valor;
      else outros += item.valor;
    });
    const totalInvestido = investimentos.reduce((soma, area) => soma + area.valor, 0) + outros;

    const detalheObras = (valor: number) => `${formatarNumero(valor)} ${valor === 1 ? 'obra' : 'obras'}`;

    const fatiasStatus: FatiaDonut[] = STATUS_FATIAS.map(fatia => ({
      rotulo: fatia.rotulo,
      valor: contagemStatus[fatia.chave],
      cor: fatia.cor,
      percentual: percentualFatia(contagemStatus[fatia.chave], totalStatus),
      detalhe: detalheObras(contagemStatus[fatia.chave]),
    }));

    const fatiasInvestimento: FatiaDonut[] = [
      ...investimentos.map(area => ({
        rotulo: area.rotulo,
        valor: area.valor,
        cor: area.cor,
        percentual: percentualFatia(area.valor, totalInvestido),
        detalhe: formatarMoeda(area.valor),
      })),
      ...(outros > 0 ? [{ rotulo: 'Outras áreas', valor: outros, cor: '#3B82F6', percentual: percentualFatia(outros, totalInvestido), detalhe: formatarMoeda(outros) }] : []),
    ];

    const fatiasEixo: FatiaDonut[] = EIXOS_REGIONAIS.map((eixo, indice) => ({
      rotulo: eixo.rotulo,
      valor: contagemEixo[indice],
      cor: eixo.cor,
      percentual: percentualFatia(contagemEixo[indice], totalEixo),
      detalhe: detalheObras(contagemEixo[indice]),
    }));

    return [
      {
        titulo: 'Status Geral das Obras',
        fatias: fatiasStatus,
        centroValor: totalStatus > 0 ? `${percentualFatia(contagemStatus.entregue, totalStatus)}%` : '—',
        centroRotulo: 'Concluído',
        formatar: detalheObras,
      },
      {
        titulo: 'Investimento por Área',
        fatias: fatiasInvestimento,
        centroValor: totalInvestido > 0 ? formatarMoeda(totalInvestido) : '—',
        centroRotulo: 'Total destinado',
        formatar: formatarMoeda,
      },
      {
        titulo: 'Concentração por Eixo Regional',
        fatias: fatiasEixo,
        centroValor: totalEixo > 0 ? formatarNumero(totalEixo) : '—',
        centroRotulo: 'Obras',
        formatar: detalheObras,
      },
    ];
  }, [obras, destinacao, demonstrativo]);

  useEffect(() => {
    if (estado.cena !== 3 || pausado) return;
    setFocoCena4(0);
    const total = Math.max(1, graficos.length);
    const id = window.setInterval(() => setFocoCena4(atual => (atual + 1) % total), 3500);
    return () => window.clearInterval(id);
  }, [estado.cena, pausado, graficos.length]);

  const cenaGraficos = useMemo(() => <>
    <div className="tv-chart-card">
      <h3>Produção Legislativa</h3>
      <div className="tv-chart-box">
        {producao.length === 0 ? <p className="tv-empty">Sem produção registrada.</p> : <ResponsiveContainer width="100%" height="100%">
          <BarChart data={producao} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#1E3A5F" strokeDasharray="3 5"/>
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#CBD5E1', fontSize: 13 }}/>
            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 12 }}/>
            <Tooltip {...TOOLTIP}/>
            <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={46} isAnimationActive={false}>
              {producao.map((_, indice) => <Cell key={indice} fill={indice % 2 ? '#10B981' : '#38BDF8'}/>)}
              <LabelList dataKey="value" position="top" fill="#FFFFFF" fontSize={12}/>
            </Bar>
          </BarChart>
        </ResponsiveContainer>}
      </div>
    </div>
    <div className="tv-chart-card">
      <h3>Participação em Plenário</h3>
      <div className="tv-chart-box">
        {plenario.length === 0 ? <p className="tv-empty">Sem participação registrada.</p> : <ResponsiveContainer width="100%" height="100%">
          <LineChart data={plenario} margin={{ top: 20, right: 14, left: -20, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#1E3A5F" strokeDasharray="3 5"/>
            <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#CBD5E1', fontSize: 13 }}/>
            <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 12 }}/>
            <Tooltip {...TOOLTIP}/>
            {Object.keys(SERIES).map(nome => <Line key={nome} type="monotone" dataKey={nome} stroke={SERIES[nome]} strokeWidth={3} dot={{ r: 4, fill: SERIES[nome], strokeWidth: 0 }} isAnimationActive={false}>
              <LabelList dataKey={nome} position="top" fill={SERIES[nome]} fontSize={10}/>
            </Line>)}
          </LineChart>
        </ResponsiveContainer>}
      </div>
      <div className="tv-line-legend">{Object.keys(SERIES).map(nome => <span key={nome}><i style={{ background: SERIES[nome] }}/>{nome}</span>)}</div>
    </div>
  </>, [producao, plenario]);

  const cenaEntregas = useMemo(() => graficos.map((grafico, indice) => {
    const obra = vitrine[indice] ?? null;
    const foto = obra ? fotoDaObra(obra) ?? imagemTematica(obra.area) : null;
    return <div className={`tv-col ${indice === focoCena4 ? 'is-active' : 'is-dim'}`} key={obra ? obra.id : `slot-${indice}`}>
      {obra ? <article className="tv-delivery">
        <div className="tv-delivery-photo">
          {foto ? <img src={foto} alt={obra.titulo} loading="lazy"/> : <div className="tv-photo-empty"><Landmark size={30}/><span>Sem foto cadastrada</span></div>}
        </div>
        <div className="tv-delivery-body">
          <span className="eyebrow">{obra.area} {obra.regiao ? `• ${obra.regiao}` : ''}</span>
          <h3>{obra.titulo}</h3>
          <strong className="tv-delivery-value">{formatarMoeda(obra.valor ?? 0)}</strong>
          <Segmentos obra={obra}/>
        </div>
      </article> : <article className="tv-delivery tv-delivery-vazio">
        <div className="tv-photo-empty"><Landmark size={30}/><span>Sem entrega cadastrada</span></div>
      </article>}
      <DonutExecutivo {...grafico} atraso={indice * 60}/>
    </div>;
  }), [graficos, vitrine, focoCena4]);

  return <div className={`tv-root ${ocioso ? 'idle' : ''}`}>
    <header className="tv-header">
      <div className="tv-brand-central">
        <span className="tv-kicker">PAINEL DO MANDATO</span>
        <strong>DEP. PR. DANIEL DE CASTRO</strong>
      </div>
    </header>
    <div className="tv-progress"><i style={{ width: `${progresso}%` }}/></div>

    <main className="tv-stage">
      <div className="tv-scene-title">{CENAS[estado.cena]}</div>

      {estado.cena === 0 && <section className="tv-scene tv-cena tv-cena-1" key="cena-1">
        <div className="tv-kpis">{kpis.map(kpi => <TvKpi key={kpi.titulo} {...kpi}/>)}</div>
        <div className="tv-highlight">
          <div>
            <span className="eyebrow">DESTAQUE DA SEMANA</span>
            <h3>{destaque ? destaque.titulo : 'Mandato em atualização semanal'}</h3>
            <p>{destaque ? `${destaque.area}${destaque.regiao ? ` • ${destaque.regiao}` : ''}${destaque.localidade ? ` • ${destaque.localidade}` : ''}` : 'Os indicadores acima refletem a semana selecionada no painel.'}</p>
          </div>
          <div className="tv-highlight-stats">
            <div><span>Valor</span><strong>{destaque ? formatarMoeda(destaque.valor ?? 0) : formatarMoeda(indicadores.emendas_destinadas)}</strong></div>
            <div><span>Situação</span><strong>{destaque ? rotuloStatus(destaque.status) : 'Em acompanhamento'}</strong></div>
            <div><span>Total destinado</span><strong>{formatarMoeda(total)}</strong></div>
          </div>
        </div>
      </section>}

      {estado.cena === 1 && <section className="tv-scene tv-cena tv-cena-2" key="cena-2">
        <div className="tv-map-wrap">
          <MapaDF obras={obrasMapa} regiao="all" realizacoes={realizacoes} onSelecionar={() => undefined} tv rotacao/>
        </div>
      </section>}

      <section
        className={`tv-scene tv-cena tv-cena-3${estado.cena === 2 ? '' : ' tv-cena-standby'}`}
        key="cena-3"
        aria-hidden={estado.cena !== 2}
      >
        {cenaGraficos}
      </section>

      <section
        className={`tv-scene tv-cena tv-cena-4${estado.cena === 3 ? '' : ' tv-cena-standby'}`}
        key="cena-4"
        aria-hidden={estado.cena !== 3}
      >
        {cenaEntregas}
      </section>

      {estado.cena === 4 && <section className="tv-scene tv-cena tv-cena-5" key="cena-5">
        <CenaVoz
          discursos={discursos}
          temas={temas}
          historico={videosExibidosIds}
          pausado={pausado}
          aoEncerrar={encerrarVoz}
          aoProgresso={setProgressoVoz}
        />
      </section>}
    </main>

    <div className="tv-bottom">
      <div className="tv-cena-dots">{CENAS.map((nome, indice) => <span key={nome} className={indice === estado.cena ? 'active' : ''}/>)}</div>
      <div className={`tv-controls ${controles ? 'visible' : ''}`}>
        <button onClick={anterior}><ChevronLeft size={14}/> Anterior</button>
        <button onClick={() => setPausado(valor => !valor)}>{pausado ? <Play size={14}/> : <Pause size={14}/>} {pausado ? 'Continuar' : 'Pausar'}</button>
        <button onClick={proxima}><ChevronRight size={14}/> Próxima cena</button>
        <button className="tv-exit" onClick={aoFechar}><X size={14}/> Sair do Modo TV (ESC)</button>
      </div>
      <div className="tv-clock-badge"><RelogioDigital variante="tv"/></div>
    </div>

    <footer className="tv-footer">
      <Ticker itens={ticker} variante="tv"/>
    </footer>

  </div>;
}
