import { useEffect, useMemo, useState } from 'react';
import { CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, RefreshCw, Star, TrendingUp } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { formatarMoeda, formatarNumero, type Obra } from '@/lib/mandate';

type Zona = { id: string; zona: number; nome: string; votos: number; regioes: string[]; prioridade: boolean; ordem: number };
type Comparativo = { referencia: string; candidato: string; votos: number };

const TOOLTIP = {
  contentStyle: { background: '#050D1A', border: '1px solid #D4AF37', borderRadius: 8, color: '#FFFFFF', padding: '10px 12px' },
  itemStyle: { color: '#FFFFFF' },
  labelStyle: { color: '#FFFFFF', fontWeight: 700 },
};

function mediana(valores: number[]) {
  if (!valores.length) return 0;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2 ? ordenados[meio] : (ordenados[meio - 1] + ordenados[meio]) / 2;
}

const estaEntregue = (obra: Obra) => obra.status === 'concluida' || obra.etapas.some(item => item.etapa === 4 && item.imagem_url);

export default function InteligenciaEleitoral({ obras }: { obras: Obra[] }) {
  const [zonas, setZonas] = useState<Zona[]>([]);
  const [comparativo, setComparativo] = useState<Comparativo[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let ativo = true;
    void (async () => {
      const [eleitoral, comparacao] = await Promise.all([
        supabase.from('inteligencia_eleitoral_2026').select('id, zona, nome, votos, regioes, prioridade, ordem').order('ordem', { ascending: true }),
        supabase.from('comparativo_eleitoral_2026').select('referencia, candidato, votos'),
      ]);
      if (!ativo) return;
      if (eleitoral.error || comparacao.error) setErro('Não foi possível carregar a inteligência eleitoral.');
      else {
        setZonas((eleitoral.data ?? []) as Zona[]);
        setComparativo((comparacao.data ?? []) as Comparativo[]);
      }
      setCarregando(false);
    })();
    return () => { ativo = false; };
  }, []);

  const linhas = useMemo(() => zonas.map(zona => {
    const vinculadas = obras.filter(obra => obra.regiao && zona.regioes.includes(obra.regiao));
    const valor = vinculadas.reduce((soma, obra) => soma + (obra.valor ?? 0), 0);
    return {
      ...zona,
      valor,
      obras: vinculadas.length,
      entregues: vinculadas.filter(estaEntregue).length,
      temDados: vinculadas.length > 0,
    };
  }), [zonas, obras]);

  const totalVotos = linhas.reduce((soma, item) => soma + item.votos, 0);
  const temEmendas = linhas.some(item => item.valor > 0);
  const medianaVotos = mediana(linhas.map(item => item.votos));
  const medianaValor = mediana(linhas.map(item => item.valor));
  const alertas = temEmendas
    ? linhas.filter(item => item.prioridade && item.votos >= medianaVotos && item.valor <= medianaValor)
    : [];

  const grafico = linhas.map(item => ({ x: item.votos, y: item.valor, nome: item.nome, zona: item.zona, prioridade: item.prioridade, temDados: item.temDados }));
  const eixoCentral = comparativo.filter(item => item.votos > 0);
  const referencia = eixoCentral[0]?.referencia ?? 'Eixo central';

  if (carregando) return <div className="admin-tab"><p className="admin-empty"><RefreshCw size={14} className="spin"/> Carregando inteligência eleitoral…</p></div>;
  if (erro) return <div className="admin-tab"><div className="admin-error-box"><p>{erro}</p></div></div>;

  return <div className="admin-tab">
    <h3>Inteligência eleitoral · emendas × votos 2026</h3>
    <p className="admin-sub">Cruza a votação oficial informada pelo gabinete com os recursos destinados por região. Dados exclusivos do Administrador Mestre.</p>

    <div className="electoral-summary">
      <div><span>Votos totais (2026)</span><strong>{formatarNumero(totalVotos)}</strong></div>
      <div><span>Zonas eleitorais</span><strong>{linhas.length}</strong></div>
      <div><span>Mediana de votos</span><strong>{formatarNumero(Math.round(medianaVotos))}</strong></div>
      <div><span>Emendas vinculadas</span><strong>{formatarMoeda(linhas.reduce((soma, item) => soma + item.valor, 0))}</strong></div>
    </div>

    {!temEmendas && <div className="admin-warn-box"><p><strong>Sem emendas com região informada.</strong> Cadastre emendas com a Região Administrativa para que o cruzamento recursos × votos e os alertas de prioridade façam sentido.</p></div>}

    <div className="panel electoral-chart">
      <div className="panel-heading"><div className="heading-left"><span className="heading-icon"><TrendingUp size={16}/></span><div><span className="eyebrow">DISPERSÃO E QUADRANTES</span><h2>Votos × Emendas destinadas</h2></div></div><span className="period-tag">2026</span></div>
      <div className="electoral-chart-box">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 18, right: 22, bottom: 22, left: 4 }}>
            <CartesianGrid stroke="#1E3A5F" strokeDasharray="3 5"/>
            <XAxis type="number" dataKey="x" name="Votos" tick={{ fill: '#CBD5E1', fontSize: 10 }} tickFormatter={valor => formatarNumero(Number(valor))} label={{ value: 'Votos 2026', position: 'insideBottom', offset: -12, fill: '#94A3B8', fontSize: 10 }}/>
            <YAxis type="number" dataKey="y" name="Emendas" tick={{ fill: '#94A3B8', fontSize: 10 }} tickFormatter={valor => `${(Number(valor) / 1000000).toFixed(1)} mi`} width={54} label={{ value: 'Emendas (R$)', angle: -90, position: 'insideLeft', fill: '#94A3B8', fontSize: 10 }}/>
            <ReferenceLine x={medianaVotos} stroke="#D4AF37" strokeDasharray="4 4" label={{ value: 'mediana votos', fill: '#F3E3A3', fontSize: 9, position: 'insideTopRight' }}/>
            {temEmendas && <ReferenceLine y={medianaValor} stroke="#10B981" strokeDasharray="4 4" label={{ value: 'mediana emendas', fill: '#6EE7B7', fontSize: 9, position: 'insideBottomLeft' }}/>}
            <Tooltip {...TOOLTIP} cursor={{ strokeDasharray: '3 3', stroke: '#D4AF37' }} formatter={(valor, nome) => [nome === 'Votos' ? formatarNumero(Number(valor)) : formatarMoeda(Number(valor)), nome]} labelFormatter={() => ''}/>
            <Scatter data={grafico} name="Zonas">
              {grafico.map(item => <Cell key={item.zona} fill={item.prioridade ? '#F59E0B' : item.temDados ? '#10B981' : '#38BDF8'}/>)}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
      <div className="electoral-legend">
        <span><i style={{ background: '#38BDF8' }}/> Sem emenda vinculada</span>
        <span><i style={{ background: '#10B981' }}/> Com emenda</span>
        <span><i style={{ background: '#F59E0B' }}/> Zona prioritária *</span>
      </div>
    </div>

    {alertas.length > 0 && <div className="alert-box">
      <div className="alert-head"><AlertTriangle size={15}/> Alertas automáticos de cobertura</div>
      {alertas.map(item => <p key={item.id}><strong>{item.nome}</strong> — {formatarNumero(item.votos)} votos, {item.temDados ? formatarMoeda(item.valor) : 'sem emenda registrada'} em recursos. Alta votação com baixa cobertura atual.</p>)}
    </div>}

    <div className="electoral-table">
      <div className="electoral-head"><span>Zona / Regiões</span><span>Votos</span><span>Emendas</span><span>Entregues</span><span>Situação</span></div>
      {linhas.map(item => {
        const critico = item.prioridade && item.votos >= medianaVotos && item.valor <= medianaValor;
        return <div className="electoral-row" key={item.id}>
          <div className="electoral-zone"><strong>{item.nome}</strong>{item.prioridade && <span className="badge-priority"><Star size={9}/> PRIORIDADE *</span>}</div>
          <div>{formatarNumero(item.votos)}</div>
          <div>{item.temDados ? formatarMoeda(item.valor) : <span className="muted-text">sem dados</span>}</div>
          <div>{item.entregues}</div>
          <div>{critico ? <span className="status-pill warn">Baixa cobertura</span> : item.temDados ? <span className="status-pill on">Acompanhar</span> : <span className="status-pill off">Sem emenda</span>}</div>
        </div>;
      })}
    </div>

    <p className="map-note">Uma emenda pode aparecer em mais de uma zona quando a Região Administrativa é atendida por mais de uma ZE. Votação conforme dados informados pelo gabinete.</p>

    <div className="divider"/>
    <h3>Comparativo do eixo central</h3>
    <p className="admin-sub">Referência: {referencia}.</p>
    <div className="axis-compare">
      {eixoCentral.map(item => {
        const total = eixoCentral.reduce((soma, atual) => soma + atual.votos, 0);
        const percentual = total > 0 ? (item.votos / total) * 100 : 0;
        return <div className="axis-card" key={item.candidato}>
          <span>{item.candidato}</span>
          <strong>{formatarNumero(item.votos)}</strong>
          <small>{percentual.toFixed(1).replace('.', ',')}% do eixo</small>
          <div className="axis-bar"><i style={{ width: `${percentual}%`, background: item.candidato === 'Daniel de Castro' ? '#10B981' : '#38BDF8' }}/></div>
        </div>;
      })}
    </div>
  </div>;
}
