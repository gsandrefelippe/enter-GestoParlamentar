import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';

export type FatiaDonut = {
  rotulo: string;
  valor: number;
  cor: string;
  percentual: number;
  detalhe: string;
};

type Props = {
  titulo: string;
  fatias: FatiaDonut[];
  centroValor: string;
  centroRotulo: string;
  exemplo?: boolean;
  atraso?: number;
  formatar: (valor: number) => string;
  textoVazio?: string;
};

const TOOLTIP = {
  contentStyle: {
    background: '#050D1A',
    border: '1px solid #D4AF37',
    borderRadius: 8,
    color: '#FFFFFF',
    padding: '9px 12px',
    boxShadow: '0 14px 34px rgba(0, 0, 0, .7)',
  },
  itemStyle: { color: '#FFFFFF', fontSize: 12 },
  labelStyle: { color: '#FFFFFF', fontSize: 12, fontWeight: 700, marginBottom: 2, display: 'none' },
  wrapperStyle: { zIndex: 20 },
};

export default function DonutExecutivo({ titulo, fatias, centroValor, centroRotulo, exemplo, atraso = 0, formatar, textoVazio = 'Sem registros nesta semana' }: Props) {
  const total = fatias.reduce((soma, fatia) => soma + fatia.valor, 0);
  const comDados = total > 0;

  return <div className="tv-donut-card">
    <div className="tv-donut-head">
      <h3>{titulo}</h3>
      {exemplo && <span className="tv-donut-exemplo">EXEMPLO</span>}
    </div>
    <div className="tv-donut-body">
      {comDados ? <>
        <div className="tv-donut-canvas" style={{ animationDelay: `${atraso}ms` }}>
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={fatias}
                dataKey="valor"
                nameKey="rotulo"
                innerRadius="63%"
                outerRadius="93%"
                paddingAngle={2}
                cornerRadius={3}
                startAngle={90}
                endAngle={-270}
                stroke="none"
                animationBegin={atraso + 120}
                animationDuration={1500}
              >
                {fatias.map(fatia => <Cell key={fatia.rotulo} fill={fatia.cor}/>)}
              </Pie>
              <Tooltip
                {...TOOLTIP}
                formatter={(valor, nome) => {
                  const fatia = fatias.find(item => item.rotulo === String(nome));
                  return [`${formatar(Number(valor))}${fatia ? ` · ${fatia.percentual}%` : ''}`, String(nome)];
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="tv-donut-centro">
            <strong>{centroValor}</strong>
            <span>{centroRotulo}</span>
          </div>
        </div>
        <ul className="tv-donut-legend">
          {fatias.map(fatia => <li key={fatia.rotulo}>
            <i style={{ background: fatia.cor }}/>
            <span>{fatia.rotulo}</span>
            <b>{fatia.percentual}%</b>
            <small>{fatia.detalhe}</small>
          </li>)}
        </ul>
      </> : <div className="tv-donut-vazio">{textoVazio}</div>}
    </div>
  </div>;
}
