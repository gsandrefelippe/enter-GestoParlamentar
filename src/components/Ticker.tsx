type Props = { itens: string[]; variante?: 'header' | 'tv' };

export default function Ticker({ itens, variante = 'header' }: Props) {
  const lista = itens.length ? itens : ['Painel do Mandato • aguardando atualização semanal'];
  return <div className={`ticker ticker-${variante}`} aria-label="Últimas atualizações do mandato">
    <span className="ticker-label">{variante === 'tv' ? 'DESTAQUES DO MANDATO' : 'ÚLTIMAS ATUALIZAÇÕES'}</span>
    <div className="ticker-window">
      <div className="ticker-track">
        {[...lista, ...lista].map((item, indice) => <span className="ticker-item" key={`${indice}-${item}`}><i/>{item}</span>)}
      </div>
    </div>
  </div>;
}
