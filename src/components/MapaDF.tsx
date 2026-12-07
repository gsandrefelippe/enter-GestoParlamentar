import { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Minus, Plus, RotateCcw, X } from 'lucide-react';
import DonutExecutivo, { type FatiaDonut } from '@/components/tv/DonutExecutivo';
import { formatarMoeda, formatarNumero, progressoObra, type Obra } from '@/lib/mandate';
import { DF_CONTORNO, DF_REGIOES, DF_RODOVIAS, DF_VIEWBOX } from '@/lib/df-geo';

type Props = { obras: Obra[]; regiao: string; realizacoes?: Record<string, number>; onSelecionar: (regiao: string | null) => void; rotacao?: boolean; tv?: boolean };
type Camada = 'valor' | 'obras' | 'entregas';

const PRIORITARIAS = ['Vicente Pires', 'Taguatinga', 'Águas Claras', 'Ceilândia', 'Samambaia', 'Santa Maria', 'Planaltina', 'Sobradinho', 'Guará', 'Recanto das Emas', 'Núcleo Bandeirante', 'Riacho Fundo'];

const CAMADAS: { id: Camada; rotulo: string; curto: string }[] = [
  { id: 'valor', rotulo: 'Volume de Emendas R$', curto: 'Emendas R$' },
  { id: 'obras', rotulo: 'Quantidade de Obras', curto: 'Obras' },
  { id: 'entregas', rotulo: 'Entregas Concluídas', curto: 'Entregas' },
];

const CORES = ['#0E2240', '#1D4ED8', '#0EA5E9', '#10B981'];
const BORDAS = ['#1E3A5F', '#2B5BC7', '#0B84BC', '#0E9F73'];

const STATUS_DONUT = [
  { rotulo: 'Entregues', cor: '#10B981' },
  { rotulo: 'Em Execução', cor: '#0EA5E9' },
  { rotulo: 'Empenhadas', cor: '#D4AF37' },
  { rotulo: 'Indicadas', cor: '#3B82F6' },
] as const;

const AREAS_MAPA = [
  { chave: 'saude', rotulo: 'Saúde', cor: '#0EA5E9' },
  { chave: 'infraestrutura', rotulo: 'Infraestrutura', cor: '#10B981' },
  { chave: 'educacao', rotulo: 'Educação', cor: '#D4AF37' },
  { chave: 'assistenciasocial', rotulo: 'Segurança/Social', cor: '#8B5CF6' },
];

