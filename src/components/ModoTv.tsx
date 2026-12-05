import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ChevronLeft, ChevronRight, CircleDollarSign, FileText, Landmark, Layers3, Mic2, Pause, Play, Radio, X } from 'lucide-react';
import MapaDF from '@/components/MapaDF';
import Ticker from '@/components/Ticker';
import TemaIcone from '@/components/TemaIcone';
import RelogioDigital from '@/components/RelogioDigital';
import { useCountUp } from '@/hooks/useCountUp';
import {
  AREA_CORES, DEMO_ATUAL, ETAPAS_ENTREGA,
  formatarMoeda, formatarNumero, fotoDaObra, idYoutube, progressoObra, rotuloStatus, totalDestinacao,
  type Atualizacao, type DiscursoTema, type Obra, type Recorte, type TemaDiscurso,
} from '@/lib/mandate';

const CENAS = ['Visão geral e impacto', 'Território e investimentos', 'Produção e plenário', 'Entregas e emendas', 'Voz do mandato'];
const DURACOES = [15, 45, 15, 15, 30];
const SERIES: Record<string, string> = { Votações: '#10B981', Pronunciamentos: '#38BDF8', Debates: '#F59E0B' };
const TOOLTIP = {
  contentStyle: { background: '#050D1A', border: '1px solid #D4AF37', borderRadius: 8, color: '#FFFFFF' },
  itemStyle: { color: '#FFFFFF' },
  labelStyle: { color: '#FFFFFF', fontWeight: 700 },
};

type Props = {
  aoFechar: () => void;
  registro: Atualizacao | null;
  demonstrativo: boolean;
  producao: { month: string; value: number }[];
  plenario: { month: string; Votações: number; Pronunciamentos: number; Debates: number }[];
  obras: Obra[];
  recortes: Recorte[];
  temas: TemaDiscurso[];
  discursos: DiscursoTema[];
  ticker: string[];
  versaoRotulo?: string | null;
};

