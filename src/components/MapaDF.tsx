import { useMemo, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import { formatarMoeda, formatarNumero, type Obra } from '@/lib/mandate';
import { MAPA_ALTURA_CELULA, MAPA_DF, MAPA_ESPACO, MAPA_LARGURA_CELULA, abreviarValor, corDoMapa } from '@/lib/mandate-map';

type Props = { obras: Obra[]; regiao: string; onSelecionar: (regiao: string | null) => void };

type Resumo = { emendas: number; valor: number; entregues: number };

export default function MapaDF({ obras, regiao, onSelecionar }: Props) {
  const [dica, setDica] = useState<{ nome: string; x: number; y: number } | null>(null);
  const areaRef = useRef<HTMLDivElement>(null);

  const resumos = useMemo(() => {
    const mapa = new Map<string, Resumo>();
    obras.forEach(obra => {
      if (!obra.regiao) return;
      const atual = mapa.get(obra.regiao) ?? { emendas: 0, valor: 0, entregues: 0 };
      const entregue = obra.status === 'concluida' || obra.etapas.some(item => item.etapa === 4 && item.imagem_url);
      mapa.set(obra.regiao, {
        emendas: atual.emendas + 1,
        valor: atual.valor + (obra.valor ?? 0),
        entregues: atual.entregues + (entregue ? 1 : 0),
      });
    });
    return mapa;
  }, [obras]);

  const maximo = useMemo(() => Math.max(0, ...[...resumos.values()].map(item => item.valor)), [resumos]);
  const semRegiao = obras.filter(obra => !obra.regiao).length;
  const selecionado = regiao !== 'all' ? resumos.get(regiao) ?? { emendas: 0, valor: 0, entregues: 0 } : null;
  const totalDF = obras.reduce((soma, obra) => soma + (obra.valor ?? 0), 0);

  function mover(nome: string) {
    return (evento: React.PointerEvent) => {
      const caixa = areaRef.current?.getBoundingClientRect();
      if (!caixa) return;
      setDica({ nome, x: evento.clientX - caixa.left, y: evento.clientY - caixa.top });
    };
  }

  return <div className="map-shell">
    <div className="map-canvas" ref={areaRef}>
      <svg viewBox={`0 0 ${5 * (MAPA_LARGURA_CELULA + MAPA_ESPACO)} ${7 * (MAPA_ALTURA_CELULA + MAPA_ESPACO)}`} role="group" aria-label="Mapa esquemático das regiões administrativas do Distrito Federal">
        {MAPA_DF.map(celula => {
          const resumo = resumos.get(celula.nome) ?? { emendas: 0, valor: 0, entregues: 0 };
          const ativo = regiao === celula.nome;
          const cor = corDoMapa(resumo.valor, maximo);
          return <g
            key={celula.nome}
            className="map-cell"
            transform={`translate(${celula.col * (MAPA_LARGURA_CELULA + MAPA_ESPACO)} ${celula.row * (MAPA_ALTURA_CELULA + MAPA_ESPACO)})`}
            onClick={() => onSelecionar(ativo ? null : celula.nome)}
            onPointerMove={mover(celula.nome)}
            onPointerLeave={() => setDica(null)}
            role="button"
            tabIndex={0}
            aria-pressed={ativo}
            aria-label={`${celula.nome}: ${resumo.emendas} emendas, ${resumo.entregues} entregas`}
            onKeyDown={evento => { if (evento.key === 'Enter' || evento.key === ' ') { evento.preventDefault(); onSelecionar(ativo ? null : celula.nome); } }}
          >
            <rect width={MAPA_LARGURA_CELULA} height={MAPA_ALTURA_CELULA} rx={9} fill={cor} className={ativo ? 'map-rect active' : 'map-rect'}/>
            <text x={MAPA_LARGURA_CELULA / 2} y={resumo.valor > 0 ? 25 : 31} textAnchor="middle" className="map-label">{celula.curto}</text>
            {resumo.valor > 0 && <text x={MAPA_LARGURA_CELULA / 2} y={40} textAnchor="middle" className="map-value">{abreviarValor(resumo.valor)}</text>}
            {resumo.entregues > 0 && <text x={MAPA_LARGURA_CELULA - 9} y={13} textAnchor="end" className="map-badge">{resumo.entregues}</text>}
          </g>;
        })}
      </svg>

      {dica && <div className="map-tooltip" style={{ left: dica.x + 14, top: dica.y + 12 }}>
        <strong>{dica.nome}</strong>
        <span>Emendas: {formatarMoeda((resumos.get(dica.nome)?.valor) ?? 0)}</span>
        <span>Obras registradas: {formatarNumero(resumos.get(dica.nome)?.emendas ?? 0)}</span>
        <span>Obras entregues: {formatarNumero(resumos.get(dica.nome)?.entregues ?? 0)}</span>
      </div>}
    </div>

    <div className="map-side">
      <div className="map-legend">
        <span className="map-legend-title">Volume de emendas por RA</span>
        <span className="map-legend-bar"/>
        <div className="map-legend-scale"><span>Menor</span><span>{abreviarValor(maximo)}</span></div>
      </div>

      {selecionado ? <div className="map-selected">
        <span className="eyebrow">REGIÃO SELECIONADA</span>
        <h4>{regiao}</h4>
        <div className="map-selected-grid">
          <div><span>Emendas</span><strong>{formatarMoeda(selecionado.valor)}</strong></div>
          <div><span>Obras</span><strong>{formatarNumero(selecionado.emendas)}</strong></div>
          <div><span>Entregues</span><strong>{formatarNumero(selecionado.entregues)}</strong></div>
        </div>
        <button className="map-clear" onClick={() => onSelecionar(null)}><X size={13}/> Limpar filtro / Ver todo o DF</button>
      </div> : <div className="map-selected empty">
        <span className="eyebrow">VISÃO GERAL DO DF</span>
        <h4>Todo o Distrito Federal</h4>
        <p>Clique em uma região administrativa para filtrar os indicadores, gráficos e obras.</p>
        <div className="map-selected-grid">
          <div><span>Emendas</span><strong>{formatarMoeda(totalDF)}</strong></div>
          <div><span>Obras</span><strong>{formatarNumero(obras.length)}</strong></div>
        </div>
      </div>}

      <p className="map-note"><MapPin size={11}/> Mapa esquemático por RA; não representa limites oficiais.{semRegiao > 0 ? ` ${semRegiao} obra(s) sem região informada.` : ''}</p>
    </div>
  </div>;
}
