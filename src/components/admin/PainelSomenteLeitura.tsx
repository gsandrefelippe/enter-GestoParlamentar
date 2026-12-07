import { Eye, FileText, Landmark, Layers3, Mic2, CircleDollarSign, ShieldCheck } from 'lucide-react';
import { AREA_CORES, formatarMoeda, formatarNumero, rotuloStatus, totalDestinacao, type Atualizacao, type Obra, type Recorte } from '@/lib/mandate';

type Props = {
  registro: Atualizacao | null;
  demonstrativo: boolean;
  versaoAtiva: { rotulo: string; criado_em: string } | null;
  obras: Obra[];
  recortes: Recorte[];
};

export default function PainelSomenteLeitura({ registro, demonstrativo, versaoAtiva, obras, recortes }: Props) {
  const indicadores = registro?.indicadores;
  const destinacao = registro?.destinacao ?? [];
  const total = totalDestinacao(destinacao);

  const cartoes = [
    { titulo: 'Projetos apresentados', valor: indicadores ? formatarNumero(indicadores.projetos_apresentados) : '—', icone: FileText },
    { titulo: 'Em tramitação', valor: indicadores ? formatarNumero(indicadores.em_tramitacao) : '—', icone: Layers3 },
    { titulo: 'Participações em plenário', valor: indicadores ? formatarNumero(indicadores.participacoes_plenario) : '—', icone: Mic2 },
    { titulo: 'Emendas destinadas', valor: indicadores ? formatarMoeda(indicadores.emendas_destinadas) : '—', icone: CircleDollarSign },
  ];

  return <div className="admin-tab readonly-tab">
    <div className="readonly-banner">
      <span className="badge-readonly"><Eye size={12}/> ACESSO SOMENTE LEITURA</span>
      <p>Você pode consultar todos os dados do painel. Atualizações, uploads, versões e gestão de usuários são exclusivos do Administrador Mestre.</p>
    </div>

    <div className="readonly-context">
      {versaoAtiva ? <>Versão exibida no painel: <strong>{versaoAtiva.rotulo}</strong></> : demonstrativo ? <>O painel está exibindo <strong>dados em atualização</strong>.</> : <>O painel está exibindo os <strong>dados base</strong> registrados.</>}
    </div>

    <div className="ro-kpis">
      {cartoes.map(item => {
        const Icone = item.icone;
        return <div className="ro-card" key={item.titulo}>
          <span className="ro-icon"><Icone size={16}/></span>
          <span className="ro-label">{item.titulo}</span>
          <strong>{item.valor}</strong>
        </div>;
      })}
    </div>

    <div className="ro-columns">
      <div>
        <h5>Destinação por área</h5>
        {destinacao.length === 0 && <p className="muted-text">Nenhuma destinação registrada na versão exibida.</p>}
        {destinacao.map(item => {
          const percentual = total > 0 ? Math.round((item.valor / total) * 100) : 0;
          return <div className="ro-area" key={item.area}>
            <span className="ro-area-name">{item.area}</span>
            <span className="ro-bar"><i style={{ width: `${percentual}%`, background: AREA_CORES[item.area] ?? '#94A3B8' }}/></span>
            <span className="ro-area-value">{formatarMoeda(item.valor)} · {percentual}%</span>
          </div>;
        })}
        {destinacao.length > 0 && <div className="ro-total"><Landmark size={13}/> Total destinado: <strong>{formatarMoeda(total)}</strong></div>}
      </div>
      <div>
        <h5>Obras em acompanhamento ({obras.length})</h5>
        {obras.length === 0 && <p className="muted-text">Nenhuma obra registrada na versão exibida.</p>}
        <div className="ro-list">
          {obras.slice(0, 6).map(obra => <div key={obra.id}>
            <strong>{obra.titulo}</strong>
            <small>{obra.area}{obra.regiao ? ` · ${obra.regiao}` : ''}{obra.valor ? ` · ${formatarMoeda(obra.valor)}` : ''} · {rotuloStatus(obra.status)}</small>
          </div>)}
        </div>
        <p className="ro-foot"><ShieldCheck size={12}/> {recortes.length} recorte(s) de discurso disponíveis no painel público.</p>
      </div>
    </div>
  </div>;
}
