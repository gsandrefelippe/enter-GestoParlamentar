type Props = { itens: string[]; variante?: 'header' | 'tv'; fixo?: boolean };

export default function Ticker({ itens, variante = 'header', fixo = false }: Props) {
  const lista = itens.length ? itens : ['Painel do Mandato • aguardando atualização semanal'];
  return <div className={`ticker ticker-${variante}${fixo ? ' ticker-fixo' : ''}`} aria-label="Últimas atualizações do mandato">
    <span className="ticker-label">ÚLTIMAS ATUALIZAÇÕES</span>
    <div className="ticker-window">
      <div className="ticker-track">
        {[0, 1].map(copia => <div className="ticker-group" key={copia} aria-hidden={copia === 1}>
          {lista.map((item, indice) => <span className="ticker-item" key={`${copia}-${indice}-${item}`}><i/>{item}</span>)}
        </div>)}
      </div>
    </div>
  </div>;
}
