import { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, MapPin, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { formatarMoeda, formatarNumero, rotuloStatus, type Obra } from '@/lib/mandate';
import { DF_CONTORNO, DF_REGIOES, DF_RODOVIAS, DF_VIEWBOX } from '@/lib/df-geo';

type Props = { obras: Obra[]; regiao: string; onSelecionar: (regiao: string | null) => void; rotacao?: boolean; tv?: boolean; exemplo?: boolean };
type Camada = 'valor' | 'obras' | 'entregas';

const PRIORITARIAS = ['Vicente Pires', 'Taguatinga', 'Águas Claras', 'Ceilândia', 'Samambaia', 'Santa Maria', 'Planaltina', 'Sobradinho', 'Guará', 'Recanto das Emas', 'Núcleo Bandeirante', 'Riacho Fundo'];

const CAMADAS: { id: Camada; rotulo: string; curto: string }[] = [
  { id: 'valor', rotulo: 'Volume de Emendas R$', curto: 'Emendas R$' },
  { id: 'obras', rotulo: 'Quantidade de Obras', curto: 'Obras' },
  { id: 'entregas', rotulo: 'Entregas Concluídas', curto: 'Entregas' },
];

const CORES = ['#0E2240', '#1D4ED8', '#0EA5E9', '#10B981'];
const BORDAS = ['#1E3A5F', '#2B5BC7', '#0B84BC', '#0E9F73'];

type Resumo = { emendas: number; valor: number; obras: number; entregues: number; andamento: number; projetos: Obra[] };

const vazio: Resumo = { emendas: 0, valor: 0, obras: 0, entregues: 0, andamento: 0, projetos: [] };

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

export default function MapaDF({ obras, regiao, onSelecionar, rotacao = false, tv = false, exemplo = false }: Props) {
  const [dica, setDica] = useState<{ nome: string; x: number; y: number } | null>(null);
  const [camada, setCamada] = useState<Camada>('valor');
  const [zoom, setZoom] = useState(1);
  const [destaque, setDestaque] = useState<string | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  const resumos = useMemo(() => {
    const mapa = new Map<string, Resumo>();
    obras.forEach(obra => {
      if (!obra.regiao) return;
      const atual = mapa.get(obra.regiao) ?? { ...vazio, projetos: [] };
      const entregue = obra.status === 'concluida' || obra.etapas.some(item => item.etapa === 4 && item.imagem_url);
      mapa.set(obra.regiao, {
        emendas: atual.emendas + 1,
        valor: atual.valor + (obra.valor ?? 0),
        obras: atual.obras + 1,
        entregues: atual.entregues + (entregue ? 1 : 0),
        andamento: atual.andamento + (entregue ? 0 : 1),
        projetos: [...atual.projetos, obra],
      });
    });
    return mapa;
  }, [obras]);

  const topRegioes = useMemo(() => [...resumos.entries()]
    .filter(([, resumo]) => resumo.valor > 0)
    .sort((a, b) => b[1].valor - a[1].valor)
    .slice(0, 5), [resumos]);
  const maiorInvestimento = topRegioes[0]?.[1].valor ?? 0;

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
      const timerTv = window.setInterval(() => setDestaque(proximaRa()), 3000);
      return () => window.clearInterval(timerTv);
    }
    if (regiao !== 'all') { setDestaque(null); return; }
    const lista = DF_REGIOES.filter(item => (resumos.get(item.nome)?.emendas ?? 0) > 0);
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
  const dadosSelecionados = selecionado ? resumos.get(selecionado) ?? vazio : null;
  const centro = selecionado ? DF_REGIOES.find(item => item.nome === selecionado)?.centro : null;

  const totalDF = obras.reduce((soma, obra) => soma + (obra.valor ?? 0), 0);
  const entreguesDF = obras.filter(obra => obra.status === 'concluida' || obra.etapas.some(item => item.etapa === 4 && item.imagem_url)).length;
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
  const destaques = dadosSelecionados ? [...dadosSelecionados.projetos]
    .sort((a, b) => Number(b.status === 'concluida') - Number(a.status === 'concluida') || (b.valor ?? 0) - (a.valor ?? 0))
    .slice(0, 2) : [];

  return <div className="map-shell">
    <div className={`map-canvas${tv ? ' tv' : ''}`} ref={areaRef}>
      <div className="map-tools">
        <button onClick={() => setZoom(atual => Math.min(3.5, Number((atual + 0.35).toFixed(2))))} aria-label="Aumentar zoom" title="Zoom +"><Plus size={13}/></button>
        <button onClick={() => setZoom(atual => Math.max(1, Number((atual - 0.35).toFixed(2))))} aria-label="Diminuir zoom" title="Zoom −"><Minus size={13}/></button>
        <button onClick={() => setZoom(1)} aria-label="Resetar zoom" title="Resetar zoom"><RotateCcw size={12}/></button>
      </div>

      <svg viewBox={`0 0 ${DF_VIEWBOX.w} ${DF_VIEWBOX.h}`} role="group" aria-label="Mapa do Distrito Federal por Região Administrativa">
        <defs>
          <linearGradient id="mapAmber" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FACC15"/>
            <stop offset="100%" stopColor="#F59E0B"/>
          </linearGradient>
        </defs>
        <g transform={transformacao}>
          <path d={DF_CONTORNO} fill="#081A2E" stroke="rgba(212,175,55,.32)" strokeWidth={1.4}/>
          {DF_REGIOES.map(item => {
            const resumo = resumos.get(item.nome) ?? vazio;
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
                fill={realcado ? 'url(#mapAmber)' : CORES[faixa]}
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

      {dica && <div className="map-tooltip" style={{ left: dica.x + 14, top: dica.y + 12 }}>
        <strong>{dica.nome}</strong>
        <span>Emendas: {formatarMoeda(resumos.get(dica.nome)?.valor ?? 0)}</span>
        <span>Obras: {formatarNumero(resumos.get(dica.nome)?.obras ?? 0)} · Entregues: {formatarNumero(resumos.get(dica.nome)?.entregues ?? 0)}</span>
      </div>}
    </div>

    <div className="map-side">
      <div className="map-heat">
        <span className="map-legend-title">Régua de calor · {CAMADAS.find(opcao => opcao.id === camada)?.rotulo}</span>
        {legenda(camada).map((rotulo, indice) => <div className="map-heat-row" key={rotulo}>
          <i style={{ background: CORES[indice], borderColor: BORDAS[indice] }}/>
          <span>{rotulo}</span>
        </div>)}
        <p className="map-roads-note">Linhas finas: eixos viários de referência (Eixo Monumental, EPTG, EPNB, BR-020, BR-060, BR-070).</p>
      </div>

      {selecionado && dadosSelecionados ? <div className={`map-selected${regiao === 'all' ? ' rotating' : ''}`}>
        <span className="eyebrow">{regiao === 'all' ? 'REGIÃO EM DESTAQUE' : 'REGIÃO SELECIONADA'}</span>
        <h4>{selecionado}</h4>
        <div className="map-selected-grid">
          <div><span>EMENDAS DESTINADAS</span><strong>{formatarMoeda(dadosSelecionados.valor)}</strong></div>
          <div><span>OBRAS EM ANDAMENTO</span><strong>{formatarNumero(dadosSelecionados.andamento)}</strong></div>
          <div><span>ENTREGUES</span><strong>{formatarNumero(dadosSelecionados.entregues)}</strong></div>
          <div><span>OBRAS REGISTRADAS</span><strong>{formatarNumero(dadosSelecionados.obras)}</strong></div>
        </div>
        <div className="map-progress">
          <div className="map-progress-head"><span>Obras concluídas</span><strong>{percentual}%</strong></div>
          <div className="map-progress-bar"><i style={{ width: `${percentual}%` }}/></div>
        </div>
        <div className="map-projects">
          <span className="map-projects-title">Principais projetos</span>
          {destaques.length === 0 && <p className="map-empty">Nenhuma obra cadastrada nesta região.</p>}
          {destaques.map(projeto => <div className="map-project" key={projeto.id}>
            <strong>{projeto.titulo}</strong>
            <small>{projeto.valor ? `${formatarMoeda(projeto.valor)} · ` : ''}{rotuloStatus(projeto.status)}</small>
          </div>)}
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

      {tv && <div className="map-tv-painel">
        <div className="map-tv-painel-head">
          <span><BarChart3 size={13}/> Top 5 regiões · investimento no DF</span>
          {exemplo && <b>EXEMPLO</b>}
        </div>
        <div className="map-tv-bars">
          {topRegioes.length === 0
            ? <p className="map-empty">Sem investimento registrado nesta semana.</p>
            : topRegioes.map(([nome, resumo], indice) => <div className="map-tv-bar-row" key={nome}>
              <div className="map-tv-bar-top">
                <span>{nome}</span>
                <strong>{formatarMoeda(resumo.valor)}</strong>
              </div>
              <div className="map-tv-bar-track">
                <i style={{
                  width: `${Math.max(5, Math.round((resumo.valor / maiorInvestimento) * 100))}%`,
                  animationDelay: `${indice * 90}ms`,
                }}/>
              </div>
            </div>)}
        </div>
        <div className="map-tv-taxa" key={selecionado ?? 'todo-df'}>
          <div className="map-tv-ring" style={{ background: `conic-gradient(from -90deg, #10B981 0%, #D4AF37 ${percentual}%, rgba(148, 163, 184, .16) ${percentual}% 100%)` }}>
            <div className="map-tv-ring-centro"><strong>{percentual}%</strong></div>
          </div>
          <div className="map-tv-taxa-texto">
            <span>Taxa de execução</span>
            <strong>{selecionado ?? 'Todo o Distrito Federal'}</strong>
            <small>{dadosSelecionados && dadosSelecionados.obras > 0
              ? `${formatarNumero(dadosSelecionados.entregues)} de ${formatarNumero(dadosSelecionados.obras)} obras entregues`
              : 'Sem obras registradas'}</small>
          </div>
        </div>
      </div>}

      <p className="map-note"><MapPin size={11}/> Limites simplificados a partir de perímetros públicos das RAs; Arapoanga não possui polígono separado nesta base cartográfica.{semRegiao > 0 ? ` ${semRegiao} obra(s) sem região informada.` : ''}</p>
    </div>
  </div>;
}