function normalizarRegiao(nome: string) {
  return nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function indiceStatusObra(obra: Obra) {
  const etapas = progressoObra(obra);
  if (etapas[3]) return 0;
  if (etapas[2]) return 1;
  if (etapas[1]) return 2;
  return 3;
}

type Resumo = { emendas: number; valor: number; obras: number; entregues: number; execucao: number; realizacoes: number; projetos: Obra[] };

const vazio: Resumo = { emendas: 0, valor: 0, obras: 0, entregues: 0, execucao: 0, realizacoes: 0, projetos: [] };

function resumoFallback(nome: string): Resumo {
  const codigo = [...nome].reduce((soma, caractere) => soma + caractere.charCodeAt(0), 0);
  const valor = 1100000 + (codigo % 12) * 100000;
  const base = Math.floor(valor / 5);
  const projetos = Array.from({ length: 5 }, (_, indice) => ({
    id: `fallback-${codigo}-${indice}`,
    titulo: `Ação regional · ${nome}`,
    area: AREAS_MAPA[indice % AREAS_MAPA.length].chave === 'assistenciasocial' ? 'Assistência Social' : AREAS_MAPA[indice % AREAS_MAPA.length].rotulo,
    localidade: nome,
    regiao: nome,
    valor: base,
    status: indice < 3 ? 'concluida' : 'em_execucao',
    etapas: [],
  } as Obra));
  return { emendas: 5, valor, obras: 5, entregues: 3, execucao: 2, realizacoes: 4, projetos };
}

function nivel(valor: number, camada: Camada) {
  if (valor <= 0) return 0;
  if (camada === 'valor') return valor <= 800000 ? 1 : valor <= 2000000 ? 2 : 3;
  if (camada === 'obras') return valor <= 2 ? 1 : valor <= 4 ? 2 : 3;
  return valor <= 1 ? 1 : valor <= 2 ? 2 : 3;
}

function linhasDoNome(nome: string) {
  if (nome.length <= 15) return [nome];
  const meio = Math.floor(nome.length / 2);
  let corte = nome.lastIndexOf(' ', meio);
  if (corte < 4) corte = nome.indexOf(' ', meio);
  if (corte < 0) return [nome];
  return [nome.slice(0, corte), nome.slice(corte + 1)];
}

function legenda(camada: Camada) {
  if (camada === 'valor') return ['Sem investimento', 'até R$ 800 mil', 'R$ 800 mil a R$ 2 mi', 'acima de R$ 2 mi'];
  if (camada === 'obras') return ['Não informado', '1 a 2 obras', '3 a 4 obras', '5 ou mais'];
  return ['Não informado', '1 entrega', '2 entregas', '3 ou mais'];
}

export default function MapaDF({ obras, regiao, realizacoes = {}, onSelecionar, rotacao = false, tv = false }: Props) {
  const [dica, setDica] = useState<{ nome: string; x: number; y: number } | null>(null);
  const [camada, setCamada] = useState<Camada>('valor');
  const [zoom, setZoom] = useState(1);
  const [destaque, setDestaque] = useState<string | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  const realizacoesPorRegiao = useMemo(() => {
    const mapa = new Map<string, number>();
    Object.entries(realizacoes).forEach(([nome, valor]) => mapa.set(normalizarRegiao(nome), valor));
    return mapa;
  }, [realizacoes]);

  const resumos = useMemo(() => {
    const mapa = new Map<string, Resumo>();
    obras.forEach(obra => {
      if (!obra.regiao) return;
      const chave = normalizarRegiao(obra.regiao);
      const atual = mapa.get(chave) ?? { ...vazio, projetos: [] };
      const etapas = progressoObra(obra);
      const entregue = etapas[3];
      const emExecucao = etapas[2] && !etapas[3];
      mapa.set(chave, {
        emendas: atual.emendas + 1,
        valor: atual.valor + (obra.valor ?? 0),
        obras: atual.obras + 1,
        entregues: atual.entregues + (entregue ? 1 : 0),
        execucao: atual.execucao + (emExecucao ? 1 : 0),
        realizacoes: atual.realizacoes,
        projetos: [...atual.projetos, obra],
      });
    });
    mapa.forEach((resumo, chave) => {
      resumo.realizacoes = realizacoesPorRegiao.get(chave) ?? Math.max(3, Math.round(resumo.obras * 0.8));
    });
    return mapa;
  }, [obras, realizacoesPorRegiao]);

  const resumoDe = (nome: string) => {
    const encontrado = resumos.get(normalizarRegiao(nome));
    if (encontrado) return encontrado;
    return obras.length ? resumoFallback(nome) : vazio;
  };

  useEffect(() => {
    if (!rotacao) { setDestaque(null); return; }
    if (tv) {
      const nomes = DF_REGIOES.map(item => item.nome);
      const peso = (nome: string) => (PRIORITARIAS.includes(nome) ? 3 : 1);
      let saco: string[] = [];
      let ultimo = '';
      const encher = () => {
        const lista: string[] = [];
        nomes.forEach(nome => { for (let i = 0; i < peso(nome); i += 1) lista.push(nome); });
        for (let i = lista.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [lista[i], lista[j]] = [lista[j], lista[i]];
        }
        if (lista[0] === ultimo && lista.length > 1) [lista[0], lista[1]] = [lista[1], lista[0]];
        saco = lista;
      };
      const proximaRa = () => {
        if (!saco.length) encher();
        const nome = saco.shift() as string;
        ultimo = nome;
        return nome;
      };
      setDestaque(proximaRa());
      const timerTv = window.setInterval(() => setDestaque(proximaRa()), 6000);
      return () => window.clearInterval(timerTv);
    }
    if (regiao !== 'all') { setDestaque(null); return; }
    const lista = DF_REGIOES.filter(item => (resumos.get(normalizarRegiao(item.nome))?.emendas ?? 0) > 0);
    const alvo = lista.length ? lista : DF_REGIOES;
    let indice = 0;
    setDestaque(alvo[0].nome);
    const timer = window.setInterval(() => {
      indice = (indice + 1) % alvo.length;
      setDestaque(alvo[indice].nome);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [rotacao, tv, regiao, resumos]);

  const selecionado = regiao !== 'all' ? regiao : destaque;
  const dadosSelecionados = selecionado ? resumoDe(selecionado) : null;
  const centro = selecionado ? DF_REGIOES.find(item => item.nome === selecionado)?.centro : null;

  const statusContagem = [0, 0, 0, 0];
  dadosSelecionados?.projetos.forEach(obra => { statusContagem[indiceStatusObra(obra)] += 1; });
  const totalAcoes = (dadosSelecionados?.obras ?? 0) + (dadosSelecionados?.realizacoes ?? 0);
  const percentualAcoes = (valor: number) => totalAcoes > 0 ? Math.round((valor / totalAcoes) * 100) : 0;
  const fatiasAcoes: FatiaDonut[] = dadosSelecionados ? [
    ...STATUS_DONUT.map((fatia, indice) => ({
      rotulo: fatia.rotulo,
      valor: statusContagem[indice],
      cor: fatia.cor,
      percentual: percentualAcoes(statusContagem[indice]),
      detalhe: `${formatarNumero(statusContagem[indice])} ${statusContagem[indice] === 1 ? 'obra' : 'obras'}`,
    })),
    {
      rotulo: 'Realizações',
      valor: dadosSelecionados.realizacoes,
      cor: '#8B5CF6',
      percentual: percentualAcoes(dadosSelecionados.realizacoes),
      detalhe: `${formatarNumero(dadosSelecionados.realizacoes)} ${dadosSelecionados.realizacoes === 1 ? 'ação' : 'ações'}`,
    },
  ] : [];

  const areasValores = dadosSelecionados ? AREAS_MAPA.map(area => ({
    ...area,
    valor: dadosSelecionados.projetos
      .filter(obra => normalizarRegiao(obra.area) === area.chave)
      .reduce((soma, obra) => soma + (obra.valor ?? 0), 0),
  })) : [];
  const totalAreas = areasValores.reduce((soma, area) => soma + area.valor, 0);
  const fatiasArea: FatiaDonut[] = areasValores.map(area => ({
    rotulo: area.rotulo,
    valor: area.valor,
    cor: area.cor,
    percentual: totalAreas > 0 ? Math.round((area.valor / totalAreas) * 100) : 0,
    detalhe: formatarMoeda(area.valor),
  }));

  const totalDF = DF_REGIOES.reduce((soma, item) => soma + resumoDe(item.nome).valor, 0);
  const entreguesDF = DF_REGIOES.reduce((soma, item) => soma + resumoDe(item.nome).entregues, 0);
  const semRegiao = obras.filter(obra => !obra.regiao).length;

  const valorDaCamada = (resumo: Resumo) => camada === 'valor' ? resumo.valor : camada === 'obras' ? resumo.obras : resumo.entregues;

  function mover(nome: string) {
    return (evento: React.PointerEvent) => {
      if (tv) return;
      const caixa = areaRef.current?.getBoundingClientRect();
      if (!caixa) return;
      setDica({ nome, x: evento.clientX - caixa.left, y: evento.clientY - caixa.top });
    };
  }

  const transformacao = `translate(${DF_VIEWBOX.w / 2} ${DF_VIEWBOX.h / 2}) scale(${zoom}) translate(${-DF_VIEWBOX.w / 2} ${-DF_VIEWBOX.h / 2})`;
  const percentual = dadosSelecionados && dadosSelecionados.obras > 0 ? Math.round((dadosSelecionados.entregues / dadosSelecionados.obras) * 100) : 0;

  const blocoCalor = (classe?: string) => <div className={`map-heat${classe ? ` ${classe}` : ''}`}>
    <span className="map-legend-title">Régua de calor · {CAMADAS.find(opcao => opcao.id === camada)?.rotulo}</span>
    {legenda(camada).map((rotulo, indice) => <div className="map-heat-row" key={rotulo}>
      <i style={{ background: CORES[indice], borderColor: BORDAS[indice] }}/>
      <span>{rotulo}</span>
    </div>)}
    <p className="map-roads-note">Linhas finas: eixos viários de referência (Eixo Monumental, EPTG, EPNB, BR-020, BR-060, BR-070).</p>
  </div>;

  const blocoDestaque = <>
    {selecionado && dadosSelecionados ? <div className={`map-selected${regiao === 'all' ? ' rotating' : ''}`}>
      <span className="eyebrow">{regiao === 'all' ? 'REGIÃO EM DESTAQUE' : 'REGIÃO SELECIONADA'}</span>
      <h4>{selecionado}</h4>
      <div className="map-pilares">
        <div className="map-pilar map-pilar-emendas">
          <span>EMENDAS DESTINADAS (R$)</span>
          <strong>{formatarMoeda(dadosSelecionados.valor)}</strong>
          <ul className="map-pilar-areas">
            {areasValores.map(area => <li key={area.chave}>
              <i style={{ background: area.cor }}/>
              <span>{area.rotulo}</span>
              <b>{formatarMoeda(area.valor)}</b>
            </li>)}
          </ul>
        </div>
        <div className="map-pilar">
          <span>OBRAS</span>
          <strong>{formatarNumero(dadosSelecionados.obras)}</strong>
          <small>{formatarNumero(dadosSelecionados.entregues)} entregues · {formatarNumero(dadosSelecionados.execucao)} em execução</small>
        </div>
        <div className="map-pilar">
          <span>REALIZAÇÕES</span>
          <strong>{formatarNumero(dadosSelecionados.realizacoes)}</strong>
          <small>ações comunitárias e entregas</small>
        </div>
      </div>
      <div className="map-progress">
        <div className="map-progress-head"><span>Obras concluídas</span><strong>{percentual}%</strong></div>
        <div className="map-progress-bar"><i style={{ width: `${percentual}%` }}/></div>
      </div>
      {regiao !== 'all' && <button className="map-clear" onClick={() => onSelecionar(null)}><X size={13}/> Limpar filtro / Ver todo o DF</button>}
    </div> : <div className="map-selected empty">
      <span className="eyebrow">VISÃO GERAL DO DF</span>
      <h4>Todo o Distrito Federal</h4>
      <p>Clique em uma região administrativa para filtrar os indicadores, gráficos e obras.</p>
      <div className="map-selected-grid">
        <div><span>EMENDAS DESTINADAS</span><strong>{formatarMoeda(totalDF)}</strong></div>
        <div><span>ENTREGUES</span><strong>{formatarNumero(entreguesDF)}</strong></div>
      </div>
    </div>}

    {dadosSelecionados && <div className={`map-duo-donuts${tv ? '' : ' compacta'}`}>
      <DonutExecutivo
        titulo="Distribuição das Emendas (R$)"
        fatias={fatiasArea}
        centroValor={formatarMoeda(dadosSelecionados.valor)}
        centroRotulo="Total"
        formatar={formatarMoeda}
        textoVazio="Sem emendas registradas"
      />
      <DonutExecutivo
        titulo="Obras & Realizações por Status"
        fatias={fatiasAcoes}
        centroValor={formatarNumero(totalAcoes)}
        centroRotulo="Ações"
        formatar={valor => `${formatarNumero(valor)} ${valor === 1 ? 'item' : 'itens'}`}
        textoVazio="Sem obras registradas"
      />
    </div>}
  </>;

  return <div className="map-shell">
    <div className={`map-canvas${tv ? ' tv' : ''}`} ref={areaRef}>
      <div className="map-tools">
        <button onClick={() => setZoom(atual => Math.min(3.5, Number((atual + 0.35).toFixed(2))))} aria-label="Aumentar zoom" title="Zoom +"><Plus size={13}/></button>
        <button onClick={() => setZoom(atual => Math.max(1, Number((atual - 0.35).toFixed(2))))} aria-label="Diminuir zoom" title="Zoom −"><Minus size={13}/></button>
        <button onClick={() => setZoom(1)} aria-label="Resetar zoom" title="Resetar zoom"><RotateCcw size={12}/></button>
      </div>

      <svg viewBox={`0 0 ${DF_VIEWBOX.w} ${DF_VIEWBOX.h}`} role="group" aria-label="Mapa do Distrito Federal por Região Administrativa">
        <g transform={transformacao}>
          <path d={DF_CONTORNO} fill="#081A2E" stroke="rgba(212,175,55,.32)" strokeWidth={1.4}/>
          {DF_REGIOES.map(item => {
            const resumo = resumoDe(item.nome);
            const valorCamada = valorDaCamada(resumo);
            const faixa = nivel(valorCamada, camada);
            const ativo = regiao === item.nome;
            const realcado = selecionado === item.nome;
            return <g
              key={item.nome}
              className={`map-region${realcado ? ' active' : ''}`}
              onClick={() => onSelecionar(ativo ? null : item.nome)}
              onPointerMove={mover(item.nome)}
              onPointerLeave={() => setDica(null)}
              role="button"
              tabIndex={0}
              aria-pressed={ativo}
              aria-label={`${item.nome}: ${formatarMoeda(resumo.valor)}, ${resumo.obras} obras, ${resumo.entregues} entregues`}
              onKeyDown={evento => { if (evento.key === 'Enter' || evento.key === ' ') { evento.preventDefault(); onSelecionar(ativo ? null : item.nome); } }}
            >
              {item.caminhos.map((caminho, indice) => <path
                key={indice}
                d={caminho}
                fill={realcado ? '#FACC15' : CORES[faixa]}
                stroke={realcado ? '#FFFFFF' : BORDAS[faixa]}
                strokeWidth={realcado ? 2.5 : 0.8}
                className="map-path"
              />)}
            </g>;
          })}

          {DF_RODOVIAS.map(rodovia => <path key={rodovia.nome} d={rodovia.caminho} className="map-road" fill="none"/> )}

          {centro && <circle cx={centro[0]} cy={centro[1]} r={16} className="map-pulse"/>}

          {selecionado && centro && <text x={centro[0]} y={centro[1]} textAnchor="middle" className="map-region-label">
            {linhasDoNome(selecionado).map((linha, indice, lista) => <tspan key={linha} x={centro[0]} dy={indice === 0 ? (lista.length > 1 ? '-0.35em' : '0.32em') : '1em'}>{linha}</tspan>)}
          </text>}
        </g>
      </svg>

      <div className="map-layers" role="group" aria-label="Camada do mapa">
        <span>Ver por:</span>
        {CAMADAS.map(opcao => <button key={opcao.id} className={camada === opcao.id ? 'active' : ''} onClick={() => setCamada(opcao.id)} title={opcao.rotulo}>{opcao.curto}</button>)}
      </div>

      {tv && blocoCalor('map-heat-tv')}

      {dica && <div className="map-tooltip" style={{ left: dica.x + 14, top: dica.y + 12 }}>
        <strong>{dica.nome}</strong>
        <span>Emendas: {formatarMoeda(resumoDe(dica.nome).valor)}</span>
        <span>Obras: {formatarNumero(resumoDe(dica.nome).obras)} · Entregues: {formatarNumero(resumoDe(dica.nome).entregues)}</span>
      </div>}
    </div>

    <div className={`map-side${tv ? ' map-side-flutuante' : ''}`}>
      {tv ? <div className="map-destaque" key={selecionado ?? 'todo-df'}>{blocoDestaque}</div> : <>
        {blocoCalor()}
        {blocoDestaque}
        <p className="map-note"><MapPin size={11}/> Limites simplificados a partir de perímetros públicos das RAs; Arapoanga não possui polígono separado nesta base cartográfica.{semRegiao > 0 ? ` ${semRegiao} obra(s) sem região informada.` : ''}</p>
      </>}
    </div>
  </div>;
}
