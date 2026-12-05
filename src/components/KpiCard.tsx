import { useRef } from 'react';
import { ArrowRight, ArrowUpRight, FileText } from 'lucide-react';
import { formatarMoeda, formatarNumero } from '@/lib/mandate';
import { useCountUp } from '@/hooks/useCountUp';

type Props = {
  titulo: string;
  legenda: string;
  valor: number | null;
  moeda: boolean;
  cor: string;
  icone: typeof FileText;
  selecionado: boolean;
  delta: number | null;
  onClick: () => void;
};

export default function KpiCard({ titulo, legenda, valor, moeda, cor, icone: Icone, selecionado, delta, onClick }: Props) {
  const alvo = valor ?? 0;
  const exibido = useCountUp(alvo, 1000);
  const ref = useRef<HTMLButtonElement>(null);

  function iluminar(evento: React.MouseEvent) {
    const caixa = ref.current?.getBoundingClientRect();
    if (!caixa) return;
    ref.current?.style.setProperty('--mx', `${evento.clientX - caixa.left}px`);
    ref.current?.style.setProperty('--my', `${evento.clientY - caixa.top}px`);
  }

  return <button
    ref={ref}
    className={`kpi ${cor} ${selecionado ? 'is-selected' : ''}`}
    onClick={onClick}
    onMouseMove={iluminar}
    aria-pressed={selecionado}
  >
    <span className="kpi-spot" aria-hidden="true"/>
    <div className="kpi-top"><span className="kpi-icon"><Icone size={20}/></span><ArrowUpRight size={16} className="kpi-arrow"/></div>
    <span className="kpi-title">{titulo}</span>
    <strong>{valor === null ? '—' : moeda ? formatarMoeda(Math.round(exibido)) : formatarNumero(Math.round(exibido))}</strong>
    <div className="kpi-bottom">
      <span className="kpi-caption">{legenda}</span>
      {selecionado
        ? delta === null
          ? <span className="change muted">Comparativo indisponível</span>
          : <span className={delta >= 0 ? 'change' : 'change down'}>{delta >= 0 ? '↑' : '↓'} {Math.abs(delta).toFixed(1).replace('.', ',')}% vs. semana anterior</span>
        : <span className="kpi-link">Ver detalhes <ArrowRight size={12}/></span>}
    </div>
  </button>;
}