function TvKpi({ titulo, valor, moeda, icone: Icone, cor }: { titulo: string; valor: number; moeda: boolean; icone: typeof FileText; cor: string }) {
  const exibido = useCountUp(valor, 1000);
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

export default function ModoTv({ aoFechar, registro, demonstrativo, producao, plenario, obras, recortes, temas, discursos, ticker, versaoRotulo }: Props) {
  const [estado, setEstado] = useState({ cena: 0, segundos: 0 });
  const [pausado, setPausado] = useState(false);
  const [controles, setControles] = useState(true);
  const [ocioso, setOcioso] = useState(false);

  const proxima = useCallback(() => setEstado(atual => ({ cena: (atual.cena + 1) % CENAS.length, segundos: 0 })), []);
  const anterior = useCallback(() => setEstado(atual => ({ cena: (atual.cena + CENAS.length - 1) % CENAS.length, segundos: 0 })), []);

  useEffect(() => {
    if (pausado) return;
    const id = window.setInterval(() => {
      setEstado(atual => atual.segundos >= DURACOES[atual.cena] - 1
        ? { cena: (atual.cena + 1) % CENAS.length, segundos: 0 }
        : { cena: atual.cena, segundos: atual.segundos + 1 });
    }, 1000);
    return () => window.clearInterval(id);
  }, [pausado]);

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
    return destinacao.slice(0, 3).map((item, indice) => ({
      id: `exemplo-${indice}`,
      titulo: `Emenda exemplificativa · ${item.area}`,
      area: item.area,
      localidade: null,
      regiao: 'DF',
      valor: item.valor,
      status: 'em_execucao',
      etapas: [],
    } as Obra));
  }, [obras, destinacao]);

  const progresso = Math.min(100, ((estado.segundos + 1) / DURACOES[estado.cena]) * 100);

  return <div className={`tv-root ${ocioso ? 'idle' : ''}`}>
    <header className="tv-header">
      <div className="tv-brand">
        <div className="tv-avatar"><span>DC</span></div>
        <div>
          <strong>Deputado Daniel de Castro</strong>
          <span>PP • CLDF • DISTRITO FEDERAL</span>
        </div>
      </div>
      <div className="tv-live"><i/> AO VIVO • PAINEL DO MANDATO</div>
      <RelogioDigital variante="tv"/>
    </header>
    <div className="tv-progress"><i style={{ width: `${progresso}%` }}/></div>

    <main className="tv-stage">
      <div className="tv-scene-tag"><span>CENA {String(estado.cena + 1).padStart(2, '0')}</span>{CENAS[estado.cena]}</div>
      {(demonstrativo || !versaoRotulo) && <div className="tv-demo-badge">DADOS DEMONSTRATIVOS</div>}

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
          <MapaDF obras={obras} regiao="all" onSelecionar={() => undefined} tv rotacao/>
        </div>
      </section>}

      {estado.cena === 2 && <section className="tv-scene tv-cena tv-cena-3" key="cena-3">
        <div className="tv-chart-card">
          <h3>Produção Legislativa</h3>
          <div className="tv-chart-box">
            {producao.length === 0 ? <p className="tv-empty">Sem produção registrada.</p> : <ResponsiveContainer width="100%" height="100%">
              <BarChart data={producao} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke="#1E3A5F" strokeDasharray="3 5"/>
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#CBD5E1', fontSize: 13 }}/>
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94A3B8', fontSize: 12 }}/>
                <Tooltip {...TOOLTIP}/>
                <Bar dataKey="value" radius={[5, 5, 0, 0]} maxBarSize={46}>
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
                {Object.keys(SERIES).map(nome => <Line key={nome} type="monotone" dataKey={nome} stroke={SERIES[nome]} strokeWidth={3} dot={{ r: 4, fill: SERIES[nome], strokeWidth: 0 }}>
                  <LabelList dataKey={nome} position="top" fill={SERIES[nome]} fontSize={10}/>
                </Line>)}
              </LineChart>
            </ResponsiveContainer>}
          </div>
          <div className="tv-line-legend">{Object.keys(SERIES).map(nome => <span key={nome}><i style={{ background: SERIES[nome] }}/>{nome}</span>)}</div>
        </div>

      </section>}

      {estado.cena === 3 && <section className="tv-scene tv-cena tv-cena-4" key="cena-4">
        {vitrine.map(obra => {
          const foto = fotoDaObra(obra);
          return <article className="tv-delivery" key={obra.id}>
            <div className="tv-delivery-photo">
              {foto ? <img src={foto} alt={obra.titulo} loading="lazy"/> : <div className="tv-photo-empty"><Landmark size={30}/><span>Sem foto cadastrada</span></div>}
              {(!obras.length || demonstrativo) && <span className="tv-exemplo">EXEMPLO</span>}
            </div>
            <div className="tv-delivery-body">
              <span className="eyebrow">{obra.area} {obra.regiao ? `• ${obra.regiao}` : ''}</span>
              <h3>{obra.titulo}</h3>
              <strong className="tv-delivery-value">{formatarMoeda(obra.valor ?? 0)}</strong>
              <Segmentos obra={obra}/>
            </div>
          </article>;
        })}
        {vitrine.length === 0 && <p className="tv-empty">Nenhuma emenda cadastrada.</p>}
      </section>}

      {estado.cena === 4 && <section className="tv-scene tv-cena tv-cena-5" key="cena-5">
        <div className="tv-voz-head">
          <span className="eyebrow">VOZ DO MANDATO</span>
          <h2>Discursos por tema de defesa</h2>
        </div>
        <div className="tv-voz-grid">
          {temas.map(tema => {
            const video = discursos.find(item => item.tema_id === tema.id);
            const id = idYoutube(video?.youtube_url);
            return <article className="tv-voz-card" key={tema.id}>
              <div className="tv-voz-media">
                {id
                  ? <img src={`https://img.youtube.com/vi/${id}/hqdefault.jpg`} alt=""/>
                  : <div className="tv-voz-empty"><TemaIcone icone={tema.icone} size={30}/><span>Espaço Oficial</span></div>}
                {id && <span className="tv-voz-play"><Play size={16}/></span>}
                <span className="tv-voz-badge">{id ? 'VÍDEO DISPONÍVEL' : 'AGUARDANDO LINK'}</span>
              </div>
              <div className="tv-voz-body">
                <span className="tv-voz-tema"><TemaIcone icone={tema.icone} size={13}/> {tema.nome}</span>
                <h3>{video?.titulo ?? 'Pronunciamento em destaque'}</h3>
                <p>{tema.descricao}</p>
              </div>
            </article>;
          })}
          {temas.length === 0 && <p className="tv-empty">Temas em configuração.</p>}
        </div>
      </section>}
    </main>

    <footer className="tv-footer">
      <Ticker itens={ticker} variante="tv"/>
    </footer>

    <div className={`tv-controls ${controles ? 'visible' : ''}`}>
      <button onClick={anterior}><ChevronLeft size={14}/> Anterior</button>
      <button onClick={() => setPausado(valor => !valor)}>{pausado ? <Play size={14}/> : <Pause size={14}/>} {pausado ? 'Continuar' : 'Pausar'}</button>
      <button onClick={proxima}><ChevronRight size={14}/> Próxima cena</button>
      <button className="tv-exit" onClick={aoFechar}><X size={14}/> Sair do Modo TV (ESC)</button>
    </div>

    <div className="tv-cena-dots">{CENAS.map((nome, indice) => <span key={nome} className={indice === estado.cena ? 'active' : ''}/>)}</div>
    <span className="tv-radio"><Radio size={12}/> TRANSMISSÃO AUTÔNOMA</span>
  </div>;
}
